// Reader-only correction of the reviewed Week 15 original. The caller verifies
// the original raw bytes against the archive index before invoking this function.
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
 lead:['New York Giants 111.7 – New Orleans Aints 105.4. The Giants survived by 6.3 points, a margin small enough to keep New Orleans arguing with its lineup card until training camp. The divisional round has no customer-service desk.','San Francisco 49ers beat Philadelphia Eagles 153.0–56.8. A 96.2-point margin is less a close encounter than a football-shaped eviction notice.'],
 standings:['Denver Doncos entered the bracket 13-0; Miami Dolphins finished 11-2. Denver then fell 79.1–58.8 to New England. Thirteen wins bought a bye, not a warranty.','Minnesota, New England, Detroit and Houston all finished 9-4. New England is still playing; Houston is not. The regular-season standings look lovely in a frame, but they cannot start a playoff lineup.'],
 players:['Chase Young delivered 56.6 points for San Francisco, almost matching Philadelphia’s entire 56.8-point lineup on his own. The Eagles were two tenths of a point away from losing to one man.','Josh Allen added 30.8 for the 49ers, while Sonny Styles gave the Giants 42.2 in their narrow victory. The difference between a comfortable Sunday and an emergency group chat was considerably smaller in New York.'],
 decisions:['Travis Hunter outscored San Francisco starter David Bailey by 24.8 points. The 49ers had enough scoring to leave that fortune on the bench and still win by 96.2. A luxury the Aints would have gladly borrowed.','Kansas City recorded six roster-side moves. Its championship run is over, but the front office has apparently found a second sport in the transaction ledger. Buffalo has the rest of December to plan for next season.'],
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
 d.reader_editorial_correction={id:'2026-week15-recap-r1',source_sha256:WEEK15_SOURCE_SHA,original_editorial_revision:113,presentation_only:true,original_archive_unchanged:true};
 return d;
}
