// League Hub adapter: use the existing championship validator, not a second bracket engine.
import {championshipContext,scheduledWildcardByePair} from './inquirer-championship-context.mjs';
export function verifiedLeaguePlayoffWeek({week,completedThrough,rosters,conferenceById,regular,matchups,wildcardMatchups,bracket=[]}){
 if(!Number.isInteger(week)||week<14||week>17||completedThrough<week)throw Error('Not a completed FFL playoff week');
 const wild=wildcardMatchups||matchups;
 const byePair=scheduledWildcardByePair({rosters,conferenceById,wildcardMatchups:wild,regular});
 const result=championshipContext({week,bracket,rosters,conferenceById,matchups,wildcardMatchups:wild,byePair});
 const eligible=matchups.filter(m=>result.contexts[String(m.roster_id)]?.championship_matchup);
 const expected={14:12,15:8,16:4,17:2}[week];
 if(eligible.length!==expected||new Set(eligible.map(m=>String(m.roster_id))).size!==expected)throw Error('Incomplete championship results');
 return {...result,eligible,verifiedRosterCount:32,eligibleRosterCount:expected};
}
