"use client";
/** The side of the skill tree: what is in the selected group, a leaf's detail, and recent skills. */
import Link from "next/link";
import type { ApiCatalogSkill, ApiConcept } from "@/lib/api/types";
import { countLine, countParts, KIND_LABEL, type SkillTree, type TreeNode } from "@/lib/tree/catalog";
import type { LeafStatus } from "@/lib/tree/leaf";
import { nextStep, softNeedsLine, type Relations } from "@/lib/tree/relations";
import { openedWhen, type RecentEntry } from "@/lib/tree/recent";
import { GROWTH_STAGES } from "@/lib/plant/lifecycle";
import { NOT_PLANTED, STAGE_PICTURE, stageName, stageWord } from "@/lib/plant/stage-words";
import { btn } from "@/lib/ui";
import { BranchIcon, StageIcon } from "./StageGlyph";

/** The dark button the tree uses for a leaf's main action; saffron stays with "Start checks". */
export const strongBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-deck px-4 py-2.5 text-sm font-semibold text-on-deck hover:bg-deck-2 disabled:cursor-not-allowed disabled:opacity-45";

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
  relations,
  busy,
  onSelect,
  onClose,
  onPlant,
  onOpenAction,
  headingRef,
  glass = false,
  peek = false,
  onToggleSheet,
}: {
  tree: SkillTree;
  node: TreeNode;
  leaf: LeafStatus;
  concept: ApiConcept | undefined;
  skill: ApiCatalogSkill;
  relations: Relations;
  busy: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
  onPlant: (skillId: string) => void;
  onOpenAction: () => void;
  headingRef: React.Ref<HTMLHeadingElement>;
  /** The dark glass card over the tree scene: the stage leads, with its progress bar and related concepts as chips. */
  glass?: boolean;
  /** Phone: the sheet shows only its first lines over the tree, and expands from its handle. */
  peek?: boolean;
  onToggleSheet?: () => void;
}) {
  const parent = tree.nodes.get(node.parentId!)!;
  const m = concept?.memory;
  const needs = softNeedsLine(leaf, relations.unpractised);
  const unpractisedIds = new Set(relations.unpractised.map((c) => c.id));
  const conceptLinks = (list: ApiConcept[], mark: boolean) => (
    <ul className="mt-1 space-y-0.5">
      {list.map((c) => {
        const id = tree.byConcept.get(c.id);
        if (!id) return null;
        return (
          <li key={c.id}>
            <button type="button" className="inline-flex min-h-6 items-center text-left text-sm font-medium text-link underline underline-offset-4 hover:text-on-deck" onClick={() => onSelect(id)}>
              {c.title}
            </button>
            {mark && unpractisedIds.has(c.id) && <span className="text-[13px] text-ink-3"> · not practised yet</span>}
          </li>
        );
      })}
    </ul>
  );
  if (glass) {
    const chips = (list: ApiConcept[], arrow: boolean) =>
      list.map((c) => {
        const id = tree.byConcept.get(c.id);
        if (!id) return null;
        return (
          <button key={c.id} type="button" className="tree-chip" onClick={() => onSelect(id)}>
            {arrow && <span aria-hidden="true">→</span>}
            {c.title}
            {!arrow && unpractisedIds.has(c.id) && <span className="text-[13px] opacity-80"> · not practised yet</span>}
          </button>
        );
      });
    return (
      <section aria-labelledby="tree-leaf-h" className="tree-card tree-leaf-detail tree-glass-card" data-peek={peek ? "true" : undefined}>
        {onToggleSheet && (
          <button type="button" className="tree-grab" aria-expanded={!peek} aria-label={peek ? "Show more details" : "Show fewer details"} onClick={onToggleSheet}>
            <span aria-hidden="true" className="tree-grab-bar" />
            <span className="tree-grab-text">{peek ? "More" : "Less"}</span>
          </button>
        )}
        <div className="flex items-center justify-between gap-2">
          <button type="button" className="tree-back tree-detail-more" onClick={() => onSelect(parent.id)}>
            <span aria-hidden="true">←</span> {parent.title}
          </button>
          <button type="button" aria-label="Close details" className="tree-close" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <header className="mt-2 flex items-center gap-3">
          <span className="tree-glass-icon"><StageIcon stage={leaf.stage} health={leaf.health} size={56} /></span>
          <div className="min-w-0">
            <h2 id="tree-leaf-h" ref={headingRef} tabIndex={-1} className="font-display text-[22px] font-bold leading-tight outline-none">{node.title}</h2>
            <p className="tree-glass-stage">{leaf.stage ? `${STAGE_PICTURE[leaf.stage]} · ${stageWord(leaf.stage)}` : NOT_PLANTED}</p>
          </div>
        </header>
        {leaf.state && (
          <>
            <ol className="mt-4 grid grid-cols-7 gap-1" aria-label={`Growth stage ${leaf.state.stageIndex + 1} of 7`}>
              {GROWTH_STAGES.map((g, i) => (
                <li key={g} title={STAGE_PICTURE[g]} className={`tree-seg ${i <= leaf.state!.stageIndex ? "on" : ""}`} />
              ))}
            </ol>
            <p className="mt-1.5 text-[13px] text-ink-2">Stages earned {leaf.state.stageIndex + 1} of 7</p>
          </>
        )}
        {!leaf.state && <p className="mt-3 text-[13px] text-ink-2">{leaf.earned}</p>}
        <dl className="tree-detail-more mt-3 space-y-2 text-sm">
          {relations.needsFirst.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <dt className="tree-rel-k">Needs first</dt>
              <dd className="contents">{chips(relations.needsFirst, false)}</dd>
            </div>
          )}
          {relations.opensNext.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <dt className="tree-rel-k">Opens next</dt>
              <dd className="contents">{chips(relations.opensNext, true)}</dd>
            </div>
          )}
        </dl>
        <p className="tree-detail-more mt-3 text-sm leading-snug text-ink-2">{node.summary}</p>
        {needs && <p className="tree-detail-more mt-2 text-sm text-ink-2">{needs}. You can still open it and start.</p>}
        <p className={`tree-detail-more mt-2 text-sm ${leaf.due ? "font-semibold text-help" : "text-ink-2"}`}><span className="font-semibold text-ink">Next step: </span>{nextStep(leaf, concept, skill.title)}</p>
        <div className="mt-4 grid gap-2">
          {!concept ? (
            <button type="button" className="tree-act tree-act-primary" disabled={busy} onClick={() => onPlant(skill.id)}>
              {busy ? "Planting…" : `Plant ${skill.title}`} <span aria-hidden="true">→</span>
            </button>
          ) : concept.due ? (
            <Link href={`/check?concept=${concept.id}`} className="tree-act tree-act-primary" onClick={onOpenAction}>Take the check</Link>
          ) : (
            <Link href={`/practice/${concept.id}`} className="tree-act tree-act-primary" onClick={onOpenAction}>{m ? "Practise" : "Start practice"}</Link>
          )}
          {concept && (
            <Link href={`/skills/${skill.id}?c=${concept.id}`} className="tree-act tree-act-secondary tree-detail-more">
              Open in skill bed <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
        {!concept && <p className="tree-detail-more mt-2 text-[13px] text-ink-3">Planting adds every concept in {skill.title} as a seed. Nothing is lost by waiting.</p>}
      </section>
    );
  }
  return (
    <section aria-labelledby="tree-leaf-h" className="tree-card tree-leaf-detail p-4">
      <div className="flex items-start justify-between gap-2">
        <button type="button" className="tree-back" onClick={() => onSelect(parent.id)}>
          <span aria-hidden="true">←</span> {parent.title}
        </button>
        <button type="button" aria-label="Close details" className="grid size-11 place-items-center rounded-md border border-rule text-ink-2 hover:bg-sunk lg:size-9" onClick={onClose}>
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

      {needs && <p className="mt-3 rounded-lg bg-sunk px-3 py-2 text-sm text-ink-2">{needs}. You can still open it and start.</p>}
      <dl className="mt-3 space-y-3 text-sm">
        {relations.needsFirst.length > 0 && (
          <div>
            <dt className="text-[13px] font-semibold text-ink-3">Needs first</dt>
            <dd>
              {relations.unpractised.length > 0 ? (
                conceptLinks(relations.unpractised, true)
              ) : (
                <p className="mt-1">Nothing left. {relations.needsFirst.map((c) => c.title).join(", ")} practised.</p>
              )}
            </dd>
          </div>
        )}
        {relations.opensNext.length > 0 && (
          <div>
            <dt className="text-[13px] font-semibold text-ink-3">Opens next</dt>
            <dd>{conceptLinks(relations.opensNext, false)}</dd>
          </div>
        )}
        <div>
          <dt className="text-[13px] font-semibold text-ink-3">Next step</dt>
          <dd className={leaf.due ? "font-semibold text-help" : "text-ink-2"}>{nextStep(leaf, concept, skill.title)}</dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap gap-2">
        {!concept ? (
          <button type="button" className={strongBtn} disabled={busy} onClick={() => onPlant(skill.id)}>
            {busy ? "Planting…" : `Plant ${skill.title}`} <span aria-hidden="true">→</span>
          </button>
        ) : concept.due ? (
          <Link href={`/check?concept=${concept.id}`} className={strongBtn} onClick={onOpenAction}>Take the check</Link>
        ) : (
          <Link href={`/practice/${concept.id}`} className={strongBtn} onClick={onOpenAction}>{m ? "Practise" : "Start practice"}</Link>
        )}
      </div>
      {!concept && <p className="mt-2 text-[13px] text-ink-3">Planting adds every concept in {skill.title} as a seed. Nothing is lost by waiting.</p>}
      {concept && (
        <Link href={`/skills/${skill.id}?c=${concept.id}`} className={btn.quiet + " mt-2 min-h-11 px-0 text-sm"}>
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
