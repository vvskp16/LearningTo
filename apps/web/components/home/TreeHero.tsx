"use client";
/**
 * The top of Today: today's mission (the page's h1 and its one saffron action)
 * beside the 3D tree of earned progress. The app header sits above it; the hero
 * has no header, nav or footer of its own.
 */
import Link from "next/link";
import type { ApiGarden } from "@/lib/api/types";
import type { Mission } from "@/lib/home/mission";
import { StageIcon } from "@/components/tree/StageGlyph";
import { KEY_STAGES, stageWord } from "@/lib/plant/stage-words";
import { btn } from "@/lib/ui";
import { useTreeStyle, type TreeStyle } from "./TreeSettings";
import { BranchScene } from "./BranchScene";
import "./tree-hero.css";

export const MISSION_HEADING_ID = "mission-h";

const LEAF = "M0 -8C5 -5 6 2 0 8C-6 2 -5 -5 0 -8Z";

/**
 * One drawing per stage, the same `StageIcon` glyphs the /tree key uses, so a glance at either key is enough.
 * With any check ready, the key also explains the saffron ring those markers carry.
 */
function Legend({ style, due }: { style: TreeStyle; due: boolean }) {
  const keys: [string, React.ReactNode][] = KEY_STAGES.map((stage) => [
    stageWord(stage),
    <StageIcon key={stage ?? "none"} stage={stage} health={stage ? "lush" : null} size={22} />,
  ]);
  if (due)
    keys.push([
      "Check ready",
      <svg key="d" width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true">
        <circle r="7" fill="none" stroke="#04171e" strokeWidth="3.5" />
        <circle r="7" fill="none" style={{ stroke: "var(--th-due)" }} strokeWidth="2" />
        <path d={LEAF} fill={style.leaf.color} transform="scale(0.5)" />
      </svg>,
    ]);
  return (
    <ul className="th-legend" aria-label="What each marker means">
      {keys.map(([label, glyph]) => (
        <li key={label}>
          {glyph}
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

/** Concept names in a line stay whole ("Bass clef notes" never splits across two lines). */
function keepNames(text: string, list: string[] = []) {
  if (!list.length) return text;
  const escaped = list.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.split(new RegExp(`(${escaped.join("|")})`)).map((part, i) =>
    i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part,
  );
}

function MissionCard({ mission, date }: { mission: Mission; date: string }) {
  const { heading, body, detail, detailNames, cta } = mission;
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
      {detail && <p className="mt-2 text-sm text-balance text-on-deck-2">{keepNames(detail, detailNames)}</p>}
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
