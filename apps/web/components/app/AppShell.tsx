"use client";
/**
 * The app shell, the same on every page (design-system "App shell", 2026-12-22): a sidebar on the left with the
 * three places, the concepts worked on lately, the planted skills and the learner at the foot, and the page beside
 * it. From 1024 px the sidebar stays open and can fold to a rail of icons; below that a slim bar holds a menu
 * button that slides it in over the page. The sidebar lives in the root layout, so it stays put while pages
 * change; only the page fades in (`app/template.tsx`).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DeleteAccount, GoogleButton, PRIVACY_LINE, RemindersPlace, SignInNote, useSignIn } from "@/components/account/Account";
import { ENTERED } from "@/components/home/FirstVisit";
import { TourHint, useTourHint } from "@/components/how/TourHint";
import { SavedHere } from "@/components/account/HomeAccount";
import { StageIcon } from "@/components/tree/StageGlyph";
import { api } from "@/lib/api/client";
import { startingLearner } from "@/lib/api/learner";
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept, ApiGarden } from "@/lib/api/types";
import { loadRecent, type RecentEntry } from "@/lib/tree/recent";
import { btn } from "@/lib/ui";
import { ACCOUNT_CHANGED, currentAccount, signOut, type Account } from "@/lib/auth/account";
import { turnOff } from "@/lib/reminders/push";

const FOLDED = "learningto.sidebar-folded";

/** Where each page's skip link goes: the one thing the page is for. */
function skipFor(path: string): { href: string; label: string } {
  if (path === "/") return { href: "#today-h", label: "Skip to today's task" };
  if (path.startsWith("/learn")) return { href: "#coach-now", label: "Skip to where you are" };
  if (path.startsWith("/check")) return { href: "#task-h", label: "Skip to the check" };
  if (path.startsWith("/practice")) return { href: "#task-h", label: "Skip to the problem" };
  return { href: "#content", label: "Skip to the page" };
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "/";
  // The learner's own choice wins; without one the sidebar is a rail between 1024 and 1279 px, where the page
  // needs the room, and open from 1280 px.
  const [pref, setPref] = useState<"fold" | "open" | null>(null);
  const [narrow, setNarrow] = useState(false);
  const folded = pref ? pref === "fold" : narrow;
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const side = useRef<HTMLElement>(null);
  const skip = skipFor(path);
  const kept = useGarden(path);
  const hint = useTourHint(path, kept.loaded, kept.garden);

  // Mark the visit as entered after the first page's own effects have run (they run before this one), so only
  // that first page can tell it is the first (components/home/FirstVisit.tsx).
  useEffect(() => {
    try { sessionStorage.setItem(ENTERED, "1"); } catch { /* Private browsing: every page is then a later one. */ }
  }, []);
  useEffect(() => {
    const saved = localStorage.getItem(FOLDED);
    setPref(saved === "1" ? "fold" : saved === "0" ? "open" : null);
    const media = window.matchMedia("(max-width: 1279px)");
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const fold = (next: boolean) => {
    setPref(next ? "fold" : "open");
    localStorage.setItem(FOLDED, next ? "1" : "0");
  };
  // Focus goes back to the menu button once the drawer is closed and the page is no longer inert.
  const refocus = useRef(false);
  const close = useCallback(() => {
    refocus.current = true;
    setOpen(false);
  }, []);
  useEffect(() => {
    if (open || !refocus.current) return;
    refocus.current = false;
    menu.current?.focus();
  }, [open]);

  // A page change closes the drawer on phones.
  useEffect(() => setOpen(false), [path]);
  // The open drawer takes Escape, and its first link takes focus.
  useEffect(() => {
    if (!open) return;
    side.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab" || !side.current) return;
      // Tab and Shift+Tab go round the drawer's own controls, as in any dialog.
      const all = Array.from(side.current.querySelectorAll<HTMLElement>("a[href], button")).filter((el) => el.getClientRects().length > 0);
      const first = all[0];
      const last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <div className="app-shell" data-folded={folded || undefined}>
      <a
        href={skip.href}
        inert={open || undefined}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-surface focus:px-4 focus:font-medium focus:text-ink"
      >
        {skip.label}
      </a>
      <header className="app-bar" inert={open || undefined}>
        <div className="page flex items-center gap-2 py-2">
          <button
            ref={menu}
            type="button"
            className="app-icon-button -ml-2"
            aria-expanded={open}
            aria-controls="app-side"
            onClick={() => setOpen(true)}
          >
            <MenuIcon />
            <span className="sr-only">Open the menu</span>
          </button>
          <Brand />
          <Link href="/learn" className="ml-auto inline-flex min-h-11 items-center rounded-md px-3 font-medium text-link">
            Learn
          </Link>
        </div>
      </header>
      {hint && (
        <div className="app-tour" inert={open || undefined}>
          <TourHint where="bar" />
        </div>
      )}
      <aside
        id="app-side"
        ref={side}
        className="app-side"
        data-open={open || undefined}
        aria-label="LearningTo"
        {...(open ? { role: "dialog", "aria-modal": true } : {})}
      >
        <Sidebar path={path} folded={folded} onFold={fold} onClose={close} kept={kept} hint={hint} />
      </aside>
      <div className="app-scrim" data-open={open || undefined} aria-hidden="true" onClick={close} />
      <div id="content" className="app-main" inert={open || undefined}>
        <SignInNote path={path} />
        <SavedHere path={path} />
        {children}
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2.5 text-ink">
      <Sprout />
      <span className="app-brand-name font-display text-xl font-semibold tracking-[-0.01em]">LearningTo</span>
    </Link>
  );
}

/** The garden kept in this browser, read without creating one: a first visit shows the sidebar empty. */
function useGarden(path: string): { garden: ApiGarden | null; loaded: boolean; opened: RecentEntry[] } {
  const [garden, setGarden] = useState<ApiGarden | null>(null);
  const [opened, setOpened] = useState<RecentEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  // Re-read on a page change and whenever a page says the learner's progress changed (the coach does after every
  // reply), so a concept worked on shows under Recent straight away (UX pass 2026-12-22, scenario A8).
  const [changed, setChanged] = useState(0);
  useEffect(() => {
    const bump = () => setChanged((n) => n + 1);
    window.addEventListener("learningto:progress", bump);
    window.addEventListener(ACCOUNT_CHANGED, bump);
    return () => {
      window.removeEventListener("learningto:progress", bump);
      window.removeEventListener(ACCOUNT_CHANGED, bump);
    };
  }, []);
  useEffect(() => {
    let live = true;
    void startingLearner()
      .then((id) => {
        if (id && live) setOpened(loadRecent(id));
        return id ? api.garden(id) : null;
      })
      .then((g) => live && setGarden(g))
      .catch(() => { /* The sidebar's lists are a convenience; the places above them always work. */ })
      .finally(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, [path, changed]);
  return { garden, loaded, opened };
}

/** Concepts worked on or opened in this browser, newest first. */
function recent(garden: ApiGarden | null, opened: RecentEntry[]): { concept: ApiConcept; skill: string; last: number }[] {
  if (!garden) return [];
  const when = new Map(opened.map((e) => [e.conceptId, e.at]));
  return garden.beds
    .flatMap((b) =>
      b.concepts
        .filter((c) => c.attempts.length > 0 || when.has(c.id))
        .map((c) => ({
          concept: c,
          skill: b.skill.title,
          last: Math.max(when.get(c.id) ?? 0, ...c.attempts.map((a) => Date.parse(a.at))),
        })),
    )
    .sort((a, b) => b.last - a.last)
    .slice(0, 6);
}

function Sidebar({ path, folded, onFold, onClose, kept, hint }: { path: string; folded: boolean; onFold: (f: boolean) => void; onClose: () => void; kept: ReturnType<typeof useGarden>; hint: boolean }) {
  const { garden, loaded, opened } = kept;
  const now = garden ? Date.parse(garden.now) : 0;
  const lately = recent(garden, opened);
  const severalSkills = new Set(lately.map((r) => r.skill)).size > 1;
  const skills = garden?.beds.filter((b) => b.planted) ?? [];
  const id = useId();
  const place = (href: string, label: string, icon: ReactNode, current: boolean) => (
    <li>
      <Link href={href} aria-current={current ? "page" : undefined} className="app-side-link" title={folded ? label : undefined} data-label={label}>
        {icon}
        <span className="app-side-label">{label}</span>
      </Link>
    </li>
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-14 items-center gap-1 px-3 pt-2">
        <span className="app-side-brand min-w-0 flex-1">
          <Brand />
        </span>
        <button type="button" className="app-icon-button app-fold" aria-pressed={folded} onClick={() => onFold(!folded)}>
          <FoldIcon />
          <span className="sr-only">{folded ? "Open the sidebar" : "Fold the sidebar"}</span>
        </button>
        <button type="button" className="app-icon-button app-close" onClick={onClose}>
          <CloseIcon />
          <span className="sr-only">Close the menu</span>
        </button>
      </div>
      <nav aria-label="Main" className="px-2 pt-2">
        <ul className="grid gap-0.5">
          {place("/learn", "Learn", <ChatIcon />, /^\/(learn|check|practice)/.test(path))}
          {place("/", "Your garden", <SproutIcon />, path === "/")}
          {place("/garden", "How skills grow", <BookIcon />, path.startsWith("/garden"))}
          <li className="relative">
            <Link href="/how" aria-current={path === "/how" ? "page" : undefined} className="app-side-link" title={folded ? "Quick tour" : undefined} data-label="Quick tour">
              <PlayIcon />
              <span className="app-side-label">Quick tour</span>
            </Link>
            {hint && <TourHint where="side" />}
          </li>
        </ul>
      </nav>
      <div className="app-side-lists min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <section aria-labelledby={`${id}-recent`} className="mt-5">
          <h2 id={`${id}-recent`} className="app-side-heading">Recent</h2>
          {lately.length === 0 ? (
            loaded && <p className="px-3 text-caption text-ink-3">The concepts you work on show here.</p>
          ) : (
            <ul className="grid gap-0.5">
              {lately.map(({ concept, skill }) => {
                const plant = plantFor(concept, now);
                return (
                  <li key={concept.id}>
                    <Link href={`/learn?concept=${concept.id}`} className="app-side-link app-side-item">
                      <StageIcon stage={plant.stage} health={plant.health} size={22} />
                      <span className="min-w-0">
                        <span className="block truncate">{concept.title}</span>
                        {severalSkills && <span className="block truncate text-caption text-ink-3">{skill}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        {skills.length > 0 && (
          <section aria-labelledby={`${id}-skills`} className="mt-5">
            <h2 id={`${id}-skills`} className="app-side-heading">Skills</h2>
            <ul className="grid gap-0.5">
              {skills.map((b) => (
                <li key={b.skill.id}>
                  <Link href={`/skills/${b.skill.id}`} aria-current={path === `/skills/${b.skill.id}` ? "page" : undefined} className="app-side-link">
                    <BranchMark />
                    <span className="truncate">{b.skill.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <Profile garden={garden} folded={folded} />
    </div>
  );
}

/**
 * The learner at the foot of the sidebar: a guest kept in this browser, or a garden saved to a Google sign-in
 * (design-system "Bringing learners back"). Sign in, sign out and reminders live here, never as a pop-up.
 */
function Profile({ garden, folded }: { garden: ApiGarden | null; folded: boolean }) {
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  // Until this browser's sign-in is read, show no name, so a signed-in learner never flashes "Guest" (review N4).
  const [known, setKnown] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const signIn = useSignIn();
  const id = useId();
  // The shell stays mounted across the sign-in callback's redirect, so re-read on every sign-in or sign-out.
  useEffect(() => {
    const read = () => {
      setAccount(currentAccount());
      setKnown(true);
    };
    read();
    window.addEventListener(ACCOUNT_CHANGED, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(ACCOUNT_CHANGED, read);
      window.removeEventListener("storage", read);
    };
  }, []);
  const name = account?.label || garden?.learner.name?.trim() || "Guest";
  const learnerId = garden?.learner.id ?? null;
  return (
    <div className="relative mt-auto border-t border-rule px-2 py-2">
      {open && (
        <div id={`${id}-about`} className="reveal mb-2 rounded-lg bg-surface p-3 text-caption text-ink-2 shadow-(--shadow-pop)">
          {account ? (
            <>
              <p>Signed in as <span className="font-medium text-ink">{account.label}</span>. Your garden is saved to this account.</p>
              <RemindersPlace learnerId={learnerId} />
              <button
                type="button"
                className={`${btn.quiet} mt-1.5 min-h-6`}
                disabled={leaving}
                aria-busy={leaving || undefined}
                onClick={async () => {
                  if (leaving) return; // one press signs out (review F17)
                  setLeaving(true);
                  await turnOff(learnerId).catch(() => undefined);
                  signOut();
                  window.location.assign("/");
                }}
              >
                {leaving ? "Signing out…" : "Sign out"}
              </button>
              <DeleteAccount learnerId={learnerId} />
            </>
          ) : (
            <>
              <p>Your garden is kept in this browser, so clearing this site&apos;s data starts a new garden.</p>
              {signIn && (
                <>
                  <p className="mt-1.5">Sign in to keep it on any device and get reminders. {PRIVACY_LINE}</p>
                  <GoogleButton className="mt-2 text-caption" />
                </>
              )}
            </>
          )}
          {garden && <p className="mt-1.5">Time zone: {garden.learner.timezone}</p>}
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-about`}
        onClick={() => setOpen(!open)}
        className="app-side-link w-full text-left"
        title={folded ? name : undefined}
      >
        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-grow font-semibold text-surface">
          {known ? name[0]?.toUpperCase() : ""}
        </span>
        <span className={`app-side-label min-w-0 ${known ? "" : "invisible"}`}>
          <span className="block truncate font-medium text-ink">{name}</span>
          <span className="block truncate text-caption text-ink-3">
            {account ? "Saved to your account" : signIn ? "Kept here · Sign in" : "Kept in this browser"}
          </span>
        </span>
      </button>
    </div>
  );
}

const icon = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, className: "shrink-0" };

function ChatIcon() {
  return <svg {...icon}><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-8l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z" /></svg>;
}
function SproutIcon() {
  return <svg {...icon}><path d="M12 20v-8" /><path d="M12 12.5c-.4-4-3.2-6.2-7-6 .2 3.9 3 6.2 7 6Z" /><path d="M12 10.5c.5-3.2 3-5.2 6.8-5-.3 3.4-2.8 5.4-6.8 5Z" /></svg>;
}
function BookIcon() {
  return <svg {...icon}><path d="M4 5.5c2.8-1 5.5-.8 8 1 2.5-1.8 5.2-2 8-1v13c-2.8-1-5.5-.8-8 1-2.5-1.8-5.2-2-8-1Z" /><path d="M12 6.5v13" /></svg>;
}
function MenuIcon() {
  return <svg {...icon}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
}
function PlayIcon() {
  return <svg {...icon}><circle cx="12" cy="12" r="8.5" /><path d="m10 8.8 5 3.2-5 3.2Z" /></svg>;
}
function FoldIcon() {
  return <svg {...icon}><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M9.5 4.5v15" /></svg>;
}
function CloseIcon() {
  return <svg {...icon}><path d="M6 6l12 12M18 6 6 18" /></svg>;
}
function BranchMark() {
  return <svg {...icon}><path d="M12 20V9" /><path d="M12 14c-2.5 0-4.5-1.6-5-4M12 11c2.2 0 4-1.4 4.5-3.5" /><circle cx="12" cy="6.5" r="2" /></svg>;
}

/** The mark: two leaves on a stem, in the garden green. */
function Sprout() {
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true" className="shrink-0">
      <path d="M12 21V11.5" stroke="var(--color-grow)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 12.5C11.6 8 8.4 5.6 4 5.8c.2 4.4 3.4 7 8 6.7Z" fill="var(--color-grow)" />
      <path d="M12 10.2c.6-3.6 3.4-5.8 7.6-5.6-.3 3.8-3.2 6-7.6 5.6Z" fill="var(--mark-leaf)" />
    </svg>
  );
}
