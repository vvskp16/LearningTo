// Check the records for a host-run workflow. The host dispatches agents and chooses when to run these checks.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { checkReview } from "./review-check.mjs";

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
  if (!Array.isArray(plan?.branches)) return [...problems, "Record a branches array."];
  if (!plan.branches.length && !present(plan.noParallelWorkReason)) {
    problems.push("Explain why this task has no independent specialist branch.");
  }

  const ids = new Set();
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
    if (!present(branch.boundary)) problems.push(`${branch.id} needs a read-only or named write boundary.`);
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

export function checkHandoff(plan, { handoff, review, followup }) {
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
  return [...problems, ...checkReview(review, followup)];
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
    if (!problems.length && stage !== "plan") problems.push(...checkBuild(plan, read("early.json", true)));
    if (!problems.length && stage === "handoff") {
      problems.push(...checkHandoff(plan, {
        handoff: read("handoff.json"),
        review: read("review.json"),
        followup: read("followup.json", true),
      }));
    }
    if (problems.length) throw new Error(problems.join("\n"));
    console.log(`Workflow ${stage} record complete.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
