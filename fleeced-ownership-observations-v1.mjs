// Weekly roster observations are anchors, not timestamped ownership intervals.
// Do not treat missing matchup rosters as free agency or force transaction week mapping.
export function reconcileOwnershipObservations({seasons,timeline}){
 if(timeline?.ownershipCoverageVerified!==false||!Array.isArray(timeline.players))throw Error('Invalid candidate timeline');
 const byPlayer=new Map(timeline.players.map(p=>[p.playerId,p])),observations=new Map(),seen=new Set(),coverage=[];
 let observed=0,matched=0,unanchored=0,mismatched=0,ambiguous=0,missingRosterRows=0;
 const correctionEvidence=[];
 for(const s of seasons){
  if(seen.has(s.season))throw Error('Duplicate season');seen.add(s.season);
  // This correction is observation-only: it does not change source event weeks
  // or previously attributed production. Both legs and all three snapshots must match.
  const exchangeId='1291095184414633984';
  const exchangePlayers=new Set(['10236','4066']);
  const legs=timeline.players.filter(p=>exchangePlayers.has(p.playerId)).flatMap(p=>p.events.filter(e=>e.eventId===exchangeId&&e.season===2025).map(e=>({...e,playerId:p.playerId})));
  const owns=(w,p,r)=>s.rows[w]?.filter(m=>m.players?.some(x=>String(x)===p)).length===1&&s.rows[w].some(m=>String(m.roster_id)===r&&m.players?.some(x=>String(x)===p));
  const exchangeObserved=s.season===2025&&legs.length===2&&legs.every(e=>e.kind==='trade'&&e.completedAt===1762733653899&&e.sourceWeek===9&&e.candidateWeek===9&&owns(9,e.playerId,e.fromRosterId)&&owns(10,e.playerId,e.fromRosterId)&&owns(11,e.playerId,e.toRosterId))&&legs.some(e=>e.playerId==='10236'&&e.fromRosterId==='18'&&e.toRosterId==='10')&&legs.some(e=>e.playerId==='4066'&&e.fromRosterId==='10'&&e.toRosterId==='18');
  if(s.season===2025)correctionEvidence.push({eventId:exchangeId,applied:exchangeObserved,legs:legs.map(e=>({playerId:e.playerId,completedAt:e.completedAt,sourceWeek:e.sourceWeek,candidateWeek:e.candidateWeek,week9Origin:owns(9,e.playerId,e.fromRosterId),week10Origin:owns(10,e.playerId,e.fromRosterId),week11Destination:owns(11,e.playerId,e.toRosterId)}))});
  for(const [wk,rows] of Object.entries(s.rows).sort(([a],[b])=>Number(a)-Number(b))){
   const week=Number(wk),owners=new Map(),rosters=new Set();
   for(const r of rows){
    const id=String(r.roster_id);
    if(!/^(?:[1-9]|[12][0-9]|3[012])$/.test(id)||rosters.has(id))throw Error('Invalid roster observation');
    rosters.add(id);if(!Array.isArray(r.players)){missingRosterRows++;continue;}
    const unique=new Set(r.players.map(String).filter(p=>p!=='0'));
    for(const playerId of unique){const list=owners.get(playerId)??[];list.push(id);owners.set(playerId,list);}
   }
   coverage.push({season:s.season,week,rosters:rosters.size});
   for(const [playerId,ids] of owners){
    const p=byPlayer.get(playerId),draft=p?.draftSelections?.find(d=>d.season===s.season);
    const events=(p?.events??[]).filter(e=>e.season===s.season&&e.candidateWeek!==null)
      .filter(e=>!(Number.isSafeInteger(draft?.draftCompletedAt)&&Number.isSafeInteger(e.completedAt)&&e.completedAt<draft.draftCompletedAt))
      .map(e=>exchangeObserved&&exchangePlayers.has(playerId)&&e.eventId===exchangeId?{...e,candidateWeek:11}:e)
      .filter(e=>e.candidateWeek<=week);
    // Draft completion is the later ownership anchor; pre-completion events
    // remain in raw chronology, not in the postdraft roster expectation.
    const last=events.at(-1);
    // Same-week event timing is not a proven lock time; retain all plausible
    // observed origins/destinations instead of inventing precise tenure.
    const same=events.filter(e=>e.candidateWeek===week);
    const prior=events.filter(e=>e.candidateWeek<week).at(-1);
    const possibilities=new Set(same.flatMap(e=>[e.fromRosterId,e.toRosterId]));
    if(prior)possibilities.add(prior.toRosterId);
    else if(draft)possibilities.add(draft.rosterId);
    const expected=last?last.toRosterId:draft?.rosterId;
    let status;
    if(ids.length!==1){status='ambiguous-roster-observation';ambiguous++;}
    else if(expected===undefined){status='no-event-anchor';unanchored++;}
    else if(possibilities.has(ids[0])||expected===ids[0]){status='candidate-consistent';matched++;}
    else{status='candidate-conflict';mismatched++;}
    const list=observations.get(playerId)??[];list.push({season:s.season,week,rosterIds:ids,status,expectedRosterId:expected??null,anchorEventId:last?.eventId??null});observations.set(playerId,list);observed++;
   }
  }
 }
 const players=[...new Set([...byPlayer.keys(),...observations.keys()])].sort().map(playerId=>({playerId,observations:observations.get(playerId)??[],ownershipIntervalsVerified:false}));
 return {schema:1,sourceRevision:timeline.sourceRevision,ownershipCoverageVerified:false,transactionWeekMappingVerified:false,scope:'positive weekly roster observations only; absence does not establish free agency',coverage,players,correctionEvidence,observed,matched,unanchored,mismatched,ambiguous,missingRosterRows};
}
