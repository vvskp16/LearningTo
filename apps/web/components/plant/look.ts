"use client";
/**
 * How plants are drawn across the app: a paper field journal or a night
 * glasshouse. One setting for the whole app, kept on this device.
 */
import { useSyncExternalStore } from "react";
import type { PlantLook } from "@/lib/plant/scene";

const KEY = "learningto.plant-look";
const listeners = new Set<() => void>();

export const PLANT_LOOKS: { value: PlantLook; label: string }[] = [
  { value: "journal", label: "Field journal" },
  { value: "glasshouse", label: "Night glasshouse" },
];

function read(): PlantLook {
  try {
    return localStorage.getItem(KEY) === "glasshouse" ? "glasshouse" : "journal";
  } catch {
    return "journal";
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) fn();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function setPlantLook(look: PlantLook) {
  try {
    localStorage.setItem(KEY, look);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  listeners.forEach((fn) => fn());
}

export function usePlantLook(): PlantLook {
  return useSyncExternalStore(subscribe, read, () => "journal");
}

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
