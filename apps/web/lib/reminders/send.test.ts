import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { describe, expect, it } from "vitest";
import { push, runReminders, vapidToken, type Vapid } from "./send";

function keys(): Vapid {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = privateKey.export({ format: "jwk" });
  const pub = publicKey.export({ format: "jwk" });
  const raw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x!, "base64url"), Buffer.from(pub.y!, "base64url")]);
  return { privateKey: jwk.d!, publicKey: raw.toString("base64url"), subject: "https://learningto.vercel.app" };
}

describe("VAPID", () => {
  it("signs a token the push service can verify, for that service only", () => {
    const vapid = keys();
    const token = vapidToken("https://fcm.googleapis.com/fcm/send/abc", vapid, 1_000);
    const [h, c, s] = token.split(".");
    const claims = JSON.parse(Buffer.from(c, "base64url").toString());
    expect(claims).toEqual({ aud: "https://fcm.googleapis.com", exp: 1_000 + 12 * 3600, sub: vapid.subject });
    const pub = Buffer.from(vapid.publicKey, "base64url");
    const key = createPublicKey({
      format: "jwk",
      key: { kty: "EC", crv: "P-256", x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33).toString("base64url") },
    });
    expect(verify("sha256", Buffer.from(`${h}.${c}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"))).toBe(true);
  });

  it("sends an empty push and reads a gone device", async () => {
    const vapid = keys();
    const seen: RequestInit[] = [];
    const reply = (status: number) => (async (_url: unknown, init?: RequestInit) => {
      seen.push(init!);
      return new Response(null, { status });
    }) as typeof fetch;
    expect(await push({ id: 1, endpoint: "https://push.example/a" }, vapid, reply(201))).toBe("sent");
    expect(await push({ id: 1, endpoint: "https://push.example/a" }, vapid, reply(410))).toBe("gone");
    expect(seen[0].body).toBeUndefined(); // nothing about the learner travels in a reminder
    expect(String((seen[0].headers as Record<string, string>).Authorization)).toMatch(/^vapid t=.+, k=/);
  });
});

describe("the daily run", () => {
  it("pushes to each due device and reports sent and gone ones", async () => {
    const calls: { url: string; body?: string }[] = [];
    const fetcher = (async (url: string | URL, init?: RequestInit) => {
      calls.push({ url: String(url), body: init?.body as string | undefined });
      if (String(url).endsWith("/api/internal/reminders")) {
        return Response.json({ devices: [{ id: 1, endpoint: "https://push.example/a" }, { id: 2, endpoint: "https://push.example/b" }] });
      }
      if (String(url) === "https://push.example/b") return new Response(null, { status: 404 });
      return new Response(null, { status: 201 });
    }) as typeof fetch;
    const result = await runReminders({ api: "https://api.example", secret: "s", vapid: keys(), fetcher });
    expect(result).toEqual({ devices: 2, sent: 1, gone: 1 });
    expect(JSON.parse(calls.at(-1)!.body!)).toEqual({ sent: [1], gone: [2] });
  });
});
