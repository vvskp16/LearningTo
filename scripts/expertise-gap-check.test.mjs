import test from "node:test";
import assert from "node:assert/strict";
import { checkDiagnostic } from "./expertise-gap-check.mjs";

// Synthetic fixtures are checker tests, not model observations.
const item = (id, behaviorId, priority="core", kind="target") => ({id,behaviorId,priority,kind,competencyId:behaviorId,criterion:"synthetic expected response"});
const makeDecision = (behaviorId,action="probe")=>({behaviorId,action,causeStatus:"unresolved",reason:"Observed symptom only",nextProbe:"Compare matched structured instruction to source-only intervention on fresh variants",hypotheses:[{type:"application",rationale:"May omit known rule"},{type:"knowledge",rationale:"Rule may be unavailable or misunderstood"}]});
function fixture() {
  const cases=[{id:"a",family:"family-a",artifact:"fixture/a",items:[item("i","evidence"),item("c","control","critical","control")]},{id:"b",family:"family-b",artifact:"fixture/b",items:[item("i","evidence"),item("v","variance")]}];
  const attempts=cases.flatMap(c=>[1,2].map(t=>({caseId:c.id,trial:t,session:"s"+t,artifact:"fixture/"+c.id+"-"+t,status:"observed",results:c.items.map(i=>({itemId:i.id,outcome:i.id==="i"?"fail":i.id==="v"&&t===1?"fail":"pass",evidence:"Synthetic rationale"}))})));
  return {schemaVersion:1,kind:"competency-diagnostic",domain:"synthetic",revision:"d1",author:"lead",scope:"synthetic checker fixture",
    protocol:{revision:"p1",author:"independent",purpose:"discovery-only",frozenDate:"2026-12-24",frozenBeforeRuns:true,trials:2,evidence:"fixture/protocol",limitations:"synthetic",setup:{model:"fixture",harness:"fixture",tools:"none",budget:"same"},cases},
    run:{protocolRevision:"p1",reviewer:"independent",date:"2026-12-24",evidence:"fixture/run",limitations:"synthetic",attempts},
    decisions:[makeDecision("evidence"),makeDecision("variance")]};
}
const result = r => checkDiagnostic(r);
const observation = (r,key) => result(r).summary.find(s=>s.behaviorId===key);
const errors = r => result(r).problems.join("\n");

test("derives distinct-family signal, mixed failures and passing controls",()=>{
  const r=fixture(); assert.deepEqual(result(r).problems,[]);
  assert.equal(observation(r,"evidence").classification,"cross-scenario-signal");
  assert.equal(observation(r,"variance").classification,"mixed");
  assert.equal(observation(r,"control").classification,"no-observed-failure");
});
test("repeated same scenario is not cross-scenario signal",()=>{
  const r=fixture();r.protocol.cases[1].family="family-a";
  assert.equal(observation(r,"evidence").classification,"recurring-same-scenario");
});
test("explicitly unavailable remains unassessed, does not manufacture recurrence",()=>{
  const r=fixture();const a=r.run.attempts[3];a.status="unavailable";a.reason="worker did not return";
  a.results.forEach(x=>x.outcome="unassessed");
  assert.deepEqual(result(r).problems,[]);
  const s=observation(r,"evidence");assert.equal(s.classification,"recurring-same-scenario");assert.equal(s.complete,false);assert.equal(s.unassessed,1);
  a.results[0].outcome="fail";assert.match(errors(r),/unavailable attempt cannot pass\/fail/);
});
test("missing and duplicate attempts/items and reused sessions/artifacts fail",()=>{
  const r=fixture();r.run.attempts[1]=structuredClone(r.run.attempts[0]);
  r.run.attempts[3].session="s1";
  assert.match(errors(r),/Duplicate attempt/);assert.match(errors(r),/Missing attempt/);assert.match(errors(r),/Duplicate observed artifact/);assert.match(errors(r),/Session reused/);
  const q=fixture();q.run.attempts[0].results.pop();assert.match(errors(q),/missing item/);
});
test("critical control false positives require risk review",()=>{
  const r=fixture();r.run.attempts[0].results[1].outcome="fail";
  assert.equal(observation(r,"control").controlFailure,true);assert.match(errors(r),/needs a remediation/);
  r.decisions.push(makeDecision("control"));assert.match(errors(r),/risk-review for critical failure/);
  r.decisions.at(-1).action="risk-review";assert.deepEqual(result(r).problems,[]);
});
test("no diagnosis without competing hypotheses or with an invented confirmed cause",()=>{
  const r=fixture();r.decisions[0].causeStatus="confirmed";r.decisions[0].hypotheses.pop();
  assert.match(errors(r),/cannot establish a cause/);assert.match(errors(r),/two distinct plausible explanations/);
});
test("all-pass behavior cannot be routed as a gap",()=>{
  const r=fixture();r.decisions.push(makeDecision("control"));assert.match(errors(r),/all passed; do not invent a gap/);
});
test("discovery purpose, independence, freeze and matching revision required",()=>{
  const r=fixture();r.protocol.purpose="holdout";r.protocol.author=r.author;r.protocol.frozenBeforeRuns=false;r.run.protocolRevision="wrong";
  assert.match(errors(r),/discovery-only/);assert.match(errors(r),/Independent diagnostic author/);assert.match(errors(r),/Freeze rubric/);assert.match(errors(r),/match frozen protocol/);
});
test("same behavior cannot mix targets and controls; malformed inputs report problems",()=>{
  const r=fixture();r.protocol.cases[1].items[0].kind="control";assert.match(errors(r),/cannot mix competency or target\/control/);
  assert.ok(result(null).problems.length);assert.ok(result({protocol:{cases:[{id:"a"}]}}).problems.length);
});
test("missing evidence without an observed failure stays unassessed and needs evidence, not a gap claim",()=>{
  const r=fixture();r.run.attempts.filter(a=>a.caseId==="a").forEach(a=>{
    a.status="unavailable";a.reason="no response";a.results.forEach(x=>x.outcome="unassessed");
  });
  r.decisions.push(makeDecision("control","collect-evidence"));
  const s=observation(r,"control");assert.equal(s.classification,"unassessed");assert.equal(s.fail,0);assert.equal(s.complete,false);
  assert.deepEqual(result(r).problems,[]);
});
test("cannot create a cross-family signal by reusing the exact same declared case artifact",()=>{
  const r=fixture();r.protocol.cases[1].artifact=r.protocol.cases[0].artifact;
  assert.match(errors(r),/Duplicate diagnostic case artifact/);
});
