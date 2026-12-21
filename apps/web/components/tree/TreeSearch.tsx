"use client";
/**
 * One search box for areas, subareas, topics and skills. An ARIA combobox:
 * arrows move, Enter shows the result in the tree, Escape closes, and "/"
 * jumps here from anywhere outside a text field.
 */
import { useEffect, useLayoutEffect, useId, useMemo, useRef, useState } from "react";
import { KIND_LABEL, searchTree, type SkillTree } from "@/lib/tree/catalog";
import type { LeafStatus } from "@/lib/tree/leaf";
import { stageWord } from "@/lib/plant/stage-words";
import { BranchIcon, StageIcon } from "./StageGlyph";

export function TreeSearch({
  tree,
  leaves,
  onChoose,
  onBrowse,
  label = "Search skills",
  placeholder = "What do you want to learn?",
  enterHint = "Show it",
  browseLabel = "Browse all skills",
}: {
  tree: SkillTree;
  leaves: Map<string, LeafStatus>;
  onChoose: (id: string) => void;
  onBrowse: () => void;
  /** The field's accessible name. */
  label?: string;
  placeholder?: string;
  /** What Enter does, in the keyboard hint under the results. */
  enterHint?: string;
  /** The way out when nothing matches. */
  browseLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  const hits = useMemo(() => searchTree(tree, query), [tree, query]);
  const showing = open && query.trim().length > 0;

  // A layout effect, so "/" works from the moment the box is on screen.
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const choose = (id: string) => {
    setOpen(false);
    onChoose(id);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (hits.length ? (a + 1) % hits.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (hits.length ? (a - 1 + hits.length) % hits.length : 0));
    } else if (e.key === "Enter") {
      if (showing && hits[active]) {
        e.preventDefault();
        choose(hits[active].node.id);
      }
    } else if (e.key === "Escape") {
      // A search field clears itself on Escape; keep the query so ArrowDown reopens the same results.
      e.preventDefault();
      if (showing) setOpen(false);
      else setQuery("");
    }
  };

  const optionId = (i: number) => `${listId}-opt-${i}`;

  return (
    <div ref={box} className="tree-search relative w-full sm:max-w-sm">
      <label htmlFor={`${listId}-input`} className="sr-only">{label}</label>
      {/* The input is the whole field, so its focus ring encloses the icon and the clear button too. */}
      <div className="relative">
        <svg viewBox="0 0 20 20" width={16} height={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3">
          <circle cx={8.5} cy={8.5} r={5.5} stroke="currentColor" strokeWidth={1.8} fill="none" />
          <path d="M13 13 L17 17" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
        </svg>
        <input
          ref={input}
          id={`${listId}-input`}
          type="search"
          role="combobox"
          aria-expanded={showing}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showing && hits[active] ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          className="min-h-11 w-full rounded-lg border border-rule-strong/60 bg-surface py-2 pl-9 pr-11 text-sm placeholder:text-ink-3 focus:border-deck [&::-webkit-search-cancel-button]:hidden"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {query ? (
          <button type="button" aria-label="Clear search" className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded text-ink-3 hover:bg-sunk" onClick={() => { setQuery(""); input.current?.focus(); }}>
            ×
          </button>
        ) : (
          <kbd aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-rule bg-sunk px-1.5 font-mono text-caption text-ink-3 max-sm:hidden [@media(pointer:coarse)]:hidden">/</kbd>
        )}
      </div>

      <p className="sr-only" role="status">
        {showing ? (hits.length ? `${hits.length} ${hits.length === 1 ? "match" : "matches"}` : `No matches for ${query}`) : ""}
      </p>

      {showing && (
        <div className="tree-search-pop">
          <div className="flex items-center justify-between px-3 pb-1 pt-2 text-caption font-semibold text-ink-3">
            <span>Search results</span>
            <span>{hits.length} {hits.length === 1 ? "match" : "matches"}</span>
          </div>
          {hits.length > 0 ? (
            <ul id={`${listId}-list`} role="listbox" aria-label="Search results" className="max-h-80 overflow-auto px-1.5 pb-1.5">
              {hits.map((hit, i) => {
                const leaf = hit.node.conceptId ? leaves.get(hit.node.conceptId) : undefined;
                return (
                  <li
                    key={hit.node.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    className="tree-search-option"
                    onPointerEnter={() => setActive(i)}
                    onClick={() => choose(hit.node.id)}
                  >
                    {hit.node.kind === "skill" ? (
                      <StageIcon stage={leaf?.stage ?? null} health={leaf?.health ?? null} size={20} />
                    ) : (
                      <span className="tree-sign-icon"><BranchIcon size={14} /></span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{hit.node.title}</span>
                      <span className="block truncate text-caption text-ink-3">{hit.path || "All skills"}</span>
                    </span>
                    {/* A concept shows where it stands; groups say what kind of group they are. */}
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-caption font-medium ${leaf?.due ? "bg-help-bg text-help" : "bg-sunk text-ink-2"}`}>
                      {hit.node.kind !== "skill" ? KIND_LABEL[hit.node.kind] : leaf?.due ? "Check ready" : stageWord(leaf?.stage ?? null)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div id={`${listId}-list`} className="px-3 pb-3 pt-1 text-sm">
              <p className="text-ink-2">No matches for “{query.trim()}”.</p>
              <div className="mt-2 flex gap-2">
                <button type="button" className="tree-chip-btn" onClick={() => { setQuery(""); input.current?.focus(); }}>Start a new search</button>
                <button type="button" className="tree-chip-btn" onClick={() => { setOpen(false); onBrowse(); }}>{browseLabel}</button>
              </div>
            </div>
          )}
          <p className="hidden border-t border-rule px-3 py-1.5 text-caption text-ink-3 sm:block" aria-hidden="true">
            <kbd className="tree-kbd">↑</kbd> <kbd className="tree-kbd">↓</kbd> Move · <kbd className="tree-kbd">Enter</kbd> {enterHint} · <kbd className="tree-kbd">Esc</kbd> Close
          </p>
        </div>
      )}
    </div>
  );
}
