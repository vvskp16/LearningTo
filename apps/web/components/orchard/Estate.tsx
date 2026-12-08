"use client";
/**
 * One planted skill as a small estate seen from above. Each area is a fenced
 * bed with its plants standing in rows, and paths join areas that build on
 * each other.
 *
 * Tap or click an area, pinch out over it, or ctrl-scroll over it to look
 * closer: the camera glides in, the plants get their names and the side panel
 * lists them. Esc, pinching in, the back button or "Whole orchard" steps out.
 *
 * Text never scales with the camera: signs and labels sit in a flat layer
 * placed in screen pixels, so they stay readable at every zoom.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { usePlantLook, useReducedMotion } from "@/components/plant/look";
import { Plant } from "@/components/plant/Plant";
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept, ApiPlot } from "@/lib/api/types";
import { areaView, CELL_W, layoutEstate, PLANT_W, type PlacedArea, type Rect } from "@/lib/orchard/layout";
import { plantStatus, STATUS_CLASS } from "@/lib/orchard/status";
import type { PlantState } from "@/lib/plant/lifecycle";
import { btn } from "@/lib/ui";
import { HealthStrip } from "./HealthBar";

const EASE = "cubic-bezier(0.32, 0.72, 0.16, 1)";
const DUR = 760;
/** Plant height inside its cell, from the plant's 136 x 178 frame. */
const PLANT_H = Math.round((PLANT_W * 178) / 136);

/** A rectangle in screen pixels inside the map. */
interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Camera {
  s: number;
  tx: number;
  ty: number;
  h: number;
}

interface AreaInfo {
  area: PlacedArea;
  concepts: ApiConcept[];
  states: PlantState[];
  growing: number;
  due: number;
  /** Nothing here can be started yet. */
  closed: boolean;
  /** Areas whose concepts this one builds on. */
  after: string[];
}

export function Estate({ bed, now, target }: { bed: ApiPlot; now: number; target: number }) {
  const skillId = bed.skill.id;
  const look = usePlantLook();
  const night = look === "glasshouse";
  const reduced = useReducedMotion();
  const estate = useMemo(() => layoutEstate(bed.areas, bed.concepts, bed.edges), [bed.areas, bed.concepts, bed.edges]);
  const byId = useMemo(() => new Map(bed.concepts.map((c) => [c.id, c])), [bed.concepts]);
  const states = useMemo(() => new Map(bed.concepts.map((c) => [c.id, plantFor(c, now, target)])), [bed.concepts, now, target]);

  const infos = useMemo<AreaInfo[]>(
    () =>
      estate.areas.map((area) => {
        const concepts = area.plants.map((p) => byId.get(p.conceptId)!);
        return {
          area,
          concepts,
          states: concepts.map((c) => states.get(c.id)!),
          growing: concepts.filter((c) => c.memory).length,
          due: concepts.filter((c) => c.due).length,
          closed: concepts.every((c) => !c.memory && !c.ready && !c.attempts.length),
          after: estate.paths.filter((p) => p.to === area.id).map((p) => estate.areas.find((a) => a.id === p.from)!.title),
        };
      }),
    [estate, byId, states],
  );

  // ---------------------------------------------------------------- focus, kept in the URL
  const [focus, setFocus] = useState<string | null>(null);
  const focusRef = useRef<string | null>(null);
  focusRef.current = focus;
  const panelHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const read = () => {
      const v = new URLSearchParams(window.location.search).get("area");
      const [s, a] = v?.split(":") ?? [];
      setFocus(s === skillId && estate.areas.some((x) => x.id === a) ? a : null);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [skillId, estate.areas]);

  const zoomTo = useCallback(
    (id: string) => {
      const url = new URL(window.location.href);
      url.searchParams.set("area", `${skillId}:${id}`);
      if (focusRef.current) window.history.replaceState({ lt: "area" }, "", url);
      else window.history.pushState({ lt: "area" }, "", url);
      setFocus(id);
      requestAnimationFrame(() => {
        panelHeading.current?.focus({ preventScroll: true });
        const top = boxRef.current?.getBoundingClientRect().top ?? 0;
        if (top < 0 || top > window.innerHeight * 0.5) boxRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      });
    },
    [skillId],
  );
  const zoomOut = useCallback(() => {
    if (window.history.state?.lt === "area") {
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("area");
    window.history.replaceState(null, "", url);
    setFocus(null);
  }, []);

  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") zoomOut();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, zoomOut]);

  // ---------------------------------------------------------------- camera
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, vh: 800 });
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, vh: window.innerHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const narrow = box.w > 0 && box.w < 640;
  const overview = useMemo<Camera>(() => {
    const s = box.w ? Math.min(box.w / estate.width, narrow ? 1 : 660 / estate.height, 1.1) : 0.6;
    return { s, tx: (box.w - estate.width * s) / 2, ty: 0, h: estate.height * s };
  }, [box.w, narrow, estate.width, estate.height]);

  const focused = infos.find((i) => i.area.id === focus) ?? null;
  const cam = useMemo<Camera>(() => {
    if (!focused || !box.w) return overview;
    const v = areaView(focused.area);
    const maxH = narrow ? Math.max(overview.h, Math.min(box.vh * 0.7, 640)) : overview.h;
    const s = Math.min(box.w / v.w, maxH / v.h, 2.4);
    const h = narrow ? Math.max(overview.h, v.h * s) : overview.h;
    return { s, h, tx: box.w / 2 - (v.x + v.w / 2) * s, ty: h / 2 - (v.y + v.h / 2) * s };
  }, [focused, box, narrow, overview]);

  const screen = (r: Rect): Box => ({ left: cam.tx + r.x * cam.s, top: cam.ty + r.y * cam.s, width: r.w * cam.s, height: r.h * cam.s });
  const move: CSSProperties = reduced
    ? {}
    : { transition: `left ${DUR}ms ${EASE}, top ${DUR}ms ${EASE}, width ${DUR}ms ${EASE}, height ${DUR}ms ${EASE}, opacity 300ms ease` };

  // Pinch or ctrl-scroll over an area to go in; the other way to come out.
  const areaAt = useCallback(
    (clientX: number, clientY: number) => {
      const el = boxRef.current;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const x = (clientX - r.left - cam.tx) / cam.s;
      const y = (clientY - r.top - cam.ty) / cam.s;
      return estate.areas.find((a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h)?.id ?? null;
    },
    [cam, estate.areas],
  );
  const gesture = useCallback(
    (dir: "in" | "out", x: number, y: number) => {
      if (dir === "in" && !focusRef.current) {
        const a = areaAt(x, y);
        if (a) zoomTo(a);
      } else if (dir === "out" && focusRef.current) zoomOut();
    },
    [areaAt, zoomTo, zoomOut],
  );
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    let quietUntil = 0;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (performance.now() < quietUntil || Math.abs(e.deltaY) < 2) return;
      quietUntil = performance.now() + DUR;
      gesture(e.deltaY < 0 ? "in" : "out", e.clientX, e.clientY);
    };
    const pts = new Map<number, { x: number; y: number }>();
    let start = 0;
    const dist = () => {
      const [a, b] = [...pts.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) start = dist();
    };
    const moveP = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size !== 2 || !start) return;
      const ratio = dist() / start;
      if (ratio > 1.3 || ratio < 0.77) {
        const [a, b] = [...pts.values()];
        gesture(ratio > 1 ? "in" : "out", (a.x + b.x) / 2, (a.y + b.y) / 2);
        start = 0;
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) start = 0;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", moveP);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", moveP);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [gesture]);

  const index = focused ? infos.indexOf(focused) : -1;
  const prev = index > 0 ? infos[index - 1] : null;
  const next = index >= 0 && index < infos.length - 1 ? infos[index + 1] : null;

  return (
    <section aria-labelledby={`estate-${skillId}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`estate-${skillId}`} className="font-display text-2xl font-bold">
          {bed.skill.title}
        </h2>
        {focus ? (
          <button type="button" onClick={zoomOut} className={`${btn.secondary} px-3 py-1.5 text-sm`}>
            ← Whole orchard
          </button>
        ) : (
          <p className="text-sm text-ink-3">Tap an area to look closer</p>
        )}
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* ---------------- the map */}
        <div
          ref={boxRef}
          className={`relative touch-pan-y overflow-hidden rounded-xl border ${night ? "border-deck-rule bg-[#0b2228]" : "border-rule bg-[#f3ede1]"}`}
          style={{ height: cam.h || undefined, transition: reduced ? undefined : `height ${DUR}ms ${EASE}` }}
        >
          {/* the ground and the plants, scaled together by the camera */}
          <div
            aria-hidden
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: estate.width,
              height: estate.height,
              transform: `translate(${cam.tx}px, ${cam.ty}px) scale(${cam.s})`,
              transition: reduced ? undefined : `transform ${DUR}ms ${EASE}`,
            }}
          >
            <Ground estate={estate} infos={infos} night={night} focus={focus} />
            {infos.map((info) =>
              info.area.plants.map((p) => (
                <div
                  key={p.conceptId}
                  className="absolute transition-opacity duration-500"
                  style={{ left: p.x + (CELL_W - PLANT_W) / 2, top: p.y, opacity: focus && focus !== info.area.id ? 0.35 : 1 }}
                >
                  <Plant state={states.get(p.conceptId)!} name={byId.get(p.conceptId)!.title} seed={p.conceptId} size={PLANT_W} framed={false} phase={p.index * 0.45} />
                </div>
              )),
            )}
          </div>

          {/* flat layer: signs, labels and everything you can press */}
          <div className="absolute inset-0">
            {infos.map((info) => {
              const isFocus = focus === info.area.id;
              const dim = focus !== null && !isFocus;
              const r = screen(info.area);
              return (
                <div key={info.area.id}>
                  {!isFocus && (
                    <button
                      type="button"
                      onClick={() => zoomTo(info.area.id)}
                      aria-label={`${info.area.title}: ${info.concepts.length} plants, ${info.growing} growing${info.due ? `, ${info.due} need a check` : ""}. Look closer`}
                      className={`absolute cursor-zoom-in rounded-[28px] outline-offset-4 ${night ? "hover:bg-white/5" : "hover:bg-black/[0.03]"}`}
                      style={{ ...r, ...move }}
                    />
                  )}
                  <Sign info={info} rect={r} night={night} dim={dim} compact={narrow && !isFocus} style={move} />
                  {!focus &&
                    info.area.plants.map((p) => {
                      const c = byId.get(p.conceptId)!;
                      if (c.due) return <Drop key={c.id} style={{ ...move, left: cam.tx + (p.x + CELL_W - 22) * cam.s, top: cam.ty + (p.y + 18) * cam.s }} />;
                      if (c.suggested)
                        return (
                          <span
                            key={c.id}
                            className={`pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full px-2 text-[11px] font-medium leading-[18px] shadow-sm ${night ? "bg-grow text-on-deck" : "bg-grow text-white"}`}
                            style={{ ...move, left: cam.tx + (p.x + CELL_W / 2) * cam.s, top: cam.ty + (p.y + 120) * cam.s }}
                          >
                            Start here
                          </span>
                        );
                      return null;
                    })}
                  {isFocus &&
                    info.area.plants.map((p) => {
                      const c = byId.get(p.conceptId)!;
                      const st = plantStatus(c, states.get(c.id)!, byId);
                      const cell = screen({ x: p.x, y: p.y, w: CELL_W, h: PLANT_H });
                      return (
                        <Link
                          key={c.id}
                          href={`/skills/${skillId}?c=${c.id}`}
                          className={`orchard-label group absolute flex flex-col items-center rounded-xl ${night ? "hover:bg-white/5" : "hover:bg-black/[0.04]"}`}
                          style={{ ...move, left: cell.left, top: cell.top, width: cell.width, height: cell.height + 54, paddingTop: cell.height * 0.95 }}
                        >
                          <span className={`line-clamp-2 max-w-full px-1 text-center text-[13px] font-medium leading-tight ${night ? "text-on-deck" : "text-ink"} group-hover:underline`}>
                            {c.title}
                          </span>
                          <span className={`mt-0.5 whitespace-nowrap rounded-full px-2 text-[11px] leading-[18px] ${st.tone === "due" ? STATUS_CLASS.due : night ? "text-on-deck-2" : STATUS_CLASS[st.tone]}`}>
                            {st.text}
                          </span>
                        </Link>
                      );
                    })}
                </div>
              );
            })}

          </div>
        </div>

        {/* ---------------- the panel */}
        <aside className="rounded-xl border border-rule bg-surface p-4" aria-live="polite">
          {focused ? (
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wide text-ink-3">
                Area {index + 1} of {infos.length}
              </p>
              <h3 ref={panelHeading} tabIndex={-1} className="mt-0.5 font-display text-xl font-bold outline-none">
                {focused.area.title}
              </h3>
              <p className="mt-1 text-sm text-ink-2">{focused.area.summary}</p>
              <AreaCounts info={focused} className="mt-3" />
              <ul className="mt-3 divide-y divide-rule border-y border-rule">
                {focused.concepts.map((c, i) => {
                  const st = plantStatus(c, focused.states[i], byId);
                  return (
                    <li key={c.id}>
                      <Link href={`/skills/${skillId}?c=${c.id}`} className="flex items-center gap-2 py-2 hover:bg-sunk">
                        <span className="min-w-0 flex-1 truncate text-[15px]">{c.title}</span>
                        <span className={`shrink-0 rounded-full px-2 text-xs leading-5 ${STATUS_CLASS[st.tone]}`}>{st.text}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 flex items-center justify-between gap-2 text-sm">
                {prev ? (
                  <button type="button" className={btn.quiet} onClick={() => zoomTo(prev.area.id)}>
                    ← {prev.area.title}
                  </button>
                ) : (
                  <span />
                )}
                {next && (
                  <button type="button" className={btn.quiet} onClick={() => zoomTo(next.area.id)}>
                    {next.area.title} →
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div>
              <h3 className="font-display text-lg font-bold">{infos.length === 1 ? "One area" : `${infos.length} areas`}</h3>
              <p className="text-sm text-ink-3">{bed.skill.summary}</p>
              <ul className="mt-3 space-y-2">
                {infos.map((info) => (
                  <li key={info.area.id}>
                    <button
                      type="button"
                      onClick={() => zoomTo(info.area.id)}
                      className="w-full rounded-lg border border-rule px-3 py-2.5 text-left hover:border-rule-strong hover:bg-sunk"
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="font-medium">{info.area.title}</span>
                        <span className="text-xs text-ink-3">Look closer →</span>
                      </span>
                      <AreaCounts info={info} className="mt-1.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link className={`${btn.quiet} mt-3 text-sm`} href={`/skills/${skillId}`}>
            See how the concepts connect
          </Link>
        </aside>
      </div>
    </section>
  );
}

function AreaCounts({ info, className = "" }: { info: AreaInfo; className?: string }) {
  return (
    <div className={className}>
      <HealthStrip states={info.states} />
      <p className="mt-1.5 flex flex-wrap gap-x-3 text-[13px] text-ink-3">
        <span>
          <span className="font-mono text-ink-2">{info.growing}</span> of <span className="font-mono text-ink-2">{info.concepts.length}</span> growing
        </span>
        {info.due > 0 && (
          <span className="font-medium text-help">
            <span className="font-mono">{info.due}</span> {info.due === 1 ? "needs" : "need"} a check
          </span>
        )}
        {info.closed && info.after.length > 0 && <span>Opens after {info.after.join(" and ")}</span>}
      </p>
    </div>
  );
}

/** The area's name on a small board at the top of its bed. */
function Sign({ info, rect, night, dim, compact, style }: { info: AreaInfo; rect: Box; night: boolean; dim: boolean; compact: boolean; style: CSSProperties }) {
  return (
    <div
      className="pointer-events-none absolute flex justify-center"
      style={{ ...style, left: rect.left, top: rect.top + 6, width: rect.width, opacity: dim ? 0.45 : 1 }}
    >
      <div
        className={`max-w-[calc(100%-12px)] rounded-md border px-2.5 py-1 text-center shadow-sm ${
          night ? "border-deck-rule bg-deck-2/95 text-on-deck" : "border-[#d8ccb4] bg-[#fffdf7]/95 text-ink"
        }`}
      >
        <p className={`truncate font-display font-bold leading-tight ${compact ? "text-[12px]" : "text-[15px]"}`}>{info.area.title}</p>
        {!compact && (
          <p className={`whitespace-nowrap text-[11px] leading-tight ${night ? "text-on-deck-2" : "text-ink-3"}`}>
            {info.closed ? "Not open yet" : `${info.growing} of ${info.concepts.length} growing`}
            {info.due > 0 && <span className={night ? "text-sky" : "text-help"}> · {info.due} to check</span>}
          </p>
        )}
      </div>
    </div>
  );
}

/** A water drop: this plant is thirsty and a check is due. Shown from above. */
function Drop({ style }: { style: CSSProperties }) {
  return (
    <svg viewBox="0 0 12 16" width={12} height={16} className="pointer-events-none absolute drop-shadow-sm" style={style} aria-hidden>
      <path d="M6 0.8C6 0.8 1 7 1 10.2a5 5 0 0 0 10 0C11 7 6 0.8 6 0.8Z" fill="var(--color-help)" stroke="#fff" strokeWidth={1.2} />
    </svg>
  );
}

/** Paper or glasshouse ground, paths between areas, and each area's bed and hedge. */
function Ground({ estate, infos, night, focus }: { estate: ReturnType<typeof layoutEstate>; infos: AreaInfo[]; night: boolean; focus: string | null }) {
  const W = estate.width;
  const H = estate.height;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="absolute inset-0">
      <defs>
        <pattern id="estate-grid" width={48} height={48} patternUnits="userSpaceOnUse">
          <path d="M48 0H0V48" fill="none" stroke={night ? "#164651" : "#e6dcc8"} strokeWidth={1} />
        </pattern>
        {infos.map(({ area }) => (
          <clipPath key={area.id} id={`bed-${area.id}`}>
            <path d={area.outline} />
          </clipPath>
        ))}
      </defs>
      <rect width={W} height={H} fill={night ? "#0b2228" : "#f3ede1"} />
      <rect width={W} height={H} fill="url(#estate-grid)" opacity={night ? 0.7 : 0.8} />

      {estate.paths.map((p) => (
        <g key={`${p.from}-${p.to}`} fill="none" strokeLinecap="round">
          <path d={p.d} stroke={night ? "#12363f" : "#e4d5b8"} strokeWidth={22} />
          <path d={p.d} stroke={night ? "#2f5b66" : "#cdb994"} strokeWidth={2} strokeDasharray="2 9" />
          {night && <path d={p.d} stroke="#ffd88a" strokeWidth={4} strokeDasharray="0 46" opacity={0.75} />}
        </g>
      ))}

      {infos.map(({ area, closed }) => {
        const dim = focus !== null && focus !== area.id;
        const soil = night ? (closed ? "#11303a" : "#143c45") : closed ? "#ece3d1" : "#e6d6b8";
        const hedge = night ? (closed ? "#2f5b66" : "#2f8a5a") : closed ? "#c9bea8" : "#86a565";
        return (
          <g key={area.id} style={{ opacity: dim ? 0.4 : 1, transition: "opacity 500ms ease" }}>
            <path d={area.outline} fill={soil} />
            {/* furrows, one under each row of plants */}
            <g clipPath={`url(#bed-${area.id})`} stroke={night ? "#0e2f36" : "#d7c4a0"} strokeWidth={3} strokeLinecap="round" opacity={closed ? 0.5 : 0.9}>
              {[...new Set(area.plants.map((p) => Math.round(p.y)))].map((y) => (
                <path key={y} d={`M${area.x + 10} ${y + 114} H${area.x + area.w - 10}`} />
              ))}
            </g>
            <path
              d={area.outline}
              fill="none"
              stroke={hedge}
              strokeWidth={closed ? 2.5 : 7}
              strokeDasharray={closed ? "7 7" : "0.1 10"}
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </svg>
  );
}
