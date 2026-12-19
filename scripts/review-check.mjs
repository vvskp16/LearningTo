// Usage: node scripts/review-check.mjs REVIEW.json [FOLLOWUP.json]
// Check record completeness. Run domain checks separately to verify the work.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const text = (value) => typeof value === "string" && value.trim().length > 0;

export function checkReview(review, followup) {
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
  return problems;
}

export function main(command = "review-check.mjs") {
  try {
    const [reviewPath, followupPath, ...extra] = process.argv.slice(2);
    if (!reviewPath || extra.length) throw new Error(`Usage: node scripts/${command} REVIEW.json [FOLLOWUP.json]`);
    const read = (path) => JSON.parse(readFileSync(path, "utf8"));
    const problems = checkReview(read(reviewPath), followupPath ? read(followupPath) : undefined);

    if (problems.length) {
      console.error(problems.join("\n"));
      process.exitCode = 1;
    } else {
      console.log("Review record complete. Verification passed and serious findings have dispositions.");
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
