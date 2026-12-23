"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { goneLinkPending, startingLearner } from "@/lib/api/learner";

/** Set by the app shell once the first page of a visit has opened (components/app/AppShell.tsx). */
export const ENTERED = "learningto.entered";

/**
 * Someone arriving for the first time, with no garden in this browser and no link to follow, starts where the chat
 * apps start: one question and the input (/learn's empty conversation), one press from their first problem. The
 * garden is one link away in the sidebar. A later visit, a link into the garden or a press of "Your garden" lands
 * here as usual (UX pass 2026-12-22, scenario A1). It is a push, not a replace, so Back from the first problem comes
 * here, to the garden with the new skill in it (review F4), not off the site.
 */
export function FirstVisit() {
  const router = useRouter();
  useEffect(() => {
    let first = false;
    try {
      first = sessionStorage.getItem(ENTERED) === null && window.location.search === "";
    } catch {
      return;
    }
    if (!first) return;
    let live = true;
    void startingLearner().then((id) => {
      // A garden link that no longer opens stays on Home, which says why (sign-in, 2026-12-23).
      if (live && !id && !goneLinkPending()) router.push("/learn");
    });
    return () => {
      live = false;
    };
  }, [router]);
  return null;
}
