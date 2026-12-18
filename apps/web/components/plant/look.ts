"use client";
/**
 * Plants are drawn in the paper journal look everywhere, to match the daybreak world (app/world.css).
 * The night glasshouse look stays in the engine and can be asked for with the Plant `look` prop.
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
