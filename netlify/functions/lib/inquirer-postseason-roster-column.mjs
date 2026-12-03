// Roster-only postseason columns: never turn a null opponent or the
// deliberately zeroed Week 14 bye score into a fictional game result.
// All production, market and transaction claims use the supplied evidence.
const finite=x=>x!=null&&Number.isFinite(Number(x));
const one=x=>Number(x).toFixed(1);
const integer=x=>Math.round(Number(x)).toLocaleString('en-US');
const pick=(rows,n)=>rows[((n%rows.length)+rows.length)%rows.length];
export function composePostseasonRosterColumn(t,{week,salt=0}={}){
 const p=t.playoff_context,a=t.inquirer_article;
 if(week<14||week>17||!p||p.championship_matchup!==false||!a)return t;
 const name=String(t.team_name),id=Number(t.roster_id)||0,seed=id+week+Number(salt||0),record=t.league_context?.record||{};
 const rec=[record.wins,record.losses,...(record.ties?[record.ties]:[])].join('-');
 const status=p.bye_week_matchup?'The conference’s No. 1 seed advances to the Divisional Round without an elimination game.':p.eliminated?'Championship contention ended in Week '+p.eliminated_week+'.':'The championship field did not include this roster.';
 const roster=(t.postseason_roster_facts||t.starter_details||[]).filter(x=>x?.name);
 const rows=roster.map(x=>({...x,actual:(x.recent_form?.series||[]).find(g=>Number(g.week)===week)?.points})).filter(x=>finite(x.actual)).sort((a,b)=>b.actual-a.actual||String(a.id).localeCompare(String(b.id)));
 const top=rows[0],second=rows[1],low=rows.at(-1),season=[...roster].filter(x=>finite(x.season_avg)&&Number(x.season_games)>0).sort((a,b)=>b.season_avg-a.season_avg)[0];
 const m=t.value_history_week,hasMarket=m&&[m.value,m.baseline_value,m.delta].every(finite);
 const movers=[...(t.value_history_player_movers?.risers||[]),...(t.value_history_player_movers?.fallers||[])].filter(x=>x.player_name&&finite(x.delta)).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
 const mover=movers[0],moves=t.transactions||[],manager=t.manager_name||name;
 const facts=t.transaction_player_facts||{};
 const namedMoves=moves.flatMap(tx=>[...(tx.adds||[]).map(x=>({verb:'added',player:facts[String(x)]?.name})),...(tx.drops||[]).map(x=>({verb:'dropped',player:facts[String(x)]?.name}))]).filter(x=>x.player);
 const subject=top?.name||season?.name||name,weak=low?.name||name;
 const anchor=season?season.name+' averaged '+one(season.season_avg)+' fantasy points across '+season.season_games+' recorded NFL weeks.':name+' finished the regular season '+rec+'.';
 const evidence=top?top.name+' produced '+one(top.actual)+' fantasy points in NFL Week '+week+'.':anchor;
 const headline=pick([
  name+': The Dynasty Ledger Stays Open',
  'The Next Roster Decision at '+name,
  subject+' and the Long View for '+name,
  name+': No Vacation From Roster Building',
  'The '+name+' Offseason Homework',
  'The Price of Patience at '+name,
  name+' Turn Toward the Next Decision',
  'A Roster Worth Reexamining: '+name
 ],seed);
 const lead=pick([
  'The regular-season record for '+name+' reads '+rec+'. '+status+' The front office can use the remaining NFL production to assess its depth; the championship is not the only reason to pay attention to these players.',
  status+' For '+name+', the '+rec+' regular-season record is already fixed. Put the trophy talk away and look at the dynasty roster: the expensive decisions come when the calendar no longer offers an easy excuse.',
  name+' closed Week 13 at '+rec+'. '+status+' There is still a roster to build, and NFL performance in Week '+week+' offers material for judging which contracts of confidence should survive the winter.',
  status+' The '+rec+' regular-season ledger belongs to '+name+'. This is an opportunity to judge player roles and prices with a longer horizon instead of buying whatever headline happened to be loudest.'
 ],seed);
 const playerFact=top?pick([
  evidence+' '+(second?second.name+' followed at '+one(second.actual)+'. ':'')+' Management should compare those contributions with the players’ longer production histories before declaring the depth chart fixed.',
  'For '+name+', the most productive tracked NFL player in Week '+week+' was '+top.name+' at '+one(top.actual)+' fantasy points. '+(second?'The '+one(second.actual)+' from '+second.name+' offers another roster data point. ':'')+' One week is a poor substitute for a dynasty valuation.',
  evidence+' '+(top.real_stat_line?'The recorded NFL line: '+top.real_stat_line.replaceAll(' • ', ', ')+'. ':'')+' The important question for '+name+' is whether that role is durable enough to justify future investment.',
  'Put '+top.name+' under the microscope for '+name+': '+one(top.actual)+' fantasy points in NFL Week '+week+'. '+(second?'Meanwhile '+second.name+' registered '+one(second.actual)+'. ':'')+' Compare roles and production before deciding which asset is expendable.'
 ],seed+1):anchor+' The longer production sample is the appropriate basis for roster evaluation while fresh individual statistics remain unavailable.';
 const management=pick([
  manager+' recorded '+moves.length+' roster transactions this week. '+(namedMoves[0]?manager+' '+namedMoves[0].verb+' '+namedMoves[0].player+'. ':'')+' Every available roster spot has an opportunity cost; keep the ones with a plausible path to sustained NFL work.',
  'For '+manager+', the transaction ledger shows '+moves.length+' moves during Week '+week+'. '+(namedMoves[0]?namedMoves[0].player+' was among the players involved. ':'')+' The priority now should be identifying inexpensive depth before the market prices in a larger role.',
  name+' logged '+moves.length+' transactions. '+(namedMoves[0]?manager+' '+namedMoves[0].verb+' '+namedMoves[0].player+'. ':'')+' That is a reasonable time to reassess the balance between proven veterans and assets whose next-season opportunities are still uncertain.',
  'There are '+moves.length+' recorded moves on the '+name+' ledger for Week '+week+'. '+(namedMoves[0]?namedMoves[0].player+' appears in that activity. ':'')+' A careful manager can use the rest of the NFL season to examine which reserve players merit scarce roster space.'
 ],seed+2);
 const hot=pick([
  (low?weak+' registered '+one(low.actual)+' fantasy points in the latest NFL week. ':anchor+' ')+' The concern for '+name+' is dependable depth. Investigate role and opportunity before paying to fix a weakness that might only be temporary.',
  'Start the uncomfortable review with '+weak+'. '+(low?'This NFL week produced '+one(low.actual)+' fantasy points. ':'')+' A weak production sample deserves scrutiny, but '+manager+' should establish whether the problem is usage, availability or a genuinely declining asset.',
  'Pressure belongs on the weakest productive roles at '+name+'. '+(low?weak+' posted '+one(low.actual)+' this NFL week. ':'')+' A roster decision requires a wider sample, especially if selling now would mean accepting a depressed dynasty price.',
  (low?'The latest NFL total for '+weak+' was '+one(low.actual)+' fantasy points. ':anchor+' ')+' Put the uncomfortable questions to '+manager+': is the role sustainable, and can the roster afford to devote another slot to the same kind of uncertainty?'
 ],seed+3);
 const cool=pick([
  anchor+' For '+name+', a player with demonstrated repeatable production deserves more attention than a shiny speculative replacement. Review age, usage and price before committing to either choice.',
  anchor+' The roster-building argument at '+name+' should start with proven contribution and realistic future workload. A player’s value depends on more than the best highlight from one NFL Sunday.',
  anchor+' That provides '+manager+' a concrete starting point when assessing future roster construction. Keep the reliable production in view while comparing the cost of improving other positions.',
  anchor+' Assess '+name+' against that longer sample rather than chasing the last attractive headline. The sensible goal is a core of players whose expected roles justify their acquisition costs.'
 ],seed+4);
 const value=hasMarket?pick([
  name+' moved from '+integer(m.baseline_value)+' to '+integer(m.value)+' dynasty points, a change of '+integer(m.delta)+'. '+(mover?mover.player_name+' moved '+integer(mover.delta)+' in the same window. ':'')+' Consider whether the new prices justify any change in the roster’s long-term allocation.',
  'The market priced '+name+' at '+integer(m.value)+', versus '+integer(m.baseline_value)+' at the prior observation. '+(mover?mover.player_name+' changed by '+integer(mover.delta)+' points. ':'')+' Compare acquisition cost with sustainable production before acting on that valuation movement.',
  'For '+name+', the recorded dynasty change was '+integer(m.delta)+', ending at '+integer(m.value)+'. '+(mover?mover.player_name+' accounted for an individual market move of '+integer(mover.delta)+'. ':'')+' The useful decision is which players warrant that price over multiple seasons.',
  'A '+integer(m.delta)+'-point market change brings '+name+' to '+integer(m.value)+' from '+integer(m.baseline_value)+'. '+(mover?mover.player_name+' shifted '+integer(mover.delta)+' in the measured period. ':'')+' Let the roster’s needs determine how aggressively to pursue a trade.'
 ],seed+5):'No verified market movement is available for '+name+'.';
 const fan1=pick([
  'Fans of '+name+' have the '+rec+' regular-season record to argue about. The productive debate is whether the roster can become more reliable without sacrificing its best long-term assets.',
  'At '+name+', the supporters can start with '+rec+' and ask which personnel decisions actually deserve to survive. A fresh dynasty plan is more useful than endlessly relitigating the standings.',
  'The '+name+' fan base has plenty of reason to scrutinize '+manager+' after a '+rec+' regular season. A credible plan must balance near-term production with the value already invested in the roster.',
  'For the '+name+' faithful, '+rec+' is the completed regular-season record. Attention ought to turn to the players who can still improve the club, not some imaginary shortcut back to the top.'
 ],seed+6);
 const fan2=pick([
  'If '+subject+' is part of the plan, the next question is how to assemble dependable support around that asset. Impatience is a costly negotiating partner.',
  'Supporters should ask '+manager+' what the next acquisition actually improves. A move that only makes the conversation louder does not solve a thin roster.',
  'The sensible fan argument at '+name+' concerns the price of acquiring sustainable depth. Excitement is cheap right up until somebody includes a draft pick.',
  'Before the crowd demands a roster overhaul, compare the longer production from '+subject+' with the current market price. Trading simply to announce activity is an expensive hobby.'
 ],seed+7);
 const outlook=pick([
  'For '+name+', '+(p.bye_week_matchup?'the Divisional Round is next; preparation should prioritize reliable active players.':'the next decisions belong to roster construction.')+' Reassess '+subject+' using actual NFL usage and the verified dynasty price, then decide where the roster needs investment.',
  (p.bye_week_matchup?'Both conference bye seeds advance, and '+name+' can prepare for Week 15.':name+' can direct attention to next-season depth.')+' Evaluate '+subject+' alongside the available alternatives rather than paying a premium for an isolated performance.',
  'My priority for '+manager+': '+(p.bye_week_matchup?'build a dependable Divisional Round lineup.':'identify the positions with the least secure long-term roles.')+' Start with '+subject+' and compare the cost of improving the roster to the production already available.',
  name+' '+(p.bye_week_matchup?'enter the Divisional Round with their championship path intact.':'have a dynasty roster to refine.')+' Keep the recorded production of '+subject+' in perspective. The best next decision depends on price, role and the needs of the rest of the club.'
 ],seed+8);
 // Expand the roster analysis with independent sample and role evidence.
 // A single tracked player is not simultaneously a team-wide strength and weakness.
 const sample=rows.length===0
  ? name+' has no verified individual NFL Week '+week+' scoring sample in the available roster data. That leaves role and workload as open scouting questions; a missing observation is not a score of zero.'
  : rows.length===1
   ? 'The available NFL Week '+week+' scoring sample for '+name+' contains one player, '+subject+'. That is evidence about an individual, not a basis for grading the entire roster or declaring another position a weakness.'
   : 'The '+rows.length+' tracked players with NFL Week '+week+' scoring evidence for '+name+' span '+one(low.actual)+' to '+one(top.actual)+' fantasy points. That range describes individual production, not a FLEECED! matchup result or an optimized lineup total.';
 const compare=top&&finite(top.season_avg)&&Number(top.season_games)>0
  ? subject+' has a recorded season average of '+one(top.season_avg)+' over '+top.season_games+' NFL weeks. The latest observation is '+(Math.abs(top.actual-Number(top.season_avg))<0.05?'level with that average':one(Math.abs(top.actual-Number(top.season_avg)))+' points '+(top.actual>Number(top.season_avg)?'above':'below')+' that average')+'. Use that comparison to identify a role worth investigating rather than treating one performance as a permanent change in ability.'
  : 'There is no comparable verified season average for the latest leading player on '+name+'. Until that sample is available, a manager should separate a watch-list candidate from a player whose acquisition price can be justified by repeated production.';
 const planning=p.bye_week_matchup
  ? 'The bye gives '+manager+' a chance to review player availability and the evidence for each starting position before Week 15. No fabricated head-to-head result is necessary to explain why a conference seed has advanced.'
  : 'For '+manager+', the next roster review should separate players with a credible recurring NFL role from speculative depth. The completed '+rec+' league record supplies the historical context; it does not determine which individual asset should be bought or sold.';
 const hotRead=rows.length===1
  ? 'With only '+subject+' represented in the available weekly scoring sample, '+manager+' cannot identify the weakest position from these numbers alone. Review the roles of the unmeasured players before declaring a roster emergency.'
  : hot;
 const content={lede:[lead],players:[playerFact,sample,compare],management:[management],'hot-seat':[hotRead],'cool-throne':[cool],value:[value],sentiment:[fan1,fan2],outlook:[outlook,planning]};
 const sections=(a.sections||[]).map(s=>({...s,paragraphs:content[s.kind]||[]}));
 return {...t,inquirer_article:{...a,headline,sections,paragraphs:sections.flatMap(s=>s.paragraphs||[]),facts:{...a.facts,opponent_points:null,opponent_context:null,opponent_roster:null,next_opponent_context:null,next_opponent_roster:null}}};
}
