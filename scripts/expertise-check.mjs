// Check a declared expertise record; does not authenticate sources, scores, artifacts or reviewers.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const text = (v) => typeof v === "string" && v.trim().length > 0;
const date = (v) => text(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const unit = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
const positiveInt = (v) => Number.isInteger(v) && v > 0;
const strings = (v) => Array.isArray(v) && v.length > 0 && v.every(text);

export function checkExpertise(record) {
  const p = [];
  const need = (ok, message) => { if (!ok) p.push(message); };
  const required = (obj, fields, label) => fields.forEach((key) => need(text(obj?.[key]), label + " needs " + key + "."));
  const uniqueRows = (rows, label) => {
    const out = new Map();
    need(Array.isArray(rows) && rows.length > 0, label + " must be a nonempty array.");
    for (const row of Array.isArray(rows) ? rows : []) {
      if (!text(row?.id) || out.has(row.id)) p.push(label + " needs distinct, nonempty IDs.");
      else out.set(row.id, row);
    }
    return out;
  };

  need(record?.schemaVersion === 1, "Use expertise schemaVersion 1.");
  required(record, ["domain", "revision", "author"], "Record");
  need(date(record?.reviewDate), "Record needs a valid reviewDate.");
  need(["candidate", "validated"].includes(record?.state), "state must be candidate or validated.");
  required(record?.scope, ["audience", "outcome"], "scope");
  for (const key of ["jobs", "exclusions", "constraints"]) need(strings(record?.scope?.[key]), "scope needs " + key + ".");
  const sources = uniqueRows(record?.sources, "sources");
  for (const [id, s] of sources) {
    required(s, ["title", "author", "url", "kind", "version", "locator", "contribution", "limits", "reuse"], "source " + id);
    need(["lead", "unavailable", "inspected"].includes(s.status), id + " has invalid source status.");
    need(date(s.accessDate), id + " needs an accessDate.");
    need(typeof s.pinned === "boolean", id + " must state whether the version is pinned.");
    need(["unknown", "permitted", "reference-only", "restricted"].includes(s.reuse), id + " needs a reuse status.");
    if (s.pinned) need(text(s.version) && !/^(main|master|latest|head|unknown|unverified|unavailable|pending|not pinned)$/i.test(s.version.trim()), id + " pinned version cannot be a moving or unknown reference.");
  }

  const competencies = uniqueRows(record?.competencies, "competencies");
  for (const [id, c] of competencies) {
    required(c, ["outcome", "scope", "guidance", "gap"], "competency " + id);
    need(["critical", "core", "extension"].includes(c.priority), id + " has invalid priority.");
    need(["missing", "sourced", "implemented"].includes(c.coverage), id + " has invalid coverage.");
    need(Array.isArray(c.sourceIds) && c.sourceIds.every((s) => text(s) && sources.has(s)) && new Set(c.sourceIds).size === c.sourceIds.length, id + " has invalid or duplicate source IDs.");
    if (["sourced", "implemented"].includes(c.coverage)) {
      need(Array.isArray(c.sourceIds) && c.sourceIds.some((s) => sources.get(s)?.status === "inspected"), id + " needs inspected evidence.");
    }
    if (c.coverage === "implemented") {
      need(text(c.integration), id + " needs a package integration locator.");
      need(Array.isArray(c.sourceIds) && c.sourceIds.length > 0 && c.sourceIds.every((s) => {
        const source = sources.get(s);
        return source?.status === "inspected" && source.pinned === true && ["permitted", "reference-only"].includes(source.reuse);
      }), id + " implemented coverage requires pinned, inspected sources with a recorded reuse basis.");
    }
  }

  const evaln = record?.evaluation;
  need(["not-run", "blocked", "completed"].includes(evaln?.status), "evaluation needs a status.");
  required(evaln, ["summary"], "evaluation");
  if (evaln?.status !== "completed") {
    need(!evaln?.run, "Unfinished evaluation must not contain a completed run.");
    need(record?.state !== "validated", "Validated requires completed evaluation.");
  }
  if (record?.state === "validated") {
    need([...competencies.values()].some((c) => c.coverage === "implemented"), "Validated needs at least one implemented competency.");
    for (const [id, c] of competencies) {
      if (c.priority === "critical") need(c.coverage === "implemented", "Critical competency " + id + " is not implemented.");
    }
    required(record?.package, ["artifact", "revision", "limitations"], "package");
    need(record?.package?.revision === record?.revision, "Package revision must match record revision.");
    need(record?.review?.verdict === "passed", "Validated requires independent passing review.");
    required(record?.review, ["reviewer", "evidence", "protocolRevision", "packageRevision", "limitations"], "review");
    need(record?.review?.reviewer !== record?.author, "Builder cannot independently review its own candidate.");
    need(record?.review?.packageRevision === record?.revision, "Review must match candidate revision.");
  }
  if (evaln?.status === "completed") {
    const protocol = evaln.protocol;
    const run = evaln.run;
    required(protocol, ["revision", "holdoutAuthor", "rubric", "evidence", "limitations"], "protocol");
    need(date(protocol?.frozenDate), "Protocol needs a freeze date.");
    need(protocol?.holdoutAuthor !== record?.author, "Holdout must be authored independently.");
    need(protocol?.frozenBeforeTuning === true, "Freeze the protocol before tuning.");
    need(unit(protocol?.minLift) && protocol.minLift > 0, "Predeclare a positive minimum lift.");
    need(positiveInt(protocol?.trials) && protocol.trials >= 2, "Predeclare at least two paired trials per case.");
    required(protocol?.setup, ["model", "harness", "tools", "budget", "baseline", "candidate"], "matched setup");
    need(protocol?.setup?.baseline !== protocol?.setup?.candidate, "Baseline and candidate must differ by the declared expertise package.");
    need(protocol?.setup?.candidate === record?.revision, "Matched setup must identify the candidate revision.");
    const cases = uniqueRows(protocol?.cases, "held-out cases");
    for (const [id, c] of cases) {
      required(c, ["rubric", "holdoutRef"], "case " + id);
      need(c.kind === "held-out" && typeof c.critical === "boolean" && unit(c.minScore), id + " needs held-out status, a critical flag and a normalized score floor.");
      need(!c.critical || c.minScore > 0, id + " critical score floor must be positive.");
      need(strings(c.competencyIds) && c.competencyIds.every((k) => competencies.has(k)), id + " needs valid competency IDs.");
    }
    required(run, ["protocolRevision", "packageRevision", "evidence", "limitations"], "run");
    need(run?.protocolRevision === protocol?.revision && run?.packageRevision === record?.revision, "Run must match protocol and candidate revisions.");
    need(date(run?.date) && date(protocol?.frozenDate) && run.date >= protocol.frozenDate, "Run date must not precede the frozen protocol.");
    need(run?.matched === true, "Run must record matched evaluation settings.");
    const observed = new Map();
    const artifacts = new Set();
    let lift = 0, count = 0;
    need(Array.isArray(run?.pairs) && run.pairs.length > 0, "Run needs paired trial outputs.");
    for (const pair of Array.isArray(run?.pairs) ? run.pairs : []) {
      const c = cases.get(pair?.caseId);
      if (!c || !positiveInt(pair?.trial) || pair.trial > protocol?.trials) {
        p.push("Unknown case or invalid trial."); continue;
      }
      const key = pair.caseId + ":" + pair.trial;
      need(!observed.has(key), "Duplicate case/trial " + key + ".");
      observed.set(key, pair);
      need(unit(pair.baseline) && unit(pair.candidate), key + " needs normalized scores for both arms.");
      for (const name of ["baselineArtifact", "candidateArtifact"]) {
        need(text(pair[name]) && !artifacts.has(pair[name]), key + " needs distinct artifact references.");
        artifacts.add(pair[name]);
      }
      if (unit(pair.baseline) && unit(pair.candidate)) {
        lift += pair.candidate - pair.baseline;
        count++;
        if (record.state === "validated") {
          need(pair.candidate >= c.minScore, key + " case score floor failed.");
          if (c.critical) need(pair.candidate >= pair.baseline, key + " critical floor/regression failed.");
        }
      }
    }
    if (positiveInt(protocol?.trials)) {
      for (const id of cases.keys()) for (let t = 1; t <= protocol.trials && t <= 10000; t++) need(observed.has(id + ":" + t), "Missing pair " + id + ":" + t + ".");
      need(protocol.trials <= 10000, "Trial count too large for this record checker.");
    }
    if (record.state === "validated") {
      for (const [id, c] of competencies) {
        if (c.coverage === "implemented") need([...cases.values()].some((entry) => Array.isArray(entry.competencyIds) && entry.competencyIds.includes(id)), id + " has no held-out case for implemented competency.");
        if (c.priority === "critical") need([...cases.values()].some((entry) => entry.critical && Array.isArray(entry.competencyIds) && entry.competencyIds.includes(id)), id + " has no critical held-out case.");
      }
      need(count > 0 && unit(protocol?.minLift) && lift / count + 1e-12 >= protocol.minLift, "Candidate mean lift is below the predeclared minimum.");
      need(record?.review?.protocolRevision === protocol?.revision, "Review must match frozen protocol.");
    }
  }
  need(["pending", "approved"].includes(record?.adoption?.status), "Record adoption as pending or approved separately.");
  if (record?.adoption?.status === "approved") {
    need(record.state === "validated", "Adoption requires validated candidate.");
    required(record.adoption, ["decisionBy", "evidence", "revision"], "adoption");
    need(record.adoption.revision === record.revision, "Adoption must match package revision.");
  }
  return p;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new Error("Usage: node scripts/expertise-check.mjs RECORD.json");
    const record = JSON.parse(readFileSync(process.argv[2], "utf8"));
    const p = checkExpertise(record);
    if (p.length) throw new Error(p.join("\n"));
    console.log("Expertise record structurally complete (" + record.state + "); source truth and actual performance require independent review.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
