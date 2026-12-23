"use client";
/**
 * Home's place for saving the garden (design-system "Bringing learners back"): after a sign-in, one line that
 * it's saved and the reminders question; a dead garden link said once; otherwise the save offer, once, for a
 * guest with progress who hasn't answered it.
 */
import { useEffect, useState } from "react";
import { RemindersQuestion, SaveOffer } from "@/components/account/Account";
import { conceptCheckAt } from "@/lib/api/garden";
import { takeGoneLink } from "@/lib/api/learner";
import type { ApiGarden } from "@/lib/api/types";
import { firstReminderDay } from "@/lib/home/calm";

type Saved = "new" | "merged" | "back";

export function HomeAccount({ garden, now, started }: { garden: ApiGarden; now: number; started: boolean }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [asked, setAsked] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    const s = url.searchParams.get("saved");
    if (s === "new" || s === "merged" || s === "back") {
      setSaved(s);
      url.searchParams.delete("saved");
      window.history.replaceState(window.history.state, "", url);
    }
    setGone(takeGoneLink());
  }, []);

  if (saved) {
    const next = garden.beds
      .flatMap((b) => b.concepts)
      .map(conceptCheckAt)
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
            <RemindersQuestion learnerId={garden.learner.id} day={next ? firstReminderDay(next, now) : null} onDone={() => setAsked(true)} />
          </div>
        )}
      </section>
    );
  }
  if (gone) {
    return (
      <p role="status" className="card text-sm text-ink-2">
        That garden link no longer works: the garden was saved to an account. Sign in from the menu to open it.
      </p>
    );
  }
  return <SaveOffer ready={started} />;
}
