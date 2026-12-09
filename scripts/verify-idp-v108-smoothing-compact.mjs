// Validate that production smoothing evidence is additive and tied to the
// exact qualified Sleeper snapshot. No network, valuation or publication.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {V108_RAW_MODEL,V108_RAW_BLOB} from './idp-v108-release-contract.mjs';
const [beforePath,afterPath]=process.argv.slice(2);
assert.ok(beforePath&&afterPath,'usage: verify-idp-smoothing-compact.mjs original.json enriched.json');
const before=JSON.parse(fs.readFileSync(beforePath,'utf8'));
const after=JSON.parse(fs.readFileSync(afterPath,'utf8'));
const {idpProductionEvidence:e,...unchanged}=after;
const {idpProductionEvidence:old,...expected}=before;
assert.deepEqual(unchanged,expected,'original historical scoring snapshot was modified');
if(before.weightPlan?.mode!=='in-season'){
 assert.equal(e,undefined,'offseason must not contain current-season smoothing evidence');
 console.log('IDP_SMOOTHING_COMPACT_VERIFIED '+JSON.stringify({mode:before.weightPlan?.mode,unchanged:true,records:0}));
}else{
 assert.equal(e?.schema,1);
 assert.equal(e.sourceModel,V108_RAW_MODEL);
 assert.equal(e.sourceBlob,V108_RAW_BLOB);
 assert.equal(e.generatedAt,before.generatedAt);
 assert.equal(e.season,before.currentSeason);
 assert.equal(e.completedWeek,before.completedWeek);
 assert.equal(before.currentSeasonQualification?.fullWeekValuationGate,true);
 const settings=JSON.parse(e.scoringKey);
 assert.ok(Array.isArray(settings)&&settings.length>0&&settings.every(q=>Array.isArray(q)&&q.length===2&&typeof q[0]==='string'&&q[0].startsWith('idp_')&&Number.isFinite(Number(q[1]))),'invalid scoring key');
 assert.equal(new Set(settings.map(q=>q[0])).size,settings.length,'duplicate scoring setting');
 const records=Object.entries(e.records||{});
 assert.ok(records.length>100,'insufficient observed production evidence');
 const current=before.qualifiedCurrentStats||{};
 const validScore=n=>typeof n==='number'&&Number.isFinite(n)&&n>=180&&n<=1500;
 let withPrior=0;
 for(const [id,r] of records){
   assert.ok(Object.hasOwn(current,id),'record without qualified player '+id);
   assert.ok(Number.isInteger(r.games)&&r.games>=1&&r.games===Number(current[id]?.gp),'game-count mismatch '+id);
   assert.ok(r.games<=before.completedWeek,'future games '+id);
   assert.ok(validScore(r.raw),'invalid raw score '+id);
   assert.ok(Array.isArray(r.prior)&&r.prior.length<=Math.min(4,r.games-1),'invalid prior history '+id);
   if(r.prior.length)withPrior++;
   for(const [i,p] of r.prior.entries()){
     assert.equal(p.games,r.games-i-1,'noncontiguous prior score '+id);
     assert.ok(validScore(p.score),'invalid prior score '+id);
   }
 }
 console.log('IDP_SMOOTHING_COMPACT_VERIFIED '+JSON.stringify({mode:before.weightPlan.mode,unchanged:true,records:records.length,withPrior,season:e.season,completedWeek:e.completedWeek}));
}
