"use client";
/**
 * Plants are drawn in the night glasshouse look everywhere, to match the night world (app/world.css).
 * The paper journal look stays in the engine and can be asked for with the Plant `look` prop.
 */
import { useSyncExternalStore } from "react";

const REDUCE = "(prefers-reduced-motion: reduce)";
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (fn) => {
      const mq = window.matchMedia(REDUCE);
      mq.addEventListener("change", fn);
      return () => mq.removeEventListener("change", fn);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}
