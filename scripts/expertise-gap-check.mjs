// Structural diagnostic ledger: counts declared observations, not evidence authenticity,
// model internals, professional competence, or candidate validation.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const text = v => typeof v === "string" && !!v.trim();
const id = v => text(v) && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(v);
const date = v => text(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
const list = v => Array.isArray(v) ? v : [];
const causes = new Set(["knowledge", "application", "context", "tools", "evaluation", "execution", "unknown"]);
const outcomes = new Set(["pass", "fail", "unassessed"]);

export function checkDiagnostic(record) {
  const problems = [];
  const need = (ok, msg) => { if (!ok) problems.push(msg); };
  const req = (obj, fields, label) => fields.forEach(k => need(text(obj?.[k]), label + " needs " + k));
  const keyed = (rows, field, label, allowEmpty = false) => {
    const result = new Map();
    need(Array.isArray(rows) && (allowEmpty || rows.length > 0), label + " must be an array" + (allowEmpty ? "" : " with entries"));
    for (const row of list(rows)) {
      const key = row?.[field];
      if (!id(key) || result.has(key)) problems.push(label + " needs unique " + field);
      else result.set(key, row);
    }
    return result;
  };

  need(record?.schemaVersion === 1 && record?.kind === "competency-diagnostic", "Use diagnostic schemaVersion 1 and kind competency-diagnostic");
  req(record, ["domain", "revision", "author", "scope"], "record");
  const protocol = record?.protocol;
  req(protocol, ["revision", "author", "evidence", "limitations"], "protocol");
  need(protocol?.purpose === "discovery-only", "Diagnostic cases are discovery-only, never release holdout");
  need(protocol?.frozenBeforeRuns === true && date(protocol?.frozenDate), "Freeze rubric before baseline trials");
  need(text(protocol?.author) && protocol.author !== record?.author, "Independent diagnostic author required");
  const trials = protocol?.trials;
  const validTrials = Number.isInteger(trials) && trials >= 2 && trials <= 100;
  need(validTrials, "Declare 2–100 trials per case");
  req(protocol?.setup, ["model", "harness", "tools", "budget"], "setup");
  const cases = keyed(protocol?.cases, "id", "cases");
  const items = new Map();
  const behaviors = new Map();
  const caseArtifacts = new Set();
  for (const [caseId,c] of cases) {
    req(c, ["family", "artifact"], caseId);
    need(!caseArtifacts.has(c.artifact), "Duplicate diagnostic case artifact: " + c.artifact);
    caseArtifacts.add(c.artifact);
    for (const [itemId,item] of keyed(c.items, "id", caseId + " items")) {
      const key = caseId + ":" + itemId;
      req(item, ["criterion", "competencyId"], key);
      need(id(item.behaviorId), key + " needs behaviorId");
      need(["critical","core","extension"].includes(item.priority), key + " invalid priority");
      need(["target","control"].includes(item.kind), key + " needs target/control");
      items.set(key, {...item, caseId, family:c.family, observations:[]});
      if (id(item.behaviorId)) {
        const b = behaviors.get(item.behaviorId) ?? {behaviorId:item.behaviorId, competencyId:item.competencyId, kind:item.kind, items:[]};
        need(b.competencyId === item.competencyId && b.kind === item.kind, item.behaviorId + " cannot mix competency or target/control kinds");
        b.items.push(key);
        behaviors.set(item.behaviorId,b);
      }
    }
  }

  const run = record?.run;
  req(run, ["protocolRevision","reviewer","evidence","limitations"], "run");
  need(run?.protocolRevision === protocol?.revision, "Run must match frozen protocol");
  need(run?.reviewer !== record?.author, "Independent scorer required");
  need(date(run?.date) && date(protocol?.frozenDate) && run.date >= protocol.frozenDate, "Run must not precede freeze");
  need(Array.isArray(run?.attempts) && run.attempts.length > 0, "Record all expected attempts");
  const attempts = new Set(), artifacts = new Set(), sessionTrials = new Map();
  for (const attempt of list(run?.attempts)) {
    if (!cases.has(attempt?.caseId) || !validTrials || !Number.isInteger(attempt?.trial) || attempt.trial < 1 || attempt.trial > trials) {
      problems.push("Unknown case or invalid trial"); continue;
    }
    const key = attempt.caseId + ":" + attempt.trial;
    need(!attempts.has(key), "Duplicate attempt " + key);
    attempts.add(key);
    need(["observed","unavailable"].includes(attempt.status), key + " invalid status");
    req(attempt, ["session","artifact"], key);
    if (text(attempt.session)) {
      need(!sessionTrials.has(attempt.session) || sessionTrials.get(attempt.session) === attempt.trial, "Session reused across repeated trials: " + attempt.session);
      sessionTrials.set(attempt.session, attempt.trial);
    }
    if (attempt.status === "observed") {
      need(!artifacts.has(attempt.artifact), "Duplicate observed artifact " + attempt.artifact);
      artifacts.add(attempt.artifact);
    } else req(attempt, ["reason"], key + " unavailable");
    const results = keyed(attempt.results, "itemId", key + " results");
    const expected = [...items].filter(([,item]) => item.caseId === attempt.caseId);
    for (const itemId of results.keys()) need(items.has(attempt.caseId + ":" + itemId), key + " unknown item " + itemId);
    for (const [itemKey,item] of expected) {
      const r = results.get(item.id);
      if (!r) { problems.push(key + " missing item " + item.id); continue; }
      need(outcomes.has(r.outcome), key + " invalid outcome " + item.id);
      req(r, ["evidence"], key + ":" + item.id);
      need(attempt.status === "observed" || r.outcome === "unassessed", key + " unavailable attempt cannot pass/fail");
      item.observations.push(r.outcome);
    }
  }
  if (validTrials) for (const caseId of cases.keys()) for (let t=1; t<=trials; t++) need(attempts.has(caseId + ":" + t), "Missing attempt " + caseId + ":" + t);

  const summary = [];
  for (const b of behaviors.values()) {
    let pass=0, fail=0, unassessed=0, criticalFailure=false, controlFailure=false;
    const recurringCases = new Set(), recurringFamilies = new Set();
    const perItem = [];
    for (const key of b.items) {
      const i = items.get(key);
      const p=i.observations.filter(x=>x==="pass").length, f=i.observations.filter(x=>x==="fail").length;
      const u=Math.max(0,(validTrials?trials:0)-p-f);
      const complete=u===0 && i.observations.length===trials;
      const recurring=complete && f>=2 && p===0;
      if (recurring) { recurringCases.add(i.caseId); recurringFamilies.add(i.family); }
      pass+=p;fail+=f;unassessed+=u;
      if (f>0 && i.priority==="critical") criticalFailure=true;
      if (f>0 && i.kind==="control") controlFailure=true;
      perItem.push({caseId:i.caseId,itemId:i.id,family:i.family,pass:p,fail:f,unassessed:u,classification:recurring?"recurring-same-scenario":p&&f?"mixed":f?"isolated-or-incomplete-failure":u?"unassessed":"no-observed-failure"});
    }
    const classification=recurringFamilies.size>=2?"cross-scenario-signal":recurringCases.size?"recurring-same-scenario":pass&&fail?"mixed":fail?"isolated-or-incomplete-failure":unassessed?"unassessed":"no-observed-failure";
    summary.push({behaviorId:b.behaviorId,competencyId:b.competencyId,kind:b.kind,classification,pass,fail,unassessed,complete:unassessed===0,criticalFailure,controlFailure,recurringCases:[...recurringCases],recurringFamilies:[...recurringFamilies],items:perItem});
  }

  const decisions=keyed(record?.decisions,"behaviorId","decisions",true);
  for (const key of decisions.keys()) need(behaviors.has(key), "Decision names unknown behavior " + key);
  for (const s of summary) {
    const d=decisions.get(s.behaviorId);
    if (!s.fail && !s.unassessed) {
      need(!d || d.action==="no-change", s.behaviorId + " all passed; do not invent a gap");
      continue;
    }
    if (!d) { problems.push(s.behaviorId + " needs a remediation or evidence decision");continue; }
    req(d, ["reason","nextProbe"], s.behaviorId);
    need(d.causeStatus === "unresolved", s.behaviorId + " diagnosis cannot establish a cause from scores");
    const types=new Set();
    for (const h of list(d.hypotheses)) {
      need(causes.has(h?.type) && text(h?.rationale), s.behaviorId + " invalid cause hypothesis");
      if (causes.has(h?.type)) types.add(h.type);
    }
    need(types.size >= 2, s.behaviorId + " needs at least two distinct plausible explanations");
    need(s.criticalFailure ? d.action==="risk-review" : s.fail ? ["probe","collect-evidence","risk-review"].includes(d.action) : ["collect-evidence","probe"].includes(d.action),
      s.behaviorId + " requires " + (s.criticalFailure?"risk-review for critical failure":s.fail?"a discriminating probe":"more evidence"));
  }
  return {problems,summary};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new Error("Usage: node scripts/expertise-gap-check.mjs DIAGNOSTIC.json");
    const {problems,summary}=checkDiagnostic(JSON.parse(readFileSync(process.argv[2],"utf8")));
    if (problems.length) throw new Error(problems.join("\n"));
    console.log(JSON.stringify({kind:"discovery-only",summary},null,2));
  } catch (error) { console.error(error.message);process.exitCode=1; }
}
