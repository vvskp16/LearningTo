import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const garden = vi.fn();
const claimKey = vi.fn();
const confirm = vi.fn();
vi.mock("./client", async (actual) => ({
  ...(await actual<typeof import("./client")>()),
  api: { garden: (id: string) => garden(id), claimKey: (id: string, key: string) => claimKey(id, key) },
}));

const { ApiError } = await import("./client");
const { claimFor, forgetLearner, isBorrowed, isMissingLearner, savedLearner, startingLearner } = await import("./learner");

const KEY = "learningto.learner";
const X = "a".repeat(32);
const Y = "b".repeat(32);

function browser(href: string) {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  const location = { href };
  vi.stubGlobal("window", {
    location,
    confirm,
    dispatchEvent: () => true,
    history: { state: null, replaceState: (_s: unknown, _t: string, url: URL) => void (location.href = String(url)) },
  });
  return store;
}

beforeEach(() => {
  garden.mockReset();
  claimKey.mockReset().mockResolvedValue({ kept: false });
  confirm.mockReset().mockReturnValue(true);
});
afterEach(() => {
  forgetLearner();
  vi.unstubAllGlobals();
});

describe("savedLearner", () => {
  it("returns a well-formed saved id", () => {
    const store = browser("https://example.test/");
    store.set(KEY, X);
    expect(savedLearner()).toBe(X);
  });
  it("drops a malformed saved id so a new garden starts instead of a 422", () => {
    const store = browser("https://example.test/");
    store.set(KEY, "bogus-id");
    expect(savedLearner()).toBeNull();
    expect(store.has(KEY)).toBe(false);
  });
  it("is empty when nothing is saved", () => {
    browser("https://example.test/");
    expect(savedLearner()).toBeNull();
  });
});

describe("startingLearner", () => {
  it("adopts a garden link once, and stops adopting it after recovery", async () => {
    const store = browser(`https://example.test/?garden=${X}`);
    garden.mockResolvedValue({});
    expect(await startingLearner()).toBe(X);
    expect(window.location.href).toBe("https://example.test/");
    expect(store.get(KEY)).toBe(X);

    // X vanishes; recovery forgets it and a new learner Y is saved.
    forgetLearner();
    store.set(KEY, Y);
    expect(await startingLearner()).toBe(Y);
    expect(garden).toHaveBeenCalledTimes(1);
  });
  it("reads a saved id, ignoring a malformed one", async () => {
    const store = browser("https://example.test/");
    store.set(KEY, "bogus-id");
    expect(await startingLearner()).toBeNull();
    expect(store.has(KEY)).toBe(false);
    store.set(KEY, Y);
    expect(await startingLearner()).toBe(Y);
  });
});

describe("a garden link", () => {
  it("asks first, and a no keeps the garden here", async () => {
    const store = browser(`https://example.test/?garden=${X}`);
    store.set(KEY, Y);
    garden.mockResolvedValue({});
    confirm.mockReturnValue(false);
    expect(await startingLearner()).toBe(Y);
    expect(store.get(KEY)).toBe(Y);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe("https://example.test/");
  });
  it("asks nothing for the garden already here", async () => {
    browser(`https://example.test/?garden=${X}`).set(KEY, X);
    garden.mockResolvedValue({});
    expect(await startingLearner()).toBe(X);
    expect(confirm).not.toHaveBeenCalled();
  });
  it("asks nothing for a dead link", async () => {
    browser(`https://example.test/?garden=${X}`).set(KEY, Y);
    garden.mockRejectedValue(new ApiError("No such learner.", 404, null));
    vi.stubGlobal("sessionStorage", { setItem: () => undefined, getItem: () => null, removeItem: () => undefined });
    expect(await startingLearner()).toBe(Y);
    expect(confirm).not.toHaveBeenCalled();
  });
  it("claims the garden here before a link replaces it", async () => {
    browser(`https://example.test/?garden=${X}`).set(KEY, Y);
    garden.mockResolvedValue({});
    claimKey.mockResolvedValue({ kept: true });
    expect(await startingLearner()).toBe(X);
    expect(claimFor(Y)).not.toBeNull();
  });
  it("marks an opened garden as borrowed, so it is never claimed", async () => {
    browser(`https://example.test/?garden=${X}`);
    garden.mockResolvedValue({});
    await startingLearner();
    expect(isBorrowed(X)).toBe(true);
    expect(await startingLearner()).toBe(X);
    expect(claimKey).not.toHaveBeenCalled();
  });
  it("claims an older garden this browser already keeps", async () => {
    browser("https://example.test/").set(KEY, Y);
    claimKey.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ kept: true });
    await startingLearner();
    const sent = claimFor(Y); // kept before the reply, which was lost
    expect(sent).toMatch(/^[0-9a-f]{64}$/);
    await startingLearner();
    await vi.waitFor(() => expect(claimKey).toHaveBeenLastCalledWith(Y, sent));
    expect(claimFor(Y)).toBe(sent);
  });
});

describe("isMissingLearner", () => {
  beforeEach(() => {
    browser("https://example.test/").set(KEY, X);
  });
  it("recovers when the API says the learner does not exist", () => {
    expect(isMissingLearner(new ApiError("No such learner.", 404, null))).toBe(true);
    expect(isMissingLearner(new ApiError("No such learner.", 404, "learner-not-found"))).toBe(true);
  });
  it("keeps the learner on a plain route 404 or another 404 from the API", () => {
    expect(isMissingLearner(new ApiError("Not Found", 404, null))).toBe(false);
    expect(isMissingLearner(new ApiError("No such concept.", 404, "concept-not-found"))).toBe(false);
    expect(isMissingLearner(new ApiError("No such item.", 404, "item-not-found"))).toBe(false);
  });
  it("treats a 422 as a missing learner only when the id kept here is malformed", () => {
    const unprocessable = new ApiError("Unprocessable Content", 422, null);
    expect(isMissingLearner(unprocessable)).toBe(false);
    localStorage.setItem(KEY, "bogus-id");
    expect(isMissingLearner(unprocessable)).toBe(true);
  });
  it("ignores other errors", () => {
    expect(isMissingLearner(new Error("No such learner."))).toBe(false);
    expect(isMissingLearner(new ApiError("Can't reach the garden server.", 0, "offline"))).toBe(false);
  });
});
