/**
 * A concept's plant from the painted kit, for the map's signs. The picture is decorative: the button around it
 * carries the concept's name and status line in text, so nothing here is announced.
 * - Stage: its own painted plant, from seed to red apple.
 * - Fading: the wilted flower with a watering can beside it.
 * - Needs another concept first: the seed, dimmed, with a padlock.
 * - The selected concept carries a small sparkle; its ring and glow come from the button's CSS.
 */
import type { GrowthStage } from "@/lib/plant/lifecycle";
import { kitPlantName, kitSrc } from "./kit";

export function KitPlant({
  stage,
  faded = false,
  needsFirst = false,
  current = false,
  size,
}: {
  stage: GrowthStage | null;
  faded?: boolean;
  needsFirst?: boolean;
  current?: boolean;
  size: number;
}) {
  const name = needsFirst ? "seed" : kitPlantName(stage, faded);
  const badge = Math.round(size * 0.46);
  return (
    <span className="tree-kit-plant" style={{ width: size, height: size }} data-plant={name} aria-hidden="true">
      <img src={kitSrc(name)} alt="" width={size} height={size} decoding="async" draggable={false} style={needsFirst || stage === null ? { opacity: 0.72, filter: "saturate(0.6)" } : undefined} />
      {needsFirst && (
        <img className="tree-kit-badge" src={kitSrc("lock")} alt="" width={badge} height={badge} decoding="async" draggable={false} />
      )}
      {!needsFirst && faded && stage !== null && (
        <img className="tree-kit-badge" src={kitSrc("watering-can")} alt="" width={badge} height={badge} decoding="async" draggable={false} />
      )}
      {current && <img className="tree-kit-sparkle" src={kitSrc("sparkle")} alt="" width={Math.round(size * 0.34)} height={Math.round(size * 0.34)} decoding="async" draggable={false} />}
    </span>
  );
}
