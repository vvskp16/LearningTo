"use client";

import { useEffect, useState } from "react";
import { gardenLink } from "@/lib/api/learner";
import { btn } from "@/lib/ui";

/** The garden lives in this browser; its link opens it anywhere. */
export function KeepGarden({ id }: { id: string }) {
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setLink(gardenLink(id)), [id]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <section aria-labelledby="keep-h" className="rounded-2xl border border-rule bg-surface p-5">
      <h2 id="keep-h" className="font-display text-lg font-bold">Keep this garden</h2>
      <p className="mt-1 max-w-2xl text-sm text-ink-2">
        It lives in this browser only. Your garden link opens it on any device. Keep it private: anyone with it can use your
        garden.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="garden-link" className="sr-only">Your garden link</label>
        <input
          id="garden-link"
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 basis-64 rounded-md border border-rule bg-sunk px-3 py-2 font-mono text-sm text-ink-2"
        />
        <button type="button" className={btn.secondary + " min-h-11"} onClick={copy} disabled={!link}>
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </section>
  );
}
