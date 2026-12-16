/**
 * The stage glyph set, used on the tree map, both keys, search, panels, skill cards, concept lists and the
 * check log. One module, so a stage looks the same everywhere. The art itself lives in `PlantArt.tsx`
 * (the approved tree-look sprite); this file maps lifecycle stage and health to it.
 * - Faded (health thirsty, wilting, withering or dormant): the faded art or a dulled colour treatment.
 * - Needs first (`needsFirst`): desaturated with a small arrow badge, never a padlock.
 */
import type { GrowthStage, HealthBand } from "@/lib/plant/lifecycle";
import type { KeyEntry } from "@/lib/plant/stage-words";
import { PlantArt, PlantArtMark } from "./PlantArt";

function isFaded(health: HealthBand | null): boolean {
  return health === "withering" || health === "dormant" || health === "wilting" || health === "thirsty";
}

/** The stage drawing at 22 x 22 units centred on 0,0, for use inside an SVG (the tree maps draw it larger). */
export function StageMark({ stage, health, needsFirst = false }: { stage: GrowthStage | null; health: HealthBand | null; needsFirst?: boolean }) {
  return <PlantArtMark stage={stage} faded={isFaded(health)} needsFirst={needsFirst} />;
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
  return <PlantArt stage={stage} faded={isFaded(health)} size={size} needsFirst={needsFirst} named={named} />;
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
