/**
 * The large gradient plant illustration, one drawing per growth stage, lifted from the approved tree-look
 * mockup (`design/samples/tree-look/index.html`, the `plant-*` symbols) and extended with a sapling and a
 * "not planted" open ring in the same style. Drawn on a 72 x 72 box, ground or stem anchor at the bottom.
 *
 * - Stage never depends on colour alone: each stage has its own silhouette (ring, seed on soil, two leaves,
 *   stemmed leaves, small tree, flower, round green fruit, red fruit).
 * - `faded`: blossom uses the mockup's drooping faded flower; every other stage keeps its silhouette in
 *   dulled, desaturated tones. Only colour changes, so the stage still reads.
 * - `needsFirst`: desaturated with a small arrow badge. A pointer to an earlier concept, never a padlock.
 * - `detail="simple"` drops highlights, veins, speckles, shadows and hairline outlines so the art holds up
 *   below about 20px. Silhouettes and colours are unchanged. The default picks it from `size`.
 * - Gradient ids are made per instance with `useId`, so many on one page never clash. Nothing moves.
 * Names come from `stage-words.ts` (`glyphName`), as for `StageIcon`.
 */
import { useId, type ReactNode } from "react";
import type { GrowthStage } from "@/lib/plant/lifecycle";
import { glyphName } from "@/lib/plant/stage-words";

export type PlantDetail = "full" | "simple";

/** Below this size the simple drawing is used unless `detail` says otherwise. */
export const SIMPLE_BELOW = 28;

type Stage = GrowthStage | null;
type Pick = (name: string) => string;

/** Gradient stops, by name. Dulled variants replace the colourful ones for `faded`. */
const LIVE: Record<string, { dir: [number, number, number, number]; stops: [number, string][]; radial?: [number, number, number] }> = {
  soil: { dir: [0, 0, 0, 0], radial: [0.5, 0.2, 0.9], stops: [[0, "#7a5539"], [1, "#2c1f17"]] },
  husk: { dir: [0, 0, 1, 1], stops: [[0, "#e0b57a"], [0.55, "#a5703d"], [1, "#5a3820"]] },
  leaf: { dir: [0, 0, 1, 1], stops: [[0, "#d4ff9f"], [0.5, "#6fd36f"], [1, "#1f8a56"]] },
  leaf2: { dir: [1, 0, 0, 1], stops: [[0, "#c5f78f"], [0.55, "#58c46a"], [1, "#19774f"]] },
  stem: { dir: [0, 0, 1, 0], stops: [[0, "#9be58a"], [1, "#3a9a5c"]] },
  bark: { dir: [0, 0, 1, 0], stops: [[0, "#b08a62"], [0.5, "#7a5a3c"], [1, "#4a3424"]] },
  petal: { dir: [0, 1, 0, 0], stops: [[0, "#ffb35e"], [0.35, "#ffd9b4"], [1, "#fffaf0"]] },
  petalBack: { dir: [0, 1, 0, 0], stops: [[0, "#f09a5a"], [1, "#f6d5bd"]] },
  core: { dir: [0, 0, 0, 0], radial: [0.5, 0.5, 0.5], stops: [[0, "#fff8c8"], [0.5, "#ffcf6a"], [1, "#ff9f3a"]] },
  glow: { dir: [0, 0, 0, 0], radial: [0.5, 0.5, 0.5], stops: [[0, "#ffd890"], [1, "#ffd890"]] },
  red: { dir: [0, 0, 0, 0], radial: [0.34, 0.3, 0.85], stops: [[0, "#ffb18a"], [0.4, "#f45b35"], [1, "#9c1c2a"]] },
  green: { dir: [0, 0, 0, 0], radial: [0.34, 0.3, 0.85], stops: [[0, "#f1ffb0"], [0.45, "#94d34c"], [1, "#3a8a35"]] },
  fade: { dir: [0, 0, 0, 1], stops: [[0, "#e6d8c8"], [1, "#a39080"]] },
  fleaf: { dir: [0, 0, 1, 1], stops: [[0, "#b8bf98"], [1, "#67704f"]] },
};

/** What a faded stage uses in place of each colourful gradient. */
const DULL: Record<string, string> = {
  leaf: "fleaf", leaf2: "fleaf", stem: "fleafStem", bark: "barkDull",
  red: "redDull", green: "greenDull", husk: "huskDull", petal: "fade", petalBack: "fade",
};
const DULL_DEFS: typeof LIVE = {
  fleafStem: { dir: [0, 0, 1, 0], stops: [[0, "#a7ab84"], [1, "#6d7552"]] },
  barkDull: { dir: [0, 0, 1, 0], stops: [[0, "#9a8870"], [1, "#4f4638"]] },
  redDull: { dir: [0, 0, 0, 0], radial: [0.34, 0.3, 0.85], stops: [[0, "#d9c0ad"], [0.5, "#a47c68"], [1, "#6a4a40"]] },
  greenDull: { dir: [0, 0, 0, 0], radial: [0.34, 0.3, 0.85], stops: [[0, "#e4e6c4"], [0.5, "#a3ab7c"], [1, "#68704d"]] },
  huskDull: { dir: [0, 0, 1, 1], stops: [[0, "#cdb899"], [0.55, "#8d7556"], [1, "#4f4030"]] },
};

/** Which gradients each stage draws with, so a page of many drawings carries no unused defs. */
const NEEDS: Record<string, string[]> = {
  none: ["soil"],
  seed: ["soil", "husk"],
  sprout: ["soil", "stem", "leaf", "leaf2"],
  seedling: ["soil", "stem", "leaf", "leaf2"],
  sapling: ["soil", "bark", "leaf", "leaf2"],
  blossom: ["stem", "leaf", "leaf2", "petal", "petalBack", "core", "glow"],
  "blossom-faded": ["fade", "fleaf"],
  "green-fruit": ["leaf2", "green"],
  "ripe-fruit": ["leaf2", "red"],
};

function Defs({ p, kind, faded }: { p: string; kind: string; faded: boolean }) {
  const all = { ...LIVE, ...DULL_DEFS };
  const names = new Set<string>();
  for (const n of NEEDS[kind] ?? []) names.add(faded && DULL[n] ? DULL[n] : n);
  return (
    <defs>
      {[...names].map((n) => {
        const g = all[n];
        if (!g) return null;
        const stops = g.stops.map(([o, c]) => (
          <stop key={o} offset={o} stopColor={c} stopOpacity={n === "glow" ? (o === 0 ? 0.75 : 0) : undefined} />
        ));
        return g.radial ? (
          <radialGradient key={n} id={`${p}${n}`} cx={g.radial[0]} cy={g.radial[1]} r={g.radial[2]}>{stops}</radialGradient>
        ) : (
          <linearGradient key={n} id={`${p}${n}`} x1={g.dir[0]} y1={g.dir[1]} x2={g.dir[2]} y2={g.dir[3]}>{stops}</linearGradient>
        );
      })}
    </defs>
  );
}

const hair = (full: boolean, extra: object) => (full ? extra : { stroke: "none" });

function Shadow({ rx, ry, cy, full }: { rx: number; ry: number; cy: number; full: boolean }) {
  return full ? <ellipse cx={36} cy={cy} rx={rx} ry={ry} fill="#000" opacity={0.22} /> : null;
}

function art(kind: string, g: Pick, full: boolean, faded: boolean): ReactNode {
  const gr = (n: string) => g(faded && DULL[n] ? DULL[n] : n);
  const edge = faded ? "#4d5638" : "#1f7a4c";
  switch (kind) {
    case "none":
      return (
        <>
          <path d="M10 66C13 59 24 56 36 56s23 3 26 10Z" fill={g("soil")} opacity={0.35} />
          <circle cx={36} cy={38} r={19} fill="none" stroke="#5f8f5b" strokeWidth={full ? 5 : 6.5} />
          {full && <path d="M22 28A19 19 0 0 1 36 19" fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" />}
        </>
      );
    case "seed":
      return (
        <>
          <Shadow rx={30} ry={5} cy={64} full={full} />
          <path d="M5 64C8 52 22 46 36 46s28 6 31 18Z" fill={g("soil")} />
          {full && <g fill="#a98062" opacity={0.55}><circle cx={16} cy={58} r={1.4} /><circle cx={26} cy={53} r={1.2} /><circle cx={48} cy={54} r={1.5} /><circle cx={57} cy={59} r={1.3} /><circle cx={38} cy={60} r={1.1} /></g>}
          <g transform="rotate(18 36 36)">
            <path d="M36 14C50 18 55 36 46 47C40 53 28 51 26 41C23 29 27 17 36 14Z" fill={gr("husk")} {...hair(full, { stroke: "#4a2d18", strokeOpacity: 0.6, strokeWidth: 1 })} />
            <path d="M36 17C40 28 40 40 35 50" fill="none" stroke="#4a2d18" strokeOpacity={0.55} strokeWidth={full ? 1.4 : 2.4} strokeLinecap="round" />
            {full && <path d="M30 24C29 32 30 38 33 43" fill="none" stroke="#fff1d0" strokeOpacity={0.55} strokeWidth={2.2} strokeLinecap="round" />}
          </g>
        </>
      );
    case "sprout":
      return (
        <>
          <Shadow rx={24} ry={4} cy={66} full={full} />
          <path d="M10 66C13 57 24 53 36 53s23 4 26 13Z" fill={g("soil")} />
          <path d="M36 56C36 48 36 42 37 36" fill="none" stroke={gr("stem")} strokeWidth={full ? 3.6 : 5} strokeLinecap="round" />
          <path d="M36 40C23 43 9 36 6 22C21 18 35 26 36 40Z" fill={gr("leaf")} {...hair(full, { stroke: edge, strokeOpacity: 0.5, strokeWidth: 0.8 })} />
          <path d="M37 38C49 42 63 33 67 17C52 14 38 24 37 38Z" fill={gr("leaf2")} {...hair(full, { stroke: edge, strokeOpacity: 0.5, strokeWidth: 0.8 })} />
          {full && (
            <>
              <path d="M36 40C21 33 14 28 10 24" fill="none" stroke="#f2ffe0" strokeOpacity={0.6} strokeWidth={1.1} strokeLinecap="round" />
              <path d="M37 38C52 30 59 24 63 20" fill="none" stroke="#f2ffe0" strokeOpacity={0.6} strokeWidth={1.1} strokeLinecap="round" />
              <path d="M16 27C21 26 26 29 29 34" fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
              <path d="M58 22C53 22 48 26 45 31" fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
            </>
          )}
        </>
      );
    case "seedling":
      return (
        <>
          <Shadow rx={22} ry={4} cy={66} full={full} />
          <path d="M12 66C15 58 25 55 36 55s21 3 24 11Z" fill={g("soil")} />
          <path d="M36 58C35 46 37 30 36 12" fill="none" stroke={gr("stem")} strokeWidth={full ? 3.4 : 4.6} strokeLinecap="round" />
          <g {...hair(full, { stroke: edge, strokeOpacity: 0.45, strokeWidth: 0.7 })}>
            <path d="M36 50C26 52 15 46 12 37C24 34 34 40 36 50Z" fill={gr("leaf")} />
            <path d="M36 46C47 48 58 42 61 33C49 30 38 36 36 46Z" fill={gr("leaf2")} />
            <path d="M36 34C27 35 18 29 17 21C27 19 35 25 36 34Z" fill={gr("leaf2")} />
            <path d="M36 30C45 31 54 25 55 17C46 15 38 21 36 30Z" fill={gr("leaf")} />
            <path d="M36 18C30 17 25 12 25 6C31 6 36 10 36 18Z" fill={gr("leaf")} />
            <path d="M36 17C42 16 47 11 47 5C41 5 36 9 36 17Z" fill={gr("leaf2")} />
          </g>
          {full && <path d="M16 40C21 40 26 43 30 47M56 36C52 36 47 39 43 43" fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={1.8} strokeLinecap="round" />}
        </>
      );
    case "sapling":
      return (
        <>
          <Shadow rx={24} ry={4} cy={66} full={full} />
          <path d="M10 66C13 58 24 55 36 55s23 3 26 11Z" fill={g("soil")} />
          <path d="M33 62C34 54 35 48 34 40L38 40C38 48 39 54 40 62Z" fill={gr("bark")} />
          <path d="M36 46C30 44 26 40 24 35M36 42C42 40 46 36 48 31" fill="none" stroke={gr("bark")} strokeWidth={full ? 2.6 : 3.4} strokeLinecap="round" />
          <g {...hair(full, { stroke: edge, strokeOpacity: 0.45, strokeWidth: 0.7 })}>
            <circle cx={22} cy={30} r={11} fill={gr("leaf")} />
            <circle cx={50} cy={26} r={11} fill={gr("leaf2")} />
            <circle cx={36} cy={20} r={14} fill={gr("leaf")} />
            <circle cx={30} cy={37} r={8.5} fill={gr("leaf2")} />
            <circle cx={44} cy={36} r={8.5} fill={gr("leaf")} />
          </g>
          {full && (
            <>
              <path d="M28 14C33 11 39 11 43 14" fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
              <path d="M15 26C16 23 18 21 21 20" fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={1.8} strokeLinecap="round" />
              <path d="M44 22C46 20 49 19 52 20" fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={1.6} strokeLinecap="round" />
            </>
          )}
        </>
      );
    case "blossom":
      return (
        <>
          {full && <circle cx={36} cy={30} r={32} fill={g("glow")} />}
          <path d="M36 70C35 60 36 52 36 44" fill="none" stroke={g("stem")} strokeWidth={full ? 3.4 : 4.6} strokeLinecap="round" />
          <path d="M36 62C28 63 20 58 18 51C27 49 35 54 36 62Z" fill={g("leaf")} {...hair(full, { stroke: "#1f7a4c", strokeOpacity: 0.4, strokeWidth: 0.7 })} />
          <path d="M36 58C44 59 52 54 54 47C45 45 37 50 36 58Z" fill={g("leaf2")} {...hair(full, { stroke: "#1f7a4c", strokeOpacity: 0.4, strokeWidth: 0.7 })} />
          <g transform="translate(36 30)">
            {[36, 108, 180, 252, 324].map((r) => (
              <path key={r} d="M0 0C-10-6-11-24 0-30C11-24 10-6 0 0Z" transform={`rotate(${r}) scale(.92)`} fill={g("petalBack")} {...hair(full, { stroke: "#d98a5e", strokeOpacity: 0.5, strokeWidth: 0.6 })} />
            ))}
            {[0, 72, 144, 216, 288].map((r) => (
              <path key={r} d="M0 2C-11-4-12-21 0-26C12-21 11-4 0 2Z" transform={`rotate(${r}) scale(.9)`} fill={g("petal")} {...hair(full, { stroke: "#e59c78", strokeOpacity: 0.55, strokeWidth: 0.6 })} />
            ))}
            {full && <g stroke="#e88f6a" strokeOpacity={0.35} strokeWidth={0.7} fill="none">{[0, 72, 144, 216, 288].map((r) => <path key={r} d="M0 -4V-20" transform={`rotate(${r})`} />)}</g>}
            <circle r={full ? 7.5 : 9} fill={g("core")} />
            {full && (
              <>
                <g fill="#c96a1c"><circle cx={0} cy={-9} r={1.2} /><circle cx={8.5} cy={-2.8} r={1.2} /><circle cx={5.3} cy={7.3} r={1.2} /><circle cx={-5.3} cy={7.3} r={1.2} /><circle cx={-8.5} cy={-2.8} r={1.2} /></g>
                <circle cx={-1.5} cy={-1.5} r={2.4} fill="#fff" opacity={0.7} />
              </>
            )}
          </g>
        </>
      );
    case "blossom-faded":
      return (
        <>
          <path d="M16 70C18 44 28 18 44 18C55 18 58 27 54 34" fill="none" stroke="#8c8460" strokeWidth={full ? 3.2 : 4.4} strokeLinecap="round" />
          <path d="M19 58C12 57 6 52 5 46C12 46 18 50 19 58Z" fill={g("fleaf")} {...hair(full, { stroke: "#4d5638", strokeOpacity: 0.4, strokeWidth: 0.7 })} />
          <path d="M21 48C28 50 35 47 38 41C31 39 23 41 21 48Z" fill={g("fleaf")} opacity={0.85} {...hair(full, { stroke: "#4d5638", strokeOpacity: 0.4, strokeWidth: 0.7 })} />
          <g transform="translate(54 35) rotate(6)">
            {[
              ["rotate(-62) scale(.85)"], ["rotate(-31) scale(.95)"], ["scale(1.05)"], ["rotate(31) scale(.95)"], ["rotate(62) scale(.85)"],
            ].map(([t]) => (
              <path key={t} d="M0 0C-6 5-9 16-4 27C-1 30 1 30 4 27C9 16 6 5 0 0Z" transform={t} fill={g("fade")} {...hair(full, { stroke: "#7d6e55", strokeOpacity: 0.6, strokeWidth: 0.7 })} />
            ))}
            <circle r={3.6} fill="#b79f6d" />
          </g>
          {full && <g fill="#cfc2a4" opacity={0.8}><ellipse cx={27} cy={67} rx={3.2} ry={1.8} transform="rotate(-18 27 67)" /><ellipse cx={38} cy={69} rx={2.8} ry={1.6} transform="rotate(14 38 69)" /><ellipse cx={62} cy={68} rx={3} ry={1.7} transform="rotate(8 62 68)" /></g>}
        </>
      );
    case "green-fruit":
    case "ripe-fruit": {
      const ripe = kind === "ripe-fruit";
      const body = "M36 21C29 14 12 18 12 38C12 55 24 67 34 65C35.5 64.4 36.5 64.4 38 65C48 67 60 55 60 38C60 18 43 14 36 21Z";
      return (
        <>
          <path d="M36 21C34 15 36 9 41 5" fill="none" stroke={faded ? "#8c8460" : "#6b4a2c"} strokeWidth={full ? 3 : 4} strokeLinecap="round" />
          <path d="M40 10C46 3 56 3 61 9C55 15 46 15 40 10Z" fill={gr("leaf2")} {...hair(full, { stroke: edge, strokeOpacity: 0.5, strokeWidth: 0.8 })} />
          <path d={body} fill={gr(ripe ? "red" : "green")} {...hair(full, ripe ? { stroke: "#7d1620", strokeOpacity: 0.6, strokeWidth: 1 } : { stroke: "#2f7a2e", strokeOpacity: 0.6, strokeWidth: 1 })} />
          {full && !ripe && <path d="M36 22C34 30 34 40 36 52" fill="none" stroke="#2f7a2e" strokeOpacity={0.25} strokeWidth={1.2} />}
          {full && ripe && <path d="M52 30C57 40 54 54 44 61" fill="none" stroke="#7fe8e0" strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" />}
          <ellipse cx={23.5} cy={34} rx={full ? 4.8 : 5.5} ry={full ? 10 : 10} transform="rotate(-18 23.5 34)" fill="#fff" opacity={ripe ? 0.55 : 0.5} />
          {full && <circle cx={28.5} cy={23.2} r={2.1} fill="#fff" opacity={0.7} />}
        </>
      );
    }
  }
  return null;
}

function kindOf(stage: Stage, faded: boolean) {
  if (stage === null) return "none";
  return faded && stage === "blossom" ? "blossom-faded" : stage;
}

/** The drawing and its gradient defs, in the 72 x 72 box. Use inside an `<svg>`. */
export function PlantArtBody({ stage, faded = false, needsFirst = false, detail = "full" }: { stage: Stage; faded?: boolean; needsFirst?: boolean; detail?: PlantDetail }) {
  const p = `${useId().replace(/[^a-zA-Z0-9_-]/g, "")}-`;
  const kind = kindOf(stage, faded);
  const full = detail === "full";
  const g: Pick = (n) => `url(#${p}${n})`;
  const dulled = faded && kind !== "blossom-faded";
  return (
    <>
      <Defs p={p} kind={kind} faded={dulled} />
      <g data-plant-art={kind} style={needsFirst ? { filter: "grayscale(1)", opacity: 0.55 } : faded ? { opacity: 0.88 } : undefined}>
        {art(kind, g, full, dulled)}
      </g>
      {needsFirst && (
        <g>
          <circle cx={57} cy={57} r={full ? 13 : 15} fill="var(--color-surface)" stroke="var(--color-ink-3)" strokeWidth={full ? 1.6 : 2.4} />
          <path d="M50 57H63M58 51L64 57L58 63" stroke="var(--color-ink-2)" strokeWidth={full ? 2.6 : 3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </>
  );
}

/** The drawing centred on 0,0 in a 22-unit box, for use inside another SVG (the tree maps). */
export function PlantArtMark(props: { stage: Stage; faded?: boolean; needsFirst?: boolean; detail?: PlantDetail }) {
  return (
    <g transform={`translate(-11 -11) scale(${22 / 72})`}>
      <PlantArtBody {...props} detail={props.detail ?? "simple"} />
    </g>
  );
}

/**
 * The stage drawing as a standalone icon. Hidden from assistive tech by default (the stage word sits beside
 * it); pass `named` where it stands alone and it gets the stage's name, or `title` to override.
 */
export function PlantArt({
  stage,
  faded = false,
  needsFirst = false,
  size = 72,
  detail,
  named = false,
  title,
  className = "shrink-0",
}: {
  stage: Stage;
  faded?: boolean;
  needsFirst?: boolean;
  size?: number;
  detail?: PlantDetail;
  named?: boolean;
  title?: string;
  className?: string;
}) {
  const level: PlantDetail = detail ?? (size < SIMPLE_BELOW ? "simple" : "full");
  const label = title ?? (named ? glyphName(stage, needsFirst) : undefined);
  return (
    <svg
      viewBox="0 0 72 72"
      width={size}
      height={size}
      className={className}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <PlantArtBody stage={stage} faded={faded} needsFirst={needsFirst} detail={level} />
    </svg>
  );
}
