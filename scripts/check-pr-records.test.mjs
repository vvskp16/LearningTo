import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPullRequest, recordFolders } from "./check-pr-records.mjs";
import { isLegacy } from "./review-check.mjs";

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

const catalogPlan = {
  goal: "Help never repeats.", success: "Toggling help leaves one line.", depth: "substantive",
  lead: { id: "lead", skills: [".agents/skills/web-engineering/SKILL.md"] },
  reviewRole: "breaker", behaviours: [{ id: "B1", check: "Toggle five times; one line." }],
  branches: [], noParallelWorkReason: "One screen.",
};
const stress = Object.fromEntries(["twice", "toggle-back", "back", "reload", "double-click", "slow-network"].map((k) => [k, "Nothing added"]));
const acceptance = {
  author: { id: "writer", role: "acceptance-writer" },
  scenarios: [{ id: "A1", given: "A learner on /learn", when: "They toggle help", then: "One line", stress }],
};
const live = { source: "ci-recording", evidence: "break/learn-help-1440.webm 3-9 s" };
const passed = (id) => ({ id, status: "passed", evidence: "video 3-9 s" });
const done = {
  plan: catalogPlan,
  handoff: { revision: "r2", leadEvidence: "e2e", results: [] },
  review: { reviewer: { id: "breaker-1", role: "breaker" }, revision: "r2", walkthrough: { status: "passed", evidence: "report.md" }, live, findings: [], behaviours: [passed("B1"), passed("A1")] },
};
const records = (extra = {}) => {
  const all = { ...done, ...extra };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v).map(([k, v]) => [`.reviews/t/${k}.json`, v]));
};
const ui = ["apps/web/components/coach/Coach.tsx", ".reviews/t/plan.json"];
const history = (acceptanceAt, productAt = 1) => ({
  added: new Set([".reviews/t/plan.json"]),
  firstCommit: (target) => (typeof target === "string" ? (target.endsWith("acceptance.json") ? acceptanceAt : 0) : productAt),
});

test("a new UI task needs acceptance scenarios from someone other than the lead, before the code", () => {
  assert.match(checkPullRequest(ui, "", reader(records()), history(-1)).join("\n"), /Add acceptance\.json/);
  assert.deepEqual(checkPullRequest(ui, "", reader(records({ acceptance })), history(0)), []);
  assert.match(checkPullRequest(ui, "", reader(records({ acceptance })), history(2)).join("\n"), /before the first product commit/);
  const byLead = { ...acceptance, author: { id: "lead", role: "acceptance-writer" } };
  assert.match(checkPullRequest(ui, "", reader(records({ acceptance: byLead })), history(0)).join("\n"), /lead cannot write its own/);
});

test("each scenario carries the stress set and a passing result", () => {
  const thin = { ...acceptance, scenarios: [{ ...acceptance.scenarios[0], stress: { ...stress, reload: "n/a" } }] };
  assert.match(checkPullRequest(ui, "", reader(records({ acceptance: thin })), history(0)).join("\n"), /reload is n\/a without a reason/);
  const unreviewed = { ...done.review, behaviours: [passed("B1")] };
  assert.match(checkPullRequest(ui, "", reader(records({ acceptance, review: unreviewed })), history(0)).join("\n"), /no result for behaviour A1/);
});

test("a breaker review with no live run is not a pass", () => {
  const stills = { ...done.review, live: undefined };
  assert.match(checkPullRequest(ui, "", reader(records({ acceptance, review: stills })), history(0)).join("\n"), /live browser run or recorded video/);
});

test("folders named as planned before the quality loop keep their old rules; every other folder gets the new ones", () => {
  const stills = { ...done.review, live: undefined };
  const at = (folder) => {
    const recs = Object.fromEntries(Object.entries(records({ review: stills })).map(([k, v]) => [k.replace(".reviews/t", folder), v]));
    const files = ["apps/web/components/coach/Coach.tsx", `${folder}/plan.json`];
    return checkPullRequest(files, "", reader(recs), { added: new Set([`${folder}/plan.json`]), firstCommit: () => 0 });
  };
  assert.deepEqual(at(".reviews/app-shell"), []);
  const fresh = at(".reviews/new-task").join("\n");
  assert.match(fresh, /Add acceptance\.json/);
});

test("the standalone review check applies the same list by path", () => {
  assert.equal(isLegacy(".reviews/app-shell/review.json"), true);
  assert.equal(isLegacy("/repo/.reviews/recall-nudges/"), true);
  assert.equal(isLegacy(".reviews/quality-loop/review.json"), false);
  assert.equal(isLegacy("review.json"), false);
});

test("n/a needs a reason in words", () => {
  const with_ = (reload) => ({ ...acceptance, scenarios: [{ ...acceptance.scenarios[0], stress: { ...stress, reload } }] });
  const check = (reload) => checkPullRequest(ui, "", reader(records({ acceptance: with_(reload) })), history(0)).join("\n");
  assert.equal(check("n/a: no page to leave"), "");
  assert.match(check("not applicable"), /reload is n\/a without a reason/);
  assert.match(check("n/a -"), /reload is n\/a without a reason/);
});
