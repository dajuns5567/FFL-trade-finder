// Roster-only postseason columns: never turn a null opponent or the
// deliberately zeroed Week 14 bye score into a fictional game result.
// All production, market and transaction claims use the supplied evidence.
import {INQUIRER_TEAM_DESKS} from '../inquirer-format-contract.mjs';

const finite=x=>x!=null&&Number.isFinite(Number(x));
const one=x=>Number(x).toFixed(1);
const integer=x=>Math.round(Number(x)).toLocaleString('en-US');
const pick=(rows,n)=>rows[((n%rows.length)+rows.length)%rows.length];
export function composePostseasonRosterColumn(t,{week,salt=0}={}){
 const p=t.playoff_context,a=t.inquirer_article;
 if(week<14||week>17||!p||p.championship_matchup!==false||!a)return t;
 const name=String(t.team_name),id=Number(t.roster_id)||0,seed=id+week+Number(salt||0),record=t.league_context?.record||{};
 const rec=[record.wins,record.losses,...(record.ties?[record.ties]:[])].join('-');
 const status=p.bye_week_matchup?'No. 1 seed advances to the Divisional Round.':p.eliminated?'Eliminated in Week '+p.eliminated_week+'.':'No championship berth.';
 const roster=(t.postseason_roster_facts||t.starter_details||[]).filter(x=>x?.name);
 const rows=roster.map(x=>({...x,actual:(x.recent_form?.series||[]).find(g=>Number(g.week)===week)?.points})).filter(x=>finite(x.actual)).sort((a,b)=>b.actual-a.actual||String(a.id).localeCompare(String(b.id)));
 const top=rows[0],low=rows.length>1?rows.at(-1):null;
 const season=[...roster].filter(x=>finite(x.season_avg)&&Number(x.season_games)>0).sort((a,b)=>b.season_avg-a.season_avg)[0];
 const m=t.value_history_week,hasMarket=m&&[m.value,m.baseline_value,m.delta].every(finite);
 const movers=[...(t.value_history_player_movers?.risers||[]),...(t.value_history_player_movers?.fallers||[])].filter(x=>x.player_name&&finite(x.delta)).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
 const moves=t.transactions||[],manager=t.manager_name||name;
 const facts=t.transaction_player_facts||{};
 const namedMoves=moves.flatMap(tx=>[...(tx.adds||[]).map(x=>({verb:'added',player:facts[String(x)]?.name})),...(tx.drops||[]).map(x=>({verb:'dropped',player:facts[String(x)]?.name}))]).filter(x=>x.player);
 const V=hasMarket?integer(m.value):'unverified',B=hasMarket?integer(m.baseline_value):'unverified',D=hasMarket?integer(m.delta):'unverified';
 const N=String(moves.length);
 const headline=name+': '+(p.bye_week_matchup?'The bye before the storm':p.eliminated?'The winter begins':'The offseason starts here');
 const joke=(list,offset=0)=>pick(list,seed+offset);
 const lead=name+' finished '+rec+'. '+status+' '+(p.bye_week_matchup?'The luxury of a bye is that even the bench cannot ruin it.':joke(['The trophy cabinet will have to survive another winter without renovations.','December has become an unusually expensive scouting trip.','The offseason has arrived without asking permission.','The championship invitation has expired, but the roster bills have not.']));
 const playerDesk=top?top.name+' delivered '+one(top.actual)+' NFL fantasy points in Week '+week+'. '+joke(['At least somebody remembered December was football season.','That is the sort of afternoon that makes a trade inbox dangerous.','A welcome outbreak of competence.','The roster has at least one reason to keep the lights on.'],1)+(rows[1]?' '+rows[1].name+' added '+one(rows[1].actual)+' individual points.':''):'The NFL season continues for '+name+' despite its championship status.';
 const management=manager+' recorded '+N+' roster-side transactions.'+(namedMoves[0]?' The ledger includes '+namedMoves[0].player+', '+namedMoves[0].verb+' this week.':'')+' '+(moves.length?'The transaction wire is apparently immune to playoff elimination.':'The transaction wire enjoyed a quiet afternoon.');
 const hot=low?low.name+' finished the NFL week with '+one(low.actual)+' fantasy points. '+(Number(low.actual)<=0?'That contribution could fit comfortably on a blank receipt.':'Not exactly the sort of number that inspires a bidding war.'):'The depth chart remains an offseason concern for '+name+'.';
 const cool=season?season.name+' averaged '+one(season.season_avg)+' points across '+season.season_games+' NFL weeks. A little recurring production is a welcome antidote to the annual dynasty lottery.':'For '+name+', the next season offers a fresh start rather than a revised scoreboard.';
 const mover=movers[0];
 const market=hasMarket?name+' moved from '+B+' to '+V+' dynasty points, a change of '+D+'. '+(Number(m.delta)>0?'The portfolio found something to celebrate.':Number(m.delta)<0?'Apparently the market has its own holiday expenses.':'The market managed a convincing impression of a parked car.')+(mover?' '+mover.player_name+' moved '+integer(mover.delta)+' dynasty points.':''):'No weekly market figure is available for '+name+'.';
 const fan1=name+' supporters have a '+rec+' regular-season record to discuss all winter. '+joke(['The standings make a remarkably durable conversation starter.','The offseason is long enough for several competing theories.','Dynasty football never runs out of arguments, only Sundays.','The next draft cannot arrive soon enough for the impatient.'],2);
 const fan2=joke(['The trade inbox is cheaper than a stadium renovation, at least until somebody offers a first-round pick.','A roster spot is not a lifetime achievement award.','December is an excellent time to discover that potential and production are different currencies.','The waiver wire offers no refunds for optimism.'],3);
 const finalOutlook=p.bye_week_matchup?name+' returns for the divisional round. The complimentary week of peace is over.':name+' has the rest of the NFL season to watch its dynasty assets. The championship is somebody else’s problem now.';
 const content={lede:[lead],players:[playerDesk],management:[management],'hot-seat':[hot],'cool-throne':[cool],value:[market],sentiment:[fan1,fan2],outlook:[finalOutlook]};
 // Restore omitted desks from the same canonical structure the reader requires.
 // Preserve existing headings, order and invalid/duplicate desks for admission.
 const headings={lede:'The Opening Argument',players:'The Players Behind the Numbers',management:'The Front Office', 'hot-seat':'Under the Microscope','cool-throne':'Credit Where It Is Due',value:'The Dynasty Ledger',sentiment:'From the Stands',outlook:'What Comes Next'};
 const sections=(a.sections||[]).map(s=>({...s,paragraphs:content[s.kind]||[]}));
 for(const kind of INQUIRER_TEAM_DESKS){
  if(sections.some(s=>s.kind===kind))continue;
  const desk={kind,heading:headings[kind],paragraphs:content[kind]};
  const index=kind==='lede'?0:kind==='outlook'?sections.length:sections.findIndex(s=>s.kind==='outlook');
  sections.splice(index<0?sections.length:index,0,desk);
 }
 // The legacy editorial layer normalizes absent names to display strings.
 // Preserve reciprocal bye evidence, but restore the actual null opponent
 // contract for clubs outside the championship bracket.
 const noGame=p.bye_week_matchup!==true;
 const matchupFields=noGame?{opponent_roster_id:null,opponent_name:null,opponent_points:null,opponent_projected:null,opponent_context:null,opponent_roster:null,won:null}:{};
 return {...t,...matchupFields,inquirer_article:{...a,headline,sections,paragraphs:sections.flatMap(s=>s.paragraphs||[]),facts:{...a.facts,opponent_points:null,opponent_context:null,opponent_roster:null,next_opponent_context:null,next_opponent_roster:null}}};
}

// Postseason recap is composed from the bracket, not the placement scoreboard.
// Keep the approved six-beat feature, five sections and reporter assignments.
export function composePostseasonRecap(overview,teams,{week,classification}={}){
 if(week<14||week>17||!classification?.playoffs)return overview;
 const sections=overview?.sections||[];
 if(sections.length!==5||sections[0]?.blocks?.length!==6)return overview;
 const byId=new Map(teams.map(t=>[String(t.roster_id),t])),games=[],seen=new Set();
 const name=t=>String(t.team_name);
 const record=t=>{const r=t.league_context?.record||{};return [r.wins,r.losses,...(r.ties?[r.ties]:[])].join('-')};
 const names=rows=>rows.map(name).join(', ');
 for(const t of teams){
  if(t.playoff_context?.championship_matchup!==true)continue;
  const o=byId.get(String(t.opponent_roster_id));
  if(!o||o.playoff_context?.championship_matchup!==true||String(o.opponent_roster_id)!==String(t.roster_id)||!finite(t.points)||!finite(o.points))continue;
  const key=[String(t.roster_id),String(o.roster_id)].sort().join('|');
  if(seen.has(key))continue;
  seen.add(key);
  const winner=t.playoff_context?.champion||t.playoff_context?.advanced_this_week?t:o;
  const loser=winner===t?o:t;
  games.push({winner,loser,gap:Math.abs(Number(t.points)-Number(o.points))});
 }
 if(!games.length)return overview;
 const round=classification.round||'Playoffs',final=week===17;
 const byes=teams.filter(t=>t.playoff_context?.bye_week_matchup===true);
 const out=teams.filter(t=>t.playoff_context?.championship_matchup===false&&!t.playoff_context?.bye_week_matchup);
 const survivors=teams.filter(t=>t.playoff_context?.alive===true);
 const eliminated=teams.filter(t=>t.playoff_context?.eliminated_this_week===true);
 const champ=games.find(g=>g.winner.playoff_context?.champion)||games[0];
 const close=[...games].sort((a,b)=>a.gap-b.gap)[0];
 const wide=[...games].sort((a,b)=>b.gap-a.gap)[0];
 const score=g=>name(g.winner)+' '+one(g.winner.points)+' – '+name(g.loser)+' '+one(g.loser.points);
 const leaders=[...teams].sort((a,b)=>Number(a.league_context?.standings_rank||999)-Number(b.league_context?.standings_rank||999));
 const recs=rows=>rows.map(t=>name(t)+' ('+record(t)+')').join(', ');
 const performers=teams.flatMap(t=>(t.postseason_roster_facts||[]).map(p=>({t,p,n:(p.recent_form?.series||[]).find(x=>Number(x.week)===week)?.points}))).filter(x=>x.p.name&&finite(x.n)).sort((a,b)=>Number(b.n)-Number(a.n));
 const starter=games.flatMap(g=>[g.winner,g.loser]).flatMap(t=>(t.starter_details||[]).filter(p=>p.name&&finite(p.points)).map(p=>({t,p}))).sort((a,b)=>Number(b.p.points)-Number(a.p.points))[0];
 const movers=[...teams].filter(t=>finite(t.value_history_week?.delta)&&finite(t.value_history_week?.value)).sort((a,b)=>Number(b.value_history_week.delta)-Number(a.value_history_week.delta));
 const up=movers[0],down=movers.at(-1);
 const active=[...teams].sort((a,b)=>(b.transactions||[]).length-(a.transactions||[]).length)[0];
 const bench=games.flatMap(g=>[g.winner,g.loser]).filter(t=>finite(t.best_lineup_miss?.gap)&&t.best_lineup_miss?.starter?.name&&t.best_lineup_miss?.reserve?.name&&t.best_lineup_miss.gap>0).sort((a,b)=>b.best_lineup_miss.gap-a.best_lineup_miss.gap)[0];
 const future=final?'The championship is settled. The next fight is over roster prices and draft capital.':'The next round is '+String(survivors[0]?.playoff_context?.next_round||'the remaining championship stage')+'. A division banner cannot substitute for another advancement.';
 const blocks={
  lead:[
   final?name(champ.winner)+' won the FLEECED! Super Bowl over '+name(champ.loser)+', '+one(champ.winner.points)+'–'+one(champ.loser.points)+'. The title belongs to the winner, not the club with the prettiest regular-season record.':score(close)+'. That '+one(close.gap)+'-point margin belongs to the championship bracket. This is where a manager finds out how little the old standings can do about a bad lineup.',
   final?name(champ.loser)+' ends the championship run as runner-up. The final margin was '+one(champ.gap)+' points; there is no rematch on the league calendar to rescue it.':(games.length===1?name(close.loser)+' leaves the title race after that result.':games.length+' elimination games were completed in the '+round+'. The other clubs moving on from actual games include '+names(games.filter(g=>g!==close).map(g=>g.winner))+'.')
  ],
  standings:[
   'The completed thirteen-game table starts with '+recs(leaders.slice(0,4))+'. Those records are frozen now, whatever the consolation scoreboard says.',
   'Further down the regular-season table sit '+recs(leaders.slice(4,8))+'. A high finish bought access to the playoffs, not permission to skip the work once the field narrowed.'
  ],
  players:[
   starter?starter.p.name+' supplied '+name(starter.t)+' with '+one(starter.p.points)+' fantasy points in championship play. That is the kind of individual contribution worth remembering when management reviews the season.':name(champ.winner)+' finished the round on '+one(champ.winner.points)+'; the individual starter ledger is incomplete.',
   performers[0]?performers[0].p.name+' recorded '+one(performers[0].n)+' fantasy points in NFL Week '+week+' while on the '+name(performers[0].t)+' roster. '+(performers[1]?performers[1].p.name+' gave '+name(performers[1].t)+' another individual observation at '+one(performers[1].n)+'. ':'')+' Player production remains relevant even after championship elimination.':name(champ.loser)+' and '+name(champ.winner)+' have personnel decisions to make using the recorded season sample, not invented individual scores.'
  ],
  decisions:[
   bench?name(bench)+' had '+bench.best_lineup_miss.reserve.name+' outscore '+bench.best_lineup_miss.starter.name+' by '+one(bench.best_lineup_miss.gap)+' from an eligible reserve slot. That is a lineup decision management can actually revisit.':name(wide.winner)+' finished '+one(wide.gap)+' ahead of '+name(wide.loser)+'. Management can review the recorded starter and reserve production without treating an unverified substitution as a guaranteed win.',
   name(active)+' recorded '+(active.transactions||[]).length+' transactions during Week '+week+'. '+(out.length?name(out[0])+' can concentrate its personnel review on the dynasty roster rather than a title matchup.':'The remaining clubs have no reason to confuse roster activity with championship advancement.')
  ],
  league:[
   up?name(up)+' leads the recorded weekly roster-value change at '+integer(up.value_history_week.delta)+' points, closing at '+integer(up.value_history_week.value)+'. Even a playoff winner has to ask whether its assets justify their acquisition cost.':name(leaders[0])+' leads the completed standings; no comparable market observation was supplied for this recap.',
   down?name(down)+' sits at the other end of the measured market movement, '+integer(down.value_history_week.delta)+' points to '+integer(down.value_history_week.value)+'. The trade negotiations do not stop just because the bracket has fewer teams.':name(leaders.at(-1))+' finishes the regular-season table at '+record(leaders.at(-1))+'. Roster construction remains the next job.'
  ],
  outlook:[
   final?name(champ.winner)+' gets the trophy while '+name(champ.loser)+' heads into its next roster review. '+future: (byes.length?names(byes)+' advance as conference No. 1 seeds without an elimination game. ':names(survivors)+' remain in championship contention. ')+future,
   out.length?name(out[0])+' and '+name(out.at(-1))+' have a different assignment: evaluate the remaining NFL production, preserve worthwhile dynasty assets and decide what depth is worth buying before another season.':name(champ.winner)+' and '+name(champ.loser)+' can use the verified roster history to plan their next personnel decisions.'
  ]
 };
 // Each round has its own reporting assignment. Repeating the same
 // normalized analysis with different names and totals fails admission.
 const first=name(leaders[0]),last=name(leaders.at(-1));
 const w=name(champ.winner),l=name(champ.loser);
 const finalists=names(survivors),outs=out.length?name(out[0]):l;
 const best=starter?starter.p.name+' scored '+one(starter.p.points)+' fantasy points for '+name(starter.t):w+' scored '+one(champ.winner.points)+' fantasy points';
 const nfl=performers[0]?performers[0].p.name+' on '+name(performers[0].t)+' recorded '+one(performers[0].n)+' NFL fantasy points':l+' completed its game at '+one(champ.loser.points)+' points';
 const ledger=teams.reduce((n,t)=>n+(t.transactions||[]).length,0);
 const upFact=up?name(up)+' changed '+integer(up.value_history_week.delta)+' dynasty points':first+' finished first in the regular season';
 const downFact=down?name(down)+' closed at '+integer(down.value_history_week.value)+' dynasty points':last+' finished at '+record(leaders.at(-1));
 const lineup=bench?bench.best_lineup_miss.reserve.name+' outscored starter '+bench.best_lineup_miss.starter.name+' by '+one(bench.best_lineup_miss.gap)+' points for '+name(bench):w+' advanced with a recorded score of '+one(champ.winner.points);
 const roundCopy={
  15:{
   deck:'Divisional Sunday settles '+games.length+' elimination games; '+w+' moves forward, while the defeated clubs return to personnel planning.',
   blocks:{
    lead:[score(close)+'. The bye-week bubble wrap came off, and suddenly those lovely regular-season records were worth about as much as expired coupons.', 'The widest recorded gap was '+one(wide.gap)+' points between '+name(wide.winner)+' and '+name(wide.loser)+'. That is not a narrow escape. That is a football-shaped eviction notice.'],
    standings:[first+' entered the bracket with a '+record(leaders[0])+' record, while '+name(leaders[1])+' completed the regular season '+record(leaders[1])+'. Seeding rewarded the previous thirteen games; it does not add points to a divisional lineup.', 'The regular-season ledger also includes '+recs(leaders.slice(4,8))+'. The standings are now suitable for framing, but not for negotiating a return to the bracket.'],
    players:[best+'. Somewhere a rival manager is checking whether the trade deadline has a loophole.', ((starter&&performers[0]&&starter.p.name===performers[0].p.name)?'The rest of the league can only envy that kind of Sunday.':nfl+'. Even the clubs watching the championship from home have something to cheer about.')],
    decisions:[lineup+'. A divisional lineup has fewer chances to recover from an expensive selection mistake. The bench is a wonderful place to store points if the objective is to annoy yourself on Monday.', name(active)+' recorded '+(active.transactions||[]).length+' roster-side moves; '+outs+' now has personnel business beyond the title race. The manager should establish what any proposed acquisition would actually improve.'],
    league:[upFact+'. That measured movement is independent of championship advancement. A club can win a divisional game while still holding assets that deserve a serious price review.', downFact+'. A sensible asking price depends on the football role and the availability of alternatives, not the embarrassment of losing a knockout matchup.'],
    outlook:[finalists+' remain alive. The conference championships will turn two of those remaining clubs into finalists. Four managers still get to pretend they are calm. Two will have to retire that act next week.', outs+' can spend the rest of December shopping for next season. The championship checkout lane is closed.'']
   },
   extra:[
    ['The bye is over','Advancing clubs: '+names(games.map(g=>g.winner))+'.','Divisional elimination: '+names(eliminated)+'.'],
    ['Prices after the divisional round',upFact+'. A portfolio can appreciate even when its owner has no championship game remaining.',downFact+'. Compare the cost of acquiring equivalent roles before accepting the next offer.'],
    ['Lineup review',name(wide.winner)+' scored '+one(wide.winner.points)+' against '+name(wide.loser)+' at '+one(wide.loser.points)+'. The recorded lineup deserves scrutiny in its own right.',ledger+' roster-side transaction entries were recorded; the acquisition ledger is separate from the knockout scoreboard.'],
    ['On to the conference championships',w+' advanced against '+l+' with a score of '+one(champ.winner.points)+' to '+one(champ.loser.points)+'.',finalists+' retain a route to the title; no placement finish can change that field.']
   ],
   takes:[['The cost of a tight game',score(close)+'. A narrow loss makes a recorded reserve advantage particularly interesting, without proving any hypothetical result.'],['The divisional survivor',name(wide.winner)+' earned advancement by '+one(wide.gap)+' points. The opposing manager might prefer to receive the final score in installments.'],['Value outside the bracket',upFact+'. Unfortunately, dynasty points cannot be exchanged for a playoff resurrection.'],['The acquisition alternative',downFact+'. The trade inbox is no place to hold a clearance sale just because December hurt.'],['Transactions without trophies',name(active)+' recorded '+(active.transactions||[]).length+' moves. The waiver wire remains open even when the trophy cabinet does not.']]
  },
  16:{
   deck:'Conference finals send '+finalists+' to the championship; two title runs end before the last Sunday.',
   blocks:{
    lead:[score(close)+'. A conference title is a real accomplishment, but it leaves one substantial task unresolved. The remaining contenders now have a single game between themselves and the league trophy.', name(wide.winner)+' reached the final with a '+one(wide.gap)+'-point edge over '+name(wide.loser)+'. The defeated managers will have plenty of time to inspect what the scoring card did and did not contain.'],
    standings:[recs(leaders.slice(0,3))+' occupy the top regular-season places. The conference finals demonstrate why a league table is not itself a championship certificate; the bracket has an independent result.', 'At the other end, '+last+' closed at '+record(leaders.at(-1))+', alongside '+recs(leaders.slice(-4,-1))+'. Their roster reviews should be judged by the quality of future personnel choices rather than the finished record.'],
    players:[best+'. A player on a conference-final lineup has just supplied a measurable piece of postseason production. That contribution belongs in the personnel discussion whether the manager is celebrating or furious.', nfl+'. Beyond the title games, NFL work can still affect the asking prices of players whose fantasy clubs have already been eliminated from contention.'],
    decisions:[lineup+'. The conference stage offers no subsequent elimination game for a defeated owner to repair that choice. An honest review distinguishes recorded output from information available before kickoff.', 'With '+ledger+' roster-side entries this week, '+name(active)+' is one part of the personnel ledger. '+outs+' need not make a speculative purchase merely to create a new headline.'],
    league:[upFact+'. The market remains open to every manager, including those without a place in the final. The next negotiation should address a football need rather than the emotional result of the bracket.', downFact+'. Owners considering a sale should weigh the role they would surrender against a specific return. A ranking change alone cannot fill a lineup vacancy.'],
    outlook:[finalists+' have the last championship assignment. The eventual winner must be established from that game, not a projection or the old standings; the next edition will report the completed final.', outs+' and '+last+' are already in dynasty planning territory. The useful discussion concerns realistic player prices, attainable alternatives and draft capital rather than an imaginary path back into contention.']
   },
   extra:[
    ['Conference titles decided','Finalists: '+finalists+'.','Conference-final departures: '+names(eliminated)+'.'],
    ['The price of a finalist',upFact+'. Market movement is not a vote for the championship winner.',downFact+'. Examine how the proposed trade would affect the rest of the portfolio.'],
    ['Management before the final',name(close.loser)+' registered '+one(close.loser.points)+' in its conference game; the selection review starts with that actual score.',name(active)+' accounted for '+(active.transactions||[]).length+' of the recorded roster-side entries. Every club still has personnel decisions.'],
    ['One game remains',score(close)+'. '+finalists+' will contest the league title.','There is no championship rematch for '+names(eliminated)+'.']
   ],
   takes:[['A conference title',score(close)+'. The winner has earned a final appearance, not an advance copy of the trophy engraving.'],['The defeated lineup',name(wide.loser)+' finished '+one(wide.gap)+' points behind '+name(wide.winner)+'. Its review belongs in the completed scorebook.'],['A market separate from seeding',upFact+'. The manager still needs to establish whether the valuation can be realized in a useful trade.'],['The price of waiting',downFact+'. Waiting can be reasonable when available offers do not replace the role.'],['The remaining personnel work',ledger+' roster-side moves are on record. Front offices outside the final can investigate opportunities without buying a consolation result.']]
  },
  17:{
   deck:w+' claims the league championship over '+l+'; the final whistle shifts the entire league toward offseason decisions.',
   blocks:{
    lead:[w+' won the FLEECED! Super Bowl over '+l+', '+one(champ.winner.points)+'–'+one(champ.loser.points)+'. The completed final gives the league an actual champion and settles the last question on the championship schedule.', l+' finished as runner-up, '+one(champ.gap)+' points short of the winner. The season’s remaining arguments will concern how the clubs were constructed rather than which team advanced.'],
    standings:[first+' finished the regular season '+record(leaders[0])+', followed in the completed standings by '+recs(leaders.slice(1,4))+'. The final table still matters as a record of regular-season performance; the trophy records a different achievement.', 'For '+last+' and '+recs(leaders.slice(-4,-1))+', the championship is now settled elsewhere. There is no remaining opportunity to improve a completed season record, but plenty of personnel work before the next one.'],
    players:[best+'. The championship score includes this contribution among the actual selected players. Its value to the club deserves examination alongside the future cost of keeping the roster intact.', nfl+'. Individual NFL scoring continues to provide information about dynasty assets even when the fantasy championship calendar is finished. The owner should distinguish those observations from any completed title-game result.'],
    decisions:[lineup+'. This selection belongs in the season-end review. The finished championship cannot be revised by retrospectively assigning a reserve to a different starting slot.', name(active)+' recorded '+(active.transactions||[]).length+' entries in the final issue’s transaction sample. '+outs+' can now evaluate personnel decisions without a pending fantasy elimination game dictating the timetable.'],
    league:[upFact+'. Every team now faces the same broad offseason question: which current asset prices make sense relative to the roles the players actually perform?', downFact+'. A championship celebration and a disappointing season both leave room for disciplined negotiations. Establish what a proposed return adds before moving a useful player.'],
    outlook:[w+' owns the trophy; '+l+' owns the runner-up finish. The official championship is complete and no additional matchup can change those results. Management can turn its attention to the next league season.', outs+' and '+last+' join the rest of the league in evaluating the dynasty roster. Build a realistic offseason acquisition list from recorded production, verified prices and the available draft capital.']
   },
   extra:[
    ['The champion is official','Champion: '+w+'. Runner-up: '+l+'.','The final is complete; no subsequent championship matchup is scheduled.'],
    ['After the trophy',upFact+'. Dynasty negotiations are now the league’s shared agenda.',downFact+'. Consider the players whose expected opportunities support the appraisal.'],
    ['The season-end review',l+' recorded '+one(champ.loser.points)+' in the championship. The completed result stands regardless of any retrospective discussion.',ledger+' roster-side transaction entries were recorded. The next personnel decision belongs to the next chapter, not the finished bracket.'],
    ['The last word',w+' claimed the title at '+one(champ.winner.points)+' points; '+l+' finished at '+one(champ.loser.points)+'.','The dynasty roster remains a continuing investment long after the championship celebration ends.']
   ],
   takes:[['The trophy has an owner',w+' defeated '+l+' by '+one(champ.gap)+' points. That is the championship result, not a prediction about next season.'],['The runner-up’s review',l+' completed the final with '+one(champ.loser.points)+' points. The manager can review the actual lineup without pretending the result is still negotiable.'],['The winter market',upFact+'. The league can now evaluate prices without a pending fantasy title game.'],['The next return',downFact+'. An offseason sale should bring something that improves the roster’s future options.'],['The next personnel agenda',ledger+' roster-side entries close this issue’s transaction sample. Examine the football roles that each additional investment would buy.']]
  }
 };
 const specific=roundCopy[week];
 if(specific)Object.assign(blocks,specific.blocks);
 const headings={lead:'The Championship Scoreboard',standings:'The Final Regular-Season Table',players:'The Players Behind the Numbers',decisions:'Management Under Pressure',league:'The Dynasty Market',outlook:final?'After the Trophy':'The Next Round'};
 const feature={...sections[0],heading:'What Actually Mattered This Week',blocks:sections[0].blocks.map(b=>({...b,heading:headings[b.kind]||b.heading,paragraphs:blocks[b.kind]||b.paragraphs}))};
 feature.paragraphs=feature.blocks.flatMap(b=>b.paragraphs||[]);
 const bracket={...sections[1],heading:final?'Super Bowl: The Bracket Is Finished':round+': Who Advanced and Who Went Home',paragraphs:[
  final?'Champion: '+name(champ.winner)+'. Runner-up: '+name(champ.loser)+'.': 'Game winners: '+names(games.map(g=>g.winner))+'.'+(byes.length?' Bye seeds: '+names(byes)+'.':''),
  final?'The final is complete; no subsequent championship matchup is scheduled.':'Eliminated this round: '+names(eliminated)+'.'
 ]};
 const market={...sections[2],heading:'The Market Does Not Take a Bye',paragraphs:[
  up?'The highest closing roster appraisal among the measured teams belongs to '+name([...movers].sort((a,b)=>b.value_history_week.value-a.value_history_week.value)[0])+'. Paying for dynasty assets is a different proposition from surviving a knockout game.':name(leaders[0])+' finished first on the regular-season table.',
  'The '+out.length+' clubs outside this week’s championship games still have players active in the NFL. Their dynasty portfolios deserve attention without making up a result for a game that cannot affect the title.'
 ]};
 const wire={...sections[3],heading:'The Back Page: Personnel Decisions',paragraphs:[
  'Across the league, the Week '+week+' transaction ledger contains '+teams.reduce((n,t)=>n+(t.transactions||[]).length,0)+' roster-side entries. '+name(active)+' was among the managers represented in that count.',
  'The regular-season records of '+recs(leaders.slice(-3))+' are already complete. Every move from here should be judged on what it adds to the roster, not whether it makes a placement finish prettier.'
 ]};
 const closing={...sections[4],heading:final?'The Trophy Has an Owner':'The Field Gets Smaller',paragraphs:[
  final?name(champ.winner)+' claimed the title with '+one(champ.winner.points)+' points. '+name(champ.loser)+' has the runner-up finish.':name(wide.winner)+' advances at the expense of '+name(wide.loser)+', separated by '+one(wide.gap)+' points.',
  final?'Now the league gets to argue about the price of keeping that championship roster intact.': 'There are '+survivors.length+' championship contenders left. Nobody outside that field can trade a consolation result for a ticket back in.'
 ]};
 const resultSections=[feature,bracket,market,wire,closing].map((s,i)=>{const copy={...s};if(s!==feature){delete copy.blocks;if(specific){const [heading,...paragraphs]=specific.extra[i-1];copy.heading=i===1?(final?'Super Bowl: The Bracket Is Finished':round+': Who Advanced and Who Went Home'):heading;copy.paragraphs=paragraphs;}}return copy});
 // A separate editorial argument for each existing back-page slot.
 const takes=[
  ()=>({title:'The closest championship call',take:score(close)+'. A '+one(close.gap)+'-point margin leaves very little room for a manager to congratulate the entire lineup.'}),
  ()=>({title:'The largest championship margin',take:name(wide.winner)+' finished '+one(wide.gap)+' ahead of '+name(wide.loser)+'. A favorable result should not make the front office immune to criticism of individual roster spots.'}),
  ()=>({title:'The market leader',take:up?name(up)+' recorded a roster-value change of '+integer(up.value_history_week.delta)+'. Before shopping for replacements, management ought to know which assets actually became more expensive.':name(leaders[0])+' led the regular-season standings at '+record(leaders[0])+'.'}),
  ()=>({title:'A price worth revisiting',take:down?name(down)+' finished the measured period at '+integer(down.value_history_week.value)+' dynasty points. A depressed price alone is a lousy reason to sell a player who still has a job.':name(leaders.at(-1))+' closed the regular season '+record(leaders.at(-1))+'.'}),
  ()=>({title:'The roster wire',take:name(active)+' recorded '+(active.transactions||[]).length+' transactions this week. There is no prize for the manager who makes the most noise on waivers.'})
 ];
 const hotTakes=(overview.hot_takes||[]).slice(0,takes.length).map((h,i)=>({...h,...(specific?{title:specific.takes[i][0],take:specific.takes[i][1]}:takes[i]())}));
 // Keep publication admission in charge of quality; never loosen its gates.
 return {...overview,headline:'Fleeced! Weekly Recap — '+classification.label,deck:specific?specific.deck:round+': '+games.length+' championship games, '+survivors.length+' surviving clubs, and the roster decisions beyond the bracket.',sections:resultSections,paragraphs:resultSections.flatMap(s=>s.paragraphs||[]),hot_takes:hotTakes};
}
