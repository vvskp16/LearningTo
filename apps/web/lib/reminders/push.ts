"use client";
/**
 * Phone reminders for this device (design-system "Bringing learners back", 2026-12-23).
 *
 * The browser is asked for permission only after the learner presses a button for reminders. The push
 * carries nothing: the service worker (public/sw.js) shows fixed words that name no skill or person.
 */
const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushSupport = "ok" | "ios-home-screen" | "unsupported" | "off";

/** Whether this device can get reminders, and if not, why. "off" means reminders aren't set up yet. */
export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  if (!KEY) return "off";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (ios && !standalone) return "ios-home-screen";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return "ok";
}

export const permission = (): NotificationPermission =>
  typeof Notification === "undefined" ? "default" : Notification.permission;

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64url + "===".slice((base64url.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

/** This device's push endpoint, if reminders were turned on here. */
export async function currentEndpoint(): Promise<string | null> {
  if (pushSupport() !== "ok") return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub?.endpoint ?? null;
}

/** Turn reminders on: ask the browser (only now, after the press), then tell the API. */
export async function turnOn(learnerId: string): Promise<"on" | "blocked"> {
  const answer = permission() === "granted" ? "granted" : await Notification.requestPermission();
  if (answer !== "granted") return "blocked";
  const reg = await registration();
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
  const json = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } };
  const r = await fetch(`/api/learners/${learnerId}/reminders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: json.endpoint, p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" }),
  });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { detail?: string }).detail ?? "Couldn't turn reminders on.");
  return "on";
}

/** Turn reminders off on this device: the API forgets it and the browser drops the subscription. */
export async function turnOff(learnerId: string | null): Promise<void> {
  const reg = pushSupport() === "ok" ? await navigator.serviceWorker.getRegistration("/") : undefined;
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  if (learnerId) {
    await fetch(`/api/learners/${learnerId}/reminders/off`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => undefined);
  }
  await sub.unsubscribe().catch(() => undefined);
}

/** Whether reminders are on for this device and this garden. */
export async function isOn(learnerId: string): Promise<boolean> {
  const endpoint = await currentEndpoint();
  if (!endpoint) return false;
  const r = await fetch(`/api/learners/${learnerId}/reminders?endpoint=${encodeURIComponent(endpoint)}`, { cache: "no-store" });
  return r.ok && ((await r.json()) as { on: boolean }).on;
}
