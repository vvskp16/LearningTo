"use client";
/** The one-time note that points a new visitor to the quick tour. It is not a dialog and never takes focus. */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ApiGarden } from "@/lib/api/types";

const SEEN = "learningto.tour-seen";
const SEEN_EVENT = "learningto:tour-seen";

export function markTourSeen(): void {
  try {
    localStorage.setItem(SEEN, "1");
  } catch { /* Private browsing: the note may show again on the next visit. */ }
  window.dispatchEvent(new Event(SEEN_EVENT));
}

/** Shown to someone who has not picked a skill yet who has neither closed the note nor seen the tour. */
export function useTourHint(path: string, loaded: boolean, garden: ApiGarden | null): boolean {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const read = () => {
      try {
        setSeen(localStorage.getItem(SEEN) !== null);
      } catch {
        setSeen(true);
      }
    };
    read();
    const done = () => setSeen(true);
    window.addEventListener(SEEN_EVENT, done);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(SEEN_EVENT, done);
      window.removeEventListener("storage", read);
    };
  }, []);
  const started = garden?.beds.some((b) => b.planted) ?? false;
  return !seen && loaded && !started && path !== "/how";
}

export function TourHint({ where }: { where: "bar" | "side" }) {
  // Focus goes to the way back to the tour, not to nowhere.
  const close = () => {
    document.querySelector<HTMLElement>(where === "bar" ? ".app-bar button" : '.app-side a[href="/how"]')?.focus();
    markTourSeen();
  };
  return (
    <div className={`tour-hint reveal ${where === "bar" ? "tour-hint-bar" : "tour-hint-side"}`}>
      <Link href="/how" className="flex min-h-11 flex-1 items-center px-3 font-medium">
        New here? Take a quick tour<span aria-hidden="true">&nbsp;›</span>
      </Link>
      <button type="button" className="tour-hint-close" onClick={(e) => e.detail < 2 && close()}>
        <span aria-hidden="true">×</span>
        <span className="sr-only">Close the tour note</span>
      </button>
    </div>
  );
}
