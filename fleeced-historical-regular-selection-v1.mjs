// FFL historical regular-season selection only. Completion and league identity
// must be certified by the caller; never infer completion from scores.
import {summarizeStarterContributions} from './fleeced-starter-contributions-v1.mjs';
export function summarizeVerifiedRegularWeek({leagueId,season,sourceRevision,week,completedThrough,rosters,matchups}={}){
 if(![2024,2025,2026].includes(season)||!Number.isInteger(week)||week<1||week>13||!Number.isInteger(completedThrough)||completedThrough<week||completedThrough>17)throw new TypeError('Unsupported season or incomplete regular week');
 const validId=x=>Number.isSafeInteger(x)&&x>0;
 if(!Array.isArray(rosters)||rosters.length!==32||rosters.some(r=>!validId(r?.roster_id)))throw new TypeError('Invalid roster coverage');
 const ids=new Set(rosters.map(r=>r.roster_id));
 if(ids.size!==32||!Array.isArray(matchups)||matchups.length!==32)throw new TypeError('Incomplete roster coverage');
 const seen=new Set(),groups=new Map();
 for(const m of matchups){
  if(!ids.has(m?.roster_id)||seen.has(m.roster_id)||!validId(m.matchup_id)||typeof m.points!=='number'||!Number.isFinite(m.points))throw new TypeError('Invalid regular matchup evidence');
  seen.add(m.roster_id);groups.set(m.matchup_id,(groups.get(m.matchup_id)||0)+1);
 }
 if(groups.size!==16||[...groups.values()].some(n=>n!==2))throw new TypeError('Invalid regular matchup pairing');
 return summarizeStarterContributions({leagueId,season,sourceRevision,eligibleGames:matchups.map(m=>({week,roster_id:m.roster_id,completed:true,phase:'regular'})),weeks:[{week,matchups}]});
}
