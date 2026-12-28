// Read-only H02a audit against the pinned transaction archive and existing eligible-game selectors.
// No inferred boundary dates or lineup lock timestamps; unmatched evidence remains unresolved.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {reverseOwnershipCandidate,excludeDraftAcquisitionCandidates,draftPickContinuityCandidates} from '../fleeced-butterfly-ownership-reconstruction-v1.mjs';
import {auditedDraftResultsForLeague} from '../netlify/functions/lib/trade-history-draft-lineage.mjs';
import {butterflyGraph} from '../fleeced-butterfly-graph-v1.mjs';
import {butterflyArchive} from '../fleeced-butterfly-archive-v1.mjs';
import {summarizeVerifiedRegularWeek} from '../fleeced-historical-regular-selection-v1.mjs';
import {summarizeVerifiedPlayoffWeek} from '../fleeced-historical-playoff-selection-v1.mjs';
const revision='f209bf08bec85fe9e2c61b090b4248c7673c2e88';
const raw='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/'+revision+'/data/sleeper/league-audit/';
async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(url+' HTTP '+r.status);return r.json();}
const seasons=[],starterObservations=[],counts=[],snapshots=new Map();
for(const season of [2024,2025,2026]){
 const [league,rosters,transactions]=await Promise.all(['league','rosters','transactions'].map(n=>get(raw+season+'/'+n+'.json')));
 snapshots.set(season,rosters);
 const weeks=Object.entries(transactions).map(([week,transactions])=>({week:Number(week),transactions}));
 const completedThrough=season===2026?15:17;
 const prefix='https://api.sleeper.app/v1/league/'+league.league_id;
 const bracket=await get(prefix+'/winners_bracket'),rows={};
 for(let w=1;w<=completedThrough;w+=4)await Promise.all(Array.from({length:Math.min(4,completedThrough-w+1)},(_,i)=>w+i).map(async week=>{rows[week]=await get(prefix+'/matchups/'+week);}));
 const regular=Object.fromEntries(rosters.map(r=>[String(r.roster_id),{record:{wins:0,losses:0,ties:0}}]));
 const conferenceById=Object.fromEntries(rosters.map(r=>{const name=String(league.metadata?.['division_'+r.settings?.division]||'').trim().toUpperCase();return [String(r.roster_id),name.startsWith('AFC')?'AFC':name.startsWith('NFC')?'NFC':''];}));
 let games=0,points=0,starts=0;
 for(let week=1;week<=completedThrough;week++){
  const matchups=rows[week],common={leagueId:league.league_id,season,sourceRevision:revision,week,completedThrough,rosters,matchups};
  const result=week<=13?summarizeVerifiedRegularWeek(common):summarizeVerifiedPlayoffWeek({...common,regular,conferenceById,bracket,wildcardMatchups:rows[14]});
  if(week<=13)for(const m of matchups){const o=matchups.find(x=>x.matchup_id===m.matchup_id&&x.roster_id!==m.roster_id);regular[String(m.roster_id)].record[m.points>o.points?'wins':m.points<o.points?'losses':'ties']++;}
  for(const game of result.games){assert.equal(game.status,'complete');assert.equal(game.missingScores,0);assert.ok(Number.isFinite(game.officialMinusStarter)&&Math.abs(game.officialMinusStarter)<0.0001);games++;points+=game.starterPoints;starts+=game.players.length;starterObservations.push({season,game});}
 }
 const unique=new Map();for(const w of weeks)for(const t of w.transactions)if(t.status==='complete')unique.set(t.transaction_id,t);
 const trades=[...unique.values()].filter(t=>t.type==='trade');
 counts.push({season,transactions:unique.size,trades:trades.length,playerTransfers:trades.reduce((n,t)=>n+Object.keys(t.adds??{}).length,0),pickTransfers:trades.reduce((n,t)=>n+(t.draft_picks??[]).length,0),games,points,starts});
 seasons.push({season,league,weeks,coverage:{firstWeek:1,completedThrough}});
}
// Inventory timing evidence only. Week buckets are not lineup lock timestamps.
for(const s of seasons){
 const events=s.weeks.flatMap(w=>w.transactions.filter(t=>t.status==='complete').map(t=>({week:w.week,at:t.status_updated}))).filter(t=>Number.isSafeInteger(t.at)&&t.at>0);
 const times=events.map(t=>t.at);
 console.log(JSON.stringify({diagnostic:'BUTTERFLY_OWNERSHIP_TIMING_INVENTORY',season:s.season,firstCompletedEvent:times.length?Math.min(...times):null,lastCompletedEvent:times.length?Math.max(...times):null,observedStarterTimes:starterObservations.filter(o=>o.season===s.season).reduce((n,o)=>n+Object.keys(o.observedAtByPlayer??{}).length,0),boundaryTimestampVerified:false,launchAllowed:false}));
}
const digest=createHash('sha256').update(JSON.stringify({seasons,starterObservations})).digest('hex');
const a=butterflyArchive({seasons,sourceRevision:revision+':'+digest,starterObservations});
// Reconstruct candidate starting ownership without asserting snapshot timing or draft completeness.
for(const s of seasons){
 const events=[...a.ownershipEvents.filter(e=>e.season===s.season),...a.trades.filter(t=>t.season===s.season).flatMap(t=>t.moves.filter(m=>!m.asset.startsWith('pick:')).map(m=>({transactionId:t.transactionId,completedAt:t.completedAt,playerId:m.asset,fromRosterId:m.from,toRosterId:m.to})))];
 const excludedDraftPlayers=new Set();
 const result=reverseOwnershipCandidate({rosters:snapshots.get(s.season),events});
 // Independently check the owner at draft completion, not a fabricated selection timestamp.
 const selections=[...(auditedDraftResultsForLeague(s.league)?.values()??[])];
 if(selections.length){
  const ends=new Set(selections.map(d=>d.draft_completed_at));
  assert.equal(ends.size,1);const end=selections[0].draft_completed_at;assert.ok(Number.isSafeInteger(end)&&end>0);
  const post=reverseOwnershipCandidate({rosters:snapshots.get(s.season),events:events.filter(e=>e.completedAt>end)});
  const unresolved=new Set(post.unresolvedPlayers);
  const matched=selections.filter(d=>!unresolved.has(d.player_id)&&post.candidateOwners[d.player_id]===d.drafted_by_roster_id);
  const earlier=new Set(events.filter(e=>e.completedAt<=end).map(e=>e.playerId));
  const draftOnly=matched.filter(d=>!earlier.has(d.player_id));
  // Exclude only rookies whose replay is consistent and has no earlier transaction.
  // Earlier/simultaneous movements remain ambiguous; never invent a selection time.
  for(const p of excludeDraftAcquisitionCandidates({starting:result,postDraft:post,selections,events}).excludedPlayers)excludedDraftPlayers.add(p);
  console.log(JSON.stringify({diagnostic:'BUTTERFLY_DRAFT_ACQUISITION_RECONCILIATION',season:s.season,selections:selections.length,matchedAtDraftCompletion:matched.length,unresolved:selections.length-matched.length,noEarlierTransaction:draftOnly.length,boundaryVerified:false,launchAllowed:false}));
 }
 // Retain candidate suffix evidence independently of unresolved starting ownership.
 const disputedSuffix=result.matchedSuffix.filter(e=>result.unresolvedPlayers.includes(e.playerId));
 assert.ok(result.continuityGaps.every(g=>result.unresolvedPlayers.includes(g.playerId)));
 assert.ok(disputedSuffix.every(e=>result.continuityGaps.some(g=>g.playerId===e.playerId&&g.completedAt<e.completedAt)||result.issues.some(i=>i.playerId===e.playerId&&i.reason==='simultaneous-ownership-events')));
 const suffixTrades=disputedSuffix.filter(e=>a.trades.some(t=>t.season===s.season&&t.transactionId===e.transactionId&&t.moves.some(m=>m.asset===e.playerId)));
 console.log(JSON.stringify({diagnostic:'BUTTERFLY_DISPUTED_SUFFIX_RECONCILIATION',season:s.season,gaps:result.continuityGaps,retainedEvents:disputedSuffix.length,retainedTrades:suffixTrades,certifiedCredits:0,boundaryVerified:false,launchAllowed:false}));
 // Preserve exact contradiction evidence for targeted reconciliation.
 const disputed=new Set(result.unresolvedPlayers);
 const affected=starterObservations.filter(o=>o.season===s.season).flatMap(o=>o.game.players.filter(p=>disputed.has(p.playerId)).map(p=>({playerId:p.playerId,week:o.game.week,rosterId:o.game.rosterId,points:p.points})));
 console.log(JSON.stringify({diagnostic:'BUTTERFLY_REVERSE_OWNERSHIP_CONTRADICTIONS',season:s.season,issues:result.issues,affectedStarterCredits:affected.length,affectedPoints:affected.reduce((n,p)=>n+p.points,0),affected,launchAllowed:false}));
 // Trace each contradiction to its raw completed transaction and snapshot evidence.
 const traces=[...disputed].sort().map(playerId=>{
  const snapshotOwners=snapshots.get(s.season).filter(r=>(r.players??[]).includes(playerId)).map(r=>String(r.roster_id));
  const rawEvents=s.weeks.flatMap(w=>w.transactions.filter(t=>t.status==='complete'&&(Object.hasOwn(t.adds??{},playerId)||Object.hasOwn(t.drops??{},playerId))).map(t=>({week:w.week,id:t.transaction_id,type:t.type,at:t.status_updated,add:t.adds?.[playerId]??null,drop:t.drops?.[playerId]??null})));
  return {playerId,snapshotOwners,rawEvents,normalizedEvents:events.filter(e=>e.playerId===playerId).sort((a,b)=>b.completedAt-a.completedAt)};
 });
 assert.equal(traces.length,disputed.size);
 console.log(JSON.stringify({diagnostic:'BUTTERFLY_CONTRADICTION_SOURCE_TRACE',season:s.season,traces,launchAllowed:false}));
 const prior=snapshots.get(s.season-1),priorOwners=new Map(),duplicates=new Set();
 for(const r of prior??[])for(const p of r.players??[]){if(priorOwners.has(p))duplicates.add(p);else priorOwners.set(p,String(r.roster_id));}
 const candidates=Object.entries(result.candidateOwners);
 const adjusted=candidates.filter(([p])=>!excludedDraftPlayers.has(p));
 const matches=candidates.filter(([p,id])=>!duplicates.has(p)&&priorOwners.get(p)===id).length;
 assert.equal(result.boundaryVerified,false);assert.equal(result.launchAllowed,false);
 console.log(JSON.stringify({diagnostic:'BUTTERFLY_REVERSE_OWNERSHIP_CANDIDATE',season:s.season,events:events.length,candidateOwners:candidates.length,unresolvedPlayers:result.unresolvedPlayers.length,issues:result.issues.reduce((m,e)=>(m[e.reason]=(m[e.reason]??0)+1,m),{}),priorSnapshotMatches:prior?matches:null,draftAcquisitionsExcluded:excludedDraftPlayers.size,adjustedStartingCandidates:adjusted.length,adjustedPriorSnapshotMatches:prior?adjusted.filter(([p,id])=>!duplicates.has(p)&&priorOwners.get(p)===id).length:null,boundaryVerified:false,launchAllowed:false}));
}
// Inventory starter ownership candidates separately from certified attribution.
const starterCandidateCounts={unique:0,ambiguous:0,noMatchingSpell:0};
const starterCandidatePoints={unique:0,ambiguous:0,noMatchingSpell:0};
const playerNodes=new Map();
for(const n of a.graph.nodes){if(!playerNodes.has(n.asset))playerNodes.set(n.asset,[]);playerNodes.get(n.asset).push(n);}
for(const c of a.credits){
 const candidates=(playerNodes.get(c.playerId)??[]).filter(n=>n.candidateContinuity!==true&&n.ownershipSpells?.some(s=>s.season===c.season&&s.rosterId===c.rosterId));
 const category=candidates.length===1?'unique':candidates.length>1?'ambiguous':'noMatchingSpell';
 starterCandidateCounts[category]++;starterCandidatePoints[category]+=c.points;
}
assert.equal(Object.values(starterCandidateCounts).reduce((n,v)=>n+v,0),a.credits.length);
assert.ok(Math.abs(Object.values(starterCandidatePoints).reduce((n,v)=>n+v,0)-a.credits.reduce((n,c)=>n+c.points,0))<0.0001);
console.log(JSON.stringify({diagnostic:'BUTTERFLY_STARTER_OWNERSHIP_CANDIDATE_INVENTORY',counts:starterCandidateCounts,points:starterCandidatePoints,observationTimingVerified:false,productionTotalsVerified:false,launchAllowed:false}));
// Distinguish credits outside recorded trade lineages from continuity gaps.
const unmatchedBreakdown={outsideRecordedLineage:0,otherSeasonOnly:0,otherRosterSameSeason:0};
const unmatchedPoints={outsideRecordedLineage:0,otherSeasonOnly:0,otherRosterSameSeason:0};
for(const c of a.credits){
 const nodes=(playerNodes.get(c.playerId)??[]).filter(n=>n.candidateContinuity!==true);
 if(nodes.some(n=>n.ownershipSpells?.some(s=>s.season===c.season&&s.rosterId===c.rosterId)))continue;
 const category=!nodes.length?'outsideRecordedLineage':nodes.some(n=>n.ownershipSpells?.some(s=>s.season===c.season))?'otherRosterSameSeason':'otherSeasonOnly';
 unmatchedBreakdown[category]++;unmatchedPoints[category]+=c.points;
}
assert.equal(Object.values(unmatchedBreakdown).reduce((n,v)=>n+v,0),starterCandidateCounts.noMatchingSpell);
assert.ok(Math.abs(Object.values(unmatchedPoints).reduce((n,v)=>n+v,0)-starterCandidatePoints.noMatchingSpell)<0.0001);
console.log(JSON.stringify({diagnostic:'BUTTERFLY_UNMATCHED_STARTER_LINEAGE_INVENTORY',counts:unmatchedBreakdown,points:unmatchedPoints,productionTotalsVerified:false,launchAllowed:false}));
const pickChains=draftPickContinuityCandidates({transfers:a.pickTransfers,selections:a.draftOrigins});
const unresolvedKeys=new Set(a.draftReconciliation.filter(d=>!d.graphConverted).map(d=>d.pickKey));
console.log(JSON.stringify({diagnostic:'BUTTERFLY_PICK_CHAIN_RECONCILIATION',candidates:pickChains.length,matched:pickChains.filter(p=>p.chainMatched).length,unresolvedGraphMatched:pickChains.filter(p=>p.chainMatched&&unresolvedKeys.has(p.pickKey)).length,issues:pickChains.filter(p=>!p.chainMatched),boundaryVerified:false,launchAllowed:false}));
// Isolate provisional graph from the strict archive and all production calculations.
const candidateGraph=butterflyGraph({trades:a.trades,ownershipEvents:a.ownershipEvents,draftOrigins:a.draftOrigins,candidatePickChains:pickChains});
const provisional=candidateGraph.edges.filter(e=>e.kind==='candidate-draft');
assert.ok(provisional.every(e=>candidateGraph.nodes.find(n=>n.nodeId===e.from)?.candidateContinuity===true&&candidateGraph.nodes.find(n=>n.nodeId===e.to)?.candidateContinuity===true));
assert.equal(candidateGraph.franchiseContinuityVerified,false);
console.log(JSON.stringify({diagnostic:'BUTTERFLY_PROVISIONAL_DRAFT_GRAPH',candidateConversions:provisional.length,exactConversions:candidateGraph.edges.filter(e=>e.kind==='exact-draft').length,strictConversions:a.draftReconciliation.filter(d=>d.graphConverted).length,graphExceptions:candidateGraph.exceptions.length,boundaryVerified:false,launchAllowed:false}));
assert.equal(a.draftReconciliation.length,a.draftOrigins.length);
assert.equal(a.draftReconciliation.filter(d=>d.graphConverted).length,a.graph.edges.filter(e=>e.kind==='exact-draft').length);
console.log(JSON.stringify({diagnostic:'BUTTERFLY_DRAFT_RECONCILIATION',candidates:a.draftOrigins.length,converted:a.draftReconciliation.filter(d=>d.graphConverted).length,unresolved:a.draftReconciliation.filter(d=>!d.graphConverted).reduce((m,d)=>(m[d.reason]=(m[d.reason]??0)+1,m),{}),launchAllowed:false}));
// Distinguish missing season continuity from other unresolved draft conditions.
const unresolvedDrafts=a.draftReconciliation.filter(d=>!d.graphConverted).map(d=>{
 const transfer=a.pickTransfers.find(p=>p.transactionId===d.transactionId&&p.pickKey===d.pickKey);
 const parent=a.graph.nodes.find(n=>n.asset==='pick:'+d.pickKey&&n.transactionId===d.transactionId&&n.roster===d.rosterId);
 return {pickKey:d.pickKey,transactionId:d.transactionId,acquisitionSeason:transfer?.season??null,draftSeason:Number(d.pickKey.split('|')[0]),lastSpellSeason:parent?.ownershipSpells.at(-1)?.season??null,reason:d.reason};
});
console.log(JSON.stringify({diagnostic:'BUTTERFLY_DRAFT_BOUNDARY_GAPS',crossSeason:unresolvedDrafts.filter(d=>d.lastSpellSeason!==null&&d.lastSpellSeason<d.draftSeason).length,other:unresolvedDrafts.filter(d=>d.lastSpellSeason===null||d.lastSpellSeason>=d.draftSeason).length,details:unresolvedDrafts,launchAllowed:false}));
const sum=k=>counts.reduce((n,c)=>n+c[k],0);
assert.equal(a.trades.length,sum('trades'));assert.equal(a.trades.length,281);
assert.equal(a.trades.flatMap(t=>t.moves).filter(m=>!m.asset.startsWith('pick:')).length,sum('playerTransfers'));assert.equal(sum('playerTransfers'),512);
assert.equal(a.pickTransfers.length,sum('pickTransfers'));assert.equal(a.pickTransfers.length,640);
assert.equal(a.credits.length,sum('starts'));assert.ok(Math.abs(a.credits.reduce((n,c)=>n+c.points,0)-sum('points'))<0.0001);
assert.equal(sum('games'),1320);assert.ok(Math.abs(sum('points')-104440.22)<0.0001);
assert.ok(a.credits.every(c=>c.nodeId===null&&!c.ownershipVerified));
assert.equal(a.archiveCoverageVerified,false);assert.equal(a.productionTotalsVerified,false);assert.equal(a.launchAllowed,false);
// Report exact exception evidence without changing archive classification or certification.
for(const exception of a.exceptions){
 const transfer=a.pickTransfers.find(p=>p.transactionId===exception.transactionId&&p.pickKey===exception.pickKey);
 const transaction=seasons.flatMap(s=>s.weeks.flatMap(w=>w.transactions.map(t=>({season:s.season,week:w.week,t})))).find(x=>x.t.transaction_id===exception.transactionId);
 console.log(JSON.stringify({diagnostic:'BUTTERFLY_ARCHIVE_EXCEPTION',exception,transfer:transfer??null,source:transaction?{season:transaction.season,week:transaction.week,completedAt:transaction.t.status_updated,picks:transaction.t.draft_picks??[]}:null}));
}
console.log(JSON.stringify({verdict:'BUTTERFLY_ARCHIVE_RECONCILIATION_CANDIDATE_PASS',revision,digest,counts,trades:a.trades.length,ownershipEvents:a.ownershipEvents.length,pickTransfers:a.pickTransfers.length,draftOrigins:a.draftOrigins.length,nodes:a.graph.nodes.length,edges:a.graph.edges.length,graphExceptions:a.graph.exceptions.length,archiveExceptions:a.exceptions.length,starterCredits:a.credits.length,unresolvedStarterCredits:a.credits.filter(c=>c.nodeId===null).length,points:sum('points'),datedBoundaries:0,archiveCoverageVerified:false,productionTotalsVerified:false,launchAllowed:false}));
