"use client";
/**
 * The skill page's map section (design-system "Agreed product decisions", 2026-12-22):
 * - a progress gauge by default, following Honest health;
 * - "Compare maps" opens two small maps, the skill's and the learner's, that highlight only the gap;
 * - the skill's map is layered: 3 to 5 blocks, concepts on click, links between blocks always drawn;
 * - the learner builds their map by linking the skill map's own parts, then checks what matches. While they
 *   build, the skill's map is hidden so the answers are not on screen (Kit-Build hides the expert map too).
 * A tap on a concept picks it out: its links stay bold and are said in words under the map, so the picture
 * reads on a phone. A key under each map says what the lines and marks mean.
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
  type Arc,
  type Block,
  type MapLink,
  type Row,
} from "@/lib/map/model";
import { btn } from "@/lib/ui";

const BLOCK_H = 60;
const CONCEPT_H = 44;
const ARC_W = 84;

export function SkillMap({
  plot,
  learnerId,
  onPlot,
  onBuilding,
}: {
  plot: ApiPlot;
  learnerId: string | null;
  onPlot: (p: ApiPlot) => void;
  /** Building hides the answers: the page hides its own "Builds on" lines while this is true. */
  onBuilding?: (building: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [openBlocks, setOpenBlocks] = useState<Set<string>>(new Set());
  const [building, setBuildingState] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const list = useMemo(() => blocks(plot), [plot]);
  const mine: MapLink[] = plot.my_links ?? [];
  const { matched, wrong, missing } = compare(plot.edges, mine);
  const guided = showGuidance(plot.concepts, mine);
  const id = useId();
  const setBuilding = (b: string | null) => {
    setBuildingState(b);
    onBuilding?.(b !== null);
  };
  const toggle = (b: string) =>
    setOpenBlocks((s) => {
      const next = new Set(s);
      if (next.has(b)) next.delete(b);
      else next.add(b);
      return next;
    });
  const pick = (c: string) => setFocus((f) => (f === c ? null : c));

  return (
    <section aria-labelledby={`${id}-h`} className="card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={`${id}-h`} className="font-display text-lg font-bold">Your progress</h2>
        <button
          type="button"
          className={`${btn.secondary} min-h-11`}
          aria-expanded={open}
          aria-controls={`${id}-maps`}
          onClick={() => {
            setOpen((o) => !o);
            if (open) setBuilding(null);
          }}
        >
          {open ? "Hide the maps" : "Compare maps"}
        </button>
      </div>
      <Gauge concepts={plot.concepts} list={list} />
      <div id={`${id}-maps`} hidden={!open} className="mt-4">
        {open && (
          <>
            {guided && !building && (
              <p className="mb-3 text-sm text-ink-2">
                Open a block to see its concepts, and tap a concept to see its links. Your map marks what it doesn’t have yet.
              </p>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              {building ? (
                <p className="self-start rounded-lg bg-sunk p-3 text-sm text-ink-2">
                  The skill’s map is hidden while you build, so you can test yourself. It comes back when you close the builder.
                </p>
              ) : (
                <ArcMap
                  title="The skill’s map"
                  plot={plot}
                  list={list}
                  links={plot.edges}
                  openBlocks={openBlocks}
                  onToggle={toggle}
                  focus={focus}
                  onPick={pick}
                />
              )}
              <div className="min-w-0">
                <ArcMap
                  title="Your map"
                  plot={plot}
                  list={list}
                  links={matched}
                  wrong={wrong}
                  gap={building ? [] : missing}
                  openBlocks={openBlocks}
                  onToggle={toggle}
                  focus={focus}
                  onPick={pick}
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
  // The page title already says how many are growing, so the sentence adds what the checks say.
  const words =
    g.started === 0
      ? "Nothing started yet. Each segment below is one concept."
      : g.held === 0
        ? `No check has held yet on the ${g.started} you’ve started.`
        : `${g.held} of the ${g.started} you’ve started ${g.held === 1 ? "has" : "have"} held a check.`;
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

type Tone = "plain" | "gap" | "wrong";

/**
 * An arc diagram: rows of blocks (and opened concepts), with links as arcs on the right; each arrow points at
 * the concept that builds on another. In "Your map", `links` are the learner's links that match, `wrong` the
 * ones the skill's map doesn't have (solid amber) and `gap` the skill's links they haven't built (dashed
 * amber). Concepts not started are dashed too. Nothing else is highlighted.
 */
function ArcMap({
  title,
  plot,
  list,
  links,
  wrong,
  gap,
  openBlocks,
  onToggle,
  focus,
  onPick,
}: {
  title: string;
  plot: ApiPlot;
  list: Block[];
  links: MapLink[];
  wrong?: MapLink[];
  gap?: MapLink[];
  openBlocks: ReadonlySet<string>;
  onToggle: (blockId: string) => void;
  focus: string | null;
  onPick: (conceptId: string) => void;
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
  const layers: { tone: Tone; arcs: Arc[] }[] = [
    { tone: "gap", arcs: gap ? arcs(shown, gap, where) : [] },
    { tone: "plain", arcs: arcs(shown, links, where) },
    { tone: "wrong", arcs: wrong ? arcs(shown, wrong, where) : [] },
  ];
  const focusRow = focus ? shown.findIndex((r) => r.kind === "concept" && r.id === focus) : -1;
  const touches = (a: Arc) => focusRow < 0 || a.from === focusRow || a.to === focusRow;
  const titleOf = (cid: string) => byId.get(cid)?.title ?? cid;
  const notStarted = (cid: string) => mineMap && !byId.get(cid)?.memory;
  const missingIn = (b: Block) => (gap ?? []).filter((l) => b.concepts.includes(l.to)).length;
  const all = [...links, ...(wrong ?? [])];

  return (
    <figure aria-labelledby={`${id}-h`} className="self-start rounded-lg bg-sunk p-3">
      <figcaption id={`${id}-h`} className="mb-2 font-semibold">{title}</figcaption>
      <div className="relative" style={{ height }}>
        <ul className="absolute inset-y-0 left-0" style={{ right: ARC_W }}>
          {shown.map((r) => (
            <li key={`${r.kind}:${r.id}`} style={{ height: r.kind === "block" ? BLOCK_H : CONCEPT_H }} className="flex items-center">
              {r.kind === "block" ? (
                <BlockRow
                  row={r}
                  plot={plot}
                  mineMap={mineMap}
                  missing={missingIn(r.block)}
                  onToggle={onToggle}
                />
              ) : (
                <button
                  type="button"
                  aria-pressed={focus === r.id}
                  onClick={() => onPick(r.id)}
                  className={`ml-5 flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left text-sm ${
                    focus === r.id ? "ring-2 ring-ink" : ""
                  } ${notStarted(r.id) ? "border border-dashed border-attn bg-surface text-ink-2" : "bg-surface hover:bg-canvas"}`}
                >
                  {mineMap ? (
                    <StageIcon stage={byId.get(r.id)?.memory ? plantFor(byId.get(r.id)!, now).stage : null} health={null} size={22} />
                  ) : (
                    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-ink-3" />
                  )}
                  <span className="truncate">{titleOf(r.id)}</span>
                  {notStarted(r.id) && <span className="sr-only">, not started yet</span>}
                </button>
              )}
            </li>
          ))}
        </ul>
        <svg aria-hidden="true" className="absolute inset-y-0 right-0 overflow-visible" width={ARC_W} height={height}>
          <defs>
            {(["plain", "gap", "wrong"] as const).map((t) => (
              <marker key={t} id={`${id}-tip-${t}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L8,4 L0,8 z" fill={t === "plain" ? "var(--color-ink-2)" : "var(--color-attn)"} />
              </marker>
            ))}
          </defs>
          {layers.flatMap(({ tone, arcs: drawn }) =>
            drawn.map((a) => (
              <ArcPath
                key={`${tone}${a.from}-${a.to}`}
                y1={mid(a.from)}
                y2={mid(a.to)}
                count={a.links.length}
                tip={`${id}-tip-${tone}`}
                tone={tone}
                faded={!touches(a)}
              />
            )),
          )}
        </svg>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-ink-2">
        {focus
          ? focusWords(focus, all, gap ?? [], wrong ?? [], titleOf, mineMap)
          : shown.some((r) => r.kind === "concept")
            ? "Tap a concept to see its links."
            : mineMap
              ? null
              : "Open a block to see its concepts."}
      </p>
      <MapKey mineMap={mineMap} showWrong={(wrong ?? []).length > 0} />
      <LinkList links={links} wrong={wrong} gap={gap} titleOf={titleOf} where={where} />
    </figure>
  );
}

/** The picked concept's links in words: what it builds on, and what builds on it. */
function focusWords(
  focus: string,
  links: MapLink[],
  gap: MapLink[],
  wrong: MapLink[],
  titleOf: (id: string) => string,
  mineMap: boolean,
): string {
  const names = (ls: MapLink[], end: "from" | "to") => ls.map((l) => titleOf(l[end])).join(", ");
  const on = links.filter((l) => l.to === focus);
  const into = links.filter((l) => l.from === focus);
  const parts = [
    on.length ? `${titleOf(focus)} builds on ${names(on, "from")}.` : mineMap ? `You haven’t linked what ${titleOf(focus)} builds on.` : `${titleOf(focus)} is a starting point.`,
    into.length ? `${names(into, "to")} ${into.length === 1 ? "builds" : "build"} on it.` : "",
  ];
  const notYet = gap.filter((l) => l.to === focus || l.from === focus).length;
  const notInMap = wrong.filter((l) => l.to === focus || l.from === focus).length;
  if (mineMap && notInMap) parts.push(`${notInMap} of your links ${notInMap === 1 ? "isn’t" : "aren’t"} in the skill’s map.`);
  if (mineMap && notYet) parts.push(`${notYet} ${notYet === 1 ? "link" : "links"} still to build.`);
  return parts.filter(Boolean).join(" ");
}

function MapKey({ mineMap, showWrong }: { mineMap: boolean; showWrong: boolean }) {
  return (
    <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-3">
      <Line tone="plain">Arrow points to what builds on it</Line>
      {mineMap && <Line tone="gap">Not in your map yet</Line>}
      {mineMap && showWrong && <Line tone="wrong">Not in the skill’s map</Line>}
    </p>
  );
}

function Line({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg aria-hidden="true" width="22" height="8">
        <line x1="1" y1="4" x2="21" y2="4" stroke={tone === "plain" ? "var(--color-ink-2)" : "var(--color-attn)"} strokeWidth="2" strokeDasharray={tone === "gap" ? "4 3" : undefined} />
      </svg>
      {children}
    </span>
  );
}

function BlockRow({
  row,
  plot,
  mineMap,
  missing,
  onToggle,
}: {
  row: Extract<Row, { kind: "block" }>;
  plot: ApiPlot;
  mineMap: boolean;
  missing: number;
  onToggle: (blockId: string) => void;
}) {
  const started = row.block.concepts.filter((c) => plot.concepts.find((x) => x.id === c)?.memory).length;
  const total = row.block.concepts.length;
  const detail = mineMap
    ? `${started}/${total} started${missing ? `, ${missing} to link` : ""}`
    : `${total} concepts`;
  const gapHere = mineMap && (started < total || missing > 0);
  return (
    <button
      type="button"
      aria-expanded={row.open}
      onClick={() => onToggle(row.id)}
      className={`flex h-[3.25rem] min-w-0 flex-1 items-center gap-2 rounded-md border bg-surface px-2.5 text-left hover:bg-canvas ${
        gapHere && !row.open ? "border-dashed border-attn" : "border-rule-strong"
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

function ArcPath({ y1, y2, count, tip, tone, faded }: { y1: number; y2: number; count: number; tip: string; tone: Tone; faded: boolean }) {
  const bulge = Math.min(ARC_W - 18, 14 + Math.abs(y2 - y1) * 0.35);
  const labelY = Math.min(y1, y2) + Math.abs(y2 - y1) / 2;
  const colour = tone === "plain" ? "var(--color-ink-2)" : "var(--color-attn)";
  return (
    <g opacity={faded ? 0.18 : 1}>
      <path
        d={`M2,${y1} C${bulge},${y1} ${bulge},${y2} 2,${y2}`}
        fill="none"
        stroke={colour}
        strokeWidth={1.5 + Math.min(count - 1, 3) * 0.75}
        strokeDasharray={tone === "gap" ? "4 3" : undefined}
        markerEnd={`url(#${tip})`}
      />
      {count > 1 && (
        <text x={bulge * 0.75 + 5} y={labelY + 5} fontSize="13" fontWeight="600" fill={colour}>
          {count}
        </text>
      )}
    </g>
  );
}

/** The links in words, for screen readers and for anyone who would rather read than follow arcs. */
function LinkList({
  links,
  wrong,
  gap,
  titleOf,
  where,
}: {
  links: MapLink[];
  wrong?: MapLink[];
  gap?: MapLink[];
  titleOf: (id: string) => string;
  where: Map<string, string>;
}) {
  const say = (l: MapLink) => `${titleOf(l.to)} builds on ${titleOf(l.from)}${where.get(l.to) !== where.get(l.from) ? " (across blocks)" : ""}`;
  return (
    <div className="sr-only">
      {links.length === 0 ? <p>No links yet.</p> : <ul>{links.map((l) => <li key={linkKey(l)}>{say(l)}</li>)}</ul>}
      {wrong && wrong.length > 0 && (
        <>
          <p>Your links that the skill’s map doesn’t have:</p>
          <ul>{wrong.map((l) => <li key={linkKey(l)}>{say(l)}</li>)}</ul>
        </>
      )}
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
        <button type="button" className={`${btn.quiet} min-h-11`} onClick={onClose}>Close the builder</button>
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
