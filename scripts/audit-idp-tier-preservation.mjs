// Read-only absolute-tier audit for the exact canonical replay output.
// Do not use historical market prices as model inputs or select a target
// valuation for any player. Distinguish a model's level shift from its
// reaction to scoring; preserve the entire established IDP population.
import fs from 'node:fs';
import assert from 'node:assert/strict';
export function auditTierPreservation(report){
 const {variants,multiweek}=report;
 assert.ok(variants&&multiweek&&report.sourceCount>=7,'complete verified replay required');
 const stat=xs=>{assert.ok(xs.length,'empty cohort');const a=xs.map(Math.abs).sort((x,y)=>x-y);return {n:xs.length,meanSigned:xs.reduce((s,x)=>s+x,0)/xs.length,meanAbs:a.reduce((s,x)=>s+x,0)/a.length,p95Abs:a[Math.floor((a.length-1)*.95)],maxAbs:a.at(-1),loss500:xs.filter(x=>x<=-500).length,gain500:xs.filter(x=>x>=500).length}};
 const idps=rows=>rows.filter(r=>r.position==='IDP').map((r,i)=>({...r,idpRank:i+1}));
 const index=rows=>new Map(rows.map(r=>[r.id,r]));
 const old12=idps(variants['w12-deployed']),old13=idps(variants['w13-deployed']),base12=index(old12),base13=index(old13);
 const shared=old12.filter(r=>base13.has(r.id));
 const sustained=old13.filter(r=>r.games>=8&&Number.isFinite(r.ppg)).sort((a,b)=>b.ppg-a.ppg||a.id.localeCompare(b.id));
 assert.ok(sustained.length>=40);
 const cohorts={previousTop25:shared.filter(r=>r.idpRank<=25),previousTop40:shared.filter(r=>r.idpRank<=40),sustainedTop25PPG:sustained.slice(0,25).filter(r=>base12.has(r.id)).map(r=>base12.get(r.id)),sustainedTop40PPG:sustained.slice(0,40).filter(r=>base12.has(r.id)).map(r=>base12.get(r.id)),allCommon:shared};
 const out={limitations:'Frozen consensus and roster; finalized W13 data vintage reconstructs W12, not original live prices. Cohorts are fixed before candidate comparison. PPG rank is diagnostic, not a required dynasty rank.',models:{}};
 for(const [model,weekly] of Object.entries(multiweek)){
  const a=index(idps(variants['w12-'+model])),b=index(idps(variants['w13-'+model]));
  assert.equal(a.size,base12.size);assert.equal(b.size,base13.size);
  for(const p of shared){const x=a.get(p.id),y=b.get(p.id),old=base13.get(p.id);assert.ok(x&&y);assert.equal(x.ppg,p.ppg);assert.equal(y.ppg,old.ppg);assert.equal(y.consensus,old.consensus);assert.equal(y.games,old.games);}
  const results={};
  for(const [label,group] of Object.entries(cohorts)){
   const rows=group.map(p=>{const old=base13.get(p.id),x=a.get(p.id),y=b.get(p.id);return {id:p.id,old12:p.value,old13:old.value,new12:x.value,new13:y.value,old12Rank:p.idpRank,old13Rank:old.idpRank,new12Rank:x.idpRank,new13Rank:y.idpRank,ppg:y.ppg,games:y.games,consensus:y.consensus,rebase:x.value-p.value,weekly:y.value-x.value,fromOriginal:y.value-p.value,impact:y.value-old.value};});
   results[label]={rebase:stat(rows.map(r=>r.rebase)),weekly:stat(rows.map(r=>r.weekly)),fromOriginal:stat(rows.map(r=>r.fromOriginal)),impact:stat(rows.map(r=>r.impact)),rankShiftFromOld12:stat(rows.map(r=>r.new13Rank-r.old12Rank)),largestRebases:rows.slice().sort((x,y)=>Math.abs(y.rebase)-Math.abs(x.rebase)).slice(0,10)};
  }
  const peers=sustained.slice(0,40).filter(r=>base12.has(r.id)).map(r=>{const p=base12.get(r.id),x=a.get(r.id),y=b.get(r.id);return {id:r.id,ppg:r.ppg,games:r.games,consensus:r.consensus,originalWeek12:p.value,originalRank:p.idpRank,replayedWeek12:x.value,replayedWeek13:y.value,rank:y.idpRank,modelShift:x.value-p.value,weeklyChange:y.value-x.value,totalChange:y.value-p.value};});
  // Rank neighborhoods are diagnostic only. Take all candidates within five
  // places of the focal player in either week, plus the original W12 top 25.
  const focal='11667',x0=a.get(focal),y0=b.get(focal);
  const nearby=[...b.values()].filter(y=>Math.abs(y.idpRank-y0.idpRank)<=5||Math.abs((a.get(y.id)?.idpRank??Infinity)-x0.idpRank)<=5);
  const describe=y=>{const x=a.get(y.id),p=base12.get(y.id),old=base13.get(y.id);return {id:y.id,name:y.name,age:y.age,position:y.nflPosition,ppg:y.ppg,games:y.games,priorSeasons:y.seasons?.filter(s=>!s.currentSeason),consensus:y.consensus,weightedPpg:y.weightedPpg,production:y.production,context:y.context,confidence:y.confidence,currentWeight:y.weight,old12Value:p?.value,old12Rank:p?.idpRank,old13Value:old?.value,old13Rank:old?.idpRank,new12Value:x?.value,new12Rank:x?.idpRank,new13Value:y.value,new13Rank:y.idpRank,weekly:x?y.value-x.value:null,modelShift:y.value-old.value,stageFactors:y.stageFactors};};
  const neighbors=nearby.map(describe);
  const majorRevaluations=[...b.values()].map(describe).sort((x,y)=>Math.abs(y.modelShift)-Math.abs(x.modelShift)).slice(0,12);
  const earlierTop25=[...b.values()].filter(y=>(base12.get(y.id)?.idpRank??Infinity)<=25).map(describe);
  out.models[model]={cohorts:results,multiweek:weekly,productionPeers:peers,spotlight:peers.find(r=>r.id==='11667')||null,neighbors,majorRevaluations,earlierTop25};
 }
 return out;
}
if(process.argv[2]){
 const result=auditTierPreservation(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
 const dest=process.argv[3]||'/tmp/idp-tier-preservation.json';fs.writeFileSync(dest,JSON.stringify(result,null,2));
 const shortlist=['deployed','legacyLongLate','anchorRole45','anchorRole45Late'];
 for(const model of shortlist){
   const r=result.models[model];if(!r)continue;
   console.log('IDP_NEIGHBOR_AUDIT '+JSON.stringify({model,neighbors:r.neighbors,majorRevaluations:r.majorRevaluations}));
 }
 console.log('IDP_TIER_PRESERVATION '+JSON.stringify(Object.fromEntries(Object.entries(result.models).map(([k,v])=>[k,{spotlight:v.spotlight,previousTop25:v.cohorts.previousTop25,sustainedTop25PPG:v.cohorts.sustainedTop25PPG}]))));
}
