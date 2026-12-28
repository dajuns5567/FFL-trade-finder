import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
