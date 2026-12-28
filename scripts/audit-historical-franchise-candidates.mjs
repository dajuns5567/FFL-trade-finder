import {auditedDraftResultsForLeague} from '../netlify/functions/lib/trade-history-draft-lineage.mjs';
import {historicalRosterAssignments} from '../fleeced-historical-roster-assignments-v1.mjs';
// Read-only source audit: candidate continuity evidence, not certified franchise links.
const ids=['1113982138841436160','1180251688940855296','1316867686394769408'];
async function get(path){const r=await fetch('https://api.sleeper.app/v1'+path,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();}
let previous=null,previousFinal=null;
for(const [i,id] of ids.entries()){
 const [league,rosters]=await Promise.all([get('/league/'+id),get('/league/'+id+'/rosters')]);
 if(String(league.league_id)!==id||Number(league.season)!==2024+i||(league.previous_league_id??null)!==(ids[i-1]??null)||rosters.length!==32||new Set(rosters.map(r=>r.roster_id)).size!==32)throw Error('Invalid league/roster evidence');
 const assignments=historicalRosterAssignments(2024+i,rosters);
 const owners=new Map(assignments.map(a=>[a.roster_id,a.user_id]));
 console.log(JSON.stringify({season:2024+i,verifiedSeasonAssignments:assignments.length,auditFallbacks:assignments.filter(a=>a.source==='verified-audit-owner').map(a=>a.roster_id),unresolvedRosters:rosters.filter(r=>!owners.has(String(r.roster_id))).map(r=>r.roster_id)}));
 const first=await get('/league/'+id+'/matchups/1');
 const final=await get('/league/'+id+'/matchups/'+(i===2?15:17));
 const resolved=rosters.map(r=>({...r,owner_id:owners.get(String(r.roster_id))??null}));
 if(previous){
  const byRoster=new Map(previous.map(r=>[r.roster_id,r]));
  const counts={sameRosterAndOwner:0,changedOwner:0,missingOwner:0,ownerMovedRoster:0,missingPriorRoster:0};
  for(const r of resolved){const p=byRoster.get(r.roster_id);if(!p){counts.missingPriorRoster++;continue;}if(!p.owner_id||!r.owner_id)counts.missingOwner++;else if(p.owner_id===r.owner_id)counts.sameRosterAndOwner++;else counts.changedOwner++;if(r.owner_id&&previous.some(x=>x.owner_id===r.owner_id&&x.roster_id!==r.roster_id))counts.ownerMovedRoster++;}
  const evidence=resolved.map(r=>{
   const p=byRoster.get(r.roster_id),before=previousFinal.find(m=>m.roster_id===r.roster_id),after=first.find(m=>m.roster_id===r.roster_id);
   const old=new Set(before?.players??[]),next=new Set(after?.players??[]);
   const overlap=[...old].filter(x=>next.has(x)).length;
   const alternatives=first.filter(m=>m.roster_id!==r.roster_id).map(m=>({rosterId:m.roster_id,overlap:(m.players??[]).filter(x=>old.has(x)).length})).sort((a,b)=>b.overlap-a.overlap);
   return {rosterId:r.roster_id,managerChanged:p?.owner_id!==r.owner_id,priorPlayers:old.size,nextPlayers:next.size,overlap,bestAlternative:alternatives[0],uniqueBest:overlap>0&&overlap>(alternatives[0]?.overlap??0)};
  });
  const ambiguous=evidence.filter(e=>!e.uniqueBest);
  if(ambiguous.length){
   const tx=await get('/league/'+id+'/transactions/1');
   const drafts=await get('/league/'+id+'/drafts');
   const picks=(await Promise.all(drafts.filter(d=>d.status==='complete'&&Number(d.season)===2024+i).map(d=>get('/draft/'+d.draft_id+'/picks')))).flat();
   const audited=[...(auditedDraftResultsForLeague(league)??new Map()).values()];
   if(audited.length!==96)throw Error('Incomplete audited draft evidence');
   console.log(JSON.stringify({season:2024+i,auditedDraftCorrections:audited.filter(p=>picks.some(raw=>String(raw.player_id)===p.player_id&&String(raw.roster_id)!==p.drafted_by_roster_id)).map(p=>({playerId:p.player_id,selectingRoster:p.drafted_by_roster_id}))}));
   const details=ambiguous.map(e=>{
    const r=e.rosterId,old=new Set(previousFinal.find(m=>m.roster_id===r)?.players??[]),next=new Set(first.find(m=>m.roster_id===r)?.players??[]);
    const added=[...next].filter(p=>!old.has(p)),removed=[...old].filter(p=>!next.has(p));
    const completed=tx.filter(t=>t.status==='complete');
    const explainedAdds=added.filter(p=>completed.some(t=>t.adds?.[p]===r)||audited.some(d=>d.player_id===p&&d.drafted_by_roster_id===String(r)));
    const explainedDrops=removed.filter(p=>completed.some(t=>t.drops?.[p]===r));
    return {rosterId:r,added:added.length,removed:removed.length,explainedAdds:explainedAdds.length,explainedDrops:explainedDrops.length,unexplainedAdds:added.filter(p=>!explainedAdds.includes(p)),unexplainedDrops:removed.filter(p=>!explainedDrops.includes(p))};
   });
   const unresolved=new Set(details.flatMap(d=>d.unexplainedAdds));
   if(unresolved.size){
    const priorId=ids[i-1],extra=[];
    for(const [leagueId,weeks] of [[priorId,[17,18]],[id,[2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]]]){
     for(let j=0;j<weeks.length;j+=4){
      const batch=weeks.slice(j,j+4);
      const lists=await Promise.all(batch.map(w=>get('/league/'+leagueId+'/transactions/'+w)));
      for(let k=0;k<batch.length;k++)for(const t of lists[k])if(t.status==='complete'&&[...unresolved].some(p=>Object.hasOwn(t.adds??{},p)||Object.hasOwn(t.drops??{},p)))extra.push({leagueId,week:batch[k],id:t.transaction_id,at:t.status_updated,type:t.type,adds:t.adds,drops:t.drops});
     }
    }
    console.log(JSON.stringify({season:2024+i,unresolvedPlayers:[...unresolved],additionalTransactionEvidence:extra,openingMembership:first.flatMap(m=>(m.players??[]).filter(p=>unresolved.has(p)).map(p=>({playerId:p,rosterId:m.roster_id}))),draftEvidence:picks.filter(p=>unresolved.has(String(p.player_id))),chronologicalReplayVerified:false}));
   }
   console.log(JSON.stringify({season:2024+i,priorFinalSnapshotRows:previousFinal.length,openingSnapshotRows:first.length,offseasonEndpointTransactions:tx.length,draftSelections:picks.length,transitionEvidence:details,chronologicalReplayVerified:false}));
  }
  console.log(JSON.stringify({from:2023+i,to:2024+i,...counts,uniqueBestRosterMatches:evidence.filter(e=>e.uniqueBest).length,changedManagerEvidence:evidence.filter(e=>e.managerChanged),ambiguousEvidence:evidence.filter(e=>!e.uniqueBest),franchiseContinuityVerified:false}));
 }
 previous=resolved;previousFinal=final;
}
console.log('FRANCHISE_CANDIDATE_EVIDENCE_ONLY');
