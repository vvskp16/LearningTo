"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiGarden } from "@/lib/api/types";
import { checksReady, heroStageWord } from "@/lib/home/mission";
import { TreeSettings, type TreeStyle } from "./TreeSettings";
import { useCanopy } from "./useCanopy";
import { orbit } from "./canopy-model";
import "./branch-scene.css";

const at = (x: number, y: number) => ({ left: (x - 295) / 6.9 + "%", top: (y - 65) / 5.56 + "%" });

/** Arrow keys move through a group of buttons that takes one Tab stop. Returns the new index, or null. */
function roving(key: string, index: number, count: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/**
 * The hero's tree and the panels around it. `lead` (today's mission) comes first in
 * reading and focus order, then the tree, the key (`legend`) and the selected branch.
 */
export function BranchScene({
  garden,
  lead,
  legend,
  style,
  setStyle,
  focusConcept,
}: {
  /** The concept the mission is about; the tree opens on its branch. */
  focusConcept?: string;
  style: TreeStyle;
  setStyle: (style: TreeStyle) => void;
  garden: ApiGarden;
  lead: React.ReactNode;
  legend: React.ReactNode;
}) {
  const [active, setActive] = useState(0);
  const [topic, setTopic] = useState<string>();

  const activate = useCallback((index: number, concept?: string) => {
    setActive(index);
    setTopic(concept);
  }, []);
  const { scene, rotate, branches } = useCanopy(garden, style, activate, focusConcept);
  const hover = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const select = (index: number, reset = false, concept?: string) => {
    clearTimeout(hover.current);
    rotate.current(orbit(branches.length).wrap(index), reset, concept);
  };
  useEffect(() => () => clearTimeout(hover.current), []);
  const branch = branches[active] ?? branches[0];
  if (!branch) return <p>No skills available yet.</p>;
  const { nodes, skill, planted } = branch;
  const concept = nodes.find((n) => n.id === topic);
  const practiced = nodes.filter((n) => n.status.stage && n.status.stage !== "seed").length;
  const progress = planted ? practiced + " of " + nodes.length + " practised" : "Not planted";
  const dueHere = nodes.filter((n) => n.status.due).length;
  const tips = branches.flatMap((item, i) => item.nodes.map((node) => ({ node, branch: i })));
  // One Tab stop for all concept markers: the selected one, or the first on the branch in front.
  const tipStop = concept?.id ?? nodes[0]?.id;
  const focusIn = (selector: string) => scene.current?.querySelector<HTMLElement>(selector)?.focus();
  const tipWords = (node: (typeof nodes)[number]) =>
    node.title + ", " + heroStageWord(node.status.stage) + (node.status.due ? ", check ready" : "");

  return (
    <>
      {lead}
      <div className="th-scene">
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
          <canvas
            className="branch-art"
            tabIndex={0}
            aria-label="Skill tree. Turn it with the left and right arrow keys"
            onPointerDown={() => clearTimeout(hover.current)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                select(active + (e.key === "ArrowLeft" ? -1 : 1));
              }
            }}
          />
          <TreeSettings style={style} onChange={setStyle} />
          {[-1, 1].map((dir) => (
            <button
              key={dir}
              type="button"
              tabIndex={-1}
              className="orbit-control"
              style={at(dir < 0 ? 321 : 959, 415)}
              onClick={() => select(active + dir)}
              aria-label={dir < 0 ? "Previous branch" : "Next branch"}
            />
          ))}
          <div className="tip-layer" role="group" aria-label="Branches">
            {branches.map((item, i) => (
              <button
                key={item.id}
                type="button"
                data-branch={i}
                tabIndex={i === active ? 0 : -1}
                className={"branch-name" + (i === active ? " lit" : "")}
                aria-pressed={i === active}
                onPointerMove={(e) => {
                  if (i !== active && e.pointerType === "mouse" && !scene.current?.classList.contains("turning")) {
                    clearTimeout(hover.current);
                    hover.current = setTimeout(() => select(i), 320);
                  }
                }}
                onPointerLeave={() => clearTimeout(hover.current)}
                onClick={() => select(i)}
                onKeyDown={(e) => {
                  const to = roving(e.key, i, branches.length);
                  if (to === null) return;
                  e.preventDefault();
                  select(to);
                  focusIn(`[data-branch="${to}"]`);
                }}
              >
                {item.title}
                {i === active && <small>{progress}</small>}
              </button>
            ))}
          </div>
          <div className="tip-layer" role="group" aria-label="Concepts. Use the arrow keys to move between them">
            {tips.map(({ node, branch: i }, index) => (
              <button
                key={node.id}
                type="button"
                data-concept-id={node.id}
                data-stage={node.status.stage ?? "unplanted"}
                data-due={node.status.due || undefined}
                tabIndex={node.id === tipStop ? 0 : -1}
                className={"growth-tip" + (i === active ? " focused-tip" : "")}
                aria-pressed={topic === node.id}
                aria-label={tipWords(node)}
                title={tipWords(node)}
                onClick={() => select(i, false, node.id)}
                onKeyDown={(e) => {
                  const to = roving(e.key, index, tips.length);
                  if (to === null) return;
                  e.preventDefault();
                  const next = tips[to];
                  select(next.branch, false, next.node.id);
                  focusIn(`[data-concept-id="${next.node.id}"]`);
                }}
              >
                <span>
                  {node.title}
                  {node.status.due && <small>Check ready</small>}
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="branch-caption" onClick={() => select(0, true)}>
            Reset view
          </button>
        </div>
      </div>
      {legend}
      <div className="th-panel branch-info">
        <select
          className="mobile-topic"
          aria-label="Explore concepts"
          value={topic ?? ""}
          onChange={(e) => setTopic(e.target.value || undefined)}
        >
          <option value="">{branch.title}</option>
          {nodes.map((node) => (
            <option value={node.id} key={node.id}>
              {node.title}
            </option>
          ))}
        </select>
        {/* Only the selection is announced, never the picker's whole option list. */}
        <p className="sr-only" aria-live="polite">
          {concept ? tipWords(concept) : branch.title + ", " + progress + (dueHere ? ", " + checksReady(dueHere) : "")}
        </p>

        {concept ? (
          <>
            <p className="stage-line">
              {heroStageWord(concept.status.stage)}. {concept.status.earned}
            </p>
            <p>{concept.status.checkLine ?? concept.summary}</p>
          </>
        ) : (
          <>
            <p>
              {skill.title !== branch.title ? "In " + skill.title + ". " : ""}
              {branch.summary}
            </p>
            {dueHere > 0 && (
              <p className="stage-line">
                {checksReady(dueHere)} here. {dueHere === 1 ? "Its marker has" : "Their markers have"} a saffron ring.
              </p>
            )}
            <p>
              {planted
                ? "Select a marker on the tree to see how you earned it."
                : "Plant this skill to start growing its concepts."}
            </p>
          </>
        )}
        <a
          href={
            planted
              ? "/skills/" + skill.id + (concept ? "?c=" + concept.id : "")
              : "/tree?at=" + encodeURIComponent(concept ? "k-" + concept.id : "s-" + skill.id)
          }
        >
          {concept ? "View concept" : planted ? "Open skill" : "Explore skill"}
        </a>
      </div>
    </>
  );
}
