import {historicalRosterAssignments} from '../fleeced-historical-roster-assignments-v1.mjs';
// Read-only source audit: candidate continuity evidence, not certified franchise links.
const ids=['1113982138841436160','1180251688940855296','1316867686394769408'];
async function get(path){const r=await fetch('https://api.sleeper.app/v1'+path,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();}
let previous=null;
for(const [i,id] of ids.entries()){
 const [league,rosters]=await Promise.all([get('/league/'+id),get('/league/'+id+'/rosters')]);
 if(String(league.league_id)!==id||Number(league.season)!==2024+i||(league.previous_league_id??null)!==(ids[i-1]??null)||rosters.length!==32||new Set(rosters.map(r=>r.roster_id)).size!==32)throw Error('Invalid league/roster evidence');
 const assignments=historicalRosterAssignments(2024+i,rosters);
 const owners=new Map(assignments.map(a=>[a.roster_id,a.user_id]));
 console.log(JSON.stringify({season:2024+i,verifiedSeasonAssignments:assignments.length,auditFallbacks:assignments.filter(a=>a.source==='verified-audit-owner').map(a=>a.roster_id),unresolvedRosters:rosters.filter(r=>!owners.has(String(r.roster_id))).map(r=>r.roster_id)}));
 const resolved=rosters.map(r=>({...r,owner_id:owners.get(String(r.roster_id))??null}));
 if(previous){
  const byRoster=new Map(previous.map(r=>[r.roster_id,r]));
  const counts={sameRosterAndOwner:0,changedOwner:0,missingOwner:0,ownerMovedRoster:0,missingPriorRoster:0};
  for(const r of resolved){const p=byRoster.get(r.roster_id);if(!p){counts.missingPriorRoster++;continue;}if(!p.owner_id||!r.owner_id)counts.missingOwner++;else if(p.owner_id===r.owner_id)counts.sameRosterAndOwner++;else counts.changedOwner++;if(r.owner_id&&previous.some(x=>x.owner_id===r.owner_id&&x.roster_id!==r.roster_id))counts.ownerMovedRoster++;}
  console.log(JSON.stringify({from:2023+i,to:2024+i,...counts,franchiseContinuityVerified:false}));
 }
 previous=resolved;
}
console.log('FRANCHISE_CANDIDATE_EVIDENCE_ONLY');
