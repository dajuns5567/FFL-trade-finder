// Candidate boundary anchors: do not infer continuous ownership from roster numbers alone.
export function reconcileCrossSeasonAnchors({observations,timeline,seasons,boundaries}){
 if(observations?.ownershipCoverageVerified!==false||timeline?.ownershipCoverageVerified!==false||observations.sourceRevision!==timeline.sourceRevision)throw Error('Invalid candidate evidence');
 const bySeason=new Map(seasons.map(s=>[s.season,s])),byPlayer=new Map(timeline.players.map(p=>[p.playerId,p]));
 const snapshots=new Map();
 function snapshot(season,week){
  const key=season+'|'+week;if(snapshots.has(key))return snapshots.get(key);
  const rows=bySeason.get(season)?.rows?.[week];const map=new Map(),seen=new Set();
  if(!Array.isArray(rows)||rows.length!==32)return null;
  for(const r of rows){const id=String(r.roster_id);if(!/^(?:[1-9]|[12][0-9]|3[012])$/.test(id)||seen.has(id)||!Array.isArray(r.players))return null;seen.add(id);for(const v of new Set(r.players.map(String))){if(v==='0')continue;map.set(v,map.has(v)?null:id);}}
  snapshots.set(key,map);return map;
 }
 const linksBySeason=new Map();
 for(const b of boundaries){
  if(b.toSeason!==b.fromSeason+1||linksBySeason.has(b.toSeason))throw Error('Invalid boundary');
  const from=new Map(),to=new Set();for(const l of b.links){if(from.has(l.fromRosterId)||to.has(l.toRosterId))throw Error('Ambiguous franchise link');from.set(l.fromRosterId,l.toRosterId);to.add(l.toRosterId);}
  linksBySeason.set(b.toSeason,from);
 }
 const counts={retained:0,unresolved:0},reasons={},players=[];
 for(const p of observations.players){
  const history=byPlayer.get(p.playerId);
  const rows=p.observations.map(o=>{
   if(o.status!=='no-event-anchor')return {...o};
   const prev=bySeason.get(o.season-1),links=linksBySeason.get(o.season),lastWeek=prev?Math.max(...Object.keys(prev.rows).map(Number)):null;
   const old=snapshot(o.season-1,lastWeek),first=snapshot(o.season,1);
   const prior=old?.get(p.playerId),opening=first?.get(p.playerId);
   let reason=null;
   if(!old||!first)reason='incomplete-boundary-rosters';
   else if(!prior||!opening)reason='missing-boundary-player';
   else if(!links||links.get(prior)!==opening)reason='unlinked-boundary-owner';
   else if(o.rosterIds.length!==1||o.rosterIds[0]!==opening)reason='different-observed-owner';
   else if(history?.draftSelections?.some(d=>d.season===o.season))reason='draft-reset';
   else if(history?.events?.some(e=>e.season===o.season&&(e.candidateWeek===null||e.candidateWeek<=o.week)&&!(e.eventId==='1291095184414633984'&&['10236','4066'].includes(p.playerId)&&o.season===2025&&o.week<11&&observations.correctionEvidence?.some(c=>c.eventId===e.eventId&&c.applied===true))))reason='intervening-event';
   else {
    for(let w=1;w<=o.week;w++){if(snapshot(o.season,w)?.get(p.playerId)!==opening){reason='intermediate-observation-gap';break;}}
   }
   if(reason){counts.unresolved++;reasons[reason]=(reasons[reason]??0)+1;return {...o,boundaryStatus:reason};}
   counts.retained++;return {...o,boundaryStatus:'candidate-retained',boundaryAnchor:{priorSeason:o.season-1,priorWeek:lastWeek,priorRosterId:prior,openingRosterId:opening}};
  });
  players.push({playerId:p.playerId,observations:rows,ownershipIntervalsVerified:false});
 }
 if(counts.retained+counts.unresolved!==observations.unanchored)throw Error('Anchor count mismatch');
 return {schema:1,sourceRevision:timeline.sourceRevision,ownershipCoverageVerified:false,franchiseContinuityVerified:false,transactionWeekMappingVerified:false,observed:observations.observed,originalMatched:observations.matched,originalConflicts:observations.mismatched,originalUnanchored:observations.unanchored,candidateRetained:counts.retained,remainingUnanchored:counts.unresolved,reasons,players};
}
