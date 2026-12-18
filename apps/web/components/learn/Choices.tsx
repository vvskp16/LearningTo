"use client";
import { useEffect, useRef } from "react";
import { choiceIndexForKey, typesText } from "./choice-keys";

/** The answer choices: one radio group, with wrong picks marked in amber, never red. */
export function Choices({
  choices,
  selected,
  onSelect,
  ruledOut,
  correctId,
  disabled,
}: {
  choices: { id: string; label: string }[];
  selected: string | null;
  onSelect: (id: string) => void;
  ruledOut: Set<string>;
  correctId?: string | null;
  disabled?: boolean;
}) {
  const group = useRef<HTMLFieldSetElement>(null);
  const latest = useRef({ choices, ruledOut, onSelect, disabled });
  useEffect(() => { latest.current = { choices, ruledOut, onSelect, disabled }; });

  // Letter keys: a to d pick the badged choice while focus is anywhere in the question (its heading,
  // the choices; the surface marks it with data-question), but never in a text field. They select only; the answer button submits.
  useEffect(() => {
    const scope = group.current?.closest("[data-question]") ?? group.current;
    if (!scope) return;
    const onKey = (event: KeyboardEvent) => {
      const { choices: list, ruledOut: out, onSelect: select, disabled: off } = latest.current;
      const focused = document.activeElement;
      if (off || !focused || !scope.contains(focused) || typesText(focused as HTMLElement)) return;
      const index = choiceIndexForKey(event, list.length);
      const choice = index === null ? undefined : list[index];
      if (!choice || out.has(choice.id)) return;
      event.preventDefault();
      select(choice.id);
      if (focused instanceof HTMLInputElement && focused.type === "radio") {
        group.current?.querySelector<HTMLInputElement>(`input[value="${CSS.escape(choice.id)}"]`)?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <fieldset ref={group} className="grid gap-2 sm:grid-cols-2" disabled={disabled}>
      <legend className="sr-only">Choose one answer. Letter keys A to D pick a choice.</legend>
      {choices.map((c, i) => {
        const out = ruledOut.has(c.id);
        const right = correctId === c.id;
        const isSelected = selected === c.id;
        return (
          <label
            key={c.id}
            className={[
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border-2 bg-surface px-4 py-2 text-lg transition-colors sm:min-h-14 sm:py-3",
              "has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-deck",
              right
                ? "border-grow bg-[color-mix(in_oklab,var(--color-grow)_8%,transparent)]"
                : out
                  ? "cursor-not-allowed border-dashed border-attn/60 text-ink-3 line-through decoration-attn/70"
                  : isSelected
                    ? "border-deck bg-sunk"
                    : "border-rule hover:border-rule-strong",
              disabled && !right ? "cursor-default" : "",
            ].join(" ")}
          >
            <input
              type="radio"
              name="choice"
              value={c.id}
              checked={isSelected}
              disabled={out || disabled}
              onChange={() => onSelect(c.id)}
              aria-keyshortcuts={i < 4 ? String.fromCharCode(65 + i) : undefined}
              className="sr-only"
            />
            <span
              aria-hidden
              className={`grid size-7 shrink-0 place-items-center rounded border font-mono text-xs ${
                isSelected || right ? "border-deck bg-deck text-on-deck" : "border-rule-strong text-ink-3"
              }`}
            >
              {String.fromCharCode(65 + i)}
            </span>
            <span className="font-medium">{c.label}</span>
            {right && <span className="ml-auto text-sm font-medium text-grow">Answer</span>}
          </label>
        );
      })}
    </fieldset>
  );
}
