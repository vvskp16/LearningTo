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
