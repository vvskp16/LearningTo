/**
 * A primary button that can't be used yet: recessed (sunk fill, rule border, ink-3 text) rather than
 * a faded green, so it never reads as the main action. Same look as FirstSession's inactive Plant.
 */
const RECESSED =
  "disabled:cursor-not-allowed disabled:border-rule disabled:bg-sunk disabled:text-ink-3 disabled:shadow-none disabled:brightness-100";

/** Button looks. The garden green fill is only ever the one primary action on a screen. */
export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-md border border-action-edge bg-action px-4 py-2.5 font-medium text-on-action shadow-[0_1px_0_var(--color-action-edge)] hover:brightness-[0.97] " + RECESSED,
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-md border border-rule-strong bg-surface px-4 py-2.5 font-medium text-ink hover:bg-sunk disabled:cursor-not-allowed disabled:opacity-45",
  help: "inline-flex items-center justify-center gap-2 rounded-md border border-help bg-help-bg px-3.5 py-2 font-medium text-help hover:brightness-[0.98] disabled:cursor-not-allowed disabled:opacity-45",
  quiet: "inline-flex min-h-6 items-center gap-1 rounded px-1 font-medium text-link underline-offset-4 hover:underline",
} as const;

export const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);
