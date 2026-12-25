"use client";
/**
 * Home's place for saving the garden (design-system "Bringing learners back"): after a sign-in, one line that
 * it's saved and the reminders question; a dead garden link said once; otherwise the save offer, once, for a
 * guest with progress who hasn't answered it.
 */
import { currentAccount, sittingEnded } from "@/lib/auth/account";
import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { canAskReminders, RemindersQuestion, SaveOffer } from "@/components/account/Account";
import { conceptCheckAt } from "@/lib/api/garden";
import { takeGoneLink } from "@/lib/api/learner";
import type { ApiGarden } from "@/lib/api/types";
import { firstReminderDay } from "@/lib/home/calm";

type Saved = "new" | "merged" | "back";

const SAVED = "learningto.saved";

/** Activity this recent is the visit under way (the API's SITTING). */
const SITTING_MS = 6 * 60 * 60 * 1000;

export function HomeAccount({ garden, now, started }: { garden: ApiGarden; now: number; started: boolean }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [gone, setGone] = useState(false);
  const [deleted, setDeleted] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    // Kept for this tab until the reminders question is answered, so a reload asks it again (review F16).
    const s = url.searchParams.get("saved") ?? (currentAccount() ? sessionStorage.getItem(SAVED) : null);
    if (s === "new" || s === "merged" || s === "back") {
      setSaved(s);
      // Kept only while there is a question to answer; with none, the card shows once (review N11).
      if (canAskReminders()) sessionStorage.setItem(SAVED, s);
      else sessionStorage.removeItem(SAVED);
      url.searchParams.delete("saved");
      window.history.replaceState(window.history.state, "", url);
    }
    if (url.searchParams.get("deleted") === "1") {
      setDeleted(true);
      url.searchParams.delete("deleted");
      window.history.replaceState(window.history.state, "", url);
    }
    setGone(takeGoneLink());
  }, []);

  if (saved) {
    return <SavedCard garden={garden} now={now} saved={saved} onAsked={() => sessionStorage.removeItem(SAVED)} />;
  }
  if (deleted) {
    return <p role="status" className="card text-sm text-ink-2">Your account and garden are deleted. This is a new garden, kept in this browser.</p>;
  }
  if (gone) {
    return (
      <p role="status" className="card text-sm text-ink-2">
        That garden isn&apos;t here any more: it was saved to an account or deleted. To open a saved garden, sign in from the menu.
      </p>
    );
  }
  // After the first sitting, not during it: a sitting ended with Stop, or progress from an earlier visit (review F1).
  const earlier = garden.beds.some((b) =>
    b.concepts.some((c) => c.memory && now - Date.parse(c.memory.last_review_at) > SITTING_MS),
  );
  return <SaveOffer ready={started && (earlier || sittingEnded())} />;
}

/** "Your garden is saved", with the reminders question once, wherever the sign-in came back to. */
export function SavedCard({ garden, now, saved, onAsked }: { garden: ApiGarden; now: number; saved: Saved; onAsked?: () => void }) {
  const [asked, setAsked] = useState(false);
  const next = garden.beds
    .flatMap((b) => b.concepts.map((c) => conceptCheckAt(c, b)))
    .filter((t): t is number => t !== null)
    .sort((a, b) => a - b)[0];
  return (
    <section aria-labelledby="saved-h" className="card reveal">
      <h2 id="saved-h" className="font-display text-lg font-bold">Your garden is saved</h2>
      <p role="status" className="mt-1 text-sm text-ink-2">
        {saved === "merged" ? "What you did on this device was added to it." : "Sign in on any device to open it."}
      </p>
      {!asked && (
        <div className="mt-3">
          <RemindersQuestion learnerId={garden.learner.id} day={next ? firstReminderDay(next, now) : null} onDone={() => {
              onAsked?.();
              setAsked(true);
            }}
          />
        </div>
      )}
    </section>
  );
}

/**
 * A sign-in started on a page other than Home comes back to that page (acceptance B3, review N6), and the saved
 * card shows at its top there, once. Home keeps its own card in the right column.
 */
export function SavedHere({ path }: { path: string }) {
  const [shown, setShown] = useState<{ saved: Saved; garden: ApiGarden; at: string } | null>(null);
  useEffect(() => {
    if (path === "/") return;
    const url = new URL(window.location.href);
    const s = url.searchParams.get("saved");
    if (s !== "new" && s !== "merged" && s !== "back") return;
    url.searchParams.delete("saved");
    window.history.replaceState(window.history.state, "", url);
    const id = localStorage.getItem("learningto.learner");
    if (!id || !currentAccount()) return;
    let live = true;
    void api.garden(id).then((garden) => live && setShown({ saved: s, garden, at: path })).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [path]);
  if (!shown || shown.at !== path) return null;
  return (
    <div className="page pt-3">
      <SavedCard garden={shown.garden} now={Date.now()} saved={shown.saved} />
    </div>
  );
}
