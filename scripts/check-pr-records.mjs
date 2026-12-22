// Check the workflow and review records a pull request adds or changes under .reviews/<task>/.
// Usage: node scripts/check-pr-records.mjs <base-ref>   (PR_BODY env: the pull request description)
// A folder with plan.json must pass the workflow handoff check; a folder with only review.json must pass the
// review check. A pull request that changes learner-facing UI needs at least one passing record, or a line
// "Review: skip - <reason>" in its description (for example a change with no visual effect).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { checkBuild, checkHandoff, checkPlan } from "./agent-workflow.mjs";
import { checkReview } from "./review-check.mjs";

export const UI_PATHS = /^(apps\/web\/(app|components)\/|design\/samples\/)/;
export const SKIP_LINE = /^\s*Review:\s*skip\s*[-:–]\s*\S.{3,}/im;

export function recordFolders(files) {
  return [...new Set(files.filter((f) => f.startsWith(".reviews/")).map((f) => f.split("/").slice(0, 2).join("/")))];
}

export function checkFolder(read) {
  const plan = read("plan.json");
  if (plan) {
    const problems = checkPlan(plan);
    if (problems.length) return problems;
    problems.push(...checkBuild(plan, read("early.json")));
    if (problems.length) return problems;
    return checkHandoff(plan, { handoff: read("handoff.json"), review: read("review.json"), followup: read("followup.json") });
  }
  const review = read("review.json");
  if (review) return checkReview(review, read("followup.json"));
  return ["Needs plan.json (workflow record) or review.json (review record)."];
}

export function checkPullRequest(files, body, readIn) {
  const problems = [];
  const folders = recordFolders(files);
  let passing = 0;
  for (const folder of folders) {
    const found = checkFolder((name) => readIn(folder, name));
    if (found.length) problems.push(...found.map((p) => `${folder}: ${p}`));
    else passing += 1;
  }
  const uiChanged = files.some((f) => UI_PATHS.test(f));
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
  const problems = checkPullRequest(files, process.env.PR_BODY, readIn);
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
