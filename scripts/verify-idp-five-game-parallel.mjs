// Verify that the five-game sidecar does not change existing historical
// production or the verified first two observations used by V103.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [oldPath,newPath]=process.argv.slice(2);
assert.ok(oldPath&&newPath);
const old=JSON.parse(fs.readFileSync(oldPath,'utf8')),next=JSON.parse(fs.readFileSync(newPath,'utf8'));
const {idpProductionEvidence:a,...left}=old,{idpProductionEvidence:b,...right}=next;
assert.deepEqual(right,left,'historical and current qualified stats must be identical');
if(old.weightPlan?.mode!=='in-season'){assert.equal(a,undefined);assert.equal(b,undefined);console.log('FIVE_GAME_PARALLEL_OFFSEASON_PASS');process.exit(0);}
assert.equal(a.sourceModel,'idp-v102-sample-maturity-v101-role-growth-lineage');assert.equal(b.sourceModel,'research-legacy-fixed-raw-v1');
const {records:ar,sourceModel:am,...ah}=a,{records:br,sourceModel:bm,...bh}=b;
assert.deepEqual(ah,bh,'raw identity, scoring configuration, and snapshot generation must match');
assert.equal(ah.sourceBlob,'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974');
assert.equal(ah.generatedAt,old.generatedAt);assert.equal(ah.completedWeek,old.completedWeek);assert.equal(ah.season,old.currentSeason);
assert.deepEqual(Object.keys(ar).sort(),Object.keys(br).sort());assert.ok(Object.keys(ar).length>100);
let extended=0,full=0;
for(const [id,r] of Object.entries(ar)){
 const q=br[id];assert.equal(q.raw,r.raw,'raw scoring changed '+id);assert.equal(q.games,r.games,'qualified game count changed '+id);
 assert.equal(q.games,Number(old.qualifiedCurrentStats?.[id]?.gp));
 assert.ok(q.prior.length<=Math.min(4,q.games-1));assert.deepEqual(q.prior.slice(0,2),r.prior,'legacy evidence changed '+id);
 for(const [i,p] of q.prior.entries()){assert.equal(p.games,q.games-i-1);assert.ok(Number.isFinite(p.score)&&p.score>=180&&p.score<=1500);}
 if(q.prior.length>r.prior.length)extended++;if(q.prior.length===4)full++;
}
assert.ok(extended>0,'no extended evidence');
console.log('FIVE_GAME_PARALLEL_PASS '+JSON.stringify({records:Object.keys(ar).length,extended,full,legacyRawAndPriorExact:true,qualifiedStatisticsUnchanged:true}));
