import assert from "node:assert/strict";
import { test } from "node:test";
import { checkReview } from "./review-check.mjs";

test("accepts a verified non-UI deliverable with no serious findings", () => {
  const review = { verification: { status: "passed", evidence: "source-check.md" }, findings: [] };
  assert.deepEqual(checkReview(review), []);
});

test("a blocked migration review needs a rerun and a confirmed disposition", () => {
  const review = {
    verification: { status: "blocked", evidence: "dry-run.log" },
    findings: [{ id: "DATA-1", severity: "blocker" }],
  };
  const followup = { verification: { status: "passed", evidence: "rerun.log" }, dispositions: [] };
  assert.match(checkReview(review, followup).join("\n"), /DATA-1 \(blocker\)/);
  followup.dispositions.push({ id: "DATA-1", status: "fixed", evidence: "reviewer-rerun.md" });
  assert.deepEqual(checkReview(review, followup), []);
});

test("does not accept conflicting verification fields", () => {
  const review = {
    verification: { status: "passed", evidence: "checks.log" },
    walkthrough: { status: "failed", evidence: "error.log" },
    findings: [],
  };
  assert.match(checkReview(review).join("\n"), /either verification or walkthrough/);
});
