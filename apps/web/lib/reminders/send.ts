/**
 * Sends the daily reminders (design-system "Bringing learners back", 2026-12-23). Server only.
 *
 * Each reminder is an empty Web Push message signed with VAPID (RFC 8292), so no payload encryption and no
 * extra library are needed: the service worker shows fixed words. Node's own crypto signs the ES256 token.
 */
import { createPrivateKey, sign } from "node:crypto";

export type Device = { id: number; endpoint: string };
export type Vapid = { publicKey: string; privateKey: string; subject: string };

const b64url = (b: Buffer) => b.toString("base64url");

/** A VAPID token for one push service (RFC 8292): ES256 over {aud, exp, sub}. */
export function vapidToken(endpoint: string, vapid: Vapid, nowSeconds = Math.floor(Date.now() / 1000)): string {
  const pub = Buffer.from(vapid.publicKey, "base64url");
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("VAPID public key must be an uncompressed P-256 point.");
  const key = createPrivateKey({
    format: "jwk",
    key: { kty: "EC", crv: "P-256", d: vapid.privateKey, x: b64url(pub.subarray(1, 33)), y: b64url(pub.subarray(33)) },
  });
  const header = b64url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64url(Buffer.from(JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSeconds + 12 * 3600, sub: vapid.subject })));
  const signature = sign("sha256", Buffer.from(`${header}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `${header}.${claims}.${b64url(signature)}`;
}

/** Send one empty push. "gone" means the push service no longer knows this device. */
export async function push(device: Device, vapid: Vapid, fetcher: typeof fetch = fetch): Promise<"sent" | "gone" | "failed"> {
  try {
    const r = await fetcher(device.endpoint, {
      method: "POST",
      headers: {
        TTL: String(12 * 3600),
        Urgency: "normal",
        Authorization: `vapid t=${vapidToken(device.endpoint, vapid)}, k=${vapid.publicKey}`,
        "Content-Length": "0",
      },
    });
    if (r.status === 404 || r.status === 410) return "gone";
    return r.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

/** One daily run: ask the API which devices are due, push to each, report what happened. */
export async function runReminders(opts: { api: string; secret: string; vapid: Vapid; fetcher?: typeof fetch }) {
  const fetcher = opts.fetcher ?? fetch;
  const headers = { "X-Reminder-Secret": opts.secret, "Content-Type": "application/json" };
  const listed = await fetcher(`${opts.api}/api/internal/reminders`, { headers, cache: "no-store" });
  if (!listed.ok) throw new Error(`Reminder list failed: ${listed.status}`);
  const { devices } = (await listed.json()) as { devices: Device[] };
  const sent: number[] = [];
  const gone: number[] = [];
  for (const d of devices) {
    const result = await push(d, opts.vapid, fetcher);
    if (result === "sent") sent.push(d.id);
    if (result === "gone") gone.push(d.id);
  }
  await fetcher(`${opts.api}/api/internal/reminders/sent`, { method: "POST", headers, body: JSON.stringify({ sent, gone }) });
  return { devices: devices.length, sent: sent.length, gone: gone.length };
}
