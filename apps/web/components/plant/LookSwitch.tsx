"use client";

import { PLANT_LOOKS, setPlantLook, usePlantLook } from "./look";

/** Field journal or night glasshouse, for every plant in the app. */
export function LookSwitch({ className = "" }: { className?: string }) {
  const look = usePlantLook();
  return (
    <div role="group" aria-label="Plant look" className={`flex rounded-md border border-deck-rule p-0.5 text-[13px] ${className}`}>
      {PLANT_LOOKS.map((l) => (
        <button
          key={l.value}
          type="button"
          aria-pressed={look === l.value}
          onClick={() => setPlantLook(l.value)}
          className="rounded px-2 py-1 text-on-deck-2 hover:text-on-deck aria-pressed:bg-deck-2 aria-pressed:text-on-deck"
        >
          <span className="sm:hidden">{l.value === "journal" ? "Day" : "Night"}</span>
          <span className="hidden sm:inline">{l.label}</span>
        </button>
      ))}
    </div>
  );
}
