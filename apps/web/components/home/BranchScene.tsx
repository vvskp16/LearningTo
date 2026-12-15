"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiGarden } from "@/lib/api/types";
import { TreeSettings, type TreeStyle } from "./TreeSettings";
import { useCanopy } from "./useCanopy";
import { orbit } from "./canopy-model";
import { STAGE_LABEL } from "@/lib/plant/lifecycle";

/** The tree draws the "seed" stage as a bud, so its key and words say Planted. */
const plantedWords = (label: string) => label.replace(/^Seed\b/, "Planted");
import "./branch-scene.css";

const at = (x: number, y: number) => ({ left: (x - 295) / 6.9 + "%", top: (y - 65) / 5.56 + "%" });

export function BranchScene({
  garden,
  children,
  style,
  setStyle,
}: {
  style: TreeStyle;
  setStyle: (style: TreeStyle) => void;
  garden: ApiGarden;
  children: React.ReactNode;
}) {
  const [active, setActive] = useState(0);
  const [topic, setTopic] = useState<string>();

  const activate = useCallback((index: number, concept?: string) => {
    setActive(index);
    setTopic(concept);
  }, []);
  const { scene, rotate, branches } = useCanopy(garden, style, activate);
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
  const stage = concept?.status.stage;
  return (
    <>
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
            aria-label="Rotate skill tree with left and right arrow keys"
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
              className="orbit-control"
              style={at(dir < 0 ? 321 : 959, 415)}
              onClick={() => select(active + dir)}
              aria-label={dir < 0 ? "Previous branch" : "Next branch"}
            />
          ))}
          {branches.map((item, i) => (
            <button
              key={item.id}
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
            >
              {item.title}
              {i === active && (
                <small>{planted ? practiced + " of " + nodes.length + " practised" : "Not planted"}</small>
              )}
            </button>
          ))}
          {branches.flatMap((item, i) =>
            item.nodes.map((node) => (
              <button
                key={node.id}
                data-concept-id={node.id}
                data-stage={node.status.stage ?? "unplanted"}
                className={"growth-tip" + (i === active ? " focused-tip" : "")}
                aria-pressed={topic === node.id}
                aria-label={node.title + " · " + plantedWords(node.status.label)}
                title={node.title + " · " + plantedWords(node.status.label)}
                onClick={() => select(i, false, node.id)}
              >
                <span>{node.title}</span>
              </button>
            )),
          )}
          <button
            className="branch-caption"
            onClick={() => {
              select(0, true);
            }}
            aria-label="Reset branch view"
          >
            ⟳ &nbsp; {branch.title} &nbsp;·&nbsp; Reset view
          </button>
        </div>
      </div>
      <div className="th-sidebar">
        {children}
        <div className="th-panel branch-info" aria-live="polite">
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

          {concept ? (
            <>
              <p className="stage-line">
                {stage ? plantedWords(STAGE_LABEL[stage]) : "Not planted"} · {concept.status.earned}
              </p>
              <p>{concept.status.checkLine ?? concept.summary}</p>
            </>
          ) : (
            <>
              <p>
                {skill.title !== branch.title ? skill.title + " · " : ""}
                {branch.summary}
              </p>
              <p>
                {planted
                  ? "Select a growth marker to see how you earned it."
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
            {concept ? "View concept" : planted ? "Open skill" : "Explore skill"} →
          </a>
        </div>
      </div>
    </>
  );
}
