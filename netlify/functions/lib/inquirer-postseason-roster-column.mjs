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
 const subject=top?.name||season?.name||name,weak=low?.name||subject;
 const W=top?subject+' ('+one(top.actual)+' fantasy points)':'No verified individual fantasy points for NFL Week '+week;
 const S=season?season.name+' ('+one(season.season_avg)+' per game, '+season.season_games+' weeks)':'No verified season average';
 const L=low?weak+' ('+one(low.actual)+' points)':'The unmeasured depth';
 const V=hasMarket?integer(m.value):'unverified',B=hasMarket?integer(m.baseline_value):'unverified',D=hasMarket?integer(m.delta):'unverified';
 const N=String(moves.length),F=namedMoves[0]?namedMoves[0].player:'the reserve list';
 const P=p.bye_week_matchup?'Week 15 lineup':'next roster review';
 const context={name,manager,rec,status,W,S,L,V,B,D,N,F,P,subject,weak,week};
 // Independent arguments, not synonym-swaps: each row has its own
 // reporting thesis and nine desk paragraphs. Rotate the assignment with
 // the week so a club does not receive its previous analysis verbatim.
 const bank=[
 ['The depth audit',
  '{name}: {rec}. {status} Depth gets the microscope today. A dynasty club needs substitutes for bad Sundays, not just expensive starters. The reserve list is where a manager can buy some insurance without paying the starter premium.',
  'The NFL sample for {name} begins with {W}. Put that contribution beside {S}. The useful distinction is between a player who can repeat his work and a player whose best afternoon makes the depth chart look deceptively healthy.',
  '{manager} logged {N} transactions. Examine {F} before adding another speculative reserve. Every new signing should have a plausible opening on the real depth chart; accumulating names without a role is basically collecting expensive refrigerator magnets.',
  'The uncomfortable inspection starts with {L}. Can the player earn more NFL work? If the supporting cast offers nothing but uncertainty, the next injury will expose the budget. Do not spend first-round capital on a disposable patch.',
  '{S} anchors the evaluation. That is a better place to begin than a waiver-wire rumour. Credit belongs to useful production over a substantial sample; the dynasty price still needs to leave room for supporting talent.',
  '{name} closed at {V}, from {B}; change: {D} dynasty points. Check whether the appraisal already charges for future improvement. A reserve who costs starter money had better offer something more than a hopeful depth-chart projection.',
  'Fans can argue about {rec} in the group chat without learning a thing about the bench. Ask which reserves could cover a missing starter and which would simply provide company on the injured list.',
  'There is no parade for the manager who accumulates the longest list of backup running backs. The supporters of {name} deserve a succession plan, not a souvenir collection.',
  'For the {P}, put realistic replacement costs beside {subject}. Spend where the depth actually breaks down.'],
 ['The core investment',
  '{status} The completed {rec} belongs to {name}. Strip away the weekly noise and ask which players warrant another season of investment. A dynasty core should survive more than the latest mood swing in the league.',
  '{W} provides the current production observation for {name}. Over the broader sample, note {S}. Compare both before setting an asking price; the player with the flashiest Sunday is not automatically the cornerstone.',
  'The {N} moves credited to {manager} merit a closer look at {F}. A manager should know whether the next acquisition complements an existing strength or merely duplicates it. Buying the same role twice is not a strategy.',
  'Review {L} against the cost of an alternative. A temporary dip can create a discount; repeated inability to earn useful work is a different problem. The roster must distinguish between those two situations before negotiating.',
  'For the longer investment case, consider {S}. Useful output over multiple NFL weeks can support a sensible retention decision. It does not require the front office to surrender every future pick for a matching name.',
  'The dynasty ledger for {name}: {B} to {V}, a net {D}. Price is part of the argument, not the entire argument. If the return offered is smaller than the likely production sacrificed, the phone can stay unanswered.',
  'The fan forum will inevitably nominate an untouchable player. Before putting a velvet rope around {subject}, supporters should consider the offers they would actually refuse and the holes they still need filled.',
  'At {rec}, the club has a completed record rather than a command to rebuild. Treating every familiar jersey as sacred is how a sentimental owner winds up holding an expensive garage sale.',
  'Set the investment limit for the {P}. Protect recurring production without ruling out a useful return.'],
 ['The workload inquiry',
  '{name} finished {rec}. {status} The question now is workload, not reputation. Players earn fantasy value through real opportunities; a famous surname sitting behind somebody on Sunday is not providing much comfort to a dynasty owner.',
  'For the latest NFL work on {name}, examine {W}. The longer reading is {S}. Compare opportunities alongside scoring before making a personnel forecast. A big afternoon may reveal a developing role, or just a fortunate touchdown.',
  '{manager} has {N} roster entries in the transaction log. Start with {F}. Before opening the wallet, determine whether a prospect has a plausible route to snaps, targets or carries rather than relying on a depth-chart rumour.',
  '{L} needs scrutiny, not a verdict based on one total. Check availability and the role behind the scoring evidence. Paying for a solution before identifying the problem is a fine way to end up with two problems.',
  'Give {S} its due in the personnel discussion. The valuable feature of a recurring contribution is that management can plan around it. Compare future opportunity to the production already visible instead of rewarding a compelling highlight.',
  '{D} is the measured dynasty movement for {name}; the closing mark is {V}, previously {B}. Ask whether current offers reflect role security. The most entertaining argument on social media cannot turn an uncertain workload into a reliable one.',
  'Listen to the stadium crowd debate {subject} and somebody will demand more opportunity. The owner cannot call NFL plays from the fantasy app. What management can control is the acquisition price.',
  'The {rec} season offers plenty to complain about without demanding impossible guarantees. Supporters should reserve their loudest criticism for investments that fail the role test.',
  'In the {P}, identify roles that could expand. Verify the opportunity before bidding.'],
 ['The trade counter',
  '{status} A {rec} finish gives {name} a reason to evaluate the trade counter. The aim is not to win a negotiation screenshot; it is to leave the roster with assets the manager can put to use.',
  'The latest scoring evidence for {name} is {W}; the season reference is {S}. Neither tells management what the next owner will offer. Use the football evidence to set a reservation price before entering a negotiation.',
  'Transactions recorded for {manager}: {N}. The first inquiry should involve {F}. What roster problem would a deal solve? Trading merely because a league mate sent an attractive graphic is not exactly advanced financial planning.',
  'Look at {L} before deciding which offer to accept. One weak observation need not trigger a fire sale. Establish whether a discount reflects a legitimate change in opportunity or a buyer hoping for a bargain.',
  'For an asset worth keeping, start with {S}. A recurring NFL role gives the seller leverage, provided the price does not ignore future risk. There is no obligation to take the first offer that arrives.',
  'At {V}, compared with {B}, {name} changed by {D} dynasty points. A valuation is a reference for negotiation. The actual return should include assets suited to the roster instead of a pile of inconvenient loose change.',
  'The group chat loves declaring a trade winner five minutes after an offer is accepted. Supporters of {name} should ask who actually acquired a useful role at a sensible cost.',
  'The club is {rec} for the completed season. An angry fan demanding immediate action does not have to replace the assets traded away. The manager does.',
  'Bring actual offers to the {P}. Decline the deals that merely rearrange the problem.'],
 ['The succession plan',
  '{name}: {rec}. {status} Succession deserves attention before the next depth chart is set. Identify which useful players may need replacements eventually; a manager should not discover the need only after the available options become expensive.',
  'The Week {week} observation is {W}. Compare it with {S} on the {name} roster. A useful output today and a secure position tomorrow are related questions, but the front office should not treat them as identical.',
  'The ledger credits {manager} with {N} transactions. Review {F} for a credible future role. A reserve selected as a successor needs an actual path toward opportunity, not simply a birthday that looks appealing on a spreadsheet.',
  'Put {L} through the succession review. If a role becomes less secure, the manager needs options; if this is merely a quiet week, there is no reason to finance an emergency purchase. Investigate the difference.',
  'Consider {S} when deciding what proven talent to retain. It is possible to plan for a replacement while still appreciating the player who is producing now. The old contributor does not need to disappear for planning to begin.',
  'The value of {name} moved {D}, from {B} to {V}. Review what is already priced into developmental assets. A player who has not earned his job yet should not be priced as if the promotion is guaranteed.',
  'Fans in the stands will call for a youth movement at the first disappointing performance. Before ordering a new wardrobe for {subject}, consider whether the replacements can actually earn NFL touches.',
  'At {rec}, the supporter base has no need for a panic sale. The next useful veteran and the next promising prospect can coexist without anybody declaring ideological war.',
  'Make the succession list for the {P}. Keep a replacement budget before the need becomes obvious.'],
 ['The price of certainty',
  '{status} With {rec} on the final regular-season ledger, {name} must examine what it pays for certainty. Production matters, but every supposedly safe asset carries a price. Paying the maximum for comfort can create weaknesses elsewhere.',
  '{W} is the observed output for {name}; {S} provides another useful reference. Look at the repeatable component of those contributions. Management should not pay an extra premium just because a player has become familiar.',
  '{manager} made {N} recorded moves. Assess {F} through the cost of comparable alternatives. If two players offer similar opportunities, the less glamorous one may be the better addition. A trophy for brand recognition is not on the schedule.',
  'The concern behind {L} is uncertainty about dependable work. Check the role before calling it a permanent weakness. A roster can carry risk deliberately, but only if the rest of its construction can absorb that risk.',
  '{S} supports a discussion about reliability. Before buying another established contributor, decide whether that acquisition improves the lineup enough to justify the price. Safety without a sensible cost can be a very expensive luxury.',
  'The current figure for {name} is {V}; the prior mark was {B}, with {D} in movement. Compare the asking prices for alternative players. A reliable starter may be worth paying for without being worth every asset on the roster.',
  'The fans on the message board will probably want a guarantee from {manager}. There are no guarantees on an NFL injury report. They can reasonably demand that the roster has affordable alternatives when something goes wrong.',
  'A completed {rec} does not assign a fixed price to every player. The supporters need a manager willing to question the market, not simply follow the most comfortable ranking.',
  'Use the {P} to price dependable alternatives. Reserve premium spending for a genuine upgrade.'],
 ['The patience test',
  'The {rec} season is finished for {name}. {status} Patience is the subject of this column. The manager needs to decide which uncertain assets still have a defensible future, without confusing patience with an inability to admit a mistake.',
  '{W} is the latest NFL observation on {name}. Alongside it sits {S}. The two samples need not tell exactly the same story. A change in the weekly total is a reason to inspect opportunity, not a command to trade.',
  '{N} moves appear for {manager}; check {F} against the next available alternatives. A speculative player who has a reasonable chance of earning work deserves a considered decision. Nobody should be kept merely because dropping him feels embarrassing.',
  'Investigate {L} for the reason behind the lower or missing production. Management should establish a standard for reassessment. An asset can warrant patience without receiving a lifetime exemption from competing for a roster spot.',
  '{S} provides a more substantial production reference than a single Sunday. Keep that distinction in mind when deciding whether to hold. A patient owner still needs to revisit the thesis when real NFL circumstances change.',
  '{name} moved {D} between {B} and {V}. A depressed asking price may create an opportunity, but price declines are not proof of upside. Review the football role before spending assets on somebody else's disappointment.',
  'The group chat has a talent for demanding action before the evidence arrives. Fans of {name} can ask what would change management’s opinion of {subject} instead of insisting on a ceremonial trade.',
  'After a {rec} season, the easy joke is that patience has become procrastination. Give the manager an evidence-based deadline, not an excuse to leave every doubtful asset untouched.',
  'For the {P}, define what would justify a hold. Reconsider when the role evidence changes.'],
 ['The positional budget',
  '{name} ends the regular season {rec}. {status} A positional budget is worth examining. A club that invests heavily in one area needs a realistic way to cover its other jobs. A collection of attractive assets is not necessarily a balanced roster.',
  '{W} gives {name} a current production reference, while {S} describes the broader sample. Check where those contributions fit within the actual lineup requirements. Not every useful player solves the roster’s most expensive weakness.',
  '{manager} is credited with {N} transactions. Put {F} on the positional shopping list only if it serves a genuine need. Spending again at the easiest position to acquire is a surprisingly efficient way to avoid solving anything.',
  'The role represented by {L} deserves examination against the other available options. If the position has adequate substitutes, a modest purchase may be enough. If alternatives are scarce, management should budget accordingly rather than panic.',
  'A producer such as {S} can anchor one part of the portfolio. That contribution allows management to direct resources elsewhere if the surrounding options are credible. Do not confuse depth at one position with depth across the lineup.',
  'For {name}, the appraisal sits at {V}, previously {B}; the difference is {D}. Break the price into actual roster priorities before arranging a trade. A high aggregate can conceal some very awkward choices on a Sunday.',
  'Supporters looking at the lineup screen should ask {manager} which positions require another usable player. The loudest fan proposal is not necessarily the one that repairs the most costly roster imbalance.',
  'The {rec} record is final, but the positional budget is not. A fan can enjoy the good players without demanding that management spend all winter acquiring their duplicates.',
  'Arrange the {P} around real lineup needs. Avoid spending twice on an already covered role.'],
 ['The opportunity cost',
  '{status} The ledger closes at {rec} for {name}. Opportunity cost is the real subject here. Every roster spot committed to a speculative role is one that cannot be given to a player with a stronger case.',
  'The current NFL production snapshot for {name} includes {W}. Set beside it {S}. The manager should compare the observed contribution with realistic alternatives, not a fantasy version of the next player that happens to be available.',
  'There were {N} transactions recorded for {manager}. Revisit {F} and decide what the club surrendered or could have acquired instead. An apparently cheap signing can still be expensive if it occupies the wrong roster spot.',
  'Consider {L} as a personnel question. If the next player available is no more convincing, a rash change buys little. Establish the actual alternative rather than grading the incumbent against some imaginary perfect replacement.',
  'The longer evidence, {S}, deserves weight in that comparison. Retaining useful production has value even when a potential newcomer is exciting. The next transaction should improve the probability of useful work, not just its marketing.',
  '{name}: {V} today versus {B} at the baseline, a measured {D} change. The trade counter measures more than sticker prices. Consider what those same assets could purchase at another position before agreeing to an offer.',
  'The supporters of {name} can bring a calculator to the tailgate if they want. Ask what a proposed acquisition costs in other opportunities, rather than arguing that the biggest name available must be the best bargain.',
  'A {rec} finish is not a license to empty the cupboard. The crowd may cheer a deal in December and complain when the roster needs those assets in September.',
  'For the {P}, compare each purchase with its strongest alternative. Make the trade only when the difference is worthwhile.'],
 ['The evidence docket',
  '{name} has a final record of {rec}. {status} The evidence docket is open. The prosecution has plenty of opinions, but management should be judged by the production it can identify and the personnel decisions it can explain.',
  'Enter {W} into the {name} file. The broader observation is {S}. Those are useful exhibits, not a complete verdict on a career. The relevant question is whether current NFL work supports the manager’s valuation of each role.',
  'The transaction record names {manager} in {N} entries. Begin the inquiry with {F}. If there is a plausible role and a reasonable price, the defense has an argument. If not, a dramatic press release will not save it.',
  '{L} belongs in the investigation without being convicted on a single observation. Examine opportunity, availability and the quality of the alternative. The jury should not be asked to deliver a permanent verdict on incomplete evidence.',
  '{S} is evidence worth retaining when the manager evaluates the club. It does not establish what the next NFL season must look like, but it gives the discussion a more credible basis than a rumour from the hallway.',
  'The exhibit for dynasty movement at {name} is {D}; the current figure is {V}, against {B}. Examine whether that price reflects a changing role. A market quote cannot testify about future production without supporting football evidence.',
  'Fans in the message thread can play prosecutor after a {rec} season. Ask them to identify the deal they would have made, its actual price and the roster problem it would have solved.',
  'The spectators have every right to question {manager}. They should also distinguish a bad decision from an unfavorable outcome. Otherwise the loudest witness simply wins the argument.',
  'Prepare the file for the {P}. Let actual personnel evidence determine the next expenditure.'],
 ['The acquisition shortlist',
  '{status} The {rec} finish of {name} is on the books. Management should make a specific acquisition shortlist before the next rush of trade offers. A target list based on roles gives the manager a better chance of recognizing a real bargain.',
  '{W} is the latest observed contribution for {name}; {S} supplies a broader point of reference. Use that combination to describe what the roster actually needs from a new player. A shortlist ought to include substitutes, not only stars.',
  '{manager} recorded {N} moves. Assess {F} for whether a different acquisition would offer more useful work. The manager should know the maximum acceptable price before opening a conversation, not discover it halfway through an auction.',
  'The review starts at {L} when management evaluates potential needs. Do not announce a positional crisis without checking the depth chart. A more useful purchase may be available elsewhere, and a desperate seller rarely gets a friendly price.',
  'The contribution described by {S} can serve as a benchmark for the next target. Management can compare role and cost rather than chasing an impressive name. A realistic substitute is worth identifying before negotiations get competitive.',
  'The appraisal for {name} reached {V} from {B}, moving {D}. That figure gives context for the shopping budget, not a reason to spend it all. Decide which target would justify surrendering a valuable piece of the core.',
  'At the stadium gate, fans of {name} will have their own wish list. They can ask management what the second choice is when the first owner demands an absurd return.',
  'A {rec} season supplies a reason for review, but it does not make every fantasy star available. Build an achievable list instead of holding a press conference about somebody else’s franchise player.',
  'Take the shortlist into the {P}. Walk away when the asking price exceeds the football case.'],
 ['The floor and ceiling',
  '{name}: {rec}. {status} Examine the difference between dependable production and speculative upside. A roster can carry both, but a manager should be honest about which job each player is supposed to perform when the lineup needs him.',
  '{W} provides a current reading for {name}. The longer contribution is reflected by {S}. The next decision should account for how the player earns his opportunities, not simply compare the most exciting possible outcomes of two careers.',
  'The recorded activity for {manager} totals {N} moves. Examine {F}: is this a player expected to supply dependable work or a speculative option? The manager should not pay for both outcomes when neither has been established.',
  'Review {L} without assuming the worst observed outcome is permanent. Consider which alternative actually supplies a more useful floor. A speculative replacement may carry a different uncertainty rather than repair the existing one.',
  '{S} is a starting point for evaluating recurring production. The manager can then assess how much upside is worth pursuing elsewhere. A club full of potential breakout players may still have trouble finding somebody to start.',
  'The market puts {name} at {V}, following {B}, for a {D} move. Separate the value assigned to current production from the price of future upside. A good speculative purchase leaves room for the possibility of failure.',
  'Fans arguing in the group chat about {subject} can have different views of the ceiling. The useful disagreement is what each would pay, not which one can imagine the most spectacular career trajectory.',
  'The {rec} season should prompt a practical discussion of risk. The owner can keep some interesting prospects without turning the whole roster into a scratch-off ticket.',
  'During the {P}, decide which risks the core can support. Pay accordingly for uncertain opportunities.'],
 ['The reserve competition',
  '{status} The regular-season result for {name} is {rec}. The next internal competition should be for roster space. Not every player deserves an uncontested place just because the manager invested something in him months ago.',
  'The observed NFL output for {name} starts with {W}. The season sample offers {S}. Compare those contributions with the rest of the roster’s opportunities. A competition for future space should have a football basis.',
  '{manager} recorded {N} transactions. Look at {F} and ask what another available player might contribute. There is no need to demote a useful asset simply to make the roster churn look like diligent management.',
  'Inspect {L} as part of that competition. An incomplete sample cannot establish a permanent weakness, and a low score alone cannot explain why it occurred. Gather role evidence before making a cut or pursuing a replacement.',
  'The case for holding {S} rests on the recorded contribution. Compare the expected role with the next best alternative before clearing a spot. Making a move to avoid looking idle is not proof of improvement.',
  '{name} has moved {D} from a baseline of {B} to {V}. Consider whether a trade offer pays sufficiently for the role the club would lose. A useful reserve can be worth more to this roster than to another.',
  'The locker-room discussion among fans will probably nominate somebody to release. Supporters of {name} can ask who takes the vacant roster slot before demanding a personnel purge.',
  'After {rec}, there is room for honest criticism without turning a player’s name into a punch line. Demand a credible improvement, not another transaction notification.',
  'Set a real competition for the {P}. Retain the players who beat affordable alternatives.'],
 ['The future-picks question',
  'The completed record is {rec} for {name}. {status} The next decision involves capital. Future picks give management another way to acquire talent, but they are not an unlimited checking account for every short-term frustration.',
  '{W} is the latest NFL evidence for {name}, with {S} available as a longer reference. Before offering draft capital for another player, compare that target’s anticipated role with the production the roster already has.',
  '{manager} logged {N} transactions. Review {F} through the cost of a future addition. An owner who keeps spending picks for similar roles may eventually find the draft cupboard rather emptier than the lineup deserves.',
  'The question raised by {L} is whether the roster needs to spend capital at all. Investigate the underlying opportunity before escalating an offer. There may be an affordable reserve rather than a reason to mortgage the future.',
  '{S} deserves consideration when the owner decides what capital to keep. Recurring production can buy time to evaluate prospects. The manager should not assume an incoming draft selection automatically replaces an established player’s contribution.',
  'The measured roster price for {name} is {V}, against {B}; movement is {D}. Treat picks and existing production as competing uses of resources. Future flexibility has a cost when a real starting opportunity goes unfilled today.',
  'In the fan forum, someone will suggest throwing in another pick to get the deal done. The supporters of {name} should remember that the next available draft asset has other possible uses.',
  'A {rec} record invites arguments about the future, but there is nothing visionary about spending every selection before establishing the roster’s actual needs.',
  'Go into the {P} with a capital limit. Save picks for a role the roster genuinely needs.'],
 ['The retention board',
  '{name} closed at {rec}. {status} Start a retention board rather than an indiscriminate shopping spree. Some players may justify another commitment, others may have better value in trade, and some require more evidence before the owner decides.',
  'The weekly evidence for {name} is {W}, with {S} supplying a broader sample. Put the information into the retention discussion and assess the likely NFL role. The names at the top today should not be exempt from price scrutiny.',
  '{manager} recorded {N} moves. Review {F} and decide whether it belongs on a hold, monitor or available list. Categories should guide decisions, not turn into permanent labels that survive contradictory evidence.',
  '{L} is an appropriate starting point for further review. Management should avoid treating a thin production sample as an instruction to sell. If the future opportunity is uncertain, establish the price at which that risk becomes acceptable.',
  '{S} gives the board one concrete contribution to account for. A manager can hold a useful player and still entertain a sufficiently strong offer. The roster's needs should determine the decision rather than the owner’s attachment to the name.',
  'At {V}, down or up from {B} by {D}, {name} has a measured portfolio price. Assess the actual offers for retained assets against their contributions. A changing aggregate appraisal is not a mandatory instruction to liquidate.',
  'Fans outside the stadium can nominate their untouchable list. The manager of {name} should be prepared to explain which contributions justify keeping the players and what return would alter that judgment.',
  'After {rec}, the crowd may want an immediate overhaul. A retention board can prevent an expensive overreaction while still making room for the next credible contributor.',
  'Bring the retention board to the {P}. Reopen decisions when the available return changes.'],
 ['The offseason agenda',
  '{status} The {rec} season for {name} belongs in the record book. The next agenda should identify personnel questions in order of importance. Trying to solve every imagined weakness at once usually leads to a lot of noise and little progress.',
  '{W} supplies the latest NFL observation for {name}. The broader reference is {S}. Start the agenda with opportunities that can be investigated using those samples. Do not mistake the loudest individual performance for the most pressing roster issue.',
  'The roster ledger lists {N} moves for {manager}. Begin with {F} and decide which decisions still require evidence. An owner can investigate several possibilities without making a transaction before the relevant information becomes available.',
  'Review {L} before assigning the most urgent priority. A questionable role merits inspection; a temporary scoring disappointment may merit patience. Management should distinguish the two before declaring a problem that costs valuable assets to repair.',
  'Use {S} as one point of reference for existing strengths. The next purchase should add something the roster does not already have in adequate supply. An expensive duplicate will not automatically make the whole construction more effective.',
  'The appraisal for {name} is {V}, previously {B}; net movement {D}. Decide how much of that portfolio the owner can sensibly redirect. Start with the most meaningful personnel improvement rather than trying to maximize the number of trades.',
  'At the tailgate, the supporters will each have a favorite offseason demand. The fans of {name} should ask which one solves the greatest roster problem at a price that does not create another.',
  'The {rec} finish will remain on the wall regardless of the next trade. The more interesting question for the crowd is what management can improve without selling the useful parts of the club.',
  'Use the {P} to rank the personnel questions. Resolve the most consequential one before shopping for extras.']
 ];
 const variant=((id-1+5*(week-14)+Number(salt||0))%bank.length+bank.length)%bank.length;
 const row=bank[variant],render=template=>template.replace(/\{(\w+)\}/g,(_,key)=>String(context[key]??'')).trim();
 const headline=name+': '+row[0];
 const [lead,playerFact,management,hot,cool,value,fan1,fan2,outlook]=row.slice(1).map(render);
 const second=rows[1],playerDesk=playerFact+(second?' '+second.name+' contributed '+one(second.actual)+' NFL fantasy points.':'');
 // Rotate the second independent ending across the other half of the
 // roster identities. It makes a different concrete recommendation.
 const alternate=[
  'Inspect reserve roles before paying the established-starter price.',
  'Set the sale threshold for the strongest retained producer.',
  'Prioritize the player whose opportunity is most verifiable.',
  'Keep the asking price firm unless the return improves depth.',
  'Look for a successor without sacrificing the current contributor.',
  'Measure the premium against cheaper sources of comparable output.',
  'Write down the evidence that would change the holding decision.',
  'Direct the acquisition budget toward the least covered position.',
  'Compare the cost of each possible use of the same capital.',
  'Demand a supported reason before changing the personnel verdict.',
  'Prepare a second target in case the first negotiation collapses.',
  'Set aside enough reliable production to absorb speculative misses.',
  'Require the prospective reserve to justify taking somebody’s place.',
  'Value the future selection against the specific role being acquired.',
  'Keep the retention decision open to a substantially better offer.',
  'Investigate the most expensive uncertainty before adding minor pieces.'
 ];
 const finalOutlook=id>16?outlook+' '+alternate[variant]:outlook;
 const mover=movers[0];
 const market=hasMarket?value+(mover?' '+mover.player_name+': '+integer(mover.delta)+' dynasty points.':''):'No verified market movement is available for '+name+'.';
 const content={lede:[lead],players:[playerDesk],management:[management],'hot-seat':[hot],'cool-throne':[cool],value:[market],sentiment:[fan1,fan2],outlook:[finalOutlook]};
 const sections=(a.sections||[]).map(s=>({...s,paragraphs:content[s.kind]||[]}));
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
 const resultSections=[feature,bracket,market,wire,closing].map(s=>{const copy={...s};if(s!==feature)delete copy.blocks;return copy});
 // A separate editorial argument for each existing back-page slot.
 const takes=[
  ()=>({title:'The closest championship call',take:score(close)+'. A '+one(close.gap)+'-point margin leaves very little room for a manager to congratulate the entire lineup.'}),
  ()=>({title:'The largest championship margin',take:name(wide.winner)+' finished '+one(wide.gap)+' ahead of '+name(wide.loser)+'. A favorable result should not make the front office immune to criticism of individual roster spots.'}),
  ()=>({title:'The market leader',take:up?name(up)+' recorded a roster-value change of '+integer(up.value_history_week.delta)+'. Before shopping for replacements, management ought to know which assets actually became more expensive.':name(leaders[0])+' led the regular-season standings at '+record(leaders[0])+'.'}),
  ()=>({title:'A price worth revisiting',take:down?name(down)+' finished the measured period at '+integer(down.value_history_week.value)+' dynasty points. A depressed price alone is a lousy reason to sell a player who still has a job.':name(leaders.at(-1))+' closed the regular season '+record(leaders.at(-1))+'.'}),
  ()=>({title:'The roster wire',take:name(active)+' recorded '+(active.transactions||[]).length+' transactions this week. There is no prize for the manager who makes the most noise on waivers.'})
 ];
 const hotTakes=(overview.hot_takes||[]).slice(0,takes.length).map((h,i)=>({...h,...takes[i]()}));
 // Keep publication admission in charge of quality; never loosen its gates.
 return {...overview,headline:'Fleeced! Weekly Recap — '+classification.label,deck:final?name(champ.winner)+' takes the title; the dynasty ledger turns to the offseason.':round+': '+games.length+' championship games, '+survivors.length+' surviving clubs, and the roster decisions beyond the bracket.',sections:resultSections,paragraphs:resultSections.flatMap(s=>s.paragraphs||[]),hot_takes:hotTakes};
}
