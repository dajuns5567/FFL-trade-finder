// Read-only source capability audit; no timing or completeness certification.
const ids=['1113982138841436160','1180251688940855296','1316867686394769408'];
async function get(path){const r=await fetch('https://api.sleeper.app/v1'+path,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();}
const nfl=await get('/state/nfl');
for(const [i,id] of ids.entries()){
 const season=2024+i,prefix='/league/'+id,league=await get(prefix);
 if(String(league.league_id)!==id||Number(league.season)!==season||(league.previous_league_id??null)!==(ids[i-1]??null))throw Error('League identity mismatch');
 const limit=season===Number(nfl.season)?Math.min(18,Number(nfl.week)):18;
 if(!Number.isInteger(limit)||limit<1)throw Error('Invalid week boundary');
 const seen=new Map(),types={},matchupKeys=new Set(),timingKeys=new Set();let conflicts=0,missingId=0,missingTimestamp=0,playerEvents=0;
 for(let w=1;w<=limit;w+=4){
  const batch=await Promise.all(Array.from({length:Math.min(4,limit-w+1)},async(_,j)=>({tx:await get(prefix+'/transactions/'+(w+j)),matchups:await get(prefix+'/matchups/'+(w+j))})));
  for(const {tx,matchups} of batch){
   if(!Array.isArray(tx)||!Array.isArray(matchups))throw Error('Invalid source response');
   for(const m of matchups)for(const k of Object.keys(m)){matchupKeys.add(k);if(/lock|kickoff|timestamp|start_time/i.test(k))timingKeys.add(k);}
   for(const t of tx){
    if(t.status!=='complete')continue;
    if(typeof t.transaction_id!=='string'||!t.transaction_id){missingId++;continue;}
    const fp=JSON.stringify([t.type,t.status_updated,t.adds,t.drops,t.draft_picks]);
    if(seen.has(t.transaction_id)){if(seen.get(t.transaction_id)!==fp)conflicts++;continue;}
    seen.set(t.transaction_id,fp);
    const type=String(t.type??'unknown');types[type]=(types[type]??0)+1;
    if(!Number.isSafeInteger(t.status_updated)||t.status_updated<=0)missingTimestamp++;
    playerEvents+=new Set([...Object.keys(t.adds??{}),...Object.keys(t.drops??{})]).size;
   }
  }
 }
 console.log(JSON.stringify({season,weeksFetched:limit,completedTransactions:seen.size,types,playerEvents,missingId,missingTimestamp,conflicts,matchupKeys:[...matchupKeys].sort(),timingKeys:[...timingKeys].sort(),ownershipCoverageVerified:false,lineupLockVerified:false}));
}
console.log('OWNERSHIP_AND_TIMING_SOURCE_CAPABILITY_ONLY');
