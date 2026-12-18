"use client";

import { useEffect, useId, useRef } from "react";
import { describePlant, HEALTH_BANDS, type PlantState } from "@/lib/plant/lifecycle";
import type { PlantLook } from "@/lib/plant/scene";
import { PlantEngine } from "./engine";
import { useReducedMotion } from "./look";

/**
 * A concept drawn as a living plant.
 *
 *  growth (seed to ripe fruit)  earned evidence; when it goes up the plant
 *                               really grows there, leaf by leaf
 *  health (lush to dormant)     predicted recall today: leaves droop, yellow
 *                               and fall as it fades, and lift when watered
 *
 * The drawing is made in the browser by PlantEngine; the server sends the
 * frame and the accessible label.
 */
export interface PlantProps {
  state: PlantState;
  /** What the plant is, for its accessible label. */
  name: string;
  /** Keeps this plant's own shape the same wherever it is shown. Defaults to `name`. */
  seed?: string;
  /** Rendered width in px; height is about 1.3 times the width. */
  size?: number;
  /** Change to play watering: a practice attempt. */
  waterKey?: number;
  /** Change to play a small reward: an unaided recall. */
  pulseKey?: number;
  /** The drawing style; the app uses the paper journal unless a page asks for the night glasshouse. */
  look?: PlantLook;
  /** Draw the look's backdrop behind the plant. */
  framed?: boolean;
  /** Offsets this plant in a passing breeze, so a bed ripples. */
  phase?: number;
  className?: string;
}

/** The part of the 160 x 200 scene any plant can reach, with room to sway. */
const FRAME = { x: 12, y: 8, w: 136, h: 178 };

function variantOf(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 0) % 97) + 1;
}

/** Seconds to grow from one growth value to another: a stage takes about 3 s. */
export function growSeconds(from: number, to: number) {
  return Math.min(9, 1.6 + 1.6 * Math.abs(to - from));
}

export function Plant({ state, name, seed, size = 200, waterKey, pulseKey, look, framed = true, phase = 0, className }: PlantProps) {
  const uid = useId().replace(/:/g, "");
  const reduced = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const hostRef = useRef<SVGGElement>(null);
  const engine = useRef<PlantEngine | null>(null);

  const growth = state.stageIndex;
  const health = state.recall === null ? 0 : HEALTH_BANDS.indexOf(state.health);
  const variant = variantOf(seed ?? name);
  const theLook = look ?? "journal";
  const latest = useRef({ growth, health });
  latest.current = { growth, health };
  const shown = useRef({ growth, health });

  // One engine per look and variant; it picks up whatever the plant is now.
  useEffect(() => {
    const host = hostRef.current;
    const svg = svgRef.current;
    if (!host || !svg) return;
    const eng = new PlantEngine(host, { ...latest.current, look: theLook, variant }, { reduced, phase, wind: 0.6 });
    engine.current = eng;
    shown.current = { ...latest.current };
    const io = new IntersectionObserver(([e]) => eng.setVisible(e.isIntersecting));
    io.observe(svg);
    return () => {
      io.disconnect();
      eng.destroy();
      engine.current = null;
    };
  }, [theLook, variant, reduced, phase]);

  // Growth and health changes animate from what is on screen.
  useEffect(() => {
    const eng = engine.current;
    const prev = shown.current;
    shown.current = { growth, health };
    if (!eng || (prev.growth === growth && prev.health === health)) return;
    if (health !== prev.health) eng.update({ health }, health < prev.health ? "water" : "decline");
    if (growth > prev.growth) eng.growTo(growth, growSeconds(prev.growth, growth));
    else if (growth < prev.growth) eng.update({ growth }, "morph");
  }, [growth, health]);

  const watered = useRef(waterKey);
  useEffect(() => {
    if (waterKey === watered.current) return;
    watered.current = waterKey;
    if (waterKey) engine.current?.water();
  }, [waterKey]);

  const pulsed = useRef(pulseKey);
  useEffect(() => {
    if (pulseKey === pulsed.current) return;
    pulsed.current = pulseKey;
    if (pulseKey) engine.current?.celebrate();
  }, [pulseKey]);

  const night = theLook === "glasshouse";
  return (
    <svg
      ref={svgRef}
      viewBox={`${FRAME.x} ${FRAME.y} ${FRAME.w} ${FRAME.h}`}
      width={size}
      height={Math.round((size * FRAME.h) / FRAME.w)}
      role="img"
      aria-labelledby={`${uid}-t`}
      className={["plant", className].filter(Boolean).join(" ")}
      data-stage={state.stage}
      data-health={state.health}
      data-look={theLook}
    >
      <title id={`${uid}-t`}>{describePlant(name, state)}</title>
      {framed && (
        <>
          <defs>
            <radialGradient id={`${uid}-bg`} cx="50%" cy={night ? "20%" : "85%"} r={night ? "85%" : "75%"}>
              <stop offset="0" stopColor={night ? "#164651" : "#efe7d6"} />
              <stop offset="1" stopColor={night ? "#0b2228" : "#f6f1e7"} />
            </radialGradient>
          </defs>
          <rect x={FRAME.x} y={FRAME.y} width={FRAME.w} height={FRAME.h} rx={12} fill={`url(#${uid}-bg)`} />
        </>
      )}
      <g ref={hostRef} />
    </svg>
  );
}
