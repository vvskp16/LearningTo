"use client";

import { PLANT_LOOKS, setPlantLook, usePlantLook } from "./look";

/** Day or night drawings for every plant in the app. Same words at every width. */
export function LookSwitch({ className = "" }: { className?: string }) {
  const look = usePlantLook();
  return (
    <div
      role="group"
      aria-label="Plant drawings"
      title="How plants are drawn"
      className={`flex rounded-md border border-deck-rule p-0.5 text-[13px] ${className}`}
    >
      {PLANT_LOOKS.map((l) => (
        <button
          key={l.value}
          type="button"
          aria-pressed={look === l.value}
          onClick={() => setPlantLook(l.value)}
          className="min-h-8 rounded px-2.5 py-1 text-on-deck-2 hover:text-on-deck aria-pressed:bg-deck-2 aria-pressed:text-on-deck"
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
