#!/usr/bin/env node
// Decides whether a standards-researcher run is finished. The agent never decides that itself.
//   node scripts/standards-check.mjs --hook                          SubagentStop hook (JSON on stdin); exit 2 sends the agent back
//   node scripts/standards-check.mjs <standards.json> <transcript>   the same check by hand
//   node scripts/standards-check.mjs --verify [folder...]            committed records still match their verdict (CI)
// Evidence is the session transcript the host writes, not the agent's word: a quote counts only if a page-reading
// tool returned it, a search only if it was run. Writes check.json (the verdict) and report.md beside the record.
// It cannot tell whether a quote supports its standard: that needs a separate reviewer, and the verdict says so.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const LIMITS = { areas: 8, mapPublishers: 2, publishers: 5, maxShare: 0.4, missingSearches: 3, maxGaps: 1 / 3, quoteWords: 6, sendBacks: 4 };
export const PASSED = "quotes verified, meaning not reviewed";
export const KINDS = ["law", "formal standard", "official guideline", "research", "practitioner opinion"];
const READERS = /(^|__)firecrawl_scrape$/; // returns the page's own words; WebFetch returns a model's summary, so it is not evidence
const SEARCHERS = /(^|__)(firecrawl_search|WebSearch|firecrawl_research_search_papers|firecrawl_gov_search)$/;
const RECORD = /[\\/]\.research[\\/][^\\/]+[\\/]standards\.json$/;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", shy: "", ndash: "-", mdash: "-", rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', hellip: "..." };
/** Page text without markup. Line breaks stay, because they help show where a sentence starts. */
export const clean = (s) => String(s ?? "")
  .replace(/<\/?(br|li|p|td|tr|h\d|div)\b[^<>]*>/gi, "\n\n")
  .replace(/<\/?[a-z][^<>]*>/gi, " ")
  .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => { try { return e[0] === "#" ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e.toLowerCase()] ?? m; } catch { return m; } })
  .replace(/!?\[((?:[^\[\]]|\[[^\]]*\])*)\]\((?:[^()]|\([^()]*\))*\)/g, (m, t) => (/^\\?\[?\d+\\?\]?$/.test(t) ? "" : t)) // links keep their words; footnote numbers go
  .replace(/\u00ad/g, "").replace(/[\u00a0\u2000-\u200b\u202f]/g, " ");
export const plain = (s) => clean(s).replace(/[*_`#>|\\]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
/** Letters and digits only, with each one's place in the text, so punctuation, bold and line breaks can't cause a mismatch. */
export const squash = (text) => { let key = ""; const at = []; for (let i = 0; i < text.length; i++) for (const c of text[i].normalize("NFKC").toLowerCase()) if (/[\p{L}\p{M}\p{N}]/u.test(c)) { key += c; at.push(i); } return { key, at }; };
/** A quote cut mid-sentence can lose its "not", so it must begin and end where a sentence, list item or line does. */
export const startsWhole = (before, first) => {
  const noted = before.replace(/(\\?\[\d+\\?\]\s*)+$/, ""), t = noted.replace(/[ \t*_`#<>≤≥~±+$"'“”‘’»)(\[\\]+$/, "");
  return !t || /[!?:;|•·●○✓✔✗✘。！？।]$/.test(t) || /(^|[^\d])\.$/.test(t) || /\d\.\s+\S*$/.test(noted.slice(-8)) // after a sentence, a cell or a bullet, but not inside "4.5"
    || /(^|[\n.!?:;|,]|\band|\bor)[\s#*_-]*\(?([a-z]|[ivx]+|\d+)\)[ \t*_]*$/i.test(before) // "(7) ", "a) " as a clause number, not "(n = 5)"
    || /(^|[\n.!?|])[\s#*_-]*\d+(\.\d+)*[.)]?[ \t*_]*$/.test(before) // "7.3 " numbering
    || /(^|[\s.;])\d{1,3}$/.test(before) || /(^|[\n|])\s*[-–*][ \t*_]*$/.test(before) // a clause number stuck to the word, a dash bullet
    || (/\n\s*$/.test(t) && !/\p{Ll}/u.test(first));
};
export const endsWhole = (after) => { const t = after.replace(/^[ \t*_`"'”’»)\]\\%]+/, "").replace(/^(\\?\[\d+\\?\]|\(\d+\))+/, ""); return !t.trim() || /^\s*([!?:;|•●○。！？।]|\.(?!\d))/.test(t) || /^\s*\n\s*(\n|[^\p{Ll}\s])/u.test(t); };
const NEGATED = /\b(not(?! (limited|only|just))|never|avoid|without|don['’]?ts?|doesn['’]?t|shouldn['’]?t|mustn['’]?t|cannot|can['’]?t|stop|bad|poor|wrong)\b/i;
/** The line that introduces a list, when it turns the items round ("Do not:"). */
export const negatedLeadIn = (before) => {
  const lines = before.split("\n"), item = /^\s*([-–*•✗✘]|\(?(\d+|[a-z])[.)])\s/i;
  if (!item.test(`${lines.at(-1)} `)) return null;
  for (let i = lines.length - 2; i >= 0; i--) if (lines[i].trim() && !item.test(lines[i])) { const l = lines[i].trim(); return /:[*_ ]*$/.test(l) && NEGATED.test(l.split(/[.!?]\s/).at(-1)) ? l.split(/[.!?]\s/).at(-1) : null; }
  return null;
};
/** Numbers with their signs, which the letters-and-digits match would let change. */
const numbers = (t) => (t.match(/[<>≤≥]?\s*\d+(?:[.,]\d+)*\s*%?/g) ?? []).map((x) => x.replace(/\s/g, "")).join(" ");
const urlKey = (u) => { try { const x = new URL(/^https?:/i.test(u) ? u : `https://${u}`); return (x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/+$/, "")).toLowerCase() + x.search + (/[\/!:]/.test(x.hash) && !x.hash.includes(":~:") ? x.hash : ""); } catch { return null; } };
const publisher = (u) => { const h = urlKey(u)?.split(/[/?#]/)[0]; if (!h) return null; if (/(^|\.)gov\.uk$/.test(h)) return "gov.uk"; const p = h.split("."); return p.slice(/^(co|com|org|gov|ac|net|edu)$/.test(p.at(-2)) && p.at(-1).length === 2 ? -3 : -2).join("."); };
const list = (v) => (Array.isArray(v) ? v : []);
const rowsOf = (v) => list(v).map((x) => (x && typeof x === "object" ? x : {}));
const WALL = /page (was )?not found|(couldn.t|can.t|could not) find (that|this|the) page|under maintenance|scheduled maintenance|access denied|403 forbidden|are you a (human|robot)|verify (that )?you are human|(complete|solve) the captcha|enable javascript|(accept|agree to) the terms|log ?in to continue|something went wrong/i;
const filled = (v) => typeof v === "string" && v.trim().length > 0;

/** What the agent really did: pages with their text, failed pages, searches run, files written. */
export function readTranscript(text, readFile = (p) => readFileSync(p, "utf8")) {
  const uses = new Map(), out = { pages: new Map(), failed: new Map(), movedTo: new Map(), searches: new Set(), writes: [], drafts: [], tampered: [] };
  for (const line of text.split("\n")) {
    let content; try { content = JSON.parse(line)?.message?.content; } catch { continue; }
    for (const b of list(content)) {
      if (b.type === "tool_use") {
        uses.set(b.id, b);
        const path = b.input?.file_path ?? b.input?.notebook_path;
        if (/^(Write|Edit|NotebookEdit)$/.test(b.name)) { out.writes.push(path); if (RECORD.test(path ?? "") && b.input?.content) out.drafts.push({ path, content: b.input.content }); if (/tool-results|\.claude[\\/]projects/.test(path)) out.tampered.push(`${b.name} ${path}`); }
        if (b.name === "Bash") out.tampered.push("Bash was used; a shell can change saved pages");
      }
      if (b.type !== "tool_result") continue;
      const use = uses.get(b.tool_use_id); if (!use) continue;
      const body = typeof b.content === "string" ? b.content : list(b.content).map((c) => c.text ?? c.resource?.text ?? "").join("\n");
      if (SEARCHERS.test(use.name) && !b.is_error && !/^\W*(error|failed|request failed)/i.test(body) && !/"success"\s*:\s*false/.test(body)) out.searches.add(plain(use.input?.query));
      if (!READERS.test(use.name) || !use.input?.url) continue;
      const key = urlKey(use.input.url);
      let page = body, status, landed;
      const saved = body.match(/saved to (\S*[\\/]tool-results[\\/][^\s"\]]+)/)?.[1];
      if (saved) try { page = readFile(saved); } catch { page = ""; }
      try { const j = JSON.parse(page); const d = j.data ?? j; page = d.markdown ?? d.html ?? d.rawHtml ?? ""; status = d.metadata?.statusCode; landed = d.metadata?.url; }
      catch { status = Number(page.match(/"statusCode"\s*:\s*(\d+)/)?.[1]) || undefined; page = page.replace(/\\n/g, "\n").replace(/\\"/g, '"'); }
      const moved = landed && publisher(landed) !== publisher(use.input.url), size = plain(page).length;
      const bad = b.is_error || status >= 400 || size < 200 || (size < 3000 && WALL.test(page.slice(0, 800)));
      if (bad) { if (!out.pages.has(key)) out.failed.set(key, use.input.url); continue; }
      out.failed.delete(key); if (moved) out.movedTo.set(key, landed); // a DOI, or a dead site: only the address it landed on can be cited
      for (const k of new Set(moved ? [urlKey(landed)] : [key, landed && urlKey(landed)].filter(Boolean))) out.pages.set(k, `${out.pages.get(k) ?? ""}\n\n${clean(page)}`);
    }
  }
  return out;
}

export function check(record, seen, drafts = []) {
  const problems = [], passages = {}, areas = rowsOf(record?.areas), standards = rowsOf(record?.standards);
  const squashed = new Map(), usedQuotes = [], usedSearches = new Set();
  const say = (m) => problems.push(m);
  for (const t of seen.tampered) say(`Evidence can't be trusted: ${t}.`);
  for (const k of ["field", "question"]) if (!filled(record?.[k])) say(`"${k}" is empty.`);
  const evidence = (id, s) => {
    const key = urlKey(s?.url), quote = squash(clean(s?.quote)).key;
    if (!key) return say(`${id}: no valid url.`);
    if (!quote) return say(`${id}: the quote has no words.`);
    if (plain(s?.quote).split(" ").length < LIMITS.quoteWords && !(/[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f]/.test(s.quote) && quote.length >= 12)) return say(`${id}: the quote is under ${LIMITS.quoteWords} words, too short to prove anything.`);
    const text = seen.pages.get(key);
    if (!text && seen.movedTo.has(key)) return say(`${id}: ${s.url} opens ${seen.movedTo.get(key)}. Cite that address if it is the source you meant.`);
    if (!text) return say(`${id}: you never opened ${s.url} successfully. Open it, or drop this.`);
    if (!squashed.has(key)) squashed.set(key, squash(text));
    const page = squashed.get(key), found = [];
    for (let i = page.key.indexOf(quote); i >= 0; i = page.key.indexOf(quote, i + 1)) found.push([page.at[i], page.at[i + quote.length - 1] + 1]);
    if (!found.length) return say(`${id}: the quote is not on ${s.url}. Copy the page's exact words (no "..." joins), or drop this.`);
    const whole = found.find(([a, b]) => startsWhole(text.slice(0, a), text[a]) && endsWhole(text.slice(b)));
    const [a, b] = whole ?? found[0];
    if (!whole) say(`${id}: the quote is cut mid-sentence, which can hide a "not". Quote the whole sentence. The page reads: "${text.slice(Math.max(0, a - 160), b + 160).replace(/\s+/g, " ").trim()}"`);
    const said = numbers(clean(s.quote)), real = numbers((/^\W*[<>≤≥]/.test(clean(s.quote)) ? text.slice(0, a).match(/[<>≤≥]\s*$/)?.[0] ?? "" : "") + text.slice(a, b) + (text.slice(b).match(/^\s*%/)?.[0] ?? ""));
    if (said !== real && said !== numbers(text.slice(a, b))) say(`${id}: a number or sign differs from the page (you: ${said}; page: ${real}).`);
    const lead = negatedLeadIn(text.slice(0, a));
    if (lead && squash(clean(s.under)).key !== squash(lead).key) say(`${id}: this list item sits under "${lead}", which may reverse it. Put that line in "under" and make sure the standard says so.`);
    const kind = id.startsWith("area "), twin = usedQuotes.find((u) => u.kind === kind && (u.quote === quote || (u.key === key && (u.quote.includes(quote) || quote.includes(u.quote)))));
    if (twin) say(`${id}: reuses the quote from ${twin.id}. Each needs its own evidence.`);
    usedQuotes.push({ kind, key, quote, id });
    passages[id] = text.slice(Math.max(0, a - 300), b + 300).replace(/\s+/g, " ").trim();
  };
  const ran = (id, q) => {
    if (!seen.searches.has(plain(q))) say(`${id}: the search "${q}" was never run.`);
    else if (usedSearches.has(plain(q))) say(`${id}: the search "${q}" is already counted elsewhere. Run a different one.`);
    usedSearches.add(plain(q));
  };
  const unique = (name, items) => { const ids = items.map((x) => x?.id); if (ids.some((i) => !filled(i)) || new Set(ids).size !== ids.length) say(`Every entry in "${name}" needs its own id.`); };
  unique("areas", areas); unique("standards", standards);

  if (areas.length < LIMITS.areas) say(`The map has ${areas.length} areas; it needs at least ${LIMITS.areas}. Take them from bodies that define the field, not from memory.`);
  const mapped = new Set(areas.map((a) => publisher(a?.source?.url)).filter(Boolean));
  if (mapped.size < LIMITS.mapPublishers) say(`The map comes from ${mapped.size} publisher(s); it needs ${LIMITS.mapPublishers}, so one source's blind spots don't become yours.`);
  for (const a of areas) {
    evidence(`area ${a.id}`, a.source);
    const own = standards.filter((s) => s.area === a.id);
    if (a.status === "covered") { if (!own.length) say(`area ${a.id}: marked covered but has no standard.`); }
    else if (a.status === "gap") {
      if (list(a.searches).length < 2) say(`area ${a.id}: a gap needs at least 2 searches you ran for it.`);
      list(a.searches).forEach((q) => ran(`area ${a.id}`, q));
      if (!filled(a.why)) say(`area ${a.id}: say why it is still a gap.`);
    } else say(`area ${a.id}: status must be "covered" or "gap".`);
  }
  const kept = new Set(areas.map((a) => plain(a.name))), dropped = new Set(rowsOf(record?.droppedAreas).filter((d) => filled(d.why)).map((d) => plain(d.name)));
  for (const name of new Set(drafts.flatMap((d) => { try { return rowsOf(JSON.parse(d.content).areas).map((a) => a.name).filter(filled); } catch { return []; } })))
    if (!kept.has(plain(name)) && !dropped.has(plain(name))) say(`Area "${name}" was on your map and is gone. Put it back, or list it in "droppedAreas" with a reason (merged, renamed, out of scope).`);
  const gaps = areas.filter((a) => a.status === "gap").length;
  if (gaps > areas.length * LIMITS.maxGaps) say(`${gaps} of ${areas.length} areas are gaps; over a third means the field has not been researched yet.`);
  const counts = {};
  for (const s of standards) {
    if (!areas.some((a) => a.id === s.area)) say(`${s.id}: area "${s.area}" is not on the map.`);
    if (!filled(s.standard)) say(`${s.id}: "standard" is empty.`);
    if (!KINDS.includes(s.kind)) say(`${s.id}: kind must be one of: ${KINDS.join(", ")}.`);
    if (!filled(s.limits)) say(`${s.id}: say where it does not apply, or what the source leaves open ("limits").`);
    evidence(s.id, s);
    const p = publisher(s.url); if (p) counts[p] = (counts[p] ?? 0) + 1;
  }
  const names = Object.keys(counts);
  if (names.length < LIMITS.publishers) say(`Standards come from ${names.length} publisher(s); at least ${LIMITS.publishers} are needed.`);
  for (const p of names) if (counts[p] / standards.length > LIMITS.maxShare) say(`${p} supplies ${counts[p]} of ${standards.length} standards; no publisher may supply over ${LIMITS.maxShare * 100}%.`);

  const missing = rowsOf(record?.missingSearches);
  if (missing.length < LIMITS.missingSearches) say(`"missingSearches" needs at least ${LIMITS.missingSearches} searches for what the map left out.`);
  for (const m of missing) { ran("missingSearches", m?.query); if (!filled(m?.found)) say(`missingSearches "${m?.query}": say what it found.`); }
  const conflicts = rowsOf(record?.conflicts);
  if (!conflicts.length) filled(record?.conflictSearch) ? ran("conflictSearch", record.conflictSearch) : say('No conflicts listed: give the "conflictSearch" you ran to look for sources that disagree.');
  for (const c of conflicts) if (list(c?.standards).length < 2 || list(c?.standards).some((i) => !standards.some((s) => s.id === i)) || !filled(c?.note)) say("Each conflict needs two or more standard ids and a note.");
  const admitted = new Set(rowsOf(record?.couldNotRead).map((x) => urlKey(x?.url)));
  for (const [key, url] of seen.failed) if (!admitted.has(key)) say(`You tried to open ${url} and failed, but "couldNotRead" doesn't say so.`);
  if (!list(record?.notSure).length) say('"notSure" is empty. List what this research does not settle.');
  return { problems, passages };
}

export function report(record, result) {
  const cell = (s) => String(s ?? "").replace(/\s+/g, " ").replace(/\|/g, "\\|");
  const areas = rowsOf(record?.areas), standards = rowsOf(record?.standards), gaps = areas.filter((a) => a.status === "gap");
  const pubs = (a) => new Set(standards.filter((s) => s.area === a.id).map((s) => publisher(s.url))).size;
  const rows = (items) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- None listed.");
  return `# Standards: ${record?.field}

## At a glance

- **Verdict (written by the checker, not the researcher): ${result.verdict}.** ${result.problems.length ? `${result.problems.length} problem(s), listed below.` : "Every quote is on a page the researcher opened. The script can't tell whether a standard reads its quote fairly, whether its kind is right, or whether an area is missing: a separate reviewer judges those."}
- ${areas.length} areas mapped, ${areas.length - gaps.length} covered, ${gaps.length} gap(s), ${rowsOf(record?.droppedAreas).length} taken off the map, ${standards.length} standards.
- Question: ${cell(record?.question)}

${result.problems.length ? `## Problems left\n\n${rows(result.problems)}\n\n` : ""}${areas.map((a) => `## ${cell(a.name)}\n\n${a.status === "gap" ? `**Gap.** ${cell(a.why)}` : `${pubs(a) < 2 ? "**One publisher only: treat as weaker.**\n\n" : ""}| ID | Standard | Kind | Where it does not apply | Source |\n| --- | --- | --- | --- | --- |\n${standards.filter((s) => s.area === a.id).map((s) => `| ${s.id} | ${cell(s.standard)} | ${s.kind} | ${cell(s.limits)} | [${publisher(s.url)}](${s.url}) |`).join("\n")}`}`).join("\n\n")}

## Where sources disagree or pull apart

${rows(rowsOf(record?.conflicts).map((c) => `${list(c.standards).join(", ")}: ${cell(c.note)}`))}

## Not settled

${rows(list(record?.notSure).map(cell))}

${rowsOf(record?.droppedAreas).length ? `## Areas taken off the map\n\n${rows(rowsOf(record.droppedAreas).map((d) => `${cell(d.name)}: ${cell(d.why)}`))}\n\n` : ""}## Could not read

${rows(rowsOf(record?.couldNotRead).map((x) => `${x.url}: ${cell(x.why)}`))}
`;
}

const hash = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

/** Checks one record and always leaves a verdict that belongs to it, even when the record is unreadable or this script fails. */
export function run(recordPath, transcriptPath) {
  const folder = dirname(recordPath); let result, page;
  try {
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const seen = readTranscript(readFileSync(transcriptPath, "utf8"));
    const { problems, passages } = check(record, seen, seen.drafts.filter((d) => basename(dirname(d.path)) === basename(dirname(resolve(recordPath)))));
    result = { verdict: problems.length ? "not finished" : PASSED, record: hash(recordPath), problems, passages };
    page = report(record, result);
  } catch (e) {
    result = { verdict: "not finished", record: null, problems: [`${recordPath} could not be checked: ${e.message}`], passages: {} };
    page = `# Standards\n\n## At a glance\n\n- **Verdict: not finished.** ${result.problems[0]}\n`;
  }
  result.report = createHash("sha256").update(page).digest("hex");
  writeFileSync(join(folder, "check.json"), `${JSON.stringify(result, null, 2)}\n`);
  writeFileSync(join(folder, "report.md"), page);
  return result;
}

/** A committed record must be the one its verdict was written for. */
export function verify(folder) {
  try {
    const result = JSON.parse(readFileSync(join(folder, "check.json"), "utf8"));
    if (result.verdict !== PASSED) return [`${folder}: ${result.verdict}`];
    if (result.report !== hash(join(folder, "report.md"))) return [`${folder}: report.md changed after it was written`];
    return result.record === hash(join(folder, "standards.json")) ? [] : [`${folder}: standards.json changed after it was checked`];
  } catch (e) { return [`${folder}: ${e.message}`]; }
}

function hook() {
  let input = {}, problems;
  try {
    input = JSON.parse(readFileSync(0, "utf8")) ?? {};
    const transcript = input.agent_transcript_path;
    const records = [...new Set(readTranscript(readFileSync(transcript, "utf8")).writes.filter((p) => RECORD.test(p ?? "")))].filter((p) => existsSync(p));
    problems = records.length ? records.flatMap((p) => run(p, transcript).problems.map((x) => (records.length > 1 ? `${basename(dirname(p))}: ${x}` : x)))
      : ["No record. Write .research/<field>/standards.json as the standards-research skill describes."];
  } catch (e) { problems = [`The check itself failed (${e.message}), so nothing is verified. Tell the lead.`]; }
  let counter, sent = 0;
  try { counter = join(tmpdir(), "standards-check", basename(String(input.agent_id ?? "unknown"))); mkdirSync(dirname(counter), { recursive: true }); if (existsSync(counter)) sent = Number(readFileSync(counter, "utf8")) || 0; } catch { counter = null; }
  // Stop looping after the last send-back; check.json and report.md already say "not finished". A resumed agent starts a new count.
  if (!problems.length || sent >= LIMITS.sendBacks) { if (counter) rmSync(counter, { force: true }); return 0; }
  if (counter) writeFileSync(counter, String(sent + 1));
  console.error(`Not finished (${sent + 1} of ${LIMITS.sendBacks} send-backs). Fix these with real work; dropping a claim or marking a gap honestly is fine, inventing is not:\n${problems.slice(0, 40).map((p) => `- ${p}`).join("\n")}${problems.length > 40 ? `\n- and ${problems.length - 40} more` : ""}`);
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2] === "--hook") process.exit(hook());
  if (process.argv[2] === "--verify") {
    const folders = process.argv.length > 3 ? process.argv.slice(3) : existsSync(".research") ? readdirSync(".research", { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => join(".research", f.name)) : [];
    const bad = folders.flatMap(verify); console.log(bad.join("\n") || `${folders.length} record(s) match their verdict`); process.exit(bad.length ? 1 : 0);
  }
  const [record, transcript] = process.argv.slice(2);
  if (!record || !transcript) { console.error("Usage: node scripts/standards-check.mjs <standards.json> <transcript.jsonl>"); process.exit(1); }
  const r = run(record, transcript); console.log(r.problems.length ? `not finished\n${r.problems.map((p) => `- ${p}`).join("\n")}` : PASSED); process.exit(r.problems.length ? 1 : 0);
}
