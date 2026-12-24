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
  'The fan forum will inevitably nominate an untouchable player. Before granting permanent immunity to {subject}, supporters should consider the offers they would actually refuse and the holes they still need filled.',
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
  '{name} moved {D} between {B} and {V}. A depressed asking price may create an opportunity, but price declines are not proof of upside. Review the football role before spending assets on somebody else’s disappointment.',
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
 ['The evidence review',
  '{name} has a final record of {rec}. {status} The evidence review is open. The critics have plenty of opinions, but management should be judged by the production it can identify and the personnel decisions it can explain.',
  'Enter {W} into the {name} file. The broader observation is {S}. Those are useful exhibits, not a complete verdict on a career. The relevant question is whether current NFL work supports the manager’s valuation of each role.',
  'The transaction record names {manager} in {N} entries. Begin the inquiry with {F}. If there is a plausible role and a reasonable price, the defense has an argument. If not, a dramatic press release will not save it.',
  '{L} belongs in the investigation without being convicted on a single observation. Examine opportunity, availability and the quality of the alternative. The jury should not be asked to deliver a permanent verdict on incomplete evidence.',
  '{S} is evidence worth retaining when the manager evaluates the club. It does not establish what the next NFL season must look like, but it gives the discussion a more credible basis than a rumour from the hallway.',
  'The exhibit for dynasty movement at {name} is {D}; the current figure is {V}, against {B}. Examine whether that price reflects a changing role. A market quote cannot testify about future production without supporting football evidence.',
  'Fans in the message thread can play critic after a {rec} season. Ask them to identify the deal they would have made, its actual price and the roster problem it would have solved.',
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
  '{S} gives the board one concrete contribution to account for. A manager can hold a useful player and still entertain a sufficiently strong offer. The roster’s needs should determine the decision rather than the owner’s attachment to the name.',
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
 // Each of the 32 roster identities receives a separate full argument.
 bank.push(...[
 [
  "The injury contingency",
  "{name} finished {rec}. {status} Planning for an unavailable starter is overdue business. Nobody can predict the next injury report, but management can determine what a reasonable replacement would cost before the news arrives.",
  "Week {week}: {W} for {name}. Season reference: {S}. The scoring observations are useful for estimating the production that might need replacing. Test the roster against a missing contributor instead of assuming everyone will remain available.",
  "{manager}: {N} transactions. Check {F} for a believable route into useful work if a regular starter misses time. An emergency purchase becomes expensive when other owners know exactly how desperate the buyer has become.",
  "Review {L} for coverage rather than declaring a particular player permanently inadequate. Consider the available alternatives at that position. A contingency is valuable only if the substitute could realistically supply the missing opportunity.",
  "Remember {S} when deciding how much production a fallback option needs to cover. The objective is not to duplicate a star perfectly. A serviceable replacement at a modest acquisition price can limit the damage.",
  "{name}: {B} before, {V} now; {D} in dynasty movement. Calculate the potential emergency premium before committing resources. A useful backup should offer enough coverage without costing the manager an essential starter somewhere else.",
  "The fans at the stadium know the panic that follows a late inactive announcement. They should demand a sensible contingency rather than blaming the owner for failing to foresee the precise injury.",
  "After {rec}, the supporters of {name} have every reason to scrutinize available depth. Buying a substitute merely for the comfort of seeing another player on the bench misses the point.",
  "Prepare an emergency replacement list for the {P}. Set the budget while nobody is holding the manager hostage."
 ],
 [
  "The quiet production desk",
  "{status} At {rec}, {name} can afford to inspect production that does not dominate the conversation. A modest contributor with regular work may be overlooked while the league spends its time discussing dramatic performances.",
  "The latest reading: {W}. For {name}, the wider reference is {S}. Compare routine contributions with the production required in the lineup. A player need not lead the entire roster to justify his place.",
  "{manager} recorded {N} moves. Consider {F} alongside overlooked alternatives. There is value in identifying useful work before the next highlight changes an asking price; the manager can investigate without pretending a future promotion is certain.",
  "The concern represented by {L} requires a sensible comparison. A quiet week may be understandable, but the supporting role should offer enough opportunity to deserve patience. Establish a realistic standard for the position.",
  "{S} provides evidence of actual contribution rather than publicity. Management can acknowledge that work and still question the acquisition cost. The reserve who supplies usable production is not necessarily the cheapest player on the market.",
  "{name} moved {D} in the measured interval, closing at {V} from {B}. Inspect whether the market recognizes the dependable contributors. A relatively modest valuation may be justified by a limited role, not necessarily an inefficiency.",
  "Fans in the group chat should try naming the players they would miss if unavailable. It is easy to overlook a useful contributor when the highlight reel features more spectacular performances.",
  "At {rec}, a supporter of {name} might prefer a headline signing. The manager should also be able to point toward inexpensive contributors who would make a difficult lineup decision less difficult.",
  "For the {P}, investigate the understated producers. Buy useful work instead of buying publicity."
 ],
 [
  "The roster-space economics",
  "{name} closed {rec}. {status} The number of available roster slots is finite. An inexpensive acquisition can become a poor investment when it occupies space that could hold a player with a more convincing future.",
  "For {name}, examine {W}; the season evidence includes {S}. Those figures describe work already recorded. The manager can use them to judge the minimum contribution worth retaining at each position, while accounting for developmental prospects.",
  "The {N} transactions attributed to {manager} put {F} on the review list. Before allocating another slot, identify the weakest competing case for retention. The decision should improve the roster rather than simply increase its turnover.",
  "{L} deserves a look when comparing alternative uses of space. An unavailable statistic cannot settle the question. If the owner has no stronger candidate ready, removing somebody merely to demonstrate resolve offers little benefit.",
  "Give {S} a place in the analysis. The existing producer has already provided a measurable contribution; a newcomer must justify displacing it through price, opportunity or development prospects. That is an actual choice.",
  "From {B} to {V}, the market recorded {D} for {name}. Consider how many roster spots support the total appraisal. A modestly valued player with a useful role can make a more efficient investment than an expensive reserve.",
  "Supporters staring at the roster screen should ask which slots are earning their keep. A fan does not need to demand a wholesale clearout to question an uncertain position on the list.",
  "After a {rec} season, the crowd might want more activity. But opening a slot without a worthwhile candidate is the dynasty equivalent of clearing a cupboard and forgetting to buy food.",
  "Evaluate each contested slot during the {P}. A cut needs a credible purpose."
 ],
 [
  "The negotiation leverage",
  "{status} The regular season ended {rec} for {name}. Negotiating leverage merits attention because the next trade need not happen today. A manager with acceptable alternatives can refuse the kind of offer that punishes urgency.",
  "Recorded Week {week} production for {name}: {W}. The longer evidence is {S}. Use the observations to assess what the roster would sacrifice in a trade. A seller should understand his own alternative before discussing a return.",
  "{manager} has {N} transaction entries. Evaluate {F} with an eye to the owner’s ability to wait. A transaction made on reasonable terms can preserve leverage; a public declaration of desperation usually does the opposite.",
  "Start with {L} when identifying potential pressure points. Verify whether the club has another usable option. If a position can be covered internally, there may be no reason to accept the inflated offer of another owner.",
  "{S} represents work that has already occurred. That contribution can help support a firm negotiating position without guaranteeing that the next NFL season will follow the same pattern. Reconsider when new evidence changes the balance.",
  "{name}: current {V}, baseline {B}, net {D}. The appraisal describes the portfolio, not the terms any particular buyer must offer. A manager can keep an asset when the available return is less attractive.",
  "The fans in the message thread will urge {manager} to make a splash. Remind them that a trade requires another party, and the opposing owner is unlikely to volunteer a charitable price.",
  "The {rec} season may have increased the pressure to act. Supporters should judge the eventual terms, not treat the mere ability to announce an agreement as an accomplishment.",
  "Enter the {P} with a credible alternative. Negotiating improves when walking away is possible."
 ],
 [
  "The development calendar",
  "{name} has a fixed {rec} record. {status} Development is not instantaneous. A useful winter plan identifies which prospective roles deserve observation and which personnel decisions cannot sensibly be postponed until every uncertainty disappears.",
  "Week {week} supplies {W} on the {name} roster. Compare that with {S}. Changes in a developing player’s opportunity can warrant closer inspection, but the calendar alone will not turn a reserve into a reliable contributor.",
  "The ledger lists {N} moves for {manager}. Take a fresh look at {F} and define the next observable development milestone. Assigning a timeline to a prospect is more practical than waiting indefinitely for a vague breakout.",
  "{L} is a reminder to distinguish developmental uncertainty from a missing contribution needed immediately. Check the opportunities available to each player. A manager should not force a long-term project to fill a job it cannot yet perform.",
  "Use {S} to benchmark the output already present on the roster. An established role can provide room for a speculative investment. The manager still needs to ensure those developmental bets do not consume too much capital.",
  "{name} has a measured appraisal of {V}, from {B}, changing {D}. Ask how much development the price assumes. Paying the fully successful price for an unproven player removes much of the upside from the investment.",
  "At the tailgate, fans will debate the future of {subject}. Give the conversation a specific milestone to watch instead of announcing a permanent judgment based on one performance or a calendar date.",
  "The {rec} finish need not force management into an immediate youth-versus-veteran argument. Supporters should want reasonable progress checks for speculative players and useful alternatives if the expected progress fails to arrive.",
  "Set the development milestones for the {P}. Review them when NFL opportunities actually change."
 ],
 [
  "The score-distribution inquiry",
  "{status} The completed campaign for {name} reads {rec}. Individual scoring distribution deserves a closer look. A roster can produce an attractive top performance while leaving the manager reliant on several much less certain roles.",
  "The leading weekly evidence for {name} is {W}; compare the season reference {S}. Review the distribution among the available observations instead of treating the best total as a complete account of the roster.",
  "{manager} registered {N} transactions. Investigate {F} for the kind of production it could contribute to the supporting group. Another high-priced star might be less useful than several affordable ways to cover uncertain jobs.",
  "{L} illustrates the need for a careful reading of the available sample. If the scoring evidence is incomplete, withhold a sweeping conclusion. When the gap is real, check whether the opportunity behind it can improve.",
  "{S} is one reference for sustained output. Management should examine whether other contributors could support that level of work in a balanced lineup. The biggest individual total does not automatically resolve the rest of the depth chart.",
  "The recorded change for {name} is {D}; the appraisal went from {B} to {V}. Compare how the investment is allocated with the distribution of actual work. Expensive concentration is a roster choice that deserves examination.",
  "Fans in the stadium will celebrate the leading scorer. They ought to give the other lineup spots attention as well, because several modest contributions can decide a difficult week without producing a viral clip.",
  "The supporters of {name} have {rec} to debate. A worthwhile review considers where the useful contributions came from, not merely the player whose total made the best graphic.",
  "For the {P}, assess the scoring distribution. Seek coverage in the places where credible production is scarce."
 ],
 [
  "The waiver budget",
  "{name}: {rec}. {status} The waiver budget needs a purpose. Free agents can provide useful depth, yet a succession of small purchases can quietly consume the resources required for a genuinely valuable opportunity later.",
  "The current production evidence for {name} includes {W}. In the broader sample, consider {S}. Those observations can help define what a useful waiver addition needs to provide rather than relying on somebody else’s recommended pickup list.",
  "{manager} appears in {N} transaction entries. Examine {F} with the remaining opportunities in mind. A claim should have a specific role hypothesis; the manager should know why this player warrants spending the limited budget.",
  "Review {L} before searching the wire for an upgrade. If the role cannot be replaced cheaply, a speculative claim may simply add another uncertain option. Compare the alternatives rather than assuming movement means improvement.",
  "{S} can inform the level of production the roster already possesses. A reserve addition need not match the best player; it should improve the manager’s realistic options at a price suited to that limited assignment.",
  "The market assessment of {name} moved {D}, ending at {V} after {B}. Treat inexpensive acquisitions as investments with an opportunity cost. A small price is not a good reason to keep filling slots indiscriminately.",
  "On the group chat, fans enjoy a bargain pickup more than a patient budget. The manager should explain the opportunity behind the claim before the club declares victory over every other bidder.",
  "With {rec} in the books, supporters of {name} can ask whether previous claims made the roster easier to manage. That is more useful than counting how often the owner clicked submit.",
  "Plan the waiver spending for the {P}. Hold resources for a credible change in NFL opportunity."
 ],
 [
  "The positional scarcity review",
  "{status} The season record for {name} is {rec}. Look at scarcity before placing another offer. A player may be expensive because useful alternatives at his position are rare, not because the market is irrational.",
  "Start with {W} for the latest evidence on {name}. The season reference is {S}. Compare each role against plausible alternatives within the lineup requirements. Different positions may demand different expectations for useful production.",
  "The ledger records {N} moves by {manager}. Examine {F} against the scarcity of substitutes. A target is worth more to a roster when it addresses an actual shortage rather than adding depth to an already comfortable position.",
  "Inspect {L} to determine whether the apparent weakness is expensive to repair. Availability of credible alternatives changes the decision. Before paying a premium, check that the position cannot be addressed with a less costly option.",
  "{S} offers a production benchmark for the roster. A dependable contributor at a scarce position may warrant retention even when other names draw more attention. Any proposed exchange must account for the difficulty of replacing the role.",
  "At {V} after {B}, {name} has a measured dynasty change of {D}. Consider which portion of that appraisal reflects scarce roles. A trade should improve the owner’s options across the required positions, not just the aggregate.",
  "Fans at the stadium can demand another star, but the manager must find somebody who fits an actual vacancy. Ask whether the suggested acquisition is available without paying a prohibitive premium.",
  "The {rec} season should lead to a discussion of where supply is limited. A supporter can admire an expensive player without insisting that the club acquire him at any cost.",
  "Map scarce roles before the {P}. Protect positions that are difficult to replace."
 ],
 [
  "The age-risk balance",
  "{name} finished the regular season {rec}. {status} Age deserves attention without becoming a substitute for scouting. Players at different career stages may offer different combinations of current opportunity, future uncertainty and acquisition cost.",
  "On the {name} roster, note {W} and the wider record {S}. Examine how the current NFL role supports that contribution. A birthday cannot explain the scoring evidence on its own; opportunity and health matter as well.",
  "{manager} logged {N} transactions. Consider {F} in the context of the club’s desired investment horizon. A younger prospect without a role and an established contributor with a shorter horizon are both legitimate subjects for price scrutiny.",
  "Review {L} against the actual opportunity. Avoid attributing an ordinary dip in production to a career decline without evidence. If the manager anticipates reduced work, assess the available replacement before making an irreversible sale.",
  "{S} gives the owner useful information about output already delivered. It may justify retaining a veteran while searching for future support. The roster can benefit from production now without treating its future replacement as an afterthought.",
  "{name} sits at {V} after a change of {D} from {B}. Assess whether current prices reflect realistic career uncertainty. Neither youth nor experience automatically justifies an asking price that prevents improvements elsewhere.",
  "Fans in the message board will find someone too old and somebody else too inexperienced. The manager should ask for an actual football reason before assigning a permanent label to either player.",
  "After {rec}, the supporters of {name} may argue for a different age profile. Make the discussion about the cost and likelihood of useful roles rather than turning the birth certificate into a scouting report.",
  "Review the investment horizons during the {P}. Pay for opportunity, not a preferred date of birth."
 ],
 [
  "The lineup flexibility",
  "{status} A final {rec} record belongs to {name}. Lineup flexibility is worth investigating because the most useful reserve may cover a position that regularly creates difficult decisions, rather than duplicate the manager’s best option.",
  "For {name}, the weekly reference is {W}; the season evidence is {S}. Study which actual roles those players cover within the league lineup. Flexibility should come from eligible contributors, not an imagined change to the league rules.",
  "{manager}: {N} recorded transactions. Inspect {F} for the lineup options it adds. A versatile acquisition can be useful if the relevant slots are genuinely eligible; buying it requires the same price discipline as any other player.",
  "{L} deserves scrutiny when identifying the least flexible part of the roster. The manager should check available substitutes and their actual eligibility. A single score cannot establish that an otherwise flexible depth chart is broken.",
  "Consider {S} when deciding which dependable roles support the lineup. An established contributor may free another roster spot for a different job. The benefit depends on the positions the owner can actually start.",
  "{name} moved {D} from {B} to {V}. Assess whether the investment buys flexibility or merely creates several competing options in one position. Useful choice is valuable, but the roster should not pay twice for identical coverage.",
  "The supporters at the stadium have seen the difficulty of a last-minute lineup decision. Ask whether the next acquisition creates a usable alternative instead of simply adding another name to the bench.",
  "With {rec} recorded, the fans can debate which positions need more room to maneuver. The manager should answer with the real lineup requirements and an achievable acquisition plan.",
  "Review actual eligibility for the {P}. Build alternatives that can legally fill the slots."
 ],
 [
  "The production-versus-price debate",
  "{name} closed the table at {rec}. {status} Separate football output from the price attached to it. The highest market valuation may reflect future expectations rather than the greatest contribution to a lineup today.",
  "The Week {week} figure for {name} is {W}, and the historical sample includes {S}. Compare production and acquisition price as separate measures. A player with modest current output could still have a reasonable dynasty investment case.",
  "{manager} recorded {N} transactions. Study {F} for the relationship between its football role and the cost of acquiring it. A manager cannot establish a bargain simply by pointing to a recent upward market move.",
  "Review {L} to understand whether a lower production observation affects the role or only this week’s total. The appropriate price depends on that distinction. A cheap asset with little opportunity may not be inexpensive in practice.",
  "Give {S} appropriate consideration when reviewing the roster. Useful work is one element of a dynasty price, but the manager must also assess whether it is likely to continue and how much alternatives would cost.",
  "The verified price of {name} went from {B} to {V}, a {D} change. Do not interpret that aggregate movement as a fantasy scoring total. Evaluate the individual assets before accepting an offer based on their combined appraisal.",
  "Fans on the group chat will probably argue that the rankings prove who won the negotiation. Ask them to account for useful football work and future risk before awarding a virtual medal.",
  "The {rec} season will not be revised by a favorable valuation. Supporters of {name} should demand that the next investment makes sense in football terms as well as on a market chart.",
  "Separate price and output during the {P}. Pay an amount the expected role can justify."
 ],
 [
  "The replacement-level experiment",
  "{status} At {rec}, {name} needs a realistic benchmark for personnel decisions. Compare each contested role with a player the manager could actually obtain, rather than an imaginary perfect substitute who is unavailable at any acceptable price.",
  "The measured NFL sample includes {W} for {name}. Set {S} alongside it. Identify what a realistic substitute would need to deliver in the same eligible position; there is no benefit in comparing unrelated roles.",
  "{manager} has {N} recorded moves. Evaluate {F} against the next credible replacement option. Before abandoning an incumbent, determine whether the proposed addition is meaningfully better and whether its acquisition cost erases the advantage.",
  "Inspect {L} with the replacement benchmark in mind. The observed output may be disappointing, but an alternative must still be obtainable. A criticism without a practical remedy is not sufficient grounds for a costly transaction.",
  "{S} gives management a production reference for comparison. Keeping a useful incumbent can be sensible when the market offers little improvement. That does not preclude a trade if a substantially stronger option becomes affordable.",
  "{name} changed by {D} between {B} and {V}. Compare the current price of an incumbent with the cost of obtaining an alternative. Saving assets by accepting a slightly weaker role could improve the overall roster.",
  "The fans in the forum can propose replacements for {subject}. The next question is whether the owner would actually make that trade at the required price, rather than assuming the league provides complimentary upgrades.",
  "After a {rec} campaign, the supporters have every right to criticize the roster. They should also identify how their proposed remedy would improve the lineup without creating a more expensive vacancy.",
  "Use achievable alternatives in the {P}. Grade the choices that are actually available."
 ],
 [
  "The transaction review",
  "{name} ended the season {rec}. {status} It is worth reviewing the decisions already recorded before declaring the next shopping spree a solution. Management can examine its own assumptions without manufacturing a transaction that never happened.",
  "The latest performance evidence is {W} for {name}; compare {S}. When a player was involved in a recorded transaction, assess what his actual role contributes now. The current output alone cannot establish whether the original decision was reasonable.",
  "The week contains {N} entries for {manager}. Start with {F}. The review should distinguish the information available when a move was made from the information discovered later, especially when a player’s NFL opportunity changed.",
  "Put {L} under the same review. A disappointing observation does not prove that an acquisition was unjustified at its original cost. Identify what the manager can learn about the role rather than merely assigning blame.",
  "Take {S} into account when evaluating the useful production the club retained. A decision to keep a contributor may deserve examination just as much as an acquisition. Holding a player also carries an opportunity cost.",
  "The market ledger for {name} shows {D}, with {V} after {B}. Use that change as context for reviewing the portfolio. The aggregate does not establish the value of a particular transaction at the moment it happened.",
  "Fans in the group chat will probably remember the moves that went spectacularly wrong. Review the actual ledger before letting the most memorable mistake become the explanation for the entire regular season.",
  "The {rec} finish gives the supporters a result to debate. Management should be prepared to discuss its reasoning and the evidence it would use differently, rather than inventing excuses about an unavailable outcome.",
  "Review the decision process before the {P}. Keep the lessons supported by the recorded transaction history."
 ],
 [
  "The variance inspection",
  "{status} The completed {rec} season belongs to {name}. Examine variability before deciding the roster needs an overhaul. A player may have uneven scoring because of opportunity, health, matchup or ordinary football uncertainty.",
  "Week {week} evidence for {name}: {W}. The season reference is {S}. Compare these observations without assuming they reveal the entire distribution. A useful role can have volatile weekly scoring, while a stable score may conceal declining opportunity.",
  "{manager} recorded {N} moves. Review {F} in terms of the type of uncertainty it adds. The manager can carry a volatile player if the surrounding lineup has a reasonable way to absorb a disappointing performance.",
  "{L} requires context before making a judgment. Examine the available role evidence and determine whether variability is expected. A poor observation alone should not prompt the owner to replace one uncertainty with an equally uncertain alternative.",
  "{S} provides a historical production reference for the roster. Check whether that contribution arose from a role the manager can reasonably plan around. Averages are useful, but they cannot guarantee the output of the next Sunday.",
  "The measured dynasty movement of {name} is {D}; the valuation changed from {B} to {V}. Consider whether the price compensates for uncertainty in the underlying role. A risky asset can be attractive at an appropriate discount.",
  "Fans at the stadium naturally react to a spectacular high or embarrassing low. The manager should ask whether the role has materially changed before turning a weekly fluctuation into an expensive personnel decision.",
  "The supporters of {name} have a {rec} record to evaluate. Separate problems that recur from isolated disappointments; an owner who responds to every fluctuation will spend a remarkable amount of time negotiating.",
  "For the {P}, identify recurring risks. Leave room in the roster for ordinary scoring uncertainty."
 ],
 [
  "The roster construction timetable",
  "{name}: {rec}. {status} The next investment sequence deserves scrutiny. Some changes can wait for better evidence, while an urgent need may justify earlier negotiation. The manager should distinguish a necessary deadline from artificial pressure.",
  "On the {name} roster, consider {W} alongside {S}. The remaining NFL evidence can help establish which choices need more investigation. Avoid committing capital before deciding what information is still relevant to each prospective acquisition.",
  "The transaction record for {manager} contains {N} entries. Review {F} and put the unresolved choices in a sensible order. A decision that improves several future options may deserve attention before an isolated reserve addition.",
  "{L} is a potential starting point for investigating urgency. Check whether its underlying role can be addressed internally. An owner need not negotiate immediately merely because a position has become a subject of fan conversation.",
  "The contribution indicated by {S} may allow management time to examine alternatives. That flexibility should be valued when considering an offer. A worthwhile roster plan does not require every uncertainty to be settled on the same afternoon.",
  "The recorded figure for {name} moved {D}, from {B} to {V}. A changing market can alter the order of decisions. Evaluate which acquisitions have genuine deadlines and which can wait for more favorable terms.",
  "Fans in the message thread tend to want the offseason finished in one sitting. Ask the manager which decision opens the most useful future options rather than expecting an instant answer to every roster question.",
  "After {rec}, the supporters of {name} can expect a serious plan without demanding that it all happen before the next NFL game. Avoid sacrificing flexibility simply to satisfy a calendar invented in the group chat.",
  "Order the decisions for the {P}. Address genuine deadlines before optional improvements."
 ],
 [
  "The role-verification column",
  "{status} The final record reads {rec} for {name}. Before making a personnel decision, establish exactly what football role the player has. A valuation supported by real opportunities is easier to defend than one built entirely around a rumor.",
  "The weekly contribution for {name} is {W}; the longer reference is {S}. Those observations support further inquiry into opportunity. Check the available evidence before describing an expanded or reduced role as an established fact.",
  "{manager} has {N} transactions on record. Examine {F} for the role that would justify the next investment. If the relevant evidence is unavailable, the manager should acknowledge the uncertainty rather than treating a speculative opportunity as guaranteed.",
  "{L} should prompt a specific question about opportunity and availability. Do not infer a permanent role change from an incomplete score sample. Review the information that would be needed to make a credible personnel decision.",
  "{S} supplies a recorded production reference. It can help distinguish an existing contribution from a purely hypothetical future one. The manager must still decide whether the role remains worth its current acquisition cost.",
  "{name} is valued at {V}, previously {B}; movement {D}. Review the assumptions behind the price before surrendering another asset. An attractive number on a ranking page cannot verify a player’s future NFL opportunities.",
  "Fans at the stadium will have plenty of theories about {subject}. The useful discussion identifies what the player actually did and what evidence might support a different role, rather than simply repeating a speculative headline.",
  "The supporters of {name} have the {rec} season on the books. They should expect the owner to distinguish recorded production from future possibilities, particularly when an expensive acquisition is under consideration.",
  "Finish role verification for the {P}. Keep uncertain projections separate from observed work."
 ]
]);
 const variant=((id-1+5*(week-14)+Number(salt||0))%bank.length+bank.length)%bank.length;
 const row=bank[variant],render=template=>template.replace(/\{(\w+)\}/g,(_,key)=>String(context[key]??'')).trim();
 const headline=name+': '+row[0];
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
    standings:[first+' entered the bracket with a '+record(leaders[0])+' record, while '+name(leaders[1])+' completed the regular season '+record(leaders[1])+'. Seeding rewarded the previous thirteen games; it does not add points to a divisional lineup.', 'Compare the completed records of '+recs(leaders.slice(4,8))+'. Clubs eliminated from the championship race can still improve their dynasty position without altering the final regular-season standings.'],
    players:[best+'. Somewhere a rival manager is checking whether the trade deadline has a loophole.', (nfl===best?'The rest of the league can only envy that kind of Sunday.':nfl+'. Even the clubs watching the championship from home have something to cheer about.')],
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
