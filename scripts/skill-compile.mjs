// Checks a rubric against the research records it cites, then compiles it into a skill's guide.
// Usage: node scripts/skill-compile.mjs <rubric.json> <research-folder> <out.md>
// It proves every criterion cites a real, quote-checked standard and that no standard was dropped silently.
// It cannot prove the rubric helps: that takes a test against problems the rubric's writer never saw.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const list = (v) => (Array.isArray(v) ? v.map((x) => (x && typeof x === "object" ? x : {})) : []);
const text = (v) => typeof v === "string" && v.trim().length > 0;
export const LIMITS = { criteria: [10, 40] };

/** records: { name: record }. Returns problems; empty means the rubric can be compiled. */
export function checkRubric(rubric, records) {
  const problems = [], known = new Set(), used = new Set();
  for (const [name, record] of Object.entries(records)) for (const s of list(record?.standards)) known.add(`${name}/${s.id}`);
  const cite = (where, ids) => {
    if (!Array.isArray(ids) || !ids.length) return problems.push(`${where}: cites no standard.`);
    for (const id of ids) known.has(id) ? used.add(id) : problems.push(`${where}: ${id} is not in the research.`);
  };
  const criteria = list(rubric?.criteria), ids = new Set();
  if (criteria.length < LIMITS.criteria[0] || criteria.length > LIMITS.criteria[1]) problems.push(`${criteria.length} criteria; use ${LIMITS.criteria.join(" to ")}.`);
  for (const c of criteria) {
    const id = c.id ?? "a criterion";
    if (!text(c.id) || ids.has(c.id)) problems.push(`${id}: needs its own id.`);
    ids.add(c.id);
    for (const key of ["name", "do", "pass", "fail"]) if (!text(c[key])) problems.push(`${id}: "${key}" is empty.`);
    if (!["blocker", "major", "minor"].includes(c.severity)) problems.push(`${id}: severity must be blocker, major or minor.`);
    cite(id, c.standards);
  }
  list(rubric?.antiPatterns).forEach((a, i) => { if (!text(a.mistake) || !text(a.instead)) problems.push(`antiPattern ${i + 1}: incomplete.`); cite(`antiPattern ${i + 1}`, a.standards); });
  list(rubric?.decisions).forEach((d, i) => { if (!text(d.when) || !text(d.then)) problems.push(`decision ${i + 1}: incomplete.`); cite(`decision ${i + 1}`, d.standards); });
  list(rubric?.leftOut).forEach((l, i) => { if (!text(l.why)) problems.push(`leftOut ${i + 1}: needs a reason.`); cite(`leftOut ${i + 1}`, l.standards); });
  if (!Array.isArray(rubric?.notCovered) || !rubric.notCovered.length) problems.push("notCovered is empty: say what the rubric cannot judge.");
  const lost = [...known].filter((id) => !used.has(id));
  if (lost.length) problems.push(`Dropped without a reason: ${lost.join(", ")}.`);
  return problems;
}

export function compile(rubric, records) {
  const find = (id) => { const at = id.indexOf("/"); return list(records[id.slice(0, at)]?.standards).find((s) => s.id === id.slice(at + 1)); };
  const why = (ids) => ids.map((id) => { const s = find(id); return `[${s.kind}](${s.url})`; }).join(", ");
  const kinds = { blocker: "Blocker", major: "Major", minor: "Minor" };
  return `# ${rubric.field}: ${rubric.job}

## At a glance

- Work through every criterion in the running product. Do the "Do" step; don't judge from the look alone.
- Report a fail only with what you saw. The criteria are a floor: report other real problems too.
- ${list(rubric.criteria).length} criteria, each resting on a quoted source. Applying a source to this job was the rubric writer's judgement.

## Criteria

${list(rubric.criteria).map((c) => `### ${c.id}. ${c.name} (${kinds[c.severity]})\n\n- **Do:** ${c.do}\n- **Pass:** ${c.pass}\n- **Fail:** ${c.fail}\n- **Source:** ${why(c.standards)}`).join("\n\n")}

## Mistakes to avoid

${list(rubric.antiPatterns).map((a) => `- **${a.mistake}** ${a.instead}`).join("\n")}

## When sources pull apart

${list(rubric.decisions).map((d) => `- **When** ${d.when} **then** ${d.then}`).join("\n")}

## What this cannot judge

${rubric.notCovered.map((n) => `- ${n}`).join("\n")}
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [rubricPath, research, out] = process.argv.slice(2);
  const rubric = JSON.parse(readFileSync(rubricPath, "utf8")), records = {};
  const cited = ["criteria", "antiPatterns", "decisions", "leftOut"].flatMap((k) => list(rubric[k])).flatMap((x) => x.standards ?? []);
  for (const name of new Set(cited.map((id) => String(id).split("/")[0]))) records[name] = JSON.parse(readFileSync(join(research, name, "standards.json"), "utf8"));
  const problems = checkRubric(rubric, records);
  if (problems.length) { console.error(problems.map((p) => `- ${p}`).join("\n")); process.exit(1); }
  writeFileSync(out, compile(rubric, records));
  console.log(`${rubric.criteria.length} criteria compiled to ${out}`);
}
