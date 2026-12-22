import assert from "node:assert/strict";
import { test } from "node:test";
import { JOURNEYS, repeatedLines } from "./ui-journeys.mjs";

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
