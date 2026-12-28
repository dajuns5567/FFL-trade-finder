import {acquisitionCandidateFromArchive} from '../fleeced-franchise-acquisition-archive-v1.mjs';
const sleeper='f209bf08bec85fe9e2c61b090b4248c7673c2e88',values='d4d1f95dfaaed20777bc9af46cc694311fb65a14';
const base='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/';
async function get(ref,path){const r=await fetch(base+ref+'/'+path,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();}
const seasons=await Promise.all([2024,2025,2026].map(async season=>{const [league,rosters,transactions]=await Promise.all(['league','rosters','transactions'].map(n=>get(sleeper,'data/sleeper/league-audit/'+season+'/'+n+'.json')));return {season,league,rosters,transactions};}));
const index=await get(values,'value-history/index.json');
const items=index.items.slice().sort((a,b)=>Date.parse(a.t)-Date.parse(b.t));
const selected=new Map();
for(const s of seasons)for(const t of Object.values(s.transactions).flat())if(t.type==='trade'&&t.status==='complete'){
 const at=Number(t.status_updated||t.created);
 const item=at>=Date.parse('2026-09-16T04:57:00Z')&&at<Date.parse('2026-09-19T19:38:00Z')?items.find(x=>x.t.slice(0,16)==='2026-09-19T22:01'):items.filter(x=>Date.parse(x.t)<=at).at(-1);
 if(item)selected.set(item.t,item);
}
const snapshots=[];
for(const item of selected.values()){const s=await get(values,item.path);if(s.t!==item.t||!Array.isArray(s.rows))throw Error('Snapshot mismatch');snapshots.push(s);}
const result=acquisitionCandidateFromArchive({seasons,snapshots,sourceRevision:sleeper+':'+values});
const {audit,totals,franchises,budgetExcluded,boundaryLinks}=result;
if(audit.counts.trades!==281||audit.counts.allocated!==6||audit.counts.verifiedPrices!==28||boundaryLinks!==64||franchises.rows.length!==32)throw Error('Archive expectation mismatch');
const sum=(rows,key)=>rows.reduce((n,r)=>n+(r[key]??0),0);
for(const key of ['transactions','pricedTransactions','assetAcquisitions','pricedAssetAcquisitions','allocatedAcquisitionCost','originalReceivedValue','originalSurrenderedValue'])if(sum(totals.seasonRosters,key)!==sum(franchises.rows,key))throw Error('Franchise reconciliation failed: '+key);
console.log(JSON.stringify({verdict:'FRANCHISE_ACQUISITION_ARCHIVE_CANDIDATE_PASS',sourceRevision:franchises.sourceRevision,counts:audit.counts,budgetExcluded:budgetExcluded.length,boundaryLinks,franchises:franchises.rows.length,assets:totals.assets.length,allocatedCost:sum(franchises.rows,'allocatedAcquisitionCost'),franchiseContinuityVerified:false}));
