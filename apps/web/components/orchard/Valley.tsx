"use client";
/**
 * One planted skill as a farm valley in 3D. Each area is a field, each
 * concept a block of tree rows in it; fields higher up the valley build on
 * the ones below, with recommended routes shown by the paths.
 *
 * The whole valley shows on load. Tap a field's sign to fly to it, drag to
 * look around, scroll or pinch to come closer. The panel beside the stage
 * says the same things in words and is the way in for keyboards and screen
 * readers: the 3D scene itself is decoration.
 *
 * three.js loads only here, on demand. Without WebGL the flat estate map is
 * shown instead.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePlantLook, useReducedMotion } from "@/components/plant/look";
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept, ApiPlot } from "@/lib/api/types";
import { plantStatus, STATUS_CLASS } from "@/lib/orchard/status";
import { STAGE_LABEL, type PlantState } from "@/lib/plant/lifecycle";
import { btn } from "@/lib/ui";
import { blockLook, fieldClosed, layoutValley } from "@/lib/valley/layout";
import { clearGrowthStages, readGrowthStages } from "@/lib/valley/recent-growth";
import { Estate } from "./Estate";
import { HealthStrip } from "./HealthBar";
import type { ValleyHandle, ValleyModel } from "./valley/scene";

interface FieldInfo {
  id: string;
  title: string;
  summary: string;
  concepts: ApiConcept[];
  states: PlantState[];
  growing: number;
  due: number;
  closed: boolean;
  after: string[];
}

// Asked once per page load. The probe's own context is released at once: browsers cap live
// WebGL contexts (16 in Chrome, fewer on phones), and a leaked one per visit adds up.
let webglSupport: boolean | null = null;
function webglOk(): boolean {
  if (webglSupport !== null) return webglSupport;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    webglSupport = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

export function Valley({ learnerId, bed, now, target, first, children }: { learnerId: string; bed: ApiPlot; now: number; target: number; first: boolean; children?: ReactNode }) {
  const skillId = bed.skill.id;
  const look = usePlantLook();
  const reduced = useReducedMotion();

  // The layout depends only on which concepts sit where, so new progress never rebuilds the scene.
  const shape = bed.areas.map((a) => `${a.id}:${a.concepts.join(",")}`).join("|") + "#" + bed.concepts.map((c) => `${c.id}@${c.col}.${c.row}`).join(",");
  const shapeRef = useRef({ shape, areas: bed.areas, concepts: bed.concepts });
  if (shapeRef.current.shape !== shape) shapeRef.current = { shape, areas: bed.areas, concepts: bed.concepts };
  const layout = useMemo(() => layoutValley(shapeRef.current.areas, shapeRef.current.concepts), [shape]); // eslint-disable-line react-hooks/exhaustive-deps

  const byId = useMemo(() => new Map(bed.concepts.map((c) => [c.id, c])), [bed.concepts]);
  const states = useMemo(() => new Map(bed.concepts.map((c) => [c.id, plantFor(c, now, target)])), [bed.concepts, now, target]);
  const fields = useMemo<FieldInfo[]>(
    () =>
      layout.fields.map((f) => {
        const concepts = f.conceptIds.map((id) => byId.get(id)!);
        const area = bed.areas.find((a) => a.id === f.id);
        const after = new Set<string>();
        for (const c of concepts)
          for (const p of c.prerequisites) {
            const owner = bed.areas.find((a) => a.concepts.includes(p));
            if (owner && owner.id !== f.id) after.add(owner.title);
          }
        return {
          id: f.id,
          title: f.title,
          summary: area?.summary ?? f.summary,
          concepts,
          states: concepts.map((c) => states.get(c.id)!),
          growing: concepts.filter((c) => c.memory).length,
          due: concepts.filter((c) => c.due).length,
          closed: fieldClosed(concepts),
          after: [...after],
        };
      }),
    [layout, byId, states, bed.areas],
  );
  const model = useMemo<ValleyModel>(
    () => ({
      areas: Object.fromEntries(fields.map((f) => [f.id, { title: f.title, growing: f.growing, total: f.concepts.length, due: f.due, closed: f.closed, start: f.concepts.some((c) => c.suggested) }])),
      concepts: Object.fromEntries(
        bed.concepts.map((c) => {
          const s = states.get(c.id)!, st = plantStatus(c, s);
          return [c.id, { title: c.title, status: st.text, tone: st.tone, look: blockLook(c, s), needs: c.prerequisites }];
        }),
      ),
    }),
    [fields, bed.concepts, states],
  );

  // ---------------------------------------------------------------- what is open: a field (kept in the URL) and a concept
  const [focus, setFocus] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [exploring, setExploring] = useState(false);
  const [groundView, setGroundView] = useState(false);
  const [growth, setGrowth] = useState<string[]>([]);
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const handle = useRef<ValleyHandle | null>(null);
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const fieldButtons = useRef(new Map<string, HTMLButtonElement>());
  const conceptButtons = useRef(new Map<string, HTMLButtonElement>());
  const exploreButton = useRef<HTMLButtonElement>(null);
  const fieldTrigger = useRef<HTMLElement | null>(null);
  const conceptTrigger = useRef<string | null>(null);
  const nextFocus = useRef<"heading" | "field" | "concept" | null>(null);
  const panelId = first ? "orchard-fields" : `valley-panel-${skillId}`;

  const writeUrl = useCallback(
    (id: string | null, push: boolean) => {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set("area", `${skillId}:${id}`);
      else url.searchParams.delete("area");
      if (push) window.history.pushState({ lt: skillId }, "", url);
      else window.history.replaceState(window.history.state, "", url);
    },
    [skillId],
  );

  const open = useCallback(
    (id: string) => {
      if (!focusRef.current) {
        fieldTrigger.current = document.activeElement instanceof HTMLElement && document.activeElement.matches(":focus-visible")
          ? document.activeElement
          : null;
      }
      writeUrl(id, !focusRef.current && window.history.state?.lt !== skillId);
      nextFocus.current = "heading";
      setFocus(id);
      setSel(null);
      handle.current?.view(id, true);
    },
    [writeUrl, skillId],
  );
  const leave = useCallback(() => {
    nextFocus.current = "field";
    setSel(null);
    if (window.history.state?.lt === skillId) {
      window.history.back();
      return;
    }
    writeUrl(null, false);
    setFocus(null);
    handle.current?.view(null, true);
  }, [writeUrl, skillId]);

  const choose = useCallback((id: string | null) => {
    const fieldId = id ? layout.blocks[id]?.fieldId : null;
    if (fieldId && fieldId !== focusRef.current) {
      writeUrl(fieldId, !focusRef.current && window.history.state?.lt !== skillId);
      setFocus(fieldId);
      handle.current?.view(fieldId, true);
    }
    conceptTrigger.current = id;
    nextFocus.current = id ? "heading" : "concept";
    setSel(id);
  }, [layout, skillId, writeUrl]);

  const dismissConcept = useCallback(() => {
    nextFocus.current = "concept";
    setSel(null);
  }, []);

  const restoredField = useRef<string | null>(null);
  useEffect(() => {
    if (focus) restoredField.current = focus;
    if (!nextFocus.current || (nextFocus.current === "field" && focus)) return;
    const move = nextFocus.current;
    nextFocus.current = null;
    if (move === "field") {
      const button = restoredField.current ? fieldButtons.current.get(restoredField.current) : null;
      const origin = fieldTrigger.current;
      if (origin?.isConnected && origin.tabIndex >= 0) origin.focus();
      else (button ?? panelHeading.current)?.focus();
      return;
    }
    if (move === "concept" && conceptTrigger.current) {
      const button = conceptButtons.current.get(conceptTrigger.current);
      if (button) {
        button.focus();
        return;
      }
    }
    const heading = panelHeading.current;
    if (!heading) return;
    heading.focus({ preventScroll: true });
    const { top, bottom } = heading.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight - 48) {
      heading.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    }
  }, [focus, sel, reduced]);

  useEffect(() => {
    const read = () => {
      const v = new URLSearchParams(window.location.search).get("area");
      const [s, a] = v?.split(":") ?? [];
      const next = s === skillId && layout.fields.some((f) => f.id === a) ? a : null;
      if (!next && focusRef.current) nextFocus.current = "field";
      setFocus(next);
      setSel((c) => (c && next && layout.blocks[c]?.fieldId === next ? c : null));
      handle.current?.view(next, true);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [skillId, layout]);

  useEffect(() => {
    if (!focus && !sel && !exploring && !groundView) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      if (sel) dismissConcept();
      else if (exploring) {
        setExploring(false);
        exploreButton.current?.focus();
      }
      else if (focus) leave();
      else if (groundView) setGroundView(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, sel, exploring, groundView, dismissConcept, leave]);

  // ---------------------------------------------------------------- the scene
  const [mode, setMode] = useState<"loading" | "ready" | "flat">("loading");
  const hostRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef(model);
  modelRef.current = model;
  const lookRef = useRef(look);
  lookRef.current = look;
  const events = useRef({ open, choose, writeUrl });
  events.current = { open, choose, writeUrl };

  useEffect(() => {
    const previousStages = readGrowthStages(learnerId, skillId);
    if (previousStages.size) {
      setGrowth([...previousStages].filter(([id, stage]) => (modelRef.current.concepts[id]?.look.stage ?? 0) > stage).map(([id]) => id));
    }
    const ready = () => {
      if (previousStages.size) clearGrowthStages(learnerId, skillId, previousStages);
    };
    if (!webglOk()) {
      setMode("flat");
      ready();
      return;
    }
    let dead = false;
    let made: ValleyHandle | null = null;
    import("./valley/scene")
      .then(({ createValley }) => {
        if (dead || !hostRef.current) return;
        made = createValley(
          hostRef.current,
          layout,
          modelRef.current,
          { look: lookRef.current === "glasshouse" ? "evening" : "day", reduced, previousStages },
          {
            onOpenArea: (id) => events.current.open(id),
            onNear: (id) => {
              // The person wandered close to a field, or back out: follow without flying.
              events.current.writeUrl(id, false);
              setFocus(id);
              setSel((s) => (s && id && layout.blocks[s]?.fieldId === id ? s : null));
            },
            onSelect: (id) => events.current.choose(id),
            onReady: () => {
              if (dead) return;
              setMode("ready");
              ready();
            },
          },
        );
        if (!made) {
          setMode("flat");
          ready();
          return;
        }
        handle.current = made;
        made.view(focusRef.current, false);
      })
      .catch(() => {
        if (dead) return;
        setMode("flat");
        ready();
      });
    return () => {
      dead = true;
      made?.destroy();
      handle.current = null;
    };
  }, [layout, reduced, learnerId, skillId]);

  useEffect(() => handle.current?.update(model), [model]);
  useEffect(() => handle.current?.setLook(look === "glasshouse" ? "evening" : "day"), [look]);
  useEffect(() => handle.current?.select(sel), [sel]);
  useEffect(() => handle.current?.setInteractive(exploring), [exploring, mode]);
  useEffect(() => handle.current?.setGroundView(groundView), [groundView, mode]);

  const grownConcept = growth[0] ? byId.get(growth[0]) : undefined;
  const grownState = grownConcept ? states.get(grownConcept.id) : undefined;
  const growthMessage = grownConcept && grownState && (growth.length === 1
    ? `${grownConcept.title} reached the ${STAGE_LABEL[grownState.stage].toLowerCase()} stage`
    : `${growth.length} concepts reached a new growth stage`);

  if (mode === "flat") {
    return (
      <div id={panelId} className="space-y-4">
        {children}
        {growthMessage && <p role="status" className="font-medium text-grow">{growthMessage}</p>}
        <Estate bed={bed} now={now} target={target} />
      </div>
    );
  }

  const focused = fields.find((f) => f.id === focus) ?? null;
  const index = focused ? fields.indexOf(focused) : -1;
  const chosen = sel ? byId.get(sel) ?? null : null;
  const night = look === "glasshouse";
  const growing = fields.reduce((count, field) => count + field.growing, 0);

  return (
    <section aria-labelledby={`valley-${skillId}`}>
      <div className="orchard-map">
        {children && <div className="orchard-map-action">{children}</div>}
        <div className="orchard-map-body">
          <div
            className="orchard-map-canvas"
            style={night ? { background: "linear-gradient(#4a6aa0, #f4c28f)" } : { background: "linear-gradient(#5f97d6, #dde8ec 60%, #8eb257 60%)" }}
          >
            <div ref={hostRef} className="absolute inset-0 select-none" />
            {mode === "loading" && (
              <p className="absolute inset-x-0 bottom-5 text-center font-medium text-ink" role="status">
                Opening the valley…
              </p>
            )}
          </div>
          <div className="orchard-map-summary flex items-center justify-between gap-3">
            <div>
              <h2 id={`valley-${skillId}`} className="font-semibold leading-tight">{bed.skill.title}</h2>
              <p className="mt-0.5 text-sm text-ink-3">{growing} of {bed.concepts.length} concepts growing</p>
              {growthMessage && grownConcept && (
                <p role="status" className="mt-1 text-sm">
                  <button type="button" className={btn.quiet + " -ml-1"} onClick={() => choose(grownConcept.id)}>
                    {growthMessage} <span aria-hidden="true">→</span>
                  </button>
                </p>
              )}
            </div>
            {mode === "ready" && (
              <button type="button" aria-pressed={groundView} onClick={() => setGroundView(!groundView)}
                className="min-h-11 shrink-0 rounded-lg border border-rule px-2 text-sm font-medium text-link hover:bg-sunk aria-pressed:bg-sunk">
                Ground view
              </button>
            )}
          </div>
          <div className="orchard-map-tools">
            {focus ? (
              <button type="button" onClick={leave} className="min-h-11 rounded px-1.5 text-sm font-medium text-link hover:underline">
                <span aria-hidden="true">← </span>Whole valley
              </button>
            ) : (
              <p className="px-1.5 text-sm text-ink-3">{exploring ? "Drag to explore" : "Select a field"}</p>
            )}
            {mode === "ready" && (
              <div className="ml-auto flex items-center gap-1">
                <button type="button" ref={exploreButton} aria-pressed={exploring} onClick={() => setExploring(!exploring)}
                  className="min-h-11 rounded-lg px-2 text-sm font-medium text-link hover:bg-sunk aria-pressed:bg-sunk sm:px-3">
                  {exploring ? "Done exploring" : "Explore map"}
                </button>
                <button type="button" aria-label="Zoom out" onClick={() => handle.current?.zoom(1.43)} className="size-11 rounded-lg text-xl leading-none text-ink hover:bg-sunk">−</button>
                <button type="button" aria-label="Zoom in" onClick={() => handle.current?.zoom(0.7)} className="size-11 rounded-lg text-xl leading-none text-ink hover:bg-sunk">+</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <aside id={panelId} tabIndex={-1} className="orchard-fields scroll-mt-4 rounded-sm">
        {chosen ? (
          <ConceptPanel
            c={chosen}
            s={states.get(chosen.id)!}
            byId={byId}
            states={states}
            skillId={skillId}
            onPick={choose}
            onBack={dismissConcept}
            headingRef={panelHeading}
            fieldTitle={focused?.title ?? ""}
          />
        ) : focused ? (
          <div>
            <button type="button" onClick={leave} className={btn.quiet + " -ml-1 mb-2 min-h-8 text-sm"}>
              <span aria-hidden="true">←</span> All fields
            </button>
            <h3 ref={panelHeading} tabIndex={-1} className="scroll-mt-4 rounded font-display text-xl font-bold">
              {focused.title}
            </h3>
            <p className="mt-1 text-sm text-ink-2">{focused.summary}</p>
            <FieldCounts f={focused} className="mt-3" />
            <ul className="mt-3 divide-y divide-rule border-y border-rule">
              {focused.concepts.map((c, i) => {
                const st = plantStatus(c, focused.states[i]);
                return (
                  <li key={c.id}>
                    <button type="button" ref={(el) => { if (el) conceptButtons.current.set(c.id, el); else conceptButtons.current.delete(c.id); }}
                      onClick={() => choose(c.id)} className="flex min-h-11 w-full items-center gap-2 rounded py-2 text-left hover:bg-sunk">
                      <span className="min-w-0 flex-1 text-[15px]">{c.title}</span>
                      <span className={`shrink-0 rounded-full px-2 text-xs leading-5 ${STATUS_CLASS[st.tone]}`}>{st.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-2 text-sm">
              {index > 0 ? (
                <button type="button" className={btn.quiet} onClick={() => open(fields[index - 1].id)}>
                  ← {fields[index - 1].title}
                </button>
              ) : (
                <span />
              )}
              {index < fields.length - 1 && (
                <button type="button" className={btn.quiet} onClick={() => open(fields[index + 1].id)}>
                  {fields[index + 1].title} →
                </button>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 ref={panelHeading} tabIndex={-1} className="orchard-route-title">Through the valley</h3>
              <Link className={btn.quiet + " text-sm"} href={`/skills/${skillId}`}>
                View skill map <span aria-hidden="true">→</span>
              </Link>
            </div>
            <ol className="orchard-route">
              {fields.map((f) => (
                <li key={f.id}>
                  <button type="button" ref={(el) => { if (el) fieldButtons.current.set(f.id, el); else fieldButtons.current.delete(f.id); }}
                    onClick={() => open(f.id)} className="orchard-field-stop" data-next={model.areas[f.id].start}>
                    <span className="orchard-stop-marker" aria-hidden="true" />
                    <span className="block font-semibold">{f.title} <span aria-hidden="true" className="text-link">→</span></span>
                    {model.areas[f.id].start && <span className="text-xs font-semibold text-grow">Start here</span>}
                    <FieldCounts f={f} className="mt-1.5" />
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
        {focused && !chosen && (
          <Link className={`${btn.quiet} mt-3 text-sm`} href={`/skills/${skillId}`}>
            View skill map <span aria-hidden="true">→</span>
          </Link>
        )}
      </aside>
    </section>
  );
}

function FieldCounts({ f, className = "" }: { f: FieldInfo; className?: string }) {
  return (
    <div className={className}>
      <HealthStrip states={f.states} />
      <p className="mt-1.5 flex flex-wrap gap-x-3 text-[13px] text-ink-3">
        <span>
          <span className="font-mono text-ink-2">{f.growing}</span> of <span className="font-mono text-ink-2">{f.concepts.length}</span> growing
        </span>
        {f.due > 0 && (
          <span className="font-medium text-help">
            <span className="font-mono">{f.due}</span> {f.due === 1 ? "needs" : "need"} a check
          </span>
        )}
        {f.closed && f.after.length > 0 && <span className="basis-full">Recommended after {f.after.join(" and ")}</span>}
      </p>
    </div>
  );
}

function ConceptPanel({
  c,
  s,
  byId,
  states,
  skillId,
  onPick,
  onBack,
  headingRef,
  fieldTitle,
}: {
  c: ApiConcept;
  s: PlantState;
  byId: Map<string, ApiConcept>;
  states: Map<string, PlantState>;
  skillId: string;
  onPick: (id: string) => void;
  onBack: () => void;
  headingRef: React.Ref<HTMLHeadingElement>;
  fieldTitle: string;
}) {
  const st = plantStatus(c, s);
  return (
    <div>
      <button type="button" onClick={onBack} className={`${btn.quiet} -ml-1 min-h-8 text-sm`}>
        ← {fieldTitle || "Back"}
      </button>
      <h3 ref={headingRef} tabIndex={-1} className="mt-1 scroll-mt-4 rounded font-display text-xl font-bold">
        {c.title}
      </h3>
      <p className={`mt-1 inline-block rounded-full px-2 text-xs leading-5 ${STATUS_CLASS[st.tone]}`}>{STAGE_LABEL[s.stage]} · {st.text}</p>
      <p className="mt-2 text-sm text-ink-2">{c.summary}</p>

      {c.prerequisites.length > 0 && (
        <div className="mt-3">
          <p className="text-[13px] font-medium text-ink-3">Recommended first</p>
          <ul className="mt-1 space-y-1">
            {c.prerequisites.map((id) => {
              const p = byId.get(id);
              if (!p) return null;
              const pst = plantStatus(p, states.get(id)!);
              return (
                <li key={id}>
                  <button type="button" onClick={() => onPick(id)} className="flex min-h-11 w-full items-center gap-2 rounded-md px-1 py-1 text-left text-sm hover:bg-sunk">
                    <span className="min-w-0 flex-1 truncate">{p.title}</span>
                    <span className={`shrink-0 rounded-full px-2 text-xs leading-5 ${STATUS_CLASS[pst.tone]}`}>{pst.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {c.due ? (
          <>
            <Link href={`/check?concept=${c.id}`} className={btn.secondary}>
              Take the check
            </Link>
            <Link href={`/practice/${c.id}`} className={btn.secondary}>
              Practise
            </Link>
          </>
        ) : (
          <>
            <Link href={`/practice/${c.id}`} className={btn.secondary}>
              {c.memory ? "Practise" : "Start practice"}
            </Link>
            {c.can_check && (
              <Link href={`/check?concept=${c.id}`} className={btn.secondary}>
                Check early
              </Link>
            )}
          </>
        )}
      </div>
      <Link className={`${btn.quiet} mt-3 text-sm`} href={`/skills/${skillId}?c=${c.id}`}>
        Open in the skill bed
      </Link>
    </div>
  );
}
