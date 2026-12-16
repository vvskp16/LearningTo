"use client";
/**
 * The top of Today: today's mission (the page's h1 and its one saffron action)
 * beside the 3D tree of earned progress. The app header sits above it; the hero
 * has no header, nav or footer of its own.
 */
import Link from "next/link";
import type { ApiGarden } from "@/lib/api/types";
import type { Mission } from "@/lib/home/mission";
import { stageWord } from "@/lib/plant/stage-words";
import { btn } from "@/lib/ui";
import { useTreeStyle, type TreeStyle } from "./TreeSettings";
import { BranchScene } from "./BranchScene";
import "./tree-hero.css";

export const MISSION_HEADING_ID = "mission-h";

const LEAF = "M0 -8C5 -5 6 2 0 8C-6 2 -5 -5 0 -8Z";
const APPLE = "M0 -5C-2 -8 -9 -7 -8 0C-7 6 -3 8 0 7C3 8 7 6 8 0C9 -7 2 -8 0 -5Z";

/**
 * One drawing per stage, matching the markers on the tree, so a glance at the key is enough.
 * With any check ready, the key also explains the saffron ring those markers carry.
 */
function Legend({ style, due }: { style: TreeStyle; due: boolean }) {
  const keys: [string, React.ReactNode][] = [
    [stageWord(null), <circle key="o" r="5" fill="#15353b" stroke="#93bec3" strokeWidth="1.4" />],
    [stageWord("seed"), <path key="b" d={LEAF} fill="#c6e38e" transform="scale(0.55 0.85)" />],
    [stageWord("sapling"), <path key="l" d={LEAF} fill={style.leaf.color} />],
    [
      stageWord("blossom"),
      <g key="f" fill={style.flower.color}>
        {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cy="-4.4" rx="3" ry="4.2" transform={`rotate(${r})`} />)}
        <circle r="2" fill="#f0b52e" />
      </g>,
    ],
    [stageWord("green-fruit"), <path key="g" d={APPLE} fill="#9bc657" />],
    [stageWord("ripe-fruit"), <path key="r" d={APPLE} fill={style.fruit.color} />],
  ];
  if (due)
    keys.push([
      "Check ready",
      <g key="d">
        <circle r="7" fill="none" stroke="#04171e" strokeWidth="3.5" />
        <circle r="7" fill="none" style={{ stroke: "var(--th-due)" }} strokeWidth="2" />
        <path d={LEAF} fill={style.leaf.color} transform="scale(0.5)" />
      </g>,
    ]);
  return (
    <ul className="th-legend" aria-label="What each marker means">
      {keys.map(([label, glyph]) => (
        <li key={label}>
          <svg width="18" height="18" viewBox="-9 -9 18 18" aria-hidden="true">
            {glyph}
          </svg>
          {label}
        </li>
      ))}
    </ul>
  );
}

/** Hyphenated words ("Two-digit") never break at the hyphen in the heading. */
function keepTogether(text: string) {
  return text.split(/(\S+-\S+)/).map((part, i) =>
    i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part,
  );
}

function MissionCard({ mission, date }: { mission: Mission; date: string }) {
  const { heading, body, detail, cta } = mission;
  const action = btn.primary + " mt-4 min-h-11 w-full text-base";
  return (
    <div className="th-panel th-mission">
      <div className="flex flex-col">
        <h1
          id={MISSION_HEADING_ID}
          tabIndex={-1}
          className="font-display text-2xl font-bold leading-tight text-balance text-on-deck outline-none sm:text-3xl"
        >
          {keepTogether(heading)}
        </h1>
        <p className="order-first mb-1 text-sm text-on-deck-2">{date}</p>
      </div>
      <p className="mt-2 text-base text-pretty text-on-deck">{body}</p>
      {detail && <p className="mt-2 text-sm text-pretty text-on-deck-2">{detail}</p>}
      {"focus" in cta ? (
        <a
          href={cta.href}
          aria-label={cta.ariaLabel}
          className={action}
          onClick={(e) => {
            const target = document.getElementById(cta.focus);
            if (!target) return;
            e.preventDefault();
            const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
            target.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
            target.focus({ preventScroll: true });
          }}
        >
          {cta.label}
        </a>
      ) : (
        <Link href={cta.href} aria-label={cta.ariaLabel} className={action}>
          {cta.label}
        </Link>
      )}
    </div>
  );
}

type Props = { garden: ApiGarden; mission: Mission; date: string };

export function TreeHero({ garden, mission, date }: Props) {
  const [style, setStyle] = useTreeStyle();
  const due = garden.beds.some((b) => b.concepts.some((c) => c.due));
  return (
    <section className="th-home" aria-labelledby={MISSION_HEADING_ID}>
      <div className="th-stage">
        <BranchScene
          garden={garden}
          style={style}
          setStyle={setStyle}
          focusConcept={mission.conceptId}
          lead={<MissionCard mission={mission} date={date} />}
          legend={<Legend style={style} due={due} />}
        />
      </div>
    </section>
  );
}
