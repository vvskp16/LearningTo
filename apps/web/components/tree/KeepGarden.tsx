"use client";

import { useEffect, useRef, useState } from "react";
import { gardenLink } from "@/lib/api/learner";
import { btn } from "@/lib/ui";

/**
 * The garden lives in this browser; its private link opens it anywhere. The
 * link is copied, never printed, because anyone who has it can use the garden.
 * Only if copying fails is it shown, so the learner can still keep it.
 */
export function KeepGarden({ id }: { id: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(gardenLink(id));
      setState("copied");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setState("idle"), 4000);
    } catch {
      setState("failed");
    }
  };
  return (
    <section aria-labelledby="keep-h" className="tree-card p-4">
      <h2 id="keep-h" className="font-display text-lg font-bold">Keep this garden</h2>
      <p className="mt-1 text-sm text-pretty text-ink-2">
        It lives in this browser only. Your private garden link opens it on another device. Keep the link to yourself: anyone who has
        it can use your garden.
      </p>
      <button type="button" className={btn.secondary + " mt-3 min-h-11 text-sm"} onClick={copy}>
        Copy your garden link
      </button>
      <p role="status" className={`text-sm text-ink-2 ${state === "idle" ? "" : "mt-2"}`}>
        {state === "copied" ? "Link copied. Paste it somewhere private, such as a password manager." : state === "failed" ? "Couldn't copy the link. Select it below and copy it yourself." : ""}
      </p>
      {state === "failed" && (
        <>
          <label htmlFor="garden-link" className="sr-only">Your garden link</label>
          <input
            id="garden-link"
            readOnly
            value={gardenLink(id)}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-2 w-full rounded-md border border-rule bg-sunk px-3 py-2 font-mono text-sm text-ink-2"
          />
        </>
      )}
    </section>
  );
}
