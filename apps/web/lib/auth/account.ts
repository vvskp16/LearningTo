"use client";
/**
 * Saving a garden to a Google sign-in (design-system "Bringing learners back", founder's decision 2026-12-23).
 *
 * Learners start as guests. Signing in goes browser -> Supabase Auth -> Google and back to /auth/callback,
 * with PKCE done here by hand so no sign-in library is needed. The callback hands Supabase's access token to
 * the API once; the API keeps only the user id and answers with the garden this device should use (the
 * same garden under a new id, or the account's garden with this device's guest work merged in). No Supabase
 * session is kept in the browser: the garden id is what this device remembers, as for a guest.
 */
import { claimFor, claimOlder, forgetLearner, isBorrowed, rememberClaim, savedLearner } from "@/lib/api/learner";

const ACCOUNT = "learningto.account";
const VERIFIER = "learningto.pkce";
const OFFER = "learningto.offer";

export type SignInConfig = { enabled: false } | { enabled: true; supabase_url: string; publishable_key: string };
export type Account = { label: string };

/** Fired on this window when this device signs in or out, so the menu and Home re-read who is signed in. */
export const ACCOUNT_CHANGED = "learningto:account";
const announce = () => window.dispatchEvent(new Event(ACCOUNT_CHANGED));

let config: Promise<SignInConfig> | null = null;

/** Whether sign-in is set up, and where to send the learner. Off quietly when the API can't say. */
export function signInConfig(): Promise<SignInConfig> {
  config ??= fetch("/api/sign-in", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<SignInConfig>) : { enabled: false as const }))
    .catch(() => ({ enabled: false as const }));
  return config;
}

/** Who this device is signed in as, by the name or email Google gave, or null for a guest. */
export function currentAccount(): Account | null {
  try {
    const raw = localStorage.getItem(ACCOUNT);
    return raw ? (JSON.parse(raw) as Account) : null;
  } catch {
    return null;
  }
}

const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/**
 * Send the learner to Google through Supabase Auth. They come back to /auth/callback. `intent` "delete" asks for
 * the account's own fresh sign-in before deleting it (review F6: the garden id alone must not be enough).
 */
export async function startGoogleSignIn(from: string, intent: "save" | "delete" = "save"): Promise<void> {
  const c = await signInConfig();
  if (!c.enabled) throw new Error("Sign-in isn't set up yet.");
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  sessionStorage.setItem(VERIFIER, JSON.stringify({ verifier, from, intent }));
  const back = `${window.location.origin}/auth/callback`;
  const url = new URL(`${c.supabase_url}/auth/v1/authorize`);
  url.searchParams.set("provider", "google");
  url.searchParams.set("redirect_to", back);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "s256");
  window.location.assign(url.toString());
}

export type SignedIn =
  | { deleted: false; learnerId: string; merged: boolean; newAccount: boolean; from: string }
  | { deleted: true };

/** Finish the sign-in on /auth/callback: trade the code for a token, then save this garden to the account. */
/** Where a sign-in started, without consuming it. */
export function signInFrom(): string {
  try {
    const from = (JSON.parse(sessionStorage.getItem(VERIFIER) ?? "{}") as { from?: string }).from || "/";
    return from.startsWith("/") && !from.startsWith("//") ? from : "/";
  } catch {
    return "/";
  }
}

export async function finishSignIn(code: string): Promise<SignedIn> {
  const c = await signInConfig();
  const kept = sessionStorage.getItem(VERIFIER);
  sessionStorage.removeItem(VERIFIER);
  if (!c.enabled || !kept) throw new Error("That sign-in has expired. Try again.");
  const { verifier, from, intent = "save" } = JSON.parse(kept) as { verifier: string; from: string; intent?: "save" | "delete" };
  const tokenRes = await fetch(`${c.supabase_url}/auth/v1/token?grant_type=pkce`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: c.publishable_key },
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
  });
  if (!tokenRes.ok) throw new Error("That sign-in didn't work. Try again.");
  const token = (await tokenRes.json()) as {
    access_token: string;
    user?: { email?: string; user_metadata?: { full_name?: string; name?: string } };
  };
  if (intent === "delete") {
    const garden = savedLearner();
    if (!garden) throw new Error("There's no saved garden on this device to delete.");
    const r = await fetch(`/api/learners/${garden}/account/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ access_token: token.access_token }),
    });
    if (!r.ok) {
      const body = (await r.json().catch(() => ({}))) as { detail?: string };
      throw new Error(body.detail ?? "Couldn't delete it. Nothing was deleted. Try again.");
    }
    signOut();
    return { deleted: true };
  }
  const guest = savedLearner() ?? (await createGuest());
  await claimOlder(guest);
  if (isBorrowed(guest)) throw new Error("This garden was opened from a link. Sign in from the browser where you started it.");
  const saved = await fetch(`/api/learners/${guest}/account`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ access_token: token.access_token, claim_key: claimFor(guest) }),
  });
  if (!saved.ok) {
    const body = (await saved.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail ?? "Couldn't save your garden. Try again.");
  }
  const result = (await saved.json()) as { learner_id: string; merged: boolean; new_account: boolean };
  const meta = token.user?.user_metadata;
  const label = meta?.full_name || meta?.name || token.user?.email || "your Google account";
  carryRecent(guest, result.learner_id);
  localStorage.setItem("learningto.learner", result.learner_id);
  localStorage.setItem(ACCOUNT, JSON.stringify({ label } satisfies Account));
  localStorage.setItem(OFFER, "done");
  announce();
  return { deleted: false, learnerId: result.learner_id, merged: result.merged, newAccount: result.new_account, from };
}

async function createGuest(): Promise<string> {
  const r = await fetch("/api/learners", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" }),
  });
  const made = (await r.json()) as { id: string; claim_key?: string };
  rememberClaim(made.id, made.claim_key);
  return made.id;
}

/** Sign this device out: it becomes a fresh guest. The account's garden is kept for the next sign-in. */
export function signOut(): void {
  // The account's "Recently opened" goes with it; the next guest starts with none (review F20).
  try {
    const id = localStorage.getItem("learningto.learner");
    const store = JSON.parse(localStorage.getItem("learningto.recent") ?? "{}") as Record<string, unknown>;
    if (id && store[id]) {
      delete store[id];
      localStorage.setItem("learningto.recent", JSON.stringify(store));
    }
  } catch { /* nothing to drop */ }
  localStorage.removeItem(ACCOUNT);
  localStorage.removeItem(OFFER);
  // The next guest starts as on a first visit: no sitting yet, no offer open in this tab (review N12).
  localStorage.removeItem(SAT);
  sessionStorage.removeItem(OFFER_TAB);
  sessionStorage.removeItem("learningto.saved");
  forgetLearner();
  announce();
}

/** The offer is open in this tab: a reload or a cancelled sign-in brings it back (review N5, F14). */
const OFFER_TAB = "learningto.offer-open";
const tabFlag = (key: string) => typeof sessionStorage !== "undefined" && sessionStorage.getItem(key) === "1";

/**
 * The save-and-remind offer: shown once after the first sitting, then only in quiet places. "Once" is per visit:
 * in the tab where it showed it stays until answered, through a reload or a cancelled sign-in (review F13, N5).
 */
export const offerState = (): "new" | "dismissed" | "done" => {
  const v = typeof localStorage === "undefined" ? null : localStorage.getItem(OFFER);
  if (v === "shown") return tabFlag(OFFER_TAB) ? "new" : "dismissed";
  return v === "dismissed" ? "dismissed" : v === "done" ? "done" : "new";
};
export const offerOpenInTab = () => tabFlag(OFFER_TAB);
export const dismissOffer = () => {
  localStorage.setItem(OFFER, "dismissed");
  sessionStorage.removeItem(OFFER_TAB);
};
/** The offer has been seen; it stays in this tab until answered and won't show again in another visit. */
export const markOfferShown = () => {
  if (localStorage.getItem(OFFER) === null) localStorage.setItem(OFFER, "shown");
  sessionStorage.setItem(OFFER_TAB, "1");
};

const NOTE = "learningto.signin-note";
/**
 * A sign-in that didn't finish (cancelled on Google's page, or refused): the learner goes back where they were,
 * with one plain line, and the offer as it was (review F14). Returns the page to go back to.
 */
export function signInStopped(note: string, from = signInFrom()): string {
  sessionStorage.removeItem(VERIFIER);
  sessionStorage.setItem(NOTE, note);
  return from;
}
/** The line a stopped sign-in left for the page it returned to, said once. */
export function takeSignInNote(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  const note = sessionStorage.getItem(NOTE);
  sessionStorage.removeItem(NOTE);
  return note;
}
const SAT = "learningto.sat";
/** A sitting ended here (Stop in Learn): Home may offer to save from now on. */
export const markSittingEnded = () => localStorage.setItem(SAT, "1");
export const sittingEnded = () => typeof localStorage !== "undefined" && localStorage.getItem(SAT) === "1";

/** "Recently opened" follows the garden to its new id on sign-in (review F20). */
function carryRecent(from: string, to: string): void {
  if (from === to) return;
  try {
    const store = JSON.parse(localStorage.getItem("learningto.recent") ?? "{}") as Record<string, unknown[]>;
    if (!store[from]) return;
    store[to] = [...(store[to] ?? []), ...store[from]];
    delete store[from];
    localStorage.setItem("learningto.recent", JSON.stringify(store));
  } catch { /* a broken list is left as it was */ }
}
