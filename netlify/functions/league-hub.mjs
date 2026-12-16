import {AWARD_RECORDS_PATH,mergeDraftRecords,mergeAwardPeriods,verifiedAwardRecords} from './lib/award-records-durable.mjs';
import {rejectArchiveWrite,readBoundedJson} from './lib/public-release-authorization.mjs';
import {inquirerMarketCutoff,editionAvailability} from './lib/inquirer-market-window.mjs';
import {verifiedLeaguePlayoffWeek} from './lib/league-hub-verified-playoff-week.mjs';
import {completedLeagueWeekView} from './lib/league-completed-week.mjs';
import {completedWeekProjections} from './lib/league-week-projections.mjs';
import {selectHotSeat,supplementCompletedHotSeat,repairMissingHotSeats} from './lib/league-hot-seat.mjs';
import {mergeAwardHighs,verifiedDurableAwardHighRecords,verifiedCanonicalHighRecords} from './lib/league-all-time-highs.mjs';
import {mergeCompletedWeeklyAwardStats} from './lib/weekly-award-stats-merge.mjs';
import valueHistoryHandler from './value-history.mjs';
// Forward drafts must be reviewed as written; synthetic scoreboard sentence repair is retired.
import {inspectEditionBeforePublication,editorialApprovalMatches,editorialCopyDigest,deterministicInquirerAdmission,isReadOnlyEditorialPreview,inspectPreviousWeekEditorialReuse} from './inquirer-publication-guard.mjs';
import { getStore } from '@netlify/blobs';
import {auditIndependentInquirerCopy} from './lib/inquirer-independent-copy-audit.mjs';
import {loadMida,attachMida} from './inquirer-context-v22.mjs';
import {INQUIRER_VERSION,publicReporters,buildInquirerWeek,buildLeagueOverview,inquirerWeekClassification,INQUIRER_PLAYOFF_START_WEEK,INQUIRER_FINAL_WEEK} from './inquirer-reporters.mjs';
import week1Preload2026 from './inquirer-week1-2026-preload.mjs';
import week2Preload2026 from './inquirer-week2-2026-preload.mjs';
import {fetchBestSeason} from './history-fetch.mjs';
import {applyInquirerEditorialV31,evaluateInquirerEditionQuality,FORWARD_INQUIRER_VERSION,FORWARD_EDITORIAL_REVISION} from './inquirer-editorial-v31.mjs';
import {inspectCanonicalArchive} from './lib/inquirer-legacy-history.mjs';
import {recoveredInquirerCatalog,recoveredInquirerEdition} from './lib/inquirer-github-archive.mjs';
import {githubPublishedInquirerIndex,githubPublishedInquirerEdition} from './lib/inquirer-github-published.mjs';
import {correctWeekNineReaderEdition} from './lib/inquirer-week09-editorial-correction.mjs';
import {addWeekTenEditorialHumor} from './lib/inquirer-week10-humor-addendum.mjs';
import {privatePreviewStoreName,isVerifiedPrivatePreviewPredecessor} from './lib/inquirer-preview-diagnostics.mjs';

const LEAGUE='1316867686394769408';
const API='https://api.sleeper.app/v1';
const WEEKLY_AWARDS_STATS_ARCHIVE='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/sleeper-data/data/sleeper';
const reviewedReaderEdition=edition=>addWeekTenEditorialHumor(correctWeekNineReaderEdition(edition));
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const fetchJson=async url=>{const r=await fetch(url,{headers:{accept:'application/json','user-agent':'Fleeced-League-Hub/2.0'},cache:'no-store'});if(!r.ok)throw new Error(`Sleeper ${r.status}`);return r.json()};
const store=()=>getStore('fleeced-league-hub',{consistency:'strong'});
const MANAGER_CACHE_VERSION=15;
const VERIFIED_HISTORICAL_MANAGER_ASSIGNMENTS={
  2025:{
    '8':{user_id:'1114044533941133312',sleeper_id:'ryanpuccino',source:'sleeper-data audit: 2024 roster continuity + 2025 roster-8 activity'},
    '14':{user_id:'1118978561446207488',sleeper_id:'TyScally',source:'sleeper-data audit: 2024 roster continuity + 2025 roster-14 activity'},
    '26':{user_id:'736949448093097984',sleeper_id:'ImQuinning',source:'sleeper-data audit: 2024 roster continuity + 2025 roster-26 activity'}
  }
};
const BROADCAST_VERSION=17;
const INQUIRER_EDITORIAL_REVISION=14;
const PRELOADED_BROADCASTS=new Map([['2026|1',week1Preload2026],['2026|2',week2Preload2026]]);
const preloadedBroadcast=(season,week)=>PRELOADED_BROADCASTS.get(String(Number(season))+'|'+String(Number(week)))||null;
function preloadedReporterEntries(reporterId){
 const rows=[];
 for(const p of PRELOADED_BROADCASTS.values()){
  if(!Array.isArray(p?.teams)||!p.teams.length)continue;
  const season=Number(p.season),week=Number(p.week),broadcastKey='preloaded:'+season+':'+week;
  for(const team of p.teams){
   const article=team?.inquirer_article;if(article?.reporter?.id!==reporterId)continue;
   rows.push({season,week,roster_id:String(team.roster_id),team_name:String(team.team_name||''),manager_name:String(team.manager_name||''),headline:String(article.headline||''),byline:String(article.byline||''),captured_at:String(p.generated_at||''),broadcast_key:broadcastKey,article_key:broadcastKey+':'+String(team.roster_id),inquirer_version:Number(p.inquirer_version)||INQUIRER_VERSION,editorial_revision:Number(p.editorial_revision)||0,preloaded:true});
  }
  if(p?.league_overview)rows.push({season,week,roster_id:'__league__',team_name:'Weekly Recap',manager_name:'Co-authored by all four desks',headline:String(p.league_overview.headline||'Fleeced! Weekly Recap'),byline:String(p.league_overview.byline||''),captured_at:String(p.generated_at||''),broadcast_key:broadcastKey,article_key:broadcastKey+':league',inquirer_version:Number(p.inquirer_version)||INQUIRER_VERSION,editorial_revision:Number(p.editorial_revision)||0,preloaded:true});
 }
 return rows;
}
function mergeArchiveEntries(primary,extra){
 const rows=Array.isArray(primary)?primary.slice():[],seen=new Set(rows.map(x=>[x.season,x.week,x.roster_id].join('|')));
 for(const x of extra||[]){const k=[x.season,x.week,x.roster_id].join('|');if(!seen.has(k)){rows.push(x);seen.add(k)}}
 rows.sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week)||String(a.team_name||'').localeCompare(String(b.team_name||'')));
 return rows;
}
const score=(stats,scoring)=>{if(!stats)return null;let n=0,used=false;for(const [k,w] of Object.entries(scoring||{})){const raw=stats[k]??(String(k).startsWith('idp_')?stats[String(k).slice(4)]:undefined),v=Number(raw),m=Number(w);if(Number.isFinite(v)&&Number.isFinite(m)){n+=v*m;used=true}}return used?Number(n.toFixed(2)):null};
function projectionRows(raw){if(Array.isArray(raw))return raw;if(Array.isArray(raw?.players))return raw.players;if(raw&&typeof raw==='object')return Object.values(raw);return[]}
async function projections(season,week,scoring){
  const urls=[`https://api.sleeper.app/projections/nfl/${season}/${week}?season_type=regular`,`https://api.sleeper.com/projections/nfl/${season}/${week}?season_type=regular`];
  for(const u of urls)try{const raw=await fetchJson(u),map={};for(const r of projectionRows(raw)){const id=String(r?.player_id||r?.player?.player_id||'');if(!id)continue;const s=r?.stats||r?.projection||r;const custom=score(s,scoring),fallback=Number(r?.pts_ppr??s?.pts_ppr??r?.fantasy_points);map[id]=Number.isFinite(custom)?custom:(Number.isFinite(fallback)?fallback:null)}if(Object.keys(map).length)return map}catch{}
  return{};
}
function txByRoster(rows){const out={};for(const tx of rows||[]){const touched=new Set([...(tx?.roster_ids||[]).map(String),...Object.values(tx?.adds||{}).map(String),...Object.values(tx?.drops||{}).map(String)]);for(const id of touched){if(!out[id])out[id]=[];out[id].push({id:String(tx?.transaction_id||''),type:String(tx?.type||'transaction'),status:String(tx?.status||''),adds:Object.keys(tx?.adds||{}).filter(p=>String(tx.adds[p])===id),drops:Object.keys(tx?.drops||{}).filter(p=>String(tx.drops[p])===id),created:Number(tx?.status_updated||tx?.created)||null})}}return out}
function tradeAcquisitionHistory(trades,rosterId,currentPlayerIds,playerName){
 const rid=String(rosterId),current=new Set((currentPlayerIds||[]).map(String)),seen=new Set(),out=[];
 const ordered=(trades||[]).slice().sort((a,b)=>String(b?.created||'').localeCompare(String(a?.created||'')));
 for(const tr of ordered){
  const side=(tr?.sides||[]).find(s=>String(s?.roster_id)===rid);if(!side)continue;
  const other=(tr?.sides||[]).filter(s=>String(s?.roster_id)!==rid),counterparts=(tr?.roster_ids||[]).map(String).filter(x=>x!==rid).map(x=>String(tr?.team_names?.[x]||('Roster '+x)));
  const outgoing=other.flatMap(s=>s?.player_ids||[]).map(String),outgoingPicks=other.reduce((n,s)=>n+(s?.picks||[]).length,0);
  for(const raw of side.player_ids||[]){
   const id=String(raw);if(!current.has(id)||seen.has(id))continue;seen.add(id);
   out.push({player_id:id,player_name:playerName(id),trade_id:String(tr?.id||''),created:tr?.created||null,season:Number(tr?.season)||null,week:Number(tr?.week)||null,counterpart_names:counterparts,outgoing_player_ids:outgoing,outgoing_player_names:outgoing.map(playerName),incoming_pick_count:(side?.picks||[]).length,outgoing_pick_count:outgoingPicks});
  }
 }
 return out;
}
function normalizeTeamCode(v){const s=String(v||'').trim().toUpperCase();return({JAC:'JAX',WAS:'WSH',LA:'LAR',LAR:'LAR',LV:'LV',OAK:'LV',SD:'LAC',STL:'LAR'}[s]||s)}
async function nflWeekSchedule(season,week){
 const w=Number(week);if(!Number.isFinite(w)||w<1||w>18)return{ok:false,week:w,teams:[],games:0,source:'unavailable'};
 try{
  const url=`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${season}&seasontype=2&week=${w}`,raw=await fetch(url,{headers:{accept:'application/json','user-agent':'Fleeced-Inquirer-Schedule/1.0'},cache:'no-store'});if(!raw.ok)throw Error('schedule '+raw.status);
  const payload=await raw.json(),events=Array.isArray(payload?.events)?payload.events:[],teams=[...new Set(events.flatMap(e=>(e?.competitions?.[0]?.competitors||[]).map(x=>normalizeTeamCode(x?.team?.abbreviation)).filter(Boolean)))];
  return{ok:events.length>0,week:w,teams,games:events.length,game_starts:events.map(e=>e.date).filter(Boolean),source:'ESPN NFL scoreboard schedule'};
 }catch(e){return{ok:false,week:w,teams:[],games:0,source:'unavailable',error:String(e?.message||e)}}
}
// Calling the handler inside the same Netlify function avoids SSO's external HTTP 401 gate.
// The handler uses this site's own Blob context and existing server-side read contract.
async function internalHistory(origin,query,previewReadOnly=false){
 try{
  // A preview calls the same local handler as production, using an explicit
  // side-effect-free GET path: no external SSO request and no Blob scrubs.
  const url=new URL(origin+'/.netlify/functions/value-history?'+query);
  if(previewReadOnly)url.searchParams.set('readonly_preview','1');
  const r=await valueHistoryHandler(new Request(url));
  if(!r.ok)throw Error('value-history '+r.status);
  return await r.json();
 }catch(e){console.warn('inquirer-canonical-history',String(e?.message||e));return{error:String(e?.message||e)}}
}

function injuryLabel(meta){
 const injury=String(meta?.injury_status||'').trim(),status=String(meta?.status||'').trim();
 if(injury)return injury;
 if(/^(IR|PUP|Out|Suspended|NFI)$/i.test(status))return status;
 return'';
}
const OFFENSE_POSITIONS=new Set(['QB','RB','FB','WR','TE','K']);
const IDP_POSITIONS=new Set(['DL','DE','DT','LB','DB','CB','S']);
function starterSlotsForLeague(league){
 return (league?.roster_positions||[]).map(x=>String(x||'').toUpperCase()).filter(x=>x&&!['BN','IR','TAXI'].includes(x));
}
function slotAcceptsPosition(slot,position){
 const s=String(slot||'').toUpperCase(),p=String(position||'').toUpperCase();
 if(!s||!p)return false;
 if(s===p)return true;
 if(s==='FLEX')return ['RB','WR','TE'].includes(p);
 if(s==='REC_FLEX')return ['WR','TE'].includes(p);
 if(s==='WRRB_FLEX')return ['WR','RB'].includes(p);
 if(s==='SUPER_FLEX'||s==='OP')return ['QB','RB','WR','TE'].includes(p);
 if(s==='DL')return ['DL','DE','DT'].includes(p);
 if(s==='DB')return ['DB','CB','S'].includes(p);
 if(s==='IDP_FLEX'||s==='IDP')return IDP_POSITIONS.has(p);
 if(s==='DEF')return p==='DEF';
 if(OFFENSE_POSITIONS.has(s))return p===s;
 if(IDP_POSITIONS.has(s))return p===s;
 return false;
}
function bestEligibleLineupMiss(starters,bench){
 let best=null;
 for(const starter of starters||[]){
  for(const reserve of bench||[]){
   if(!slotAcceptsPosition(starter?.lineup_slot,reserve?.position))continue;
   const gap=Number(reserve?.points)-Number(starter?.points);
   if(!Number.isFinite(gap)||gap<=0)continue;
   if(!best||gap>best.gap)best={slot:String(starter.lineup_slot||''),gap,starter,reserve};
  }
 }
 return best;
}

function rosterAvailability(playerIds,starterIds,players,nextSchedule){
 const starters=new Set((starterIds||[]).map(String)),scheduled=new Set((nextSchedule?.teams||[]).map(normalizeTeamCode)),bye=[],injuries=[];
 for(const rawId of playerIds||[]){
  const id=String(rawId),p=players?.[id]||{},team=normalizeTeamCode(p?.team),name=String(p?.full_name||((p?.first_name||'')+' '+(p?.last_name||'')).trim()||id),position=String(p?.position||p?.fantasy_positions?.[0]||'FLEX'),starter=starters.has(id),injury=injuryLabel(p);
  if(nextSchedule?.ok&&team&&team!=='FA'&&!scheduled.has(team))bye.push({id,name,position,nfl_team:team,current_starter:starter});
  if(injury)injuries.push({id,name,position,nfl_team:team||'FA',designation:injury,current_starter:starter});
 }
 const sorter=(a,b)=>Number(b.current_starter)-Number(a.current_starter)||a.position.localeCompare(b.position)||a.name.localeCompare(b.name);
 bye.sort(sorter);injuries.sort(sorter);
 return{schedule_verified:!!nextSchedule?.ok,schedule_source:nextSchedule?.source||'unavailable',next_nfl_week:Number(nextSchedule?.week)||null,bye_players:bye,bye_current_starters:bye.filter(x=>x.current_starter),injury_players:injuries,injury_current_starters:injuries.filter(x=>x.current_starter)};
}

function sleeperDivisionName(league,division){
 const d=String(division??'').trim();return d?String(league?.metadata?.['division_'+d]||'').trim():'';
}
function sleeperConference(league,division){
 const name=sleeperDivisionName(league,division).toUpperCase();
 if(name.startsWith('AFC'))return'AFC';
 if(name.startsWith('NFC'))return'NFC';
 return'';
}
function matchupComplete(rows){if(!Array.isArray(rows)||!rows.length)return false;const groups=new Map();for(const m of rows){const k=String(m?.matchup_id??'');if(!k)return false;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}return [...groups.values()].every(pair=>pair.length===2&&pair.every(m=>Number.isFinite(Number(m?.points))&&m?.players_points&&Object.keys(m.players_points).length>0))}
function matchupGroups(rows){const groups=new Map();for(const m of rows||[]){const k=String(m?.matchup_id??'');if(!k)continue;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}return groups}
function resolvedBracketRoster(v){if(v==null||typeof v==='object')return'';const s=String(v).trim();return s&&s!=='0'&&s!=='null'&&s!=='undefined'?s:''}
function playoffRoundNumber(week,playoffStart=INQUIRER_PLAYOFF_START_WEEK){return Math.max(1,Number(week)-Number(playoffStart||INQUIRER_PLAYOFF_START_WEEK)+1)}
function playoffRoundName(week,conference=''){return inquirerWeekClassification(Number(week),new Date().getFullYear(),conference)?.round||('Week '+week+' Playoffs')}
function playoffRoundComplete(bracket,week){
 const round=playoffRoundNumber(week),nodes=(bracket||[]).filter(x=>Number(x?.r)===round);
 return nodes.length>0&&nodes.every(x=>resolvedBracketRoster(x?.w)&&resolvedBracketRoster(x?.l));
}
async function regularWeekAppliedToRosterRecords(week,rows,knownRosters=null){
 const rosters=knownRosters||await fetchJson(`${API}/league/${LEAGUE}/rosters`).catch(()=>[]),
  prior=week>1?await Promise.all(Array.from({length:Math.min(13,week-1)},(_,i)=>fetchJson(`${API}/league/${LEAGUE}/matchups/${i+1}`).catch(()=>[]))):[],record={};
 const tally=source=>{for(const pair of matchupGroups(source).values())if(pair.length===2){const[a,b]=pair,ai=String(a.roster_id),bi=String(b.roster_id);record[ai]??={wins:0,losses:0};record[bi]??={wins:0,losses:0};if(Number(a.points)>Number(b.points)){record[ai].wins++;record[bi].losses++}else if(Number(b.points)>Number(a.points)){record[bi].wins++;record[ai].losses++}}};
 for(const p of prior)tally(p);tally(rows);
 return{applied:rows.every(m=>{const r=rosters.find(x=>String(x.roster_id)===String(m.roster_id)),x=record[String(m.roster_id)];return r&&x&&Number(r?.settings?.wins||0)>=x.wins&&Number(r?.settings?.losses||0)>=x.losses}),rosters,prior};
}
async function completedPublicationWeek(week,{league=null,rosters=null,completedThrough=null}={}){
 const rows=await fetchJson(`${API}/league/${LEAGUE}/matchups/${week}`).catch(()=>[]);
 if(Number(week)<INQUIRER_PLAYOFF_START_WEEK){
  if(!matchupComplete(rows))return{complete:false,rows,reason:'player scoring is not complete'};
  const check=await regularWeekAppliedToRosterRecords(Number(week),rows,rosters);
  return{complete:check.applied,rows,rosters:check.rosters,prior:check.prior,reason:check.applied?'complete':'Sleeper has not applied the completed result to roster records'};
 }
 try{
  const [lg,rs,nfl,wild,bracket]=await Promise.all([
   league||fetchJson(`${API}/league/${LEAGUE}`),
   rosters||fetchJson(`${API}/league/${LEAGUE}/rosters`),
   completedThrough==null?fetchJson(`${API}/state/nfl`):null,
   Number(week)===14?rows:fetchJson(`${API}/league/${LEAGUE}/matchups/14`),
   Number(week)===14?[]:fetchJson(`${API}/league/${LEAGUE}/winners_bracket`)
  ]);
  if(nfl&&Number(nfl.season)!==Number(lg.season))throw Error('Season mismatch');
  const prior=await Promise.all(Array.from({length:13},(_,i)=>fetchJson(`${API}/league/${LEAGUE}/matchups/${i+1}`)));
  if(prior.some(r=>!verifiedManagerMatchupWeek(r)))throw Error('Incomplete regular season evidence');
  const regular=leagueSeasonContext(Object.fromEntries(prior.map((r,i)=>[i+1,r])),rs,13,lg);
  const conferenceById=Object.fromEntries(rs.map(r=>[String(r.roster_id),sleeperConference(lg,r.settings?.division)]));
  const championship=verifiedLeaguePlayoffWeek({week:Number(week),completedThrough:completedThrough??Number(nfl.week)-1,rosters:rs,conferenceById,regular,matchups:rows,wildcardMatchups:wild,bracket});
  return{complete:true,rows,bracket,championship,reason:'complete'};
 }catch(error){return{complete:false,rows,reason:String(error?.message||error)}}
}
function raceSort(a,b,context){
 const ca=context[String(a.roster_id)]||{},cb=context[String(b.roster_id)]||{},ar=ca.record||{},br=cb.record||{},
  ap=(ca.recent_games||[]).reduce((n,g)=>n+(Number(g.points)||0),0),bp=(cb.recent_games||[]).reduce((n,g)=>n+(Number(g.points)||0),0);
 return Number(br.wins||0)-Number(ar.wins||0)||Number(ar.losses||0)-Number(br.losses||0)||Number(br.ties||0)-Number(ar.ties||0)||bp-ap||Number(a.roster_id)-Number(b.roster_id);
}
function annotateConferencePlayoffRace(teams,context,league){
 const total=Math.max(0,Number(league?.settings?.playoff_teams)||0),slots=Math.max(1,Math.floor(total/2));
 for(const conf of ['AFC','NFC']){
  const rows=(teams||[]).filter(t=>String(t.conference||'').toUpperCase()===conf).slice().sort((a,b)=>raceSort(a,b,context));
  if(!rows.length)continue;
  const confRank=new Map(rows.map((t,i)=>[String(t.roster_id),i+1])),leaders=[];
  for(const division of [...new Set(rows.map(t=>String(t.division??'')).filter(Boolean))]){
   const group=rows.filter(t=>String(t.division??'')===division).slice().sort((a,b)=>raceSort(a,b,context));if(group[0])leaders.push(group[0]);
  }
  leaders.sort((a,b)=>raceSort(a,b,context));
  const leaderIds=new Set(leaders.map(t=>String(t.roster_id))),rest=rows.filter(t=>!leaderIds.has(String(t.roster_id))).sort((a,b)=>raceSort(a,b,context)),
   seeds=[...leaders,...rest],seedById=new Map(seeds.map((t,i)=>[String(t.roster_id),i+1]));
  for(const t of rows){
   const id=String(t.roster_id),ctx=context[id];if(!ctx)continue;
   const seed=seedById.get(id)||null,inside=Number.isFinite(seed)?seed<=slots:null;
   Object.assign(ctx,{conference:conf,conference_rank:confRank.get(id)||null,conference_size:rows.length,playoff_seed:seed,playoff_teams_per_conference:slots,division_leader:leaderIds.has(id),automatic_division_berth:leaderIds.has(id),inside_playoff_line:inside,spots_from_playoff_line:seed==null?null:seed-slots});
  }
 }
 return context;
}
function playoffField(bracket){
 const round1=(bracket||[]).filter(x=>Number(x?.r)===1),ids=new Set();
 for(const n of round1)for(const raw of [n?.t1,n?.t2,n?.w,n?.l]){const id=resolvedBracketRoster(raw);if(id)ids.add(id)}
 return ids;
}
function playoffBracketRosters(bracket){
 const ids=new Set();for(const n of bracket||[])for(const raw of [n?.t1,n?.t2,n?.w,n?.l]){const id=resolvedBracketRoster(raw);if(id)ids.add(id)}return ids;
}
function playoffRoundRosters(bracket,week,playoffStart=INQUIRER_PLAYOFF_START_WEEK){
 const round=playoffRoundNumber(week,playoffStart),ids=new Set();for(const n of bracket||[]){if(Number(n?.r)!==round)continue;for(const raw of [n?.t1,n?.t2,n?.w,n?.l]){const id=resolvedBracketRoster(raw);if(id)ids.add(id)}}return ids;
}
function playoffPairKey(a,b){const ids=[String(a||''),String(b||'')].filter(Boolean).sort();return ids.length===2?ids.join('|'):''}
function playoffRoundPairs(bracket,week,playoffStart=INQUIRER_PLAYOFF_START_WEEK){
 const round=playoffRoundNumber(week,playoffStart),pairs=new Set();for(const n of bracket||[]){if(Number(n?.r)!==round)continue;const winner=resolvedBracketRoster(n?.w),loser=resolvedBracketRoster(n?.l),a=winner||resolvedBracketRoster(n?.t1),b=loser||resolvedBracketRoster(n?.t2),key=playoffPairKey(a,b);if(key)pairs.add(key)}return pairs;
}
function managerPlayoffRoundLabel(week,conference=''){
 const w=Number(week),conf=/^(AFC|NFC)$/i.test(String(conference||''))?String(conference).toUpperCase():'';
 if(w===17)return'Super Bowl';
 const name={14:'Wild Card',15:'Divisional',16:'Championship'}[w]||'Playoffs';
 return(conf||'NFC/AFC')+' '+name;
}
function buildPlayoffContexts(teams,matchupsByWeek,bracket,week){
 const field=playoffField(bracket),eliminated=new Map(),advancedThis=new Set(),eliminatedThis=new Set(),round=playoffRoundNumber(week);
 for(const n of bracket||[]){
  const r=Number(n?.r),w=resolvedBracketRoster(n?.w),l=resolvedBracketRoster(n?.l);if(!r||r>round)continue;
  const resolvedWeek=INQUIRER_PLAYOFF_START_WEEK+r-1;
  if(l&&!eliminated.has(l))eliminated.set(l,resolvedWeek);
  if(r===round&&w)advancedThis.add(w);
  if(r===round&&l)eliminatedThis.add(l);
 }
 const championship=(bracket||[]).find(x=>Number(x?.p)===1)||((bracket||[]).filter(x=>Number(x?.r)===4).at(-1)||null),
  champion=Number(week)>=INQUIRER_FINAL_WEEK?resolvedBracketRoster(championship?.w):'',runner=Number(week)>=INQUIRER_FINAL_WEEK?resolvedBracketRoster(championship?.l):'';
 const nextRound=Number(week)<INQUIRER_FINAL_WEEK?inquirerWeekClassification(Number(week)+1,new Date().getFullYear())?.round:null,out={};
 for(const t of teams||[]){
  const id=String(t.roster_id),elim=eliminated.get(id)||null;
  out[id]={made_playoffs:field.has(id),alive:field.has(id)&&!elim,eliminated:!!elim,eliminated_week:elim,eliminated_this_week:eliminatedThis.has(id),advanced_this_week:advancedThis.has(id)&&!eliminatedThis.has(id),champion:!!(champion&&id===champion),runner_up:!!(runner&&id===runner),current_round:inquirerWeekClassification(Number(week),new Date().getFullYear(),t.conference)?.round||null,next_round:Number(week)<INQUIRER_FINAL_WEEK?inquirerWeekClassification(Number(week)+1,new Date().getFullYear(),t.conference)?.round:null};
 }
 return out;
}
function opponentMap(matchups){const groups=new Map(),out={};for(const m of matchups||[]){const k=String(m?.matchup_id??'');if(!k)continue;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}for(const rows of groups.values())if(rows.length===2){out[String(rows[0].roster_id)]=String(rows[1].roster_id);out[String(rows[1].roster_id)]=String(rows[0].roster_id)}return out}
function leagueSeasonContext(matchupsByWeek,rosters,week,league){
 const gamesByRoster={};
 for(const [weekKey,rows] of Object.entries(matchupsByWeek||{})){
  const sourceWeek=Number(weekKey),snapshotWeek=Number(week||0);if(Number.isFinite(sourceWeek)&&sourceWeek>snapshotWeek)continue;
  const groups=new Map();
  for(const m of rows||[]){const k=String(m?.matchup_id??'');if(!k)continue;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}
  for(const pair of groups.values())if(pair.length===2){
   const[a,b]=pair,ap=Number(a?.points),bp=Number(b?.points);if(!Number.isFinite(ap)||!Number.isFinite(bp))continue;
   for(const [m,o,p,op] of [[a,b,ap,bp],[b,a,bp,ap]]){
    const id=String(m.roster_id),result=p>op?'W':p<op?'L':'T';
    (gamesByRoster[id]||(gamesByRoster[id]=[])).push({week:Number(weekKey),points:p,opponent_points:op,result,opponent_roster_id:String(o.roster_id)});
   }
  }
 }
 for(const rows of Object.values(gamesByRoster))rows.sort((a,b)=>a.week-b.week);
 const standingRows=(rosters||[]).map(r=>{
  const roster_id=String(r.roster_id),games=gamesByRoster[roster_id]||[],
   wins=games.filter(g=>g.result==='W').length,losses=games.filter(g=>g.result==='L').length,ties=games.filter(g=>g.result==='T').length,
   fpts=games.reduce((n,g)=>n+(Number(g.points)||0),0);
  return{roster_id,wins,losses,ties,fpts};
 }).sort((a,b)=>b.wins-a.wins||a.losses-b.losses||b.ties-a.ties||b.fpts-a.fpts||Number(a.roster_id)-Number(b.roster_id));
 const rankById=new Map(standingRows.map((x,i)=>[x.roster_id,i+1])),playoffTeams=Math.max(0,Number(league?.settings?.playoff_teams)||0),
  playoffWeek=INQUIRER_PLAYOFF_START_WEEK,out={};
 for(const row of standingRows){
  const games=gamesByRoster[row.roster_id]||[],recent=games.slice(-5),last=games[games.length-1],streakType=last?.result||'',streak=streakType?(()=>{let n=0;for(let i=games.length-1;i>=0&&games[i].result===streakType;i--)n++;return n})():0,
   avgRecent=recent.length?recent.reduce((n,g)=>n+g.points,0)/recent.length:null,prior=games.slice(Math.max(0,games.length-10),Math.max(0,games.length-5)),avgPrior=prior.length?prior.reduce((n,g)=>n+g.points,0)/prior.length:null,
   rank=rankById.get(row.roster_id)||null,inside=playoffTeams>0&&rank!=null?rank<=playoffTeams:null,gamesUntilPlayoffs=Math.max(0,playoffWeek-Number(week||0));
  out[row.roster_id]={record:{wins:row.wins,losses:row.losses,ties:row.ties},standings_rank:rank,league_size:standingRows.length,playoff_teams:playoffTeams,playoff_week_start:playoffWeek,games_until_playoffs:gamesUntilPlayoffs,inside_playoff_line:inside,spots_from_playoff_line:playoffTeams>0&&rank!=null?rank-playoffTeams:null,streak:{type:streakType,length:streak},recent_games:recent,recent_avg_points:avgRecent,prior_five_avg_points:avgPrior,season_context_available:games.length>0,snapshot_through_week:Number(week||0)};
 }
 return out;
}

async function syncReporterArchives(s,result,broadcastKey){
 const reporters=result?.reporters||publicReporters(),teams=result?.teams||[];
 await Promise.all(reporters.map(async reporter=>{
  const key='inquirer/reporters/'+reporter.id+'/index.json',old=await s.get(key,{type:'json'}),rows=Array.isArray(old?.articles)?old.articles:[];
  const seen=new Map(rows.map((x,i)=>[[x.season,x.week,x.roster_id].join('|'),i]));
  const teamEntries=await Promise.all(teams.filter(t=>t?.inquirer_article?.reporter?.id===reporter.id).map(async team=>{
   const article=team.inquirer_article,k=[result.season,result.week,team.roster_id].join('|'),articleKey='inquirer/reporters/'+reporter.id+'/articles/'+result.season+'/week-'+String(result.week).padStart(2,'0')+'-roster-'+String(team.roster_id).padStart(2,'0')+'.json';
   const stored=await s.get(articleKey,{type:'json'});
   if(!stored?.headline)await s.setJSON(articleKey,{...article,editorial_revision:result.editorial_revision,team_name:String(team.team_name||''),manager_name:String(team.manager_name||''),captured_at:String(result.generated_at||new Date().toISOString()),published_locked:true});
   const locked=stored?.headline?stored:article;
   return{k,entry:{season:Number(result.season),week:Number(result.week),roster_id:String(team.roster_id),team_name:String(stored?.team_name||team.team_name||''),manager_name:String(stored?.manager_name||team.manager_name||''),headline:String(locked?.headline||''),byline:String(locked?.byline||''),captured_at:String(stored?.captured_at||result.generated_at||new Date().toISOString()),broadcast_key:broadcastKey,article_key:articleKey,inquirer_version:Number(stored?.inquirer_version||result.inquirer_version),editorial_revision:Number(stored?.editorial_revision||result.editorial_revision),published_locked:true}};
  }));
  for(const {k,entry} of teamEntries){
   if(!seen.has(k)){rows.push(entry);seen.set(k,rows.length-1)}
  }
  if(result?.league_overview){
   const k=[result.season,result.week,'__league__'].join('|'),articleKey='inquirer/league-overview/'+result.season+'/week-'+String(result.week).padStart(2,'0')+'.json',entry={season:Number(result.season),week:Number(result.week),roster_id:'__league__',team_name:'Weekly Recap',manager_name:'Co-authored by all four desks',headline:String(result.league_overview.headline||'Fleeced! Weekly Recap'),byline:String(result.league_overview.byline||''),captured_at:String(result.generated_at||new Date().toISOString()),broadcast_key:broadcastKey,article_key:articleKey,inquirer_version:result.inquirer_version,editorial_revision:result.editorial_revision};
   if(!seen.has(k)){rows.push({...entry,published_locked:true});seen.set(k,rows.length-1)}
  }
  rows.sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week)||String(a.team_name).localeCompare(String(b.team_name)));
  await s.setJSON(key,{schema_version:1,reporter,articles:rows});
 }));
 await s.setJSON('inquirer/reporters/index.json',{schema_version:1,inquirer_version:result.inquirer_version,reporters});
}
// Broadcast JSON is immutable and written first. The final index is its
// commit marker. If a function died after the broadcast write, safely repair
// its derived reporter/overview records BEFORE admitting later weeks.
// The broadcast index alone does not prove all reporter/recap records survived.
// Scan only the four small reporter indexes and one recap for existing editions;
// never rewrite a locked broadcast just to repair a derived record.
export async function ensureLockedEditionIndexed(s,edition,key,{commitIndex=true}={}){
 const idx=await s.get('broadcasts/index.json',{type:'json'});
 if(idx!==null&&!Array.isArray(idx))throw Error('Invalid broadcast index; refusing to overwrite it');
 const rows=idx||[],season=Number(edition.season),week=Number(edition.week);
 const committed=rows.some(x=>Number(x.season)===season&&Number(x.week)===week);
 const reporters=edition?.reporters||publicReporters(),teams=edition?.teams||[];
 const overviewKey='inquirer/league-overview/'+season+'/week-'+String(week).padStart(2,'0')+'.json';
 if(committed){
  const [indices,overview]=await Promise.all([
   Promise.all(reporters.map(r=>s.get('inquirer/reporters/'+r.id+'/index.json',{type:'json'}))),
   s.get(overviewKey,{type:'json'})
  ]);
  const complete=indices.every((index,i)=>{
   const expected=teams.filter(t=>t?.inquirer_article?.reporter?.id===reporters[i].id);
   if(!Array.isArray(index?.articles))return false;
   return expected.every(team=>index.articles.some(entry=>
    Number(entry?.season)===season&&Number(entry?.week)===week&&
    String(entry?.roster_id)===String(team.roster_id)&&
    String(entry?.article_key||'').length>0));
  })&&!!overview?.headline;
  if(complete)return false;
 }
 await syncReporterArchives(s,edition,key);
 if(edition.league_overview){
  const old=await s.get(overviewKey,{type:'json'});
  if(!old?.headline)await s.setJSON(overviewKey,{...edition.league_overview,editorial_revision:edition.editorial_revision,captured_at:edition.generated_at,published_locked:true});
 }
 if(!committed&&commitIndex){
  const next=[...rows,{type:'week',season,week,key,captured_at:edition.generated_at}]
   .sort((a,b)=>Number(a.season)-Number(b.season)||Number(a.week)-Number(b.week));
  await s.setJSON('broadcasts/index.json',next);
 }
 return true;
}
async function reporterArchive(id){
 const reporter=publicReporters().find(x=>x.id===String(id||''));if(!reporter)return{error:'reporter not found'};
 const s=store(),j=await s.get('inquirer/reporters/'+reporter.id+'/index.json',{type:'json'}).catch(()=>null),articles=mergeArchiveEntries(Array.isArray(j?.articles)?j.articles:[],preloadedReporterEntries(reporter.id));
 return{schema_version:1,reporter,articles};
}
async function reporterDirectory(){return{schema_version:1,inquirer_version:INQUIRER_VERSION,reporters:publicReporters()}}

// Historical archives are immutable source material. A corrupt or half-written
// edition must never be silently promoted to "published" or overwritten.
export function isLockedInquirerEdition(edition,season,week){
 // Read original history exactly as it was saved. Only original 2026 Weeks
 // 3/4 may lack the later lock field, and even then the canonical editorial
 // structure must verify. Never relabel the raw legacy object as "locked".
 return inspectCanonicalArchive(edition,season,week).ok;
}

export async function weeklyReport(req){
 // Deploy previews share site-wide Netlify Blobs with production. Never let a
 // preview recompute or publish articles, awards, or historical archive keys.
 const context=String(globalThis.Netlify?.env?.get?.('CONTEXT')||process.env.CONTEXT||'');
 const previewReadOnly=isReadOnlyEditorialPreview(req.url,context);
 // A preview may render a requested draft in memory; no preview invocation
 // is allowed to write any shared Blob, editorial stage, or archive entry.
 if(previewReadOnly&&!new URL(req.url).searchParams.has('preview_editorial'))
  return{available:false,published_locked:false,reason:'Preview is read-only. Use preview_editorial=1 for a non-publishing draft.'};
 // Only the authenticated scheduled background publisher must finish a
 // week's accepted newspaper AND its matching awards before progressing to
 // the next week. Read-only reader/previews never acquire this extra gate.
 const enforceFeatureContinuity=req.method==='POST'&&
  !!req.headers?.get?.('x-fleeced-queue-key');
 const [league,nfl]=await Promise.all([fetchJson(`${API}/league/${LEAGUE}`),fetchJson(`${API}/state/nfl`)]);
 const season=Number(league?.season||nfl?.season),currentWeek=Number(nfl?.week)||1,origin=new URL(req.url).origin,s=store(),
  cappedWeek=Math.min(INQUIRER_FINAL_WEEK,Math.max(1,currentWeek));
 let awardedWeeks=null;
 if(enforceFeatureContinuity){
  let saved;
  try{saved=await s.get('awards/weekly.json',{type:'json'})}
  catch(error){return{available:false,published_locked:false,season,week:null,
   reason:'Cannot verify already published weekly features. Publisher held.'}}
  awardedWeeks=new Map((Array.isArray(saved?.records)?saved.records:Array.isArray(saved)?saved:[])
   .map(row=>[Number(row.season)+'|'+Number(row.week),row]));
 }
 // Publish sequentially. A missing older edition is generated before a newer one so every article has the immediately
 // previous locked edition available for continuity and copy-forward checks. Preloaded Week 1/2 editions count as published.
 let week=null,latestPublished=null;
 // Only a numbered, protected Deploy Preview may read its own verified
 // manuscript as the immediately preceding week's editorial reference.
 // These reads never promote anything to a public locked archive.
 const query=new URL(req.url),requestedRaw=query.searchParams.get('preview_week'),
   requested=Number(requestedRaw),privateStoreName=previewReadOnly?privatePreviewStoreName(req.url):null;
 let privatePredecessor;
 const getPrivatePredecessor=async w=>{
  if(!privateStoreName||requestedRaw===null||!Number.isInteger(requested)||
     requested!==w+1||w<7)return null;
  if(privatePredecessor!==undefined)return privatePredecessor;
  privatePredecessor=null;
  try{
   const key=season+'/week-'+String(w).padStart(2,'0')+
     '/editorial-r'+FORWARD_EDITORIAL_REVISION+'/edition.json';
   const draft=await getStore({name:privateStoreName,consistency:'strong'}).get(key,{type:'json'});
   if(isVerifiedPrivatePreviewPredecessor(draft,season,w))
    privatePredecessor=draft;
  }catch(error){console.warn('private-preview-predecessor-unavailable',w,String(error?.message||error))}
  return privatePredecessor;
 };
 for(let w=1;w<=cappedWeek;w++){
  const preload=preloadedBroadcast(season,w);
  if(preload){latestPublished=preload;continue}
  const key=`broadcasts/${season}/week-${String(w).padStart(2,'0')}.json`;
  let stored;
  try{stored=await s.get(key,{type:'json'})}
  catch(error){return{available:false,published_locked:false,season,week:w,
   reason:'Could not verify the locked Week '+w+' archive. Holding to protect published history.'}}
  if(stored!==null&&stored!==undefined){
   if(!isLockedInquirerEdition(stored,season,w))
    return{available:false,published_locked:false,season,week:w,
     reason:'Stored Week '+w+' is incomplete or not explicitly locked. Refusing to overwrite historical content.'};
   if(!previewReadOnly)await ensureLockedEditionIndexed(s,stored,key);
   if(enforceFeatureContinuity&&(season>2026||(season===2026&&w>=5))){
    const award=awardedWeeks.get(season+'|'+w);
    if(!isTrustedWeeklyAwardCache(award,season,w)){
     // Replay the existing accepted edition to the background awards job;
     // do not generate next week's columns until this week's features are
     // complete. The immutable newspaper itself is never regenerated.
     return stored;
    }
   }
   latestPublished=stored;continue;
  }
  // Permit only the exact audited private draft immediately before the
  // requested week. Do not skip an older unpublished or corrupt edition.
  if(previewReadOnly&&await getPrivatePredecessor(w)){
   latestPublished=privatePredecessor;continue;
  }
  week=w;break;
 }
 if(!week)return latestPublished||{available:false,season,week:null,reason:'No completed Fleeced! Inquirer edition is available yet.'};
 // A private editorial draft must be the requested or current completed week.
 // A newly provisioned Netlify site with only Week 1/2 preloads must never
 // silently label a Week 3 backfill as the Week 5 (or later) manuscript.
 // Production retains its sequential historical publication path unchanged.
 if(previewReadOnly){
  if(requestedRaw!==null&&(!Number.isInteger(requested)||requested<1||requested>INQUIRER_FINAL_WEEK))
   return{available:false,season,week,preview_only:true,published_locked:false,reason:'Invalid editorial preview week'};
  const targetWeek=requestedRaw!==null?requested:Math.max(1,cappedWeek-1);
  if(week!==targetWeek)return{available:false,season,week,requested_week:targetWeek,preview_only:true,published_locked:false,
   reason:'Cannot generate Week '+targetWeek+' editorial preview: Week '+week+' is the earliest missing locked archive. Restore prior published editions, including the approved Week 4 baseline, before auditing later weeks. No replacement article has been published.'};
 }
 // For read-only previews, the completion check and independent source reads
 // can safely overlap. Production starts these reads only after completion,
 // preserving the established scheduled-publication admission behavior.
 const historicalSeasonYear=season-1,nextNflWeek=week<INQUIRER_FINAL_WEEK?week+1:null;
 const loadHistorical=()=>fetchBestSeason(historicalSeasonYear).catch(()=>({stats:null,source:null,errors:['unavailable']}));
 const loadEnrichment=async()=>{
  const cutoff=week>=5?inquirerMarketCutoff(await nflWeekSchedule(season,week)):null;
  return Promise.all([
   week>=5&&!cutoff?Promise.resolve({teams:[],source:'edition market dates unavailable'}):internalHistory(origin,'team_net_all=1'+(cutoff?'&inquirer_as_of='+encodeURIComponent(cutoff):''),previewReadOnly),
   internalHistory(origin,'trades=1',previewReadOnly),
   nflWeekSchedule(season,nextNflWeek),
   internalHistory(origin,'market=1',previewReadOnly)
  ]);
 };
 const previewTasks=previewReadOnly?{historical:loadHistorical(),enrichment:loadEnrichment()}:null;
 const completion=await completedPublicationWeek(week);
 if(!completion.complete)return{available:false,season,week,waiting_for_week:week,reason:'The Fleeced! Inquirer is waiting for Sleeper to finalize Week '+week+': '+completion.reason+'.'};
 const key=`broadcasts/${season}/week-${String(week).padStart(2,'0')}.json`;
 const historicalSeasonPromise=previewTasks?.historical||loadHistorical();
 const enrichmentPromise=previewTasks?.enrichment||loadEnrichment();
 let previousStored=null;
 if(week>2){
  try{previousStored=await s.get(`broadcasts/${season}/week-${String(week-1).padStart(2,'0')}.json`,{type:'json'})}
  catch(error){return{available:false,published_locked:false,season,week,reason:'Previous locked edition cannot be read. Generation held.'}}
 }
 const previousBroadcast=previousStored||
  (previewReadOnly?await getPrivatePredecessor(week-1):null)||
  preloadedBroadcast(season,week-1);
 const previousTrusted=previousBroadcast&&(
  isLockedInquirerEdition(previousBroadcast,season,week-1)||
  (previewReadOnly&&previousBroadcast===privatePredecessor&&
   isVerifiedPrivatePreviewPredecessor(previousBroadcast,season,week-1)));
 if(week>1&&!previousTrusted)
  return{available:false,published_locked:false,season,week,reason:'Previous Week '+(week-1)+' is not a verified locked Inquirer edition or exact audited private preview predecessor. Historical newsroom continuity required.'};
 // An exact-copy approval is for the previously staged manuscript, not a
 // newly generated draft whose prose and digest may have changed. Only the
 // replacement site's first forward release needs this recovery path.
 const replacementSite=(globalThis.Netlify?.env?.get?.('SITE_ID')||process.env.SITE_ID||'')===
  '8776d155-bc7b-4dcd-bafc-3d70d3d51800'||
  new URL(req.url).hostname==='transcendent-manatee-2f0123.netlify.app';
 if(!previewReadOnly&&replacementSite&&season>=2026&&week>=5){
  const suffix=season+'/week-'+String(week).padStart(2,'0')+'.json';
  const approval=await s.get('inquirer/editorial-approvals/'+suffix,{type:'json'}).catch(()=>null);
  if(approval){
   const staged=await s.get('inquirer/editorial-staging/'+suffix,{type:'json'}).catch(()=>null);
   const reviewed=staged?.edition;
   const exact=reviewed&&Number(staged.season)===season&&Number(staged.week)===week&&
    reviewed.available===true&&reviewed?.teams?.length===32&&
    Number(reviewed.editorial_revision)===FORWARD_EDITORIAL_REVISION&&
    reviewed.editorial_generation?.engine==='v31-forward'&&
    staged.generation_quality?.ok===true&&
    staged.digest===editorialCopyDigest(reviewed)&&
    editorialApprovalMatches(reviewed,approval).approved===true;
   // A reviewed manuscript cannot change after approval. Recheck the
   // independent editorial and previous-week quality gates before writing.
   if(!exact||!inspectEditionBeforePublication(reviewed).ok||
      !evaluateInquirerEditionQuality(reviewed,previousBroadcast).ok)
    return{available:false,published_locked:false,season,week,review_required:true,
     reason:'Approved staged Inquirer edition failed exact-copy or editorial revalidation; publication held.'};
   const locked={...reviewed,published_locked:true,available:true};
   const created=await s.setJSON(key,locked,{onlyIfNew:true});
   if(!created?.modified)
    return{available:false,published_locked:false,season,week,
     reason:'Concurrent publication detected; refusing to replace an existing edition.'};
   await ensureLockedEditionIndexed(s,locked,key);
   return locked;
  }
 }
 let managerHistoryData=await s.get('managers/history-cache.json',{type:'json'}).catch(()=>null);
 if(previewReadOnly&&week>=5){
  // Reconstruct this edition's provenance in memory. No shared cache backfill,
  // and no later-week wins or scoring records may leak into a historic issue.
  const exact=Number(managerHistoryData?.scoring_history?.through_season)===season&&Number(managerHistoryData?.scoring_history?.through_week)===week;
  if(!exact||!managerHistoryData?.career?.length)
   managerHistoryData=await managerHistory({persist:false,snapshotSeason:season,snapshotWeek:week});
 }else if(!managerHistoryData?.career?.length){
  managerHistoryData=previewReadOnly?{career:[],current:[],assignments:[]}:await managerHistory().catch(()=>({career:[],current:[],assignments:[]}));
 }
 const [matchups,transactions,rosters,users,proj,players,nextMatchups,nextProj,weeklyStats,winnersBracket]=await Promise.all([
  Promise.resolve(completion.rows),fetchJson(`${API}/league/${LEAGUE}/transactions/${week}`).catch(()=>[]),
  completion.rosters?Promise.resolve(completion.rosters):fetchJson(`${API}/league/${LEAGUE}/rosters`),fetchJson(`${API}/league/${LEAGUE}/users`),projections(season,week,league?.scoring_settings||{}),
  fetchJson(`${API}/players/nfl`).catch(()=>({})),week<INQUIRER_FINAL_WEEK?fetchJson(`${API}/league/${LEAGUE}/matchups/${week+1}`).catch(()=>[]):Promise.resolve([]),
  week<INQUIRER_FINAL_WEEK?projections(season,week+1,league?.scoring_settings||{}):Promise.resolve({}),
  fetchJson(`${API}/stats/nfl/regular/${season}/${week}`).catch(()=>({})),
  week>=INQUIRER_PLAYOFF_START_WEEK?fetchJson(`${API}/league/${LEAGUE}/winners_bracket`).catch(()=>[]):Promise.resolve([])
 ]);
 const futureFantasyWeeks=Array.from({length:Math.min(3,Math.max(0,INQUIRER_FINAL_WEEK-week))},(_,i)=>week+i+1),futureFantasyMatchups=await Promise.all(futureFantasyWeeks.map(w=>w===week+1?Promise.resolve(nextMatchups):fetchJson(`${API}/league/${LEAGUE}/matchups/${w}`).catch(()=>[])));
 const [teamValueHistory,canonicalTrades,nextSchedule,playerMarket]=await enrichmentPromise;
 const historicalSeason=await historicalSeasonPromise;
 const matchupWeeks=Array.from({length:Math.max(1,week)},(_,i)=>i+1),statWeeks=Array.from({length:Math.max(1,week)},(_,i)=>i+1);
 const [seasonMatchupsRows,recentStatRows]=await Promise.all([
  Promise.all(matchupWeeks.map(w=>w===week?Promise.resolve(matchups):completion.prior?.[w-1]?Promise.resolve(completion.prior[w-1]):fetchJson(`${API}/league/${LEAGUE}/matchups/${w}`).catch(()=>[]))),
  Promise.all(statWeeks.map(w=>w===week?Promise.resolve(weeklyStats):fetchJson(`${API}/stats/nfl/regular/${season}/${w}`).catch(()=>({}))))
 ]);
 const matchupsByWeek=Object.fromEntries(matchupWeeks.map((w,i)=>[w,seasonMatchupsRows[i]||[]])),weeklyStatHistory=Object.fromEntries(statWeeks.map((w,i)=>[w,recentStatRows[i]||{}])),seasonContext=leagueSeasonContext(matchupsByWeek,rosters,week,league);
 const opp=opponentMap(matchups),nextOpp=opponentMap(nextMatchups),nextMatchupByRoster=new Map((nextMatchups||[]).map(m=>[String(m.roster_id),m])),futureOpponentMaps=new Map(futureFantasyWeeks.map((w,i)=>[w,opponentMap(futureFantasyMatchups[i]||[])])),tx=txByRoster(transactions),userById=new Map((users||[]).map(u=>[String(u.user_id),u])),rosterById=new Map((rosters||[]).map(r=>[String(r.roster_id),r])),careerByUser=new Map((managerHistoryData?.career||[]).map(x=>[String(x.user_id),x])),previousByRoster=new Map((previousBroadcast?.teams||[]).map(t=>[String(t.roster_id),t])),champNode=(winnersBracket||[]).find(x=>Number(x?.p)===1),currentChampionRoster=week===INQUIRER_FINAL_WEEK?String(champNode?.w||''):'';
 const pname=id=>String(players?.[id]?.full_name||players?.[id]?.first_name+' '+players?.[id]?.last_name||id).trim(),ppos=id=>String(players?.[id]?.position||'FLEX'),ptm=id=>String(players?.[id]?.team||'FA');
 const valueMoveByTeam=new Map((teamValueHistory?.teams||[]).map(x=>[String(x.team_id),x]));
 const lineupSlots=starterSlotsForLeague(league);
 const teams=(matchups||[]).map(m=>{
  const id=String(m.roster_id),oid=opp[id],o=(matchups||[]).find(x=>String(x.roster_id)===oid),r=rosterById.get(id),u=userById.get(String(r?.owner_id||''));
  const starters=(m.starters||[]).filter(x=>x&&x!=='0').map(String),rosterPlayers=(m.players||r?.players||[]).filter(x=>x&&x!=='0').map(String),points=m.players_points||{};
  const projected=starters.reduce((n,p)=>n+(Number(proj[p])||0),0),projectedKnown=starters.filter(p=>Number.isFinite(proj[p])).length,nextStarters=(nextMatchupByRoster.get(id)?.starters||starters).filter(x=>x&&x!=='0').map(String),nextProjectedKnown=nextStarters.filter(p=>Number.isFinite(nextProj[p])).length,nextProjected=nextProjectedKnown?nextStarters.reduce((n,p)=>n+(Number(nextProj[p])||0),0):null;
  const starterDetailsUnsorted=starters.map((p,i)=>({id:String(p),name:pname(p),position:ppos(p),nfl_team:ptm(p),lineup_slot:lineupSlots[i]||ppos(p),points:Number(points[p])||0,projected:Number(proj[p])||null}));
  const bench=rosterPlayers.filter(p=>!starters.includes(p)).map(p=>({id:String(p),name:pname(p),position:ppos(p),nfl_team:ptm(p),points:Number(points[p])||0,projected:Number(proj[p])||null}));
  const bestBench=bench.slice().sort((a,b)=>b.points-a.points)[0]||null,worstStarter=starterDetailsUnsorted.slice().sort((a,b)=>a.points-b.points)[0]||null;
  const starter_details=starterDetailsUnsorted.slice().sort((a,b)=>b.points-a.points),bestLineupMiss=bestEligibleLineupMiss(starterDetailsUnsorted,bench);
  const managerUserId=String(r?.owner_id||''),division=r?.settings?.division??null,divisionName=sleeperDivisionName(league,division),conference=sleeperConference(league,division),recentTrades=(canonicalTrades?.trades||[]).filter(tr=>Number(tr?.season)===season&&Number(tr?.week)<=week&&Number(tr?.week)>=Math.max(1,week-3)&&(tr?.roster_ids||[]).map(String).includes(id)),applicableTradeHistory=(canonicalTrades?.trades||[]).filter(tr=>Number(tr?.season)===season&&Number(tr?.week)===week&&(tr?.roster_ids||[]).map(String).includes(id)),previousTeam=previousByRoster.get(id),previousSentiment=previousTeam?.inquirer_article?.fan_sentiment||previousTeam?.inquirer_article?.facts?.fan_sentiment||null,tradeAcquisitions=tradeAcquisitionHistory(canonicalTrades?.trades||[],id,rosterPlayers,pname);
  const rosterSet=new Set(rosterPlayers),playerMoves=(teamValueHistory?.player_deltas||[]).filter(x=>rosterSet.has(String(x.player_id))).map(x=>({...x,player_name:pname(String(x.player_id))}));
  const value_history_player_movers={risers:playerMoves.filter(x=>Number(x.delta)>0).sort((a,b)=>Number(b.delta)-Number(a.delta)),fallers:playerMoves.filter(x=>Number(x.delta)<0).sort((a,b)=>Number(a.delta)-Number(b.delta))};
  const acquisitionByPlayer=new Map(tradeAcquisitions.map(x=>[String(x.player_id),x]));
  for(const p of starter_details){const a=acquisitionByPlayer.get(String(p.id));if(a)p.acquisition=a}
  return{roster_id:id,manager_user_id:managerUserId,manager_name:String(u?.display_name||u?.username||`Roster ${id}`),manager_career:careerByUser.get(managerUserId)||null,team_name:String(u?.metadata?.team_name||u?.display_name||`Roster ${id}`).trim(),division,division_name:divisionName,conference,opponent_roster_id:oid||null,next_opponent_roster_id:nextOpp[id]||null,points:Number(m.points)||0,opponent_points:Number(o?.points)||0,won:o?Number(m.points)>Number(o.points):null,projected:Number(projected.toFixed(2)),projection_coverage:projectedKnown,next_projected:Number.isFinite(nextProjected)?Number(nextProjected.toFixed(2)):null,next_projection_coverage:nextProjectedKnown,starter_count:starters.length,best_bench:bestBench,worst_starter:worstStarter,best_lineup_miss:bestLineupMiss,starter_details,roster_player_ids:rosterPlayers,transactions:tx[id]||[],trade_acquisitions:tradeAcquisitions,trade_history:applicableTradeHistory,recent_trade_count:recentTrades.length,current_week_trade_count:recentTrades.filter(tr=>Number(tr?.week)===week).length,previous_fan_sentiment:previousSentiment,current_season_champion:!!(currentChampionRoster&&currentChampionRoster===id),value_history_player_movers,value_history_week:valueMoveByTeam.get(id)||null,next_week_availability:week>=INQUIRER_FINAL_WEEK?{fantasy_season_complete:true,schedule_verified:false,next_nfl_week:null,bye_players:[],bye_current_starters:[],injury_players:[],injury_current_starters:[]}:editionAvailability(rosterAvailability(rosterPlayers,starters,players,nextSchedule),week,currentWeek)};
 });
 annotateConferencePlayoffRace(teams,seasonContext,league);
 const playoffContexts=week>=INQUIRER_PLAYOFF_START_WEEK?buildPlayoffContexts(teams,matchupsByWeek,winnersBracket,week):{};
 const byId=new Map(teams.map(t=>[String(t.roster_id),t])),teamName=id=>byId.get(String(id))?.team_name||null,contextFor=id=>{const base=seasonContext[String(id)]||null;if(!base)return null;return{...base,recent_games:(base.recent_games||[]).map(g=>({...g,opponent_name:teamName(g.opponent_roster_id)}))}},
  divisionContextFor=id=>{
   const target=byId.get(String(id));if(!target||target.division==null)return null;
   const rows=teams.filter(x=>String(x.division)===String(target.division)).map(x=>{const ctx=contextFor(x.roster_id)||{},rec=ctx.record||{},games=ctx.recent_games||[];return{roster_id:String(x.roster_id),team_name:x.team_name,wins:Number(rec.wins)||0,losses:Number(rec.losses)||0,ties:Number(rec.ties)||0,points_for:games.reduce((n,g)=>n+(Number(g.points)||0),0)}}).sort((a,b)=>b.wins-a.wins||a.losses-b.losses||b.ties-a.ties||b.points_for-a.points_for||Number(a.roster_id)-Number(b.roster_id));
   const idx=rows.findIndex(x=>x.roster_id===String(id)),me=rows[idx]||null,best=rows[0]||null;
   if(!me)return null;
   const compact=x=>({roster_id:x.roster_id,team_name:x.team_name,record:{wins:x.wins,losses:x.losses,ties:x.ties}});
   return{division_name:target.division_name||'the division',division_rank:idx+1,division_size:rows.length,record:{wins:me.wins,losses:me.losses,ties:me.ties},leaders:best?rows.filter(x=>x.wins===best.wins&&x.losses===best.losses&&x.ties===best.ties).map(compact):[],same_record_teams:rows.filter(x=>x.roster_id!==me.roster_id&&x.wins===me.wins&&x.losses===me.losses&&x.ties===me.ties).map(compact),ahead_teams:rows.slice(0,idx).map(compact),behind_teams:rows.slice(idx+1).map(compact),snapshot_through_week:Number(week||0)};
  },
  completeTeams=teams.map(t=>{const nextTeam=byId.get(String(t.next_opponent_roster_id)),playoff_context=playoffContexts[String(t.roster_id)]||null,upcoming_opponents=[...futureOpponentMaps.entries()].map(([futureWeek,map])=>{const rid=map[String(t.roster_id)];return rid?{week:futureWeek,roster_id:String(rid),team_name:teamName(rid),context:contextFor(rid),division_context:divisionContextFor(rid)}:null}).filter(Boolean);return{...t,playoff_context,opponent_name:teamName(t.opponent_roster_id),opponent_projected:byId.get(String(t.opponent_roster_id))?.projected??null,opponent_context:contextFor(t.opponent_roster_id),next_opponent_name:teamName(t.next_opponent_roster_id),next_opponent_projected:nextTeam?.next_projected??null,next_opponent_context:contextFor(t.next_opponent_roster_id),division_context:divisionContextFor(t.roster_id),next_opponent_division_context:divisionContextFor(t.next_opponent_roster_id),next_divisional:!!(nextTeam&&String(nextTeam.division)===String(t.division)),upcoming_opponents,division_results:teams.filter(x=>String(x.division)===String(t.division)&&x.roster_id!==t.roster_id).map(x=>({roster_id:x.roster_id,team_name:x.team_name,won:x.won,points:x.points,opponent_points:x.opponent_points,opponent_name:teamName(x.opponent_roster_id),record:contextFor(x.roster_id)?.record||null})),league_context:contextFor(t.roster_id)}}); 
 const midaTeams=attachMida(completeTeams,await loadMida()),midaById=new Map(midaTeams.map(t=>[String(t.roster_id),t.mida_outlook||null])),enrichedTeams=midaTeams.map(t=>({...t,next_opponent_mida:midaById.get(String(t.next_opponent_roster_id))||null,upcoming_opponents:(t.upcoming_opponents||[]).map(x=>({...x,mida:midaById.get(String(x.roster_id))||null}))}));
 const currentWeekTrades=(canonicalTrades?.trades||[]).filter(t=>Number(t?.season)===season&&Number(t?.week)===week),weekClassification=inquirerWeekClassification(week,season);
 const rawInquirer=buildInquirerWeek({season,week,playerValues:Object.fromEntries((playerMarket?.marketRows||[]).map(p=>[String(p.id),p.value])),teams:enrichedTeams,players,weeklyStats,weeklyStatHistory,historicalSeasonStats:historicalSeason?.stats||{},historicalSeasonYear,scoringSettings:league?.scoring_settings||{},scoreFn:score,weekClassification});
 const rawOverview=buildLeagueOverview({season,week,teams:rawInquirer.teams,players,transactions,canonicalTrades:currentWeekTrades,weekClassification,valueHistoryMeta:{period:teamValueHistory?.period||null,baseline:teamValueHistory?.baseline||null,latest:teamValueHistory?.latest||null,source:teamValueHistory?.source||null}});
 let inquirer=rawInquirer,leagueOverview=rawOverview,quality={ok:true,issues:[],metrics:{}},variationSalt=0;
 // Read-only multi-issue originality memory. Checking just last week's
 // manuscript lets a reusable joke recur every other Sunday. Search the
 // preceding four LOCKED editions, but do not rewrite any of them.
 const historicalEditorialMemory=[];
 if(week>=5){
  for(let oldWeek=Math.max(1,week-4);oldWeek<=week-2;oldWeek++){
   const archived=await broadcastStored(season,oldWeek).catch(()=>null);
   if(archived&&isLockedInquirerEdition(archived,season,oldWeek))
    historicalEditorialMemory.push(archived);
  }
 }
 if(week>=3){
  let accepted=null,best=null,bestSalt=0,bestQuality=null,bestScore=Infinity;
  // A deep-quality pass is not sufficient if the independent admission audit
  // still catches draft scaffolds or repeated newsroom phrases. Evaluate both
  // before selecting a candidate and search a larger deterministic salt space.
  // Preview and publication must execute the identical candidate search.
  // Otherwise a passing preview can conceal a different final manuscript.
  for(const salt of [5,0,1,2,3,4,6,7]){
   const drafted=applyInquirerEditorialV31({season,week,rawInquirer,rawOverview,previousEdition:previousBroadcast,previousEditions:historicalEditorialMemory,weekClassification,variationSalt:salt});
   const candidate={season,week,teams:drafted.inquirer.teams,league_overview:drafted.leagueOverview};
   const q=evaluateInquirerEditionQuality(candidate,previousBroadcast);
   const archivalReuse=historicalEditorialMemory.flatMap(old=>
    inspectPreviousWeekEditorialReuse(candidate,old).map(issue=>({...issue,source_week:Number(old.week)})));
   if(archivalReuse.length){q.issues.push(...archivalReuse);q.ok=false}
   const a=inspectEditionBeforePublication(candidate);
   const score=q.issues.length*4+a.issues.length;
   if(!best||score<bestScore){best=drafted;bestQuality=q;bestSalt=salt;bestScore=score}
   if(q.ok&&a.ok){
    // Warning-only copy remains publishable, but is never preferred over
    // independently acceptable copy without a repetition warning.
    if(!accepted){accepted=drafted;quality=q;variationSalt=salt}
    if(!q.metrics?.minor_repetition_warning) {
     accepted=drafted;quality=q;variationSalt=salt;break;
    }
   }
  }
  // A candidate with unresolved editorial issues is still valuable to review.
  // The publication guard below stages it with findings and never publishes it.
  // Never manufacture generic scoreboard sentences simply to make a test green.
  if(!accepted){accepted=best;quality=bestQuality;variationSalt=bestSalt}
  inquirer=accepted.inquirer;leagueOverview=accepted.leagueOverview;
 }
 const forward=week>=3,result={available:true,season,week,week_classification:weekClassification,generated_at:new Date().toISOString(),published_locked:true,context_snapshot_through_week:week,broadcast_version:BROADCAST_VERSION,inquirer_version:forward?FORWARD_INQUIRER_VERSION:INQUIRER_VERSION,editorial_revision:forward?FORWARD_EDITORIAL_REVISION:INQUIRER_EDITORIAL_REVISION,editorial_generation:forward?{engine:'v31-forward',variation_salt:variationSalt,previous_week:week>1?week-1:null,quality_metrics:quality.metrics}:null,projection_source:Object.keys(proj).length?'Sleeper weekly projections scored with league scoring settings':'projection data unavailable',real_stats_source:Object.keys(weeklyStats||{}).length?'Sleeper weekly stats':'real-life stat data unavailable',historical_player_stats_source:historicalSeason?.stats?('Sleeper '+historicalSeasonYear+' '+String(historicalSeason.source||'season history')):'historical player stats unavailable',value_history_source:teamValueHistory?.source||'unavailable',trade_history_source:canonicalTrades?.source||'unavailable',reporters:inquirer.reporters,league_overview:leagueOverview,teams:inquirer.teams};
 // Every publication entry point (including ?weekly=1) must pass this
 // admission boundary. A passing structural draft is only a staged candidate,
 // never publication authority. No future draft can mutate locked editions.
 const audit=inspectEditionBeforePublication(result);
 if(previewReadOnly)return{...result,available:true,published_locked:false,preview_only:true,
  manager_history_snapshot:managerHistoryData,preview_editorial_audit:audit,preview_generation_quality:quality,
  preview_warning:'Unpublished draft. No shared data was written.'};
 const stageKey='inquirer/editorial-staging/'+season+'/week-'+String(week).padStart(2,'0')+'.json';
 const approvalKey='inquirer/editorial-approvals/'+season+'/week-'+String(week).padStart(2,'0')+'.json';
 const approval=await s.get(approvalKey,{type:'json'}).catch(()=>null);
 const manualAdmission=editorialApprovalMatches(result,approval);
 const automatedAdmission=deterministicInquirerAdmission(result,{quality,audit,previousEdition:previousBroadcast});
 // The replacement site's deterministic generator is a candidate creator,
 // never its own Week 5 release approver. Require an exact-copy reviewed
 // digest for the first replacement edition. Week 6+ can use the same strict
 // deterministic admission gate only after the prior week is locked.
 const publicationHost=new URL(req.url).hostname;
 const publicationSiteId=globalThis.Netlify?.env?.get?.('SITE_ID')||process.env.SITE_ID||'';
 const currentPublisherSite=publicationSiteId==='a516be3b-6c65-4f54-a9fb-23c5361bf3d2'||
  publicationHost==='animated-dasik-3de74a.netlify.app'||
  publicationSiteId==='fa33dfe4-8293-441e-8da0-25cc66fc984c'||
  publicationHost==='precious-dango-fb4633.netlify.app';
 const replacementPublicationSite=publicationSiteId==='8776d155-bc7b-4dcd-bafc-3d70d3d51800'||
  publicationHost==='transcendent-manatee-2f0123.netlify.app';
 const admission=manualAdmission.approved?manualAdmission:
  replacementPublicationSite&&week===5?{approved:false,digest:automatedAdmission.digest,mode:'week5-exact-copy-review-required'}:automatedAdmission;
 // A clean basic manuscript audit is not enough: the full cross-week
 // evaluator also rejects recycled paragraphs and cross-reporter scaffolds.
 // Never allow a reviewed digest to override an unresolved generation failure.
 const deepQualityOk=week<3||quality.ok===true;
 // Independent Week 9+ copy integrity is a separate fail-closed publication
 // check. It cannot be overridden by a generated audit or a manual digest.
 const independentCopy=currentPublisherSite&&week>=9?
  auditIndependentInquirerCopy([result],{revision:FORWARD_EDITORIAL_REVISION,mode:'publication'}):
  {ok:true,issue_count:0,issues:[]};
 if(!audit.ok||!deepQualityOk||!admission.approved||!independentCopy.ok){
  const pending=await s.get(stageKey,{type:'json'}).catch(()=>null);
  if(pending?.digest!==admission.digest||pending?.generation_quality?.ok!==quality.ok){
   await s.setJSON(stageKey,{schema_version:1,season,week,digest:admission.digest,
    generated_at:result.generated_at,review_status:'pending',audit,
    generation_quality:quality,edition:{...result,published_locked:false}});
  }
  return{available:false,published_locked:false,season,week,waiting_for_week:week,
   review_required:true,stage_key:stageKey,digest:admission.digest,
   editorial_findings:audit.issues.length+(deepQualityOk?0:quality.issues.length)+independentCopy.issue_count,
   reason:!independentCopy.ok?'Independent Week 9+ copy integrity hold: '+independentCopy.issue_count+' findings. No edition was published.':
    !deepQualityOk?'Deep editorial quality hold: '+quality.issues.length+' repeat/copy-forward findings. No edition was published.':
    audit.ok?'Awaiting exact-copy editorial approval.':
    'Editorial quality hold: '+audit.issues.length+' findings. No edition was published.'};
 }
 if(automatedAdmission.approved&&!manualAdmission.approved)
  result.editorial_generation.publication_mode='audited-deterministic-v31';
 await s.setJSON(key,result);
 await ensureLockedEditionIndexed(s,result,key);
 return result;
}
async function broadcastArchive(){
 let s=null;const rows=[];
 try{s=store();const idx=await s.get('broadcasts/index.json',{type:'json'});
  if(Array.isArray(idx))rows.push(...idx.filter(x=>!(Number(x.season)===2026&&Number(x.week)>=10)));
 }catch(error){console.warn('inquirer-legacy-blob-index-unavailable',String(error?.message||error))}
 for(const p of PRELOADED_BROADCASTS.values()){
  if(!Array.isArray(p?.teams)||!p.teams.length)continue;
  const season=Number(p.season),week=Number(p.week),key=String(season)+'|'+String(week);
  if(!rows.some(x=>String(Number(x.season))+'|'+String(Number(x.week))===key))rows.push({type:'week',season,week,key:'preloaded:'+season+':'+week,captured_at:String(p.generated_at||''),preloaded:true});
 }
 // Read-only immutable GitHub recovery fills missing index entries after
 // Netlify account migrations. The pinned catalog is independently backed by
 // the original index and awards; it never authorizes publication of Week 10.
 try{
  const verified=await recoveredInquirerCatalog();
  for(const row of verified.rows){
   if(!rows.some(x=>Number(x.season)===row.season&&Number(x.week)===row.week))
    rows.push(row);
  }
 }catch(error){
  console.warn('inquirer-github-archive-index-unavailable',String(error?.message||error));
 }
 // GitHub Actions publishes Week 10+ directly to its immutable-file branch.
 // Unlike Netlify's internal publisher, this path requires no Blob migration,
 // scheduled callback, site secrets, or editorial status from a Netlify site.
 try{
  const forward=await githubPublishedInquirerIndex();
  for(const row of forward.reports)
   if(!rows.some(x=>Number(x.season)===row.season&&Number(x.week)===row.week))
    rows.push(row);
 }catch(error){console.warn('inquirer-github-forward-index-unavailable',String(error?.message||error))}
 // Also discover original Weeks 3–4 already in Blobs when GitHub is
 // temporarily unreachable. Never rewrite their original publication bytes.
 for(const week of [3,4]){
  if(rows.some(x=>Number(x.season)===2026&&Number(x.week)===week))continue;
  const key='broadcasts/2026/week-'+String(week).padStart(2,'0')+'.json';
  const archived=s?await s.get(key,{type:'json'}).catch(()=>null):null;
  if(archived&&isLockedInquirerEdition(archived,2026,week))
   rows.push({type:'week',season:2026,week,key,captured_at:String(archived.generated_at||''),recovered_index:true});
 }
 rows.sort((a,b)=>Number(a.season)-Number(b.season)||Number(a.week)-Number(b.week));return{reports:rows};
}
async function broadcastStored(season,week){
 // GitHub-native issues take precedence over stale/missing Netlify Blobs.
 // Never fall back to a different Week 10+ manuscript when a GitHub-indexed
 // issue exists but fails its checksum or published-edition verification.
 if(Number(season)===2026&&Number(week)>=10){
  const github=await githubPublishedInquirerEdition(season,week);
  if(github){
   if(!isLockedInquirerEdition(github,season,week))
    throw Error('GitHub published edition failed the canonical 32-team newsroom contract');
   return github;
  }
  // A missing forward index entry is not permission to display a different
  // manuscript saved in the former Netlify publication store.
  return{available:false,season:Number(season),week:Number(week),reason:'No verified GitHub-published edition for this week.'};
 }
 let v=null;
 try{v=await store().get(`broadcasts/${Number(season)}/week-${String(Number(week)).padStart(2,'0')}.json`,{type:'json'})}
 catch(error){console.warn('inquirer-legacy-blob-edition-unavailable',String(error?.message||error))}
 if(v!==null&&v!==undefined){
  // The existing Blob index is NOT admission evidence. The original site
  // contains a marked-locked but rejected 2026 Week 5 revision-14 draft.
  // Never display it as canonical news if it enters the replacement store.
  if(!isLockedInquirerEdition(v,season,week))
   return{available:false,season:Number(season),week:Number(week),
    reason:'Archived Inquirer edition fails the Week 4 newsroom continuity/quality contract. Publication held; original bytes were not altered.'};
  return v;
 }
 const preload=preloadedBroadcast(season,week);
 if(preload)return preload;
 // The recovered originals are a read-only fallback, never a Blob restore.
 // They must pass both the pinned SHA-256 and canonical editorial contract.
 try{
  const recovered=await recoveredInquirerEdition(season,week);
  if(recovered&&isLockedInquirerEdition(recovered,season,week))return recovered;
 }catch(error){console.warn('inquirer-github-archive-edition-unavailable',String(error?.message||error))}
 return{error:'broadcast not found'};
}

function weeklyAwardStatRows(payload){
 if(!payload)return[];
 if(Array.isArray(payload))return payload.map((row,i)=>({id:String(row?.player_id||row?.id||i),stats:row?.stats&&typeof row.stats==='object'?row.stats:row}));
 return Object.entries(payload||{}).map(([key,row])=>({id:String(row?.player_id||row?.id||key),stats:row?.stats&&typeof row.stats==='object'?row.stats:row}));
}
function weeklyAwardPlayerGroup(position){
 const p=String(position||'').toUpperCase();
 if(['QB','RB','WR','TE'].includes(p))return'offense';
 if(['DL','DE','DT','NT','EDGE','LB','DB','CB','S'].includes(p))return'defense';
 return'';
}
function weeklyManagerAwards(broadcast){
 const teams=Array.isArray(broadcast?.teams)?broadcast.teams:[],valid=teams.filter(t=>Number.isFinite(Number(t?.points)));
 if(!valid.length)return[];
 const high=valid.slice().sort((a,b)=>Number(b.points)-Number(a.points)||String(a.roster_id).localeCompare(String(b.roster_id)))[0],
  low=valid.slice().sort((a,b)=>Number(a.points)-Number(b.points)||String(a.roster_id).localeCompare(String(b.roster_id)))[0],
  losses=valid.filter(g=>g.won===false),wins=valid.filter(g=>g.won===true),
  hot=selectHotSeat(teams),
  cool=wins.slice().sort((a,b)=>(Number(b.points)-Number(b.opponent_points))-(Number(a.points)-Number(a.opponent_points))||String(a.roster_id).localeCompare(String(b.roster_id)))[0],
  item=(type,title,t,detail)=>t?{type,title,roster_id:String(t.roster_id||''),manager_user_id:String(t.manager_user_id||''),manager_name:String(t.manager_name||''),team_name:String(t.team_name||''),points:Number(t.points)||0,detail}:null;
 return[
  item('hot-seat','🔥 Hot Seat',hot,hot?.hot_seat_detail||''),
  item('cool-throne','🧊 Cool Throne',cool,cool?`Won by ${Math.abs(Number(cool.points)-Number(cool.opponent_points)).toFixed(1)}`:''),
  item('highest-scorer','🔥 Highest Scorer',high,high?`${Number(high.points).toFixed(1)} fantasy points`:''),
  item('lowest-scorer','🥶 Lowest Scorer',low,low?`${Number(low.points).toFixed(1)} fantasy points`:'')
 ].filter(Boolean);
}
// Existing locked award caches may be missing Hot Seat because the minimal
// finalized Sleeper feed never had projected scores. Augment only the newest
// matching fully completed week in the response; don't rewrite locked
// historical badges or pretend an unarchived fallback is already durable.
async function displayWeeklyAwards(cache){
 const list=Array.isArray(cache?.records)?cache.records:[];
 if(!list.length)return cache;
 const latest=list.reduce((a,b)=>!a||Number(b.season)>Number(a.season)||
  Number(b.season)===Number(a.season)&&Number(b.week)>Number(a.week)?b:a,null);
 if((latest.manager_awards||[]).some(a=>a.type==='hot-seat'))return cache;
 const verified=await latestCompletedLeagueWeek().catch(error=>{
  console.warn('league-hot-seat-live-matchups-unavailable',String(error?.message||error));return null;
 });
 return supplementCompletedHotSeat(cache,verified);
}
function weeklyPlayersOfWeek(stats,players,scoring){
 const leaders={offense:null,defense:null};
 for(const row of weeklyAwardStatRows(stats)){
  const meta=players?.[row.id]||{},group=weeklyAwardPlayerGroup(meta.position),points=score(row.stats,scoring);
  if(!group||points==null)continue;
  if(!leaders[group]||points>leaders[group].points||(points===leaders[group].points&&String(row.id)<String(leaders[group].player_id)))leaders[group]={player_id:String(row.id),player_name:String(meta.full_name||[meta.first_name,meta.last_name].filter(Boolean).join(' ')||row.id),position:String(meta.position||''),nfl_team:String(meta.team||'FA'),points:Number(points.toFixed(2))};
 }
 return{offense:leaders.offense,defense:leaders.defense};
}
// Old cached Week 5 awards may have been generated from the rejected
// revision-14 newspaper. Require a verified newsroom provenance stamp for
// Week 5+ awards, without re-downloading every 3MB newspaper on every page
// view. New/missing awards are always built from a validated source edition.
function verifiedLeagueWeekCoverage(w){
 const n=Number(w?.week),expected=n>=14&&n<=17?({14:12,15:8,16:4,17:2})[n]:32;
 return w?.available===true&&Number.isInteger(n)&&n>=1&&n<=17&&Array.isArray(w.teams)&&w.teams.length===expected&&new Set(w.teams.map(t=>String(t.roster_id))).size===expected&&(n<=13?w.championship_only!==true:w.championship_only===true&&w.verified_roster_count===32&&w.eligible_roster_count===expected);
}
export function isTrustedWeeklyAwardCache(rec,season,week){
 if(Number(rec?.season)!==Number(season)||Number(rec?.week)!==Number(week))return false;
 for(const group of ['offense','defense']){
  const winner=rec?.players_of_week?.[group];
  if(!winner?.player_id||winner.points==null||!Number.isFinite(Number(winner.points)))
   return false;
 }
 const badges=rec?.manager_awards;
 if(!Array.isArray(badges)||!['highest-scorer','lowest-scorer'].every(kind=>badges.some(b=>b.type===kind)))
  return false;
 // Sleeper-finalized Fleeced Daily awards are independent of the newspaper.
 // Provenance is attached only after the same 32-roster completion gate used
 // by the live League Hub, never to an unfinished or inferred week.
 // Current-era playoff awards require championship-only matchup provenance.
 // Legacy newsroom rows remain stored for recovery but cannot block a verified rebuild.
 if(Number(season)>=2026&&Number(week)>=14&&Number(week)<=17&&rec?.award_source!=='sleeper-finalized-matchups')return false;
 if(rec?.award_source==='sleeper-finalized-matchups')
  return rec?.verified_roster_count===32&&(Number(week)<=13?rec.championship_only!==true:rec.championship_only===true&&rec.eligible_roster_count===({14:12,15:8,16:4,17:2})[Number(week)]);
 if(Number(season)>2026||(Number(season)===2026&&Number(week)>=5))
  return Number(rec?.newsroom_editorial_revision)>=39&&rec?.newsroom_engine==='v31-forward';
 return true;
}
export async function weeklyAwards({additionalLockedEditions=[],persist=true,strictPersist=false,onlyAdditional=false}={}){
 // Awards remain readable from verified Sleeper history even when a
 // migrated Netlify Blob account is temporarily unavailable. Blob storage
 // is a cache, never a prerequisite for current-week award visibility.
 let s=null;
 try{s=store()}catch(error){console.warn('league-awards-store-unavailable',String(error?.message||error))}
 const archive=onlyAdditional?{reports:[]}:await broadcastArchive().catch(error=>{
  console.warn('league-awards-newspaper-catalog-unavailable',String(error?.message||error));
  return{reports:[]};
 }),pairs=[],seen=new Set();
 const cutoverEditions=new Map();
 for(const edition of additionalLockedEditions){
  const season=Number(edition?.season),week=Number(edition?.week);
  if(!isLockedInquirerEdition(edition,season,week))
   throw Error('Unverified staged newspaper cannot generate weekly awards');
  const key=season+'|'+week;
  if(cutoverEditions.has(key))throw Error('Duplicate staged weekly awards week');
  cutoverEditions.set(key,edition);
 }
 for(const row of archive.reports||[]){
  const season=Number(row?.season),week=Number(row?.week),key=season+'|'+week;
  if(season&&week&&!seen.has(key)){seen.add(key);pairs.push({season,week,captured_at:String(row?.captured_at||'')})}
 }
 for(const [key,edition] of cutoverEditions){
  if(!seen.has(key)){
   seen.add(key);
   pairs.push({season:Number(edition.season),week:Number(edition.week),captured_at:String(edition.generated_at||'')});
  }
 }
 // Awards follow completed Sleeper results, NOT the Inquirer publication
 // cursor. Recover missed weeks even if the newspaper is editorially held.
 // The direct League Hub feed is independent of Inquirer and has its own
 // score-finalization + 32-roster verification.
 const independent=onlyAdditional?null:await latestCompletedLeagueWeek().catch(error=>{
  console.warn('weekly-awards-independent-source-unavailable',String(error?.message||error));
  return null;
 });
 if(verifiedLeagueWeekCoverage(independent)){
  for(let week=1;week<=Number(independent.week);week++){
   const key=Number(independent.season)+'|'+week;
   if(!seen.has(key)){seen.add(key);pairs.push({season:Number(independent.season),week,captured_at:'',independent:true})}
  }
 }
 const old=await s?.get('awards/weekly.json',{type:'json'}).catch(error=>{console.warn('league-awards-cache-unavailable',String(error?.message||error));return null});
 const records=Array.isArray(old?.records)?old.records.slice():Array.isArray(old)?old.slice():[];
 const eligible=new Set(pairs.map(p=>p.season+'|'+p.week));
 // Preserve ALL previously verified earned awards when Sleeper or the
 // GitHub newspaper archive is temporarily unreachable. Requiring today's
 // publication index would silently delete older locked weekly badges.
 for(const rec of records)
  if(isTrustedWeeklyAwardCache(rec,rec.season,rec.week))
   eligible.add(Number(rec.season)+'|'+Number(rec.week));
 const byKey=new Map(records.filter(rec=>{
  const season=Number(rec?.season),week=Number(rec?.week);
  return eligible.has(season+'|'+week)&&isTrustedWeeklyAwardCache(rec,season,week);
 }).map(rec=>[Number(rec.season)+'|'+Number(rec.week),rec]));
 // Avoid an expensive read of every multi-megabyte historical article:
 // verify an actual locked newsroom only for a missing/incomplete award.
 const missing=pairs.filter(p=>!byKey.has(p.season+'|'+p.week));
 if(missing.length){
  const verified=await Promise.all(missing.map(async p=>{
   const edition=cutoverEditions.get(p.season+'|'+p.week)||await broadcastStored(p.season,p.week).catch(()=>null);
   if(Number(p.week)<=13&&isLockedInquirerEdition(edition,p.season,p.week))return{...p,edition};
   if(!independent?.available||Number(p.season)!==Number(independent.season)||
      Number(p.week)>Number(independent.week))return null;
   try{
    const completed=Number(p.week)===Number(independent.week)
      ?{complete:true,rows:null}:await completedPublicationWeek(Number(p.week));
    if(!completed.complete)return null;
    let live=Number(p.week)===Number(independent.week)?independent:null;
    if(!live){
     const [rosters,users]=await Promise.all([
      fetchJson(`${API}/league/${LEAGUE}/rosters`),
      fetchJson(`${API}/league/${LEAGUE}/users`)
     ]);
     live=completedLeagueWeekView({season:Number(p.season),week:Number(p.week),
      matchups:completed.rows,rosters,users,championship:completed.championship||null});
    }
    return verifiedLeagueWeekCoverage(live)?
      {...p,edition:live,independent:true}:null;
   }catch(error){
    console.warn('weekly-awards-completed-week-held',p.season,p.week,String(error?.message||error));
    return null;
   }
  }));
  const validPairs=verified.filter(Boolean);
  if(validPairs.length){
   const [league,players]=await Promise.all([fetchJson(`${API}/league/${LEAGUE}`),fetchJson(`${API}/players/nfl`).catch(()=>({}))]);
   const scoring=league?.scoring_settings||{};
   const archiveBySeason=new Map();
   const archivedSeason=season=>{
    const key=String(season);
    if(!archiveBySeason.has(key))archiveBySeason.set(key,
      fetchJson(`${WEEKLY_AWARDS_STATS_ARCHIVE}/${season}/weekly-stats.json?ts=${Date.now()}`).catch(()=>({})));
    return archiveBySeason.get(key);
   };
   const built=await Promise.all(validPairs.map(async p=>{
    const [live,archive]=await Promise.all([
      fetchJson(`${API}/stats/nfl/regular/${p.season}/${p.week}`).catch(()=>({})),
      archivedSeason(p.season)
    ]);
    const stats=mergeCompletedWeeklyAwardStats(live,archive?.[p.week]||archive?.[String(p.week)]);
    const broadcast=p.edition;
    const rec={season:p.season,week:p.week,
     captured_at:String(broadcast.generated_at||p.captured_at||new Date().toISOString()),
     newsroom_editorial_revision:Number(broadcast.editorial_revision)||null,
     newsroom_engine:String(broadcast?.editorial_generation?.engine||''),
     ...(p.independent?{award_source:'sleeper-finalized-matchups',
      verified_roster_count:32,...(broadcast.championship_only?{championship_only:true,eligible_roster_count:broadcast.eligible_roster_count}:{})}:{}),
     manager_awards:weeklyManagerAwards(broadcast),
     players_of_week:weeklyPlayersOfWeek(stats,players,scoring)};
    // Newly built current-season awards must use the independent full-roster
    // projection repair below, not incomplete historical newsroom projections.
    // Already locked historical records and isolated editorial cutovers are untouched.
    if(!onlyAdditional&&Number(p.season)===Number(league?.season))
     rec.manager_awards=rec.manager_awards.filter(a=>a.type!=='hot-seat');
    return rec;
   }));
   for(const rec of built)if(isTrustedWeeklyAwardCache(rec,rec.season,rec.week))
    byKey.set(rec.season+'|'+rec.week,rec);
  }
 }
 // Backfill missing Hot Seat independently of the Inquirer, never replacing existing locked awards.
 if(independent?.available&&!onlyAdditional){
  const repaired=await repairMissingHotSeats({records:[...byKey.values()],latest:independent,readWeek:latestCompletedLeagueWeek,persist});
  for(const rec of repaired)byKey.set(Number(rec.season)+'|'+Number(rec.week),rec);
 }
 const next=(onlyAdditional?[...records,...[...byKey.values()].filter(rec=>
  !records.some(old=>Number(old.season)===Number(rec.season)&&Number(old.week)===Number(rec.week)))]:
  [...byKey.values()]).sort((a,b)=>Number(a.season)-Number(b.season)||Number(a.week)-Number(b.week));
 // Idempotent scheduled capture: store only when a verified award changes.
 // An unchanged missing/unfinalized week must not produce pointless writes;
 // an updated record with the same count must not be silently ignored.
 // Retain any older untrusted/incomplete row in storage for later repair,
 // while returning only verified awards to the website. A stale legacy row
 // must not block the next completed week's automatic badge publication.
 const verifiedByWeek=new Map(next.map(rec=>[Number(rec.season)+'|'+Number(rec.week),rec]));
 const priorWeeks=new Set(records.map(rec=>Number(rec.season)+'|'+Number(rec.week)));
 const persisted=[...records.map(rec=>verifiedByWeek.get(Number(rec.season)+'|'+Number(rec.week))||rec),
  ...next.filter(rec=>!priorWeeks.has(Number(rec.season)+'|'+Number(rec.week)))]
  .sort((a,b)=>Number(a.season)-Number(b.season)||Number(a.week)-Number(b.week));
 const weeklyAwardsChanged=JSON.stringify(records)!==JSON.stringify(persisted);
 if(persist&&strictPersist&&!s)
  throw Error('Weekly award persistence unavailable; scheduled capture not confirmed');
 if(persist&&s&&weeklyAwardsChanged){
  try{await s.setJSON('awards/weekly.json',{schema_version:1,records:persisted})}
  catch(error){
   console.warn('league-awards-cache-write-unavailable',String(error?.message||error));
   if(strictPersist)throw error;
  }
 }
 if(persist&&strictPersist&&s){
  const saved=await s.get('awards/weekly.json',{type:'json'});
  if(!Array.isArray(saved?.records)||JSON.stringify(saved.records)!==JSON.stringify(persisted))
   throw Error('Scheduled weekly badge readback disagrees with verified awards');
 }
 return{schema_version:1,records:next};
}

// League Hub week visibility is independent of the GitHub newspaper archive.
// Only finalized Sleeper matchups and roster records can advance this feed.
export async function latestCompletedLeagueWeek(requestedWeek=null){
 const [league,nfl]=await Promise.all([
  fetchJson(`${API}/league/${LEAGUE}`),fetchJson(`${API}/state/nfl`)
 ]);
 const season=Number(league?.season||nfl?.season),weekNow=Number(nfl?.week);
 if(!Number.isInteger(season)||!Number.isInteger(weekNow)||weekNow<2)
  return{available:false,season,week:null,reason:'No finalized fantasy week yet'};
 const [rosters,users]=await Promise.all([
  fetchJson(`${API}/league/${LEAGUE}/rosters`),
  fetchJson(`${API}/league/${LEAGUE}/users`)
 ]);
 const newest=Math.min(INQUIRER_FINAL_WEEK,weekNow-1);
 const explicit=requestedWeek!==null;
 if(explicit&&(!Number.isInteger(requestedWeek)||requestedWeek<1||requestedWeek>newest))return{available:false,season,week:requestedWeek,reason:'Requested week is not finalized'};
 const start=explicit?requestedWeek:newest,end=explicit?requestedWeek:Math.max(1,newest-2);
 for(let week=start;week>=end;week--){
  const finalized=await completedPublicationWeek(week,{league,rosters,completedThrough:newest});
  if(!finalized.complete)continue;
  const projectionResult=await completedWeekProjections({season,week,scoring:league?.scoring_settings||{},matchups:finalized.championship?.eligible||finalized.rows,fetchJson});
  const scoredProjections=projectionResult.map;
  const view=completedLeagueWeekView({season,week,matchups:finalized.rows,rosters,users,
   playerProjections:scoredProjections,noPublishedScoring:projectionResult.noScoring,championship:finalized.championship||null});
  if(view)return {...view,projection_diagnostics:projectionResult.diagnostics};
 }
 return{available:false,season,week:requestedWeek,reason:'Sleeper has not finalized league matchup results'};
}
async function draftAwards(){
 const league=await fetchJson(`${API}/league/${LEAGUE}`),current=Number(league?.season)||new Date().getFullYear(),years=[current,current-1,current-2,current-3],out=[];
 for(const season of years){
  let leagueId=String(league?.league_id||LEAGUE),seasonLeague=league;
  while(Number(seasonLeague?.season)>season&&seasonLeague?.previous_league_id){leagueId=String(seasonLeague.previous_league_id);seasonLeague=await fetchJson(`${API}/league/${leagueId}`).catch(()=>null);if(!seasonLeague)break}
  if(Number(seasonLeague?.season)!==season)continue;
  const drafts=await fetchJson(`${API}/league/${leagueId}/drafts`).catch(()=>[]);
  for(const d of drafts||[]){
   const did=String(d?.draft_id||'');if(!did)continue;
   const [draft,picks]=await Promise.all([fetchJson(`${API}/draft/${did}`).catch(()=>d),fetchJson(`${API}/draft/${did}/picks`).catch(()=>[])]);
   for(const p of picks||[])out.push({season:Number(draft?.season||season),round:Number(p?.round)||null,pick_no:Number(p?.pick_no)||null,draft_slot:Number(p?.draft_slot)||null,roster_id:String(p?.roster_id||''),player_id:String(p?.player_id||''),draft_id:did});
  }
 }
 return{draft_picks:out};
}
async function githubDurableAwardRecords(){
 try{
  const response=await fetch('https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/value-history-data/'+AWARD_RECORDS_PATH,{cache:'no-store',headers:{accept:'application/json'}});
  return response.ok?verifiedAwardRecords(await response.json()):null;
 }catch{return null}
}
async function draftRecords(req){
 let s=null;try{s=store()}catch{}const body=req.method==='POST'?await req.json().catch(()=>null):null;
 if(req.method==='POST'&&!s)return json({error:'Award store unavailable'},503);
 if(req.method==='POST'&&body?.records&&Array.isArray(body.records)){
  const old=await s.get('awards/draft-records.json',{type:'json'}).catch(()=>null),records=Array.isArray(old)?old:[],seen=new Set(records.map(x=>[x.season,x.roster_id,x.player_id,x.pick_no,x.captured_value].join('|')));
  for(const x of body.records){const rec={season:Number(x.season)||null,roster_id:String(x.roster_id||''),player_id:String(x.player_id||''),pick_no:Number(x.pick_no)||null,captured_value:Math.round(Number(x.captured_value)||0),delta:Math.round(Number(x.delta)||0),captured_at:new Date().toISOString()};const k=[rec.season,rec.roster_id,rec.player_id,rec.pick_no,rec.captured_value].join('|');if(rec.season&&rec.roster_id&&rec.player_id&&rec.pick_no&&!seen.has(k)){seen.add(k);records.push(rec)}}
  await s.setJSON('awards/draft-records.json',records.slice(-5000));return json({ok:true,records});
 }
 const [records,durable]=await Promise.all([s?s.get('awards/draft-records.json',{type:'json'}).catch(()=>null):null,githubDurableAwardRecords()]);return json({records:mergeDraftRecords(Array.isArray(records)?records:[],durable?.records||[])});
}
function managerScoringSummary(scoringGames,career,currentSeason,currentWeek){
 const rows=(scoringGames||[]).filter(g=>Number(g?.season)>=2024&&Number.isFinite(Number(g?.points))).map(g=>({...g,season:Number(g.season),week:Number(g.week),points:Number(g.points)}));
 const byWeek=new Map(),bySeason=new Map();
 for(const g of rows){const wk=g.season+'|'+g.week;if(!byWeek.has(wk))byWeek.set(wk,[]);byWeek.get(wk).push(g);if(!bySeason.has(g.season))bySeason.set(g.season,[]);bySeason.get(g.season).push(g)}
 const pick=(list,high=true)=>(list||[]).slice().sort((a,b)=>(high?Number(b.points)-Number(a.points):Number(a.points)-Number(b.points))||String(a.roster_id).localeCompare(String(b.roster_id)))[0]||null;
 const decorate=g=>g?{season:Number(g.season),week:Number(g.week),user_id:String(g.user_id||''),roster_id:String(g.roster_id||''),manager_name:String(career?.[String(g.user_id||'')]?.sleeper_id||g.user_id||''),score:Number(Number(g.points).toFixed(2)),playoff:!!g.playoff,conference:String(g.conference||''),round_label:String(g.round_label||'')}:null;
 const ranked=(list,high=true)=>(list||[]).slice().sort((a,b)=>(high?Number(b.points)-Number(a.points):Number(a.points)-Number(b.points))||Number(a.season)-Number(b.season)||Number(a.week)-Number(b.week)||String(a.user_id).localeCompare(String(b.user_id))).map(decorate);
 const weeks=[...byWeek.entries()].map(([key,games])=>{const [season,week]=key.split('|').map(Number);return{season,week,games}}).sort((a,b)=>a.season-b.season||a.week-b.week);
 const season_extremes=[...bySeason.entries()].sort((a,b)=>Number(a[0])-Number(b[0])).map(([season,games])=>({season:Number(season),highest:decorate(pick(games,true)),lowest:decorate(pick(games,false))}));
 const record_history=[];
 const build=(type,title,high)=>{
  let active=null;
  for(let i=0;i<weeks.length;i++){
   const leader=pick(weeks[i].games,high);if(!leader)continue;
   const beats=!active||(high?Number(leader.points)>Number(active.score):Number(leader.points)<Number(active.score));
   if(!beats)continue;
   if(active){const end=weeks[Math.max(active.start_index,i-1)];record_history.push({...active,current:false,held_through_season:end.season,held_through_week:end.week,duration_weeks:Math.max(1,i-active.start_index)})}
   const d=decorate(leader);active={type,title,...d,start_index:i};
  }
  if(active&&weeks.length){const end=weeks[weeks.length-1];record_history.push({...active,current:true,held_through_season:end.season,held_through_week:end.week,duration_weeks:Math.max(1,weeks.length-active.start_index)})}
 };
 build('all-time-high-score','🔥 All-Time Highest Scorer',true);
 build('all-time-low-score','🥶 All-Time Lowest Scorer',false);
 record_history.sort((a,b)=>Number(a.season)-Number(b.season)||Number(a.week)-Number(b.week)||String(a.type).localeCompare(String(b.type)));
 const highest=record_history.findLast?record_history.findLast(x=>x.type==='all-time-high-score'&&x.current):record_history.slice().reverse().find(x=>x.type==='all-time-high-score'&&x.current);
 const lowest=record_history.findLast?record_history.findLast(x=>x.type==='all-time-low-score'&&x.current):record_history.slice().reverse().find(x=>x.type==='all-time-low-score'&&x.current);
 const currentRows=rows.filter(g=>Number(g.season)===Number(currentSeason));
 return{since_season:2024,through_season:Number(currentSeason)||null,through_week:Math.max(0,Math.min(17,(Number(currentWeek)||1)-1)),games:rows.map(decorate),season_extremes,record_history,all_time:{highest:highest||null,lowest:lowest||null},leaderboards:{all_time_highest:ranked(rows,true).slice(0,50),all_time_lowest:ranked(rows,false).slice(0,50),year_highest:ranked(currentRows,true).slice(0,50),year_lowest:ranked(currentRows,false).slice(0,50)}};
}
// Managers always derive finalized regular-season W/L from verified matchup
// pairs, not roster settings that can lag Sleeper's completed scoring.
function verifiedManagerMatchupWeek(rows){
 if(!Array.isArray(rows)||rows.length!==32)return false;
 const rosterIds=new Set(),pairs=new Map();
 for(const m of rows){
  const rid=String(m?.roster_id??''),match=String(m?.matchup_id??'');
  if(!rid||!match||m?.points==null||!Number.isFinite(Number(m.points))||rosterIds.has(rid))return false;
  rosterIds.add(rid);pairs.set(match,(pairs.get(match)||0)+1);
 }
 return rosterIds.size===32&&pairs.size===16&&[...pairs.values()].every(n=>n===2);
}
async function managerHistory({persist=true,snapshotSeason=null,snapshotWeek=null}={}){
 const s=persist?store():null,nfl=await fetchJson(`${API}/state/nfl`).catch(()=>({})),currentSeason=Number(snapshotSeason)||Number(nfl?.season)||new Date().getFullYear(),currentWeek=snapshotWeek==null?(Number(nfl?.week)||1):Number(snapshotWeek)+1;
 let league=await fetchJson(`${API}/league/${LEAGUE}`),chain=[];for(let guard=0;league&&guard<12;guard++){chain.push(league);if(!league.previous_league_id)break;league=await fetchJson(`${API}/league/${league.previous_league_id}`).catch(()=>null)}chain.sort((a,b)=>Number(a.season)-Number(b.season));
 const career={},assignments=[],current=[],games=[],scoringGames=[],assignmentKeys=new Set();
 const ensure=(uid,u={})=>career[uid]||(career[uid]={user_id:uid,sleeper_id:String(u.display_name||u.username||uid),wins:0,losses:0,playoff_wins:0,playoff_losses:0,playoff_appearances:0,championships:0,division_wins:0,division_championships:0,regular_season_titles:0,seasons:[]});
 const addAssignment=(season,rosterId,uid,u,source)=>{const id=String(uid||'');if(!id)return;ensure(id,u||{});const key=Number(season)+'|'+String(rosterId)+'|'+id;if(assignmentKeys.has(key))return;assignmentKeys.add(key);assignments.push({season:Number(season),roster_id:String(rosterId),user_id:id,sleeper_id:career[id].sleeper_id,source:String(source||'sleeper')})};
 const verifiedHistoricalAssignment=(season,rosterId)=>VERIFIED_HISTORICAL_MANAGER_ASSIGNMENTS?.[Number(season)]?.[String(rosterId)]||null;
 for(const lg of chain){const lid=String(lg.league_id),season=Number(lg.season),playoffStart=Math.max(2,Math.min(18,Number(lg?.settings?.playoff_week_start)||15)),regularEnd=13,regularMax=season<currentSeason?regularEnd:Math.min(regularEnd,Math.max(0,currentWeek-1));
  const weekNums=Array.from({length:regularMax},(_,i)=>i+1);
  const [rosters,users,bracket,weekRows]=await Promise.all([
   fetchJson(`${API}/league/${lid}/rosters`).catch(()=>[]),
   fetchJson(`${API}/league/${lid}/users`).catch(()=>[]),
   fetchJson(`${API}/league/${lid}/winners_bracket`).catch(()=>[]),
   Promise.all(weekNums.map(w=>fetchJson(`${API}/league/${lid}/matchups/${w}`).catch(()=>[])))
  ]);
  // A partial Sleeper response must never overwrite complete production records,
  // or be presented as verified history in read-only previews.
  if(rosters.length!==32||!users.length||weekRows.some(rows=>!verifiedManagerMatchupWeek(rows)))
   throw Error("Manager history source incomplete; retain previous verified records.");
  const ub=new Map(users.map(u=>[String(u.user_id),u])),rb=new Map(rosters.map(r=>[String(r.roster_id),r])),ownerByRoster={};
  for(const r of rosters){
   const rid=String(r.roster_id),primaryUid=String(r.owner_id||''),verified=!primaryUid?verifiedHistoricalAssignment(season,rid):null,uid=primaryUid||String(verified?.user_id||'');
   if(uid){ownerByRoster[rid]=uid;const u=ub.get(uid)||{display_name:String(verified?.sleeper_id||uid)};addAssignment(season,rid,uid,u,verified?'verified-audit-owner':'primary-owner')}
   for(const co of Array.isArray(r.co_owners)?r.co_owners:[]){const cid=String(co||'');if(cid)addAssignment(season,rid,cid,ub.get(cid)||{},'co-owner')}
   if(primaryUid&&String(lg.league_id)===String(LEAGUE))current.push({roster_id:rid,user_id:primaryUid,sleeper_id:career[primaryUid].sleeper_id})
  }
  const seasonWins={},seasonPoints={};
  for(const r of rosters){const uid=ownerByRoster[String(r.roster_id)];if(!uid)continue;let rw=0,rl=0;for(const rows of weekRows){const m=rows.find(x=>String(x.roster_id)===String(r.roster_id)),o=m&&rows.find(x=>x.matchup_id===m.matchup_id&&String(x.roster_id)!==String(r.roster_id));if(!m||!o)throw Error('Manager history matchup incomplete');if(Number(m.points)>Number(o.points))rw++;else if(Number(m.points)<Number(o.points))rl++}career[uid].wins+=rw;career[uid].losses+=rl;seasonWins[uid]=rw}
  for(let wi=0;wi<weekRows.length;wi++){const w=weekNums[wi],ms=weekRows[wi]||[],groups={};for(const m of ms){const k=String(m.matchup_id??'');if(k)(groups[k]||(groups[k]=[])).push(m)}for(const pair of Object.values(groups)){if(pair.length!==2)continue;const [a,b]=pair;for(const [m,o] of [[a,b],[b,a]]){const uid=ownerByRoster[String(m.roster_id)];if(!uid)continue;const pts=Number(m.points)||0,opt=Number(o.points)||0,won=pts>opt;seasonPoints[uid]=(seasonPoints[uid]||0)+pts;const rd=rb.get(String(m.roster_id))?.settings?.division,od=rb.get(String(o.roster_id))?.settings?.division;if(won&&rd!=null&&od!=null&&String(rd)===String(od))career[uid].division_wins++;const division=rb.get(String(m.roster_id))?.settings?.division,conference=sleeperConference(lg,division),game={season,week:w,user_id:uid,roster_id:String(m.roster_id),opponent_roster_id:String(o.roster_id),points:pts,opponent_points:opt,won,playoff:false,conference,round_label:''};games.push(game);if(season>=2024)scoringGames.push(game)}}}
  if(regularMax>=regularEnd){let top=null;const divTop={};for(const r of rosters){const uid=ownerByRoster[String(r.roster_id)];if(!uid)continue;const score=(seasonWins[uid]||0)*1e9+(seasonPoints[uid]||0),d=r.settings?.division;if(!top||score>top.score)top={uid,score};if(d!=null&&(!divTop[d]||score>divTop[d].score))divTop[d]={uid,score}}if(top)career[top.uid].regular_season_titles++;for(const x of Object.values(divTop))career[x.uid].division_championships++}
  const lastCompleted=season<currentSeason?Math.min(17,Number(lg?.settings?.last_scored_leg)||17):Math.min(17,currentWeek-1);
  if(lastCompleted>=14){
   const nums=Array.from({length:lastCompleted-13},(_,i)=>14+i);
   const postseason=await Promise.all(nums.map(w=>fetchJson(`${API}/league/${lid}/matchups/${w}`)));
   const regular=Object.fromEntries(rosters.map(r=>[String(r.roster_id),{record:{wins:0,losses:0,ties:0}}]));
   for(const rows of weekRows)for(const pair of matchupGroups(rows).values()){
    if(pair.length!==2)throw Error('Regular season pair incomplete');
    const [a,b]=pair;
    for(const [m,o] of [[a,b],[b,a]])regular[String(m.roster_id)].record[Number(m.points)>Number(o.points)?'wins':Number(m.points)<Number(o.points)?'losses':'ties']++;
   }
   const conferenceById=Object.fromEntries(rosters.map(r=>[String(r.roster_id),sleeperConference(lg,r.settings?.division)]));
   for(let i=0;i<nums.length;i++){
    const w=nums[i],verified=verifiedLeaguePlayoffWeek({week:w,completedThrough:lastCompleted,rosters,conferenceById,regular,matchups:postseason[i],wildcardMatchups:postseason[0],bracket});
    if(i===0)for(const [rid,ctx] of Object.entries(verified.contexts))if(ctx.made_playoffs&&ownerByRoster[rid])career[ownerByRoster[rid]].playoff_appearances++;
    const byId=new Map(verified.eligible.map(m=>[String(m.roster_id),m]));
    for(const m of verified.eligible){
     const rid=String(m.roster_id),oid=verified.verifiedPairs.get(rid),o=byId.get(oid),uid=ownerByRoster[rid];
     if(!o)throw Error('Missing verified championship opponent');
     if(!uid)continue;
     const won=verified.contexts[oid].eliminated_this_week===true,conference=conferenceById[rid];
     const game={season,week:w,user_id:uid,roster_id:rid,opponent_roster_id:oid,points:Number(m.points),opponent_points:Number(o.points),won,playoff:true,conference,round_label:managerPlayoffRoundLabel(w,conference)};
     if(won)career[uid].playoff_wins++;else career[uid].playoff_losses=(career[uid].playoff_losses||0)+1;
     games.push(game);if(season>=2024)scoringGames.push(game);
    }
    if(verified.champion&&ownerByRoster[verified.champion])career[ownerByRoster[verified.champion]].championships++;
   }
  }
 }
 const currentUsers=new Set(current.map(x=>x.user_id)),scoring_history=managerScoringSummary(scoringGames,career,currentSeason,currentWeek),graveyard=Object.values(career).filter(x=>!currentUsers.has(x.user_id)).map(x=>{const as=assignments.filter(a=>a.user_id===x.user_id).sort((a,b)=>Number(a.season)-Number(b.season)),last=as[as.length-1],seasonRosterKeys=new Set(as.map(a=>Number(a.season)+'|'+String(a.roster_id))),scoring=(scoring_history.games||[]).filter(g=>seasonRosterKeys.has(Number(g.season)+'|'+String(g.roster_id))).sort((a,b)=>Number(a.season)-Number(b.season)||Number(a.week)-Number(b.week));return{user_id:x.user_id,sleeper_id:x.sleeper_id,roster_id:last?.roster_id||'',retired_at:last?.season?String(last.season):'',seasons:[...new Set(as.map(a=>Number(a.season)).filter(Boolean))],played_2025:as.some(a=>Number(a.season)===2025),assignments:as,scoring_games:scoring,career:{wins:x.wins,losses:x.losses,playoff_wins:x.playoff_wins,playoff_losses:x.playoff_losses||0,playoff_appearances:x.playoff_appearances,championships:x.championships,division_wins:x.division_wins,division_championships:x.division_championships,regular_season_titles:x.regular_season_titles}}});
 const now=new Date().toISOString(),cache_version=MANAGER_CACHE_VERSION,registry={current:Object.fromEntries(current.map(x=>[x.roster_id,{user_id:x.user_id,sleeper_id:x.sleeper_id,since:now}])),graveyard},result={current,graveyard,career:Object.values(career),assignments,games,scoring_history,generated_at:now,cache_version};if(persist)await Promise.all([s.setJSON('managers/registry.json',registry),s.setJSON('managers/history-cache.json',{...result,cached_at:now})]);return persist?result:{...result,preview_read_only:true};
}
async function githubDurableAwardHighs(){
 const url='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/value-history-data/value-history/league-awards/all-time-highs.json';
 try{
  const response=await fetch(url+'?fresh='+Date.now(),{cache:'no-store',
   headers:{accept:'application/json'}});
  if(!response.ok)return{records:[],verified_records:[]};
  const result=await response.json();
  return{
   records:verifiedDurableAwardHighRecords(result,LEAGUE),
   verified_records:verifiedCanonicalHighRecords(result,LEAGUE)
  };
 }catch(error){
  console.warn('league-awards-durable-read-unavailable',String(error?.message||error));
  return{records:[],verified_records:[]};
 }
}
async function awardHighs(req){
 if(!['GET','POST'].includes(req.method))return json({error:'method not allowed'},405);
 let s=null;
 try{s=store()}catch(error){
  console.warn('league-awards-blob-store-unavailable',String(error?.message||error))
 }
 const key='awards/highs.json',stored=s?await s.get(key,{type:'json'}).catch(()=>null):null,
  fromBlob=Array.isArray(stored)?stored:[],durable=await githubDurableAwardHighs(),
  now=new Date().toISOString(),previous=mergeAwardHighs(fromBlob,durable.records,now);
 // A historical baseline is NOT a certified peak without independent
 // canonical capture evidence. Preserve its records unmodified in 'records'
 // but expose separately certified rankings only via verified_records.
 const verified_records=durable.verified_records;
 if(req.method==='GET')return json({records:previous,verified_records,
  available:verified_records.length>0,
  archive_status:verified_records.length?'verified-canonical-records':
   previous.length?'legacy-baseline-not-independently-verified':'awaiting-first-verified-capture',
  sources:{blob:fromBlob.length,durable:durable.records.length,
   independently_verified:verified_records.length},
  cache_status:s?'available':'unavailable'});
 const body=await req.json().catch(()=>null),records=Array.isArray(body?.records)?body.records:[];
 if(!records.length||records.length>1000)return json({error:'missing or excessive all-time-high observations'},400);
 const highs=mergeAwardHighs(previous,records,now);
 if(highs.length===0)return json({error:'no valid award scores'},422);
 const changed=JSON.stringify(highs)!==JSON.stringify(previous);
 if(changed&&s)await s.setJSON(key,highs);
 // User-facing reads remain available from GitHub even if Netlify Blob
 // migration makes this optional cache unreachable.
 return json({records:highs,verified_records,recorded_at:now,changed,
  source:'league-awards-uncorroborated-browser-snapshot',cache_written:!!(changed&&s)});
}
async function awards(req){
 let s=null;try{s=store()}catch{}
 if(req.method==='GET'){const [list,durable]=await Promise.all([s?s.get('awards/history.json',{type:'json'}).catch(()=>null):null,githubDurableAwardRecords()]);return json({history:mergeAwardPeriods(Array.isArray(list)?list:[],durable?.history||[])})}
 if(!s)return json({error:'Award store unavailable'},503);
 const body=await req.json().catch(()=>null),period=String(body?.period||''),rows=Array.isArray(body?.awards)?body.awards:[];
 if(!/^\w+ \d{4}$/.test(period)||!rows.length)return json({error:'invalid award snapshot'},400);
 const old=await s.get('awards/history.json',{type:'json'}).catch(()=>null),history=Array.isArray(old)?old:[];
 if(!history.some(x=>x.period===period)){history.push({period,captured_at:new Date().toISOString(),awards:rows.slice(0,20).map(x=>({key:String(x.key||''),title:String(x.title||''),roster_id:String(x.roster_id||''),detail:String(x.detail||'')}))});history.sort((a,b)=>String(a.period).localeCompare(String(b.period)));await s.setJSON('awards/history.json',history)}
 return json({ok:true,history});
}
export default async (req,context)=>{try{const denied=rejectArchiveWrite(req,context);if(denied)return denied;const u=new URL(req.url);
 // Only the three known producer write routes are admissible. Reject other
 // methods/queries before any generator, storage or network work.
 if(req.method==='POST'){
  const keys=[...u.searchParams.keys()];
  if(keys.length!==1||!['draft_records','award_highs','awards'].includes(keys[0])||u.searchParams.get(keys[0])!=='1')return json({error:'Unknown write operation'},400);
  const parsed=await readBoundedJson(req,1024*1024);if(parsed.error)return parsed.error;
  // Existing validators remain unchanged and receive only the bounded body.
  req=new Request(req.url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(parsed.body)});
 }
 // Netlify's site-wide Blob store is shared by previews and production. A
 // preview must never silently backfill awards, manager caches or POST snapshots.
 if(isReadOnlyEditorialPreview(req.url,process.env.CONTEXT)){
  if(req.method!=='GET')return json({error:'Deploy Previews are read-only; no production data was changed.'},403);
  if(u.searchParams.get('weekly_awards')==='1'){
   // Read-only preview may calculate the current verified Sleeper awards,
   // but cannot write to the production/shared Blob store.
   const previewAwards=await weeklyAwards({persist:false});
   return json({...await displayWeeklyAwards(previewAwards),preview_read_only:true});
  }
  if(u.searchParams.get('managers')==='1'){
   const cached=await Promise.resolve().then(()=>store().get('managers/history-cache.json',{type:'json'})).catch(()=>null);
   // A complete but outdated Blob cache is still stale after a finalized week.
   // Verify the same completed-week season/cutoff used by the production reader.
   const nfl=await fetchJson(`${API}/state/nfl`).catch(()=>null);
   const season=Number(nfl?.season)||0;
   const through=Math.max(0,Math.min(17,(Number(nfl?.week)||1)-1));
   const verifiedCurrent=season>0&&cached?.cache_version===MANAGER_CACHE_VERSION&&
    Number(cached?.scoring_history?.through_season)===season&&
    Number(cached?.scoring_history?.through_week)>=through;
   if(cached?.career?.length&&cached?.current?.length===32&&verifiedCurrent)
    return json({...cached,cache_hit:true,stale:false,preview_read_only:true});
   // A preview must never write the production Blob cache. The existing
   // strict 32-team/weekly-completeness reader supports read-only reconstruction.
   // Reconstruct only when the cache is missing or incomplete; never invent rows.
   try{
    if(!season)throw Error('Sleeper week unavailable for verified preview freshness');
    const fresh=await managerHistory({persist:false});
    if(fresh?.current?.length!==32||!fresh?.career?.length)
     throw Error('incomplete read-only manager reconstruction');
    return json({...fresh,cache_hit:false,preview_read_only:true});
   }catch(error){
    console.warn('manager-preview-readonly-unavailable',String(error?.message||error));
    return json({error:'Verified manager history unavailable in preview; production backfill disabled.',preview_read_only:true},503);
   }
  }
 }
if(u.searchParams.get('league_week')!==null)return json(await latestCompletedLeagueWeek(Number(u.searchParams.get('league_week'))));if(u.searchParams.get('league_latest')==='1')return json(await latestCompletedLeagueWeek());if(u.searchParams.get('weekly')==='1'){
 // Public newspaper reads must NEVER invoke the old stateful generator.
 // Draft previews still use the existing explicit read-only preview gate.
 if(req.method==='GET'&&u.searchParams.get('preview_editorial')==='1')
  return json(await weeklyReport(req));
 if(req.method!=='GET')return json({error:'GitHub Actions owns Inquirer publication'},405);
 const archive=await broadcastArchive(),latest=archive.reports?.at(-1);
 if(!latest)return json({available:false,reason:'No verified published newspaper yet'});
 return json(reviewedReaderEdition(await broadcastStored(latest.season,latest.week)));
}if(u.searchParams.get('reporters')==='1')return json(await reporterDirectory());if(u.searchParams.get('reporter_archive'))return json(await reporterArchive(u.searchParams.get('reporter_archive')));if(u.searchParams.get('broadcast_archive')==='1')return json(await broadcastArchive());if(u.searchParams.get('broadcast_season')&&u.searchParams.get('broadcast_week')){const edition=await broadcastStored(u.searchParams.get('broadcast_season'),u.searchParams.get('broadcast_week'));return json(req.method==='GET'?reviewedReaderEdition(edition):edition);}if(u.searchParams.get('weekly_awards')==='1')return json(await displayWeeklyAwards(await weeklyAwards()));if(u.searchParams.get('managers')==='1'){const s=store(),cached=await s.get('managers/history-cache.json',{type:'json'}).catch(()=>null),valid=cached?.cache_version===MANAGER_CACHE_VERSION&&cached?.career?.length&&cached.career.some(x=>(Number(x.wins)||0)+(Number(x.losses)||0)>0);if(valid){const nfl=await fetchJson(`${API}/state/nfl`).catch(()=>({})),season=Number(nfl?.season)||0,through=Math.max(0,Math.min(17,(Number(nfl?.week)||1)-1)),fresh=Number(cached?.scoring_history?.through_season)===season&&Number(cached?.scoring_history?.through_week)>=through;if(fresh)return json({...cached,cache_hit:true,stale:false})}return json(await managerHistory())}if(u.searchParams.get('drafts')==='1')return json(await draftAwards());if(u.searchParams.get('draft_records')==='1')return draftRecords(req);if(u.searchParams.get('award_highs')==='1')return awardHighs(req);if(u.searchParams.get('awards')==='1')return awards(req);return json({error:'query required'},400)}catch(e){console.error('league-hub',e);return json({error:'league hub unavailable'},503)}};


// Netlify edge admission limit: cap costly calls across warm instances.
// A minute of normal concurrent league use fits within this budget.
export const config={rateLimit:{action:'rate_limit',aggregateBy:'domain',windowSize:60,windowLimit:600}};
