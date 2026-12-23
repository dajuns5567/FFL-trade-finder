// GitHub-native Sleeper -> Inquirer publisher. No Netlify API, Blobs, host,
// deploy, SSO, publication secret, or site environment required.
import fs from 'node:fs/promises';
import {finishSystemicInquirerCopy,pruneRepeatedFanRhetoric} from '../netlify/functions/lib/inquirer-systemic-final-edit.mjs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {buildInquirerWeek,buildLeagueOverview,inquirerWeekClassification} from '../netlify/functions/inquirer-reporters.mjs';
import {applyInquirerEditorialV31,evaluateInquirerEditionQuality,FORWARD_EDITORIAL_REVISION,FORWARD_INQUIRER_VERSION} from '../netlify/functions/inquirer-editorial-v31.mjs';
import {inspectEditionBeforePublication,deterministicInquirerAdmission,inspectPreviousWeekEditorialReuse} from '../netlify/functions/inquirer-publication-guard.mjs';
import {auditIndependentInquirerCopy} from '../netlify/functions/lib/inquirer-independent-copy-audit.mjs';
import {correctWeekNineReaderEdition} from '../netlify/functions/lib/inquirer-week09-editorial-correction.mjs';
import {inquirerMarketCutoff} from '../netlify/functions/lib/inquirer-market-window.mjs';
import {inspectCanonicalArchive} from '../netlify/functions/lib/inquirer-legacy-history.mjs';

import {completedWeekProjections} from '../netlify/functions/lib/league-week-projections.mjs';
import {completedLeagueWeekView} from '../netlify/functions/lib/league-completed-week.mjs';

import {championshipContext,scheduledWildcardByePair} from '../netlify/functions/lib/inquirer-championship-context.mjs';

export const LEAGUE_ID='1316867686394769408';
const API='https://api.sleeper.app/v1';
const digest=raw=>createHash('sha256').update(raw).digest('hex');
const pad=w=>String(w).padStart(2,'0');
export async function fetchInquirerJson(url,fetcher=fetch,pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 let last;
 for(let attempt=0;attempt<3;attempt++){
  try{
   const res=await fetcher(url,{headers:{accept:'application/json','user-agent':'Fleeced-GitHub-Newspaper/1.0'},cache:'no-store',signal:AbortSignal.timeout(25000)});
   if(!res.ok){
    const error=Error('Inquirer source HTTP '+res.status+' at '+new URL(url).pathname);
    error.permanent=res.status>=400&&res.status<500&&![408,429].includes(res.status);
    throw error;
   }
   return await res.json();
  }catch(error){
   last=error;
   if(error?.permanent||attempt===2)throw error;
   await pause(250*(attempt+1));
  }
 }
 throw last;
}
const req=fetchInquirerJson;
export function completeMatchups(rows){
 if(!Array.isArray(rows)||rows.length!==32)return false;
 const groups=new Map(),rosters=new Set();
 for(const m of rows){
  const id=String(m?.roster_id??''),match=String(m?.matchup_id??'');
  if(!id||!match||rosters.has(id)||m?.points==null||
    !Number.isFinite(Number(m.points))||!m.players_points||
    !Object.keys(m.players_points).length)return false;
  rosters.add(id);
  if(!groups.has(match))groups.set(match,[]);
  groups.get(match).push(m);
 }
 return groups.size===16&&[...groups.values()].every(pair=>pair.length===2);
}
function opponentMap(rows){
 const byGame=new Map();
 for(const m of rows||[]){const key=String(m.matchup_id??'');if(!byGame.has(key))byGame.set(key,[]);byGame.get(key).push(m)}
 const result=new Map();
 for(const pair of byGame.values())if(pair.length===2){result.set(String(pair[0].roster_id),String(pair[1].roster_id));result.set(String(pair[1].roster_id),String(pair[0].roster_id))}
 return result;
}
const score=(stats,scoring)=>{
 if(!stats||typeof stats!=='object')return null;
 let n=0,used=false;
 for(const [key,weight] of Object.entries(scoring||{})){
  const raw=stats[key]??(key.startsWith('idp_')?stats[key.slice(4)]:undefined);
  if(raw==null||!Number.isFinite(Number(raw))||!Number.isFinite(Number(weight)))continue;
  n+=Number(raw)*Number(weight);used=true;
 }
 return used?Number(n.toFixed(2)):null;
};
// The exact canonical league master-value archive, independently maintained
// in GitHub. Never reconstruct historical market values or use today's market
// to describe a past edition.
const VALUE_ROOT='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/value-history-data/';
async function readGithubJson(relative,fetcher=fetch){
 return fetchInquirerJson(VALUE_ROOT+relative,fetcher);
}
export function selectValueHistoryWindow(index,asOf){
 const cutoff=Date.parse(asOf);
 if(!Number.isFinite(cutoff)||index?.league_id!==LEAGUE_ID||
   !Array.isArray(index?.items))throw Error('Invalid GitHub value archive timeline');
 const available=index.items.filter(r=>Number.isFinite(Date.parse(r.t))&&Date.parse(r.t)<=cutoff&&
   /^value-history\/snapshots\/\d{4}\/\d{2}\/[^/]+\.json$/.test(String(r.path||'')))
   .sort((a,b)=>Date.parse(a.t)-Date.parse(b.t));
 if(!available.length)return null;
 const latest=available.at(-1),target=Date.parse(latest.t)-7*86400000;
 const earlier=available.filter(r=>Date.parse(r.t)<=target);
 // A baseline must actually exist. No fabricated history.
 if(!earlier.length)return null;
 return{latest,baseline:earlier.at(-1),period:'7D'};
}
function verifiedValueSnapshot(snapshot,entry){
 if(snapshot?.league!==LEAGUE_ID||snapshot?.t!==entry.t||
   snapshot?.fingerprint!==entry.fingerprint||!Array.isArray(snapshot?.rows)||
   snapshot.rows.length<100||!Array.isArray(snapshot?.teams)||snapshot.teams.length!==32)
  throw Error('Canonical dynasty value snapshot incomplete or index mismatch');
 // Pre-V101 canonical GitHub snapshots did not embed the later
 // source_manifest field. Their branch, index fingerprint, model contract and
 // full saved player/team records remain authoritative historical evidence.
 // Never rewrite them or pretend modern provenance was present.
 if(!String(snapshot.valuation_contract||'').trim()||
    (snapshot.provenance&&snapshot.provenance.canonical_parity!=='exact'))
  throw Error('Archived dynasty market model contract is missing or invalid');
 const ids=new Set();
 for(const row of snapshot.rows){
  if(!row.id||ids.has(String(row.id))||!Number.isFinite(Number(row.value)))
   throw Error('Invalid or duplicate consensus-anchored player value');
  ids.add(String(row.id));
 }
 return snapshot;
}
export function buildArchivedMarketContext({latest,baseline,players={},period='7D'}={}){
 if(!latest||!baseline||latest.valuation_contract!==baseline.valuation_contract||
   latest.valuation_model!==baseline.valuation_model)
  throw Error('Noncomparable dynasty valuation model eras; market context held');
 const baseTeams=new Map(baseline.teams.map(x=>[String(x.id),x]));
 const basePlayers=new Map(baseline.rows.map(x=>[String(x.id),x]));
 const currentValues=Object.fromEntries(latest.rows.map(x=>[String(x.id),Number(x.value)]));
 const teams=latest.teams.map(row=>{
  const old=baseTeams.get(String(row.id));
  if(!old||!Number.isFinite(Number(old.value)))throw Error('Team baseline missing for '+row.id);
  const delta=Math.round(Number(row.value)-Number(old.value));
  return{team_id:String(row.id),value:Math.round(Number(row.value)),
   baseline_value:Math.round(Number(old.value)),delta,
   pct:Number(old.value)?100*delta/Number(old.value):null,
   player_count:Number(row.player_count)||0,
   baseline_t:baseline.t,latest_t:latest.t,period};
 });
 const player_deltas=latest.rows.flatMap(row=>{
  const old=basePlayers.get(String(row.id));
  if(!old||!Number.isFinite(Number(old.value)))return[];
  const delta=Math.round(Number(row.value)-Number(old.value));
  return delta?[{player_id:String(row.id),delta,value:Math.round(Number(row.value)),
   baseline_value:Math.round(Number(old.value)),position:String(row.pos||''),
   pct:Number(old.value)?delta/Number(old.value)*100:null,
   baseline_t:baseline.t,latest_t:latest.t,period}]:[];
 });
 return{teams,player_deltas,playerValues:currentValues,baseline:baseline.t,
  latest:latest.t,period,source:'github-canonical-value-history',valuation_model:latest.valuation_model};
}
// Compare only snapshots with the same actual valuation model and contract.
 // At a model transition, a genuine shorter observation window is valid
 // evidence; never compare different scales or label it a seven-day change.
export async function selectComparableMarketSnapshots(index,asOf,readSnapshot){
 const cutoff=Date.parse(asOf);
 if(!Number.isFinite(cutoff)||index?.league_id!==LEAGUE_ID||!Array.isArray(index.items))
  throw Error('Invalid GitHub value archive timeline');
 const rows=index.items.filter(r=>Number.isFinite(Date.parse(r.t))&&Date.parse(r.t)<=cutoff&&
   /^value-history\/snapshots\/\d{4}\/\d{2}\/[^/]+\.json$/.test(String(r.path||'')))
   .sort((a,b)=>Date.parse(a.t)-Date.parse(b.t));
 if(!rows.length)throw Error('No authentic GitHub valuation snapshot before edition cutoff');
 const latestEntry=rows.at(-1),latest=verifiedValueSnapshot(await readSnapshot(latestEntry),latestEntry);
 const end=Date.parse(latest.t),target=end-7*86400000;
 const earlier=rows.filter(r=>Date.parse(r.t)<end&&
   (!r.valuation_model||r.valuation_model===latest.valuation_model)&&
   (!r.valuation_contract||r.valuation_contract===latest.valuation_contract));
 const comparable=row=>row.valuation_contract===latest.valuation_contract&&row.valuation_model===latest.valuation_model;
 const full=earlier.filter(r=>Date.parse(r.t)<=target).reverse();
 const shorter=earlier.filter(r=>Date.parse(r.t)>target);
 // Explicitly indexed matches first; legacy entries are independently
 // verified from the immutable snapshot, not assumed to be comparable.
 const explicit=r=>r.valuation_model===latest.valuation_model&&r.valuation_contract===latest.valuation_contract;
 const ordered=[...full.filter(explicit),...shorter.filter(explicit),...full.filter(r=>!explicit(r)),...shorter.filter(r=>!explicit(r))];
 for(const entry of ordered){
  const baseline=verifiedValueSnapshot(await readSnapshot(entry),entry);
  if(!comparable(baseline))continue;
  const elapsedHours=(end-Date.parse(baseline.t))/3600000;
  if(!(elapsedHours>0))continue;
  // Label by actual interval. Older-than-seven-day sparse windows also
  // use the recorded dates rather than claiming an exact seven-day change.
  const period=elapsedHours>=168&&elapsedHours<=180?'7D':'ERA';
  return{latest,baseline,period,elapsedHours};
 }
 throw Error('No second comparable archived valuation snapshot before edition cutoff; publication held rather than invent movement');
}
async function archivedMarketForWeek(season,week,fetcher=fetch){
 const url='https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates='+season+
  '&seasontype=2&week='+week;
 const schedule=await req(url,fetcher);
 const dates=(schedule.events||[]).map(event=>event.date).filter(Boolean);
 if(!dates.length)throw Error('Historical NFL schedule dates not verified for Week '+week);
 const asOf=inquirerMarketCutoff({game_starts:dates});
 const index=await readGithubJson('value-history/index.json',fetcher);
 const {latest,baseline,period,elapsedHours}=await selectComparableMarketSnapshots(index,asOf,
  row=>readGithubJson(row.path,fetcher));
 const market=buildArchivedMarketContext({latest,baseline,period});
 console.info('github-inquirer-dynasty-market',JSON.stringify({season,week,cutoff:asOf,
  baseline:baseline.t,latest:latest.t,period,elapsedHours,players:latest.rows.length,teams:latest.teams.length,
  valuation_model:latest.valuation_model}));
 return market;
}
function canonicalCompletedTrades(transactions,teams,season,week){
 const names=new Map(teams.map(t=>[String(t.roster_id),t.team_name]));
 return (transactions||[]).filter(tx=>tx?.type==='trade'&&tx?.status==='complete'&&
  Array.isArray(tx.roster_ids)&&tx.roster_ids.length===2).map(tx=>{
  const rosterIds=tx.roster_ids.map(String);
  return{id:String(tx.transaction_id||''),season,week,created:Number(tx.status_updated||tx.created)||null,
   roster_ids:rosterIds,team_names:Object.fromEntries(rosterIds.map(id=>[id,names.get(id)||'Roster '+id])),
   sides:rosterIds.map(id=>({roster_id:id,
    player_ids:Object.keys(tx.adds||{}).filter(pid=>String(tx.adds[pid])===id),
    picks:(tx.draft_picks||[]).filter(p=>String(p.owner_id||'')===id)
     .map(p=>({season:Number(p.season)||null,round:Number(p.round)||null,roster_id:p.roster_id}))}))};
 });
}
// Use the same eligibility rules as the existing League Hub.
function eligibleStarterSlot(slot,position){
 const a=String(slot||'').toUpperCase(),p=String(position||'').toUpperCase();
 if(!a||!p)return false;
 if(a===p)return true;
 if(a==='FLEX')return ['RB','WR','TE'].includes(p);
 if(a==='REC_FLEX')return ['WR','TE'].includes(p);
 if(a==='WRRB_FLEX')return ['WR','RB'].includes(p);
 if(a==='SUPER_FLEX'||a==='OP')return ['QB','RB','WR','TE'].includes(p);
 if(a==='DL')return ['DL','DE','DT'].includes(p);
 if(a==='DB')return ['DB','CB','S'].includes(p);
 if(a==='IDP_FLEX'||a==='IDP')return ['DL','DE','DT','NT','EDGE','LB','ILB','OLB','DB','CB','S','FS','SS'].includes(p);
 return false;
}
function eligibleBenchMiss(starters,bench){
 let best=null;
 for(const a of starters||[])for(const b of bench||[]){
  if(!eligibleStarterSlot(a.lineup_slot,b.position))continue;
  const gap=Number(b.points)-Number(a.points);
  if(!Number.isFinite(gap)||gap<=0)continue;
  if(!best||gap>best.gap)best={slot:String(a.lineup_slot),gap,starter:a,reserve:b};
 }
 return best;
}
export function leagueContext(histories,teams){
 const result={};
 for(const t of teams){
  const id=String(t.roster_id),games=[];
  for(const [w,rows] of histories){
   const m=rows.find(x=>String(x.roster_id)===id),opp=opponentMap(rows).get(id),o=rows.find(x=>String(x.roster_id)===opp);
   if(m&&o&&m.points!=null&&o.points!=null&&Number.isFinite(Number(m.points))&&Number.isFinite(Number(o.points)))
    games.push({week:w,roster_id:id,opponent_roster_id:opp,points:Number(m.points),opponent_points:Number(o.points),won:Number(m.points)>Number(o.points)});
  }
  const record={wins:games.filter(x=>x.won).length,
   losses:games.filter(x=>x.points<x.opponent_points).length,
   ties:games.filter(x=>x.points===x.opponent_points).length};
  const last=games.at(-1),lastResult=last?(last.points>last.opponent_points?'W':last.points<last.opponent_points?'L':'T'):null;
  let streakLength=0;
  if(lastResult)for(let i=games.length-1;i>=0;i--){
   const g=games[i],outcome=g.points>g.opponent_points?'W':g.points<g.opponent_points?'L':'T';
   if(outcome!==lastResult)break;
   streakLength++;
  }
  result[id]={record,points_for:Number(games.reduce((sum,g)=>sum+g.points,0).toFixed(2)),
   standings_rank:null,
   streak:lastResult?{type:lastResult,length:streakLength}:null,
   recent_games:games.slice(-5)};
 }
 // Editorial tables must never treat missing ranks as first place. Only the
 // regular-season completed Sleeper matchup history determines the order.
 const ranked=Object.entries(result).sort(([id,a],[other,b])=>
  b.record.wins-a.record.wins||
  a.record.losses-b.record.losses||
  b.record.ties-a.record.ties||
  b.points_for-a.points_for||
  Number(id)-Number(other));
 for(let i=0;i<ranked.length;i++)ranked[i][1].standings_rank=i+1;
 return result;
}
export function buildSourceTeams({league,week,matchups,history=[],nextMatchups=[],rosters,users,players,previousEdition,transactions=[],market=null,projectionEvidence=null,championship=null}){
 if((week<=13?!completeMatchups(matchups):!championship||!Array.isArray(matchups)||matchups.length!==32)||!Array.isArray(rosters)||rosters.length!==32||!Array.isArray(users)||users.length<1)
  throw Error('Unverified 32-team Sleeper matchup inputs');
 const verifiedProjectionView=projectionEvidence&&week<=13?completedLeagueWeekView({season:Number(league.season),week,matchups,rosters,users,playerProjections:projectionEvidence.map,noPublishedScoring:projectionEvidence.noScoring}):null;
 const projectionsByRoster=new Map((verifiedProjectionView?.teams||[]).map(t=>[String(t.roster_id),t]));
 // Postseason projection totals come from the same verified weekly starter
 // projection map, independently of whether a team has a title matchup.
 if(week>=14&&projectionEvidence){
  const noScoring=new Set((projectionEvidence.noScoring||[]).map(String));
  const totals=new Map(matchups.map(m=>{
   const ids=Array.isArray(m.starters)?m.starters.map(String).filter(x=>x&&x!=='0'):null;
   const values=ids?.map(x=>projectionEvidence.map?.[x]);
   const projected=values&&values.every(v=>v!=null&&Number.isFinite(Number(v)))?Number(values.reduce((a,v)=>a+Number(v),0).toFixed(2)):null;
   return[String(m.roster_id),{projected,projection_coverage:projected==null?0:1,projection_source:projected==null?null:'sleeper-weekly-player-projections',projection_no_published_scoring_count:(ids||[]).filter(x=>noScoring.has(x)).length}];
  }));
  for(const [id,row] of totals)projectionsByRoster.set(id,{...row,opponent_projected:totals.get(championship.verifiedPairs.get(id))?.projected??null});
 }
 if(projectionEvidence&&week<=13&&projectionsByRoster.size!==32)throw Error('Projection team identity mismatch');
 const rosterById=new Map(rosters.map(r=>[String(r.roster_id),r])),byUser=new Map(users.map(u=>[String(u.user_id),u]));
 if(rosterById.size!==32)throw Error('Duplicate Sleeper rosters');
 const byId=new Map(matchups.map(m=>[String(m.roster_id),m])),opp=week>=14?championship.verifiedPairs:opponentMap(matchups),next=week>=13?new Map():opponentMap(nextMatchups);
 const prevTeams=new Map((previousEdition?.teams||[]).map(t=>[String(t.roster_id),t]));
 const context=leagueContext((history.length?history:[[week,matchups]]).filter(([w])=>Number(w)<=13),matchups);
 const marketByTeam=new Map((market?.teams||[]).map(x=>[String(x.team_id),x]));
 const slots=(league?.roster_positions||[]).filter(x=>x!=='BN'&&x!=='IR'&&x!=='TAXI');
 const pname=id=>String(players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ')||id);
 const ppos=id=>String(players[id]?.position||'FLEX');
 const identities=new Map();
 for(const m of matchups){
  const r=rosterById.get(String(m.roster_id)),u=byUser.get(String(r?.owner_id));
  if(!r||!u)throw Error('Missing Sleeper roster owner identity for '+m.roster_id);
  identities.set(String(m.roster_id),{team_name:String(u.metadata?.team_name||u.display_name||u.username||'Roster '+m.roster_id).trim(),
   manager_name:String(u.display_name||u.username||'Roster '+m.roster_id)});
 }
 // The newsroom needs actual divisional competitors and records, not a
 // stock "division race" placeholder repeated across nine articles.
 const divisionFor=id=>{
  const r=rosterById.get(String(id)),div=r?.settings?.division;
  if(div==null)return null;
  const rows=[...rosterById.values()].filter(x=>String(x?.settings?.division)===String(div)).map(x=>{
   const rid=String(x.roster_id),rec=context[rid]?.record||{},games=context[rid]?.recent_games||[];
   return{roster_id:rid,team_name:identities.get(rid)?.team_name,
    wins:Number(rec.wins)||0,losses:Number(rec.losses)||0,ties:Number(rec.ties)||0,
    points_for:Number(context[rid]?.points_for)||0};
  }).sort((a,b)=>b.wins-a.wins||a.losses-b.losses||b.ties-a.ties||b.points_for-a.points_for||Number(a.roster_id)-Number(b.roster_id));
  const pos=rows.findIndex(x=>x.roster_id===String(id)),me=rows[pos],best=rows[0];
  if(!me||!best)return null;
  const short=x=>({roster_id:x.roster_id,team_name:x.team_name,
   record:{wins:x.wins,losses:x.losses,ties:x.ties}});
  return{division_name:String(league?.metadata?.['division_'+div]||'Division '+div),
   division_rank:pos+1,division_size:rows.length,
   record:{wins:me.wins,losses:me.losses,ties:me.ties},
   leaders:rows.filter(x=>x.wins===best.wins&&x.losses===best.losses&&x.ties===best.ties).map(short),
   same_record_teams:rows.filter(x=>x.roster_id!==me.roster_id&&x.wins===me.wins&&x.losses===me.losses&&x.ties===me.ties).map(short),
   ahead_teams:rows.slice(0,pos).map(short),behind_teams:rows.slice(pos+1).map(short),
   snapshot_through_week:Math.min(13,week)};
 };
 return matchups.map(m=>{
  const id=String(m.roster_id),r=rosterById.get(id),owner=byUser.get(String(r.owner_id)),
   opponentId=opp.get(id),opponent=byId.get(opponentId),nextId=next.get(id),
   starters=(m.starters||[]).filter(x=>x&&x!=='0').map(String),
   rosterPlayers=(m.players?.length?m.players:r.players||[]).filter(x=>x&&x!=='0').map(String);
  if(week<=13&&(!opponent||!nextId&&week<13))throw Error('Missing verified opponent for roster '+id);
  const details=starters.map((pid,i)=>({id:pid,name:pname(pid),position:ppos(pid),nfl_team:String(players[pid]?.team||'FA'),
   lineup_slot:slots[i]||ppos(pid),points:Number(m.players_points[pid]??0),projected:projectionEvidence?.noScoring?.includes(pid)?null:projectionEvidence?.map?.[pid]??null}));
  const bench=rosterPlayers.filter(pid=>!starters.includes(pid)).map(pid=>({id:pid,name:pname(pid),position:ppos(pid),nfl_team:String(players[pid]?.team||'FA'),points:Number(m.players_points[pid]??0),projected:null}));
  const byPoints=(a,b)=>b.points-a.points;
  const original=prevTeams.get(id),identity=identities.get(id),other=identities.get(opponentId),nextTeam=identities.get(nextId);
  return{
   roster_id:id,manager_user_id:String(owner.user_id),manager_name:identity.manager_name,team_name:identity.team_name,
   division:r.settings?.division??null,division_name:divisionFor(id)?.division_name||null,
   conference:String(divisionFor(id)?.division_name||'').toUpperCase().startsWith('AFC')?'AFC':
    String(divisionFor(id)?.division_name||'').toUpperCase().startsWith('NFC')?'NFC':'',
   opponent_roster_id:opponentId||null,opponent_name:other?.team_name||null,
   next_opponent_roster_id:nextId||null,next_opponent_name:nextTeam?.team_name||null,
   points:Number(m.points),opponent_points:opponent?Number(opponent.points):null,won:opponent?Number(m.points)>Number(opponent.points):null,
   projected:projectionsByRoster.get(id)?.projected??null,
   projection_coverage:projectionsByRoster.get(id)?.projection_coverage??0,
   opponent_projected:projectionsByRoster.get(id)?.opponent_projected??null,
   projection_source:projectionsByRoster.get(id)?.projection_source??null,
   projection_no_published_scoring_count:projectionsByRoster.get(id)?.projection_no_published_scoring_count??0,
   starter_count:starters.length,starter_details:details.sort(byPoints),roster_player_ids:rosterPlayers,
   best_bench:bench.sort(byPoints)[0]||null,worst_starter:details.slice().sort((a,b)=>a.points-b.points)[0]||null,
   best_lineup_miss:eligibleBenchMiss(details,bench),
   transactions:transactions.filter(tx=>[...(tx.roster_ids||[]).map(String),
      ...Object.values(tx.adds||{}).map(String),...Object.values(tx.drops||{}).map(String)].includes(id))
    .map(tx=>({id:String(tx.transaction_id||''),type:String(tx.type||'transaction'),
      status:String(tx.status||''),created:Number(tx.status_updated||tx.created)||null,
      adds:Object.keys(tx.adds||{}).filter(pid=>String(tx.adds[pid])===id),
      drops:Object.keys(tx.drops||{}).filter(pid=>String(tx.drops[pid])===id)})),
   trade_acquisitions:[],trade_history:[],
   recent_trade_count:0,current_week_trade_count:0,
   previous_fan_sentiment:original?.inquirer_article?.fan_sentiment||null,
   value_history_player_movers:{
    risers:(market?.player_deltas||[]).filter(x=>x.delta>0&&rosterPlayers.includes(x.player_id))
     .sort((a,b)=>b.delta-a.delta).map(x=>({...x,player_name:pname(x.player_id)})),
    fallers:(market?.player_deltas||[]).filter(x=>x.delta<0&&rosterPlayers.includes(x.player_id))
     .sort((a,b)=>a.delta-b.delta).map(x=>({...x,player_name:pname(x.player_id)}))
   },value_history_week:marketByTeam.get(id)||null,
   next_week_availability:null,league_context:context[id],opponent_context:context[opponentId],
   upcoming_opponents:nextId?[{week:week+1,roster_id:nextId,team_name:nextTeam?.team_name,context:context[nextId]}]:[],
   division_context:divisionFor(id),next_opponent_context:context[nextId]||null,
   next_opponent_division_context:nextId?divisionFor(nextId):null,
   next_divisional:nextId&&String(rosterById.get(nextId)?.settings?.division)===String(r.settings?.division),
   division_results:[...rosterById.values()].filter(x=>String(x.settings?.division)===String(r.settings?.division)&&String(x.roster_id)!==id)
    .map(x=>({roster_id:String(x.roster_id),team_name:identities.get(String(x.roster_id))?.team_name,
     record:context[String(x.roster_id)]?.record||null})),playoff_context:championship?.contexts?.[id]||null,
   manager_career:null
  };
 });
}
export function inspectCompletedStandingsContract(edition){
 const teams=edition?.teams||[],issues=[];
 const sorted=teams.map(t=>({
  team:String(t.team_name||t.roster_id),rank:Number(t.league_context?.standings_rank),
  wins:Number(t.league_context?.record?.wins),losses:Number(t.league_context?.record?.losses),
  ties:Number(t.league_context?.record?.ties),points:Number(t.league_context?.points_for)
 })).sort((a,b)=>a.rank-b.rank);
 if(sorted.length!==32)return[{id:'standings-team-count'}];
 for(let i=0;i<sorted.length;i++){
  const row=sorted[i];
  if(!Number.isInteger(row.rank)||row.rank!==i+1||
     ![row.wins,row.losses,row.ties,row.points].every(Number.isFinite)||
     row.wins+row.losses+row.ties!==Math.min(13,Number(edition.week)))
   issues.push({id:'missing-or-incomplete-standings-rank',team:row.team});
  if(i>0){
   const prev=sorted[i-1];
   if(prev.wins<row.wins||
      prev.wins===row.wins&&prev.losses>row.losses||
      prev.wins===row.wins&&prev.losses===row.losses&&prev.points<row.points)
    issues.push({id:'standings-order-contradiction',team:row.team});
  }
 }
 return issues;
}
// Repetition tolerance never authorizes publishing explanatory engine copy as
// a newspaper article. Check only unmistakable meta-language, not normal
// sports analysis or harmless editorial variation.
export function inspectInquirerNewspaperVoice(edition){
 const offenders=[];
 const banned=/\b(?:not a result between NFL franchises|not the NFL standings|not interchangeable NFL.team prose|a comparison of league lineup totals, not a head.to.head matchup|this is a manager .*? lineup decision, not a mystery about the final|the fantasy managers, starters and specific lineup decisions explain)\b/i;
 const check=(text,where)=>{if(banned.test(String(text||'')))offenders.push({id:'newspaper-meta-prose',where})};
 for(const t of edition?.teams||[])for(const section of t.inquirer_article?.sections||[])
  for(const p of section.paragraphs||[])check(p,'team '+String(t.roster_id)+' / '+section.kind);
 for(const sec of edition?.league_overview?.sections||[]){
  for(const p of sec.paragraphs||[])check(p,'recap '+String(sec.heading||''));
  for(const block of sec.blocks||[])for(const p of block.paragraphs||[])
   check(p,'recap '+String(block.kind||''));
 }
 return offenders;
}
export function verifyEditorialEdition(edition,previous,historical=[]){
 const audit=inspectEditionBeforePublication(edition),quality=evaluateInquirerEditionQuality(edition,previous);
 const priorIssueCount=quality.issues.length;
 for(const old of historical)for(const issue of inspectPreviousWeekEditorialReuse(edition,old))
  quality.issues.push({...issue,source_week:Number(old.week)});
 if(quality.issues.length>priorIssueCount)quality.ok=false;
 const independent=auditIndependentInquirerCopy([edition],{revision:FORWARD_EDITORIAL_REVISION,mode:'publication'});
 const voiceIssues=inspectInquirerNewspaperVoice(edition);
 const standingsIssues=inspectCompletedStandingsContract(edition);
 const recapArchitectureIssues=inspectMajorRecapArchitecture(edition);
 const admission=deterministicInquirerAdmission(edition,{quality,audit,previousEdition:previous});
 // The same canonical archive contract used by the public League Hub reader
 // must pass BEFORE any edition is committed to GitHub.
 const canonical=inspectCanonicalArchive(edition,edition?.season,edition?.week);
 return{ok:quality.ok&&audit.ok&&independent.ok&&admission.approved&&canonical.ok&&!voiceIssues.length&&!standingsIssues.length&&!recapArchitectureIssues.length,
  audit,quality,independent,admission,canonical,voiceIssues,standingsIssues,recapArchitectureIssues};
}
// Keep the existing >=25-word independent value-desk audit unchanged.
// Only add genuinely measured facts to a clipped deterministic desk.
export function completeVerifiedMarketDesk(edition){
 let amended=0;
 for(const t of edition.teams||[]){
  const section=t.inquirer_article?.sections?.find(x=>x.kind==='value');
  if(!section)continue;
  const wordCount=()=>String((section.paragraphs||[]).join(' ')).trim().split(/\s+/).filter(Boolean).length;
  if(wordCount()>=25)continue;
  const m=t.value_history_week;
  if(!m||m.value==null||m.baseline_value==null||m.delta==null||
     ![m.value,m.baseline_value,m.delta].every(x=>Number.isFinite(Number(x))))
   continue;
  const change=Number(m.delta),current=Math.round(Number(m.value)),base=Math.round(Number(m.baseline_value));
  const movers=[...(t.value_history_player_movers?.risers||[]),
   ...(t.value_history_player_movers?.fallers||[])]
   .filter(x=>Number.isFinite(Number(x.delta))&&x.player_name)
   .sort((a,b)=>Math.abs(Number(b.delta))-Math.abs(Number(a.delta)));
  const leader=movers[0],name=String(t.team_name),opponent=String(t.opponent_name||'the opponent'),
   fmt=n=>Math.abs(Math.round(n)).toLocaleString('en-US');
  const direction=change>0?'higher':change<0?'lower':'unchanged';
  const supporting=leader?
   name+' had '+leader.player_name+' move '+(leader.delta>0?'up':'down')+
    ' '+fmt(leader.delta)+' points in the same recorded player-value window.':
   name+' has no separately verified individual player mover to attribute to this recorded team-value comparison.';
  const rosterOnly=Number(edition.week)>=14&&Number(edition.week)<=17&&
   t.playoff_context?.championship_matchup===false;
  const comparison=rosterOnly
   ? (t.playoff_context.bye_week_matchup
     ? ' The conference bye does not change the recorded dynasty appraisal.'
     : ' This valuation window measures roster assets independently of championship games.')
   : ' Those recorded value figures are separate from the '+Number(t.points).toFixed(1)+
     '-point fantasy result against '+opponent+'.';
  section.paragraphs.push(name+' entered the measured window at '+fmt(base)+
   ' dynasty points and finished at '+fmt(current)+', '+direction+
   (change?' by '+fmt(change):'')+'. '+supporting+comparison);
  amended++;
  t.inquirer_article.paragraphs=t.inquirer_article.sections.flatMap(x=>x.paragraphs||[]);
 }
 return amended;
}
// Historical locked Weeks 8-9 have a five-section recap. A source-only
// forward publisher omitted the playoff desk when schedule odds were missing.
// The actual W/L standings and next opponents are sufficient for sourced
// league-race reporting; do not invent odds or steal an old paragraph.
export function restoreWeeklyPlayoffDesk(edition){
 const overview=edition?.league_overview,sections=overview?.sections||[];
 if(Number(edition?.week)<10||Number(edition?.week)>=14)return false;
 if(sections.length!==4)return false;
 const teams=(edition.teams||[]).slice().sort((a,b)=>
  Number(a.league_context?.standings_rank||999)-Number(b.league_context?.standings_rank||999));
 if(teams.length!==32||teams.some((t,i)=>Number(t.league_context?.standings_rank)!==i+1))
  throw Error('Cannot restore playoff desk without verified league standings');
 const rec=t=>{
  const r=t.league_context.record;return String(r.wins)+'-'+String(r.losses)+(r.ties?'-'+r.ties:'');
 };
 const first=teams[0],challenger=teams[1],cut=teams[3],outside=teams[4];
 const remaining=Math.max(0,13-Number(edition.week));
 const rank=t=>Number(t.league_context.standings_rank);
 const w=Number(edition.week);
 const leadWins=Number(first.league_context.record.wins),secondWins=Number(challenger.league_context.record.wins);
 const gap=leadWins-secondWins;
 // Compare recorded standings; never describe fourth/fifth as a playoff
 // cutoff without a verified league playoff qualification rule.
 const variants=[
  ['First place after Week '+w+': '+first.team_name+' ('+rec(first)+'). '+challenger.team_name+' hold second at '+rec(challenger)+', with '+Math.abs(gap)+' wins separating the two records. '+remaining+' regular-season games remain before the Week 14 wildcard round.',
   'Fourth place: '+cut.team_name+' at '+rec(cut)+'. '+outside.team_name+' occupy fifth with a '+rec(outside)+' record. Their rankings are based on the completed standings, not an estimate of qualification.'],
  [first.team_name+' lead the completed standings at '+rec(first)+'. In second, '+challenger.team_name+' have recorded '+rec(challenger)+'; the difference in wins is '+Math.abs(gap)+'. The regular-season calendar has '+remaining+' games left.',
   outside.team_name+' enter the next round of fixtures ranked '+rank(outside)+' with '+rec(outside)+'. One position ahead, '+cut.team_name+' stand at '+rec(cut)+'. These are the recorded positions after Week '+w+'.'],
  ['With '+remaining+' regular-season games left, '+challenger.team_name+' occupy second on '+rec(challenger)+'. The leaders, '+first.team_name+', have '+leadWins+' wins and a '+rec(first)+' record. The wildcard round is scheduled for Week 14.',
   'At No. '+rank(cut)+', '+cut.team_name+' have '+rec(cut)+'; the next ranked roster is '+outside.team_name+' ('+rec(outside)+'). Their records supply a concrete comparison heading into the remaining fixtures.'],
  ['The completed Week '+w+' table lists '+first.team_name+' and '+challenger.team_name+' at Nos. 1 and 2 respectively. Their records are '+rec(first)+' and '+rec(challenger)+'. There are '+remaining+' scheduled regular-season games left.',
   'Between the fourth-ranked '+cut.team_name+' ('+rec(cut)+') and fifth-ranked '+outside.team_name+' ('+rec(outside)+'), the recorded win totals are '+cut.league_context.record.wins+' and '+outside.league_context.record.wins+'. Neither rank alone establishes a playoff berth.']
 ];
 const standings=variants[((w-10)%variants.length+variants.length)%variants.length];
 const section={reporter:sections[1]?.reporter||sections[0]?.reporter||null,
  heading:'The Playoff Race Is No Longer Background Noise',paragraphs:standings};
 sections.splice(1,0,section);
 overview.paragraphs=sections.flatMap(x=>x.paragraphs||[]);
 return true;
}
export function inspectMajorRecapArchitecture(edition){
 if(Number(edition?.week)<10)return [];
 const sections=edition?.league_overview?.sections||[];
 const issues=[];
 if(sections.length!==5)issues.push({id:'missing-weekly-recap-five-desk-architecture'});
 if(Number(edition.week)>=14){
  if(!/Who Advanced and Who Went Home|Super Bowl: The Bracket Is Finished/i.test(sections[1]?.heading||'')||!(sections[1]?.paragraphs||[]).length)
   issues.push({id:'missing-championship-round-reporting'});
  return issues;
 }
 if(sections[1]?.heading!=='The Playoff Race Is No Longer Background Noise'||
    (sections[1]?.paragraphs||[]).length<2)
  issues.push({id:'missing-playoff-race-reporting'});
 return issues;
}
// Last-mile repair is deliberately narrower than the quality gate: remove
// only a single repeated, nonfactual sentence from an otherwise passing
// candidate. Preserve all named/numeric evidence, desk structure and prior
// editions. The original complete admission checks still decide publication.
export function repairIsolatedCopyForward(edition,verdict,{skip=0}={}){
 const issues=verdict?.quality?.issues||[];
 if(issues.length!==1||!['same-team-copy-forward','prior-week-prose-reuse'].includes(issues[0].id)||
    !verdict.audit?.ok||!verdict.independent?.ok||!verdict.canonical?.ok||
    verdict.voiceIssues?.length||verdict.standingsIssues?.length||verdict.recapArchitectureIssues?.length)return false;
 const issue=issues[0],team=(edition.teams||[]).find(t=>t.team_name===issue.team);
 const article=team?.inquirer_article;
 const historicalEcho=issue.id==='prior-week-prose-reuse';
 // The archive reuse audit exposes a normalized, at-most-150-character
 // excerpt. Repair only a single complete sentence, never a truncated match.
 const normalizeEcho=x=>String(x||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
 const excerpt=String(issue.excerpt||'');
 if(!article?.sections?.length||(!historicalEcho&&!Array.isArray(issue.examples)))return false;
 if(historicalEcho&&(issue.count!==1||excerpt.length>=150||normalizeEcho(excerpt)!==excerpt||excerpt.split(' ').length<14))return false;
 const words=x=>String(x).trim().split(/\s+/).filter(Boolean).length;
 const parts=x=>String(x).replace(/\b(?:[A-Z]\.){2,}/g,m=>m.replaceAll('.','§')).replace(/\b(?:St|Jr|Sr|Dr|Mr|Mrs|Ms|No)\.(?=\s+[A-Za-z0-9])/g,m=>m.replace('.','§')).split(/(?<=[.!?])\s+/).map(x=>x.replaceAll('§','.').trim()).filter(Boolean);
 const names=[team.team_name,team.manager_name,team.opponent_name,team.next_opponent_name,...(team.starter_details||[]).map(p=>p.name)].filter(Boolean);
 const total=words(article.sections.flatMap(x=>x.paragraphs||[]).join(' '));
 let eligible=0;
 for(const section of article.sections){
  if(!['lead','management','standings','outlook','sentiment'].includes(section.kind))continue;
  const floor={lead:25,management:25,standings:25,outlook:25,sentiment:45}[section.kind];
  const sectionWords=words((section.paragraphs||[]).join(' '));
  for(let i=0;i<(section.paragraphs||[]).length;i++){
   const paragraph=section.paragraphs[i],lines=parts(paragraph);
   for(let j=0;j<lines.length;j++){
    const line=lines[j],count=words(line);
    const matched=historicalEcho?normalizeEcho(line)===excerpt:issue.examples.includes(line);
    if(!matched||count<10||count>28||/\d/.test(line)||names.some(name=>line.toLowerCase().includes(String(name).toLowerCase())))continue;
    // Historical excerpts do not carry the original name list. Refuse
    // capitalized entities inside the sentence as an additional factual guard.
    if(historicalEcho&&/\b[A-Z][A-Za-z]+\b/.test(line.trim().slice(1)))continue;
    // Do not remove a substantive claim or a whole paragraph. Only the
    // generic rhetorical sentence caught by the original comparison.
    // Reject direct claims of events, injuries, transactions, results or advice.
    if(/\b(?:injur\w*|traded|claimed|waived|signed|released|scored|won|lost|beat|project\w*|rank\w*|start(?:ed|ing)?\s+[A-Z]|bench(?:ed|ing)?\s+[A-Z])\b/.test(line))continue;
    if(lines.length<2||total-count<300||sectionWords-count<floor)continue;
    const replacement=lines.filter((_,k)=>k!==j).join(' ');
    if(section.kind==='sentiment'&&replacement.length<50)continue;
    if(eligible++<skip)continue;
    section.paragraphs[i]=replacement;
    article.paragraphs=article.sections.flatMap(x=>x.paragraphs||[]);
    return true;
   }
  }
 }
 return false;
}

// A scheduled retry explores a fresh bounded variation bank every half hour.
// Preserve the established bank as the first pass; vary only after exhaustion.
export function inquirerCandidateSalts(attempt=0){
 const first=[5,0,1,2,3,4,6,7,8,9,10,11,12,13,14,15];
 const bank=Number(attempt);
 if(!Number.isSafeInteger(bank)||bank<0||bank>63)throw Error('Invalid editorial retry bank');
 return bank===0?first:first.map(x=>x+16*bank);
}
export function selectEditorialEdition({rawInquirer,rawOverview,season,week,previous,historical=[],retryBank=0}){
 const classification=inquirerWeekClassification(week,season);
 let best=null,passing=null;
 const selectedSalts=process.env.FLEECED_INQUIRER_DIAGNOSE_SALT?
  [Number(process.env.FLEECED_INQUIRER_DIAGNOSE_SALT)]:inquirerCandidateSalts(retryBank);
 for(const salt of selectedSalts){
  const drafted=applyInquirerEditorialV31({season,week,rawInquirer,rawOverview,
   previousEdition:previous,previousEditions:historical,weekClassification:classification,variationSalt:salt});
  const edition={available:true,published_locked:true,season,week,
   week_classification:classification,broadcast_version:17,inquirer_version:FORWARD_INQUIRER_VERSION,
   editorial_revision:FORWARD_EDITORIAL_REVISION,
   editorial_generation:{engine:'v31-forward',variation_salt:salt,previous_week:week-1,
     quality_metrics:{}},
   teams:drafted.inquirer.teams,reporters:drafted.inquirer.reporters,
   league_overview:drafted.leagueOverview};
  restoreWeeklyPlayoffDesk(edition);
  const completedMarketDesks=completeVerifiedMarketDesk(edition);
  finishSystemicInquirerCopy(edition);
  pruneRepeatedFanRhetoric(edition,[previous,...historical]);
  let verdict=verifyEditorialEdition(edition,previous,historical);
  if(!verdict.ok){
   // Try repairs on a detached copy; retain original when any check fails.
   for(let skip=0;skip<6;skip++){
    const repaired=structuredClone(edition);
    if(!repairIsolatedCopyForward(repaired,verdict,{skip}))break;
    const checked=verifyEditorialEdition(repaired,previous,historical);
    console.info('github-inquirer-local-copy-repair',JSON.stringify({season,week,salt,skip,admitted:checked.ok}));
    if(checked.ok){edition.teams=repaired.teams;verdict=checked;break}
   }
  }
  edition.editorial_generation.quality_metrics=verdict.quality.metrics||{};
  const score=(verdict.quality.issues?.length||0)*4+(verdict.audit.issues?.length||0)+(verdict.independent.issues?.length||0)*8;
  console.info('github-inquirer-editorial-candidate',JSON.stringify({
   season,week,salt,admitted:verdict.ok,quality:verdict.quality.ok,
   audit:verdict.audit.ok,independent:verdict.independent.ok,
   deep_issues:verdict.quality.issues?.length||0,basic_issues:verdict.audit.issues?.length||0,
   independent_issues:verdict.independent.issue_count||0,completed_market_desks:completedMarketDesks
  }));
  if(!verdict.ok||process.env.FLEECED_INQUIRER_DIAGNOSE_SALT){
   console.info('github-inquirer-copy-issue-details',JSON.stringify({
    season,week,salt,
    deep:(verdict.quality.issues||[]).slice(0,14).map(x=>({
     id:x.id,phrase:String(x.phrase||'').slice(0,140),
     sentence:String(x.sentence||'').slice(0,180),
     examples:x.examples?.slice?.(0,5),teams:x.teams,
     count:x.count,excerpt:String(x.excerpt||'').slice(0,180)})),
    basic:(verdict.audit.issues||[]).slice(0,5),
    independent:(verdict.independent.issues||[]).slice(0,5),
    canonical:verdict.canonical?.issues||[],voice:verdict.voiceIssues||[],standings:verdict.standingsIssues||[],recap:verdict.recapArchitectureIssues||[]
   }));
  }
  if(!best||score<best.score)best={edition,verdict,score};
  if(verdict.ok){
   if(!passing||score<passing.score)passing={edition,verdict,score};
   if(!verdict.quality.metrics?.minor_repetition_warning)break;
  }
 }
 return passing||best;
}
function statusFor(edition,verdict){
 const issues=[...(verdict?.quality?.issues||[]),...(verdict?.audit?.issues||[]),...(verdict?.independent?.issues||[]),
  ...(verdict?.canonical?.issues||[]).map(message=>({id:'canonical-reader-contract',message})),
  ...(verdict?.voiceIssues||[]),...(verdict?.standingsIssues||[]),...(verdict?.recapArchitectureIssues||[])];
 return{season:Number(edition?.season),week:Number(edition?.week),editorial_revision:FORWARD_EDITORIAL_REVISION,
  state:verdict?.ok?'completed':'editorial-hold',published:false,admitted:!!verdict?.ok,
  issue_count:issues.length,
  issue_counts:Object.fromEntries([...new Set(issues.map(x=>String(x?.id||x?.code||'unknown')))]
   .map(code=>[code,issues.filter(x=>String(x?.id||x?.code||'unknown')===code).length])),
  issue_codes:issues.slice(0,24).map(x=>String(x?.id||x?.code||'unknown'))};
}
export async function verifyForwardPublicationLedger(index,archiveRoot){
 if(index?.schema_version!==1||!Array.isArray(index.reports))
  throw Error('Invalid forward publication index');
 const seen=new Set();
 for(const row of index.reports){
  const week=Number(row.week);
  const expected='forward/2026/week-'+pad(week)+'.json';
  if(Number(row.season)!==2026||!Number.isInteger(week)||week<10||week>17||
     seen.has(week)||row.path!==expected||Number(row.team_count)!==32||
     !/^[a-f0-9]{64}$/.test(String(row.sha256||'')))
   throw Error('Invalid forward publication ledger entry for Week '+week);
  seen.add(week);
  let raw;
  try{raw=await fs.readFile(path.join(archiveRoot,expected))}
  catch(error){if(error.code==='ENOENT')throw Error('Forward published Week '+week+' missing despite index');throw error}
  if(digest(raw)!==row.sha256)
   throw Error('Forward published Week '+week+' failed SHA-256 integrity check');
  let edition;
  try{edition=JSON.parse(raw.toString('utf8'))}
  catch{throw Error('Forward published Week '+week+' is not valid JSON')}
  if(Number(edition.season)!==2026||Number(edition.week)!==week||
     edition.available!==true||edition.published_locked!==true||
     !Array.isArray(edition.teams)||edition.teams.length!==32||
     new Set(edition.teams.map(t=>String(t.roster_id))).size!==32||
     !edition.league_overview?.headline)
   throw Error('Forward published Week '+week+' fails edition contract');
 }
 const weeks=[...seen].sort((a,b)=>a-b);
 if(weeks.some((week,i)=>week!==i+10))
  throw Error('Forward publication index has missing or out-of-order weeks');
 return weeks.length;
}
// The immutable publication ledger, not a remembered last attempt, drives
// each scheduled run. A retry must select the same missing week; a successful
// publication must advance to the next week only when the clock says it is due.
export function inquirerPublicationPlan({season,current,index}){
 if(season!==2026||!Number.isInteger(current)||current<1||current>18)
  throw Error('Unverified Inquirer season/week clock');
 const finalWeek=Math.min(17,current-1);
 if(finalWeek<10)return{state:'not-ready',season,week:null,finalized_through:finalWeek};
 if(index?.schema_version!==1||!Array.isArray(index.reports))throw Error('Invalid publication index');
 const weeks=index.reports.map(r=>Number(r.week)).sort((a,b)=>a-b);
 if(weeks.some((w,i)=>w!==10+i||w>17)||index.reports.some(r=>Number(r.season)!==season))
  throw Error('Nonsequential publication ledger');
 const week=10+weeks.length;
 if(week>finalWeek)return{state:'up-to-date',season,through_week:week-1,finalized_through:finalWeek};
 return{state:'due',season,week,finalized_through:finalWeek,missing_weeks:finalWeek-week+1};
}
// Exact owner-reviewed preview issue, accepted 2026-12-03. Never regenerate
// this one-time backlog edition or bypass normal admission on promotion.
export const APPROVED_WEEK12_DIGEST='6e3a01b348e2d2c3b43b705714e890cc5ec2618a193635a2b6df8a2a9e561b23';
const APPROVED_WEEK12_ROOT='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/inquirer-preview-661/inquirer-archive/';
export function validateApprovedWeek12Bytes(raw,previewIndex,productionIndex){
 const rel='forward/2026/week-12.json';
 if(productionIndex?.schema_version!==1||productionIndex.reports?.length!==2||
    productionIndex.reports.some((r,i)=>Number(r.week)!==10+i||Number(r.season)!==2026))
  throw Error('Approved Week 12 requires exact Week 10–11 predecessors');
 if(previewIndex?.schema_version!==1||previewIndex.reports?.length!==3||
    !productionIndex.reports.every((r,i)=>JSON.stringify(r)===JSON.stringify(previewIndex.reports[i])))
  throw Error('Approved Week 12 preview predecessor ledger differs from production');
 const row=previewIndex.reports[2];
 if(row.season!==2026||row.week!==12||row.path!==rel||row.team_count!==32||
    row.sha256!==APPROVED_WEEK12_DIGEST||digest(raw)!==APPROVED_WEEK12_DIGEST)
  throw Error('Approved Week 12 digest or ledger mismatch; do not regenerate');
 const edition=JSON.parse(Buffer.from(raw).toString('utf8'));
 if(edition.generated_at!==row.generated_at||edition.editorial_revision!==row.editorial_revision||
    edition.editorial_generation?.publication_mode!=='audited-deterministic-v31'||
    !inspectCanonicalArchive(edition,2026,12).ok)
  throw Error('Approved Week 12 does not satisfy the canonical archive contract');
 return {edition,row};
}
async function stageApprovedWeek12({archiveRoot,index,previous,historical,fetcher}){
 const previewIndex=await req(APPROVED_WEEK12_ROOT+'forward/index.json',fetcher);
 const response=await fetcher(APPROVED_WEEK12_ROOT+'forward/2026/week-12.json',{cache:'no-store',signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw Error('Approved Week 12 preview archive unavailable: HTTP '+response.status);
 const raw=Buffer.from(await response.arrayBuffer());
 const {edition,row}=validateApprovedWeek12Bytes(raw,previewIndex,index);
 const verdict=verifyEditorialEdition(edition,previous,historical);
 const resultStatus=statusFor(edition,verdict);
 if(!verdict.ok)return{...resultStatus,stage:'approved-week12-admission',reason:'Approved manuscript failed current admission; no published file or index changed'};
 const next={...index,reports:[...index.reports,row]};
 const file=path.join(archiveRoot,row.path);
 const ledger=path.join(archiveRoot,'forward/index.json');
 await fs.mkdir(path.dirname(file),{recursive:true});
 await fs.writeFile(file,raw,{flag:'wx'});
 try{
  await verifyForwardPublicationLedger(next,archiveRoot);
  await fs.writeFile(ledger,JSON.stringify(next,null,2)+'\n');
 }catch(error){
  await fs.unlink(file);
  throw error;
 }
 return{...resultStatus,stage:'staged',sha256:row.sha256,path:row.path,generated_at:row.generated_at,approved_preview_preserved:true};
}

// Fixed 2026 league playoff calendar; no effect on other seasons or weeks.
export function playoffPublicationDue({season,week,now=new Date()}){
 if(season!==2026||week<14||week>17)return true;
 if(!Number.isInteger(week)||!Number.isFinite(now.getTime()))throw Error('Invalid playoff publication clock');
 // Weeks 14–17 finish before the following Thursdays (Eastern Standard Time).
 // Explicit dates avoid moving the gate if the NFL schedule changes weekdays.
 const gates={14:'2026-12-17T11:00:00Z',15:'2026-12-24T11:00:00Z',16:'2026-12-31T11:00:00Z',17:'2027-01-07T11:00:00Z'};
 return now.getTime()>=Date.parse(gates[week]);
}

export async function runGithubInquirerPublisher({archiveRoot,fetcher=fetch,now=new Date(),retryBank=0}={}){
 if(!archiveRoot)throw Error('Required GitHub archive worktree path missing');
 const read=async(file)=>JSON.parse(await fs.readFile(path.join(archiveRoot,file),'utf8'));
 const state=await req(API+'/state/nfl',fetcher),league=await req(API+'/league/'+LEAGUE_ID,fetcher);
 const season=Number(league.season),current=Number(state.week),finalWeek=Math.min(17,current-1);
 if(Number.isInteger(season)&&season!==2026)throw Error('Inquirer league season changed; archive namespace migration required before publishing '+season);
 if(Number(state.season)&&Number(state.season)!==season)throw Error('Sleeper NFL season and league season mismatch');
 if(!Number.isInteger(current)||current<1||current>18||season!==2026)
  throw Error('Unverified Inquirer season/week clock');
 if(finalWeek<10)return{state:'not-ready',season,week:null,finalized_through:finalWeek};
 const previousManifest=await read('manifest.json');
 if(previousManifest?.schema_version!==1||previousManifest?.season!==2026||previousManifest?.entries?.length!==7)
  throw Error('Immutable original GitHub archive is not the expected verified Weeks 3-9 catalog');
 // Verify the ORIGINAL bytes, not a regenerated substitute or modified JSON.
 // Nothing in this workflow may revise the accepted historical originals.
 for(const [i,entry] of previousManifest.entries.entries()){
  const w=i+3,expected='2026/week-'+pad(w)+'.json';
  if(Number(entry.week)!==w||entry.path!==expected||!/^[a-f0-9]{64}$/.test(entry.sha256||''))
   throw Error('Protected original manifest entry is invalid for Week '+w);
  const raw=await fs.readFile(path.join(archiveRoot,expected));
  if(digest(raw)!==entry.sha256)throw Error('Protected original Week '+w+' archive differs from approved SHA-256');
 }
 const indexPath='forward/index.json';
 const index=await read(indexPath).catch(error=>{if(error.code==='ENOENT')return{schema_version:1,reports:[]};throw error});
 if(index.schema_version!==1||!Array.isArray(index.reports))throw Error('Invalid forward publication index');
 // A ledger entry does not prove a newspaper exists. Verify every published
 // forward issue before calculating the next week, or an orphaned index could
 // silently skip an issue forever.
 await verifyForwardPublicationLedger(index,archiveRoot);
 const plan=inquirerPublicationPlan({season,current,index});
 if(plan.state!=='due')return plan;
 const week=plan.week;
 if(!playoffPublicationDue({season,week,now}))return{state:'scheduled-hold',season,week,reason:'Playoff edition scheduled for Thursday 6 AM Eastern',stage:'playoff-publication-clock'};
 console.info('github-inquirer-backlog',JSON.stringify({season,first_unpublished_week:week,finalized_through:plan.finalized_through,missing_weeks:plan.missing_weeks}));
 // The forward index binds the exact previous issue. An old orphan file
 // must never override the canonical predecessor for Week 11 onward.
 const previous=await read((week===10?'2026/':'forward/2026/')+'week-'+pad(week-1)+'.json');
 if(previous.available!==true||previous.published_locked!==true||Number(previous.week)!==week-1)
  throw Error('Previous immutable GitHub edition not verified for Week '+week);
 const previousEditorial=Number(previous.week)===9?correctWeekNineReaderEdition(previous):previous;
 if(season===2026&&week===12){
  const historical=[];
  for(let w=8;w<=10;w++)historical.push(await read(w<=9?'2026/week-'+pad(w)+'.json':'forward/2026/week-'+pad(w)+'.json'));
  return stageApprovedWeek12({archiveRoot,index,previous:previousEditorial,historical,fetcher});
 }
 console.info('github-inquirer-source',{season,week,completed_state_week:current,archive:'SHA-256 protected'});
 const [matchups,rosters,users,players,nextMatchups,transactions]=await Promise.all([
  req(API+'/league/'+LEAGUE_ID+'/matchups/'+week,fetcher),req(API+'/league/'+LEAGUE_ID+'/rosters',fetcher),
  req(API+'/league/'+LEAGUE_ID+'/users',fetcher),req(API+'/players/nfl',fetcher),
  req(API+'/league/'+LEAGUE_ID+'/matchups/'+(week+1),fetcher).catch(()=>[]),
  req(API+'/league/'+LEAGUE_ID+'/transactions/'+week,fetcher)
 ]);
 if(week<=13&&!completeMatchups(matchups))return{state:'not-ready',season,week,reason:'Sleeper scoring incomplete',stage:'completed-matchups'};
 if(week>=14&&(!Array.isArray(matchups)||matchups.length!==32||new Set(matchups.map(m=>String(m.roster_id))).size!==32))return{state:'not-ready',season,week,reason:'Postseason roster coverage incomplete',stage:'completed-matchups'};
 if(week<13&&opponentMap(nextMatchups).size!==32)return{state:'not-ready',season,week,reason:'Next-week Sleeper matchup schedule incomplete',stage:'next-matchups'};
 const history=await Promise.all(Array.from({length:Math.min(13,week)},(_,i)=>i+1).map(async w=>
  [w,w===week?matchups:await req(API+'/league/'+LEAGUE_ID+'/matchups/'+w,fetcher)]));
 if(history.some(([,rows])=>!completeMatchups(rows)))return{state:'not-ready',season,week,reason:'Prior completed matchup history incomplete',stage:'historical-matchups'};
 const seen={};for(const [w,rows] of history)if(completeMatchups(rows))for(const m of rows){
  const id=String(m.roster_id);if(!seen[id])seen[id]={wins:0,losses:0};
  const oid=opponentMap(rows).get(id),o=rows.find(x=>String(x.roster_id)===oid);
  if(Number(m.points)>Number(o.points))seen[id].wins++;else if(Number(m.points)<Number(o.points))seen[id].losses++;
 }
 if(matchups.some(m=>{const r=rosters.find(x=>String(x.roster_id)===String(m.roster_id)),rec=seen[String(m.roster_id)];return !r||!rec||
  Number(r.settings?.wins||0)<rec.wins||Number(r.settings?.losses||0)<rec.losses;}))
  return{state:'not-ready',season,week,reason:'Sleeper roster standings not finalized',stage:'standings'};
 const statHistory=Object.fromEntries(await Promise.all(Array.from({length:week},(_,i)=>i+1).map(async w=>
  [w,await req(API+'/stats/nfl/regular/'+season+'/'+w,fetcher)])));
 if(!Array.isArray(transactions))throw Error('Invalid completed-week transactions payload');
 if(Object.values(statHistory).some(rows=>!rows||typeof rows!=='object'||!Object.keys(rows).length))
  return{state:'not-ready',season,week,reason:'Historical weekly statistics incomplete',stage:'weekly-statistics'};
 const projectionEvidence=await completedWeekProjections({season,week,scoring:league.scoring_settings||{},matchups,fetchJson:url=>req(url,fetcher)});
 console.info('github-inquirer-projection-evidence',JSON.stringify({season,week,...projectionEvidence.diagnostics}));
 if(!projectionEvidence.diagnostics.required||projectionEvidence.diagnostics.missing.length)
  return{state:'not-ready',season,week,reason:'Unverified starter projection coverage',stage:'weekly-projections'};
 const historical=[];
 for(let w=Math.max(3,week-4);w<=week-2;w++)historical.push(await read(w<=9?'2026/week-'+pad(w)+'.json':'forward/2026/week-'+pad(w)+'.json'));
 console.info('github-inquirer-finalized-matchups',{season,week,teams:matchups.length,stat_weeks:Object.keys(statHistory).length});
 let championship=null;
 if(week>=14){
  const bracket=week===14?[]:await req(API+'/league/'+LEAGUE_ID+'/winners_bracket',fetcher);
  const wildcard=week===14?matchups:await req(API+'/league/'+LEAGUE_ID+'/matchups/14',fetcher);
  const conferenceById=Object.fromEntries(rosters.map(r=>[String(r.roster_id),String(league.metadata?.['division_'+r.settings?.division]||'').trim().toUpperCase().split(/\s+/)[0]]));
  // The commissioner-arranged Sleeper schedule certifies the first seeds.
  // Record validates the bye pair; points-for is NOT a playoff tiebreaker here.
  const regular=leagueContext(history,rosters);
  let byePair;
  try{byePair=scheduledWildcardByePair({rosters,conferenceById,wildcardMatchups:wildcard,regular});}
  catch(error){return{state:'not-ready',season,week,reason:String(error?.message||error),stage:'championship-bracket'};}
  const completedRoundMatchups=Object.fromEntries(await Promise.all(Array.from({length:Math.max(0,week-15)},(_,i)=>i+15).map(async w=>[w,await req(API+'/league/'+LEAGUE_ID+'/matchups/'+w,fetcher)])));
  championship=championshipContext({week,bracket,rosters,conferenceById,matchups,wildcardMatchups:wildcard,byePair,completedRoundMatchups});
  console.info('github-inquirer-championship-evidence',JSON.stringify({week,byePair,championship_games:[...championship.verifiedPairs.entries()].length/2,champion:championship.champion,runner:championship.runner}));
 }
 const market=await archivedMarketForWeek(season,week,fetcher);
 const teams=buildSourceTeams({league,week,matchups,rosters,users,players,previousEdition:previousEditorial,
  history,nextMatchups,transactions,market,projectionEvidence,championship});
 const rawInquirer=buildInquirerWeek({season,week,teams,players,weeklyStats:statHistory[week],
  weeklyStatHistory:statHistory,historicalSeasonStats:{},historicalSeasonYear:season-1,
  scoringSettings:league.scoring_settings||{},scoreFn:score,weekClassification:inquirerWeekClassification(week,season),playerValues:market.playerValues});
 const rawOverview=buildLeagueOverview({season,week,teams:rawInquirer.teams,players,
  transactions,canonicalTrades:canonicalCompletedTrades(transactions,teams,season,week),
  weekClassification:inquirerWeekClassification(week,season),
  valueHistoryMeta:{source:market.source,baseline:market.baseline,latest:market.latest,period:market.period}});
 const chosen=selectEditorialEdition({rawInquirer,rawOverview,season,week,previous:previousEditorial,historical,retryBank});
 const {edition,verdict}=chosen;const resultStatus=statusFor(edition,verdict);
 if(!verdict.ok)return{...resultStatus,stage:'editorial-admission',reason:'Editorial admission held; no published file or index changed'};
 edition.generated_at=now.toISOString();
 edition.editorial_generation.publication_mode='audited-deterministic-v31';
 const contents=JSON.stringify(edition),sha256=digest(contents);
 const rel='forward/2026/week-'+pad(week)+'.json';
 await fs.mkdir(path.dirname(path.join(archiveRoot,rel)),{recursive:true});
 await fs.writeFile(path.join(archiveRoot,rel),contents,{flag:'wx'});
 index.reports.push({season,week,path:rel,sha256,generated_at:edition.generated_at,
  editorial_revision:FORWARD_EDITORIAL_REVISION,team_count:32});
 index.reports.sort((a,b)=>Number(a.season)-Number(b.season)||Number(a.week)-Number(b.week));
 await fs.mkdir(path.dirname(path.join(archiveRoot,indexPath)),{recursive:true});
 await fs.writeFile(path.join(archiveRoot,indexPath),JSON.stringify(index,null,2)+'\n');
 return{...resultStatus,stage:'staged',sha256,path:rel,generated_at:edition.generated_at};
}
const isCli=process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1]);
if(isCli){
 const root=process.env.INQUIRER_GITHUB_ARCHIVE_ROOT||process.argv[2];
 try{
  const result=await runGithubInquirerPublisher({archiveRoot:root,retryBank:Number(process.env.INQUIRER_EDITORIAL_RETRY_BANK||0)});
  console.log('github-inquirer-publication '+JSON.stringify(result));
  if(result.state==='editorial-hold')process.exitCode=2;
  // A due week must not be reported as successfully published when a source
  // is still incomplete. The next half-hour schedule retries automatically.
  if(result.state==='not-ready'&&Number.isInteger(result.week))process.exitCode=3;
 }catch(error){console.error('github-inquirer-publisher failed:',String(error?.stack||error));process.exitCode=1}
}
