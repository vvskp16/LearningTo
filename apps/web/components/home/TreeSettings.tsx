"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./tree-settings.css";

export type TreeStyle = Record<"branch" | "leaf" | "fruit" | "flower", { color: string; size: number; amount: number }>;

const storageKey = "learningto.treeStyle.v1";
const defaults: TreeStyle = {
  branch: { color: "#955834", size: 1, amount: 1 },
  leaf: { color: "#47b98a", size: 1, amount: 1 },
  fruit: { color: "#ec382a", size: 1, amount: 1 },
  flower: { color: "#ffc0cd", size: 1, amount: 1 },
};
const parts = ["branch", "leaf", "fruit", "flower"] as const;
const names = { branch: "Branches", leaf: "Leaves", fruit: "Fruit", flower: "Flowers" };

function validStyle(value: unknown): value is TreeStyle {
  if (!value || typeof value !== "object") return false;
  return parts.every((part) => {
    const entry = (value as Partial<TreeStyle>)[part];
    return (
      entry &&
      typeof entry.color === "string" &&
      /^#[a-f0-9]{6}$/i.test(entry.color) &&
      Number.isFinite(entry.size) &&
      entry.size >= 0.6 &&
      entry.size <= 1.6 &&
      Number.isFinite(entry.amount) &&
      entry.amount >= 0 &&
      entry.amount <= 1.5
    );
  });
}

export function useTreeStyle() {
  const [style, setStyle] = useState(defaults);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (validStyle(saved)) setStyle(saved);
    } catch {
      /* Storage may be disabled or contain an invalid value. */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(style));
    } catch {
      /* Settings still apply to the current session. */
    }
  }, [loaded, style]);
  return [style, setStyle] as const;
}

export function TreeSettings({ style, onChange }: { style: TreeStyle; onChange: (s: TreeStyle) => void }) {
  const [host, setHost] = useState<Element | null>(null);
  const [part, setPart] = useState<keyof TreeStyle>("branch");
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = style[part];
  const update = (change: Partial<typeof current>) => onChange({ ...style, [part]: { ...current, ...change } });
  function close() {
    setHost(null);
    trigger.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!host) return;
    panel.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [host]);

  return (
    <>
      <button
        type="button"
        className="tree-customize"
        ref={trigger}
        aria-expanded={!!host}
        aria-controls={host ? id : undefined}
        onClick={(event) => (host ? close() : setHost(event.currentTarget.closest(".th-stage")))}
      >
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M1 5h3m4 0h7M1 11h7m4 0h3" />
          <circle cx="6" cy="5" r="2" />
          <circle cx="10" cy="11" r="2" />
        </svg>
        Customize
      </button>
      {host &&
        createPortal(
          <div className="tree-settings" role="dialog" aria-label="Tree appearance" id={id} ref={panel} tabIndex={-1}>
            <div>
              <strong>Tree appearance</strong>
              <button type="button" onClick={close}>
                Done
              </button>
            </div>
            <label>
              Tree part
              <select value={part} onChange={(event) => setPart(event.target.value as keyof TreeStyle)}>
                {parts.map((key) => (
                  <option key={key} value={key}>
                    {names[key]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Color
              <input type="color" value={current.color} onChange={(event) => update({ color: event.target.value })} />
            </label>
            {(["size", "amount"] as const).map((key) => {
              const label =
                key === "size"
                  ? part === "branch"
                    ? "Thickness"
                    : "Size"
                  : part === "branch"
                    ? "Offshoot density"
                    : "Density";
              const percent = Math.round(current[key] * 100) + "%";
              return (
                <label key={key}>
                  {label}
                  <span aria-hidden="true">{percent}</span>
                  <input
                    type="range"
                    min={key === "size" ? 0.6 : 0}
                    max={key === "size" ? 1.6 : 1.5}
                    step={0.05}
                    value={current[key]}
                    aria-valuetext={percent}
                    onChange={(event) => update({ [key]: event.target.valueAsNumber })}
                  />
                </label>
              );
            })}
            <button type="button" onClick={() => onChange(defaults)}>
              Reset all styles
            </button>
          </div>,
          host,
        )}
    </>
  );
}
