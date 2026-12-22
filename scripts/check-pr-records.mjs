// Check the workflow and review records a pull request adds or changes under .reviews/<task>/.
// Usage: node scripts/check-pr-records.mjs <base-ref>   (PR_BODY env: the pull request description)
// A folder with plan.json must pass the workflow handoff check; a folder with only review.json must pass the
// review check. A pull request that changes learner-facing UI needs at least one passing record, or a line
// "Review: skip - <reason>" in its description (for example a change with no visual effect).
// A new task folder in a pull request that changes learner-facing UI also needs acceptance.json, written by the
// acceptance writer and committed before the first product commit (.agents/skills/quality-loop/SKILL.md).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { checkAcceptance, checkBuild, checkHandoff, checkPlan } from "./agent-workflow.mjs";
import { checkReview } from "./review-check.mjs";

export const UI_PATHS = /^(apps\/web\/(app|components)\/|design\/samples\/)/;
export const PRODUCT_PATHS = /^apps\//;
// Task folders planned before the quality loop (2026-12-23) keep the rules they were planned under: no acceptance
// file and no live-evidence requirement. Folders planned from this date on get both.
export const QUALITY_LOOP_FROM = "2026-12-23";
export const SKIP_LINE = /^\s*Review:\s*skip\s*[-:–]\s*\S.{3,}/im;

export function recordFolders(files) {
  return [...new Set(files.filter((f) => f.startsWith(".reviews/")).map((f) => f.split("/").slice(0, 2).join("/")))];
}

export function checkFolder(read, { needsAcceptance = false, legacy = false } = {}) {
  const plan = read("plan.json");
  if (plan) {
    const acceptance = read("acceptance.json");
    const problems = checkPlan(plan);
    if (acceptance || needsAcceptance) problems.push(...checkAcceptance(acceptance, plan));
    if (problems.length) return problems;
    problems.push(...checkBuild(plan, read("early.json")));
    if (problems.length) return problems;
    return checkHandoff(plan, { handoff: read("handoff.json"), review: read("review.json"), followup: read("followup.json"), acceptance }, { legacy });
  }
  const review = read("review.json");
  if (review) return checkReview(review, read("followup.json"), { legacy });
  return ["Needs plan.json (workflow record) or review.json (review record)."];
}

/**
 * history (optional): { added: Set of files the pull request adds, firstCommit(pathOrRegExp) => index of the first
 * commit in the pull request that touches it, or -1, plannedOn(folder) => the date (YYYY-MM-DD) its plan.json or
 * review.json was first committed }. Used to require acceptance scenarios on new task folders, to check they came
 * before the product code, and to leave folders planned before QUALITY_LOOP_FROM under their old rules.
 */
export function checkPullRequest(files, body, readIn, history) {
  const problems = [];
  const folders = recordFolders(files);
  const uiChanged = files.some((f) => UI_PATHS.test(f));
  let passing = 0;
  for (const folder of folders) {
    const newTask = history?.added?.has(`${folder}/plan.json`) ?? false;
    const planned = history?.plannedOn?.(folder);
    const legacy = !history || (planned !== undefined && planned < QUALITY_LOOP_FROM);
    const found = checkFolder((name) => readIn(folder, name), { needsAcceptance: uiChanged && newTask && !legacy, legacy });
    if (history && !legacy && readIn(folder, "acceptance.json")) {
      const scenarios = history.firstCommit(`${folder}/acceptance.json`);
      const product = history.firstCommit(PRODUCT_PATHS);
      if (product !== -1 && (scenarios === -1 || scenarios >= product)) {
        found.push("acceptance.json must be committed before the first product commit, so the build is held to scenarios it did not shape.");
      }
    }
    if (found.length) problems.push(...found.map((p) => `${folder}: ${p}`));
    else passing += 1;
  }
  if (uiChanged && passing === 0 && !SKIP_LINE.test(body ?? "")) {
    problems.push(
      "This pull request changes learner-facing UI but adds no passing record under .reviews/<task>/. " +
        'Add the review record (docs/design/review-checklist.md), or write "Review: skip - <reason>" in the description.',
    );
  }
  return problems;
}

function main() {
  const base = process.argv[2];
  if (!base) throw new Error("Usage: node scripts/check-pr-records.mjs <base-ref>");
  const files = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" }).split("\n").filter(Boolean);
  const readIn = (folder, name) => {
    const path = join(folder, name);
    return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined;
  };
  const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).split("\n").filter(Boolean);
  const commits = git("rev-list", "--reverse", `${base}..HEAD`);
  const added = new Set(git("diff", "--name-only", "--diff-filter=A", `${base}...HEAD`));
  const firstCommit = (target) => {
    for (const [i, sha] of commits.entries()) {
      const touched = git("diff-tree", "--no-commit-id", "--name-only", "-r", "--root", sha);
      if (touched.some((f) => (typeof target === "string" ? f === target : target.test(f)))) return i;
    }
    return -1;
  };
  const plannedOn = (folder) => {
    for (const name of ["plan.json", "review.json"]) {
      const dates = git("log", "--diff-filter=A", "--format=%cs", "--", `${folder}/${name}`);
      if (dates.length) return dates.at(-1);
    }
    return undefined; // not committed yet: new, so the current rules apply
  };
  const problems = checkPullRequest(files, process.env.PR_BODY, readIn, { added, firstCommit, plannedOn });
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`Records OK (${recordFolders(files).length} record folder(s) checked).`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
