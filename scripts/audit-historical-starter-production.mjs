// Explicit read-only Sleeper audit. No storage, deployment or production function calls.
import {summarizeVerifiedRegularWeek} from '../fleeced-historical-regular-selection-v1.mjs';
import {summarizeVerifiedPlayoffWeek} from '../fleeced-historical-playoff-selection-v1.mjs';
const chain=[[2026,'1316867686394769408','1180251688940855296'],[2025,'1180251688940855296','1113982138841436160'],[2024,'1113982138841436160',null]];
async function get(path){const r=await fetch('https://api.sleeper.app/v1'+path,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();}
const nfl=await get('/state/nfl');
if(Number(nfl.season)!==2026||!Number.isInteger(Number(nfl.week)))throw Error('Unexpected NFL season/week');
let total=0,blocked=0,missing=0,differences=0;
for(const [season,leagueId,previous] of chain){
 const prefix='/league/'+leagueId;
 const league=await get(prefix);
 if(String(league.league_id)!==leagueId||Number(league.season)!==season||(league.previous_league_id??null)!==previous)throw Error('League chain mismatch');
 const scored=Number(league.settings?.last_scored_leg);
 if(!Number.isInteger(scored)||scored<13||scored>17)throw Error('Invalid completion boundary');
 const completedThrough=season===2026?Math.min(scored,Number(nfl.week)-1,15):Math.min(scored,17);
 const [rosters,bracket]=await Promise.all([get(prefix+'/rosters'),get(prefix+'/winners_bracket')]);
 const rows={};
 for(let w=1;w<=completedThrough;w+=4)await Promise.all(Array.from({length:Math.min(4,completedThrough-w+1)},(_,i)=>w+i).map(async week=>{rows[week]=await get(prefix+'/matchups/'+week)}));
 const regular=Object.fromEntries(rosters.map(r=>[String(r.roster_id),{record:{wins:0,losses:0,ties:0}}]));
 const conferenceById=Object.fromEntries(rosters.map(r=>{const name=String(league.metadata?.['division_'+r.settings?.division]||'').trim().toUpperCase();return [String(r.roster_id),name.startsWith('AFC')?'AFC':name.startsWith('NFC')?'NFC':''];}));
 let regularValid=true;
 const summary={season,completedThrough,weeksPassed:0,games:0,missingScores:0,incompleteGames:0,officialDifferences:0,recordedStarterPoints:0,blockedWeeks:[]};
 for(let week=1;week<=completedThrough;week++){
  try{
   const matchups=rows[week],common={leagueId,season,sourceRevision:'sleeper-readonly-audit',week,completedThrough,rosters,matchups};
   if(week>13&&!regularValid)throw Error('Regular season evidence incomplete');
   const result=week<=13?summarizeVerifiedRegularWeek(common):summarizeVerifiedPlayoffWeek({...common,regular,conferenceById,bracket,wildcardMatchups:rows[14]});
   if(week<=13)for(const m of matchups){const o=matchups.find(x=>x.matchup_id===m.matchup_id&&x.roster_id!==m.roster_id);regular[String(m.roster_id)].record[m.points>o.points?'wins':m.points<o.points?'losses':'ties']++;}
   summary.weeksPassed++;summary.games+=result.games.length;
   for(const g of result.games){summary.missingScores+=g.missingScores??0;if(g.status!=='complete')summary.incompleteGames++;if(g.officialMinusStarter!==null&&Math.abs(g.officialMinusStarter)>0.0001)summary.officialDifferences++;if(g.starterPoints!==null)summary.recordedStarterPoints+=g.starterPoints;}
  }catch(e){if(week<=13)regularValid=false;summary.blockedWeeks.push({week,reason:String(e.message).slice(0,300)});}
 }
 console.log(JSON.stringify(summary));total+=summary.weeksPassed;blocked+=summary.blockedWeeks.length;missing+=summary.incompleteGames;differences+=summary.officialDifferences;
}
console.log(JSON.stringify({weeksPassed:total,blockedWeeks:blocked,incompleteGames:missing,officialDifferences:differences,verdict:blocked||missing||differences?'RECONCILIATION_REQUIRED':'SELECTION_AND_SCORE_SUM_PASS',franchiseContinuityVerified:false}));
if(blocked||missing||differences)process.exitCode=1;
