/**
 * A leaf's growth stage as a small drawing, used on the map and beside names.
 * The shape changes with the stage, so stage never depends on colour alone.
 * Drawn in a 20 × 20 box centred on 0,0, pointing up.
 */
import type { GrowthStage, HealthBand } from "@/lib/plant/lifecycle";

const LEAF = "M0 -9 C 6 -6 7 2 0 9 C -7 2 -6 -6 0 -9 Z";
const VEIN = "M0 -6 L0 7";

function leafColour(stage: GrowthStage | null, health: HealthBand | null): string {
  if (!stage) return "var(--tree-leaf-unstarted)";
  if (health === "withering" || health === "dormant") return "var(--leaf-dead)";
  if (health === "wilting" || health === "thirsty") return "var(--leaf-dull)";
  if (stage === "seed" || stage === "sprout") return "var(--tree-leaf-young)";
  return "var(--leaf-lush)";
}

export function StageMark({ stage, health }: { stage: GrowthStage | null; health: HealthBand | null }) {
  if (!stage) {
    return <path d={LEAF} fill="var(--tree-leaf-unstarted)" stroke="var(--tree-leaf-unstarted-line)" strokeWidth={1.2} strokeDasharray="2.4 1.8" />;
  }
  if (stage === "seed") {
    // Planted: a small, still-folded leaf bud on a short stem, so it reads as the leaf to come.
    return (
      <g stroke="var(--stem)" strokeWidth={1.1}>
        <path d="M0 9 L0 2" fill="none" />
        <path d="M0 -7 C 3.4 -4 3.6 0 0 3 C -3.6 0 -3.4 -4 0 -7 Z" fill="var(--tree-leaf-young)" />
      </g>
    );
  }
  const fill = leafColour(stage, health);
  if (stage === "sprout") {
    return (
      <g stroke="var(--stem)" strokeWidth={1.2}>
        <path d="M0 9 L0 0" fill="none" />
        <path d="M0 0 C -2 -6 -8 -7 -9 -2 C -6 0 -3 1 0 0 Z" fill={fill} />
        <path d="M0 -1 C 2 -7 8 -8 9 -3 C 6 -1 3 0 0 -1 Z" fill={fill} />
      </g>
    );
  }
  const leaf = (
    <g>
      <path d={LEAF} fill={fill} stroke="var(--stem)" strokeWidth={1} />
      <path d={VEIN} stroke="var(--leaf-vein)" strokeWidth={0.9} opacity={0.8} />
    </g>
  );
  if (stage === "seedling" || stage === "sapling") {
    return stage === "seedling" ? <g transform="scale(0.86)">{leaf}</g> : leaf;
  }
  if (stage === "blossom") {
    return (
      <g>
        {[0, 72, 144, 216, 288].map((r) => (
          <ellipse key={r} cx={0} cy={-5} rx={3.6} ry={5} fill="var(--petal)" stroke="var(--petal-edge)" strokeWidth={0.9} transform={`rotate(${r})`} />
        ))}
        <circle r={2.8} fill="var(--petal-heart)" />
      </g>
    );
  }
  const ripe = stage === "ripe-fruit";
  return (
    <g>
      <path d="M1 -6 C 4 -11 9 -10 9 -7 C 6 -5 3 -5 1 -6 Z" fill="var(--leaf-lush)" stroke="var(--stem)" strokeWidth={0.8} />
      <path d="M0 -4 L1 -8" stroke="var(--stem)" strokeWidth={1.2} />
      <circle cx={0} cy={2} r={7} fill={ripe ? "var(--fruit-ripe)" : "var(--fruit-green)"} stroke={ripe ? "#8d3a19" : "#5f7d33"} strokeWidth={1} />
      <circle cx={-2.5} cy={-0.5} r={1.6} fill="#fff" opacity={0.45} />
    </g>
  );
}

/** The stage drawing as an inline icon beside text. */
export function StageIcon({ stage, health, size = 22 }: { stage: GrowthStage | null; health: HealthBand | null; size?: number }) {
  return (
    <svg viewBox="-11 -11 22 22" width={size} height={size} aria-hidden="true" className="shrink-0">
      <StageMark stage={stage} health={health} />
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

/**
 * "Not planted" as Today's hero key draws it: an open ring, not a leaf. Used where a skill has no
 * stage at all, so it can't be mistaken for the Planted bud.
 */
export function NotPlantedIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="-11 -11 22 22" width={size} height={size} aria-hidden="true" className="shrink-0">
      <circle r={5} fill="none" stroke="var(--tree-leaf-unstarted-line)" strokeWidth={1.6} />
    </svg>
  );
}
