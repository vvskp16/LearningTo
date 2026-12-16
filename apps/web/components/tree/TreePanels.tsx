"use client";
/** The side of the skill tree: what is in the selected group, a leaf's detail, and recent skills. */
import Link from "next/link";
import type { ApiCatalogSkill, ApiConcept } from "@/lib/api/types";
import { countLine, countParts, KIND_LABEL, type SkillTree, type TreeNode } from "@/lib/tree/catalog";
import type { LeafStatus } from "@/lib/tree/leaf";
import { openedWhen, type RecentEntry } from "@/lib/tree/recent";
import { GROWTH_STAGES } from "@/lib/plant/lifecycle";
import { NOT_PLANTED, STAGE_PICTURE, stageName } from "@/lib/plant/stage-words";
import { btn } from "@/lib/ui";
import { BranchIcon, StageIcon } from "./StageGlyph";

/** The dark button the tree uses for a leaf's main action; saffron stays with "Start checks". */
export const strongBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-deck px-4 py-2.5 text-sm font-semibold text-on-deck hover:bg-deck-2 disabled:cursor-not-allowed disabled:opacity-45";
const lightBtn = btn.secondary + " min-h-11 text-sm";

/** Rows for a group's children: groups with counts, leaves with their stage. */
export function NodeRows({
  tree,
  node,
  leaves,
  selectedId,
  onSelect,
}: {
  tree: SkillTree;
  node: TreeNode;
  leaves: Map<string, LeafStatus>;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="divide-y divide-rule/70">
      {node.childIds.map((id) => {
        const child = tree.nodes.get(id)!;
        const leaf = child.conceptId ? leaves.get(child.conceptId) : undefined;
        return (
          <li key={id}>
            <button
              type="button"
              className="tree-row"
              aria-current={id === selectedId ? "true" : undefined}
              onClick={() => onSelect(id)}
            >
              {child.kind === "skill" ? (
                <span className="tree-row-icon"><StageIcon stage={leaf?.stage ?? null} health={leaf?.health ?? null} size={20} /></span>
              ) : (
                <span className="tree-row-icon text-grow"><BranchIcon size={15} /></span>
              )}
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-[15px] font-semibold leading-snug">{child.title}</span>
                <span className={`block text-[13px] leading-snug ${leaf?.due ? "font-medium text-help" : "text-ink-3"}`}>
                  {child.kind === "skill" ? leaf?.label : countLine(tree, id)}
                </span>
              </span>
              <span aria-hidden="true" className="text-ink-3">›</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function GroupPanel({
  tree,
  node,
  leaves,
  selectedId,
  skill,
  busy,
  onSelect,
  onPlant,
  headingRef,
}: {
  tree: SkillTree;
  node: TreeNode;
  leaves: Map<string, LeafStatus>;
  selectedId: string;
  /** The catalog skill, for a subarea. */
  skill: ApiCatalogSkill | null;
  busy: boolean;
  onSelect: (id: string) => void;
  onPlant: (skillId: string) => void;
  headingRef: React.Ref<HTMLHeadingElement>;
}) {
  const parent = node.parentId ? tree.nodes.get(node.parentId)! : null;
  const root = node.kind === "root";
  return (
    <section aria-labelledby="tree-panel-h" className="tree-card p-4">
      {parent && (
        <button type="button" className="tree-back" onClick={() => onSelect(parent.id)}>
          <span aria-hidden="true">←</span> {parent.title}
        </button>
      )}
      {!root && <p className="mt-2 text-[13px] font-medium text-ink-3">{KIND_LABEL[node.kind]}</p>}
      <h2 id="tree-panel-h" ref={headingRef} tabIndex={-1} className="font-display text-xl font-bold leading-tight outline-none">
        {root ? "Browse areas" : node.title}
      </h2>
      {root ? (
        <p className="mt-1 text-sm text-ink-2">{[countParts(tree, node.id)[0], countParts(tree, node.id).at(-1)].join(" and ")}</p>
      ) : (
        node.summary && <p className="mt-1 text-sm text-ink-2">{node.summary}</p>
      )}
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="What is inside">
        {countParts(tree, node.id).slice(root ? 1 : 0).map((p) => (
          <li key={p} className="tree-count">{p}</li>
        ))}
      </ul>

      {skill && <SkillAction skill={skill} busy={busy} onPlant={onPlant} />}

      <div className="mt-3 border-t border-rule/70">
        <NodeRows tree={tree} node={node} leaves={leaves} selectedId={selectedId} onSelect={onSelect} />
      </div>
    </section>
  );
}

/** Plant a skill that isn't started yet, or open the bed of one that is. Shared by the side panel and the List view. */
export function SkillAction({ skill, busy, onPlant }: { skill: ApiCatalogSkill; busy: boolean; onPlant: (skillId: string) => void }) {
  if (skill.planted) {
    return (
      <Link href={`/skills/${skill.id}`} className={btn.quiet + " mt-3 min-h-11 px-0 text-sm"}>
        Open in skill bed <span aria-hidden="true">→</span>
      </Link>
    );
  }
  return (
    <div className="mt-3 rounded-lg bg-sunk p-3">
      <p className="text-sm text-ink-2">
        Not started. Planting adds {skill.concepts === 1 ? "its one concept as a seed" : `its ${skill.concepts} concepts as seeds`}.
      </p>
      <button type="button" className={strongBtn + " mt-2"} disabled={busy} onClick={() => onPlant(skill.id)}>
        {busy ? "Planting…" : `Plant ${skill.title}`} <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

export function LeafDetail({
  tree,
  node,
  leaf,
  concept,
  skill,
  busy,
  onSelect,
  onClose,
  onPlant,
  onOpenAction,
  headingRef,
}: {
  tree: SkillTree;
  node: TreeNode;
  leaf: LeafStatus;
  concept: ApiConcept | undefined;
  skill: ApiCatalogSkill;
  busy: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
  onPlant: (skillId: string) => void;
  onOpenAction: () => void;
  headingRef: React.Ref<HTMLHeadingElement>;
}) {
  const parent = tree.nodes.get(node.parentId!)!;
  const m = concept?.memory;
  const checkLater = concept && m && !concept.due && concept.can_check;
  return (
    <section aria-labelledby="tree-leaf-h" className="tree-card tree-leaf-detail p-4">
      <div className="flex items-start justify-between gap-2">
        <button type="button" className="tree-back" onClick={() => onSelect(parent.id)}>
          <span aria-hidden="true">←</span> {parent.title}
        </button>
        <button type="button" aria-label="Close details" className="grid size-9 place-items-center rounded-md border border-rule text-ink-2 hover:bg-sunk" onClick={onClose}>
          ×
        </button>
      </div>
      <p className="mt-1 text-[13px] font-medium text-ink-3">{parent.title} · Concept</p>
      <h2 id="tree-leaf-h" ref={headingRef} tabIndex={-1} className="font-display text-xl font-bold leading-tight outline-none">{node.title}</h2>
      <p className="mt-1 text-sm text-ink-2">{node.summary}</p>

      <div className={`mt-3 flex items-center gap-3 rounded-lg p-3 ${leaf.stage ? "bg-[var(--tree-stage-bg)]" : "bg-sunk"}`}>
        <StageIcon stage={leaf.stage} health={leaf.health} size={34} />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{leaf.stage ? stageName(leaf.stage) : NOT_PLANTED}</p>
          <p className="text-[13px] text-ink-2">{leaf.earned}</p>
        </div>
      </div>
      {leaf.state && (
        <ol className="mt-2 grid grid-cols-7 gap-1" aria-label={`Growth stage ${leaf.state.stageIndex + 1} of 7`}>
          {GROWTH_STAGES.map((g, i) => (
            <li key={g} title={STAGE_PICTURE[g]} className={`h-1.5 rounded-full ${i <= leaf.state!.stageIndex ? "bg-grow" : "bg-rule"}`} />
          ))}
        </ol>
      )}

      {leaf.checkLine && (
        <p className={`mt-3 flex items-center gap-1.5 text-sm ${leaf.due ? "font-semibold text-help" : "text-ink-2"}`}>
          <svg viewBox="0 0 20 20" width={15} height={15} aria-hidden="true">
            <circle cx={10} cy={10} r={7.5} stroke="currentColor" strokeWidth={1.8} fill="none" />
            <path d="M10 6 V10 L13 12" stroke="currentColor" strokeWidth={1.8} fill="none" strokeLinecap="round" />
          </svg>
          {leaf.checkLine}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {!concept ? (
          <button type="button" className={strongBtn} disabled={busy} onClick={() => onPlant(skill.id)}>
            {busy ? "Planting…" : `Plant ${skill.title}`} <span aria-hidden="true">→</span>
          </button>
        ) : concept.due ? (
          <>
            <Link href={`/check?concept=${concept.id}`} className={strongBtn} onClick={onOpenAction}>Take the check</Link>
            <Link href={`/practice/${concept.id}`} className={lightBtn} onClick={onOpenAction}>Practise</Link>
          </>
        ) : (
          <>
            <Link href={`/practice/${concept.id}`} className={strongBtn} onClick={onOpenAction}>{m ? "Practise" : "Start practice"}</Link>
            {checkLater && (
              <Link href={`/check?concept=${concept.id}`} className={lightBtn} onClick={onOpenAction}>Check early</Link>
            )}
          </>
        )}
      </div>
      {!concept && <p className="mt-2 text-[13px] text-ink-3">Planting adds every concept in {skill.title} as a seed. Nothing is lost by waiting.</p>}
      {concept && (
        <Link href={`/skills/${skill.id}?c=${concept.id}`} className={btn.quiet + " mt-3 min-h-11 px-0 text-sm"}>
          Open in skill bed <span aria-hidden="true">→</span>
        </Link>
      )}
    </section>
  );
}

export function RecentPanel({
  tree,
  recent,
  leaves,
  now,
  onSelect,
}: {
  tree: SkillTree;
  recent: RecentEntry[];
  leaves: Map<string, LeafStatus>;
  now: number;
  onSelect: (id: string) => void;
}) {
  const rows = recent.map((r) => ({ r, id: tree.byConcept.get(r.conceptId) })).filter((x): x is { r: RecentEntry; id: string } => !!x.id);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="tree-recent-h" className="tree-card p-4">
      <h2 id="tree-recent-h" className="flex items-center justify-between font-display text-base font-bold">
        Recently opened
        <span className="tree-recent-key" aria-hidden="true" title="Ringed on the tree" />
      </h2>
      <ul className="mt-2 divide-y divide-rule/70">
        {rows.map(({ r, id }) => {
          const n = tree.nodes.get(id)!;
          const parent = tree.nodes.get(n.parentId!)!;
          const leaf = leaves.get(r.conceptId);
          return (
            <li key={id}>
              <button type="button" className="tree-row" onClick={() => onSelect(id)}>
                <span className="tree-row-icon"><StageIcon stage={leaf?.stage ?? null} health={leaf?.health ?? null} size={20} /></span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block text-sm font-semibold leading-snug">{n.title}</span>
                  <span className="block text-[13px] text-ink-3">{openedWhen(r.at, now)} · {parent.title}</span>
                </span>
                <span aria-hidden="true" className="text-ink-3">›</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
