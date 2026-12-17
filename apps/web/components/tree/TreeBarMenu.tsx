"use client";
/**
 * The round menu at the end of the tree's glass bar. On wide screens the scene fills the window and the app header
 * gives way to this bar, so the three sections stay one click away from here.
 */
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

const LINKS = [
  { href: "/", label: "Today" },
  { href: "/tree", label: "Skill tree", current: true },
  { href: "/garden", label: "How plants grow" },
] as const;

export function TreeBarMenu() {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // This Escape closes the menu and nothing else: the tree's own Escape (back to the area) must not also run.
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc, true);
    };
  }, [open]);

  return (
    <div ref={root} className="tree-bar-menu">
      <button ref={button} type="button" className="tree-bar-avatar" aria-expanded={open} aria-controls={id} aria-label="Menu" onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h12M4 10h12M4 14h12" /></svg>
      </button>
      {open && (
        <nav id={id} aria-label="Main" className="tree-bar-menu-list">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={"current" in l ? "page" : undefined} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
