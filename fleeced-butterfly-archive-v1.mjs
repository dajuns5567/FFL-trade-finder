// H02a offline archive normalization. No fetching, persistence or certification.
import {historicalPlayerTransfers} from './fleeced-historical-player-transfers-v1.mjs';
import {tradePickKey,auditedDraftResultsForLeague,resolveHistoricalTradePick} from './netlify/functions/lib/trade-history-draft-lineage.mjs';
import {matchStarterOwnershipWindow} from './fleeced-butterfly-production-v1.mjs';
import {butterflyGraph} from './fleeced-butterfly-graph-v1.mjs';
const chain=['1113982138841436160','1180251688940855296','1316867686394769408'];
const time=t=>Number.isSafeInteger(t)&&t>0;
const roster=r=>{if(!/^(?:[1-9]|[12][0-9]|3[012])$/.test(String(r)))throw Error('Invalid roster');return String(r)};
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
export function butterflyArchive({seasons,sourceRevision,seasonBoundaries=[],starterObservations=[]}={}){
 if(typeof sourceRevision!=='string'||!sourceRevision||!Array.isArray(seasons)||!seasons.length||!Array.isArray(seasonBoundaries)||!Array.isArray(starterObservations))throw Error('Invalid archive inputs');
 const ordered=[...seasons].sort((a,b)=>a.season-b.season),seen=new Map(),trades=[],ownershipEvents=[],pickTransfers=[],draftOrigins=[],exceptions=[],coverage=[];
 const maps=new Map();
 for(const [i,s] of ordered.entries()){
  const y=s.season,j=y-2024;
  if(!Number.isInteger(j)||j<0||j>2||s.league?.league_id!==chain[j]||Number(s.league?.season)!==y||(s.league?.previous_league_id??null)!==(chain[j-1]??null)||(i&&y!==ordered[i-1].season+1))throw Error('Invalid league chain');
  const m=auditedDraftResultsForLeague(s.league);if(m)maps.set(y,m);
 }
 for(const s of ordered){
  const {season,weeks}=s;
  const ledger=historicalPlayerTransfers({leagueId:s.league.league_id,season,weeks});
  for(const w of weeks)for(const t of w.transactions){
   if(t?.status!=='complete')continue;
   const id=t.transaction_id,at=t.status_updated;
   if(typeof id!=='string'||!id.trim()||!time(at))throw Error('Invalid completed event');
   const fp=JSON.stringify(canonical([season,t.type,at,t.roster_ids??[],t.adds??{},t.drops??{},t.draft_picks??[],t.waiver_budget??[]]));
   if(seen.has(id)){if(seen.get(id)!==fp)throw Error('Conflicting archive event');continue;}seen.set(id,fp);
   if(t.type!=='trade'){
    for(const playerId of new Set([...Object.keys(t.adds??{}),...Object.keys(t.drops??{})])){
     const from=t.drops?.[playerId],to=t.adds?.[playerId];
     ownershipEvents.push({kind:String(t.type??'unknown'),transactionId:id,season,completedAt:at,playerId,fromRosterId:from==null?null:roster(from),toRosterId:to==null?null:roster(to)});
    }continue;
   }
   const rosterIds=t.roster_ids.map(roster),moves=ledger.transfers.filter(x=>x.transactionId===id).map(x=>({asset:x.playerId,from:x.fromRosterId,to:x.toRosterId}));
   for(const p of t.draft_picks??[]){
    const y=Number(p.season),r=Number(p.round),original=roster(p.roster_id),from=roster(p.previous_owner_id),to=roster(p.owner_id);
    if(!Number.isInteger(y)||y<2024||y>2100||!Number.isInteger(r)||r<1||from===to||!rosterIds.includes(from)||!rosterIds.includes(to))throw Error('Invalid pick transfer');
    const pickKey=tradePickKey(y,r,original),result=maps.has(y)?resolveHistoricalTradePick(t,p,maps.get(y)):null;
    pickTransfers.push({transactionId:id,season,completedAt:at,pickKey,from,to,settlement:result?.settlement_status??null});
    if(result&&time(result.draft_completed_at)&&at>=result.draft_completed_at){exceptions.push({transactionId:id,pickKey,reason:'post-or-simultaneous-draft-pick'});continue;}
    moves.push({asset:'pick:'+pickKey,from,to});
    if(result&&time(result.draft_completed_at)&&result.drafted_by_roster_id===to)draftOrigins.push({transactionId:id,pickKey,rosterId:to,playerId:result.player_id,draftCompletedAt:result.draft_completed_at});
   }
   trades.push({transactionId:id,season,completedAt:at,rosterIds,moves,hasWaiverBudget:!!t.waiver_budget?.length});
  }
  if(s.coverage){const {firstWeek,completedThrough}=s.coverage;if(!Number.isInteger(firstWeek)||!Number.isInteger(completedThrough)||firstWeek<1||completedThrough<firstWeek||completedThrough>17)throw Error('Invalid coverage');coverage.push({season,firstWeek,completedThrough});}
 }
 // Only the latest documented transfer may produce a draft conversion.
 const origins=draftOrigins.filter(d=>{const latest=pickTransfers.filter(p=>p.pickKey===d.pickKey&&p.completedAt<d.draftCompletedAt).sort((a,b)=>b.completedAt-a.completedAt);return latest[0]?.transactionId===d.transactionId&&latest[1]?.completedAt!==latest[0]?.completedAt;});
 for(const b of seasonBoundaries)if(!time(b.completedAt)||!ordered.some(s=>s.season===b.fromSeason)||!ordered.some(s=>s.season===b.toSeason)||!b.priorFinalOwners||!b.nextInitialOwners)throw Error('Invalid dated boundary evidence');
 // Boundary timestamps must separate completed transactions in adjacent league seasons.
 for(const b of seasonBoundaries){
  const before=trades.filter(t=>t.season===b.fromSeason).map(t=>t.completedAt).concat(ownershipEvents.filter(e=>e.season===b.fromSeason).map(e=>e.completedAt));
  const after=trades.filter(t=>t.season===b.toSeason).map(t=>t.completedAt).concat(ownershipEvents.filter(e=>e.season===b.toSeason).map(e=>e.completedAt));
  if(before.some(at=>at>=b.completedAt)||after.some(at=>at<=b.completedAt))throw Error('Boundary contradicts archived ownership chronology');
 }
 const graph=butterflyGraph({trades,ownershipEvents,draftOrigins:origins,seasonBoundaries});
 // A candidate selection is not a completed graph conversion.
 const draftReconciliation=origins.map(d=>{
  const parents=graph.nodes.filter(n=>n.asset==='pick:'+d.pickKey&&n.transactionId===d.transactionId&&n.roster===d.rosterId);
  const edges=graph.edges.filter(e=>e.kind==='exact-draft'&&e.transactionId===d.transactionId&&e.at===d.draftCompletedAt&&parents.some(n=>n.nodeId===e.from&&n.status==='converted'));
  const matches=edges.filter(e=>graph.nodes.some(n=>n.nodeId===e.to&&n.asset===d.playerId&&n.roster===d.rosterId&&n.kind==='draft'));
  return {...d,graphConverted:matches.length===1,reason:matches.length===1?null:parents.some(n=>n.status==='unresolved-draft')?'unresolved-draft': 'missing-or-ambiguous-conversion'};
 });
 const credits=[],seenCredits=new Set();
 for(const o of starterObservations){
  const w=coverage.find(c=>c.season===o.season),g=o.game;
  if(!w||!g||!Number.isInteger(g.week)||g.week<w.firstWeek||g.week>w.completedThrough||!['regular','championship'].includes(g.phase)||!Array.isArray(g.players))throw Error('Invalid starter observation');
  const rosterId=roster(g.rosterId);
  for(const p of g.players){
   const k=JSON.stringify([o.season,g.week,p.playerId]);if(seenCredits.has(k))throw Error('Duplicate starter observation');seenCredits.add(k);
   if(!Number.isFinite(p.points)){exceptions.push({reason:'missing-starter-score',key:k});continue;}
   // An actual lineup alone does not establish its dated ownership spell.
   const at=o.observedAtByPlayer?.[p.playerId],verified=o.ownershipVerifiedByPlayer?.[p.playerId]===true;
   const candidates=graph.nodes.filter(n=>n.asset===p.playerId&&time(at)&&n.ownershipSpells.some(s=>s.season===o.season&&s.rosterId===rosterId&&s.from<at&&(s.to===null||at<s.to)));
   const window=o.observationWindowByPlayer?.[p.playerId];
   const nodeId=window!=null?(verified&&at==null?matchStarterOwnershipWindow({graph,playerId:p.playerId,season:o.season,rosterId,window}):null):verified&&candidates.length===1?candidates[0].nodeId:null;
   credits.push({season:o.season,week:g.week,playerId:p.playerId,rosterId,points:p.points,observedAt:time(at)?at:null,ownershipVerified:nodeId!==null,nodeId,...(window!=null?{observationWindow:window}:{})});
  }
 }
 return {schema:1,sourceRevision,trades,ownershipEvents,pickTransfers,draftOrigins:origins,draftReconciliation,seasonBoundaries,graph,coverage,credits,exceptions,archiveCoverageVerified:false,productionTotalsVerified:false,launchAllowed:false};
}
