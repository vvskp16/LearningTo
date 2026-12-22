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
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { StageIcon } from "@/components/tree/StageGlyph";
import { api } from "@/lib/api/client";
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept, ApiPlot } from "@/lib/api/types";
import {
  blockFeedback,
  blockOf,
  blocks,
  compare,
  drawnLinks,
  gauge,
  kit,
  linkKey,
  showGuidance,
  vine,
  type Block,
  type Box,
  type MapLink,
} from "@/lib/map/model";
import { btn } from "@/lib/ui";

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
                Open a bed to see its plants, and tap a plant to see its links. Your map marks what it doesn’t have yet.
              </p>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              {building ? (
                <p className="self-start rounded-lg bg-sunk p-3 text-sm text-ink-2">
                  The skill’s map is hidden while you build, so you can test yourself. It comes back when you close the builder.
                </p>
              ) : (
                <GardenMap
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
                <GardenMap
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
                    {guided && <p className="mb-2 text-sm text-ink-2">Link a bed’s plants the way you think they connect, then check them.</p>}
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
        ? `No check has held yet on the ${g.started} growing.`
        : `${g.held} of the ${g.started} growing ${g.held === 1 ? "has" : "have"} held a check.`;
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

/** Where the vines are drawn, from the plants' measured boxes. */
type Boxes = Map<string, Box>;

/**
 * A garden: each block is a bed of its concepts' own plants, and each "builds on" link is a vine from a plant
 * to the plant that builds on it, ending in a small tip. A closed bed shows its plants small, so the vines
 * between beds stay; a click opens the bed and its own vines. In the skill's map every plant is drawn in
 * flower, the garden the skill grows into; in "Your map" each plant is the learner's own, at its stage, and
 * a concept not started is bare soil. Only the gap is marked: bare soil and links not built yet are dashed
 * amber; a link of theirs the skill's map lacks is solid amber with a cross at its end.
 */
function GardenMap({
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
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const mineMap = gap !== undefined;
  const where = blockOf(list);
  const byId = new Map(plot.concepts.map((c) => [c.id, c]));
  const now = Date.parse(plot.now);
  const box = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<Boxes>(new Map());
  const titleOf = (cid: string) => byId.get(cid)?.title ?? cid;
  const all = [...links, ...(wrong ?? [])];
  const layers: { tone: Tone; links: MapLink[] }[] = [
    { tone: "gap", links: drawnLinks(gap ?? [], where, openBlocks) },
    { tone: "plain", links: drawnLinks(links, where, openBlocks) },
    { tone: "wrong", links: drawnLinks(wrong ?? [], where, openBlocks) },
  ];
  const touches = (l: MapLink) => !focus || l.from === focus || l.to === focus;
  const openKey = [...openBlocks].sort().join(",");

  // Measure each plant after layout, and again whenever the map's size changes.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const origin = el.getBoundingClientRect();
      const next: Boxes = new Map();
      el.querySelectorAll<HTMLElement>("[data-plant]").forEach((n) => {
        const r = n.getBoundingClientRect();
        next.set(n.dataset.plant!, { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height });
      });
      setBoxes(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [openKey, plot]);

  return (
    <figure aria-labelledby={`${id}-h`} className="min-w-0 self-start rounded-lg bg-sunk p-3">
      <figcaption id={`${id}-h`} className="mb-2 font-semibold">{title}</figcaption>
      <div ref={box} className="relative space-y-2.5">
        {list.map((b) => (
          <Bed
            key={b.id}
            block={b}
            open={openBlocks.has(b.id)}
            plot={plot}
            now={now}
            mineMap={mineMap}
            missing={(gap ?? []).filter((l) => b.concepts.includes(l.to)).length}
            focus={focus}
            onToggle={onToggle}
            onPick={onPick}
          />
        ))}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible">
          <defs>
            <marker id={`${id}-tip-plain`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,1 Q5,5 0,9 L10,5 z" fill="var(--stem)" />
            </marker>
            <marker id={`${id}-tip-gap`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M1,1 L9,5 L1,9" fill="none" stroke="var(--color-attn)" strokeWidth="1.6" />
            </marker>
            <marker id={`${id}-tip-wrong`} viewBox="0 0 12 12" refX="6" refY="6" markerWidth="9" markerHeight="9" orient="0">
              <circle cx="6" cy="6" r="5.2" fill="var(--color-surface)" stroke="var(--color-attn)" strokeWidth="1.4" />
              <path d="M3.8,3.8 L8.2,8.2 M8.2,3.8 L3.8,8.2" stroke="var(--color-attn)" strokeWidth="1.5" strokeLinecap="round" />
            </marker>
          </defs>
          {layers.flatMap(({ tone, links: drawn }) =>
            drawn.map((l) => {
              const a = boxes.get(l.from);
              const b = boxes.get(l.to);
              if (!a || !b) return null;
              return <VinePath key={`${tone}${linkKey(l)}`} d={vine(a, b)} tone={tone} tip={`${id}-tip-${tone}`} faded={!touches(l)} />;
            }),
          )}
        </svg>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-ink-2">
        {focus
          ? focusWords(focus, all, gap ?? [], wrong ?? [], titleOf, mineMap)
          : openBlocks.size > 0
            ? "Tap a plant to see its links."
            : mineMap
              ? null
              : "Open a bed to see its plants."}
      </p>
      <MapKey mineMap={mineMap} showWrong={(wrong ?? []).length > 0} />
      <LinkList links={links} wrong={wrong} gap={gap} titleOf={titleOf} where={where} />
    </figure>
  );
}

/** Concepts in the order they build: earlier columns of the skill's layout first. */
function inOrder(ids: string[], byId: Map<string, ApiConcept>) {
  return [...ids].sort((a, b) => {
    const x = byId.get(a);
    const y = byId.get(b);
    return (x?.col ?? 0) - (y?.col ?? 0) || (x?.row ?? 0) - (y?.row ?? 0);
  });
}

/** One plant's picture. The skill's map shows every concept in flower; "Your map" shows the learner's own. */
function PlantFace({ concept, now, mineMap, size }: { concept: ApiConcept | undefined; now: number; mineMap: boolean; size: number }) {
  if (!concept) return null;
  if (!mineMap) return <StageIcon stage="blossom" health={null} size={size} />;
  if (!concept.memory) return <StageIcon stage={null} health={null} size={size} />;
  const state = plantFor(concept, now);
  return <StageIcon stage={state.stage} health={state.health} size={size} />;
}

function Bed({
  block,
  open,
  plot,
  now,
  mineMap,
  missing,
  focus,
  onToggle,
  onPick,
}: {
  block: Block;
  open: boolean;
  plot: ApiPlot;
  now: number;
  mineMap: boolean;
  missing: number;
  focus: string | null;
  onToggle: (blockId: string) => void;
  onPick: (conceptId: string) => void;
}) {
  const byId = new Map(plot.concepts.map((c) => [c.id, c]));
  const ids = inOrder(block.concepts, byId);
  const started = ids.filter((c) => byId.get(c)?.memory).length;
  const total = ids.length;
  const detail = mineMap
    ? `${started} of ${total} growing${missing ? `, ${missing} ${missing === 1 ? "link" : "links"} to build` : ""}`
    : `${total} concepts`;
  const bare = (c: string) => mineMap && !byId.get(c)?.memory;
  return (
    <div className="map-bed relative rounded-xl">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onToggle(block.id)}
        className="relative z-20 flex min-h-11 w-full flex-wrap items-center gap-x-2 rounded-xl px-3 pt-2 text-left"
      >
        <span aria-hidden="true" className={`text-ink-3 transition-transform ${open ? "rotate-90" : ""}`}>›</span>
        <span className="min-w-40 flex-1">
          <span className="block font-medium leading-tight">{block.title}</span>
          <span className="block text-caption text-ink-3">{detail}</span>
        </span>
        {!open && (
          <span aria-hidden="true" className="ml-auto flex shrink-0 items-end gap-1 pb-1">
            {ids.map((c, i) => (
              <span key={c} data-plant={c} className={`map-sway relative inline-flex ${bare(c) ? "rounded-full outline-dashed outline-1 outline-attn" : ""}`} style={{ animationDelay: `${-i * 0.9}s` }}>
                <PlantFace concept={byId.get(c)} now={now} mineMap={mineMap} size={26} />
              </span>
            ))}
          </span>
        )}
      </button>
      {open && (
        <ul className="flex flex-wrap justify-around gap-x-1 gap-y-3 px-1 pb-2 pt-10">
          {ids.map((c, i) => (
            <li key={c} className="w-[4.25rem]">
              <button
                type="button"
                data-plant={c}
                aria-pressed={focus === c}
                onClick={() => onPick(c)}
                className={`relative z-20 flex w-full flex-col items-center gap-0.5 rounded-lg px-0.5 pb-1 pt-1 text-center text-caption leading-tight ${
                  focus === c ? "bg-surface ring-2 ring-ink" : "hover:bg-surface"
                } ${bare(c) ? "text-ink-2" : "text-ink"}`}
              >
                <span
                  className={`map-sway relative inline-flex ${bare(c) ? "rounded-full outline-dashed outline-2 outline-offset-1 outline-attn" : ""}`}
                  style={{ animationDelay: `${-i * 1.3}s` }}
                >
                  <PlantFace concept={byId.get(c)} now={now} mineMap={mineMap} size={44} />
                </span>
                <span>{byId.get(c)?.title ?? c}</span>
                {bare(c) && <span className="sr-only">, not started yet</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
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
      <Line tone="plain">A vine runs to what builds on it</Line>
      {mineMap && <Line tone="gap">Not in your map yet</Line>}
      {mineMap && showWrong && <Line tone="wrong">Not in the skill’s map</Line>}
    </p>
  );
}

function Line({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg aria-hidden="true" width="30" height="12">
        <line x1="1" y1="6" x2={tone === "wrong" ? 20 : 24} y2="6" stroke={tone === "plain" ? "var(--stem)" : "var(--color-attn)"} strokeWidth="2" strokeLinecap="round" strokeDasharray={tone === "gap" ? "4 3" : undefined} />
        {tone === "plain" && <path d="M22,2 Q25,6 22,10 L29,6 z" fill="var(--stem)" />}
        {tone === "gap" && <path d="M24,2.5 L28.5,6 L24,9.5" fill="none" stroke="var(--color-attn)" strokeWidth="1.6" />}
        {tone === "wrong" && (
          <g stroke="var(--color-attn)" strokeWidth="1.4" strokeLinecap="round">
            <circle cx="24.5" cy="6" r="4.6" fill="var(--color-surface)" />
            <path d="M22.6,4.1 L26.4,7.9 M26.4,4.1 L22.6,7.9" />
          </g>
        )}
      </svg>
      {children}
    </span>
  );
}

function VinePath({ d, tone, tip, faded }: { d: string; tone: Tone; tip: string; faded: boolean }) {
  return (
    <path
      d={d}
      className={tone === "plain" ? "map-vine" : undefined}
      pathLength={tone === "plain" ? 1 : undefined}
      fill="none"
      stroke={tone === "plain" ? "var(--stem)" : "var(--color-attn)"}
      strokeWidth={tone === "plain" ? 2.25 : 1.75}
      strokeLinecap="round"
      strokeDasharray={tone === "gap" ? "5 4" : undefined}
      markerEnd={`url(#${tip})`}
      opacity={faded ? 0.15 : tone === "plain" ? 0.85 : 1}
    />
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
    <div role="group" aria-label="Build your links for a bed" className="flex flex-wrap items-center gap-2">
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
                              ? "border-2 border-dashed border-attn bg-surface text-ink-2"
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
                          {v === "matched" ? "Matches" : v === "wrong" ? "✕ Not in the map" : "Missing"}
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
