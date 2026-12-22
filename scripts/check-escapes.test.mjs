import assert from "node:assert/strict";
import { test } from "node:test";
import { checkEscapes, logRows } from "./check-escapes.mjs";

const log = (row) => `# Escape log\n\n## Log\n\n| ID | Date | What the founder found | Layer that should have caught it | Why it slipped | Guard left behind | Fix |\n| --- | --- | --- | --- | --- | --- | --- |\n${row}\n`;
const all = () => true;

test("a row with a layer, a reason and an existing guard passes", () => {
  const md = log("| E-1 | 2026-12-22 | Notices repeat. | sequence | No test toggled twice. | `apps/web/e2e/sequences.spec.ts` | PR 24 |");
  assert.equal(logRows(md).length, 1);
  assert.deepEqual(checkEscapes(md, all), []);
});

test("a fix without a guard, or with a guard that is not there, fails", () => {
  assert.match(checkEscapes(log("| E-1 | 2026-12-22 | x | sequence | y | will add one | PR |"), all).join("\n"), /has no guard/);
  const missing = checkEscapes(log("| E-1 | 2026-12-22 | x | sequence | y | `no/such.test.ts` | PR |"), () => false);
  assert.match(missing.join("\n"), /does not exist: no\/such\.test\.ts/);
});

test("an unknown layer, a bad ID and a missing reason are named", () => {
  const problems = checkEscapes(log("| 1 | today | x | luck |  | `a.md` | PR |"), all).join("\n");
  assert.match(problems, /unique ID/);
  assert.match(problems, /needs a date/);
  assert.match(problems, /layer "luck"/);
  assert.match(problems, /reason it slipped/);
});

test("a guard can point inside a file", () => {
  const md = log("| E-2 | 2026-12-22 | x | unit | y | `apps/api/tests/test_coach.py::test_toggle` | PR |");
  assert.deepEqual(checkEscapes(md, (p) => p === "apps/api/tests/test_coach.py"), []);
});

test("an empty log is fine; a missing table is not", () => {
  assert.deepEqual(checkEscapes(log("").replace(/\n\n$/, "\n"), all), []);
  assert.match(checkEscapes("# Escape log\n\n## Log\n\nNothing yet.\n", all).join("\n"), /no table/);
});
