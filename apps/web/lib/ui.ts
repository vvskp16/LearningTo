/**
 * Every button that can't be used yet looks the same: recessed (sunk fill, rule border, ink-3 text), never faded,
 * so a disabled button never reads as an action and two side by side always match. Same look as FirstSession's
 * inactive Plant. lib/design-lint.test.ts checks that every button look ends in this.
 */
export const DISABLED =
  "disabled:cursor-not-allowed disabled:border-rule disabled:bg-sunk disabled:text-ink-3 disabled:shadow-none disabled:brightness-100";

/** Button looks. The garden green fill is only ever the one primary action on a screen. */
export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-md border border-action-edge bg-action px-4 py-2.5 font-medium text-on-action shadow-[0_1px_0_var(--color-action-edge)] hover:brightness-[0.97] " + DISABLED,
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-md border border-rule-strong bg-surface px-4 py-2.5 font-medium text-ink hover:bg-sunk " + DISABLED,
  help: "inline-flex items-center justify-center gap-2 rounded-md border border-help bg-help-bg px-3.5 py-2 font-medium text-help hover:brightness-[0.98] " + DISABLED,
  quiet: "inline-flex min-h-6 items-center gap-1 rounded px-1 font-medium text-link underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:text-ink-3 disabled:no-underline",
} as const;

export const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);
