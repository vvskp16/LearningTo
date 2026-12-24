import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkExpertise } from "./expertise-check.mjs";

const seed = JSON.parse(readFileSync(new URL("../docs/expertise/ux-pilot.json", import.meta.url), "utf8"));

function verifiedFixture() {
  // Synthetic records exercise the checker, never count as observed performance.
  const r = structuredClone(seed);
  r.state = "validated";
  r.sources = [ {...r.sources[0], status: "inspected", pinned: true, version: "commit-abc123", reuse: "permitted"} ];
  r.competencies = [{...r.competencies[0], coverage: "implemented", sourceIds: [r.sources[0].id], integration: "skill.md#synthetic"}];
  r.package = {artifact:"fixture/skill.md",revision:r.revision,limitations:"Synthetic test only"};
  r.evaluation = {status:"completed",summary:"Synthetic test only",
    protocol:{revision:"p1",holdoutAuthor:"external-holdout",rubric:"Synthetic scoring",evidence:"fixture/protocol",limitations:"Test data",frozenDate:"2026-12-23",frozenBeforeTuning:true,minLift:0.1,trials:2,
      setup:{model:"fixed model v1",harness:"fixed harness v1",tools:"same tools",budget:"same time and tokens",baseline:"no expertise package",candidate:r.revision},
      cases:[{id:"h1",kind:"held-out",critical:true,minScore:0.8,competencyIds:[r.competencies[0].id],rubric:"Fixed rubric",holdoutRef:"fixture/held-out"}]},
    run:{protocolRevision:"p1",packageRevision:r.revision,date:"2026-12-24",matched:true,evidence:"fixture/run",limitations:"Synthetic data",
      pairs:[1,2].map(t=>({caseId:"h1",trial:t,baseline:0.5,candidate:0.9,baselineArtifact:"fixture/baseline-"+t,candidateArtifact:"fixture/candidate-"+t}))}};
  r.review = {reviewer:"external-reviewer",verdict:"passed",evidence:"fixture/review",protocolRevision:"p1",packageRevision:r.revision,limitations:"Synthetic test only"};
  return r;
}

test("candidate may contain real gaps and no trials", () => {
  assert.deepEqual(checkExpertise(seed), []);
  const blocked = structuredClone(seed);
  blocked.evaluation.status = "blocked";
  assert.deepEqual(checkExpertise(blocked), []);
});
test("self-declared validation and adoption cannot skip evidence", () => {
  const r = structuredClone(seed);
  r.state = "validated";
  r.adoption.status = "approved";
  assert.match(checkExpertise(r).join("\n"), /completed evaluation/);
  assert.match(checkExpertise(r).join("\n"), /Critical competency/);
  assert.match(checkExpertise(r).join("\n"), /independent passing review/);
});
test("structurally complete synthetic paired evidence passes", () => assert.deepEqual(checkExpertise(verifiedFixture()), []));
test("untrusted source and builder's self-review are blocked", () => {
  const r = verifiedFixture();
  r.sources[0].pinned = false;
  r.review.reviewer = r.author;
  r.evaluation.protocol.holdoutAuthor = r.author;
  assert.match(checkExpertise(r).join("\n"), /pinned, inspected/);
  assert.match(checkExpertise(r).join("\n"), /cannot independently review/);
  assert.match(checkExpertise(r).join("\n"), /authored independently/);
});
test("missing, duplicate or reused trial outputs are blocked", () => {
  const r = verifiedFixture();
  r.evaluation.run.pairs[1] = structuredClone(r.evaluation.run.pairs[0]);
  const p = checkExpertise(r).join("\n");
  assert.match(p,/Duplicate case\/trial/);
  assert.match(p,/distinct artifact references/);
  assert.match(p,/Missing pair/);
});
test("positive mean cannot hide critical regressions", () => {
  const r = verifiedFixture();
  r.evaluation.run.pairs[0].baseline = 1;
  r.evaluation.run.pairs[0].candidate = 0.8;
  r.evaluation.run.pairs[1].baseline = 0;
  r.evaluation.run.pairs[1].candidate = 1;
  assert.match(checkExpertise(r).join("\n"), /critical floor\/regression failed/);
});
test("equal baseline and candidate scores don't establish lift", () => {
  const r = verifiedFixture();
  for (const pair of r.evaluation.run.pairs) pair.baseline = pair.candidate;
  assert.match(checkExpertise(r).join("\n"), /below the predeclared minimum/);
});
test("wrong revision and missing critical holdout are rejected", () => {
  const r = verifiedFixture();
  r.evaluation.protocol.cases[0].critical = false;
  r.review.packageRevision = "prior-revision";
  assert.match(checkExpertise(r).join("\n"), /no critical held-out case/);
  assert.match(checkExpertise(r).join("\n"), /Review must match candidate revision/);
});
test("malformed record reports errors instead of crashing", () => {
  assert.ok(checkExpertise(null).length > 0);
  assert.ok(checkExpertise({state:"validated",evaluation:{status:"completed"}}).length > 0);
});

test("mean lift cannot hide a below-floor noncritical case", () => {
  const r = verifiedFixture();
  const base = r.evaluation.protocol.cases[0];
  r.evaluation.protocol.cases.push({...base, id:"h2",critical:false,minScore:0.8});
  r.evaluation.run.pairs.push(...[1,2].map(t=>({caseId:"h2",trial:t,baseline:0,candidate:0,baselineArtifact:"fixture/h2-baseline-"+t,candidateArtifact:"fixture/h2-candidate-"+t})));
  assert.match(checkExpertise(r).join("\n"), /h2:1 case score floor failed/);
});
test("validation requires implemented coverage and evaluation of each implemented competency", () => {
  const r = verifiedFixture();
  const c = r.competencies[0];
  c.priority = "core";
  c.coverage = "missing";
  c.sourceIds = [];
  r.evaluation.protocol.cases[0].critical = false;
  assert.match(checkExpertise(r).join("\n"), /at least one implemented competency/);
  const uncovered = verifiedFixture();
  uncovered.competencies.push({...uncovered.competencies[0], id:"new-core", priority:"core"});
  assert.match(checkExpertise(uncovered).join("\n"), /new-core has no held-out case for implemented competency/);
});
test("matched setup names the tested candidate revision", () => {
  const r = verifiedFixture();
  r.evaluation.protocol.setup.candidate = "another-revision";
  assert.match(checkExpertise(r).join("\n"), /Matched setup must identify the candidate revision/);
});

function gapFixture() {
  return {
    schemaVersion:1,kind:"competency-diagnostic",domain:"synthetic",revision:"d1",author:"builder",scope:"Synthetic test only",
    protocol:{revision:"discovery",author:"other",purpose:"discovery-only",frozenDate:"2026-12-23",frozenBeforeRuns:true,trials:2,evidence:"fixture/discovery",limitations:"synthetic",
      setup:{model:"fixture",harness:"fixture",tools:"fixture",budget:"fixture"},cases:[{id:"d",family:"f",artifact:"fixture/task",items:[{id:"i",behaviorId:"target",competencyId:"research",kind:"target",priority:"core",criterion:"synthetic behavior"}]}]},
    run:{protocolRevision:"discovery",reviewer:"other",date:"2026-12-23",evidence:"fixture/run",limitations:"synthetic",attempts:[1,2].map(t=>({caseId:"d",trial:t,session:"s"+t,artifact:"fixture/output-"+t,status:"observed",results:[{itemId:"i",outcome:"fail",evidence:"synthetic"}]}))},
    decisions:[{behaviorId:"target",action:"probe",reason:"synthetic",nextProbe:"synthetic",causeStatus:"unresolved",hypotheses:[{type:"knowledge",rationale:"synthetic"},{type:"application",rationale:"synthetic"}]}]
  };
}
function v2Fixture() {
  const r=verifiedFixture();r.schemaVersion=2;
  r.diagnostic={status:"completed",artifact:"fixture/diagnostic.json",revision:"d1",limitations:"synthetic",targets:[{behaviorId:"target",competencyId:"research",basis:"observed-gap",rationale:"synthetic"}]};
  r.evaluation.protocol.cases[0].behaviorIds=["target"];
  return r;
}
test("gap-first version requires actual linked diagnostic and release target coverage",()=>{
  const r=v2Fixture();assert.deepEqual(checkExpertise(r,gapFixture()),[]);
  assert.match(checkExpertise(r).join("\n"),/Linked diagnostic/);
  r.evaluation.protocol.cases[0].behaviorIds=[];
  assert.match(checkExpertise(r,gapFixture()).join("\n"),/Release holdout lacks diagnostic target/);
});
test("gap-first cannot package blocked diagnosis or claim passing behavior as gap",()=>{
  const r=v2Fixture();r.diagnostic.status="blocked";
  assert.match(checkExpertise(r).join("\n"),/without completed diagnosis/);
  const p=v2Fixture(),d=gapFixture();
  d.run.attempts.forEach(a=>a.results[0].outcome="pass");d.decisions=[];
  assert.match(checkExpertise(p,d).join("\n"),/must reference an observed failure/);
});
test("gap-first critical prerequisite requires traceable critical source; release protocol distinct",()=>{
  const r=v2Fixture();r.diagnostic.targets[0]={behaviorId:"target",basis:"critical-prerequisite",rationale:"synthetic",competencyId:r.competencies[0].id,sourceId:r.sources[0].id};
  assert.deepEqual(checkExpertise(r,gapFixture()),[]);
  r.diagnostic.targets[0].sourceId="not-pinned";
  assert.match(checkExpertise(r,gapFixture()).join("\n"),/Critical prerequisite/);
  r.evaluation.protocol.revision="discovery";
  assert.match(checkExpertise(r,gapFixture()).join("\n"),/distinct from diagnostic/);
});
test("new gap-first planning record can honestly block, but package target must match observed competency",()=>{
  const r=structuredClone(seed);r.schemaVersion=2;r.diagnostic={status:"blocked",limitations:"No independent diagnostic possible",targets:[]};
  assert.deepEqual(checkExpertise(r),[]);
  const q=v2Fixture();q.diagnostic.targets[0].competencyId="other";
  assert.match(checkExpertise(q,gapFixture()).join("\n"),/same competency/);
});
test("gap-first rejects exact discovery input/output reuse in release and duplicate release holdout references",()=>{
  const r=v2Fixture(),d=gapFixture();
  r.evaluation.protocol.cases[0].holdoutRef=d.protocol.cases[0].artifact;
  r.evaluation.run.pairs[0].baselineArtifact=d.run.attempts[0].artifact;
  r.evaluation.protocol.cases.push({...r.evaluation.protocol.cases[0],id:"h2"});
  const findings=checkExpertise(r,d).join("\n");
  assert.match(findings,/reuses disclosed diagnostic artifact/);assert.match(findings,/output reuses diagnostic artifact/);assert.match(findings,/Duplicate release holdout/);
});
test("all unavailable cannot count as completed gap-first diagnosis even for a critical prerequisite",()=>{
  const r=v2Fixture(),d=gapFixture();
  d.run.attempts.forEach(a=>{a.status="unavailable";a.reason="no output";a.results[0].outcome="unassessed"});
  d.decisions[0].action="collect-evidence";
  r.diagnostic.targets[0]={behaviorId:"target",basis:"critical-prerequisite",rationale:"synthetic",competencyId:r.competencies[0].id,sourceId:r.sources[0].id};
  assert.match(checkExpertise(r,d).join("\n"),/Completed diagnostic needs assessed observations/);
});
