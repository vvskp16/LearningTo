"use client";
/**
 * One planted skill as a farm valley in 3D. Each area is a field, each
 * concept a block of tree rows in it; fields higher up the valley build on
 * the ones below, and their roads stay grassed over until they open.
 *
 * The whole valley shows on load. Tap a field's sign to fly to it, drag to
 * look around, scroll or pinch to come closer. The panel beside the stage
 * says the same things in words and is the way in for keyboards and screen
 * readers: the 3D scene itself is decoration.
 *
 * three.js loads only here, on demand. Without WebGL the flat estate map is
 * shown instead.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePlantLook, useReducedMotion } from "@/components/plant/look";
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept, ApiPlot } from "@/lib/api/types";
import { plantStatus, STATUS_CLASS } from "@/lib/orchard/status";
import type { PlantState } from "@/lib/plant/lifecycle";
import { btn } from "@/lib/ui";
import { blockLook, fieldClosed, layoutValley } from "@/lib/valley/layout";
import { Estate } from "./Estate";
import { HealthStrip } from "./HealthBar";
import type { ValleyHandle, ValleyModel } from "./valley/scene";

interface FieldInfo {
  id: string;
  title: string;
  summary: string;
  concepts: ApiConcept[];
  states: PlantState[];
  growing: number;
  due: number;
  closed: boolean;
  after: string[];
}

function webglOk(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function Valley({ bed, now, target, hasPrimary }: { bed: ApiPlot; now: number; target: number; hasPrimary: boolean }) {
  const skillId = bed.skill.id;
  const look = usePlantLook();
  const reduced = useReducedMotion();

  // The layout depends only on which concepts sit where, so new progress never rebuilds the scene.
  const shape = bed.areas.map((a) => `${a.id}:${a.concepts.join(",")}`).join("|") + "#" + bed.concepts.map((c) => `${c.id}@${c.col}.${c.row}`).join(",");
  const shapeRef = useRef({ shape, areas: bed.areas, concepts: bed.concepts });
  if (shapeRef.current.shape !== shape) shapeRef.current = { shape, areas: bed.areas, concepts: bed.concepts };
  const layout = useMemo(() => layoutValley(shapeRef.current.areas, shapeRef.current.concepts), [shape]); // eslint-disable-line react-hooks/exhaustive-deps

  const byId = useMemo(() => new Map(bed.concepts.map((c) => [c.id, c])), [bed.concepts]);
  const states = useMemo(() => new Map(bed.concepts.map((c) => [c.id, plantFor(c, now, target)])), [bed.concepts, now, target]);
  const fields = useMemo<FieldInfo[]>(
    () =>
      layout.fields.map((f) => {
        const concepts = f.conceptIds.map((id) => byId.get(id)!);
        const area = bed.areas.find((a) => a.id === f.id);
        const after = new Set<string>();
        for (const c of concepts)
          for (const p of c.prerequisites) {
            const owner = bed.areas.find((a) => a.concepts.includes(p));
            if (owner && owner.id !== f.id) after.add(owner.title);
          }
        return {
          id: f.id,
          title: f.title,
          summary: area?.summary ?? f.summary,
          concepts,
          states: concepts.map((c) => states.get(c.id)!),
          growing: concepts.filter((c) => c.memory).length,
          due: concepts.filter((c) => c.due).length,
          closed: fieldClosed(concepts),
          after: [...after],
        };
      }),
    [layout, byId, states, bed.areas],
  );
  const model = useMemo<ValleyModel>(
    () => ({
      areas: Object.fromEntries(fields.map((f) => [f.id, { title: f.title, growing: f.growing, total: f.concepts.length, due: f.due, closed: f.closed, start: f.concepts.some((c) => c.suggested) }])),
      concepts: Object.fromEntries(
        bed.concepts.map((c) => {
          const s = states.get(c.id)!, st = plantStatus(c, s, byId);
          return [c.id, { title: c.title, status: st.text, tone: st.tone, look: blockLook(c, s), needs: c.prerequisites }];
        }),
      ),
    }),
    [fields, bed.concepts, states, byId],
  );

  // ---------------------------------------------------------------- what is open: a field (kept in the URL) and a concept
  const [focus, setFocus] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const selRef = useRef(sel);
  selRef.current = sel;
  const handle = useRef<ValleyHandle | null>(null);
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const writeUrl = useCallback(
    (id: string | null, push: boolean) => {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set("area", `${skillId}:${id}`);
      else url.searchParams.delete("area");
      if (push) window.history.pushState({ lt: "area" }, "", url);
      else window.history.replaceState(id ? { lt: "area" } : null, "", url);
    },
    [skillId],
  );

  const open = useCallback(
    (id: string) => {
      writeUrl(id, !focusRef.current);
      setFocus(id);
      setSel((s) => (s && layout.blocks[s]?.fieldId === id ? s : null));
      handle.current?.view(id, true);
      requestAnimationFrame(() => {
        panelHeading.current?.focus({ preventScroll: true });
        const top = stageRef.current?.getBoundingClientRect().top ?? 0;
        if (top < -40 || top > window.innerHeight * 0.5) stageRef.current?.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
      });
    },
    [writeUrl, layout, reduced],
  );
  const leave = useCallback(() => {
    setSel(null);
    if (window.history.state?.lt === "area") {
      window.history.back();
      return;
    }
    writeUrl(null, false);
    setFocus(null);
    handle.current?.view(null, true);
  }, [writeUrl]);

  useEffect(() => {
    const read = () => {
      const v = new URLSearchParams(window.location.search).get("area");
      const [s, a] = v?.split(":") ?? [];
      const next = s === skillId && layout.fields.some((f) => f.id === a) ? a : null;
      setFocus(next);
      setSel((c) => (c && next && layout.blocks[c]?.fieldId === next ? c : null));
      handle.current?.view(next, true);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [skillId, layout]);

  useEffect(() => {
    if (!focus && !sel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (selRef.current) setSel(null);
      else leave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, sel, leave]);

  // ---------------------------------------------------------------- the scene
  const [mode, setMode] = useState<"loading" | "ready" | "flat">("loading");
  const hostRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef(model);
  modelRef.current = model;
  const lookRef = useRef(look);
  lookRef.current = look;
  const events = useRef({ open, setSel, setFocus, writeUrl });
  events.current = { open, setSel, setFocus, writeUrl };

  useEffect(() => {
    if (!webglOk()) {
      setMode("flat");
      return;
    }
    let dead = false;
    let made: ValleyHandle | null = null;
    import("./valley/scene")
      .then(({ createValley }) => {
        if (dead || !hostRef.current) return;
        made = createValley(
          hostRef.current,
          layout,
          modelRef.current,
          { look: lookRef.current === "glasshouse" ? "evening" : "day", reduced },
          {
            onOpenArea: (id) => events.current.open(id),
            onNear: (id) => {
              // The person wandered close to a field, or back out: follow without flying.
              events.current.writeUrl(id, false);
              events.current.setFocus(id);
              events.current.setSel((s) => (s && id && layout.blocks[s]?.fieldId === id ? s : null));
            },
            onSelect: (id) => {
              events.current.setSel(id);
              if (id) {
                const fid = layout.blocks[id].fieldId;
                if (focusRef.current !== fid) {
                  events.current.writeUrl(fid, !focusRef.current);
                  events.current.setFocus(fid);
                }
              }
            },
            onReady: () => !dead && setMode("ready"),
          },
        );
        if (!made) {
          setMode("flat");
          return;
        }
        handle.current = made;
        made.view(focusRef.current, false);
        made.select(selRef.current);
      })
      .catch(() => !dead && setMode("flat"));
    return () => {
      dead = true;
      made?.destroy();
      handle.current = null;
    };
  }, [layout, reduced]);

  useEffect(() => handle.current?.update(model), [model]);
  useEffect(() => handle.current?.setLook(look === "glasshouse" ? "evening" : "day"), [look]);
  useEffect(() => handle.current?.select(sel), [sel]);

  if (mode === "flat") return <Estate bed={bed} now={now} target={target} />;

  const focused = fields.find((f) => f.id === focus) ?? null;
  const index = focused ? fields.indexOf(focused) : -1;
  const chosen = sel ? byId.get(sel) ?? null : null;
  const night = look === "glasshouse";

  return (
    <section aria-labelledby={`valley-${skillId}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`valley-${skillId}`} className="font-display text-2xl font-bold">
          {bed.skill.title}
        </h2>
        <p className="text-sm text-ink-3">{focus ? "Drag to look around, Esc to step back" : "Tap a field's sign to go closer"}</p>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ---------------- the stage */}
        <div
          ref={stageRef}
          className="relative -mx-6 h-[clamp(420px,72svh,640px)] scroll-mt-4 overflow-hidden bg-[#dbe6e8] sm:mx-0 sm:rounded-xl sm:border sm:border-rule"
          style={night ? { background: "linear-gradient(#4a6aa0, #f4c28f)" } : { background: "linear-gradient(#5f97d6, #dde8ec 60%, #8eb257 60%)" }}
        >
          <div ref={hostRef} className="absolute inset-0 select-none" />
          {mode === "loading" && (
            <p className="absolute inset-x-0 top-1/3 text-center text-sm font-medium text-white/90 [text-shadow:0_1px_3px_rgba(0,0,0,.35)]" role="status">
              Opening the valley…
            </p>
          )}
          {mode === "ready" && (
            <>
              {focus && (
                <button type="button" onClick={leave} className="absolute left-3 top-3 rounded-full bg-[#fbf8f0]/95 px-3.5 py-2 text-sm font-medium text-ink shadow-md hover:bg-white">
                  ← Whole valley
                </button>
              )}
              <div className="absolute bottom-3 right-3 flex flex-col overflow-hidden rounded-xl bg-[#fbf8f0]/95 shadow-md">
                <button type="button" aria-label="Zoom in" onClick={() => handle.current?.zoom(0.7)} className="h-11 w-11 text-xl leading-none text-ink hover:bg-white">
                  +
                </button>
                <span className="mx-2 h-px bg-rule" />
                <button type="button" aria-label="Zoom out" onClick={() => handle.current?.zoom(1.43)} className="h-11 w-11 text-xl leading-none text-ink hover:bg-white">
                  −
                </button>
              </div>
            </>
          )}
        </div>

        {/* ---------------- the panel */}
        <aside className="rounded-xl border border-rule bg-surface p-4" aria-live="polite">
          {chosen ? (
            <ConceptPanel
              c={chosen}
              s={states.get(chosen.id)!}
              byId={byId}
              states={states}
              skillId={skillId}
              hasPrimary={hasPrimary}
              onPick={setSel}
              onBack={() => setSel(null)}
              fieldTitle={focused?.title ?? ""}
            />
          ) : focused ? (
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wide text-ink-3">
                Field {index + 1} of {fields.length}
              </p>
              <h3 ref={panelHeading} tabIndex={-1} className="mt-0.5 font-display text-xl font-bold outline-none">
                {focused.title}
              </h3>
              <p className="mt-1 text-sm text-ink-2">{focused.summary}</p>
              <FieldCounts f={focused} className="mt-3" />
              <ul className="mt-3 divide-y divide-rule border-y border-rule">
                {focused.concepts.map((c, i) => {
                  const st = plantStatus(c, focused.states[i], byId);
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => setSel(c.id)} className="flex w-full items-center gap-2 py-2 text-left hover:bg-sunk">
                        <span className="min-w-0 flex-1 truncate text-[15px]">{c.title}</span>
                        <span className={`max-w-[55%] shrink-0 truncate rounded-full px-2 text-xs leading-5 ${STATUS_CLASS[st.tone]}`}>{st.text}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 flex items-center justify-between gap-2 text-sm">
                {index > 0 ? (
                  <button type="button" className={btn.quiet} onClick={() => open(fields[index - 1].id)}>
                    ← {fields[index - 1].title}
                  </button>
                ) : (
                  <span />
                )}
                {index < fields.length - 1 && (
                  <button type="button" className={btn.quiet} onClick={() => open(fields[index + 1].id)}>
                    {fields[index + 1].title} →
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div>
              <h3 className="font-display text-lg font-bold">{fields.length === 1 ? "One field" : `${fields.length} fields`}</h3>
              <p className="text-sm text-ink-3">{bed.skill.summary}</p>
              <ul className="mt-3 space-y-2">
                {fields.map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => open(f.id)} className="w-full rounded-lg border border-rule px-3 py-2.5 text-left hover:border-rule-strong hover:bg-sunk">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="font-medium">{f.title}</span>
                        <span className="text-xs text-ink-3">Go closer →</span>
                      </span>
                      <FieldCounts f={f} className="mt-1.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!chosen && (
            <Link className={`${btn.quiet} mt-3 text-sm`} href={`/skills/${skillId}`}>
              See how the concepts connect
            </Link>
          )}
        </aside>
      </div>
    </section>
  );
}

function FieldCounts({ f, className = "" }: { f: FieldInfo; className?: string }) {
  return (
    <div className={className}>
      <HealthStrip states={f.states} />
      <p className="mt-1.5 flex flex-wrap gap-x-3 text-[13px] text-ink-3">
        <span>
          <span className="font-mono text-ink-2">{f.growing}</span> of <span className="font-mono text-ink-2">{f.concepts.length}</span> growing
        </span>
        {f.due > 0 && (
          <span className="font-medium text-help">
            <span className="font-mono">{f.due}</span> {f.due === 1 ? "needs" : "need"} a check
          </span>
        )}
        {f.closed && f.after.length > 0 && <span>Opens after {f.after.join(" and ")}</span>}
      </p>
    </div>
  );
}

function ConceptPanel({
  c,
  s,
  byId,
  states,
  skillId,
  hasPrimary,
  onPick,
  onBack,
  fieldTitle,
}: {
  c: ApiConcept;
  s: PlantState;
  byId: Map<string, ApiConcept>;
  states: Map<string, PlantState>;
  skillId: string;
  hasPrimary: boolean;
  onPick: (id: string) => void;
  onBack: () => void;
  fieldTitle: string;
}) {
  const st = plantStatus(c, s, byId);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), [c.id]);
  const main = hasPrimary ? btn.secondary : btn.primary;
  return (
    <div>
      <button type="button" onClick={onBack} className={`${btn.quiet} -ml-1 text-sm`}>
        ← {fieldTitle || "Back"}
      </button>
      <h3 ref={heading} tabIndex={-1} className="mt-1 font-display text-xl font-bold outline-none">
        {c.title}
      </h3>
      <p className={`mt-1 inline-block rounded-full px-2 text-xs leading-5 ${STATUS_CLASS[st.tone]}`}>{st.text}</p>
      <p className="mt-2 text-sm text-ink-2">{c.summary}</p>

      {c.prerequisites.length > 0 && (
        <div className="mt-3">
          <p className="text-[13px] font-medium text-ink-3">Grows from</p>
          <ul className="mt-1 space-y-1">
            {c.prerequisites.map((id) => {
              const p = byId.get(id);
              if (!p) return null;
              const pst = plantStatus(p, states.get(id)!, byId);
              return (
                <li key={id}>
                  <button type="button" onClick={() => onPick(id)} className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left text-sm hover:bg-sunk">
                    <span className="min-w-0 flex-1 truncate">{p.title}</span>
                    <span className={`max-w-[55%] shrink-0 truncate rounded-full px-2 text-xs leading-5 ${STATUS_CLASS[pst.tone]}`}>{pst.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {c.due ? (
          <>
            <Link href={`/check?concept=${c.id}`} className={main}>
              Take the check
            </Link>
            <Link href={`/practice/${c.id}`} className={btn.secondary}>
              Practise
            </Link>
          </>
        ) : (
          <>
            <Link href={`/practice/${c.id}`} className={c.memory ? btn.secondary : main}>
              {c.memory ? "Practise" : "Try a problem"}
            </Link>
            {c.can_check && (
              <Link href={`/check?concept=${c.id}`} className={btn.secondary}>
                Check early
              </Link>
            )}
          </>
        )}
      </div>
      <Link className={`${btn.quiet} mt-3 text-sm`} href={`/skills/${skillId}?c=${c.id}`}>
        Open in the skill bed
      </Link>
    </div>
  );
}
