/** The keys on the answer choices: a to d (any case), or 1 to 4 for note names, pick the choice with that badge. */

/** The index a pressed key points at, or null when it is not a plain key for one of `count` choices. */
export function choiceIndexForKey(
  event: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
  count: number,
  numbered = false,
): number | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key.length !== 1) return null;
  const index = event.key.toLowerCase().charCodeAt(0) - (numbered ? 49 : 97);
  return index >= 0 && index < Math.min(count, 4) ? index : null;
}

/** Choices that are note names ("B", "C then F♯") get number badges: "A: B" would read as a contradiction. */
export function usesNumbers(labels: string[]): boolean {
  return labels.some((label) => /^[A-G][♯♭♮]?($| then )/.test(label));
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
