// Check the records for a host-run workflow. The host dispatches agents and chooses when to run these checks.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { checkReview, isLegacy } from "./review-check.mjs";

const roles = JSON.parse(readFileSync(new URL("../.agents/roles.json", import.meta.url), "utf8"));
const present = (value) => typeof value === "string" && value.trim().length > 0;

export function checkPlan(plan) {
  const problems = [];
  if (!present(plan?.goal) || !present(plan?.success) || !present(plan?.lead?.id)) {
    problems.push("Record the goal, observable success condition, and lead ID.");
  }
  if (!["substantive", "consequential"].includes(plan?.depth)) {
    problems.push("Use substantive or consequential for a recorded workflow.");
  }
  const skills = plan?.lead?.skills;
  const knownSkills = new Set(Object.values(roles).flatMap((role) => [...role.skills, ...(role.optionalSkills ?? [])]));
  if (!Array.isArray(skills) || !skills.some((skill) => knownSkills.has(skill))) {
    problems.push("Record at least one shared domain skill used by the lead.");
  }
  if (roles[plan?.reviewRole]?.kind !== "reviewer") {
    problems.push("Choose a separate reviewer role from the role catalog.");
  }
  // Done is a list of testable behaviours agreed before building, each checked by the reviewer at handoff.
  const behaviours = Array.isArray(plan?.behaviours) ? plan.behaviours : [];
  if (!behaviours.length) {
    problems.push("List the testable behaviours that make the task done (behaviours: [{ id, check }]).");
  }
  const behaviourIds = new Set();
  for (const b of behaviours) {
    if (!present(b?.id) || behaviourIds.has(b.id) || !present(b.check)) {
      problems.push("Each behaviour needs a unique ID and a check someone else can run.");
      continue;
    }
    behaviourIds.add(b.id);
  }
  if (!Array.isArray(plan?.branches)) return [...problems, "Record a branches array."];
  if (!plan.branches.length && !present(plan.noParallelWorkReason)) {
    problems.push("Explain why this task has no independent specialist branch.");
  }

  const ids = new Set();
  const writers = [];
  for (const branch of plan.branches) {
    if (!present(branch?.id) || ids.has(branch.id) || !present(branch.task) || !present(branch.deliverable)) {
      problems.push("Each branch needs a unique ID, scoped task, and deliverable.");
      continue;
    }
    ids.add(branch.id);
    const role = roles[branch.role];
    if (role?.kind !== "specialist") {
      problems.push(`${branch.id} needs a specialist role from the role catalog.`);
      continue;
    }
    for (const skill of role.skills) {
      if (!Array.isArray(skills) || !skills.includes(skill)) {
        problems.push(`The lead must load ${skill} for ${branch.id}.`);
      }
    }
    if (!present(branch.boundary)) {
      problems.push(`${branch.id} needs a read-only or named write boundary.`);
    } else if (!/^read-only\b/i.test(branch.boundary.trim())) {
      // One writer: specialists read and advise. A branch that writes names its paths and its own worktree.
      writers.push(branch.id);
      if (!Array.isArray(branch.paths) || !branch.paths.length || !present(branch.worktree)) {
        problems.push(`${branch.id} writes, so it needs the paths it owns and its own worktree.`);
      }
    }
  }
  if (writers.length > 1) {
    problems.push(`Only one specialist branch may write at a time; ${writers.join(", ")} all write. Make the rest read-only.`);
  }
  return problems;
}

// Acceptance scenarios (.reviews/<task>/acceptance.json) are written before the build by someone other than the lead,
// and carry the stress set for anything a learner can press, toggle or revisit (.agents/skills/quality-loop/SKILL.md).
export { LEGACY_FOLDERS, isLegacy } from "./review-check.mjs";

export const STRESS = ["twice", "toggle-back", "back", "reload", "double-click", "slow-network"];

export function checkAcceptance(acceptance, plan) {
  const problems = [];
  if (!acceptance || typeof acceptance !== "object") return ["Add acceptance.json, written by the acceptance writer before the build."];
  if (acceptance.author?.role !== "acceptance-writer" || !present(acceptance.author?.id)) {
    problems.push("acceptance.json needs an author with role acceptance-writer.");
  } else if (acceptance.author.id === plan?.lead?.id) {
    problems.push("The lead cannot write its own acceptance scenarios.");
  }
  const scenarios = Array.isArray(acceptance.scenarios) ? acceptance.scenarios : [];
  if (!scenarios.length) problems.push("acceptance.json needs at least one scenario.");
  const ids = new Set();
  for (const s of scenarios) {
    if (!present(s?.id) || ids.has(s.id) || !present(s.given) || !present(s.when) || !present(s.then)) {
      problems.push("Each scenario needs a unique ID and given, when and then.");
      continue;
    }
    ids.add(s.id);
    for (const key of STRESS) {
      const entry = s.stress?.[key];
      if (!present(entry)) problems.push(`${s.id} needs a stress entry for ${key} (what must hold, or "n/a: <reason>").`);
      else if (/^(n\/a|not applicable)\b/i.test(entry.trim()) && !/^(n\/a|not applicable)\s*[:-]\s*\S.{2,}/i.test(entry.trim())) {
        problems.push(`${s.id}: ${key} is n/a without a reason.`);
      }
    }
  }
  return problems;
}

function reviewerMatches(reviewer, plan, authors = []) {
  return present(reviewer?.id) && reviewer.role === plan.reviewRole
    && reviewer.id !== plan.lead.id && !authors.includes(reviewer.id);
}

export function checkBuild(plan, early) {
  if (plan.depth !== "consequential") return [];
  if (!reviewerMatches(early?.reviewer, plan) || early.status !== "proceed"
      || !present(early.assumption) || !present(early.evidence)) {
    return ["Record a separate review of the riskiest assumption before proceeding with consequential work."];
  }
  return [];
}

export function checkHandoff(plan, { handoff, review, followup, acceptance }, { legacy = false } = {}) {
  const problems = [];
  if (!present(handoff?.revision) || !present(handoff.leadEvidence)) {
    problems.push("Record the deliverable revision and lead's verification evidence.");
  }
  const expected = new Set(plan.branches.map(({ id }) => id));
  const arrived = new Set();
  const authors = [];
  const results = Array.isArray(handoff?.results) ? handoff.results : [];
  if (!Array.isArray(handoff?.results)) problems.push("Record a results array for specialist handoffs.");
  for (const result of results) {
    if (!expected.has(result?.id) || arrived.has(result.id)) {
      problems.push("Each specialist result must match one distinct planned branch.");
      continue;
    }
    arrived.add(result.id);
    if (!present(result.agent) || result.agent === plan.lead.id || !present(result.evidence)) {
      problems.push(`${result.id} needs a separate specialist's result and evidence.`);
    }
    authors.push(result.agent);
  }
  for (const id of expected) {
    if (!arrived.has(id)) problems.push(`Missing specialist result for ${id}.`);
  }

  const latest = followup ?? review;
  if (!reviewerMatches(review?.reviewer, plan, authors) || !reviewerMatches(latest?.reviewer, plan, authors)) {
    problems.push("The reviewer must match the review role and be separate from the lead and specialists.");
  }
  if (!present(review?.revision)) problems.push("Record the revision inspected in the original review.");
  if (!present(latest?.revision) || latest.revision !== handoff?.revision) {
    problems.push("The final review must refer to the handoff revision.");
  }
  if (followup && followup.revision !== review?.revision) {
    const verified = followup.verification ?? followup.walkthrough;
    if (verified?.status !== "passed" || !present(verified.evidence)) {
      problems.push("A different revision needs its own passing verification and evidence.");
    }
  }
  // Every planned behaviour has a result from the reviewer on the final revision, and all of them passed.
  const checked = new Map();
  for (const record of [review, followup]) {
    for (const r of Array.isArray(record?.behaviours) ? record.behaviours : []) if (present(r?.id)) checked.set(r.id, r);
  }
  const scenarios = Array.isArray(acceptance?.scenarios) ? acceptance.scenarios : [];
  for (const b of [...(Array.isArray(plan.behaviours) ? plan.behaviours : []), ...scenarios]) {
    const r = checked.get(b.id);
    if (!r) problems.push(`The review has no result for behaviour ${b.id}.`);
    else if (r.status !== "passed" || !present(r.evidence)) problems.push(`Behaviour ${b.id} needs a passing result with evidence.`);
  }
  if (acceptance?.author?.id && [review?.reviewer?.id, followup?.reviewer?.id].includes(acceptance.author.id)) {
    problems.push("The acceptance writer cannot also be the reviewer who passes its scenarios.");
  }
  return [...problems, ...checkReview(review, followup, { legacy })];
}

function main() {
  try {
    const [stage, directory, ...extra] = process.argv.slice(2);
    if (!["plan", "build", "handoff"].includes(stage) || !directory || extra.length) {
      throw new Error("Usage: node scripts/agent-workflow.mjs <plan|build|handoff> <review-folder>");
    }
    const read = (name, optional = false) => {
      try {
        return JSON.parse(readFileSync(join(directory, name), "utf8"));
      } catch (error) {
        if (optional && error.code === "ENOENT") return undefined;
        throw error;
      }
    };

    const plan = read("plan.json");
    const problems = checkPlan(plan);
    const acceptance = read("acceptance.json", true);
    if (acceptance) problems.push(...checkAcceptance(acceptance, plan));
    if (!problems.length && stage !== "plan") problems.push(...checkBuild(plan, read("early.json", true)));
    if (!problems.length && stage === "handoff") {
      problems.push(...checkHandoff(plan, {
        handoff: read("handoff.json"),
        review: read("review.json"),
        followup: read("followup.json", true),
        acceptance: read("acceptance.json", true),
      }, { legacy: isLegacy(directory) }));
    }
    if (problems.length) throw new Error(problems.join("\n"));
    console.log(`Workflow ${stage} record complete.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
