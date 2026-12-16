"use client";
/**
 * The top of Today: today's mission (the page's h1 and its one saffron action)
 * beside the 3D tree of earned progress. The app header sits above it; the hero
 * has no header, nav or footer of its own.
 */
import Link from "next/link";
import type { ApiGarden } from "@/lib/api/types";
import type { Mission } from "@/lib/home/mission";
import { KeyIcon } from "@/components/tree/StageGlyph";
import { KEY_ENTRIES } from "@/lib/plant/stage-words";
import { btn } from "@/lib/ui";
import { useTreeStyle } from "./TreeSettings";
import { BranchScene } from "./BranchScene";
import "./tree-hero.css";

export const MISSION_HEADING_ID = "mission-h";

/**
 * One drawing per marker, the same `StageIcon` glyphs the /tree key uses and the same glyphs the 3D tree
 * draws on its markers. With any check ready, the key also explains the saffron ring: a ring around any
 * glyph, not a stage of its own.
 */
function Legend({ due }: { due: boolean }) {
  return (
    <ul className="th-legend" aria-label="What each marker means">
      {KEY_ENTRIES.map((entry) => (
        <li key={entry.label}>
          <KeyIcon entry={entry} />
          {entry.label}
        </li>
      ))}
      {due && (
        <li>
          <span className="th-ring-key" aria-hidden="true" />
          Check ready
        </li>
      )}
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
          legend={<Legend due={due} />}
        />
      </div>
    </section>
  );
}
