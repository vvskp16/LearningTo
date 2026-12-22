import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkBuild, checkHandoff, checkPlan } from "./agent-workflow.mjs";

const catalog = JSON.parse(readFileSync(new URL("../.agents/roles.json", import.meta.url), "utf8"));
const apiSkill = catalog["backend-engineer"].skills[0];
const plan = {
  goal: "Preserve a goal after a retry.",
  success: "Retry creates one saved turn.",
  depth: "substantive",
  lead: { id: "lead", skills: [apiSkill] },
  reviewRole: "independent-reviewer",
  behaviours: [{ id: "B1", check: "Retrying the same request leaves one saved turn." }],
  branches: [{
    id: "api", role: "backend-engineer", task: "Trace idempotency",
    deliverable: "Retry contract and evidence", boundary: "Read-only",
  }],
};
const reviewer = { id: "reviewer", role: "independent-reviewer" };
const handoff = {
  revision: "v2",
  leadEvidence: "tests.md",
  results: [{ id: "api", agent: "api-worker", evidence: "api.md" }],
};
const review = {
  reviewer, revision: "v2", verification: { status: "passed", evidence: "test.log" }, findings: [],
  behaviours: [{ id: "B1", status: "passed", evidence: "test.log#retry" }],
};

test("the role catalog resolves to both host registrations and its shared skills", () => {
  for (const [name, role] of Object.entries(catalog)) {
    const codex = readFileSync(new URL(`../.codex/agents/${name}.toml`, import.meta.url), "utf8");
    const claude = readFileSync(new URL(`../.claude/agents/${name}.md`, import.meta.url), "utf8");
    assert.ok(codex.includes(`name = "${name}"`));
    assert.ok(codex.includes(`.claude/agents/${name}.md`));
    assert.ok(claude.includes(`name: ${name}\n`));
    assert.ok(role.skills.length > 0);
    for (const path of [...role.skills, ...(role.optionalSkills ?? [])]) {
      assert.match(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"), /^---\nname: .+/);
      assert.ok(codex.includes(path), `${name}.toml must name ${path}`);
      const [folder, file] = path.split("/").slice(-2);
      assert.ok(claude.includes(`${folder}/${file}`), `${name}.md must link ${path}`);
    }
  }
});

test("the lead needs each assigned specialist's skill and cannot use a reviewer as a writer", () => {
  assert.deepEqual(checkPlan(plan), []);
  const ungrounded = { ...plan, lead: { id: "lead", skills: [catalog["frontend-engineer"].skills[0]] } };
  assert.match(checkPlan(ungrounded).join("\n"), /lead must load/);
  const wrongRole = { ...plan, branches: [{ ...plan.branches[0], role: plan.reviewRole }] };
  assert.match(checkPlan(wrongRole).join("\n"), /needs a specialist role/);
});

test("the lead needs a specialist's required skills and may skip its optional ones", () => {
  const branches = [{ ...plan.branches[0], role: "frontend-engineer" }];
  const { skills, optionalSkills } = catalog["frontend-engineer"];
  assert.ok(optionalSkills.length > 0);
  assert.deepEqual(checkPlan({ ...plan, branches, lead: { id: "lead", skills } }), []);
  const problems = checkPlan({ ...plan, branches, lead: { id: "lead", skills: optionalSkills } }).join("\n");
  for (const skill of skills) assert.ok(problems.includes(skill));
});

test("a deliberate serial task can record why it has no independent branch", () => {
  assert.match(checkPlan({ ...plan, branches: [] }).join("\n"), /no independent specialist branch/);
  assert.deepEqual(checkPlan({ ...plan, branches: [], noParallelWorkReason: "The fix needs the reproducible error first." }), []);
});

test("consequential work requires an independent preliminary review", () => {
  const consequential = { ...plan, depth: "consequential" };
  assert.match(checkBuild(consequential).join("\n"), /riskiest assumption/);
  const early = { reviewer, status: "proceed", assumption: "Client sends idempotency key.", evidence: "early.md" };
  assert.deepEqual(checkBuild(consequential, early), []);
  assert.match(checkBuild(consequential, { ...early, reviewer: { ...reviewer, id: "lead" } }).join("\n"), /separate review/);
});

test("handoff checks every planned result and confirms the verdict is on the final revision", () => {
  assert.deepEqual(checkHandoff(plan, { handoff, review }), []);
  const missing = checkHandoff(plan, { handoff: { ...handoff, results: [] }, review });
  assert.match(missing.join("\n"), /Missing specialist result for api/);
  const stale = checkHandoff(plan, { handoff, review: { ...review, revision: "v1" } });
  assert.match(stale.join("\n"), /final review must refer to the handoff revision/);
  const selfReview = checkHandoff(plan, { handoff, review: { ...review, reviewer: { ...reviewer, id: "api-worker" } } });
  assert.match(selfReview.join("\n"), /separate from the lead and specialists/);
});

test("a reviewed fix supersedes the prior revision and must close the original finding", () => {
  const before = { ...review, revision: "v1", findings: [{ id: "API-1", severity: "major" }] };
  const followup = {
    ...review, verification: { status: "passed", evidence: "v2-retest.log" },
    dispositions: [{ id: "API-1", status: "fixed", evidence: "retest.log" }],
  };
  assert.deepEqual(checkHandoff(plan, { handoff, review: before, followup }), []);
  const unfinished = checkHandoff(plan, { handoff, review: before, followup: { ...followup, dispositions: [] } });
  assert.match(unfinished.join("\n"), /API-1 \(major\)/);
});


test("a revision change cannot inherit a passing check from an earlier revision", () => {
  const before = { ...review, revision: "v1" };
  const followup = { reviewer, revision: "v2", dispositions: [] };
  const problems = checkHandoff(plan, { handoff, review: before, followup });
  assert.match(problems.join("\n"), /different revision needs its own passing verification/);
});

test("a plan lists testable behaviours, and the final review passes each one", () => {
  assert.match(checkPlan({ ...plan, behaviours: [] }).join("\n"), /testable behaviours/);
  assert.match(checkPlan({ ...plan, behaviours: [{ id: "B1" }] }).join("\n"), /unique ID and a check/);
  const failing = { ...review, behaviours: [{ id: "B1", status: "failed", evidence: "test.log" }] };
  assert.match(checkHandoff(plan, { handoff, review: failing }).join("\n"), /B1 needs a passing result/);
  const missing = { ...review, behaviours: [] };
  assert.match(checkHandoff(plan, { handoff, review: missing }).join("\n"), /no result for behaviour B1/);
});

test("specialists are read-only unless one branch names its paths and worktree", () => {
  const writer = { ...plan.branches[0], id: "api-write", boundary: "Write apps/api" };
  assert.match(checkPlan({ ...plan, branches: [writer] }).join("\n"), /paths it owns and its own worktree/);
  const owned = { ...writer, paths: ["apps/api/"], worktree: "../lt-api" };
  assert.deepEqual(checkPlan({ ...plan, branches: [owned] }), []);
  const second = { ...owned, id: "api-write-2" };
  assert.match(checkPlan({ ...plan, branches: [owned, second] }).join("\n"), /Only one specialist branch may write/);
});
