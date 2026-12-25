"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LearnSaveOffer } from "@/components/account/Account";
import { SavedHere } from "@/components/account/HomeAccount";
import { Loading, Problem } from "@/components/app/States";
import { ExerciseSurface, useExerciseSurfaces } from "@/components/learn/ExerciseSurface";
import { PlantCard } from "@/components/learn/PlantCard";
import { afterLayout, reducedMotion } from "@/components/learn/reveal";
import { TASK_HEADING_ID } from "@/components/learn/useTaskFocus";
import { api, ApiError } from "@/lib/api/client";
import { sendToCoach, type CoachCommand, type CoachSnapshot, type SupportLevel } from "@/lib/api/coach";
import { isMissingLearner, useLearner } from "@/lib/api/learner";
import type { ApiConcept } from "@/lib/api/types";
import { btn } from "@/lib/ui";
import { recordRecent } from "@/lib/tree/recent";
import { StageIcon } from "@/components/tree/StageGlyph";
import { Composer } from "./Composer";
import { SupportSetting } from "./SupportSetting";
import { Thread, Turn } from "./Thread";
import { useStayAtFoot } from "./useStayAtFoot";

type Failure = { message: string; retry?: { command: CoachCommand; key: string } };

/**
 * The conversation. Talk stacks up above one live problem, which stays next to the input, so the question never
 * scrolls away while it is being discussed. Finished problems fold to a line on the stem. During a check the
 * conversation is folded away entirely: an earlier explanation in view could answer it.
 */
export function Coach({ conceptId }: { conceptId: string | null }) {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [snap, setSnap] = useState<CoachSnapshot | null>(null);
  const [newFrom, setNewFrom] = useState(Infinity);
  const [busy, setBusy] = useState(false);
  const [saying, setSaying] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [plant, setPlant] = useState<{ concept: ApiConcept; now: number } | null>(null);
  const [growth, setGrowth] = useState({ water: 0, pulse: 0 });
  const inFlight = useRef(false);
  const opened = useRef<string | null>(null);
  const last = useRef<CoachSnapshot | null>(null);
  // The newest turn already shown. Kept across a check, which hides the conversation without making it new.
  const seen = useRef<{ session: string; turn: number }>({ session: "", turn: 0 });
  const input = useRef<HTMLInputElement>(null);
  const wide = useWide();
  useStayAtFoot(Boolean(snap?.live));

  const send = useCallback(async (lid: string, command: CoachCommand, key: string = crypto.randomUUID()) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    if (command.operation === "say") {
      setSaying(command.text);
      setDraft("");
    }
    try {
      const next = await sendToCoach(lid, command, key);
      const before = last.current;
      const known = seen.current.session === next.session_id ? seen.current.turn : 0;
      seen.current = { session: next.session_id, turn: Math.max(known, ...next.turns.map((t) => t.id)) };
      const first = next.turns.find((t) => t.id > known)?.id ?? null;
      last.current = next;
      // The sidebar's Recent and Skills lists read the garden; tell them it has changed.
      if (next.concept) recordRecent(lid, next.concept.id, Date.parse(next.now));
      window.dispatchEvent(new Event("learningto:progress"));
      // The learner ended the sitting: the save-and-remind offer may show (design-system "Bringing learners back").
      if (command.operation === "move" && command.move === "stop") window.dispatchEvent(new Event("learningto:sitting-ended"));
      setNewFrom(before && known ? known + 1 : Infinity);
      setSnap(next);
      const solved = before && next.turns.find((t) => t.id > known && t.kind === "task");
      if (solved?.kind === "task" && solved.correct) {
        setGrowth((g) => ({ water: g.water + 1, pulse: g.pulse + (solved.outcome === "alone" ? 1 : 0) }));
      }
      settle({ first, before, next, typed: command.operation === "say", opening: command.operation === "open" });
    } catch (cause) {
      if (isMissingLearner(cause)) {
        last.current = null;
        setSnap(null);
        reset();
        return;
      }
      if (command.operation === "say") setDraft(command.text);
      const stale = cause instanceof ApiError && (cause.code === "stale-problem" || cause.code === "check-void");
      setFailure({
        message: cause instanceof Error ? cause.message : "Something went wrong.",
        // A problem finished in another tab can't be answered again: fetch where things stand instead.
        retry: cause instanceof ApiError && cause.code === "coach-missing" ? undefined : stale ? { command: { operation: "open", conceptId: null }, key: crypto.randomUUID() } : { command, key },
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
      setSaying(null);
    }
  }, [reset]);

  useEffect(() => {
    if (!learnerId || opened.current === learnerId) return;
    opened.current = learnerId;
    void send(learnerId, { operation: "open", conceptId }).then(() => {
      // The link says where to start, not where you are: a reload resumes the conversation.
      if (conceptId) window.history.replaceState(null, "", "/learn");
    });
  }, [learnerId, conceptId, send]);

  // The concept's plant, refreshed when a problem is finished or the concept changes.
  const plantKey = snap?.concept ? `${snap.concept.skill_id}/${snap.concept.id}/${snap.turns.filter((t) => t.kind === "task").length}` : null;
  useEffect(() => {
    if (!learnerId || !plantKey) return;
    const [skillId, id] = plantKey.split("/");
    let gone = false;
    api.plot(learnerId, skillId).then((plot) => {
      const concept = plot.concepts.find((c) => c.id === id);
      if (!gone) setPlant(concept && plot.planted ? { concept, now: Date.parse(plot.now) } : null);
    }).catch(() => { /* The plant is a companion to the conversation, which works without it. */ });
    return () => { gone = true; };
  }, [learnerId, plantKey]);

  const live = snap?.live ?? null;
  const frame = useMemo(() => live && { ...live.state, messages: live.messages }, [live]);
  // Keep a picked choice while help arrives; drop it once it has been ruled out.
  const rendered = useExerciseSurfaces(frame, (action) => {
    if (learnerId) void send(learnerId, { operation: "action", ...action });
  }, !live?.feedback);

  if (learnerError) return <Shell><Problem message={learnerError} /></Shell>;
  const failed = failure && (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-attn bg-surface px-4 py-3">
      <p className="text-attn">{failure.message}</p>
      {failure.retry && learnerId && (
        <button type="button" className={btn.secondary} onClick={() => send(learnerId, failure.retry!.command, failure.retry!.key)}>
          {failure.retry.command.operation === "open" && snap ? "Show where I am" : "Try again"}
        </button>
      )}
      {!failure.retry && conceptId && <Link href={`/practice/${conceptId}`} className={btn.primary}>Practise without the chat</Link>}
      {!failure.retry && <Link href="/" className={btn.secondary}>Your garden</Link>}
    </div>
  );
  if (!snap || !learnerId) return <Shell><h1 className="page-title">Learn</h1>{failed ? <div className="mt-6">{failed}</div> : <Loading label="Opening your conversation" />}</Shell>;

  const surface = rendered && frame && rendered.frame.item.id === frame.item.id ? rendered : null;
  if (live?.state.item.purpose === "check") {
    return (
      <Shell>
        <div className="mx-auto max-w-3xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <p className="text-ink-2">The conversation is folded away, so nothing in it can answer this for you.</p>
            <button type="button" className={`${btn.quiet} min-h-11`} aria-disabled={busy || undefined}
              onClick={() => send(learnerId, { operation: "move", move: "leave-check" })}>Not now, go back</button>
          </div>
          <div id="coach-now" className="card-flush overflow-hidden">
            {surface?.surfaces ? <ExerciseSurface inThread busy={busy} surface={surface.surfaces.main} /> : <Unreadable error={surface?.error} />}
          </div>
          {failed && <div className="mt-4">{failed}</div>}
        </div>
      </Shell>
    );
  }

  // With a problem open the help menu stays, even while places to go are offered (review m3, 2026-12-23).
  const support = snap.support && (live !== null || !snap.moves.some((move) => move.command.move === "plant")) && {
    support: snap.support,
    busy,
    onChange: (level: SupportLevel) => void send(learnerId, { operation: "support", level }),
  };
  // Before anything has been tried, the page is one question with the input in the middle (design-system "App shell").
  const empty = !live && !snap.turns.some((t) => t.role === "learner" || t.kind === "task") && snap.moves.some((m) => m.command.move === "plant");
  if (empty) {
    const greeting = snap.turns.find((t) => t.kind === "text" && t.role === "coach");
    const words = greeting?.kind === "text" ? greeting.text : "What would you like to be able to do?";
    const cut = words.indexOf("? ");
    return (
      <Shell>
        <div className="coach-empty">
          <span className="mx-auto mb-4"><StageIcon stage="sprout" health={null} size={64} /></span>
          <h1 className="page-title">{cut > 0 ? words.slice(0, cut + 1) : words}</h1>
          {cut > 0 && <p className="page-lede">{words.slice(cut + 2)}</p>}
          <div id="coach-now" tabIndex={-1} className="mt-8 outline-none">
            <Composer centred notice={failed} support={null} moves={snap.moves} solving={false} busy={busy} draft={draft} inputRef={input} onDraft={setDraft}
              onSay={(text) => send(learnerId, { operation: "say", text })} onMove={(move) => send(learnerId, move.command)} />
          </div>
        </div>
      </Shell>
    );
  }

  // The open problem's help (its worked example, hints) sits beside it on wide screens, so the problem, its answer
  // button and the help are all in view at once, as Khanmigo sits beside the exercise (UX pass 2026-12-22, A3).
  const lastTask = snap.turns.findLastIndex((t) => t.kind === "task");
  const help = live && wide ? snap.turns.slice(lastTask + 1).filter((t) => t.kind === "hint" || t.kind === "example") : [];
  const beside = new Set(help.map((t) => t.id));

  return (
    <Shell>
      <div className="coach">
        <header className="coach-title">
          <h1 className="coach-heading">{snap.concept?.title ?? "Learn"}</h1>
          {/* The skill is named, not linked: the sidebar's Skills list opens it, and a link here would be one more
              thing to press beside the problem (UX pass 2026-12-22, target T2). */}
          {snap.concept && <p className="text-ui text-ink-2">{snap.concept.skill_title}</p>}
        </header>
        <div className="coach-talk">
          <Thread turns={snap.turns} now={Date.parse(snap.now)} pending={saying} newFrom={newFrom} elsewhere={beside} />
          <div id="coach-now" tabIndex={-1} className="outline-none">
            {live && (
              <div className="card-flush coach-live overflow-hidden" onChange={showSubmit}>
                {surface?.surfaces ? (
                  <ExerciseSurface inThread busy={busy} surface={surface.surfaces.main} feedback={live.state.ruledOut.length > 0 && (
                    <NotYet why={live.feedback} many={live.state.ruledOut.length > 1} />
                  )} />
                ) : <Unreadable error={surface?.error} />}
              </div>
            )}
          </div>
          {/* Below the wide layout the side column is hidden, so the offer sits under the conversation (review F2). */}
          {!wide && <><LearnSaveOffer /><SavedHere path="/learn" inline /></>}
          <Composer notice={failed} support={support && <SupportSetting {...support} />} moves={snap.moves} solving={live !== null} busy={busy} draft={draft} inputRef={input} onDraft={setDraft}
            onSay={(text) => send(learnerId, { operation: "say", text })} onMove={(move) => send(learnerId, move.command)} />
        </div>
        <aside className="coach-side" aria-label="Help and progress">
          {help.length > 0 && (
            <div className="coach-side-help">
              {help.map((turn) => (
                <div key={turn.id} id={`turn-${turn.id}`} tabIndex={-1} data-new={turn.id >= newFrom || undefined} className="outline-none">
                  <Turn turn={turn} now={Date.parse(snap.now)} narrow />
                </div>
              ))}
            </div>
          )}
          {plant && plant.concept.id === snap.concept?.id && (
            <PlantCard concept={plant.concept} now={plant.now} waterKey={growth.water} pulseKey={growth.pulse} />
          )}
          {wide && <><LearnSaveOffer /><SavedHere path="/learn" inline /></>}
        </aside>
      </div>
    </Shell>
  );
}

/** Wide enough for the column beside the conversation (coach.css: 1024 px). */
function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return wide;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="page page-main">{children}</main>;
}

function Unreadable({ error }: { error?: string }) {
  return <div className="p-(--card-pad)">{error ? <p role="alert" className="text-attn">This problem couldn&apos;t be displayed. Try a different one.</p> : <Loading label="Setting out the problem" />}</div>;
}

function NotYet({ why, many }: { why: string | null; many: boolean }) {
  return (
    <div id="coach-feedback" tabIndex={-1} role="status" className="rounded-lg bg-sunk px-4 py-3 text-ink outline-none">
      <p><span className="font-semibold text-attn">Not yet.</span> {why ?? "Have another look, or take a hint."}</p>
      {many && <p className="mt-1 text-ink-2">Ruling out the rest would find the answer without showing you know it. A hint will do more for you here.</p>}
    </div>
  );
}

/** Picking a choice brings its answer button out from under the input. */
function showSubmit(event: React.FormEvent<HTMLElement>) {
  const button = event.currentTarget.querySelector('button[type="submit"]')?.getBoundingClientRect();
  const dock = document.querySelector(".coach-dock")?.getBoundingClientRect();
  if (!button || !dock || button.bottom <= dock.top - 12) return;
  window.scrollBy({ top: button.bottom - dock.top + 28, behavior: reducedMotion() ? "auto" : "smooth" });
}

/**
 * After each reply, put the page and the focus where the reply is. The first new thing goes to the top of the
 * screen when the rest doesn't fit under it; otherwise the page rests at the bottom, on the live problem.
 * A learner who is typing keeps the input. No keyboard pops up on phones for someone who was tapping.
 */
function settle({ first, before, next, typed, opening }: {
  first: number | null; before: CoachSnapshot | null; next: CoachSnapshot; typed: boolean; opening: boolean;
}) {
  afterLayout(() => {
    const newProblem = next.live && next.live.state.item.id !== before?.live?.state.item.id;
    const wrong = (next.live?.state.ruledOut.length ?? 0) > (before?.live?.state.ruledOut.length ?? 0);
    const turn = first === null ? null : document.getElementById(`turn-${first}`);
    const checking = next.live?.state.item.purpose === "check";
    const target = wrong && !newProblem
      ? document.getElementById("coach-feedback")
      : turn ?? (newProblem ? document.getElementById(TASK_HEADING_ID) : null);
    // Someone typing keeps the input, unless the control they used (Try again) has gone. A learner who has moved
    // to the input while the reply was on its way keeps it too, so a fast typist's Enter is never lost.
    const typing = document.activeElement?.id === "coach-say";
    if (!opening && !typing && (!typed || document.activeElement === document.body)) target?.focus({ preventScroll: true });
    if (checking) {
      window.scrollTo({ top: 0 });
      return;
    }
    const foot = document.documentElement.scrollHeight - window.innerHeight;
    if (wrong && !newProblem) {
      // Keep the reply and the answer button under it in view, so trying again is one pick and one press.
      const answer = target?.closest("form")?.querySelector('button[type="submit"]') ?? target;
      const box = answer?.getBoundingClientRect();
      const dock = document.querySelector(".coach-dock")?.getBoundingClientRect().top ?? window.innerHeight;
      if (box && box.bottom > dock - 12) window.scrollBy({ top: box.bottom - dock + 12, behavior: reducedMotion() ? "auto" : "smooth" });
      return;
    }
    if (opening) {
      // Start on the live problem, or on the example that leads into it; a short page doesn't move at all.
      const final = next.turns.at(-1);
      const lead = final?.kind === "example" ? document.getElementById(`turn-${final.id}`) : null;
      const inThread = lead && !lead.closest(".coach-side");
      window.scrollTo({ top: inThread ? Math.min(lead.getBoundingClientRect().top + window.scrollY - 16, foot) : foot });
      return;
    }
    // While a problem is open, the page rests on it: its choices and answer button stay above the input, and help
    // for it (beside it on wide screens, just above it on phones) never pushes the answer button out of view.
    if (next.live) {
      window.scrollTo({ top: foot, behavior: reducedMotion() ? "auto" : "smooth" });
      return;
    }
    const top = target ? target.getBoundingClientRect().top + window.scrollY - 16 : foot;
    window.scrollTo({ top: Math.min(top, foot), behavior: reducedMotion() ? "auto" : "smooth" });
  });
}
