import {auditHistoricalTradePrices} from './fleeced-historical-trade-price-audit-v1.mjs';
import {historicalAcquisitionTotals} from './fleeced-historical-acquisition-totals-v1.mjs';
import {candidateFranchiseAcquisitionTotals} from './fleeced-franchise-acquisition-candidate-v1.mjs';
import {historicalRosterAssignments} from './fleeced-historical-roster-assignments-v1.mjs';
// Same explicit corroborated exceptions as existing production audit. Candidate only.
const changed={2025:['15','18','20'],2026:['8','14','18','26']};
export function acquisitionCandidateFromArchive({seasons,snapshots,sourceRevision}){
 if(!Array.isArray(seasons)||seasons.length!==3||!Array.isArray(snapshots)||typeof sourceRevision!=='string'||!sourceRevision)throw Error('Invalid archive inputs');
 const ordered=seasons.slice().sort((a,b)=>a.season-b.season);
 const chain=['1113982138841436160','1180251688940855296','1316867686394769408'];
 const assignments=ordered.map((s,i)=>{
  if(s.season!==2024+i||String(s.league?.league_id)!==chain[i]||Number(s.league?.season)!==s.season||(s.league?.previous_league_id??null)!==(chain[i-1]??null))throw Error('Invalid league chain');
  const a=historicalRosterAssignments(s.season,s.rosters);if(a.length!==32||new Set(a.map(r=>r.user_id)).size!==32)throw Error('Incomplete manager assignments');return a;
 });
 const boundaries=[1,2].map(i=>{
  const s=2024+i,links=[];
  for(const a of assignments[i-1]){
   const b=assignments[i].find(x=>x.roster_id===a.roster_id);
   if(!b)throw Error('Missing roster assignment');
   const moved=assignments[i].some(x=>x.user_id===a.user_id&&x.roster_id!==a.roster_id);
   if(moved||((a.user_id!==b.user_id)!==changed[s].includes(a.roster_id)))throw Error('Unexpected franchise boundary evidence');
   links.push({fromRosterId:a.roster_id,toRosterId:b.roster_id});
  }
  return {fromSeason:s-1,toSeason:s,links};
 });
 const snaps=snapshots.slice().sort((a,b)=>Date.parse(a.t)-Date.parse(b.t));
 if(snaps.some((s,i)=>!Number.isFinite(Date.parse(s.t))||(i&&Date.parse(s.t)===Date.parse(snaps[i-1].t))))throw Error('Invalid snapshot chronology');
 const entries=[],budgetExcluded=[];
 for(const s of ordered){
  if(!s.transactions||typeof s.transactions!=='object'||Object.values(s.transactions).some(x=>!Array.isArray(x)))throw Error('Invalid transaction archive');
  for(const t of Object.values(s.transactions).flat()){
   if(t.type!=='trade'||t.status!=='complete')continue;
   const at=Number(t.status_updated||t.created);
   if(!Number.isSafeInteger(at)||at<=0||typeof t.transaction_id!=='string'||!t.transaction_id||!Array.isArray(t.roster_ids)||new Set(t.roster_ids).size!==t.roster_ids.length)throw Error('Invalid completed trade');
   const ids=t.roster_ids.map(String),picks=t.draft_picks||[],adds=Object.entries(t.adds||{});
   if(adds.some(([,r])=>!ids.includes(String(r)))||picks.some(p=>!ids.includes(String(p.owner_id))))throw Error('Unmapped trade asset');
   const trade={id:t.transaction_id,season:s.season,created:new Date(at).toISOString(),sides:ids.map(r=>({roster_id:r,player_ids:adds.filter(([,v])=>String(v)===r).map(([id])=>id),picks:picks.filter(p=>String(p.owner_id)===r).map(p=>({season:p.season,round:p.round,original_roster_id:p.roster_id}))}))};
   // Preserve coverage, but do not price cash/FAAB packages with an asset-only allocator.
   const budget=Array.isArray(t.waiver_budget)&&t.waiver_budget.length>0;
   if(budget){budgetExcluded.push(trade.id);trade.hasWaiverBudget=true;}
   const reference=at>=Date.parse('2026-09-16T04:57:00Z')&&at<Date.parse('2026-09-19T19:38:00Z');
   const snapshot=budget?null:reference?snaps.find(x=>x.t.slice(0,16)==='2026-09-19T22:01')||null:snaps.filter(x=>Date.parse(x.t)<=at).at(-1)||null;
   entries.push({trade,snapshot,reference:reference?'requested-2026-09-19-1801-et':null});
  }
 }
 const audit=auditHistoricalTradePrices(entries),totals=historicalAcquisitionTotals(audit),franchises=candidateFranchiseAcquisitionTotals(totals,{boundaries,sourceRevision});
 return {audit,totals,franchises,budgetExcluded:budgetExcluded.sort(),boundaryLinks:boundaries.reduce((n,b)=>n+b.links.length,0)};
}
