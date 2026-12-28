import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aggregateAcquisitionProduction} from '../fleeced-acquisition-production-franchise-v1.mjs';
import {extendAcquisitionProduction} from '../fleeced-acquisition-production-extended-v1.mjs';
import {matchAcquisitionProduction} from '../fleeced-acquisition-production-match-v1.mjs';
const [productionPath,pricePath]=process.argv.slice(2);assert.ok(productionPath&&pricePath);
function record(path,marker,verdict){
 const lines=readFileSync(path,'utf8').split(/\r?\n/),matches=lines.filter(l=>l.startsWith(marker+' '));
 assert.equal(matches.length,1,marker);
 assert.ok(lines.some(l=>{try{return JSON.parse(l).verdict===verdict}catch{return false}}),verdict);
 return JSON.parse(matches[0].slice(marker.length+1));
}
const p=record(productionPath,'ACQUISITION_PRODUCTION_EVIDENCE','CANDIDATE_TRADE_PRODUCTION_ONLY');
const a=record(pricePath,'ACQUISITION_PRICE_EVIDENCE','FRANCHISE_ACQUISITION_ARCHIVE_CANDIDATE_PASS');
assert.equal(p.productionTotalsVerified,false);
assert.equal(a.sourceRevision,'f209bf08bec85fe9e2c61b090b4248c7673c2e88:d4d1f95dfaaed20777bc9af46cc694311fb65a14');
assert.deepEqual(p.coverage,[{season:2024,completedThrough:17},{season:2025,completedThrough:17},{season:2026,completedThrough:15}]);
assert.equal(a.audit.counts.trades,281);assert.equal(a.audit.counts.allocated,6);
const result=matchAcquisitionProduction({...p,audit:a.audit});
assert.equal(result.rows.length+result.excluded.length,281);
assert.equal(result.matchedStarts+result.unmatchedStarts,p.credits.length);
const assets=result.rows.flatMap(r=>r.assets),priced=assets.filter(x=>x.allocatedCost!==null),paired=priced.filter(x=>x.points!==null);
const summary={verdict:'ACQUISITION_PRODUCTION_DIRECT_CANDIDATE_PASS',trades:result.rows.length,excluded:result.excluded.length,matchedStarts:result.matchedStarts,unmatchedStarts:result.unmatchedStarts,players:assets.length,pricedPlayers:priced.length,pairedPlayers:paired.length,positiveCostPairs:paired.filter(x=>x.pointsPer1000!==null).length,observedPoints:assets.reduce((n,x)=>n+(x.points??0),0),pairedPoints:paired.reduce((n,x)=>n+x.points,0),pairedCost:paired.reduce((n,x)=>n+x.allocatedCost,0),excludedReasons:result.excluded.reduce((o,x)=>(o[x.reason]=(o[x.reason]||0)+1,o),{}),productionTotalsVerified:false};
console.log(JSON.stringify(summary));
if(process.argv.includes('--details'))console.log('DIRECT_ACQUISITION_PRODUCTION_EVIDENCE '+JSON.stringify(result));

if(process.argv.includes('--extended')){
 const extended=extendAcquisitionProduction({...p,audit:a.audit});
 assert.equal(extended.directMatchedStarts,result.matchedStarts);
 assert.equal(extended.extendedMatchedStarts+extended.extendedUnmatchedStarts,p.credits.length);
 const assets=extended.rows.flatMap(r=>r.assets),categories={};
 for(const x of assets)for(const c of x.creditSeasons){
  const bucket=categories[c.category]??={starts:0,points:0};bucket.starts+=c.starts;bucket.points+=c.points;
 }
 const paired=assets.filter(x=>x.observedPointsPer1000!==null);
 assert.equal(Object.values(categories).reduce((n,c)=>n+c.starts,0),extended.extendedMatchedStarts);
 assert.ok(Math.abs(Object.values(categories).reduce((n,c)=>n+c.points,0)+extended.unresolved.reduce((n,c)=>n+c.points,0)-p.credits.reduce((n,c)=>n+c.points,0))<0.0001);
 console.log(JSON.stringify({verdict:'ACQUISITION_PRODUCTION_EXTENDED_CANDIDATE_PASS',directMatchedStarts:extended.directMatchedStarts,extendedMatchedStarts:extended.extendedMatchedStarts,extendedUnmatchedStarts:extended.extendedUnmatchedStarts,categories,assets:assets.length,pricedAssets:assets.filter(x=>x.allocatedCost!==null).length,positiveCostPairs:paired.length,pairedPoints:paired.reduce((n,x)=>n+x.observedPoints,0),pairedCost:paired.reduce((n,x)=>n+x.allocatedCost,0),unresolvedReasons:extended.unresolved.reduce((o,x)=>(o[x.reason]=(o[x.reason]||0)+1,o),{}),productionTotalsVerified:false}));
 if(process.argv.includes('--details'))console.log('EXTENDED_ACQUISITION_PRODUCTION_EVIDENCE '+JSON.stringify(extended));
 if(process.argv.includes('--franchise')){
  const franchise=aggregateAcquisitionProduction(extended,p.boundaries);
  const totals=f=>franchise.rows.reduce((n,r)=>n+(r[f]??0),0);
  assert.equal(totals('startsGained'),extended.extendedMatchedStarts);
  assert.equal(totals('startsSurrendered'),extended.extendedMatchedStarts);
  assert.equal(totals('receivedAssets'),assets.length);
  assert.equal(totals('surrenderedAssets'),assets.length);
  assert.equal(totals('allocatedCost'),assets.reduce((n,x)=>n+(x.allocatedCost??0),0));
  assert.equal(totals('pairedCost'),paired.reduce((n,x)=>n+x.allocatedCost,0));
  assert.ok(Math.abs(totals('pairedPoints')-paired.reduce((n,x)=>n+x.observedPoints,0))<0.0001);
  assert.ok(Math.abs(totals('pointsGained')-assets.reduce((n,x)=>n+(x.observedPoints??0),0))<0.0001);
  assert.ok(franchise.rows.every(r=>r.completeNet===null));
  console.log(JSON.stringify({verdict:'ACQUISITION_PRODUCTION_FRANCHISE_CANDIDATE_PASS',franchises:franchise.rows.length,startsGained:totals('startsGained'),startsSurrendered:totals('startsSurrendered'),pointsGained:totals('pointsGained'),pointsSurrendered:totals('pointsSurrendered'),receivedAssets:totals('receivedAssets'),pricedAssets:totals('pricedAssets'),allocatedCost:totals('allocatedCost'),pairedAssets:totals('pairedAssets'),pairedPoints:totals('pairedPoints'),pairedCost:totals('pairedCost'),franchisesWithPairedEfficiency:franchise.rows.filter(r=>r.observedPointsPer1000!==null).length,franchisesWithObservedNet:franchise.rows.filter(r=>r.observedNet!==null).length,productionTotalsVerified:false,franchiseContinuityVerified:false}));
  if(process.argv.includes('--details'))console.log('FRANCHISE_ACQUISITION_PRODUCTION_EVIDENCE '+JSON.stringify(franchise));
 }

}
