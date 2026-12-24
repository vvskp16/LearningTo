import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRubric, compile } from "./skill-compile.mjs";

const N = 10, ids = Array.from({ length: N + 1 }, (_, i) => `S${i}`);
const records = { ux: { standards: ids.map((id) => ({ id, kind: "research", url: `https://x.org/${id}` })) } };
const good = () => ({
  field: "UX", job: "review an app", notCovered: ["Taste."],
  criteria: ids.slice(0, N).map((s, i) => ({ id: `C${i}`, name: `Name ${i}`, do: "Press it twice.", pass: "One result.", fail: "Two results.", severity: "major", standards: [`ux/${s}`] })),
  antiPatterns: [{ mistake: "Judging stills.", instead: "Use the app.", standards: ["ux/S0"] }],
  decisions: [{ when: "sources differ", then: "favour the task", standards: ["ux/S1"] }],
  leftOut: [{ standards: [`ux/S${N}`], why: "About hiring." }],
});
const problems = (change) => { const r = good(); change?.(r); return checkRubric(r, records); };

test("a complete rubric passes and compiles with its sources", () => {
  assert.deepEqual(problems(), []);
  const page = compile(good(), records);
  for (const part of ["## At a glance", "### C0. Name 0 (Major)", "**Do:** Press it twice.", "[research](https://x.org/S0)", "- Taste."]) assert.ok(page.includes(part), part);
});
for (const [name, change, expected] of [
  ["an invented standard", (r) => { r.criteria[0].standards.push("ux/S99"); }, /C0: ux\/S99 is not in the research/],
  ["a criterion with no source", (r) => { r.criteria[2].standards = []; }, /C2: cites no standard/],
  ["a criterion with no fail", (r) => { r.criteria[1].fail = " "; }, /C1: "fail" is empty/],
  ["a standard dropped silently", (r) => { r.leftOut = []; }, /Dropped without a reason: ux\/S10/],
  ["a standard left out with no reason", (r) => { r.leftOut[0].why = ""; }, /leftOut 1: needs a reason/],
  ["a reused id", (r) => { r.criteria[1].id = "C0"; }, /C0: needs its own id/],
  ["an unknown severity", (r) => { r.criteria[0].severity = "huge"; }, /severity must be/],
  ["no stated limits", (r) => { r.notCovered = []; }, /notCovered is empty/],
  ["too few criteria", (r) => { r.criteria.length = 9; }, /9 criteria/],
]) test(`${name} is refused`, () => assert.ok(problems(change).some((p) => expected.test(p)), problems(change).join("\n")));
test("broken entries are refused, not a crash", () => assert.ok(checkRubric({ criteria: [null], leftOut: "x" }, { ux: null }).length > 0));
