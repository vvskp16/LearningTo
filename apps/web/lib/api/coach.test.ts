import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./client";
import { sendToCoach } from "./coach";

const empty = { session_id: "s", now: "2026-12-21T10:00:00Z", concept: null, support: null, turns: [], live: null, moves: [] };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const keys = (mock: ReturnType<typeof vi.fn>) => mock.mock.calls.map(([, init]) => (init as RequestInit & { headers: Record<string, string> }).headers["Idempotency-Key"]);

afterEach(() => vi.unstubAllGlobals());

describe("sendToCoach", () => {
  it("retries a dropped request once with the same key, so nothing is recorded twice", async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError("network")).mockResolvedValueOnce(reply(empty));
    vi.stubGlobal("fetch", fetch);
    await expect(sendToCoach("l", { operation: "say", text: "hint" }, "k1")).resolves.toMatchObject({ session_id: "s" });
    expect(keys(fetch)).toEqual(["k1", "k1"]);
  });

  it("does not retry a refusal", async () => {
    const fetch = vi.fn().mockResolvedValue(reply({ detail: "Answer the check first.", code: "check-open" }, 409));
    vi.stubGlobal("fetch", fetch);
    await expect(sendToCoach("l", { operation: "move", move: "next" }, "k2")).rejects.toBeInstanceOf(ApiError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("says the chat is missing when the server has no such address", async () => {
    const fetch = vi.fn().mockResolvedValue(reply({ detail: "Not Found" }, 404));
    vi.stubGlobal("fetch", fetch);
    await expect(sendToCoach("l", { operation: "open", conceptId: null }, "k4")).rejects.toMatchObject({ code: "coach-missing" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("refuses a turn it can't show instead of dropping it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ ...empty, turns: [{ id: 1, role: "coach", kind: "surprise" }] })));
    await expect(sendToCoach("l", { operation: "open", conceptId: null }, "k3")).rejects.toMatchObject({ code: "invalid-coach" });
  });
});
