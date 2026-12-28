import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
export function historicalDeliveryCandidate(productionLog,acquisitionLog){
 const read=(log,prefix)=>{const lines=log.split(/\r?\n/).filter(l=>l.startsWith(prefix));if(lines.length!==1)throw Error('Missing or duplicate '+prefix);return JSON.parse(lines[0].slice(prefix.length));};
 const p=read(productionLog,'HISTORICAL_SNAPSHOT '),a=read(acquisitionLog,'ACQUISITION_PREVIEW_EVIDENCE ');
 const verdict=(log,name)=>log.split(/\r?\n/).some(l=>{try{return JSON.parse(l).verdict===name}catch{return false}});
 if(!verdict(productionLog,'HISTORICAL_SNAPSHOT_CANDIDATE_PASS')||!verdict(acquisitionLog,'FRANCHISE_ACQUISITION_ARCHIVE_CANDIDATE_PASS'))throw Error('Missing successful audit verdict');
 if(p.schema!==1||p.mode!=='expanded-candidate'||p.franchiseContinuityVerified!==false||p.productionTotalsVerified!==false||p.ownershipCoverageVerified!==false||p.transactionWeekMappingVerified!==false||!Array.isArray(p.players)||!Array.isArray(p.franchises)||p.franchises.length!==32||!Array.isArray(p.coverage)||p.coverage.length!==3||typeof p.sourceRevision!=='string')throw Error('Invalid production candidate');
 if(a.schema!==1||a.franchiseContinuityVerified!==false||!Array.isArray(a.assets)||!Array.isArray(a.franchises)||typeof a.sourceRevision!=='string')throw Error('Invalid acquisition candidate');
 const coverage=p.coverage.map(({season,completedThrough,leagueId,games})=>({season,completedThrough,leagueId,games}));
 if(JSON.stringify(coverage.map(x=>[x.season,x.completedThrough]))!==JSON.stringify([[2024,17],[2025,17],[2026,15]]))throw Error('Unexpected fixed coverage');
 const body={schema:1,kind:'ffl-historical-delivery-candidate',production:p,acquisition:a};
 return {...body,digest:createHash('sha256').update(JSON.stringify(body)).digest('hex')};
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
 const [production,acquisition,out]=process.argv.slice(2);
 if(!production||!acquisition||!out||!out.endsWith('.json'))throw Error('Usage: node scripts/build-historical-delivery-candidate.mjs production.log acquisition.log output.json');
 const data=historicalDeliveryCandidate(readFileSync(production,'utf8'),readFileSync(acquisition,'utf8'));
 writeFileSync(out,JSON.stringify(data)+'\n',{flag:'wx'});
 console.log('HISTORICAL_DELIVERY_CANDIDATE_PASS '+data.digest);
}
