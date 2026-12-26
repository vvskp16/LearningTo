"use client";
/**
 * The learner's id lives in this browser. There are no accounts in the pilot:
 * the id is an unguessable token, and clearing site data starts a new garden.
 * A garden link (/?garden=<id>) opens the same garden in another browser.
 */
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./client";

const KEY = "learningto.learner";
const GONE_LINK = "learningto.gone-link";

/** Whether a followed garden link didn't open and Home hasn't said so yet. Reading leaves it in place. */
export function goneLinkPending(): boolean {
  try {
    return sessionStorage.getItem(GONE_LINK) === "1";
  } catch {
    return false;
  }
}

/** Whether a garden link that no longer opens was just followed. Reading it clears it, so it is said once. */
export function takeGoneLink(): boolean {
  try {
    const gone = sessionStorage.getItem(GONE_LINK) === "1";
    sessionStorage.removeItem(GONE_LINK);
    return gone;
  } catch {
    return false;
  }
}
const ID = /^[0-9a-f]{32}$/;
/** Proof, per garden, that this browser started it. It never goes into a garden link. */
const CLAIMS = "learningto.claims";
/** The garden this browser got from a link, so it never claims it. */
const BORROWED = "learningto.borrowed";

function claims(): Record<string, string> {
  try {
    const raw = JSON.parse(localStorage.getItem(CLAIMS) ?? "{}") as unknown;
    return raw && typeof raw === "object" ? (raw as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** A leading "~" marks a key the server hasn't confirmed yet; it is sent again until it is. */
export function claimFor(id: string): string | null {
  return claims()[id]?.replace(/^~/, "") ?? null;
}

export function rememberClaim(id: string, key: string | null): void {
  try {
    const next = claims();
    if (key === null) delete next[id];
    else next[id] = key;
    localStorage.setItem(CLAIMS, JSON.stringify(next));
  } catch { /* Private browsing: the garden still works. */ }
}

/** A new secret for a garden. It is made here so a lost reply can't lose it. */
export function newClaimKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** True when this garden came from a link and this browser holds no proof that it started it. */
export function isBorrowed(id: string): boolean {
  return localStorage.getItem(BORROWED) === id && claimFor(id) === null;
}

/** A garden started before claim keys is claimed by the browser that already keeps it. */
export async function claimOlder(id: string): Promise<void> {
  const held = claims()[id];
  if ((held && !held.startsWith("~")) || isBorrowed(id)) return;
  const key = claimFor(id) ?? newClaimKey();
  rememberClaim(id, `~${key}`);
  try {
    rememberClaim(id, (await api.claimKey(id, key)).kept ? key : null);
  } catch { /* Sent again on the next visit. */ }
}

export function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** The link that opens this garden anywhere. Whoever has it can use the garden. */
export function gardenLink(id: string): string {
  return `${window.location.origin}/?garden=${id}`;
}

// One creation at a time, even if effects run twice or several pages mount at once.
let creating: Promise<string> | null = null;

function createOnce(): Promise<string> {
  const key = newClaimKey();
  creating ??= api
    .createLearner(localZone(), key)
    .then(({ id }) => {
      rememberClaim(id, `~${key}`); // confirmed on the next visit
      localStorage.setItem(KEY, id);
      return id;
    })
    .finally(() => {
      creating = null;
    });
  return creating;
}

// Read the address bar once per page load, even when effects run twice. Recovery
// clears it, so a linked garden that has since vanished is not adopted again.
let adopting: Promise<string | null> | null = null;
const adoptOnce = () => (adopting ??= adoptLinked());

/** The id kept in this browser, if it is one the API accepts. A malformed id is dropped. */
export function savedLearner(): string | null {
  const saved = localStorage.getItem(KEY);
  if (saved === null || ID.test(saved)) return saved;
  localStorage.removeItem(KEY);
  return null;
}

/** The garden to open: a garden link in the address bar, else the one kept here. */
export async function startingLearner(): Promise<string | null> {
  const linked = await adoptOnce();
  if (linked) return linked;
  const saved = savedLearner();
  if (saved) void claimOlder(saved);
  return saved;
}

/** Forget the garden kept here, and any garden link already adopted, before starting a new one. */
export function forgetLearner(): void {
  localStorage.removeItem(KEY);
  adopting = null;
}

/** Take a garden link from the address bar, if it names a garden that exists. */
async function adoptLinked(): Promise<string | null> {
  const url = new URL(window.location.href);
  const linked = url.searchParams.get("garden");
  if (!linked) return null;
  url.searchParams.delete("garden");
  window.history.replaceState(window.history.state, "", url);
  if (!ID.test(linked)) return null;
  try {
    await api.garden(linked);
  } catch (e) {
    // A garden saved to an account moves to a new id, so its old link no longer opens; Home says so once.
    if (isMissingLearner(e)) sessionStorage.setItem(GONE_LINK, "1");
    return null; // a stale or mistyped link never replaces the garden kept here
  }
  const current = savedLearner();
  if (current === linked) return linked;
  // A link never replaces a garden on its own: whoever made it can see what is done in that garden.
  const replaces = current ? "\n\nIt replaces the garden in this browser. Copy your own garden link first if you want it back." : "";
  if (!window.confirm(`Open the garden from this link?\n\nWhoever sent it can see what you do in it.${replaces}`)) return null;
  if (current) await claimOlder(current); // so this browser can still save its own garden later
  localStorage.setItem(BORROWED, linked);
  localStorage.setItem(KEY, linked);
  // This device's sign-in belongs to the other garden, so stop calling the new one saved.
  if (localStorage.getItem("learningto.account") !== null) {
    localStorage.removeItem("learningto.account");
    window.dispatchEvent(new Event("learningto:account"));
  }
  return linked;
}

export function useLearner(): { learnerId: string | null; error: string | null; reset: () => void } {
  const [learnerId, setLearnerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = useCallback(async () => {
    try {
      setLearnerId(await createOnce());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }, []);

  useEffect(() => {
    let live = true;
    void (async () => {
      const saved = await startingLearner();
      if (!live) return;
      if (saved) setLearnerId(saved);
      else void create();
    })();
    return () => {
      live = false;
    };
  }, [create]);

  const reset = useCallback(() => {
    // The garden kept here is gone: saved to an account from another browser, or deleted there. Say so on Home,
    // and stop calling this a saved garden (review F7, F8).
    try {
      sessionStorage.setItem(GONE_LINK, "1");
      if (localStorage.getItem("learningto.account") !== null) {
        localStorage.removeItem("learningto.account");
        window.dispatchEvent(new Event("learningto:account"));
      }
    } catch { /* Private browsing: the new garden still opens. */ }
    forgetLearner();
    setLearnerId(null);
    void create();
  }, [create]);

  return { learnerId, error, reset };
}

// The API's answer for an unknown learner: a "learner-not-found" code where it
// sends one (the Workbench stream), else this 404 detail (main.py learner_or_404).
const LEARNER_NOT_FOUND = "learner-not-found";
const NO_SUCH_LEARNER = "No such learner.";

/**
 * True when the API says this learner does not exist (fresh database), so the
 * caller should start a new one. Only the API's own answer counts: a plain
 * route 404 from a mismatched deploy or a proxy keeps the garden kept here.
 * A 422 counts only when the id kept here is malformed, since the API then
 * rejects the learner path itself.
 */
export function isMissingLearner(e: unknown): boolean {
  if (!(e instanceof ApiError)) return false;
  if (e.code === LEARNER_NOT_FOUND) return true;
  if (e.code !== null) return false;
  if (e.status === 404) return e.message === NO_SUCH_LEARNER;
  return e.status === 422 && keptIdIsMalformed();
}

function keptIdIsMalformed(): boolean {
  try {
    const kept = localStorage.getItem(KEY);
    return kept !== null && !ID.test(kept);
  } catch {
    return false;
  }
}
