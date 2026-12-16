"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./tree-settings.css";

// Only the branch has a colour: leaves, flowers and fruit are drawn as stage glyphs, which ignore colour settings.
// Their size still scales the marker. Saved values from before that change may still carry colours; they are dropped on read.
type Sized = { size: number };
export type TreeStyle = {
  branch: Sized & { color: string; amount: number };
  leaf: Sized;
  fruit: Sized;
  flower: Sized;
};
/** A part as the panel edits it. Leaves, fruit and flowers have no colour or density control. */
type Editable = { color?: string; size: number; amount?: number };

const storageKey = "learningto.treeStyle.v1";
const defaults: TreeStyle = {
  branch: { color: "#955834", size: 1, amount: 1 },
  leaf: { size: 1 },
  fruit: { size: 1 },
  flower: { size: 1 },
};
const parts = ["branch", "leaf", "fruit", "flower"] as const;
const names = { branch: "Branches", leaf: "Leaves", fruit: "Fruit", flower: "Flowers" };

const isSize = (value: unknown): value is number => typeof value === "number" && value >= 0.6 && value <= 1.6;
const isAmount = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1.5;

/** Reads saved settings tolerantly: unknown fields are ignored, and an invalid value falls back to the defaults. */
function readStyle(value: unknown): TreeStyle | null {
  if (!value || typeof value !== "object") return null;
  const saved = value as Partial<Record<keyof TreeStyle, Record<string, unknown>>>;
  const branch = saved.branch;
  if (!branch || typeof branch.color !== "string" || !/^#[a-f0-9]{6}$/i.test(branch.color)) return null;
  if (!isSize(branch.size) || !isAmount(branch.amount)) return null;
  const sized = (part: "leaf" | "fruit" | "flower"): Sized | null => {
    const size = saved[part]?.size;
    return isSize(size) ? { size } : null;
  };
  const leaf = sized("leaf");
  const fruit = sized("fruit");
  const flower = sized("flower");
  if (!leaf || !fruit || !flower) return null;
  return { branch: { color: branch.color, size: branch.size, amount: branch.amount }, leaf, fruit, flower };
}

export function useTreeStyle() {
  const [style, setStyle] = useState(defaults);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = readStyle(JSON.parse(localStorage.getItem(storageKey) ?? "null"));
      if (saved) setStyle(saved);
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
  const current: Editable = style[part];
  const update = (change: Partial<Editable>) => onChange({ ...style, [part]: { ...current, ...change } });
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
        className="tree-customize tree-control"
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
            {current.color !== undefined && (
              <label>
                Color
                <input type="color" value={current.color} onChange={(event) => update({ color: event.target.value })} />
              </label>
            )}
            {(["size", "amount"] as const).map((key) => {
              const value = current[key];
              if (value === undefined) return null;
              const label = key === "size" ? (part === "branch" ? "Thickness" : "Size") : "Offshoot density";
              const percent = Math.round(value * 100) + "%";
              return (
                <label key={key}>
                  {label}
                  <span aria-hidden="true">{percent}</span>
                  <input
                    type="range"
                    min={key === "size" ? 0.6 : 0}
                    max={key === "size" ? 1.6 : 1.5}
                    step={0.05}
                    value={value}
                    aria-valuetext={percent}
                    onChange={(event) => update({ [key]: event.target.valueAsNumber })}
                  />
                </label>
              );
            })}
            <p>Only your practice and checks change what grows.</p>
            <button type="button" onClick={() => onChange(defaults)}>
              Reset all styles
            </button>
          </div>,
          host,
        )}
    </>
  );
}
