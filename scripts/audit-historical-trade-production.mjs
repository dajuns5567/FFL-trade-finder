import {reconcileCrossSeasonAnchors} from '../fleeced-ownership-cross-season-v1.mjs';
import {reconcileOwnershipObservations} from '../fleeced-ownership-observations-v1.mjs';
import {integrateDraftTimeline} from '../fleeced-draft-timeline-v1.mjs';
import {historicalTimeline} from '../fleeced-historical-timeline-v1.mjs';
import {historicalSnapshot} from '../fleeced-historical-snapshot-v1.mjs';
import {franchiseProduction} from '../fleeced-franchise-production-v1.mjs';
import {packageReturns} from '../fleeced-package-return-v1.mjs';
import {traceTradeReturns} from '../fleeced-trade-return-lineage-v1.mjs';
import {summarizeTradeProduction} from '../fleeced-individual-trade-production-v1.mjs';
import {draftTradeOrigins} from '../fleeced-draft-trade-production-v1.mjs';
import {auditedDraftResultsForLeague,tradePickKey} from '../netlify/functions/lib/trade-history-draft-lineage.mjs';
import {carryTradeOrigins,carriedStarterCredits} from '../fleeced-cross-season-trade-production-v1.mjs';
import {historicalRosterAssignments} from '../fleeced-historical-roster-assignments-v1.mjs';
import {attributeRecordedTradeStarts} from '../fleeced-historical-trade-production-v1.mjs';
// Explicit read-only Sleeper audit. No storage, deployment or production function calls.
import {summarizeVerifiedRegularWeek} from '../fleeced-historical-regular-selection-v1.mjs';
import {summarizeVerifiedPlayoffWeek} from '../fleeced-historical-playoff-selection-v1.mjs';
const chain=[[2026,'1316867686394769408','1180251688940855296'],[2025,'1180251688940855296','1113982138841436160'],[2024,'1113982138841436160',null]];
async function get(path){const r=await fetch('https://api.sleeper.app/v1'+path,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();}
const nfl=await get('/state/nfl');
if(Number(nfl.season)!==2026||!Number.isInteger(Number(nfl.week)))throw Error('Unexpected NFL season/week');
let total=0,blocked=0,missing=0,differences=0;
const observedDrafts=[];
const seasons=[],pickTransfers=[],draftSelections=new Map(),tradeRecords=[],allCredits=[];
for(const [season,leagueId,previous] of chain){
 const prefix='/league/'+leagueId;
 const league=await get(prefix);
 if(String(league.league_id)!==leagueId||Number(league.season)!==season||(league.previous_league_id??null)!==previous)throw Error('League chain mismatch');
 const draftMap=auditedDraftResultsForLeague(league);if(draftMap)for(const [key,value] of draftMap)draftSelections.set(key,value);
 const scored=Number(league.settings?.last_scored_leg);
 if(!Number.isInteger(scored)||scored<13||scored>17)throw Error('Invalid completion boundary');
 const completedThrough=season===2026?Math.min(scored,Number(nfl.week)-1,15):Math.min(scored,17);
 const [rosters,bracket]=await Promise.all([get(prefix+'/rosters'),get(prefix+'/winners_bracket')]);
 const rows={};
 for(let w=1;w<=completedThrough;w+=4)await Promise.all(Array.from({length:Math.min(4,completedThrough-w+1)},(_,i)=>w+i).map(async week=>{rows[week]=await get(prefix+'/matchups/'+week)}));
 const regular=Object.fromEntries(rosters.map(r=>[String(r.roster_id),{record:{wins:0,losses:0,ties:0}}]));
 const conferenceById=Object.fromEntries(rosters.map(r=>{const name=String(league.metadata?.['division_'+r.settings?.division]||'').trim().toUpperCase();return [String(r.roster_id),name.startsWith('AFC')?'AFC':name.startsWith('NFC')?'NFC':''];}));
 const games=[];
 let regularValid=true;
 const summary={season,completedThrough,weeksPassed:0,games:0,missingScores:0,incompleteGames:0,officialDifferences:0,recordedStarterPoints:0,blockedWeeks:[]};
 for(let week=1;week<=completedThrough;week++){
  try{
   const matchups=rows[week],common={leagueId,season,sourceRevision:'sleeper-readonly-audit',week,completedThrough,rosters,matchups};
   if(week>13&&!regularValid)throw Error('Regular season evidence incomplete');
   const result=week<=13?summarizeVerifiedRegularWeek(common):summarizeVerifiedPlayoffWeek({...common,regular,conferenceById,bracket,wildcardMatchups:rows[14]});
   if(week<=13)for(const m of matchups){const o=matchups.find(x=>x.matchup_id===m.matchup_id&&x.roster_id!==m.roster_id);regular[String(m.roster_id)].record[m.points>o.points?'wins':m.points<o.points?'losses':'ties']++;}
   games.push(...result.games);
   summary.weeksPassed++;summary.games+=result.games.length;
   for(const g of result.games){summary.missingScores+=g.missingScores??0;if(g.status!=='complete')summary.incompleteGames++;if(g.officialMinusStarter!==null&&Math.abs(g.officialMinusStarter)>0.0001)summary.officialDifferences++;if(g.starterPoints!==null)summary.recordedStarterPoints+=g.starterPoints;}
  }catch(e){if(week<=13)regularValid=false;summary.blockedWeeks.push({week,reason:String(e.message).slice(0,300)});}
 }
 const events=[],seen=new Map(),initialOwners=Object.create(null),invalidPlayers=new Set();
 const limit=season===2026?Math.min(18,Number(nfl.week)):18;
 for(let w=1;w<=limit;w+=4){
  const batches=await Promise.all(Array.from({length:Math.min(4,limit-w+1)},async(_,j)=>({week:w+j,tx:await get(prefix+'/transactions/'+(w+j))})));
  for(const {week,tx} of batches)for(const t of tx){
   if(t.status!=='complete')continue;
   const norm=o=>Object.entries(o??{}).sort(([a],[b])=>a.localeCompare(b));
   const fp=JSON.stringify([week,t.type,t.status_updated,norm(t.adds),norm(t.drops),t.draft_picks??[]]);
   if(seen.has(t.transaction_id)){if(seen.get(t.transaction_id)!==fp)throw Error('Conflicting transaction week or contents');continue;}
   seen.set(t.transaction_id,fp);
   if(!t.transaction_id||!Number.isSafeInteger(t.status_updated)||t.status_updated<=0)throw Error('Invalid transaction identity');
   if(t.type==='trade')tradeRecords.push({transactionId:t.transaction_id,season,rosterIds:t.roster_ids.map(String),completedAt:t.status_updated,hasPicks:!!t.draft_picks?.length,moves:Object.keys(t.adds??{}).filter(p=>t.drops?.[p]!=null).map(p=>({asset:p,from:String(t.drops[p]),to:String(t.adds[p])}))});
   if(t.type==='trade')for(const p of t.draft_picks??[]){
    const pickKey=tradePickKey(p.season,p.round,p.roster_id);
    if(!pickKey||!p.previous_owner_id||!p.owner_id)throw Error('Invalid pick ownership evidence');
    pickTransfers.push({pickKey,transactionId:t.transaction_id,season,completedAt:t.status_updated,fromRosterId:String(p.previous_owner_id),toRosterId:String(p.owner_id)});
   }
   for(const playerId of new Set([...Object.keys(t.adds??{}),...Object.keys(t.drops??{})])){
    const from=t.drops?.[playerId],to=t.adds?.[playerId];
    if(!['trade','waiver','free_agent','commissioner','draft'].includes(t.type)||[from,to].some(v=>v!=null&&(!Number.isInteger(v)||v<1||v>32))||from===to||t.type==='trade'&&(from==null||to==null)){invalidPlayers.add(playerId);continue;}
    events.push({leagueId,season,eventId:t.transaction_id,playerId,completedAt:t.status_updated,week,kind:t.type,fromRosterId:from==null?null:String(from),toRosterId:to==null?null:String(to)});
   }
  }
 }
 // Candidate scoring-week mapping: offseason events precede all scoring weeks.
 // The 2026 exchange is pinned to the observed transaction identity and both roster transitions.
 const rawEvents=events.map(e=>({...e}));
 const timingCorrections=[];
 const exchange=events.filter(e=>e.eventId==='1418517961118867456');
 const owns=(week,p,r)=>rows[week]?.filter(m=>m.players?.includes(p)).length===1&&rows[week].some(m=>String(m.roster_id)===r&&m.players?.includes(p));
 const exchangeVerified=season===2026&&exchange.length===2&&exchange.every(e=>e.kind==='trade'&&e.week===6&&e.completedAt===1793306038773&&owns(7,e.playerId,e.fromRosterId)&&(owns(8,e.playerId,e.toRosterId)||events.some(n=>n.playerId===e.playerId&&n.completedAt>e.completedAt&&n.week===8&&n.fromRosterId===e.toRosterId)))&&exchange.some(e=>e.playerId==='13277'&&e.fromRosterId==='7'&&e.toRosterId==='31')&&exchange.some(e=>e.playerId==='8122'&&e.fromRosterId==='31'&&e.toRosterId==='7');
 for(const e of events){
  const old=e.week;
  if(season===2024&&e.week===1&&e.completedAt<Date.parse('2024-09-05T00:00:00Z'))e.week=0;
  if(exchangeVerified&&e.eventId==='1418517961118867456')e.week=8;
  if(old!==e.week)timingCorrections.push({eventId:e.eventId,playerId:e.playerId,fromWeek:old,toWeek:e.week});
 }
 console.log(JSON.stringify({season,timingCorrectionCount:timingCorrections.length,exchangeVerified,transactionWeekMappingVerified:false}));
 events.sort((a,b)=>a.completedAt-b.completedAt);
 // Candidate initial ownership inferred from first observed event, not certified.
 for(const e of events)if(!Object.hasOwn(initialOwners,e.playerId))initialOwners[e.playerId]=e.fromRosterId;
 for(const p of invalidPlayers)delete initialOwners[p];
 if(summary.blockedWeeks.length||summary.incompleteGames||summary.officialDifferences)throw Error('Incomplete scoring evidence');
 // Explicit exploratory assumptions only: endpoint week equals scoring week,
 // first event origin is initial owner, observed events cover ownership changes.
 let effectiveEvents=events,effectiveOwners=initialOwners;
 let result=attributeRecordedTradeStarts({leagueId,season,games,ownershipEvents:events,initialOwners,coverageVerified:true});
 // Reconcile exception players against actual draft selections and weekly roster snapshots.
 const drafts=await get(prefix+'/drafts');
 if(!Array.isArray(drafts))throw Error('Invalid draft list');
 const inauguralCandidates=[],draftResets=[];
 const exceptionIds=new Set(result.exceptions.map(e=>e.playerId)),draftEvidence=[];
 for(const d of drafts){
  if(d.status!=='complete'||Number(d.season)!==season)continue;
  const picks=await get('/draft/'+d.draft_id+'/picks');
  if(!Array.isArray(picks))throw Error('Invalid draft selections');
  observedDrafts.push({season,leagueId,draft:d,picks,audited:draftMap});
  if(season===2024&&d.draft_id==='1118967740322250752'){
   const at=d.last_picked;
   console.log(JSON.stringify({season,inauguralDraft:{draftId:d.draft_id,startTime:d.start_time,lastPicked:at,status:d.status,picks:picks.length}}));
   if(Number.isSafeInteger(at)&&at>0&&Number.isSafeInteger(d.start_time)&&d.start_time>0&&at>=d.start_time){
    for(const p of picks){
     const playerId=String(p.player_id),owner=String(p.roster_id),list=events.filter(e=>e.playerId===playerId),pre=list.filter(e=>e.completedAt<d.start_time),during=list.filter(e=>e.completedAt>=d.start_time&&e.completedAt<=at);
     const weekOne=rows[1].filter(m=>Array.isArray(m.players)&&m.players.includes(playerId));
     if(!exceptionIds.has(playerId)||!pre.length||during.length||pre.some(e=>e.kind!=='commissioner')||weekOne.length!==1||String(weekOne[0].roster_id)!==owner||picks.filter(x=>String(x.player_id)===playerId).length!==1||!/^(?:[1-9]|[12][0-9]|3[012])$/.test(owner))continue;
     inauguralCandidates.push({playerId,owner,removedEvents:pre.map(e=>e.eventId),draftCompletedAt:at});
    }
   }
  }
  if(season>2024&&Number.isSafeInteger(d.start_time)&&Number.isSafeInteger(d.last_picked)&&d.last_picked>=d.start_time){
   for(const p of picks){
    const playerId=String(p.player_id),owner=String(p.roster_id),list=events.filter(e=>e.playerId===playerId);
    const before=list.filter(e=>e.completedAt<d.start_time),after=list.filter(e=>e.completedAt>d.last_picked);
    if(!exceptionIds.has(playerId)||!before.length||list.length!==before.length+after.length||before.some(e=>e.kind==='trade')||before.at(-1).toRosterId!==null||after.length&&after[0].fromRosterId!==owner||picks.filter(x=>String(x.player_id)===playerId).length!==1||!rows[1].some(m=>String(m.roster_id)===owner&&m.players?.includes(playerId)))continue;
    draftResets.push({playerId,owner,removedEvents:before.map(e=>e.eventId)});
   }
  }
  draftEvidence.push(...picks.filter(p=>exceptionIds.has(String(p.player_id))).map(p=>({playerId:String(p.player_id),rosterId:p.roster_id,pickNo:p.pick_no,draftId:d.draft_id})));
 }
 const exceptionEvidence=[...exceptionIds].sort().map(playerId=>({
  playerId,draftSelections:draftEvidence.filter(p=>p.playerId===playerId),
  events:events.filter(e=>e.playerId===playerId).map(({eventId,week,completedAt,kind,fromRosterId,toRosterId})=>({eventId,week,completedAt,kind,fromRosterId,toRosterId})),
  weeklyRosterEvidence:Object.entries(rows).map(([week,ms])=>({week:Number(week),rosters:ms.filter(m=>Array.isArray(m.players)&&m.players.includes(playerId)).map(m=>m.roster_id),starters:ms.filter(m=>Array.isArray(m.starters)&&m.starters.includes(playerId)).map(m=>m.roster_id)})),
  exceptions:result.exceptions.filter(e=>e.playerId===playerId)
 }));
 // Print compact diagnostics; optional full evidence for targeted reconciliation.
 console.log(JSON.stringify({season,exceptionPlayers:exceptionIds.size,exceptionPlayersWithDraftEvidence:new Set(draftEvidence.map(p=>p.playerId)).size,exceptionReasons:Object.fromEntries([...new Set(result.exceptions.map(e=>e.reason))].map(reason=>[reason,result.exceptions.filter(e=>e.reason===reason).length])),exceptionEvidence:process.argv.includes('--details')?exceptionEvidence:exceptionEvidence.map(e=>({playerId:e.playerId,draftSelections:e.draftSelections,firstEvent:e.events[0],exceptionWeeks:e.exceptions.map(x=>x.week),firstRosterSnapshot:e.weeklyRosterEvidence[0]}))}));
 if(inauguralCandidates.length||draftResets.length){
  const corrections=[...inauguralCandidates,...draftResets];
  const removed=new Set(corrections.flatMap(c=>c.removedEvents.map(id=>id+'|'+c.playerId)));
  const revisedOwners=Object.assign(Object.create(null),initialOwners);
  for(const c of corrections)revisedOwners[c.playerId]=c.owner;
  const revised=attributeRecordedTradeStarts({leagueId,season,games,ownershipEvents:events.filter(e=>!removed.has(e.eventId+'|'+e.playerId)),initialOwners:revisedOwners,coverageVerified:true});
  const creditKey=c=>JSON.stringify(c);
  const revisedKeys=new Set(revised.credits.map(creditKey));
  const lostCredits=result.credits.filter(c=>!revisedKeys.has(creditKey(c)));
  console.log(JSON.stringify({season,inauguralCandidates,draftResets,baselineExceptions:result.exceptions.length,revisedExceptions:revised.exceptions.length,baselinePoints:result.recordedPoints,revisedPoints:revised.recordedPoints,lostCredits:lostCredits.length,adopted:lostCredits.length===0&&revised.exceptions.length<result.exceptions.length}));
  if(lostCredits.length||revised.exceptions.length>=result.exceptions.length)throw Error('Inaugural correction regression');
  effectiveEvents=events.filter(e=>!removed.has(e.eventId+'|'+e.playerId));effectiveOwners=revisedOwners;
  result=revised;
 }
 // Emit only remaining exception timelines, including exact timestamps and roster snapshots.
 const remainingIds=new Set(result.exceptions.map(e=>e.playerId));
 console.log(JSON.stringify({season,remainingOwnershipEvidence:exceptionEvidence.filter(e=>remainingIds.has(e.playerId)).map(e=>({...e,exceptions:result.exceptions.filter(x=>x.playerId===e.playerId)}))}));
 seasons.push({season,leagueId,assignments:historicalRosterAssignments(season,rosters),games,rawEvents,events:effectiveEvents,initialOwners:effectiveOwners,rows,result});
 const tradeIds=new Set(result.credits.map(c=>c.transactionId));
 console.log(JSON.stringify({...summary,candidateTradeStarts:result.credits.length,candidateTradePoints:result.recordedPoints,tradesWithStarterCredit:tradeIds.size,ownershipExceptions:result.exceptions.length,exceptionSamples:result.exceptions.slice(0,12),invalidPlayers:invalidPlayers.size,observedOwnershipEvents:events.length,ownershipCoverageVerified:false,transactionWeekMappingVerified:false,productionTotalsVerified:false}));total+=summary.weeksPassed;blocked+=summary.blockedWeeks.length;missing+=summary.incompleteGames;differences+=summary.officialDifferences;
}
console.log(JSON.stringify({weeksPassed:total,blockedWeeks:blocked,incompleteGames:missing,officialDifferences:differences,verdict:blocked||missing||differences?'RECONCILIATION_REQUIRED':'CANDIDATE_TRADE_PRODUCTION_ONLY',franchiseContinuityVerified:false}));
if(blocked||missing||differences)process.exitCode=1;

 // Candidate only: same unique manager and roster across adjacent seasons, plus player roster evidence.
 // Default excludes changed managers. Explicit comparison includes seven corroborated transitions; neither mode certifies franchise identity.
 const draftOrigins=draftTradeOrigins({transfers:pickTransfers,selections:draftSelections});
 console.log(JSON.stringify({draftPickTransfers:pickTransfers.length,draftOrigins:draftOrigins.origins.length,draftChainExceptions:draftOrigins.exceptions.length}));
 const seasonBoundaries=[];
 let prior=null,origins=[],carryTotal=0,carryStarts=0,draftTotal=0,draftStarts=0,draftCarry=[];

 for(const current of seasons.sort((a,b)=>a.season-b.season)){
  const {season,assignments,games,events,initialOwners,rows,result}=current;
  const snapshot=week=>{const out=Object.create(null),duplicates=new Set();for(const m of rows[week]??[])for(const p of m.players??[]){if(Object.hasOwn(out,p))duplicates.add(p);out[p]=String(m.roster_id);}for(const p of duplicates)delete out[p];return out;};
  const first=snapshot(1),last=snapshot(Math.max(...Object.keys(rows).map(Number)));
  const startOwners=Object.assign(Object.create(null),first,initialOwners);
  allCredits.push(...result.credits.map(c=>({...c,season})));
  let carried=[];
  if(prior){
   const links=prior.assignments.flatMap(a=>assignments.filter(b=>a.user_id===b.user_id&&a.roster_id===b.roster_id&&prior.assignments.filter(x=>x.user_id===a.user_id).length===1&&assignments.filter(x=>x.user_id===b.user_id).length===1).map(b=>({fromRosterId:a.roster_id,toRosterId:b.roster_id})));
   if(process.argv.includes('--candidate-franchise-links')){const existing=new Set(links.map(l=>l.fromRosterId));const corroborated=season===2025?['15','18','20']:season===2026?['8','14','18','26']:[];for(const r of corroborated){if(existing.has(r)||prior.assignments.filter(a=>a.roster_id===r).length!==1||assignments.filter(a=>a.roster_id===r).length!==1)throw Error('Unexpected candidate franchise identity');links.push({fromRosterId:r,toRosterId:r});}}
   seasonBoundaries.push({fromSeason:season-1,toSeason:season,completedAt:Math.min(...tradeRecords.filter(t=>t.season===season).map(t=>t.completedAt),...draftOrigins.origins.filter(o=>Number(o.pickKey.split('|')[0])===season).map(o=>o.draftCompletedAt))-1,links,priorFinalOwners:prior.last,nextInitialOwners:startOwners});
   const candidate=carryTradeOrigins({priorOrigins:origins,priorFinalOwners:prior.last,nextInitialOwners:startOwners,verifiedLinks:links});
   carried=candidate.origins;
   const credits=carriedStarterCredits({origins:carried,games,events});
   allCredits.push(...credits.map(c=>({...c,season})));
   const direct=new Set(result.credits.map(c=>c.week+'|'+c.playerId));
   if(credits.some(c=>direct.has(c.week+'|'+c.playerId)))throw Error('Duplicate cross-season credit');
   const points=credits.reduce((n,c)=>n+c.points,0);carryTotal+=points;carryStarts+=credits.length;
   console.log(JSON.stringify({season,candidateRosterLinks:links.length,managerChangeComparison:process.argv.includes('--candidate-franchise-links'),carriedOrigins:carried.length,unresolvedOrigins:candidate.unresolved.length,carryStarts:credits.length,carryPoints:points,franchiseContinuityVerified:false}));
  }
  const draftNew=draftOrigins.origins.filter(o=>Number(o.pickKey.split('|')[0])===season);
  // Draft origin must match first observed roster or first postdraft transfer origin.
  const eligibleDraft=draftNew.filter(o=>{const after=events.filter(e=>e.playerId===o.playerId&&e.completedAt>o.draftCompletedAt);return after.length?after[0].fromRosterId===o.rosterId:first[o.playerId]===o.rosterId;});
  let inheritedDraft=[];
  if(prior){
   const links=prior.assignments.flatMap(a=>assignments.filter(b=>a.user_id===b.user_id&&a.roster_id===b.roster_id&&prior.assignments.filter(x=>x.user_id===a.user_id).length===1&&assignments.filter(x=>x.user_id===b.user_id).length===1).map(b=>({fromRosterId:a.roster_id,toRosterId:b.roster_id})));
   if(process.argv.includes('--candidate-franchise-links')){const existing=new Set(links.map(l=>l.fromRosterId));const corroborated=season===2025?['15','18','20']:season===2026?['8','14','18','26']:[];for(const r of corroborated){if(existing.has(r)||prior.assignments.filter(a=>a.roster_id===r).length!==1||assignments.filter(a=>a.roster_id===r).length!==1)throw Error('Unexpected candidate franchise identity');links.push({fromRosterId:r,toRosterId:r});}}
   inheritedDraft=carryTradeOrigins({priorOrigins:draftCarry,priorFinalOwners:prior.last,nextInitialOwners:startOwners,verifiedLinks:links}).origins;
  }
  const dc=[...carriedStarterCredits({origins:inheritedDraft,games,events}),...eligibleDraft.flatMap(o=>carriedStarterCredits({origins:[o],games,events:events.filter(e=>e.completedAt>=o.draftCompletedAt)}))];
  const occupied=new Set([...result.credits,...carriedStarterCredits({origins:carried,games,events})].map(c=>c.week+'|'+c.playerId));
  const unique=[];let overlap=0;for(const c of dc){const k=c.week+'|'+c.playerId;if(occupied.has(k)){overlap++;continue;}occupied.add(k);unique.push(c);}
  allCredits.push(...unique.map(c=>({...c,season})));
  const dp=unique.reduce((n,c)=>n+c.points,0);draftTotal+=dp;draftStarts+=unique.length;
  draftCarry=[...inheritedDraft,...eligibleDraft].filter(o=>last[o.playerId]===o.rosterId&&!events.some(e=>e.playerId===o.playerId&&(inheritedDraft.includes(o)||e.completedAt>=o.draftCompletedAt)));
  console.log(JSON.stringify({season,draftOrigins:eligibleDraft.length,inheritedDraftOrigins:inheritedDraft.length,draftStarts:unique.length,draftPoints:dp,overlapExcluded:overlap,draftProductionVerified:false}));
  const latest=new Map();for(const e of events)latest.set(e.playerId,e);
  origins=carried.filter(o=>!latest.has(o.playerId)&&last[o.playerId]===o.rosterId);
  for(const e of latest.values())if(e.kind==='trade'&&last[e.playerId]===e.toRosterId)origins.push({playerId:e.playerId,rosterId:e.toRosterId,transactionId:e.eventId,originSeason:season});
  prior={assignments,last};
 }
 console.log(JSON.stringify({carryStarts,carryTotal,verdict:'CROSS_SEASON_CANDIDATE_ONLY',franchiseContinuityVerified:false,productionTotalsVerified:false}));

console.log(JSON.stringify({draftStarts,draftTotal,verdict:'DRAFT_PRODUCTION_CANDIDATE_ONLY',productionTotalsVerified:false}));

const individual=summarizeTradeProduction({trades:tradeRecords,credits:allCredits});
console.log(JSON.stringify({individualTrades:individual.trades.length,starts:individual.starts,points:individual.points,verdict:'INDIVIDUAL_TRADE_CANDIDATE_ONLY',productionTotalsVerified:false}));
if(process.argv.includes('--trade-details'))console.log(JSON.stringify(individual));

const lineage=traceTradeReturns({trades:tradeRecords,credits:allCredits,ownershipEvents:seasons.flatMap(s=>s.events)});
console.log(JSON.stringify({lineageLinks:lineage.links,ambiguousSides:lineage.ambiguous.length,ancestorSidesWithReturns:lineage.returns.length,nonAdditive:true,verdict:'TRADE_RETURN_CANDIDATE_ONLY'}));
if(process.argv.includes('--trade-details'))console.log(JSON.stringify(lineage));

const mixedTrades=tradeRecords.map(t=>({...t,moves:[...t.moves,...pickTransfers.filter(p=>p.transactionId===t.transactionId&&(!draftSelections.has(p.pickKey)||p.completedAt<draftSelections.get(p.pickKey).draft_completed_at)).map(p=>({asset:'pick:'+p.pickKey,from:p.fromRosterId,to:p.toRosterId}))]}));
const packages=packageReturns({trades:mixedTrades,credits:allCredits,ownershipEvents:seasons.flatMap(s=>s.events),draftOrigins:draftOrigins.origins,seasonBoundaries});
console.log(JSON.stringify({packageAncestorSides:packages.rows.length,nonAdditive:true,allocationVerified:false,verdict:'CROSS_SEASON_MIXED_PACKAGE_CANDIDATE_ONLY'}));
if(process.argv.includes('--trade-details'))console.log(JSON.stringify(packages));

const franchise=franchiseProduction({seasons,credits:allCredits});
console.log(JSON.stringify({franchises:franchise.rows.length,games:franchise.rows.reduce((n,r)=>n+r.games,0),points:franchise.rows.reduce((n,r)=>n+r.points,0),tradeStarts:franchise.rows.reduce((n,r)=>n+r.tradeStarts,0),tradePoints:franchise.rows.reduce((n,r)=>n+r.tradePoints,0),verdict:'FRANCHISE_PRODUCTION_CANDIDATE_ONLY',franchiseContinuityVerified:false}));
if(process.argv.includes('--franchise-details'))console.log(JSON.stringify(franchise));

if(process.argv.includes('--acquisition-production-evidence')){
 if(blocked||missing||differences)throw Error('Incomplete scoring evidence');
 const coverage=seasons.map(s=>({season:s.season,completedThrough:Math.max(...Object.keys(s.rows).map(Number))}));
 if(JSON.stringify(coverage)!==JSON.stringify([{season:2024,completedThrough:17},{season:2025,completedThrough:17},{season:2026,completedThrough:15}]))throw Error('Unexpected fixed candidate coverage');
 console.log('ACQUISITION_PRODUCTION_EVIDENCE '+JSON.stringify({coverage,trades:tradeRecords,credits:allCredits.map(c=>({season:c.season,week:c.week,playerId:c.playerId,rosterId:c.rosterId,transactionId:c.transactionId,points:c.points,...(c.pickKey?{pickKey:c.pickKey,draftCompletedAt:c.draftCompletedAt}:{}),...(Number.isInteger(c.originSeason)?{originSeason:c.originSeason}:{})})),boundaries:seasonBoundaries.map(({fromSeason,toSeason,links})=>({fromSeason,toSeason,links})),draftOrigins:draftOrigins.origins,pickTransfers,productionTotalsVerified:false}));
}
if(process.argv.includes('--credit-evidence'))console.log('CREDIT_EVIDENCE '+JSON.stringify(allCredits.map(c=>({season:c.season,week:c.week,playerId:c.playerId,rosterId:c.rosterId,transactionId:c.transactionId,points:c.points}))));

if(process.argv.includes('--franchise-preview-evidence'))console.log('FRANCHISE_PREVIEW_EVIDENCE '+JSON.stringify(franchise));

if(process.argv.includes('--historical-snapshot')){
 const {createHash}=await import('node:crypto');
 const revision=createHash('sha256').update(JSON.stringify({seasons:seasons.map(({season,leagueId,games})=>({season,leagueId,games})),credits:allCredits})).digest('hex');
 const snapshot=historicalSnapshot({seasons,credits:allCredits,sourceRevision:revision,mode:process.argv.includes('--candidate-franchise-links')?'expanded-candidate':'manager-only'});
 console.log('HISTORICAL_SNAPSHOT '+JSON.stringify(snapshot));
 console.log(JSON.stringify({verdict:'HISTORICAL_SNAPSHOT_CANDIDATE_PASS',sourceRevision:revision,franchises:snapshot.franchises.length,players:snapshot.players.length,starts:snapshot.players.reduce((n,p)=>n+p.starts,0),points:snapshot.players.reduce((n,p)=>n+p.points,0),productionTotalsVerified:false}));
}

if(process.argv.includes('--historical-timeline')){
 const {createHash}=await import('node:crypto');
 const revision=createHash('sha256').update(JSON.stringify(seasons.map(({season,leagueId,rawEvents,events})=>({season,leagueId,rawEvents,events})))).digest('hex');
 const timeline=historicalTimeline({seasons,sourceRevision:revision});
 if(process.argv.includes('--timeline-details'))console.log('HISTORICAL_TIMELINE '+JSON.stringify(timeline));
 console.log(JSON.stringify({verdict:'HISTORICAL_TIMELINE_CANDIDATE_PASS',sourceRevision:revision,players:timeline.players.length,rawCount:timeline.rawCount,correctedCount:timeline.correctedCount,excludedCount:timeline.excludedCount,ownershipCoverageVerified:false}));
}

if(process.argv.includes('--draft-timeline')||process.argv.includes('--ownership-observations')){
 const {createHash}=await import('node:crypto');
 const revision=createHash('sha256').update(JSON.stringify({seasons:seasons.map(({season,leagueId,rawEvents,events})=>({season,leagueId,rawEvents,events})),drafts:observedDrafts.map(d=>({...d,audited:d.audited?[...d.audited]:null}))})).digest('hex');
 const timeline=historicalTimeline({seasons,sourceRevision:revision});
 const merged=integrateDraftTimeline(timeline,observedDrafts);
 if(process.argv.includes('--ownership-observations')){
  const result=reconcileOwnershipObservations({seasons,timeline:merged});
  if(process.argv.includes('--timeline-details'))console.log('OWNERSHIP_OBSERVATIONS '+JSON.stringify(result));
  const {players,coverage,...summary}=result;
  if(process.argv.includes('--cross-season-anchors')){
   const anchors=reconcileCrossSeasonAnchors({observations:result,timeline:merged,seasons,boundaries:seasonBoundaries});
   const {players:anchorPlayers,...anchorSummary}=anchors;
   console.log('CROSS_SEASON_ANCHORS '+JSON.stringify({...anchorSummary,verdict:'CROSS_SEASON_ANCHORS_CANDIDATE_PASS'}));
  }
  if(process.argv.includes('--ownership-conflicts')){
   const conflicts=players.flatMap(p=>p.observations.filter(o=>o.status==='candidate-conflict').map(o=>{
    const history=merged.players.find(x=>x.playerId===p.playerId);
    return {playerId:p.playerId,...o,draftSelections:history?.draftSelections??[],events:history?.events.filter(e=>e.season===o.season)??[],observations:p.observations.filter(x=>x.season===o.season)};
   }));
   const buckets={};
   for(const p of players)for(const o of p.observations)if(o.status==='no-event-anchor'){
    const k=String(o.season);buckets[k]??={observations:0,players:new Set()};buckets[k].observations++;buckets[k].players.add(p.playerId);
   }
   console.log('OWNERSHIP_CONFLICT_EVIDENCE '+JSON.stringify({conflicts,unanchoredBySeason:Object.fromEntries(Object.entries(buckets).map(([k,v])=>[k,{observations:v.observations,players:v.players.size}]))}));
  }
  console.log(JSON.stringify({...summary,verdict:'OWNERSHIP_OBSERVATIONS_CANDIDATE_PASS',players:players.length,weeks:coverage.length}));
 }else{
 if(process.argv.includes('--timeline-details'))console.log('DRAFT_TIMELINE '+JSON.stringify(merged));
 console.log(JSON.stringify({verdict:'DRAFT_TIMELINE_CANDIDATE_PASS',sourceRevision:revision,players:merged.players.length,rawCount:merged.rawCount,draftSelections:merged.draftSelections,draftCounts:merged.draftCounts,excludedDrafts:merged.excludedDrafts,draftCorrections:merged.draftCorrections,ownershipCoverageVerified:false}));
}
}
