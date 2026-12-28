import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Explicit public-field projection: never publish raw audit logs or unknown fields.
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));
const prodFields=['games','starts','points','tradeStarts','tradePoints'];
const assetFields=['kind','assetId','transactions','pricedTransactions','unpricedTransactions','allocatedAcquisitionCost','originalMarketValueExchanged','premium','lowestPrice','highestPrice','averagePrice','exactCount','estimatedCount','coverage'];
const rosterFields=['season','rosterId','transactions','pricedTransactions','assetAcquisitions','pricedAssetAcquisitions','allocatedAcquisitionCost','originalReceivedValue','originalSurrenderedValue'];
const primitive=(o)=>{if(Object.values(o).some(v=>v!==null&&!['string','number','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v)))throw Error('Nonprimitive public field');return o;};
const fields=(o,k)=>primitive(pick(o,k));
function projectProduction(p){
 return {...fields(p,['schema','sourceRevision','mode','scope','franchiseContinuityVerified','productionTotalsVerified','ownershipCoverageVerified','transactionWeekMappingVerified']),coverage:p.coverage.map(c=>fields(c,['season','completedThrough','leagueId','games'])),players:p.players.map(r=>({...fields(r,['playerId','starts','points']),contributions:r.contributions.map(c=>fields(c,['season','rosterId','starts','points']))})),franchises:p.franchises.map(r=>({...fields(r,['rosterId',...prodFields]),seasons:Object.fromEntries(Object.entries(r.seasons||{}).filter(([y])=>['2024','2025','2026'].includes(y)).map(([y,v])=>[y,fields(v,prodFields)]))}))};
}
function projectAcquisition(a){
 return {...fields(a,['schema','sourceRevision','franchiseContinuityVerified']),assets:a.assets.map(r=>({...fields(r,assetFields),markers:r.markers.map(m=>fields(m,['transactionId','completedAt','snapshotTime','valuationEra','price','originalValue','method','estimated']))})),franchises:a.franchises.map(r=>({...fields(r,['candidateFranchiseId',...rosterFields.slice(2),'coverage','assetCoverage']),seasonRosters:r.seasonRosters.map(s=>fields(s,rosterFields))}))};
}
export function historicalDeliveryCandidate(productionLog,acquisitionLog){
 const read=(log,prefix)=>{const lines=log.split(/\r?\n/).filter(l=>l.startsWith(prefix));if(lines.length!==1)throw Error('Missing or duplicate '+prefix);return JSON.parse(lines[0].slice(prefix.length));};
 const p=read(productionLog,'HISTORICAL_SNAPSHOT '),a=read(acquisitionLog,'ACQUISITION_PREVIEW_EVIDENCE ');
 const verdict=(log,name)=>log.split(/\r?\n/).some(l=>{try{return JSON.parse(l).verdict===name}catch{return false}});
 if(!verdict(productionLog,'HISTORICAL_SNAPSHOT_CANDIDATE_PASS')||!verdict(acquisitionLog,'FRANCHISE_ACQUISITION_ARCHIVE_CANDIDATE_PASS'))throw Error('Missing successful audit verdict');
 if(p.schema!==1||p.mode!=='expanded-candidate'||p.franchiseContinuityVerified!==false||p.productionTotalsVerified!==false||p.ownershipCoverageVerified!==false||p.transactionWeekMappingVerified!==false||!Array.isArray(p.players)||!Array.isArray(p.franchises)||p.franchises.length!==32||!Array.isArray(p.coverage)||p.coverage.length!==3||typeof p.sourceRevision!=='string')throw Error('Invalid production candidate');
 if(a.schema!==1||a.franchiseContinuityVerified!==false||!Array.isArray(a.assets)||!Array.isArray(a.franchises)||typeof a.sourceRevision!=='string')throw Error('Invalid acquisition candidate');
 const coverage=p.coverage.map(({season,completedThrough,leagueId,games})=>({season,completedThrough,leagueId,games}));
 if(JSON.stringify(coverage.map(x=>[x.season,x.completedThrough]))!==JSON.stringify([[2024,17],[2025,17],[2026,15]]))throw Error('Unexpected fixed coverage');
 const body={schema:1,kind:'ffl-historical-delivery-candidate',production:projectProduction(p),acquisition:projectAcquisition(a)};
 return {...body,digest:createHash('sha256').update(JSON.stringify(body)).digest('hex')};
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
 const [production,acquisition,out]=process.argv.slice(2);
 if(!production||!acquisition||!out||!out.endsWith('.json'))throw Error('Usage: node scripts/build-historical-delivery-candidate.mjs production.log acquisition.log output.json');
 const data=historicalDeliveryCandidate(readFileSync(production,'utf8'),readFileSync(acquisition,'utf8'));
 writeFileSync(out,JSON.stringify(data)+'\n',{flag:'wx'});
 console.log('HISTORICAL_DELIVERY_CANDIDATE_PASS '+data.digest);
}
