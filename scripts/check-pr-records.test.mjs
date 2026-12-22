import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPullRequest, recordFolders } from "./check-pr-records.mjs";

const passingReview = { verification: { status: "passed", evidence: "checks.log" }, findings: [] };
const reader = (records) => (folder, name) => records[`${folder}/${name}`];

test("a change with no UI files needs no record", () => {
  assert.deepEqual(checkPullRequest(["apps/api/learningto_api/main.py"], "", reader({})), []);
});

test("a UI change needs a passing record or a stated reason to skip", () => {
  const files = ["apps/web/components/coach/Coach.tsx"];
  assert.match(checkPullRequest(files, "", reader({})).join("\n"), /changes learner-facing UI/);
  assert.match(checkPullRequest(files, "Review: skip", reader({})).join("\n"), /changes learner-facing UI/);
  assert.deepEqual(checkPullRequest(files, "Summary\n\nReview: skip - renames a prop, no visual effect", reader({})), []);
  const withRecord = [...files, ".reviews/coach-copy/review.json"];
  assert.deepEqual(checkPullRequest(withRecord, "", reader({ ".reviews/coach-copy/review.json": passingReview })), []);
});

test("a failing record in the pull request fails it, even with a skip line", () => {
  const files = [".reviews/x/review.json"];
  const failing = { walkthrough: { status: "failed", evidence: "r.md" }, findings: [] };
  const problems = checkPullRequest(files, "Review: skip - none", reader({ ".reviews/x/review.json": failing }));
  assert.match(problems.join("\n"), /\.reviews\/x: The primary outcome still needs passing verification/);
});

test("record folders are the first two path parts", () => {
  assert.deepEqual(recordFolders([".reviews/a/review.json", ".reviews/a/followup.json", ".reviews/b/plan.json", "x"]), [".reviews/a", ".reviews/b"]);
});
