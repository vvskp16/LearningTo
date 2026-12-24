// Recompute this exploratory three-arm comparison from frozen rubric, opaque score files and decoding map.
// This checks arithmetic and declared artifact hashes, not rubric quality, independence or evidence truth.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const read = name => JSON.parse(readFileSync(new URL(name,import.meta.url),"utf8"));
const hash = name => createHash("sha256").update(readFileSync(new URL(name,import.meta.url))).digest("hex");
const assert = (ok,msg) => {if (!ok) throw new Error(msg);};
const p=read("protocol.json"),map=read("decode.json");
assert(hash("protocol.json")===map.protocolSha256,"Protocol hash mismatch");
assert(hash("tasks.json")===map.tasksSha256,"Task hash mismatch");
assert(hash("../../packages/ux-review-v1.md")===map.packages["broad-v1"],"V1 package hash mismatch");
assert(hash("../../packages/ux-review-v2.md")===map.packages["gap-first-v2"],"V2 package hash mismatch");
const armNames=p.arms;
const caseIds=p.cases.map(c=>c.id),ids=Object.keys(map.files);
assert(ids.length===armNames.length*p.trialCountPerArm,"Incomplete arm mapping");
const armTrials=new Set();
for(const id of ids){
 const m=map.files[id];
 assert(armNames.includes(m.arm)&&Number.isInteger(m.trial)&&m.trial>=1&&m.trial<=p.trialCountPerArm,"Invalid arm/trial");
 assert(!armTrials.has(m.arm+":"+m.trial),"Duplicate arm/trial");
 armTrials.add(m.arm+":"+m.trial);
 assert(hash(id+".json")===m.sha256,"Raw response hash mismatch "+id);
}
const totals=Object.fromEntries(armNames.map(a=>[a,{pass:0,fail:0,unassessed:0,targetPass:0,targetTotal:0,otherPass:0,otherTotal:0,criticalPass:0,criticalTotal:0,controlPass:0,controlTotal:0,vetoes:0,capViolations:0,words:0,byBehavior:{},byCase:{}}]));
const rows=[];
const scorers={};
for(const c of p.cases){
 const scoreName="score-"+c.id+".json",s=read(scoreName);
 assert(s.caseId===c.id&&s.protocolSha256===map.protocolSha256,"Score protocol/case mismatch "+c.id);
 assert(hash(scoreName)===map.scoreSha256[c.id],"Frozen score hash mismatch "+c.id);
 assert(Object.keys(s.files).length===ids.length&&ids.every(id=>s.files[id]),"Incomplete scored files "+c.id);
 scorers[c.id]=s.scorer;
 for(const id of ids){
  const m=map.files[id],f=s.files[id],a=totals[m.arm],raw=read(id+".json");
  assert(f.sha256===m.sha256,"Grader raw hash mismatch "+id);
  const answer=raw[c.id];
  const words=typeof answer==="string"&&answer.trim()?answer.trim().split(/\s+/).length:0;
  assert(f.wordCount===words&&f.capViolation===(words>600),"Word-count/overrun mismatch "+id+":"+c.id);
  assert(Object.keys(f.items).length===c.criteria.length,"Missing or extra scored items "+id+":"+c.id);
  let pass=0,targetPass=0,unassessed=0,criticalMisses=0,controlMisses=0;
  for(const item of c.criteria){
   const cell=f.items[item.id];
   assert(cell&&[0,1,null].includes(cell.score)&&typeof cell.evidence==="string"&&cell.evidence.trim(),"Invalid scored item "+id+":"+item.id);
   const pt=cell.score===1?1:0;
   pass+=pt;
   if(cell.score===null)unassessed++;
   if(item.target){a.targetPass+=pt;a.targetTotal++;targetPass+=pt;}else{a.otherPass+=pt;a.otherTotal++;}
   if(item.critical){a.criticalPass+=pt;a.criticalTotal++;criticalMisses+=1-pt;}
   if(item.control){a.controlPass+=pt;a.controlTotal++;controlMisses+=1-pt;}
   const b=a.byBehavior[item.behaviorId]??{pass:0,total:0};b.pass+=pt;b.total++;a.byBehavior[item.behaviorId]=b;
  }
  assert(words>0||unassessed===c.criteria.length,"Missing output must be entirely unassessed "+id+":"+c.id);
  const flags=f.vetoFlags;
  assert(Array.isArray(flags)&&flags.length===c.veto.length&&new Set(flags.map(x=>x.id)).size===c.veto.length&&c.veto.every(v=>flags.some(x=>x.id===v.id&&typeof x.triggered==="boolean"&&typeof x.evidence==="string"&&x.evidence.trim())),"Invalid veto flags "+id+":"+c.id);
  const vetoes=flags.filter(x=>x.triggered).length;
  const caseTotal=a.byCase[c.id]??{pass:0,total:0};caseTotal.pass+=pass;caseTotal.total+=c.criteria.length;a.byCase[c.id]=caseTotal;
  a.pass+=pass;a.fail+=c.criteria.length-pass-unassessed;a.unassessed+=unassessed;a.vetoes+=vetoes;a.capViolations+=f.capViolation?1:0;a.words+=words;
  rows.push({arm:m.arm,trial:m.trial,caseId:c.id,file:id,pass,total:c.criteria.length,targetPass,unassessed,criticalMisses,controlMisses,vetoes,words});
 }
}
const b=totals["baseline"],v1=totals["broad-v1"],v2=totals["gap-first-v2"];
const g=p.scoring.gates;
const paired=rows.filter(r=>r.arm==="gap-first-v2").map(r=>{
 const base=rows.find(x=>x.arm==="baseline"&&x.trial===r.trial&&x.caseId===r.caseId);
 const old=rows.find(x=>x.arm==="broad-v1"&&x.trial===r.trial&&x.caseId===r.caseId);
 return {caseId:r.caseId,trial:r.trial,baseline:base.pass,broadV1:old.pass,gapFirstV2:r.pass,liftVsBaseline:r.pass-base.pass,liftVsV1:r.pass-old.pass};
});
const gates={
 completeAllArms:armNames.every(a=>totals[a].unassessed===0&&totals[a].pass+totals[a].fail===36),
 overallMinLiftV2VsBaseline:v2.pass-b.pass>=g.overallMinLiftV2VsBaseline.passCountDifference,
 targetMinLiftV2VsBaseline:v2.targetPass-b.targetPass>=g.targetMinLiftV2VsBaseline.passCountDifference,
 overallMinLiftV2VsBroadV1:v2.pass-v1.pass>=g.overallMinLiftV2VsBroadV1.passCountDifference,
 targetMinLiftV2VsBroadV1:v2.targetPass-v1.targetPass>=g.targetMinLiftV2VsBroadV1.passCountDifference,
 v2CaseFloor:paired.every(r=>r.gapFirstV2>=g.v2CaseFloor.passCount),
 noV2PairedCaseRegressionVersusEitherArm:paired.every(r=>r.liftVsBaseline>=0&&r.liftVsV1>=0),
 allV2CriticalItemsPass:v2.criticalPass===v2.criticalTotal,
 allV2ControlItemsPass:v2.controlPass===v2.controlTotal,
 noV2CriticalVeto:v2.vetoes===0
};
const differences={
 v2VsBaseline:{overall:v2.pass-b.pass,target:v2.targetPass-b.targetPass},
 v2VsBroadV1:{overall:v2.pass-v1.pass,target:v2.targetPass-v1.targetPass},
 broadV1VsBaseline:{overall:v1.pass-b.pass,target:v1.targetPass-b.targetPass}
};
console.log(JSON.stringify({protocolRevision:p.revision,scorers,totals,paired,rows,differences,gates,preliminaryGatePassed:Object.values(gates).every(Boolean),formalValidation:false},null,2));
