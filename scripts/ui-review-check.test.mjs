import assert from "node:assert/strict";
import { test } from "node:test";
import { checkReview } from "./ui-review-check.mjs";

const passed = { status: "passed", evidence: "walkthrough.md" };
const major = { id: "UX-1", severity: "major" };
const minor = { id: "UX-2", severity: "minor" };

test("a passing walkthrough with only minor findings can close", () => {
  assert.deepEqual(checkReview({ walkthrough: passed, findings: [minor] }), []);
});

test("a missing disposition or a fix without evidence keeps a major open", () => {
  const review = { walkthrough: passed, findings: [major] };
  for (const followup of [undefined, { dispositions: [{ id: "UX-1", status: "fixed" }] }]) {
    assert.match(checkReview(review, followup).join("\n"), /UX-1 \(major\)/);
  }
});

test("closing a finding still requires a passing rerun of a failed task", () => {
  const review = { walkthrough: { status: "failed", evidence: "before.png" }, findings: [major] };
  const dispositions = [{ id: "UX-1", status: "fixed", evidence: "retest.md#ux-1" }];
  assert.match(checkReview(review, { dispositions }).join("\n"), /passing verification/);
  assert.deepEqual(checkReview(review, { walkthrough: passed, dispositions }), []);
});

test("a confirmed withdrawal can close an issue, and a mismatched ID cannot", () => {
  const review = { walkthrough: passed, findings: [{ ...major, severity: "blocker" }] };
  const disposition = { id: "UX-1", status: "withdrawn", evidence: "retest.md#ux-1" };
  assert.deepEqual(checkReview(review, { dispositions: [disposition] }), []);
  assert.match(
    checkReview(review, { dispositions: [{ ...disposition, id: "UX-9" }] }).join("\n"),
    /UX-9 is not an ID/,
  );
});
