"use client";
/**
 * The skill page's map section (design-system "Agreed product decisions", 2026-12-22):
 * - a progress gauge by default, following Honest health;
 * - "Compare maps" opens two small maps, the skill's and the learner's, that highlight only the gap;
 * - the skill's map is layered: 3 to 5 blocks, concepts on click, links between blocks always drawn;
 * - the learner builds their map by linking the skill map's own parts, then checks what matches.
 * Guidance lines fade once the learner has grown or linked a few parts.
 */
import { useId, useMemo, useState } from "react";
import { StageIcon } from "@/components/tree/StageGlyph";
import { api } from "@/lib/api/client";
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept, ApiPlot } from "@/lib/api/types";
import {
  arcs,
  blockFeedback,
  blockOf,
  blocks,
  compare,
  gauge,
  kit,
  linkKey,
  rows,
  showGuidance,
  type Block,
  type MapLink,
  type Row,
} from "@/lib/map/model";
import { btn } from "@/lib/ui";

const BLOCK_H = 60;
const CONCEPT_H = 40;
const ARC_W = 84;

export function SkillMap({ plot, learnerId, onPlot }: { plot: ApiPlot; learnerId: string | null; onPlot: (p: ApiPlot) => void }) {
  const [open, setOpen] = useState(false);
  const [openBlocks, setOpenBlocks] = useState<Set<string>>(new Set());
  const [building, setBuilding] = useState<string | null>(null);
  const list = useMemo(() => blocks(plot), [plot]);
  const mine: MapLink[] = plot.my_links ?? [];
  const guided = showGuidance(plot.concepts, mine);
  const id = useId();
  const toggle = (b: string) =>
    setOpenBlocks((s) => {
      const next = new Set(s);
      if (next.has(b)) next.delete(b);
      else next.add(b);
      return next;
    });

  return (
    <section aria-labelledby={`${id}-h`} className="card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={`${id}-h`} className="font-display text-lg font-bold">Your progress</h2>
        <button
          type="button"
          className={`${btn.secondary} min-h-11`}
          aria-expanded={open}
          aria-controls={`${id}-maps`}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Hide the maps" : "Compare maps"}
        </button>
      </div>
      <Gauge concepts={plot.concepts} list={list} />
      <div id={`${id}-maps`} hidden={!open} className="mt-4">
        {open && (
          <>
            {guided && (
              <p className="mb-3 text-sm text-ink-2">
                Dashed marks what your map doesn’t have yet. Open a block to see its concepts.
              </p>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              <ArcMap
                title="The skill’s map"
                plot={plot}
                list={list}
                links={plot.edges}
                openBlocks={openBlocks}
                onToggle={toggle}
              />
              <div>
                <ArcMap
                  title="Your map"
                  plot={plot}
                  list={list}
                  links={mine}
                  gap={compare(plot.edges, mine).missing}
                  openBlocks={openBlocks}
                  onToggle={toggle}
                />
                {learnerId && !building && (
                  <div className="mt-3">
                    {guided && <p className="mb-2 text-sm text-ink-2">Link a block’s parts the way you think they connect, then check them.</p>}
                    <BlockPicker list={list} onPick={setBuilding} />
                  </div>
                )}
              </div>
            </div>
            {learnerId && building && (
              <Builder
                key={building}
                plot={plot}
                list={list}
                blockId={building}
                learnerId={learnerId}
                onPlot={onPlot}
                onClose={() => setBuilding(null)}
              />
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** One segment per concept, in block order: held a check, started, or not started. No percentages. */
function Gauge({ concepts, list }: { concepts: ApiConcept[]; list: Block[] }) {
  const g = gauge(concepts);
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const ordered = list.flatMap((b) => b.concepts.flatMap((id) => byId.get(id) ?? []));
  const words = `${g.started} of ${g.total} concepts started. ${
    g.held === 0 ? "No check has held yet." : `${g.held} ${g.held === 1 ? "has" : "have"} held a check.`
  }`;
  return (
    <div className="mt-3">
      <p className="text-ui text-ink-2">{words}</p>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {ordered.map((c) => {
          const held = (c.memory?.checks ?? 0) > 0;
          return (
            <span
              key={c.id}
              title={c.title}
              className={`h-2.5 min-w-0 flex-1 rounded-full ${
                held ? "bg-grow" : c.memory ? "bg-grow-bg ring-1 ring-grow ring-inset" : "bg-sunk ring-1 ring-rule ring-inset"
              }`}
            />
          );
        })}
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-3">
        <Key className="bg-grow">Held a check</Key>
        <Key className="bg-grow-bg ring-1 ring-grow ring-inset">Started</Key>
        <Key className="bg-sunk ring-1 ring-rule ring-inset">Not started</Key>
      </p>
    </div>
  );
}

function Key({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={`inline-block h-2.5 w-5 rounded-full ${className}`} />
      {children}
    </span>
  );
}

/**
 * An arc diagram: rows of blocks (and opened concepts), with links as arcs on the right. In "Your map", `gap`
 * holds the skill's links missing from the learner's; those and concepts not started are the only dashed,
 * highlighted marks.
 */
function ArcMap({
  title,
  plot,
  list,
  links,
  gap,
  openBlocks,
  onToggle,
}: {
  title: string;
  plot: ApiPlot;
  list: Block[];
  links: MapLink[];
  gap?: MapLink[];
  openBlocks: ReadonlySet<string>;
  onToggle: (blockId: string) => void;
}) {
  const id = useId();
  const mineMap = gap !== undefined;
  const where = blockOf(list);
  const shown = rows(list, openBlocks);
  const byId = new Map(plot.concepts.map((c) => [c.id, c]));
  const now = Date.parse(plot.now);
  const tops: number[] = [];
  let y = 0;
  for (const r of shown) {
    tops.push(y);
    y += r.kind === "block" ? BLOCK_H : CONCEPT_H;
  }
  const height = y;
  const mid = (i: number) => tops[i] + (shown[i].kind === "block" ? BLOCK_H : CONCEPT_H) / 2;
  const drawn = arcs(shown, links, where);
  const ghost = gap ? arcs(shown, gap, where) : [];
  const titleOf = (cid: string) => byId.get(cid)?.title ?? cid;
  const notStarted = (cid: string) => mineMap && !byId.get(cid)?.memory;

  return (
    <figure aria-labelledby={`${id}-h`} className="self-start rounded-lg bg-sunk p-3">
      <figcaption id={`${id}-h`} className="mb-2 font-semibold">{title}</figcaption>
      <div className="relative" style={{ height }}>
        <ul className="absolute inset-y-0 left-0" style={{ right: ARC_W }}>
          {shown.map((r, i) => (
            <li key={`${r.kind}:${r.id}`} style={{ height: r.kind === "block" ? BLOCK_H : CONCEPT_H }} className="flex items-center">
              {r.kind === "block" ? (
                <BlockRow row={r} plot={plot} mineMap={mineMap} gapCount={mineMap ? blockGap(r.block, byId, gap ?? []) : 0} onToggle={onToggle} />
              ) : (
                <span
                  className={`ml-5 flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-sm ${
                    notStarted(r.id) ? "border border-dashed border-attn bg-surface text-ink-2" : "bg-surface"
                  }`}
                  data-row={i}
                >
                  {mineMap ? (
                    <StageIcon stage={byId.get(r.id)?.memory ? plantFor(byId.get(r.id)!, now).stage : null} health={null} size={20} />
                  ) : (
                    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-ink-3" />
                  )}
                  <span className="truncate">{titleOf(r.id)}</span>
                  {notStarted(r.id) && <span className="sr-only">, not started yet</span>}
                </span>
              )}
            </li>
          ))}
        </ul>
        <svg aria-hidden="true" className="absolute inset-y-0 right-0 overflow-visible" width={ARC_W} height={height}>
          <defs>
            <marker id={`${id}-tip`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L8,4 L0,8 z" fill="var(--color-ink-3)" />
            </marker>
            <marker id={`${id}-tip-gap`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L8,4 L0,8 z" fill="var(--color-attn)" />
            </marker>
          </defs>
          {ghost.map((a) => (
            <ArcPath key={`g${a.from}-${a.to}`} y1={mid(a.from)} y2={mid(a.to)} count={a.links.length} tip={`${id}-tip-gap`} gap />
          ))}
          {drawn.map((a) => (
            <ArcPath key={`a${a.from}-${a.to}`} y1={mid(a.from)} y2={mid(a.to)} count={a.links.length} tip={`${id}-tip`} />
          ))}
        </svg>
      </div>
      <LinkList links={links} gap={gap} titleOf={titleOf} where={where} />
    </figure>
  );
}

function blockGap(block: Block, byId: Map<string, ApiConcept>, gap: MapLink[]): number {
  const inside = new Set(block.concepts);
  return block.concepts.filter((c) => !byId.get(c)?.memory).length + gap.filter((l) => inside.has(l.to)).length;
}

function BlockRow({
  row,
  plot,
  mineMap,
  gapCount,
  onToggle,
}: {
  row: Extract<Row, { kind: "block" }>;
  plot: ApiPlot;
  mineMap: boolean;
  gapCount: number;
  onToggle: (blockId: string) => void;
}) {
  const started = row.block.concepts.filter((c) => plot.concepts.find((x) => x.id === c)?.memory).length;
  const detail = mineMap ? `${started} of ${row.block.concepts.length} started` : `${row.block.concepts.length} concepts`;
  return (
    <button
      type="button"
      aria-expanded={row.open}
      onClick={() => onToggle(row.id)}
      className={`flex h-[3.25rem] min-w-0 flex-1 items-center gap-2 rounded-md border bg-surface px-2.5 text-left hover:bg-canvas ${
        mineMap && gapCount > 0 && !row.open ? "border-dashed border-attn" : "border-rule-strong"
      }`}
    >
      <span aria-hidden="true" className={`text-ink-3 transition-transform ${row.open ? "rotate-90" : ""}`}>›</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium leading-tight">{row.block.title}</span>
        <span className="block truncate text-caption text-ink-3">{detail}</span>
      </span>
    </button>
  );
}

function ArcPath({ y1, y2, count, tip, gap = false }: { y1: number; y2: number; count: number; tip: string; gap?: boolean }) {
  const bulge = Math.min(ARC_W - 14, 14 + Math.abs(y2 - y1) * 0.35);
  const top = Math.min(y1, y2);
  const labelY = top + Math.abs(y2 - y1) / 2;
  return (
    <g>
      <path
        d={`M2,${y1} C${bulge},${y1} ${bulge},${y2} 2,${y2}`}
        fill="none"
        stroke={gap ? "var(--color-attn)" : "var(--color-ink-3)"}
        strokeWidth={gap ? 1.5 : 1.5 + Math.min(count - 1, 3) * 0.75}
        strokeDasharray={gap ? "4 3" : undefined}
        markerEnd={`url(#${tip})`}
      />
      {count > 1 && (
        <text x={bulge * 0.75 + 4} y={labelY + 4} fontSize="12" fill={gap ? "var(--color-attn)" : "var(--color-ink-2)"}>
          {count}
        </text>
      )}
    </g>
  );
}

/** The links in words, for screen readers and for anyone who would rather read than follow arcs. */
function LinkList({ links, gap, titleOf, where }: { links: MapLink[]; gap?: MapLink[]; titleOf: (id: string) => string; where: Map<string, string> }) {
  const say = (l: MapLink) => `${titleOf(l.to)} builds on ${titleOf(l.from)}${where.get(l.to) !== where.get(l.from) ? " (across blocks)" : ""}`;
  return (
    <div className="sr-only">
      {links.length === 0 ? <p>No links yet.</p> : <ul>{links.map((l) => <li key={linkKey(l)}>{say(l)}</li>)}</ul>}
      {gap && gap.length > 0 && (
        <>
          <p>Not in your map yet:</p>
          <ul>{gap.map((l) => <li key={linkKey(l)}>{say(l)}</li>)}</ul>
        </>
      )}
    </div>
  );
}

function BlockPicker({ list, onPick }: { list: Block[]; onPick: (blockId: string) => void }) {
  return (
    <div role="group" aria-label="Build your links for a block" className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium">Build your links:</span>
      {list.map((b) => (
        <button key={b.id} type="button" className={`${btn.secondary} min-h-11 px-3 py-1.5 text-sm`} onClick={() => onPick(b.id)}>
          {b.title}
        </button>
      ))}
    </div>
  );
}

/**
 * Guided building for one block: each of its concepts gets "Builds on" toggles for the block's other parts and
 * the parts linked into it. Checking saves the links and marks each as matching, wrong or missing.
 */
function Builder({
  plot,
  list,
  blockId,
  learnerId,
  onPlot,
  onClose,
}: {
  plot: ApiPlot;
  list: Block[];
  blockId: string;
  learnerId: string;
  onPlot: (p: ApiPlot) => void;
  onClose: () => void;
}) {
  const block = list.find((b) => b.id === blockId)!;
  const { inside, outside } = kit(list, plot.edges, blockId);
  const scope = new Set(inside);
  const [chosen, setChosen] = useState<Set<string>>(
    () => new Set((plot.my_links ?? []).filter((l) => scope.has(l.to)).map(linkKey)),
  );
  const [checked, setChecked] = useState<ReturnType<typeof blockFeedback> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleOf = (cid: string) => plot.concepts.find((c) => c.id === cid)?.title ?? cid;
  const id = useId();
  const verdict = (l: MapLink) => {
    if (!checked) return null;
    const k = linkKey(l);
    if (checked.matched.some((m) => linkKey(m) === k)) return "matched";
    if (checked.wrong.some((m) => linkKey(m) === k)) return "wrong";
    if (checked.missing.some((m) => linkKey(m) === k)) return "missing";
    return null;
  };

  async function check() {
    setBusy(true);
    setError(null);
    const links = [...chosen].map((k) => {
      const [from, to] = k.split(">");
      return { concept: to, builds_on: from };
    });
    try {
      const p = await api.saveMap(learnerId, plot.skill.id, blockId, links);
      onPlot(p);
      setChecked(blockFeedback(p.edges, p.my_links ?? [], inside));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your links. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={`${id}-h`} className="mt-4 rounded-lg bg-sunk p-3 sm:p-4">
      <h3 id={`${id}-h`} className="font-display text-lg font-bold">Build your links: {block.title}</h3>
      <p className="mt-1 text-sm text-ink-2">For each concept, pick what it builds on. Then check your links against the skill’s map.</p>
      <ul className="mt-3 space-y-3">
        {inside.map((cid) => {
          const parts = [...inside, ...outside].filter((p) => p !== cid);
          return (
            <li key={cid}>
              <p className="text-sm font-semibold">{titleOf(cid)} builds on</p>
              <div role="group" aria-label={`${titleOf(cid)} builds on`} className="mt-1.5 flex flex-wrap gap-2">
                {parts.map((p) => {
                  const l = { from: p, to: cid };
                  const on = chosen.has(linkKey(l));
                  const v = verdict(l);
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setChecked(null);
                        setChosen((s) => {
                          const next = new Set(s);
                          if (next.has(linkKey(l))) next.delete(linkKey(l));
                          else next.add(linkKey(l));
                          return next;
                        });
                      }}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm ${
                        v === "matched"
                          ? "border-grow bg-grow-bg text-ink"
                          : v === "wrong"
                            ? "border-attn bg-surface text-ink"
                            : v === "missing"
                              ? "border-dashed border-attn bg-surface text-ink-2"
                              : on
                                ? "border-ink bg-surface font-medium text-ink"
                                : "border-rule-strong bg-surface text-ink-2"
                      }`}
                    >
                      <span aria-hidden="true">{on ? "✓" : "+"}</span>
                      <span>
                        {titleOf(p)}
                        {!scope.has(p) && <span className="text-caption text-ink-3"> (other block)</span>}
                      </span>
                      {v && (
                        <span className={`border-l pl-1.5 text-caption font-medium ${v === "matched" ? "border-grow text-grow" : "border-attn text-attn"}`}>
                          {v === "matched" ? "Matches" : v === "wrong" ? "Not in the map" : "Missing"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className={`${btn.secondary} min-h-11`} disabled={busy} onClick={() => void check()}>
          Check my links
        </button>
        <button type="button" className={`${btn.quiet} min-h-11`} onClick={onClose}>Done</button>
      </div>
      <p role="status" className="mt-2 text-sm text-ink-2 empty:hidden">
        {checked
          ? `${checked.matched.length} ${checked.matched.length === 1 ? "link matches" : "links match"}, ${checked.wrong.length} not in the skill’s map, ${checked.missing.length} missing. Your links are saved.`
          : ""}
      </p>
      {error && <p role="alert" className="mt-1 text-sm text-attn">{error}</p>}
    </section>
  );
}
