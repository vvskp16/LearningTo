/**
 * The 2D stage glyph set: one flat drawing per growth stage, used on the tree map, both keys, search,
 * panels, skill cards, concept lists and the check log. One module, so a stage looks the same everywhere.
 *
 * Silhouettes differ by shape (ring, seed on soil, two round leaves, stemmed pairs, small tree, flower,
 * small round fruit, large apple), so stage never depends on colour alone. Colours are plant tokens from
 * `globals.css`; nothing moves.
 * - Faded (health wilting/thirsty or withering/dormant): leaves turn dull or brown and the drawing softens.
 *   It is only a colour change, never a different shape, so the stage still reads.
 * - Needs first (`needsFirst`): the drawing goes muted grey with a small arrow badge. It is a pointer to
 *   the earlier concept, never a padlock; the concept can still be opened.
 * Drawn in a 22 × 22 box centred on 0,0, pointing up. Names come from `stage-words.ts` (`glyphName`).
 */
import type { GrowthStage, HealthBand } from "@/lib/plant/lifecycle";
import { glyphName, type KeyEntry } from "@/lib/plant/stage-words";

type Fade = "none" | "soft" | "deep";

function fadeOf(health: HealthBand | null): Fade {
  if (health === "withering" || health === "dormant") return "deep";
  if (health === "wilting" || health === "thirsty") return "soft";
  return "none";
}

const GROUND = <path d="M-8 8.5 H8" stroke="var(--soil-line)" strokeWidth={1.6} strokeLinecap="round" fill="none" />;
const APPLE = "M0 -4C-2 -7 -9 -6 -8 1C-7 7 -3 9 0 8C3 9 7 7 8 1C9 -6 2 -7 0 -4Z";

function Leaf({ cx, cy, rx, ry, r, fill }: { cx: number; cy: number; rx: number; ry: number; r: number; fill: string }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${r} ${cx} ${cy})`} fill={fill} stroke="var(--stem)" strokeWidth={0.9} />;
}

function Drawing({ stage, fade }: { stage: GrowthStage | null; fade: Fade }) {
  const lush = fade === "deep" ? "var(--leaf-dead)" : fade === "soft" ? "var(--leaf-dull)" : "var(--leaf-lush)";
  const young = fade === "none" ? "var(--tree-leaf-young)" : lush;
  switch (stage) {
    case null:
      return <circle r={6} fill="none" stroke="var(--tree-leaf-unstarted-line)" strokeWidth={1.8} />;
    case "seed":
      return (
        <g>
          {GROUND}
          <ellipse cx={0} cy={3} rx={5.4} ry={3.7} transform="rotate(-18 0 3)" fill="var(--seed)" stroke="var(--seed-line)" strokeWidth={1.2} />
          <path d="M-3 4.2 Q0 2.6 3 1.6" stroke="var(--seed-line)" strokeWidth={0.9} fill="none" strokeLinecap="round" />
        </g>
      );
    case "sprout":
      return (
        <g>
          {GROUND}
          <path d="M0 8.5 V0" stroke="var(--stem)" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <Leaf cx={-4} cy={-0.5} rx={4.2} ry={2.6} r={-25} fill={young} />
          <Leaf cx={4} cy={-1.5} rx={4.2} ry={2.6} r={25} fill={young} />
        </g>
      );
    case "seedling":
      return (
        <g>
          {GROUND}
          <path d="M0 8.5 V-5" stroke="var(--stem)" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <Leaf cx={-4.6} cy={3} rx={4.6} ry={2.4} r={-30} fill={lush} />
          <Leaf cx={4.6} cy={3} rx={4.6} ry={2.4} r={30} fill={lush} />
          <Leaf cx={-3.2} cy={-3.2} rx={3.4} ry={2} r={-35} fill={lush} />
          <Leaf cx={3.2} cy={-3.2} rx={3.4} ry={2} r={35} fill={lush} />
          <Leaf cx={0} cy={-7.5} rx={1.9} ry={3} r={0} fill={lush} />
        </g>
      );
    case "sapling":
      return (
        <g>
          {GROUND}
          <path d="M0 8.5 V0 M0 3 L-4 -1 M0 1 L4 -2" stroke="var(--bark)" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {[[-4.2, -3.2], [4.2, -3.6], [0, -6.2]].map(([x, y]) => (
            <circle key={`${x}`} cx={x} cy={y} r={4.3} fill={lush} stroke="var(--stem)" strokeWidth={0.9} />
          ))}
        </g>
      );
    case "blossom":
      return (
        <g>
          <path d="M0 10 V2" stroke="var(--stem)" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <Leaf cx={3.6} cy={6.2} rx={3.6} ry={1.9} r={-30} fill={lush} />
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cx={0} cy={-5} rx={2.9} ry={3.7} transform={`rotate(${r} 0 -2) translate(0 -1.5)`} fill="var(--petal)" stroke="var(--seed-line)" strokeWidth={0.9} />
          ))}
          <circle cx={0} cy={-2} r={2.4} fill="var(--petal-heart)" stroke="var(--seed-line)" strokeWidth={0.8} />
        </g>
      );
    case "green-fruit":
    case "ripe-fruit": {
      const ripe = stage === "ripe-fruit";
      const body = ripe ? "var(--fruit-ripe)" : "var(--fruit-green)";
      return (
        <g transform={ripe ? "translate(0 1.5)" : "translate(0 3) scale(0.84)"}>
          <path d="M0 -4 L1 -8.5" stroke="var(--stem)" strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <path d="M1.4 -7 C 4 -11 9 -10 9.4 -7.4 C 6.6 -5.4 3.6 -5.4 1.4 -7Z" fill={lush} stroke="var(--stem)" strokeWidth={0.9} />
          <path d={APPLE} fill={body} stroke={ripe ? "var(--seed-line)" : "var(--stem)"} strokeWidth={1.1} strokeLinejoin="round" />
          {ripe && <path d="M-5 -0.5 C-5 -2.8 -3.4 -3.8 -2.2 -3.6" stroke="var(--petal)" strokeWidth={1.3} fill="none" strokeLinecap="round" />}
        </g>
      );
    }
  }
}

/** The stage drawing at 22 × 22 units, for use inside an SVG (the tree map draws it larger). */
export function StageMark({ stage, health, needsFirst = false }: { stage: GrowthStage | null; health: HealthBand | null; needsFirst?: boolean }) {
  const fade = fadeOf(health);
  return (
    <g>
      <g style={needsFirst ? { filter: "grayscale(1)", opacity: 0.55 } : fade === "deep" ? { opacity: 0.8 } : undefined}>
        <Drawing stage={stage} fade={fade} />
      </g>
      {needsFirst && (
        <g>
          <circle cx={6.5} cy={6.5} r={4.6} fill="var(--color-surface)" stroke="var(--color-ink-3)" strokeWidth={1} />
          <path d="M4.2 6.5 H8.6 M6.9 4.6 L8.8 6.5 L6.9 8.4" stroke="var(--color-ink-2)" strokeWidth={1.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
}

/**
 * The stage drawing as an inline icon beside text. Hidden from assistive tech by default because the stage
 * word sits next to it; pass `named` where the icon stands alone and it gets the stage's name.
 */
export function StageIcon({
  stage,
  health,
  size = 22,
  needsFirst = false,
  named = false,
}: {
  stage: GrowthStage | null;
  health: HealthBand | null;
  size?: number;
  needsFirst?: boolean;
  named?: boolean;
}) {
  return (
    <svg
      viewBox="-11 -11 22 22"
      width={size}
      height={size}
      className="shrink-0"
      {...(named ? { role: "img", "aria-label": glyphName(stage, needsFirst) } : { "aria-hidden": true })}
    >
      <StageMark stage={stage} health={health} needsFirst={needsFirst} />
    </svg>
  );
}

/** Small glyphs for group rows: a branch for groups. */
export function BranchIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" className="shrink-0">
      <path d="M10 18 V9 M10 11 L5 6 M10 9 L15 4" stroke="currentColor" strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <circle cx={5} cy={5} r={1.8} fill="currentColor" />
      <circle cx={15} cy={3.5} r={1.8} fill="currentColor" />
    </svg>
  );
}

/** "Not planted": the open ring, the same drawing as the key's first entry. */
export function NotPlantedIcon({ size = 18 }: { size?: number }) {
  return <StageIcon stage={null} health={null} size={size} />;
}

/** The glyph(s) of one key entry, side by side, drawn exactly as the trees draw them. Decorative: the entry's words sit beside it. */
export function KeyIcon({ entry, size = 22 }: { entry: KeyEntry; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center" aria-hidden="true">
      {entry.stages.map((stage) => (
        <StageIcon key={stage ?? "none"} stage={stage} health={entry.faded ? "wilting" : stage ? "lush" : null} size={size} />
      ))}
    </span>
  );
}
