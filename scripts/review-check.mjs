// Usage: node scripts/review-check.mjs REVIEW.json [FOLLOWUP.json]
// Check record completeness. Run domain checks separately to verify the work.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const text = (value) => typeof value === "string" && value.trim().length > 0;

// Design score for UI reviews (docs/design/review-checklist.md#design-score).
// Design quality and originality weigh more than craft and function, as in Anthropic's harness-design grading.
export const DESIGN_WEIGHTS = { quality: 0.35, originality: 0.25, craft: 0.2, function: 0.2 };
export const DESIGN_FLOOR = 3; // no criterion below 3 of 5
export const DESIGN_BAR = 3.5; // weighted score of at least 3.5 of 5

export function checkDesign(design) {
  const problems = [];
  if (!design || typeof design !== "object") return ["A full UI review needs a design score (quality, originality, craft, function)."];
  let total = 0;
  for (const [name, weight] of Object.entries(DESIGN_WEIGHTS)) {
    const entry = design[name];
    if (!Number.isInteger(entry?.score) || entry.score < 1 || entry.score > 5) {
      problems.push(`Design ${name} needs a whole-number score from 1 to 5.`);
      continue;
    }
    if (!text(entry.why)) problems.push(`Design ${name} needs a reason.`);
    if (entry.score < DESIGN_FLOOR) problems.push(`Design ${name} scored ${entry.score}, below the floor of ${DESIGN_FLOOR}.`);
    total += entry.score * weight;
  }
  if (!problems.some((p) => p.includes("whole-number")) && total < DESIGN_BAR) {
    problems.push(`Weighted design score ${total.toFixed(2)} is below the bar of ${DESIGN_BAR}.`);
  }
  if (!text(design.calibration)) problems.push("Name the calibration examples read before scoring (design/calibration/examples.json).");
  return problems;
}

// Task folders planned before the quality loop (2026-12-22) keep their old rules: no acceptance file and no
// live-evidence requirement. Named, not dated, so a rebase or squash can't change who is exempt and any change to the
// list shows in the diff. Do not add to this list: every new folder follows the current rules.
export const LEGACY_FOLDERS = [".reviews/recall-nudges", ".reviews/skill-maps", ".reviews/app-shell"];
export const isLegacy = (path) => {
  const parts = String(path).split("/").filter(Boolean);
  const at = parts.lastIndexOf(".reviews");
  return at !== -1 && LEGACY_FOLDERS.includes(`.reviews/${parts[at + 1]}`);
};

// A review of the running UI must come from a live run (.claude/agents/breaker.md): the reviewer's own browser, the
// CI recordings of the break journeys ("preview" stays valid for records made before pull request previews were
// turned off on 2026-12-23). Stills cannot show text piling up or a page with no transition.
export const LIVE_SOURCES = ["local-browser", "ci-recording", "preview"];

export function checkLive(review, followup) {
  const role = review?.reviewer?.role;
  const needs = role === "breaker" || (role === "visual-reviewer" && review.walkthrough !== undefined);
  if (!needs) return [];
  const latest = followup?.live ?? review.live;
  const check = followup?.verification ?? followup?.walkthrough ?? review.verification ?? review.walkthrough;
  if (check?.status === "passed" && (!LIVE_SOURCES.includes(latest?.source) || !text(latest?.evidence))) {
    return [`A review without a live browser run or recorded video is blocked, not passed: record live.source (${LIVE_SOURCES.join(", ")}) and live.evidence.`];
  }
  return [];
}

export function checkReview(review, followup, { legacy = false } = {}) {
  const problems = [];
  if (!Array.isArray(review?.findings)) return ["Review must contain a findings array."];
  if (followup !== undefined && !Array.isArray(followup?.dispositions)) {
    return ["Follow-up must contain a dispositions array."];
  }
  if ([review, followup].some((record) => record?.verification && record?.walkthrough)) {
    problems.push("Use either verification or walkthrough in each record.");
  }
  const initialCheck = review.verification ?? review.walkthrough;
  if (!text(initialCheck?.evidence)) problems.push("Record evidence for initial verification.");
  if (!["passed", "failed", "blocked"].includes(initialCheck?.status)) {
    problems.push("Record initial verification as passed, failed or blocked.");
  }
  const latestCheck = followup?.verification ?? followup?.walkthrough ?? initialCheck;
  if (latestCheck?.status !== "passed" || !text(latestCheck.evidence)) {
    problems.push("The primary outcome still needs passing verification with evidence.");
  }

  // A full visual review (a walkthrough by the visual reviewer) must also clear the design bar.
  const fullUiReview = review.reviewer?.role === "visual-reviewer" && review.walkthrough !== undefined;
  const latestDesign = followup?.design ?? review.design;
  if (fullUiReview || latestDesign !== undefined) problems.push(...checkDesign(latestDesign));

  if (!legacy) problems.push(...checkLive(review, followup));

  const dispositions = new Map();
  for (const entry of followup?.dispositions ?? []) {
    if (!text(entry?.id) || dispositions.has(entry.id)) {
      problems.push("Every disposition needs a unique finding ID.");
      continue;
    }
    dispositions.set(entry.id, entry);
  }

  const ids = new Set();
  for (const finding of review.findings) {
    if (!text(finding?.id) || ids.has(finding.id)) {
      problems.push("Every finding needs a unique ID.");
      continue;
    }
    ids.add(finding.id);
    if (!["blocker", "major", "minor"].includes(finding.severity)) {
      problems.push(`${finding.id} has an unknown severity.`);
      continue;
    }
    if (finding.severity === "minor") continue;

    const disposition = dispositions.get(finding.id);
    const closed = ["fixed", "withdrawn"].includes(disposition?.status);
    if (!closed || !text(disposition.evidence)) {
      problems.push(`${finding.id} (${finding.severity}) needs a verified fix or a confirmed withdrawal with evidence.`);
    }
  }
  for (const id of dispositions.keys()) {
    if (!ids.has(id)) problems.push(`${id} is not an ID in the original review.`);
  }
  // A follow-up can raise new findings. A new Blocker or Major stays open until the entry itself records a fix or
  // a confirmed withdrawal with evidence.
  for (const finding of Array.isArray(followup?.newFindings) ? followup.newFindings : []) {
    if (!["blocker", "major"].includes(finding?.severity)) continue;
    if (!["fixed", "withdrawn"].includes(finding.status) || !text(finding.evidence)) {
      problems.push(`${finding.id ?? "A new finding"} (${finding.severity}, raised in the follow-up) needs a verified fix or a confirmed withdrawal with evidence.`);
    }
  }
  return problems;
}

export function main(command = "review-check.mjs") {
  try {
    const [reviewPath, followupPath, ...extra] = process.argv.slice(2);
    if (!reviewPath || extra.length) throw new Error(`Usage: node scripts/${command} REVIEW.json [FOLLOWUP.json]`);
    const read = (path) => JSON.parse(readFileSync(path, "utf8"));
    const problems = checkReview(read(reviewPath), followupPath ? read(followupPath) : undefined, { legacy: isLegacy(reviewPath) });

    if (problems.length) {
      console.error(problems.join("\n"));
      process.exitCode = 1;
    } else {
      console.log("Review record complete. Verification passed, serious findings have dispositions and any design score clears the bar.");
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
