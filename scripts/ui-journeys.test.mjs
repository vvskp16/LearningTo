import assert from "node:assert/strict";
import { test } from "node:test";
import { FIXED, JOURNEYS, repeatedLines, stackedNotices } from "./ui-journeys.mjs";

test("a line said twice in a row is found, once per repeat", () => {
  assert.deepEqual(repeatedLines(["a", "b", "c"]), []);
  const found = repeatedLines(["a", "The next one comes with no help.", "The next one comes with no help.", "b"]);
  assert.equal(found.length, 1);
  assert.match(found[0], /^line 3 repeats line 2/);
  assert.deepEqual(repeatedLines(["", ""]), []);
});

test("every journey has a unique id, a reason and named steps", () => {
  const ids = new Set();
  for (const journey of JOURNEYS) {
    assert.ok(!ids.has(journey.id), journey.id);
    ids.add(journey.id);
    assert.ok(journey.title && journey.why, journey.id);
    for (const step of journey.steps) assert.ok(step.name && typeof step.run === "function", `${journey.id}: ${step.name}`);
  }
});

test("notices piling up are found even when each says something different (escape E-1)", () => {
  // What the coach said before the fix, after five help changes with no problem open.
  const before = [
    "Solved on your own",
    "The next one comes with an example worked out first.",
    "The next one starts with the key idea.",
    "The next one comes with an example worked out first.",
    "The next one starts with the key idea.",
    "The next one comes with no help. You can still ask for it.",
  ];
  assert.deepEqual(repeatedLines(before), []);
  assert.match(stackedNotices(before)[0], /^5 help notices/);
  assert.deepEqual(stackedNotices(["Solved on your own", "The next one comes with no help. You can still ask for it."]), []);
});

test("the chat journey's guard knows the coach's fixed lines, and not its replies (review F4)", () => {
  assert.ok(FIXED.test("I don't have an answer to that in this lesson. The key idea is above."));
  assert.ok(FIXED.test("I didn't follow that. You can answer the problem, ask for a hint."));
  assert.ok(FIXED.test("I may not have an answer to exactly that."));
  assert.ok(!FIXED.test("Okay. Have a go at this one when you're ready."));
  assert.ok(JOURNEYS.some((j) => j.id === "learn-chat"));
});
