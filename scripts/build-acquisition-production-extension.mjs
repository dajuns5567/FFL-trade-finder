import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const pick=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o[k]]));
const fields=['candidateFranchiseId','transactions','receivedAssets','surrenderedAssets','observedReceivedAssets','observedSurrenderedAssets','pricedAssets','pairedAssets','startsGained','startsSurrendered','pointsGained','pointsSurrendered','observedNet','completeNet','allocatedCost','pairedPoints','pairedCost','observedPointsPer1000'];
const total=(rs,k)=>rs.reduce((n,r)=>n+(r[k]??0),0);
const near=(a,b)=>Math.abs(a-b)<0.0001;
function read(log,marker,verdict){
 const lines=log.split(/\r?\n/),found=lines.filter(l=>l.startsWith(marker+' '));
 if(found.length!==1||!lines.some(l=>{try{return JSON.parse(l).verdict===verdict}catch{return false}}))throw Error('Missing verified evidence '+marker);
 return JSON.parse(found[0].slice(marker.length+1));
}
export function buildAcquisitionProductionExtension(log,base){
 const extended=read(log,'EXTENDED_ACQUISITION_PRODUCTION_EVIDENCE','ACQUISITION_PRODUCTION_EXTENDED_CANDIDATE_PASS');
 const franchise=read(log,'FRANCHISE_ACQUISITION_PRODUCTION_EVIDENCE','ACQUISITION_PRODUCTION_FRANCHISE_CANDIDATE_PASS');
 if(base?.digest!=='1cf712014780b69b7c908cbea4d020c48487dd50fb7def822414aacd7829a5a3')throw Error('Wrong base package');
 if(extended.productionTotalsVerified!==false||franchise.productionTotalsVerified!==false||franchise.franchiseContinuityVerified!==false||extended.extendedMatchedStarts!==2930||extended.extendedUnmatchedStarts!==230||franchise.rows.length!==31)throw Error('Wrong candidate evidence');
 const coverage=extended.coverage.map(c=>pick(c,['season','completedThrough']));
 if(JSON.stringify(coverage)!==JSON.stringify([{season:2024,completedThrough:17},{season:2025,completedThrough:17},{season:2026,completedThrough:15}]))throw Error('Wrong coverage');
 const franchises=franchise.rows.map(r=>{
  const matches=base.acquisition.franchises.filter(x=>x.candidateFranchiseId===r.candidateFranchiseId);
  if(matches.length!==1)throw Error('Unmatched franchise');
  const current=matches[0].seasonRosters.filter(x=>x.season===2026);
  return {...pick(r,fields),currentRosterId:current.length===1?current[0].rosterId:null};
 });
 const assets=extended.rows.flatMap(r=>r.assets.map(a=>({transactionId:r.transactionId,season:r.season,...pick(a,['kind','assetId','playerId','fromRosterId','toRosterId','observedStarts','observedPoints','allocatedCost','estimated','observedPointsPer1000']),creditSeasons:a.creditSeasons.map(c=>({...pick(c,['season','category','starts','points']),weeks:[...c.weeks]}))})));
 if(assets.length!==1060||total(assets,'observedStarts')!==2930||!near(total(assets,'observedPoints'),34431.48)||total(assets,'allocatedCost')!==56356||total(franchises,'startsGained')!==2930||total(franchises,'startsSurrendered')!==2930||!near(total(franchises,'pointsGained'),34431.48)||!near(total(franchises,'pointsSurrendered'),34431.48)||total(franchises,'pairedCost')!==33693||!near(total(franchises,'pairedPoints'),105)||franchises.some(r=>r.completeNet!==null))throw Error('Extension reconciliation failed');
 const body={schema:1,kind:'ffl-acquisition-production-extension',baseDigest:base.digest,productionTotalsVerified:false,franchiseContinuityVerified:false,coverage,matchedStarts:2930,unresolvedStarts:230,franchises,assets};
 return {...body,digest:createHash('sha256').update(JSON.stringify(body)).digest('hex')};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [log,base,out]=process.argv.slice(2);if(!log||!base||!out)throw Error('Expected audit log, pinned base package and new output path');
 const raw=readFileSync(base,'utf8');
 const {verifyHistoricalDeliveryPackage}=await import('./verify-historical-delivery-candidate.mjs');verifyHistoricalDeliveryPackage(raw);
 const data=buildAcquisitionProductionExtension(readFileSync(log,'utf8'),JSON.parse(raw));
 writeFileSync(out,JSON.stringify(data)+'\n',{flag:'wx'});
 console.log(JSON.stringify({verdict:'ACQUISITION_PRODUCTION_EXTENSION_BUILD_PASS',digest:data.digest,assets:data.assets.length,franchises:data.franchises.length,matchedStarts:data.matchedStarts,unresolvedStarts:data.unresolvedStarts}));
}
