"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiGarden } from "@/lib/api/types";
import { checksReady, heroStageWord } from "@/lib/home/mission";
import { StageIcon } from "@/components/tree/StageGlyph";
import { TRIED_NOT_SOLVED, stageName } from "@/lib/plant/stage-words";
import { ornament } from "@/lib/tree/garden-art";
import { conceptLinks, linkNames } from "@/lib/tree/concept-links";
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

/** The stage word, except a concept with only misses so far, which is "Tried, not solved yet" (TRIED_NOT_SOLVED). */
const stageText = (s: { stage: Parameters<typeof heroStageWord>[0]; state: { stageIndex: number } | null }) =>
  s.state?.stageIndex === 1 ? TRIED_NOT_SOLVED : heroStageWord(s.stage);

/** The marker's size setting from Customize: leaves, flowers and fruit scale their glyph; seeds and rings keep their size. */
function markerScale(stage: Parameters<typeof ornament>[0], style: TreeStyle) {
  const kind = ornament(stage);
  return kind && kind !== "seed" ? style[kind].size : 1;
}

/** The flat (list) view of the skill tree. The tree remembers the choice under this key; `?view=list` says it in the URL. */
const FLAT_VIEW = { href: "/tree?view=list", storageKey: "learningto.treeView" };

const Chevron = ({ dir }: { dir: -1 | 1 }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d={dir < 0 ? "M10 3 5 8l5 5" : "M6 3l5 5-5 5"} />
  </svg>
);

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
  const info = useRef<HTMLDivElement>(null);
  const hover = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const select = (index: number, reset = false, concept?: string) => {
    clearTimeout(hover.current);
    rotate.current(orbit(branches.length).wrap(index), reset, concept);
  };
  useEffect(() => () => clearTimeout(hover.current), []);
  /**
   * Where the layout stacks the info card under the tree and key (phones), a tap on a marker brings the card
   * into view, so the selection is not out of sight. Keyboard selection (roving) never scrolls or moves focus;
   * only a touch tap hands focus to the card, so a mouse or keyboard user keeps their place on the marker.
   */
  const showInfo = (event: React.MouseEvent) => {
    const card = info.current;
    const stage = scene.current?.parentElement;
    if (!card || !stage || event.detail === 0) return;
    if (card.getBoundingClientRect().top < stage.getBoundingClientRect().bottom - 1) return;
    requestAnimationFrame(() => {
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
      if ((event.nativeEvent as PointerEvent).pointerType === "touch") card.focus({ preventScroll: true });
    });
  };
  const branch = branches[active] ?? branches[0];
  if (!branch) return <p>No skills available yet.</p>;
  const { nodes, skill, planted } = branch;
  const concept = nodes.find((n) => n.id === topic);
  const practiced = nodes.filter((n) => (n.status.state?.stageIndex ?? 0) > 1).length;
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
          {[-1, 1].map((dir) => (
            <button
              key={dir}
              type="button"
              tabIndex={-1}
              className="orbit-control"
              style={at(dir < 0 ? 321 : 959, 415)}
              onClick={() => select(active + dir)}
              aria-hidden="true"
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
                data-branch={i}
                data-stage={node.status.stage ?? "unplanted"}
                data-due={node.status.due || undefined}
                data-label={(i === active && (topic === node.id || node.status.due)) || undefined}
                tabIndex={node.id === tipStop ? 0 : -1}
                className="growth-tip"
                aria-pressed={topic === node.id}
                aria-label={tipWords(node)}
                title={tipWords(node)}
                style={{ "--tip-scale": markerScale(node.status.stage, style) } as React.CSSProperties}
                onClick={(e) => {
                  select(i, false, node.id);
                  showInfo(e);
                }}
                onKeyDown={(e) => {
                  const to = roving(e.key, index, tips.length);
                  if (to === null) return;
                  e.preventDefault();
                  const next = tips[to];
                  select(next.branch, false, next.node.id);
                  focusIn(`[data-concept-id="${next.node.id}"]`);
                }}
              >
                <StageIcon stage={node.status.stage} health={node.status.health} />
                <span>
                  <b>{node.title}</b>
                  <small>
                    {stageText(node.status)}
                    {node.status.due && " · Check ready"}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="th-controls" role="group" aria-label="Tree controls">
          <span className="rotate-pair">
            {[-1, 1].map((dir) => (
              <button
                key={dir}
                type="button"
                className="tree-control icon"
                onClick={() => select(active + dir)}
                aria-label={dir < 0 ? "Rotate to the previous branch" : "Rotate to the next branch"}
              >
                <Chevron dir={dir as -1 | 1} />
              </button>
            ))}
          </span>
          <button type="button" className="tree-control" onClick={() => select(0, true)}>
            Reset view
          </button>
          <TreeSettings style={style} onChange={setStyle} />
          <Link
            href={FLAT_VIEW.href}
            className="tree-control"
            onClick={() => {
              try {
                localStorage.setItem(FLAT_VIEW.storageKey, "list");
              } catch {
                /* the link still opens the tree */
              }
            }}
          >
            Flat view
          </Link>
        </div>
      </div>
      {legend}
      <div className="th-panel branch-info" ref={info} tabIndex={-1}>
        <select
          className="mobile-topic"
          aria-label="Explore concepts"
          value={topic ?? ""}
          onChange={(e) => setTopic(e.target.value || undefined)}
        >
          <option value="">Pick a concept</option>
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

        <h2 className="info-title">{concept ? concept.title : branch.title}</h2>
        {concept ? (
          <>
            <p className="stage-line">{concept.status.stage && concept.status.state?.stageIndex !== 1 ? stageName(concept.status.stage) : stageText(concept.status)}</p>
            <p>{concept.status.checkLine ?? concept.status.earned}</p>
            <ConceptLinks
              links={conceptLinks(garden, concept.id)}
              onOpen={(id) => {
                const to = tips.find((t) => t.node.id === id);
                if (to) select(to.branch, false, id);
              }}
            />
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
          className="info-action"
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

/** What a concept needs first and what it opens next. Soft: a prerequisite never blocks opening a concept. */
function ConceptLinks({ links, onOpen }: { links: ReturnType<typeof conceptLinks>; onOpen: (id: string) => void }) {
  if (!links.known) return <p>Plant this skill to see how its concepts connect.</p>;
  const pending = links.needsFirst.filter((l) => !l.practised);
  const names = (list: typeof pending) =>
    list.map((l, i) => (
      <span key={l.id}>
        {i > 0 && (i === list.length - 1 ? " and " : ", ")}
        <button type="button" className="link-name" onClick={() => onOpen(l.id)}>
          {l.title}
        </button>
      </span>
    ));
  return (
    <>
      <dl className="concept-links">
        <div>
          <dt>Needs first</dt>
          <dd>{pending.length ? names(pending) : links.needsFirst.length ? "Nothing left. " + linkNames(links.needsFirst) + " practised." : "Nothing. You can start now."}</dd>
        </div>
        <div>
          <dt>Opens next</dt>
          <dd>{links.opensNext.length ? names(links.opensNext) : "Nothing yet"}</dd>
        </div>
      </dl>
      {pending.length > 0 && <p className="soft-note">You can open it anyway.</p>}
    </>
  );
}
