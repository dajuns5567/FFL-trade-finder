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
const expectedRoots=Array.from({length:32},(_,i)=>JSON.stringify([2024,String(i+1)])).filter(id=>id!==JSON.stringify([2024,'23'])).sort();
const actualRoots=franchises.rows.map(r=>r.candidateFranchiseId).sort();
const actual={trades:audit.counts.trades,allocated:audit.counts.allocated,verifiedPrices:audit.counts.verifiedPrices,boundaryLinks,observedFranchises:franchises.rows.length,budgetExcluded:budgetExcluded.length};
const expected={trades:281,allocated:6,verifiedPrices:28,boundaryLinks:64,observedFranchises:31,budgetExcluded:12};
if(JSON.stringify(actual)!==JSON.stringify(expected)||JSON.stringify(actualRoots)!==JSON.stringify(expectedRoots))throw Error('Archive expectation mismatch: '+JSON.stringify({actual,expected,missingRoots:expectedRoots.filter(id=>!actualRoots.includes(id)),unexpectedRoots:actualRoots.filter(id=>!expectedRoots.includes(id)),reasons:audit.counts.reasons}));
const sum=(rows,key)=>rows.reduce((n,r)=>n+(r[key]??0),0);
for(const key of ['transactions','pricedTransactions','assetAcquisitions','pricedAssetAcquisitions','allocatedAcquisitionCost','originalReceivedValue','originalSurrenderedValue'])if(sum(totals.seasonRosters,key)!==sum(franchises.rows,key))throw Error('Franchise reconciliation failed: '+key);
console.log(JSON.stringify({verdict:'FRANCHISE_ACQUISITION_ARCHIVE_CANDIDATE_PASS',sourceRevision:franchises.sourceRevision,counts:audit.counts,budgetExcluded:budgetExcluded.length,boundaryLinks,franchises:franchises.rows.length,leagueFranchises:32,noObservedTradeFranchises:['23'],assets:totals.assets.length,allocatedCost:sum(franchises.rows,'allocatedAcquisitionCost'),franchiseContinuityVerified:false}));

if(process.argv.includes('--preview-evidence'))console.log('ACQUISITION_PREVIEW_EVIDENCE '+JSON.stringify({schema:1,sourceRevision:franchises.sourceRevision,franchiseContinuityVerified:false,assets:totals.assets,franchises:franchises.rows}));

if(process.argv.includes('--acquisition-price-evidence'))console.log('ACQUISITION_PRICE_EVIDENCE '+JSON.stringify({sourceRevision:franchises.sourceRevision,audit}));
