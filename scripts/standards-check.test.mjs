import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { check, endsWhole, LIMITS, negatedLeadIn, PASSED, readTranscript, report, startsWhole, verify } from "./standards-check.mjs";

const LETTERS = "abcdefghijkl".split("");
const quote = (i) => `Practitioners must test ${LETTERS[i]} part with people who will use it`;
const QUOTE = quote(0);
const PAGE = `# Guide\n\nIntro text. ${"Filler sentence for length. ".repeat(12)}\n\n${LETTERS.map((l) => `**Practitioners** must [test ${l} part](https://x.org/t_(b)) with people who will\nuse it.`).join(" ")} Never publish a design that nobody has tested first. Fonts &amp; colours are **visible**, and *clear* to every reader.`;
const sites = ["iso.org", "w3.org", "gov.uk", "acm.org", "nngroup.com"].map((h) => `https://www.${h}/guide`);
const script = new URL("./standards-check.mjs", import.meta.url).pathname;
let n = 0;
const call = (name, input, content, extra = {}) => { const id = `t${++n}`; return [
  { type: "assistant", message: { content: [{ type: "tool_use", id, name, input }] } },
  { type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content, ...extra }] } }]; };
const scrape = (url, text = PAGE, status = 200, extra) => call("mcp__Firecrawl__firecrawl_scrape", { url }, [{ type: "text", text: JSON.stringify({ markdown: text, metadata: { statusCode: status } }) }], extra);
const search = (query) => call("mcp__Firecrawl__firecrawl_search", { query }, "results");
const jsonl = (...events) => events.flat().map((e) => JSON.stringify(e)).join("\n");
const wholeStart = (text, q) => startsWhole(text.slice(0, text.indexOf(q)), q[0]);
const base = () => [...sites.map((u) => scrape(u)), ...["m1", "m2", "m3", "c1", "g1", "g2"].map(search)];
const good = () => ({
  field: "F", question: "Q",
  areas: Array.from({ length: LIMITS.areas }, (_, i) => ({ id: `A${i}`, name: `Area ${i}`, source: { url: sites[i % 2], quote: quote(i) }, status: "covered" })),
  standards: Array.from({ length: 10 }, (_, i) => ({ id: `S${i}`, area: `A${i % LIMITS.areas}`, standard: "Test with users", kind: "official guideline", url: sites[i % 5], quote: quote(i), limits: "none stated" })),
  conflicts: [], conflictSearch: "c1", missingSearches: ["m1", "m2", "m3"].map((query) => ({ query, found: "nothing new" })), couldNotRead: [], notSure: ["cost"],
});
const problems = (edit = () => {}, events = base()) => { const r = good(); edit(r); return check(r, readTranscript(jsonl(...events))).problems; };
const only = (found, pattern) => { assert.equal(found.length, 1, found.join("\n")); assert.match(found[0], pattern); };

test("real work passes, through links, bold and line breaks", () => assert.deepEqual(problems(), []));
test("an invented quote fails", () => only(problems((r) => { r.standards[0].quote = "Practitioners must run at least five moderated usability sessions"; }), /not on/));
test("two real passages joined with ... fail", () => only(problems((r) => { r.standards[0].quote = "Practitioners must ... with people who will use it"; }), /not on/));
test("a page never opened fails", () => only(problems((r) => { r.standards[0].url = "https://www.iso.org/other"; }), /never opened/));
test("a quote seen only in a search or a WebFetch summary fails", () => {
  const events = [...base(), call("WebFetch", { url: "https://a.org/p" }, PAGE), call("WebSearch", { query: "z" }, `https://a.org/p ${PAGE}`)];
  only(problems((r) => { r.standards[0].url = "https://a.org/p"; }, events), /never opened/);
});
test("a search that was never run fails", () => only(problems((r) => { r.missingSearches[0].query = "imagined"; }), /never run/));
test("a failed page must be admitted, and can't be quoted", () => {
  const events = [...base(), scrape("https://b.org/x", PAGE, 403)];
  only(problems(undefined, events), /couldNotRead/);
  assert.deepEqual(problems((r) => { r.couldNotRead = [{ url: "https://b.org/x", why: "403" }]; }, events), []);
});
test("a page that failed and then opened is not a failure", () => assert.deepEqual(problems(undefined, [...base(), scrape("https://b.org/x", "", 500), scrape("https://b.org/x")]), []));
test("a covered area with nothing in it fails; an honest gap passes", () => {
  only(problems((r) => { r.areas.push({ ...r.areas[0], id: "A9", source: { url: sites[0], quote: quote(9) } }); }), /has no standard/);
  assert.deepEqual(problems((r) => { r.areas.push({ ...r.areas[0], id: "A9", source: { url: sites[0], quote: quote(9) }, status: "gap", searches: ["g1", "g2"], why: "Nothing public" }); }), []);
});
test("stopping early fails: small map, one publisher, no search for what is missing", () => {
  only(problems((r) => { r.areas = r.areas.slice(1); r.standards = r.standards.filter((s) => s.area !== "A0"); }), /at least 8/);
  assert.match(problems((r) => { r.standards.forEach((s) => { s.url = sites[0]; }); }).join("\n"), /1 publisher.*\n.*no publisher may/s);
  only(problems((r) => { r.missingSearches.pop(); }), /missingSearches/);
});
test("an agent that could change the saved evidence is not trusted", () => {
  only(problems(undefined, [...base(), call("Bash", { command: "ls" }, "")]), /can't be trusted/);
  only(problems(undefined, [...base(), call("Write", { file_path: "/x/tool-results/a.json" }, "")]), /can't be trusted/);
});
test("the hook sends the agent back, then stops looping, and never says it is finished", () => {
  const dir = mkdtempSync(join(tmpdir(), "std-")), folder = join(dir, ".research", "f"), record = join(folder, "standards.json"), log = join(dir, "t.jsonl");
  mkdirSync(folder, { recursive: true });
  const hook = (id) => spawnSync("node", [script, "--hook"], { input: JSON.stringify({ agent_id: id, agent_transcript_path: log }), env: { ...process.env, TMPDIR: dir }, encoding: "utf8" });
  writeFileSync(log, jsonl(...base())); assert.equal(hook("none").status, 2);
  writeFileSync(log, jsonl(...base(), call("Write", { file_path: record }, "ok")));
  writeFileSync(record, JSON.stringify({ ...good(), notSure: [] })); writeFileSync(join(folder, "check.json"), JSON.stringify({ verdict: PASSED }));
  for (let i = 0; i < LIMITS.sendBacks; i++) assert.equal(hook("a").status, 2);
  assert.equal(hook("a").status, 0);
  assert.equal(JSON.parse(readFileSync(join(folder, "check.json"))).verdict, "not finished");
  assert.match(readFileSync(join(folder, "report.md"), "utf8"), /not finished/);
  writeFileSync(record, JSON.stringify(good())); assert.equal(hook("b").status, 0);
  assert.equal(JSON.parse(readFileSync(join(folder, "check.json"))).verdict, PASSED);
  assert.deepEqual(verify(folder), []);
  writeFileSync(record, JSON.stringify({ ...good(), field: "edited" })); assert.match(verify(folder)[0], /changed after/);
  // A null entry, a broken file and bad input must never open the gate or leave an old pass behind.
  for (const [i, bad] of [JSON.stringify({ ...good(), couldNotRead: [null], standards: [null] }), "null", "{"].entries()) {
    writeFileSync(join(folder, "check.json"), JSON.stringify({ verdict: PASSED })); writeFileSync(record, bad);
    assert.equal(hook(`bad${i}`).status, 2); assert.equal(JSON.parse(readFileSync(join(folder, "check.json"))).verdict, "not finished");
  }
  assert.equal(spawnSync("node", [script, "--hook"], { input: "not json", env: { ...process.env, TMPDIR: dir } }).status, 2);
  // Every record written in the run is checked, not only the last.
  const other = join(dir, ".research", "g", "standards.json"); mkdirSync(join(dir, ".research", "g")); writeFileSync(other, JSON.stringify(good()));
  writeFileSync(record, JSON.stringify({ ...good(), notSure: [] })); writeFileSync(log, jsonl(...base(), call("Write", { file_path: record }, "ok"), call("Write", { file_path: other }, "ok")));
  assert.equal(hook("two").status, 2);
});

test("one quote used for everything fails", () => assert.equal(problems((r) => { r.standards.forEach((s) => { s.quote = QUOTE; }); }).filter((p) => /reuses the quote/.test(p)).length, 9));
test("one search counted many times fails", () => assert.equal(problems((r) => { r.missingSearches.forEach((m) => { m.query = "m1"; }); }).filter((p) => /already counted/.test(p)).length, 2));
test("a map that is mostly gaps is not finished", () => {
  const more = ["a", "b", "c", "d", "e", "f"].map((x) => `gap ${x}`);
  only(problems((r) => { for (const i of [2, 3, 4]) { r.standards = r.standards.filter((s) => s.area !== `A${i}`); Object.assign(r.areas[i], { status: "gap", why: "x", searches: more.slice((i - 2) * 2, (i - 2) * 2 + 2) }); } }, [...base(), ...more.map(search)]), /are gaps/);
});
test("a quote that loses its \"never\" fails, and the whole sentence passes", () => {
  only(problems((r) => { r.standards[0].quote = "publish a design that nobody has tested first"; }), /cut mid-sentence/);
  assert.deepEqual(problems((r) => { r.standards[0].quote = "Never publish a design that nobody has tested first."; }), []);
});
test("entities and bold before a comma don't reject an honest quote", () => assert.deepEqual(problems((r) => { r.standards[0].quote = "Fonts & colours are visible, and clear to every reader."; }), []));
test("a wall is a failed page, and a redirect to another site is cited where it landed", () => {
  only(problems(undefined, [...base(), scrape("https://b.org/x", `Down for scheduled maintenance. ${"Please come back later. ".repeat(20)}`)]), /couldNotRead/);
  const moved = call("mcp__Firecrawl__firecrawl_scrape", { url: "https://doi.org/10.1/x" }, [{ type: "text", text: JSON.stringify({ markdown: PAGE, metadata: { statusCode: 200, url: "https://journal.com/x" } }) }]);
  const cite = (url) => problems((r) => { r.standards[0].url = url; }, [...base(), moved]);
  only(cite("https://doi.org/10.1/x"), /opens https:\/\/journal.com\/x/);
  assert.deepEqual(cite("https://journal.com/x"), []);
  assert.deepEqual(problems(undefined, [...base(), scrape("https://b.org/x", "Verify you are human. ".repeat(20))]).length, 1);
});
test("the address a page redirected to can be cited", () => {
  const moved = call("mcp__Firecrawl__firecrawl_scrape", { url: "https://iso.org/old" }, [{ type: "text", text: JSON.stringify({ markdown: PAGE, metadata: { statusCode: 200, url: "https://www.iso.org/new" } }) }]);
  assert.deepEqual(problems((r) => { r.standards[0].url = "https://www.iso.org/new"; }, [...base(), moved]), []);
});

test("a hyphen, dash, number or bracket inside a sentence is not where a sentence starts", () => {
  for (const [text, q] of [["Fix use-related hazards", "related"], ["Do not – ever – ship it", "ever"], ["Groups of 5 found few", "found"], ["Never (we say) ship it", "ship"], ["No team with experts (n = 5) found that", "found"], ["ratio of 4.5 at least", "5"]]) assert.equal(wholeStart(text, q), false, text);
  for (const [text, q] of [["One.\n- Test early", "Test"], ["| Cell text", "Cell"], ["Rule. 2That duty", "That"], ["a) Plan it", "Plan"], ["end.\n**7.3** List them", "List"], ["design; (7) Judge work", "Judge"], ["Done.\u201d Judge work", "Judge"], ["Done.[12] Judge work", "Judge"]]) assert.equal(wholeStart(text, q), true, text);
});

test("a sentence can end in a percentage, a note number or a bracket, but not inside a number", () => {
  for (const after of ["%).", "%)\n\nNext", " [3].", "[3] .", "."]) assert.equal(endsWhole(after), true, after);
  for (const after of [".5 or more", " unless told", ") unless told"]) assert.equal(endsWhole(after), false, after);
});
test("a list item keeps the line that reverses it", () => {
  assert.match(negatedLeadIn("Rules.\n\nDo not:\n\n- hide it\n- "), /Do not/);
  assert.equal(negatedLeadIn("Not this.\n\nYou can:\n\n- "), null);
  const page = `${PAGE}\n\nDo not:\n\n- use colour alone to convey any meaning\n`, events = [...base(), scrape("https://b.org/x", page)];
  const item = (r) => Object.assign(r.standards[0], { url: "https://b.org/x", quote: "use colour alone to convey any meaning" });
  only(problems(item, events), /may reverse it/);
  assert.deepEqual(problems((r) => { item(r).under = "Do not:"; }, events), []);
});
test("a changed number or sign fails", () => {
  const events = [...base(), scrape("https://b.org/x", `${PAGE} The result was reliable at p < 0.5 in all groups.`)];
  const say = (q) => problems((r) => Object.assign(r.standards[0], { url: "https://b.org/x", quote: q }), events);
  assert.deepEqual(say("The result was reliable at p < 0.5 in all groups."), []);
  only(say("The result was reliable at p > 05 in all groups."), /number or sign/);
});
test("deleting a hard area from the map is noticed", () => {
  const draft = { content: JSON.stringify({ areas: [...good().areas, { name: "Hard area" }] }) }, seen = readTranscript(jsonl(...base()));
  only(check(good(), seen, [draft]).problems, /"Hard area" was on your map/);
  assert.deepEqual(check({ ...good(), droppedAreas: [{ name: "Hard area", why: "Merged into Area 1" }] }, seen, [draft]).problems, []);
});

test("a quote can open with a sign, and Hindi can be quoted", () => {
  const hindi = "उपयोगकर्ता को हमेशा स्पष्ट प्रतिक्रिया दें।", events = [...base(), scrape("https://b.org/x", `${PAGE}\n\n≥ 44 px is the minimum size for touch targets.\n\n${hindi}\n`)];
  const say = (q) => problems((r) => Object.assign(r.standards[0], { url: "https://b.org/x", quote: q }), events);
  assert.deepEqual(say("≥ 44 px is the minimum size for touch targets."), []);
  only(say("≤ 44 px is the minimum size for touch targets."), /number or sign/);
  assert.deepEqual(say(hindi), []);
});
test("the report's summary says how many areas were taken off the map", () => {
  assert.match(report({ ...good(), droppedAreas: [{ name: "Hard area", why: "ran out of time" }] }, { verdict: PASSED, problems: [], passages: {} }).split("## ")[1], /1 taken off the map/);
});
