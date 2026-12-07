import { useId } from "react";
import { describePlant, type HealthBand, type PlantState } from "@/lib/plant/lifecycle";

/**
 * A concept drawn as a plant, from shapes only.
 *
 *  above ground  growth stage (earned, never lost)
 *  colour, droop health: predicted recall today
 *  roots         long-term memory strength (stability)
 *  soil          moisture follows recall; cracks when it has faded
 *
 * Pure and deterministic: the same state and name always draw the same plant.
 * Animations restart when `waterKey` (practice) or `pulseKey` (recall) change.
 */
export interface PlantProps {
  state: PlantState;
  name: string;
  /** Rendered width in px; height follows the 200 x 240 drawing. */
  size?: number;
  /** Change to play watering: a practice attempt. */
  waterKey?: number;
  /** Change to play water rising from the roots: an unaided recall. */
  pulseKey?: number;
  className?: string;
}

const W = 200;
const LEAF_SCALE = 1.45;
const GROUND = 168;
const CX = 100;
const STEM_HEIGHT = [0, 22, 50, 80, 106, 120, 128] as const;
const STEM_WIDTH = [0, 2.2, 2.8, 3.4, 4.2, 5.2, 6] as const;

const LEAVES_KEPT: Record<HealthBand, number> = { lush: 1, thirsty: 1, wilting: 0.85, withering: 0.45, dormant: 0 };
/** Thirst should be noticeable the day a check falls due, not only weeks later. */
const DROOP_BOOST: Record<HealthBand, number> = { lush: 0, thirsty: 0.2, wilting: 0.12, withering: 0, dormant: 0 };
const FRUIT_KEPT: Record<HealthBand, number> = { lush: 1, thirsty: 1, wilting: 1, withering: 0.5, dormant: 0 };

type Pt = { x: number; y: number };
type LeafSpec = { at: Pt; side: 1 | -1; len: number; tilt: number };

const tone = (a: string, b: string, p: number) =>
  `color-mix(in oklab, var(--${a}) ${Math.round(Math.min(1, Math.max(0, p)) * 100)}%, var(--${b}))`;

/** Lush green, through dull sage, to dry brown as vitality falls. */
const leafTone = (v: number) => (v >= 0.5 ? tone("leaf-lush", "leaf-dull", (v - 0.5) * 2) : tone("leaf-dull", "leaf-dead", v * 2));

/** Small deterministic jitter so plants of different concepts look related, not identical. */
function seeded(name: string) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return (i: number) => {
    const x = Math.sin(h * 0.0001 + i * 12.9898) * 43758.5453;
    return x - Math.floor(x) - 0.5;
  };
}

const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const fmt = (n: number) => Math.round(n * 10) / 10;

function cubicAt(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}

export function Plant({ state, name, size = 200, waterKey, pulseKey, className }: PlantProps) {
  const uid = useId().replace(/:/g, "");
  const r = seeded(name);
  const { stageIndex: s, health } = state;
  const v = state.recall === null ? 1 : state.vitality;
  const droop = Math.min(1, 1 - v + DROOP_BOOST[health]);
  const dormant = health === "dormant";

  // ---- stem: height is earned growth; the top bends as recall fades
  const h = STEM_HEIGHT[s];
  const bend = droop * 22 * (r(1) > 0 ? 1 : -1);
  const base: Pt = { x: CX, y: GROUND };
  const top: Pt = { x: CX + bend, y: GROUND - h + droop * h * 0.12 };
  const c1: Pt = { x: CX + r(2) * 4, y: GROUND - h * 0.45 };
  const c2: Pt = { x: CX + bend * 0.35, y: GROUND - h * 0.85 };
  const stemPath = `M${CX} ${GROUND} C${fmt(c1.x)} ${fmt(c1.y)} ${fmt(c2.x)} ${fmt(c2.y)} ${fmt(top.x)} ${fmt(top.y)}`;
  const along = (t: number) => cubicAt(base, c1, c2, top, t);
  const woody = s >= 5;
  const stemColor = dormant ? "var(--bark)" : woody ? tone("bark", "stem", 0.6) : tone("stem", "leaf-dead", 0.45 + v * 0.55);

  // ---- branches (blossom and fruit stages)
  const tree = s >= 4;
  const fork = along(0.5);
  const sag = droop * 16;
  const branchL: Pt = { x: fork.x - 36 + r(3) * 6, y: fork.y - 26 + sag };
  const branchR: Pt = { x: fork.x + 36 + r(4) * 6, y: fork.y - 20 + sag };
  const branchPath = (end: Pt, dir: 1 | -1) =>
    `M${fmt(fork.x)} ${fmt(fork.y)} Q${fmt(fork.x + dir * 14)} ${fmt(fork.y - 18)} ${fmt(end.x)} ${fmt(end.y)}`;

  // ---- leaves
  const leaves: LeafSpec[] = [];
  if (s === 2) {
    leaves.push({ at: along(0.9), side: -1, len: 17, tilt: 0 }, { at: along(0.9), side: 1, len: 17, tilt: 0 });
  } else if (s === 3) {
    [0.42, 0.58, 0.78, 0.95].forEach((t, i) => leaves.push({ at: along(t), side: i % 2 ? 1 : -1, len: 19 + i, tilt: 0 }));
  } else if (tree) {
    const onL = (t: number) => lerp(fork, branchL, t);
    const onR = (t: number) => lerp(fork, branchR, t);
    leaves.push(
      { at: onL(0.55), side: -1, len: 20, tilt: -10 },
      { at: onR(0.55), side: 1, len: 20, tilt: -10 },
      { at: branchL, side: -1, len: 22, tilt: 8 },
      { at: branchR, side: 1, len: 22, tilt: 8 },
      { at: along(0.78), side: -1, len: 21, tilt: -6 },
      { at: along(0.86), side: 1, len: 21, tilt: -6 },
      { at: top, side: -1, len: 18, tilt: -28 },
      { at: top, side: 1, len: 18, tilt: -28 },
    );
    leaves.push({ at: along(0.95), side: 1, len: 16, tilt: -52 }, { at: along(0.95), side: -1, len: 16, tilt: -52 });
    if (s >= 5) leaves.push({ at: onL(0.3), side: -1, len: 16, tilt: 20 }, { at: onR(0.3), side: 1, len: 16, tilt: 20 }, { at: onL(0.85), side: -1, len: 17, tilt: -30 }, { at: onR(0.85), side: 1, len: 17, tilt: -30 });
  }
  const kept = Math.round(leaves.length * LEAVES_KEPT[health]);
  // The leaves nearest the top hold on longest.
  const order = leaves.map((l, i) => ({ l, i })).sort((a, b) => a.l.at.y - b.l.at.y);
  const onPlant = new Set(order.slice(0, kept).map((o) => o.i));
  const fallenLeaves = leaves.length - kept;

  // ---- blossoms and fruit
  const hangPoints: Pt[] = tree
    ? [lerp(fork, branchL, 0.78), lerp(fork, branchR, 0.78), along(0.9), lerp(fork, branchL, 0.42), lerp(fork, branchR, 0.42), along(0.68)]
    : [];
  const fruitCount = s >= 5 ? Math.min(hangPoints.length, Math.max(1, state.checksPassed)) : 0;
  const fruitOn = Math.round(fruitCount * FRUIT_KEPT[health]);
  const ripe = s === 6;
  const fruitR = ripe ? 8.5 : 6.5;
  const blossoms = s === 4 ? [branchL, branchR, top].slice(0, Math.max(1, Math.min(3, state.checksPassed + 1))) : [];

  // ---- roots: stability in days, on a log scale (a day, a week, a month, a season)
  const strength = state.stabilityDays > 0 ? Math.min(1, Math.log1p(state.stabilityDays) / Math.log1p(120)) : 0;
  const rootDepth = s === 0 ? 0 : s === 1 ? 7 : 10 + strength * 46;
  const taproot: Pt = { x: CX + r(5) * 6, y: GROUND + rootDepth };
  const laterals = s >= 2 ? 1 + Math.round(strength * 4) : 0;

  // ---- soil
  const soilFill = tone("soil-wet", "soil-dry", v);
  const cracked = health === "wilting" || health === "withering" || dormant;

  const label = describePlant(name, state);
  const H = 240;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={size}
      height={(size * H) / W}
      role="img"
      aria-labelledby={`${uid}-t`}
      className={["plant", className].filter(Boolean).join(" ")}
      data-stage={state.stage}
      data-health={health}
    >
      <title id={`${uid}-t`}>{label}</title>
      <defs>
        <clipPath id={`${uid}-soil`}>
          <rect x={18} y={GROUND} width={164} height={64} rx={12} />
        </clipPath>
        <path id={`${uid}-leaf`} d="M0 0 C7 -7 17 -7.5 24 0 C17 7.5 7 7 0 0 Z" />
      </defs>

      {/* soil cutaway */}
      <g clipPath={`url(#${uid}-soil)`}>
        <rect x={18} y={GROUND - 12} width={164} height={80} fill={soilFill} className="plant-fade" />
        <path
          d={`M18 ${GROUND + 9} Q60 ${GROUND + 5} 100 ${GROUND + 9} T182 ${GROUND + 8}`}
          stroke="var(--soil-line)"
          strokeWidth={1}
          fill="none"
          opacity={0.5}
        />
        {/* roots */}
        {rootDepth > 0 && (
          <g stroke="var(--root)" fill="none" strokeLinecap="round">
            <path d={`M${CX} ${GROUND} Q${CX - 2} ${GROUND + rootDepth * 0.5} ${fmt(taproot.x)} ${fmt(taproot.y)}`} strokeWidth={s >= 4 ? 3 : 2} />
            {Array.from({ length: laterals }, (_, i) => {
              const y = GROUND + 6 + (i * (rootDepth - 8)) / Math.max(1, laterals);
              const reach = 10 + rootDepth * 0.45 * (1 - i * 0.12);
              return (
                <g key={i} strokeWidth={1.4}>
                  <path d={`M${CX} ${fmt(y)} q${fmt(-reach * 0.5)} 3 ${fmt(-reach)} ${fmt(8 + i * 2)}`} />
                  <path d={`M${CX + 1} ${fmt(y + 3)} q${fmt(reach * 0.5)} 3 ${fmt(reach)} ${fmt(8 + i * 2)}`} />
                </g>
              );
            })}
          </g>
        )}
        {/* the seed or its husk */}
        {s <= 1 && (
          <g transform={`translate(${CX} ${GROUND + 13}) rotate(-24)`}>
            <ellipse rx={7} ry={4.6} fill="var(--seed)" />
            <path d="M-5 0 Q0 -2.2 5 0" stroke="var(--seed-line)" strokeWidth={1} fill="none" />
          </g>
        )}
      </g>
      <path d={`M18 ${GROUND} Q100 ${GROUND - 5} 182 ${GROUND}`} stroke="var(--soil-line)" strokeWidth={1.5} fill="none" />
      {cracked && (
        <g stroke="var(--soil-line)" strokeWidth={1} fill="none" opacity={0.75}>
          <path d={`M42 ${GROUND + 1} l4 5 l-2 4 l4 4`} />
          <path d={`M146 ${GROUND + 1} l-3 5 l3 3 l-2 5`} />
          {(health === "withering" || dormant) && <path d={`M70 ${GROUND} l3 4 l-3 5`} />}
        </g>
      )}
      {s === 0 && <circle cx={CX} cy={GROUND - 2} r={3} fill="var(--soil-line)" opacity={0.6} />}

      {/* watering: a practice attempt */}
      {waterKey !== undefined && waterKey > 0 && (
        <g key={`w${waterKey}`} className="plant-rain" fill="var(--water)">
          {[-26, -9, 8, 25].map((dx, i) => (
            <path key={i} d={`M${CX + dx} 14 q-3 6 0 8 q3 -2 0 -8 Z`} style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </g>
      )}

      {/* sprout: hooked stem and seed leaves */}
      {s === 1 && (
        <g className="plant-unfurl">
          <path d={`M${CX} ${GROUND} C${CX} ${GROUND - 12} ${CX + 2} ${GROUND - 20} ${CX + 6} ${GROUND - 20}`} stroke={stemColor} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <ellipse cx={CX + 1} cy={GROUND - 23} rx={6} ry={3.6} fill={leafTone(v)} transform={`rotate(-28 ${CX + 1} ${GROUND - 23})`} />
          <ellipse cx={CX + 11} cy={GROUND - 22} rx={6} ry={3.6} fill={leafTone(v)} transform={`rotate(24 ${CX + 11} ${GROUND - 22})`} />
        </g>
      )}

      {/* stem and branches */}
      {s >= 2 && (
        <g fill="none" strokeLinecap="round" className="plant-fade">
          <path d={stemPath} stroke={stemColor} strokeWidth={STEM_WIDTH[s]} />
          {tree && <path d={branchPath(branchL, -1)} stroke={stemColor} strokeWidth={STEM_WIDTH[s] * 0.6} />}
          {tree && <path d={branchPath(branchR, 1)} stroke={stemColor} strokeWidth={STEM_WIDTH[s] * 0.6} />}
        </g>
      )}

      {/* water rising from the roots: an unaided recall */}
      {pulseKey !== undefined && pulseKey > 0 && s >= 2 && (
        <path
          key={`p${pulseKey}`}
          className="plant-pulse"
          d={`M${fmt(taproot.x)} ${fmt(taproot.y)} Q${CX - 2} ${GROUND + rootDepth * 0.5} ${CX} ${GROUND} ${stemPath.slice(stemPath.indexOf("C"))}`}
          pathLength={100}
          stroke="var(--water)"
          strokeWidth={STEM_WIDTH[s] * 0.7}
          strokeLinecap="round"
          fill="none"
        />
      )}

      {/* leaves on the plant: they droop and dry as recall fades */}
      {leaves.map((l, i) =>
        onPlant.has(i) ? (
          <g
            key={i}
            className="plant-leaf"
            style={{
              transform: `translate(${fmt(l.at.x)}px, ${fmt(l.at.y)}px) scale(${l.side}, 1) rotate(${fmt(-34 + l.tilt + r(10 + i) * 10 + droop * 72)}deg)`,
            }}
          >
            <use href={`#${uid}-leaf`} transform={`scale(${(l.len * LEAF_SCALE) / 24})`} fill={leafTone(Math.min(v, 1 - droop * 0.6) - (i % 3) * 0.04)} />
            <path d={`M1 0 L${fmt(l.len * LEAF_SCALE * 0.82)} 0`} stroke="var(--leaf-vein)" strokeWidth={0.9} opacity={0.55} />
          </g>
        ) : null,
      )}

      {/* blossoms: the first check held */}
      {blossoms.map((p, i) => (
        <g key={i} transform={`translate(${fmt(p.x)} ${fmt(p.y - 4)})`} opacity={0.35 + v * 0.65}>
          <g className="plant-unfurl">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx={0} cy={-5.4} rx={3.8} ry={5.4} fill="var(--petal)" stroke="var(--petal-edge)" strokeWidth={0.7} transform={`rotate(${a})`} />
            ))}
            <circle r={3} fill="var(--petal-heart)" />
          </g>
        </g>
      ))}

      {/* fruit on the branches */}
      {hangPoints.slice(0, fruitOn).map((p, i) => (
        <g key={i} transform={`translate(${fmt(p.x)} ${fmt(p.y + 8)})`}>
          <g className="plant-unfurl">
            <path d={`M0 ${-fruitR - 5} L0 ${-fruitR + 1}`} stroke="var(--stem)" strokeWidth={1.3} />
            <circle r={fruitR} fill={ripe ? tone("fruit-ripe", "leaf-dead", 0.55 + v * 0.45) : tone("fruit-green", "leaf-dull", 0.5 + v * 0.5)} />
            <circle cx={-fruitR * 0.35} cy={-fruitR * 0.35} r={fruitR * 0.3} fill="#fff" opacity={0.3 * v} />
          </g>
        </g>
      ))}

      {/* what has fallen: kept in the record, lying on the soil */}
      {Array.from({ length: fallenLeaves }, (_, i) => (
        <use
          key={`fl${i}`}
          href={`#${uid}-leaf`}
          fill="var(--leaf-dead)"
          opacity={0.85}
          transform={`translate(${fmt(34 + ((i + 0.5) * 118) / fallenLeaves + r(30 + i) * 6)} ${GROUND - 2}) rotate(${fmt(r(40 + i) * 24)}) scale(0.62)`}
        />
      ))}
      {Array.from({ length: fruitCount - fruitOn }, (_, i) => (
        <circle
          key={`ff${i}`}
          cx={fmt(126 - i * 15 + r(50 + i) * 5)}
          cy={GROUND - 4}
          r={fruitR * 0.85}
          fill={ripe ? tone("fruit-ripe", "leaf-dead", 0.45) : tone("fruit-green", "leaf-dead", 0.45)}
        />
      ))}

      {/* dormant: bare above ground, but a bud at the base says the roots are alive */}
      {dormant && s >= 2 && (
        <g transform={`translate(${CX + 4} ${GROUND - 6})`}>
          <ellipse rx={2.6} ry={4} fill="var(--leaf-lush)" transform="rotate(35)" />
        </g>
      )}
    </svg>
  );
}
