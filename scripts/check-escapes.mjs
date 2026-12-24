// Check the escape log (docs/quality/escapes.md): every problem the founder found first names the layer that should
// have caught it and leaves a guard behind, a file in this repository that would catch it now.
// Usage: node scripts/check-escapes.mjs [path]
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const LAYERS = ["acceptance", "sequence", "unit", "browser", "breaker", "visual", "spec", "walkthrough", "process"];

/** Rows of the table under "## Log", as objects keyed by the header cells. */
export function logRows(markdown) {
  const section = markdown.split(/^## Log\s*$/m)[1]?.split(/^## /m)[0] ?? "";
  const lines = section.split("\n").filter((line) => line.trim().startsWith("|"));
  if (lines.length < 2) return [];
  const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const header = cells(lines[0]);
  return lines.slice(2).map((line) => Object.fromEntries(cells(line).map((c, i) => [header[i], c])));
}

export function checkEscapes(markdown, exists = (path) => existsSync(resolve(root, path))) {
  const problems = [];
  if (!/^## Log\s*$/m.test(markdown) || !/\|\s*ID\s*\|/.test(markdown.split(/^## Log\s*$/m)[1] ?? "")) {
    return ["The escape log has no table under ## Log."];
  }
  const rows = logRows(markdown); // an empty log (a new project) is fine
  const ids = new Set();
  for (const row of rows) {
    const id = row.ID ?? "";
    if (!/^E-\d+$/.test(id) || ids.has(id)) problems.push(`Row "${id}" needs a unique ID like E-7.`);
    ids.add(id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.Date ?? "")) problems.push(`${id} needs a date (YYYY-MM-DD).`);
    const layer = row["Layer that should have caught it"] ?? "";
    if (!LAYERS.includes(layer)) problems.push(`${id} names layer "${layer}"; use one of ${LAYERS.join(", ")}.`);
    if (!(row["Why it slipped"] ?? "").trim()) problems.push(`${id} needs a reason it slipped.`);
    const guards = [...(row["Guard left behind"] ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1].split(/::|#/)[0]);
    if (!guards.length) problems.push(`${id} has no guard: name the test, rule or check the fix added, as a path in backticks.`);
    for (const path of guards) if (!exists(path)) problems.push(`${id} names a guard that does not exist: ${path}`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = process.argv[2] ?? resolve(root, "docs/quality/escapes.md");
  const problems = checkEscapes(readFileSync(path, "utf8"));
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`Escape log OK: ${logRows(readFileSync(path, "utf8")).length} escape(s), each with a guard.`);
  }
}
