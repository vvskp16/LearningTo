/** The letter keys on the answer choices: a, b, c, d (any case) pick the choice badged with that letter. */

/** The index a pressed key points at, or null when it is not a plain letter key for one of `count` choices. */
export function choiceIndexForKey(
  event: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
  count: number,
): number | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key.length !== 1) return null;
  const index = event.key.toLowerCase().charCodeAt(0) - 97;
  return index >= 0 && index < Math.min(count, 4) ? index : null;
}

/** True where a letter is text being typed, so the key must not select an answer. */
export function typesText(target: { tagName?: string; type?: string; isContentEditable?: boolean } | null): boolean {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName?.toLowerCase();
  if (tag === "textarea" || tag === "select") return true;
  if (tag !== "input") return false;
  return !["radio", "checkbox", "button", "submit", "reset"].includes((target.type ?? "text").toLowerCase());
}
