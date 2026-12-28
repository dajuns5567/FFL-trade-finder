// Explicit FFL playoff-only adapter; caller must certify league/season identity
// and completedThrough from authoritative records. No fetching or mutation.
import {verifiedLeaguePlayoffWeek} from './netlify/functions/lib/league-hub-verified-playoff-week.mjs';
import {summarizeStarterContributions} from './fleeced-starter-contributions-v1.mjs';
export function summarizeVerifiedPlayoffWeek({leagueId,season,sourceRevision,completedThrough,...evidence}={}){
 if(![2024,2025,2026].includes(season)||!Number.isInteger(completedThrough)||completedThrough<14||completedThrough>17)throw new TypeError('Unsupported FFL season or completion boundary');
 const result=verifiedLeaguePlayoffWeek({...evidence,completedThrough});
 const week=evidence.week;
 return summarizeStarterContributions({leagueId,season,sourceRevision,
 eligibleGames:result.eligible.map(m=>({week,roster_id:m.roster_id,completed:true,phase:'championship'})),
 weeks:[{week,matchups:result.eligible}]});
}
