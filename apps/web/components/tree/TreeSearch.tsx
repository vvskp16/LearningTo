"use client";
/**
 * One search box for areas, subareas, topics and skills. An ARIA combobox:
 * arrows move, Enter shows the result in the tree, Escape closes, and "/"
 * jumps here from anywhere outside a text field.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { KIND_LABEL, searchTree, type SkillTree } from "@/lib/tree/catalog";
import type { LeafStatus } from "@/lib/tree/leaf";
import { BranchIcon, StageIcon } from "./StageGlyph";

export function TreeSearch({
  tree,
  leaves,
  onChoose,
  onBrowse,
  label = "Search the skill tree",
  placeholder = "What do you want to learn?",
  enterHint = "Show in tree",
  browseLabel = "Browse areas",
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

  useEffect(() => {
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
      if (showing) setOpen(false);
      else setQuery("");
    }
  };

  const optionId = (i: number) => `${listId}-opt-${i}`;

  return (
    <div ref={box} className="tree-search relative w-full sm:max-w-sm">
      <label htmlFor={`${listId}-input`} className="sr-only">{label}</label>
      <div className="flex min-h-11 items-center gap-2 rounded-lg border border-rule-strong/60 bg-surface px-3 focus-within:border-deck focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-deck)_18%,transparent)]">
        <svg viewBox="0 0 20 20" width={16} height={16} aria-hidden="true" className="shrink-0 text-ink-3">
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
          className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none focus-visible:outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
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
          <button type="button" aria-label="Clear search" className="grid size-7 place-items-center rounded text-ink-3 hover:bg-sunk" onClick={() => { setQuery(""); input.current?.focus(); }}>
            ×
          </button>
        ) : (
          <kbd aria-hidden="true" className="rounded border border-rule bg-sunk px-1.5 font-mono text-[13px] text-ink-3 [@media(pointer:coarse)]:hidden">/</kbd>
        )}
      </div>

      <p className="sr-only" role="status">
        {showing ? (hits.length ? `${hits.length} ${hits.length === 1 ? "match" : "matches"}` : `No matches for ${query}`) : ""}
      </p>

      {showing && (
        <div className="tree-search-pop">
          <div className="flex items-center justify-between px-3 pb-1 pt-2 text-[13px] font-semibold text-ink-3">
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
                      <span className="block truncate text-[13px] text-ink-3">{hit.path || "All skills"}</span>
                    </span>
                    <span className="rounded bg-sunk px-1.5 py-0.5 text-[13px] font-medium text-ink-2">{KIND_LABEL[hit.node.kind]}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div id={`${listId}-list`} className="px-3 pb-3 pt-1 text-sm">
              <p className="text-ink-2">No matches for “{query.trim()}”.</p>
              <div className="mt-2 flex gap-2">
                <button type="button" className="tree-chip-btn" onClick={() => { setQuery(""); input.current?.focus(); }}>Clear search</button>
                <button type="button" className="tree-chip-btn" onClick={() => { setOpen(false); onBrowse(); }}>{browseLabel}</button>
              </div>
            </div>
          )}
          <p className="hidden border-t border-rule px-3 py-1.5 text-[13px] text-ink-3 sm:block" aria-hidden="true">
            <kbd className="tree-kbd">↑</kbd> <kbd className="tree-kbd">↓</kbd> Move · <kbd className="tree-kbd">Enter</kbd> {enterHint} · <kbd className="tree-kbd">Esc</kbd> Close
          </p>
        </div>
      )}
    </div>
  );
}
