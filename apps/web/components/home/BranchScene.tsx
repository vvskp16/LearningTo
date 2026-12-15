"use client";

import { useEffect, useRef, useState } from "react";
import type { ApiGarden } from "@/lib/api/types";
import { Canopy } from "./Canopy";
import "./branch-scene.css";

const branches = ["C++ / Systems Programming", "Mental Math", "Rhythm & Music", "Everyday Logic"];
const examples = [
  [
    "Memory Management",
    "Pointers & References",
    "STL Containers",
    "RAII & Smart Pointers",
    "Templates & Metaprogramming",
    "Rule of 5",
    "Concurrency Basics",
    "Compile-time Optimization",
    "OOP & Class Hierarchies",
    "Multithreading",
  ],
  [],
  [],
  ["Premises", "Conclusions", "Deduction", "Induction", "Assumptions", "Evidence", "Causality", "Fallacies"],
];
const positions = [
  [450, 428],
  [440, 457],
  [440, 485],
  [453, 513],
  [474, 540],
  [534, 582],
  [546, 563],
  [569, 541],
  [601, 518],
  [620, 494],
];
const slots = [
  [536, 452],
  [491, 281],
  [662, 227],
  [814, 296],
];
const at = (x: number, y: number) => ({ left: (x - 295) / 6.9 + "%", top: (y - 65) / 5.56 + "%" });

export function BranchScene({ garden }: { garden: ApiGarden }) {
  const [active, setActive] = useState(0);
  const [topic, setTopic] = useState<number | null>(null);
  const [angle, setAngle] = useState(0);
  const [zoom, setZoom] = useState(1);
  const drag = useRef<number | null>(null);
  const scene = useRef<HTMLDivElement>(null);
  const hover = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const skill = garden.catalog.find((s) => s.domain === ["", "Math", "Music", ""][active]);
  const plot = garden.beds.find((b) => b.skill.id === skill?.id);
  const topics = skill?.outline.map((c) => c.title) ?? examples[active];
  const concept = topic === null ? null : skill?.outline[topic];
  const practiced = plot?.concepts.filter((c) => c.memory).length ?? 0;
  const select = (i: number) => {
    clearTimeout(hover.current);
    setTopic(null);
    setActive((i + 4) % 4);
  };

  useEffect(() => {
    const el = scene.current!;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
      const next = Math.min(1.32, Math.max(0.8, zoom - event.deltaY * 0.001));
      if (next !== zoom) {
        event.preventDefault();
        setZoom(next);
      }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      clearTimeout(hover.current);
    };
  }, [zoom]);

  return (
    <div className="branch-scene" ref={scene}>
      <svg className="orbit" viewBox="295 65 690 556" aria-hidden="true">
        <defs>
          <marker id="tip" markerWidth="5" markerHeight="5" refX="3" refY="2" orient="auto-start-reverse">
            <path d="M0 0L4 2L0 4Z" fill="#accbd0" />
          </marker>
        </defs>
        <g stroke="#accbd0" strokeWidth="6" fill="none" opacity=".39" markerEnd="url(#tip)">
          <path d="M355 328Q241 412 350 500" markerStart="url(#tip)" />
          <path d="M929 328Q1041 420 915 512" />
          <path d="M517 262 Q631 235 740 255" opacity=".3" />
          <path d="M614 584 Q770 585 877 530" opacity=".5" />
        </g>
      </svg>
      <svg
        className="branch-art"
        viewBox="295 65 690 556"
        aria-hidden="true"
        style={{
          transform: `perspective(145cqw) scale(${zoom}) rotateY(${angle}deg) rotate(${[0, -5, 3, 7][active]}deg)`,
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = e.clientX;
        }}
        onPointerMove={(e) => {
          if (drag.current !== null) setAngle(Math.max(-64, Math.min(64, (e.clientX - drag.current) * 0.52)));
        }}
        onPointerUp={() => {
          if (Math.abs(angle) > 16) select(active + Math.sign(angle));
          drag.current = null;
          setAngle(0);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setAngle(0);
        }}
      >
        <Canopy example={active === 0} />
      </svg>
      {[-1, 1].map((dir) => (
        <button
          key={dir}
          className="orbit-control"
          style={at(dir < 0 ? 321 : 959, 415)}
          onClick={() => select(active + dir)}
          aria-label={dir < 0 ? "Previous branch" : "Next branch"}
        />
      ))}
      {branches.map((name, i) => {
        const slot = (i - active + 4) % 4;
        return (
          <button
            key={name}
            className={"branch-name" + (slot === 0 ? " lit" : "")}
            aria-pressed={!slot}
            style={at(slots[slot][0], slots[slot][1])}
            onPointerMove={(e) => {
              if (slot && e.pointerType === "mouse") {
                clearTimeout(hover.current);
                hover.current = setTimeout(() => select(i), 320);
              }
            }}
            onPointerLeave={() => clearTimeout(hover.current)}
            onClick={() => select(i)}
          >
            {name}
            {!slot && (
              <small>
                {skill
                  ? `${practiced} of ${skill.concepts} concepts practised`
                  : active === 0
                    ? "Fully matured fruit · Example"
                    : "Illustrative branch"}
              </small>
            )}
          </button>
        );
      })}
      <div className="branch-award" style={at(536, 354)}>
        {skill
          ? plot
            ? "Your progress"
            : "Ready to plant"
          : active === 0
            ? "♛ Skill fully matured · Example"
            : "Example branch"}
        <small>{skill ? skill.title : active === 0 ? "100% mastery (30+ days retained)" : "Everyday Logic"}</small>
      </div>
      {topics.slice(0, 10).map((name, i) => {
        const [x, y] = positions[i];
        return (
          <button
            key={name}
            style={at(x, y)}
            className={"twig " + (i < 5 ? "west" : "east")}
            aria-pressed={topic === i}
            onClick={() => setTopic(i)}
          >
            {name}
          </button>
        );
      })}
      <div className="branch-info" aria-live="polite">
        <select
          className="mobile-topic"
          aria-label="Explore concepts"
          value={topic ?? ""}
          onChange={(e) => setTopic(e.target.value === "" ? null : Number(e.target.value))}
        >
          <option value="">{branches[active]}</option>
          {topics.map((title, i) => (
            <option value={i} key={title}>
              {title}
            </option>
          ))}
        </select>
        <strong>{topic === null ? branches[active] : topics[topic]}</strong>
        {skill ? (
          <>
            <p>{concept?.summary ?? skill.summary}</p>
            <a
              href={
                plot
                  ? "/skills/" + skill.id + (concept ? "?c=" + concept.id : "")
                  : "/tree?at=" + encodeURIComponent(concept ? "k-" + concept.id : "s-" + skill.id)
              }
            >
              {concept ? "View concept" : "Explore all " + skill.concepts + " concepts"} →
            </a>
          </>
        ) : (
          <>
            <p>{active === 0 ? "Stage: Fully matured fruit 🍎" : "Stage: Seed"}</p>
            <p>
              {active === 0
                ? "Score: 100% retained across 14 unaided checks. Last verified after a 30-day gap."
                : "Explore how premises support a conclusion."}
            </p>
            <small>{active === 0 ? "10/10 concepts verified unaided" : "No concepts practised"} · Example</small>
          </>
        )}
      </div>
      <button
        className="branch-caption"
        onClick={() => {
          select(0);
          setZoom(1);
        }}
        aria-label="Reset branch view"
      >
        ⟳ &nbsp; {branches[active]} &nbsp;·&nbsp; Reset view
      </button>
    </div>
  );
}
