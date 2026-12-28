// Observed transaction chronology, not a certified ownership interval model.
const roster=v=>v===null||typeof v==='string'&&/^(?:[1-9]|[12][0-9]|3[012])$/.test(v);
const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
const key=e=>JSON.stringify([e.leagueId,e.eventId,e.playerId]);
export function historicalTimeline({seasons,sourceRevision}){
 if(!token(sourceRevision)||!Array.isArray(seasons))throw Error('Invalid timeline identity');
 const chain={2024:'1113982138841436160',2025:'1180251688940855296',2026:'1316867686394769408'};
 const players=new Map(),seenSeasons=new Set();let rawCount=0,correctedCount=0,excludedCount=0;
 for(const s of seasons){
  if(chain[s.season]!==s.leagueId||seenSeasons.has(s.season)||!Array.isArray(s.rawEvents)||!Array.isArray(s.events))throw Error('Invalid timeline season');
  seenSeasons.add(s.season);
  const check=e=>{
   if(e.leagueId!==s.leagueId||e.season!==s.season||!token(e.eventId)||!token(e.playerId)||!Number.isSafeInteger(e.completedAt)||e.completedAt<=0||!Number.isInteger(e.week)||e.week<0||e.week>18||!roster(e.fromRosterId)||!roster(e.toRosterId)||e.fromRosterId===e.toRosterId||!['trade','waiver','free_agent','commissioner','draft'].includes(e.kind))throw Error('Invalid timeline event');
  };
  const raw=new Map(),effective=new Map();
  for(const e of s.rawEvents){check(e);if(raw.has(key(e)))throw Error('Duplicate raw event');raw.set(key(e),e);}
  for(const e of s.events){check(e);const r=raw.get(key(e));if(!r||effective.has(key(e))||['completedAt','kind','fromRosterId','toRosterId'].some(k=>r[k]!==e[k]))throw Error('Untraceable effective event');effective.set(key(e),e);}
  for(const [k,e] of raw){
   const current=effective.get(k),status=!current?'excluded-from-candidate-attribution':current.week!==e.week?'candidate-week-correction':'unchanged';
   rawCount++;if(!current)excludedCount++;else if(current.week!==e.week)correctedCount++;
   const list=players.get(e.playerId)||[];
   list.push({leagueId:e.leagueId,season:e.season,eventId:e.eventId,playerId:e.playerId,completedAt:e.completedAt,kind:e.kind,fromRosterId:e.fromRosterId,toRosterId:e.toRosterId,sourceWeek:e.week,candidateWeek:current?.week??null,attributionStatus:status});players.set(e.playerId,list);
  }
 }
 if(seenSeasons.size!==3)throw Error('Incomplete timeline chain');
 const rows=[...players].map(([playerId,events])=>({playerId,events:events.sort((a,b)=>a.completedAt-b.completedAt||a.eventId.localeCompare(b.eventId)),ownershipIntervalsVerified:false})).sort((a,b)=>a.playerId.localeCompare(b.playerId));
 return {schema:1,sourceRevision,scope:'observed completed transaction-player events; draft selections and missing ownership intervals not reconstructed here',ownershipCoverageVerified:false,transactionWeekMappingVerified:false,franchiseContinuityVerified:false,rawCount,correctedCount,excludedCount,players:rows};
}
export function playerTimeline(snapshot,id){
 if(snapshot?.schema!==1||snapshot.ownershipCoverageVerified!==false||!token(id))throw Error('Invalid timeline query');
 const data=snapshot.players.find(p=>p.playerId===id);
 return {status:data?'available-candidate':'not-covered',sourceRevision:snapshot.sourceRevision,ownershipCoverageVerified:false,data:data?structuredClone(data):null};
}
