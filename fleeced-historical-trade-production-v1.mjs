// Conservative same-season direct trade production attribution.
// Caller certifies game selection, complete ownership events and lineup lock times.
export function attributeDirectTradeStarts({leagueId,season,transfers,games,ownershipEvents,coverageVerified}={}){
 if(coverageVerified!==true||typeof leagueId!=='string'||![2024,2025,2026].includes(season)||![transfers,games,ownershipEvents].every(Array.isArray))throw Error('Verified ownership and timing coverage required');
 const events=new Map(),ids=new Set(),credits=[],starts=new Set();
 for(const e of ownershipEvents){
  if(e.leagueId!==leagueId||e.season!==season||typeof e.playerId!=='string'||!Number.isSafeInteger(e.completedAt)||e.completedAt<=0||typeof e.eventId!=='string'||!e.eventId||ids.has(e.eventId+'|'+e.playerId))throw Error('Invalid ownership event');
  ids.add(e.eventId+'|'+e.playerId);const list=events.get(e.playerId)||[];list.push(e);events.set(e.playerId,list);
 }
 const tradeMap=new Map();
 for(const t of transfers){
  const k=t.transactionId+'|'+t.playerId;
  if(t.leagueId!==leagueId||t.season!==season||tradeMap.has(k)||t.fromRosterId===t.toRosterId||!(events.get(t.playerId)||[]).some(e=>e.eventId===t.transactionId&&e.completedAt===t.completedAt&&e.fromRosterId===t.fromRosterId&&e.toRosterId===t.toRosterId&&e.kind==='trade'))throw Error('Unverified trade event');
  tradeMap.set(k,t);
 }
 for(const g of games){
  if(g.status!=='complete'||!Number.isInteger(g.week)||g.week<1||g.week>18||!Array.isArray(g.players))throw Error('Incomplete game evidence');
  for(const p of g.players){
   const k=g.week+'|'+p.playerId;
   if(starts.has(k)||!Number.isFinite(p.points)||!Number.isSafeInteger(p.lockAt)||p.lockAt<=0)throw Error('Invalid or duplicate starter evidence');
   starts.add(k);
   const prior=(events.get(p.playerId)||[]).filter(e=>e.completedAt<=p.lockAt).sort((a,b)=>b.completedAt-a.completedAt);
   if(!prior.length||prior[0].completedAt===p.lockAt||prior[1]?.completedAt===prior[0].completedAt)continue;
   const e=prior[0],t=tradeMap.get(e.eventId+'|'+p.playerId);
   if(!t||e.toRosterId!==g.rosterId)continue;
   credits.push({transactionId:t.transactionId,playerId:p.playerId,rosterId:g.rosterId,week:g.week,points:p.points});
  }
 }
 return {leagueId,season,credits,recordedPoints:credits.reduce((s,p)=>s+p.points,0),franchiseContinuityVerified:false,productionLostVerified:false};
}
