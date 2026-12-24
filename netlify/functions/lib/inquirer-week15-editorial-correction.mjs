// Reader-only correction of the reviewed Week 15 original. The caller verifies
// the original raw bytes against the archive index before invoking this function.
import {editorializePostseasonParagraph} from './inquirer-postseason-editorial-prose.mjs';
export const WEEK15_SOURCE_SHA='0346de538e71908a7957102c96f7bc7b6682ff872618d14e576b5f2647b8ba4d';
export function correctWeek15ReaderEdition(original,verifiedDigest){
 if(verifiedDigest!==WEEK15_SOURCE_SHA||original?.season!==2026||original?.week!==15||original?.editorial_revision!==113||original?.published_locked!==true)return original;
 const d=structuredClone(original), o=d.league_overview, feature=o?.sections?.[0];
 if(d.teams?.length!==32||feature?.blocks?.map(b=>b.kind).join(',')!=='lead,standings,players,decisions,league,outlook'||o.sections.length!==5||o.hot_takes?.length!==5)return original;
 const team=name=>d.teams.find(t=>t.team_name===name);
 const scores=[['Miami Dolphins','Houston Texans',156.78,84.78],['New England Patriots','Denver Doncos',79.1,58.78],['New York Giants','New Orleans Aints',111.68,105.38],['San Francisco 49ers','Philadelphia Eagles',153.04,56.84]];
 if(scores.some(([w,l,a,b])=>{const x=team(w),y=team(l);return x?.points!==a||y?.points!==b||x.opponent_name!==l||y.opponent_name!==w||x.playoff_context?.championship_matchup!==true||y.playoff_context?.championship_matchup!==true}))return original;
 const sf=team('San Francisco 49ers'),kc=team('Kansas City Chiefs'),dal=team('Dallas Cowboys');
 if(!sf.starter_details.some(p=>p.name==='Chase Young'&&p.points===56.6)||!sf.starter_details.some(p=>p.name==='Josh Allen'&&p.points===30.84)||sf.best_lineup_miss?.reserve?.name!=='Travis Hunter'||sf.best_lineup_miss?.starter?.name!=='David Bailey'||Math.abs(sf.best_lineup_miss.gap-24.8)>.051||kc.value_history_week?.delta!==5605||dal.value_history_week?.value!==32577||kc.transactions?.length!==6)return original;
 const copy={
 lead:['New York Giants 111.7 – New Orleans Aints 105.4. The Giants survived by 6.3 points, a margin small enough to keep New Orleans arguing with its lineup card until training camp. Chuba Hubbard scored 26.0 for the Aints; Sonny Styles supplied 42.2 for New York. The divisional round has no customer-service desk.','San Francisco 49ers beat Philadelphia Eagles 153.0–56.8. A 96.2-point margin is less a close encounter than a football-shaped eviction notice.'],
 standings:['Denver Doncos entered the bracket 13-0; Miami Dolphins finished 11-2. Denver then fell 79.1–58.8 to New England; George Pickens contributed 14.0 for the Doncos and Jordan Addison added 23.6 for the Patriots. Thirteen wins bought a bye, not a warranty.','Minnesota, New England, Detroit and Houston all finished 9-4. New England is still playing; Houston is not. The regular-season standings look lovely in a frame, but they cannot start a playoff lineup.'],
 players:['Chase Young delivered 56.6 points for San Francisco, almost matching Philadelphia’s entire 56.8-point lineup on his own. Philadelphia was two tenths of a point away from being outscored by one man.','Josh Allen added 30.8 for the 49ers, while Sonny Styles gave the Giants 42.2 in their narrow victory. The difference between a comfortable Sunday and an emergency group chat was considerably smaller in New York.'],
 decisions:['Travis Hunter outscored San Francisco starter David Bailey by 24.8 points. The 49ers had enough scoring to leave that fortune on the bench and still win by 96.2. A luxury the Aints would have gladly borrowed.','Kansas City recorded six roster-side moves. The Chiefs never reached the championship bracket, but the front office has apparently found a second sport in the transaction ledger. Buffalo has the rest of December to plan for next season.'],
 league:['Kansas City gained 5,605 dynasty points. The market has its own scoreboard, and unfortunately for the Chiefs none of those points can buy a playoff resurrection.','Dallas closed at 32,577 dynasty points. An offseason buyer might find a bargain, but the Cowboys have no obligation to put the whole roster on a clearance rack.'],
 outlook:['Miami Dolphins, New England Patriots, New York Giants and San Francisco 49ers remain alive. Four managers still get to pretend they are calm; two will have to retire that act next week.','Buffalo Billiards and the other clubs outside the championship field can turn their attention to next season. The waiver wire is still open, even if the championship checkout lane is closed.']
 };
 for(const b of feature.blocks)b.paragraphs=copy[b.kind];
 feature.paragraphs=feature.blocks.flatMap(b=>b.paragraphs);
 o.deck='Four divisional winners emerge, Denver’s perfect season runs out of road, and San Francisco makes a 96.2-point statement.';
 o.sections[2].paragraphs=['Kansas City gained 5,605 dynasty points despite being outside the title race. The trade market is a different competition with a different prize.','Dallas sits at 32,577 dynasty points. December disappointment does not automatically turn a useful player into a bargain.'];
 o.sections[3].paragraphs=['San Francisco’s 153.0 points against Philadelphia’s 56.8 left plenty of room for a selection mistake. Other managers would happily accept that particular problem.','The league recorded 13 roster-side transaction entries. The trophy race may be narrowing, but the trade inbox is not closing for the holidays.'];
 o.sections[4].paragraphs=['Miami advanced against Houston 156.8–84.8. A 72-point margin is a fairly effective way of keeping the Monday-night mathematics simple.','Miami, New England, the Giants and San Francisco are the only remaining title contenders. No placement finish can reopen the bracket.'];
 const takes=['New York Giants 111.7 – New Orleans Aints 105.4. New Orleans gets an entire offseason to discover new ways of rounding 6.3 down.','San Francisco advanced by 96.2 points. Philadelphia might prefer to receive the final score in installments.','Kansas City gained 5,605 dynasty points. Unfortunately the championship does not accept dynasty points as an entry fee.','Dallas closed at 32,577 dynasty points. The trade inbox is no place for a clearance sale just because December hurt.','Kansas City recorded six moves. The waiver wire remains open even when the trophy cabinet does not.'];
 o.hot_takes.forEach((h,i)=>{h.take=takes[i]});
 o.paragraphs=o.sections.flatMap(s=>s.paragraphs||[]);

 // Preserve the original eight desks and all unchanged paragraphs; correct the
 // explicit postseason placeholders and add a reviewed, team-specific aside.
 const groundedSentiment={
 "1": "Laiatu Latu registered four solo tackles, two assists and a sack. Buffalo has more reason to keep shopping for defensive help than to write off the entire roster. Brian Thomas Jr. lost 258 dynasty points, and the 0–13 club cannot afford to turn every decline into a sale.",
 "2": "Tetairoa McMillan caught five of six targets for 171 yards and two touchdowns. Jonathan Taylor’s 9.6 would have been a rather more pressing concern had Houston kept the score close; Miami instead had 72 points of separation. New England is unlikely to volunteer the same margin.",
 "3": "Jordan Addison caught seven passes for 91 yards and a touchdown. The Patriots had just 79.1 points, yet got past the league’s unbeaten regular-season leader. The AFC championship will require something more dependable than hoping Miami misplaces its scoring shoes.",
 "4": "John Metchie III caught three passes for 83 yards and a touchdown; Shedeur Sanders gained 202 dynasty points while Chris Brazzell II lost 229. The Jets’ 6–7 season makes the contrast between a useful performance and an uncertain asking price worth watching.",
 "5": "Caleb Williams threw for 391 yards and rushed for another 48 with two total touchdowns. Sean Tucker climbed 982 dynasty points during Baltimore’s 2,114-point net gain. The Ravens have a quarterback performance to celebrate without treating the rest of the roster like an unlimited expense account.",
 "6": "Myles Garrett posted two sacks and two tackles for loss. Pat Bryant gained 346 dynasty points even as Chris Rodriguez Jr. lost 243. Cincinnati’s winter should be considerably less about finding a headline than finding enough people to share one with Garrett.",
 "7": "Andy Dalton threw for 309 yards and three touchdowns, while Derwin James Jr. fell 457 dynasty points. Cleveland’s 8–5 finish does not make either a good week or a market decline sufficient reason to rearrange its entire investment portfolio.",
 "8": "Yaya Diaby produced two sacks and three tackles for loss and gained 147 dynasty points. Rachaad White lost 100. Pittsburgh has a defensive standout to build around and a 4–9 record that offers precious little room for expensive mistakes elsewhere.",
 "9": "DJ Moore caught six passes for 113 yards and two touchdowns. Houston still lost by 72.0; Anthony Richardson Sr. gained 522 dynasty points while Bucky Irving fell 1,251. Those are offseason decisions, not points Miami is obliged to return.",
 "10": "Bryce Young threw for 340 yards and four touchdowns; his dynasty appraisal rose 385 points. Foyesade Oluokun lost 150. Indianapolis has a passing performance worth celebrating, even if the 4–8–1 standings still look like a piece of modern art.",
 "11": "Cam Ward threw for 249 yards and two touchdowns and gained 393 dynasty points. Calvin Ridley fell 145. Jacksonville's 3–9–1 season leaves room for improvement, but the quarterback's progress is a more tangible starting point than another expensive rebuilding slogan.",
 "12": "Josh Hines-Allen supplied four solo tackles, a sack and two quarterback hits; his value rose 216 points. Baker Mayfield lost 222. Tennessee finished 8–5, and the difference between those market moves is a reminder that one useful asset cannot settle an entire roster budget.",
 "13": "George Pickens caught five passes for 90 yards, but Denver scored just 58.8. Javonte Williams gained 319 dynasty points while A.J. Brown lost 169. The Doncos’ flawless regular season deserves its own celebration, preferably somewhere without a copy of the divisional box score.",
 "14": "Azareye’h Thomas recorded an interception and a pass defended. Kansas City’s six transaction entries helped distinguish the busiest roster from its 1–12 finish; the 5,605-point market gain makes December notably kinder to the balance sheet than the standings.",
 "15": "Byron Murphy II produced two sacks and four assisted tackles. His appraisal rose 363 points, while Drew Sample fell 686. The Raiders’ 3,421-point net gain gives the front office some breathing room, not a reason to buy every young player with an attractive birthday.",
 "16": "Arvell Reese contributed six assisted tackles and an interception, and gained 623 dynasty points. J.J. McCarthy lost 188. The Chargers finished 8–5; a roster with several ways to get useful production has more value than one that merely boasts a long receipt.",
 "17": "Kayvon Thibodeaux recorded a sack and two quarterback hits. He gained 74 dynasty points while Adonai Mitchell fell 217. Dallas’s 885-point net decline deserves attention, but not every owner with a trade offer is bringing a solution to the Cowboys’ 6–7 season.",
 "18": "Sonny Styles logged eight solo tackles and 12 assists, plus a fumble recovery. His dynasty value rose 1,478 points while Laquon Treadwell lost 842. The Giants won by 6.3, so the distinction between a useful reserve and an expensive passenger is no longer an abstract discussion.",
 "19": "Justin Herbert threw for 291 yards and two touchdowns. Reggie Virgil gained 469 dynasty points; Rashee Rice lost 360. Philadelphia’s portfolio nevertheless gained 775 while its title bid ended by 96.2. The market and the playoff bracket are clearly not on speaking terms.",
 "20": "Trent McDuffie recorded three passes defended and a fumble recovery; Matthew Golden gained 117 dynasty points while Eli Raridon fell 316. Washington finished 6–7. Its offseason case is about the depth behind productive players, not buying a replacement every time a price moves.",
 "21": "Dak Prescott rushed for three touchdowns and threw for 181 yards. DeForest Buckner gained 107 dynasty points, while Malachi Fields fell 283. Chicago can find some useful performers inside a 4–9 season without pretending the entire roster needs either a medal or a moving van.",
 "22": "Lukas Van Ness recorded two sacks and two quarterback hits. Tykee Smith gained 139 dynasty points while Emmett Johnson lost 129. Detroit's 9–4 finish offers a solid base; a real NFL role is still a better reason to bid than a rumor circulating at the speed of a group chat.",
 "23": "Jermod McCoy intercepted two passes and added four solo tackles. His value rose 184 dynasty points while Saquon Barkley lost 100. Green Bay has useful evidence for a 5–8 club’s succession planning rather than another reason to buy an entire rookie class.",
 "24": "Christian McCaffrey caught all seven targets for 113 yards and a touchdown, in addition to his rushing work. Josiah Trotter gained 613 dynasty points; Micah Parsons lost 306. Minnesota has established production to retain and more interesting offseason problems than declaring everyone untouchable.",
 "25": "Kool-Aid McKinstry recorded three solo tackles and two passes defended. Kenny Gainwell gained 130 dynasty points, while Omar Cooper Jr. lost 101. Atlanta needs more useful NFL work around a 4–9 roster; a trade candidate with a famous surname does not get extra points for the lettering.",
 "26": "Cam Skattebo ran for 117 yards and a touchdown on 18 carries. Tommy Tremble rose 200 dynasty points while Tank Bigsby fell 169. Carolina’s 7–6 season leaves enough useful pieces to negotiate patiently instead of making every incoming offer a referendum on management.",
 "27": "Chuba Hubbard ran for 100 yards and two touchdowns and gained 143 dynasty points. Dallas Turner fell 558; the Aints lost by 6.3. A close elimination can make every personnel decision feel enormous, but the offseason does not award points for selling a player in frustration.",
 "28": "Abdul Carter registered a sack and four quarterback hits. Quinn Ewers gained 136 dynasty points while Michael Pittman Jr. fell 201. Tampa Bay’s 6–7 roster has useful performers; paying a certainty premium for every acquisition would leave the owner very little money for uncertainty.",
 "29": "Derrick Henry rushed for 40 yards and a touchdown. Tyler Allgeier gained 127 dynasty points, while Tucker Kraft fell 181. Arizona’s 8–5 record allows a measured winter: a price decline is not the same thing as an eviction notice from an NFL depth chart.",
 "30": "T.J. Watt recorded three sacks and four quarterback hits. Jacob Rodriguez gained 705 dynasty points; Jakobi Meyers lost 80. The Rams’ 1,505-point portfolio gain gives a 7–6 club options to improve the roster rather than an obligation to buy more of what it already owns.",
 "31": "Chase Young recorded a sack and an interception on the way to 56.6 fantasy points. Josh Allen’s 30.8 made the 49ers’ leading pair more productive than all of Philadelphia. Xavier Restrepo gained 393 dynasty points while Joe Royer fell 863; even a rout leaves the front office some business.",
 "32": "Montez Sweat delivered two sacks and two quarterback hits. Eli Stowers gained 428 dynasty points while Chris Bell fell 172. Seattle’s 5–8 finish leaves room for targeted improvements; the trade ledger is not a competition for the most dramatic change of scenery."
};
 const playoffLedes={
 "2": [
  "Miami beat Houston 156.8–84.8 after an 11–2 regular season, advancing to the AFC championship. Tetairoa McMillan led the Dolphins with 34.1 points, and the 72-point margin was big enough to make the calculator redundant.",
  "The Dolphins’ supporting production took the pressure off McMillan. New England stands between Miami and the final."
 ],
 "3": [
  "New England upset Denver 79.1–58.8. The Patriots’ 9–4 regular-season record and No. 6 league rank remain unchanged; Denver’s 13–0 record supplied no extra points.",
  "New England had already beaten Cleveland 66.4–61.0 in Week 14. Jordan Addison and D’Andre Swift helped carry the Patriots through a second elimination game. The club is developing an expensive habit for higher seeds."
 ],
 "9": [
  "Houston’s championship bid ended with Miami’s 156.8–84.8 win. The 72-point gap makes an argument about one unlucky lineup decision rather difficult to sustain.",
  "The Texans finished the regular season 9–4 and No. 8 in the league. Jeremiah Trotter Jr. outscored Evan Williams by 11.5 in the IDP flex comparison; that is a depth question, not a 72-point escape hatch. The result is settled; the offseason has a whole different scoreboard."
 ],
 "13": [
  "Denver’s 13–0 regular season and No. 1 league rank survived on paper. The championship campaign did not: New England won 79.1–58.8.",
  "The Doncos lost by 20.3 despite George Pickens contributing 14.0. A first-round bye protected Denver from one elimination game; it did not come with insurance for the next one."
 ],
 "18": [
  "The Giants advanced 111.7–105.4 over New Orleans. Their 8–5 regular season and No. 12 league rank remain unchanged; a 6.3-point playoff margin is enough to give the Aints an offseason supply of what-ifs.",
  "New York beat Detroit 110.9–85.0 in Week 14 and has now won two elimination games. San Francisco is the next test, and the Giants are not getting a discount for good behavior."
 ],
 "19": [
  "Philadelphia lost 56.8–153.0 to San Francisco, ending its championship campaign. The Eagles finished the regular season 8–5 and No. 13 in the league; this 96.2-point defeat has its own rather unflattering place in the postseason scrapbook.",
  "The Eagles beat Minnesota 101.5–74.3 in Week 14. A week later, the offense and defense combined could barely outscore Chase Young alone."
 ],
 "27": [
  "New Orleans lost to the Giants 105.4–111.7. A 10–3 regular season and No. 3 league rank stand, but the 6.3-point loss ends the championship bid.",
  "Chuba Hubbard provided 26.0 points; the Giants found just enough across their lineup to make that a very good effort on a very bad Sunday."
 ],
 "31": [
  "San Francisco beat Philadelphia 153.0–56.8 after a 10–3 regular season and No. 4 league rank. Chase Young and Josh Allen supplied 87.4 of the winner’s points; the 49ers’ supporting cast could have taken a very generous lunch break.",
  "The 96.2-point margin sends San Francisco to the NFC championship against the Giants, not to the trophy presentation."
 ]
};
 const teamCopy={
 "1": {
  "sentiment": [
   "Laiatu Latu’s 23.7 points were a welcome interruption to a 0–13 season. Buffalo can at least offer him a winter without another standings update."
  ],
  "outlook": [
   "Buffalo enters the offseason at 0–13. The shopping list needs affordable contributors, not a fantasy auction in which every other manager gets to name the price."
  ]
 },
 "2": {
  "sentiment": [
   "McMillan and Gibbs combined for 64.3 points; Houston needed the rest of its lineup to supply considerably more than polite applause."
  ],
  "outlook": [
   "Miami meets New England for the AFC championship. The Dolphins’ 11–2 regular season and 156.8-point divisional performance are impressive, but neither can be deposited into the next score.",
   "Jonathan Taylor’s 9.6 followed 23.5 in Week 14. Miami won comfortably despite that drop; the Patriots have little incentive to grant the same luxury.",
   "One win separates Miami from the league final. The parade committee can keep its deposit refundable."
  ]
 },
 "3": {
  "sentiment": [
   "Jordan Addison supplied 23.6 of New England’s 79.1 points. Denver’s perfect record discovered that even a modest entrance fee can be too expensive."
  ],
  "outlook": [
   "New England meets Miami for the AFC championship after eliminating Denver. The Patriots finished the regular season 9–4; the 79.1-point divisional lineup did the important work this week.",
   "Jordan Addison led the Patriots with 23.6, while Zach Allen managed 1.5. Miami’s 156.8-point divisional performance is a warning that Miami may charge a much higher admission fee.",
   "The Patriots have earned a conference championship appearance, not a trophy engraving."
  ]
 },
 "4": {
  "sentiment": [
   "John Metchie III edged Kirk Cousins 17.3 to 16.5. For a 6–7 club, that is a rare argument in which both sides have something to offer."
  ],
  "outlook": [
   "The Jets finished 6–7 and have draft capital to protect. A future pick is worth more than the satisfaction of winning a negotiation for a redundant player."
  ]
 },
 "5": {
  "sentiment": [
   "Caleb Williams put up 30.5 and Will Lee III added 25.0. The Ravens found plenty of December production, just not a way to rewind the bracket."
  ],
  "outlook": [
   "Baltimore’s 8–5 season leaves a useful core. The retention board is a working list, not a lifetime membership card; a sufficiently good offer can still change the picture."
  ]
 },
 "6": {
  "sentiment": [
   "Myles Garrett’s 35.6 points made a persuasive case for keeping him; the 2–11 record made a considerably less persuasive case for keeping everything around him."
  ],
  "outlook": [
   "Cincinnati’s 2–11 season leaves a crowded offseason agenda. A substantial lineup upgrade would be more useful than a dozen transactions that merely rearrange the furniture."
  ]
 },
 "7": {
  "sentiment": [
   "Andy Dalton’s 22.6 and Elic Ayomanor’s 19.0 gave Cleveland useful depth. Unfortunately the injury-insurance policy does not cover a completed playoff elimination."
  ],
  "outlook": [
   "Cleveland’s 8–5 roster has an offseason to build injury insurance at sensible prices. The best time to buy a replacement is before the other manager knows the starter is missing."
  ]
 },
 "8": {
  "sentiment": [
   "Yaya Diaby’s 33.7 points and Khalil Shakir’s 25.0 made a loud argument on a 4–9 roster. Neither needed a publicity budget."
  ],
  "outlook": [
   "Pittsburgh finished 4–9. Dependable output at an ordinary price would do more for the Steelers than paying a premium for the next fashionable name on the trade board."
  ]
 },
 "9": {
  "sentiment": [
   "DJ Moore supplied 30.3 of Houston’s 84.8. The Texans could have used a few more employees working at his rate."
  ],
  "outlook": [
   "Houston’s championship run ended against Miami. The 9–4 regular season remains intact; there is no next title matchup for the Texans.",
   "DJ Moore’s 30.3 and Rome Odunze’s 15.2 are useful production to carry into the offseason. Evan Williams’s 2.0 illustrates why the supporting lineup deserves attention.",
   "The remaining NFL weeks can inform dynasty decisions without pretending a placement game offers another route to the trophy."
  ]
 },
 "10": {
  "sentiment": [
   "Bryce Young’s 29.7 dwarfed Jamien Sherwood’s 7.0 among the measured performances. Indianapolis has a reason to resist a bargain-bin offer for its quarterback."
  ],
  "outlook": [
   "Indianapolis finished 4–8–1. A credible alternative to any expensive acquisition gives the Colts something valuable in negotiations: the ability to close the app."
  ]
 },
 "11": {
  "sentiment": [
   "Cam Ward’s 16.8 and Marvin Harrison Jr.’s 15.8 were separated by roughly a point. Jacksonville’s development projects at least supplied a little competition for the front page."
  ],
  "outlook": [
   "Jacksonville’s 3–9–1 finish leaves its young players time to develop. The next meaningful milestones are NFL opportunities, not another round of offseason optimism."
  ]
 },
 "12": {
  "sentiment": [
   "Josh Hines-Allen’s 37.9 points exceeded DK Metcalf’s 12.7 by 25.2. Tennessee found a rather extreme definition of sharing the workload."
  ],
  "outlook": [
   "Tennessee’s 8–5 record leaves a credible base. The offseason challenge is to spread dependable production across the lineup instead of asking one or two players to carry the entire operation."
  ]
 },
 "13": {
  "sentiment": [
   "George Pickens supplied 14.0 in a 58.8-point lineup. A 13–0 record turned out to be a very handsome ticket to one extremely unpleasant Sunday."
  ],
  "outlook": [
   "Denver’s 13–0 regular season is in the books, and the championship run ended with New England’s 79.1–58.8 win. The Doncos do not have another title matchup.",
   "The AFC West regular-season records remain Denver 13–0, Los Angeles Chargers 8–5, Kansas City 1–12 and Las Vegas 1–12. None can reverse the divisional result.",
   "George Pickens’s 14.0 and Ernest Jones IV’s 4.5 belong in an offseason lineup review. Thirteen wins are worth celebrating; the fourteenth cannot be purchased retroactively."
  ]
 },
 "14": {
  "sentiment": [
   "Azareye’h Thomas delivered 17.6 while the Chiefs gained 5,605 dynasty points. Kansas City’s December accounting department had a much better season than its 1–12 scoreboard."
  ],
  "outlook": [
   "Kansas City’s 1–12 finish leaves plenty of work despite its market gains. Scarce starting positions deserve more of the budget than another player who duplicates an existing option."
  ]
 },
 "15": {
  "sentiment": [
   "Byron Murphy II supplied 24.7 and Chris Brooks 14.4. The Raiders’ 1–12 season makes that pair a useful reminder that a liquidation sale need not include every shelf."
  ],
  "outlook": [
   "Las Vegas finished 1–12. Useful NFL opportunities matter more than birthdays alone; the Raiders have room for both young assets and established contributors at defensible prices."
  ]
 },
 "16": {
  "sentiment": [
   "Arvell Reese scored 25.4 and Jacob Parrish 18.7. The Chargers’ defenders are supplying a convincing advertisement for their roster spots."
  ],
  "outlook": [
   "The Chargers finished 8–5. Versatility has genuine value when the players can legally cover the required slots; buying several interchangeable players for one slot is a different business."
  ]
 },
 "17": {
  "sentiment": [
   "Kayvon Thibodeaux and Travis Etienne Jr. finished at 14.8 and 14.4 respectively. Dallas at least has two contributors willing to disagree with the falling market."
  ],
  "outlook": [
   "Dallas finished 6–7 with a declining market valuation. The offseason offers a chance to buy production at a price supported by the player’s opportunity, rather than a reassuring number on a ranking page."
  ]
 },
 "18": {
  "sentiment": [
   "Sonny Styles’s 42.2 points made up more than a third of the Giants’ 111.7. He has earned considerably more than a complimentary parking space."
  ],
  "outlook": [
   "The Giants meet San Francisco for the NFC championship. Their 111.7–105.4 escape against New Orleans bought them one more elimination game.",
   "Sonny Styles provided 42.2; Kedon Slovis supplied 1.3. Against a 49ers club that just scored 153.0, the Giants may need more of the lineup to participate in the festivities.",
   "The Giants finished 8–5 in the regular season. The next result, not the NFC East table, determines whether they reach the final."
  ]
 },
 "19": {
  "sentiment": [
   "Justin Herbert and Chop Robinson supplied 41.0 of Philadelphia’s 56.8 points. The rest of the lineup apparently opted for a very inexpensive Christmas."
  ],
  "outlook": [
   "Philadelphia’s championship run ended against San Francisco, 153.0–56.8. Its 8–5 regular-season record is unchanged.",
   "Justin Herbert’s 21.0 and Chop Robinson’s 20.0 offered something to retain; Devin Singletary’s zero was rather less helpful. The offseason offers a chance to address depth without panic buying.",
   "The Giants finished 8–5, Washington 6–7 and Dallas 6–7. The NFC East table remains history, not a route back into the championship."
  ],
  "management": [
   "The missed WR call: Reggie Virgil beat Rashee Rice by 16.2. Rashee Rice started in the WR slot. The losing margin was 96.2; the documented alternate offered only 16.2."
  ]
 },
 "20": {
  "sentiment": [
   "Trent McDuffie scored 28.5 and Jordan Love added 25.9. Washington’s 6–7 record suggests the supporting cast could use a few more speaking parts."
  ],
  "outlook": [
   "Washington finished 6–7. The next roster needs enough depth to absorb ordinary weekly swings without requiring the manager to treat every disappointing box score as a restructuring announcement."
  ]
 },
 "21": {
  "sentiment": [
   "Dak Prescott delivered 26.4 and Braelon Allen 21.6. Chicago’s 4–9 season is not an argument for discarding the people who showed up."
  ],
  "outlook": [
   "Chicago finished 4–9. The most urgent lineup deficiencies deserve first claim on the offseason budget; optional improvements can wait for better terms."
  ]
 },
 "22": {
  "sentiment": [
   "Lukas Van Ness’s 24.8 and Blake Corum’s 23.4 were separated by 1.4 points. Detroit has two useful December performances and no need to invent a job promotion for either."
  ],
  "outlook": [
   "Detroit’s 9–4 season leaves useful production to retain. A genuine NFL role is worth more than an imagined promotion, even if the rumor makes a more exciting trade pitch."
  ],
  "players": [
   "The weekly contribution for Detroit Lions includes Lukas Van Ness (24.8 fantasy points); the longer reference is Tee Higgins (17.7 per game, 12 weeks). Van Ness and Higgins give Detroit two different kinds of production to build around. A single Sunday is not a promotion notice; sustained NFL opportunities matter more than a hot box score. Blake Corum contributed 23.4 NFL fantasy points."
  ]
 },
 "23": {
  "sentiment": [
   "Jermod McCoy scored 36.6 and Fernando Mendoza added 26.3. Green Bay’s youngsters have put some fairly persuasive numbers on the succession plan."
  ],
  "outlook": [
   "Green Bay finished 5–8. The offseason has room for affordable depth around its productive players; a first-round pick is a rather expensive emergency repair kit."
  ]
 },
 "24": {
  "sentiment": [
   "Christian McCaffrey delivered 28.2. Minnesota’s 9–4 finish did not buy a divisional berth, but selling useful production simply because the season ended would be a peculiar victory lap."
  ],
  "outlook": [
   "Minnesota finished 9–4. The Vikings can retain dependable production without declaring every useful player immune from a sufficiently attractive offer."
  ]
 },
 "25": {
  "sentiment": [
   "Kool-Aid McKinstry’s 16.0 and Antonio Williams’s 14.6 made a close contest for Atlanta’s internal bragging rights. The club can afford to demand more than a famous name in its next trade."
  ],
  "outlook": [
   "Atlanta finished 4–9. Players with a plausible route to more NFL work are worth the Falcons’ attention; a dramatic highlight alone is not a job description."
  ]
 },
 "26": {
  "sentiment": [
   "Cam Skattebo’s 19.2 and Jahan Dotson’s 18.0 make a useful pair of receipts for Carolina’s next negotiation. A pretty trade graphic is not a third scoring contribution."
  ],
  "outlook": [
   "Carolina finished 7–6. The offseason trade market should reward deals that actually improve the lineup, not the number of screenshots the front office can send to the group chat."
  ]
 },
 "27": {
  "sentiment": [
   "Chuba Hubbard put up 26.0 and Justin Jefferson added 19.4. New Orleans lost by 6.3 anyway, which is enough to make a perfectly good Sunday feel like a clerical error."
  ],
  "outlook": [
   "New Orleans is out of the championship after its 105.4–111.7 loss to the Giants. The 10–3 regular-season record remains a substantial achievement, even if the trophy is going elsewhere.",
   "Chuba Hubbard’s 26.0 and Justin Jefferson’s 19.4 gave the Aints a chance. Jordan Mason’s 3.8 following 11.0 in Week 14 is a personnel question for the offseason, not a reason to rewrite the result.",
   "The NFC South records stand: New Orleans 10–3, Carolina 7–6, Tampa Bay 6–7 and Atlanta 4–9. No placement finish changes who advanced."
  ]
 },
 "28": {
  "sentiment": [
   "Abdul Carter’s 34.7 nearly doubled Jonah Coleman’s 18.2. Tampa Bay’s useful production did not require a certificate of guaranteed future employment."
  ],
  "outlook": [
   "Tampa Bay finished 6–7. Established contributors can justify a premium when they genuinely improve the lineup; certainty bought at any price is not much of a bargain."
  ]
 },
 "29": {
  "sentiment": [
   "Derrick Henry’s 13.4 and Demario Davis’s 11.2 led Arizona’s measured scoring. The Cardinals do not need to hold a retirement ceremony every time an established player has a quiet Sunday."
  ],
  "outlook": [
   "Arizona finished 8–5. The Cardinals have time to distinguish a temporary scoring dip from a genuine change in role without holding an emergency clearance sale."
  ]
 },
 "30": {
  "sentiment": [
   "T.J. Watt delivered 42.8, more than twice DeVonta Smith’s 19.9. The Rams have a defensive headline; they still need a whole roster behind it."
  ],
  "outlook": [
   "The Rams finished 7–6; the offseason offers a chance to address lineup needs across positions instead of buying additional depth where useful production already exists."
  ]
 },
 "31": {
  "sentiment": [
   "Chase Young and Josh Allen combined for 87.4 points, more than Philadelphia’s entire lineup. San Francisco could have issued a two-man press release and still had a rather convincing score."
  ],
  "outlook": [
   "San Francisco meets the Giants for the NFC championship. The 49ers finished the regular season 10–3 and dispatched Philadelphia 153.0–56.8.",
   "Chase Young’s 56.6 and Josh Allen’s 30.8 gave San Francisco a formidable cushion. Carnell Tate’s 5.1 was affordable this week; the Giants have no obligation to provide another one.",
   "One game stands between the 49ers and the final. The 96.2-point divisional margin is a wonderful souvenir and a useless down payment."
  ]
 },
 "32": {
  "sentiment": [
   "Montez Sweat’s 23.3 and Malik Nabers’s 21.4 supplied Seattle with a pair of useful performances. A 5–8 record is no reason to sell both just to make the transaction page look busier."
  ],
  "outlook": [
   "Seattle finished 5–8. Actual NFL production should drive the next investment, not the urgency of a verdict delivered by the offseason group chat."
  ]
 }
};
 for(const t of d.teams){
  const edits=teamCopy[String(t.roster_id)], article=t.inquirer_article;
  if(!edits||article?.sections?.length!==8)return original;
  for(const s of article.sections){
   if(edits[s.kind])s.paragraphs=edits[s.kind];
   if(s.kind==='sentiment')s.paragraphs=[groundedSentiment[String(t.roster_id)],edits.sentiment.at(-1)];
   if(s.kind==='lede'&&playoffLedes[String(t.roster_id)])s.paragraphs=playoffLedes[String(t.roster_id)];
   if(s.kind==='cool-throne'&&String(t.roster_id)==='19')s.paragraphs=['Justin Herbert fell from 31.2 in Week 14 to 21.0 in Week 15. Devin Singletary supplied zero. The 96.2-point margin makes Philadelphia’s depth a winter concern rather than a problem that can be repaired in another championship lineup. Reggie Virgil’s 16.2-point advantage over Rashee Rice was a genuine missed opportunity, but even that improvement would have left a deficit of 80 points. A better lineup was available; a winning lineup is a much bigger claim.'];
   s.paragraphs=s.paragraphs.map(p=>editorializePostseasonParagraph(p,t.team_name));
  }
  article.paragraphs=article.sections.flatMap(s=>s.paragraphs||[]);
 }
 d.reader_editorial_correction={id:'2026-week15-reader-r4',source_sha256:WEEK15_SOURCE_SHA,original_editorial_revision:113,presentation_only:true,original_archive_unchanged:true};
 return d;
}
