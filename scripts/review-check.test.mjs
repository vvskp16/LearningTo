import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDesign, checkReview } from "./review-check.mjs";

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

const score = (quality, originality, craft, fn) => ({
  quality: { score: quality, why: "one mood across the page" },
  originality: { score: originality, why: "not a template layout" },
  craft: { score: craft, why: "aligned to the grid" },
  function: { score: fn, why: "first action found in five seconds" },
  calibration: "CAL-1, CAL-2, CAL-3",
});

test("a full visual review needs a design score", () => {
  const review = {
    reviewer: { id: "rev", role: "visual-reviewer" },
    walkthrough: { status: "passed", evidence: "review.md" },
    live: { source: "ci-recording", evidence: "break/learn-help-1440.webm" },
    findings: [],
  };
  assert.match(checkReview(review).join("\n"), /needs a design score/);
  review.design = score(4, 4, 4, 4);
  assert.deepEqual(checkReview(review), []);
});

test("design below the floor or the weighted bar fails, and a passing follow-up score clears it", () => {
  assert.match(checkDesign(score(4, 2, 5, 5)).join("\n"), /originality scored 2/);
  assert.match(checkDesign(score(3, 3, 4, 4)).join("\n"), /below the bar of 3.5/);
  const review = {
    reviewer: { id: "rev", role: "visual-reviewer" },
    walkthrough: { status: "passed", evidence: "review.md" },
    live: { source: "local-browser", evidence: "trace.zip" },
    findings: [],
    design: score(3, 3, 3, 3),
  };
  assert.notDeepEqual(checkReview(review), []);
  const followup = { walkthrough: { status: "passed", evidence: "retest.md" }, dispositions: [], design: score(4, 4, 3, 4) };
  assert.deepEqual(checkReview(review, followup), []);
});

test("scores must be whole numbers with reasons and named calibration examples", () => {
  const design = score(4, 4, 4, 4);
  design.craft = { score: 4.5, why: "" };
  delete design.calibration;
  const problems = checkDesign(design).join("\n");
  assert.match(problems, /craft needs a whole-number score/);
  assert.match(problems, /calibration examples/);
});

test("a review of the running UI from stills alone is blocked, not passed", () => {
  const review = {
    reviewer: { id: "rev", role: "visual-reviewer" },
    walkthrough: { status: "passed", evidence: "review.md" },
    findings: [],
    design: score(4, 4, 4, 4),
  };
  assert.match(checkReview(review).join("\n"), /live browser run or recorded video/);
  assert.deepEqual(checkReview({ ...review, walkthrough: { status: "blocked", evidence: "no browser" } }).filter((p) => /live/.test(p)), []);
  assert.match(checkReview({ ...review, live: { source: "screenshots", evidence: "a.png" } }).join("\n"), /live browser run/);
  assert.deepEqual(checkReview({ ...review, live: { source: "preview", evidence: "trace.zip" } }), []);
});

test("a Major raised in a follow-up stays open until it records a fix with evidence", () => {
  const review = { verification: { status: "passed", evidence: "log" }, findings: [] };
  const followup = { verification: { status: "passed", evidence: "log" }, dispositions: [], newFindings: [{ id: "QL-8", severity: "major" }] };
  assert.match(checkReview(review, followup).join("\n"), /QL-8 \(major, raised in the follow-up\)/);
  followup.newFindings[0] = { id: "QL-8", severity: "major", status: "fixed", evidence: "test.log" };
  assert.deepEqual(checkReview(review, followup), []);
  assert.deepEqual(checkReview(review, { ...followup, newFindings: [{ id: "QL-9", severity: "minor" }] }), []);
});
