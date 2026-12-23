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
import { forgetLearner, savedLearner } from "@/lib/api/learner";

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

/** Send the learner to Google through Supabase Auth. They come back to /auth/callback. */
export async function startGoogleSignIn(from: string): Promise<void> {
  const c = await signInConfig();
  if (!c.enabled) throw new Error("Sign-in isn't set up yet.");
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  sessionStorage.setItem(VERIFIER, JSON.stringify({ verifier, from }));
  const back = `${window.location.origin}/auth/callback`;
  const url = new URL(`${c.supabase_url}/auth/v1/authorize`);
  url.searchParams.set("provider", "google");
  url.searchParams.set("redirect_to", back);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "s256");
  window.location.assign(url.toString());
}

export type SignedIn = { learnerId: string; merged: boolean; newAccount: boolean; from: string };

/** Finish the sign-in on /auth/callback: trade the code for a token, then save this garden to the account. */
export async function finishSignIn(code: string): Promise<SignedIn> {
  const c = await signInConfig();
  const kept = sessionStorage.getItem(VERIFIER);
  sessionStorage.removeItem(VERIFIER);
  if (!c.enabled || !kept) throw new Error("That sign-in has expired. Try again.");
  const { verifier, from } = JSON.parse(kept) as { verifier: string; from: string };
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
  const guest = savedLearner() ?? (await createGuest());
  const saved = await fetch(`/api/learners/${guest}/account`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ access_token: token.access_token }),
  });
  if (!saved.ok) {
    const body = (await saved.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail ?? "Couldn't save your garden. Try again.");
  }
  const result = (await saved.json()) as { learner_id: string; merged: boolean; new_account: boolean };
  const meta = token.user?.user_metadata;
  const label = meta?.full_name || meta?.name || token.user?.email || "your Google account";
  localStorage.setItem("learningto.learner", result.learner_id);
  localStorage.setItem(ACCOUNT, JSON.stringify({ label } satisfies Account));
  localStorage.setItem(OFFER, "done");
  announce();
  return { learnerId: result.learner_id, merged: result.merged, newAccount: result.new_account, from };
}

async function createGuest(): Promise<string> {
  const r = await fetch("/api/learners", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" }),
  });
  return ((await r.json()) as { id: string }).id;
}

/** Sign this device out: it becomes a fresh guest. The account's garden is kept for the next sign-in. */
export function signOut(): void {
  localStorage.removeItem(ACCOUNT);
  localStorage.removeItem(OFFER);
  forgetLearner();
  announce();
}

/** The save-and-remind offer: shown once after the first sitting, then only in quiet places. */
export const offerState = (): "new" | "dismissed" | "done" => {
  const v = typeof localStorage === "undefined" ? null : localStorage.getItem(OFFER);
  return v === "dismissed" || v === "done" ? v : "new";
};
export const dismissOffer = () => localStorage.setItem(OFFER, "dismissed");
