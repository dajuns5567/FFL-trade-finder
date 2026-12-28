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

// Alternative evidence path: actual starter roster plus ordered ownership spells.
// event.week must be independently mapped to the scoring week, not guessed from timestamp.
// Initial ownership and complete event coverage are caller-certified.
export function attributeRecordedTradeStarts({leagueId,season,games,ownershipEvents,initialOwners,coverageVerified}={}){
 if(coverageVerified!==true||typeof leagueId!=='string'||![2024,2025,2026].includes(season)||!Array.isArray(games)||!Array.isArray(ownershipEvents)||!initialOwners||typeof initialOwners!=='object')throw Error('Verified ownership coverage required');
 const roster=v=>v===null||typeof v==='string'&&/^(?:[1-9]|[12][0-9]|3[012])$/.test(v);
 const byPlayer=new Map(),seen=new Set(),credits=[],exceptions=[],starts=new Set();
 for(const e of ownershipEvents){
  const k=e.eventId+'|'+e.playerId;
  if(e.leagueId!==leagueId||e.season!==season||typeof e.eventId!=='string'||!e.eventId||typeof e.playerId!=='string'||!e.playerId||seen.has(k)||!Number.isSafeInteger(e.completedAt)||e.completedAt<=0||!Number.isInteger(e.week)||e.week<0||e.week>18||!roster(e.fromRosterId)||!roster(e.toRosterId)||e.fromRosterId===e.toRosterId||!['trade','waiver','free_agent','commissioner','draft'].includes(e.kind))throw Error('Invalid ownership event');
  seen.add(k);const list=byPlayer.get(e.playerId)||[];list.push(e);byPlayer.set(e.playerId,list);
 }
 const spells=new Map(),invalid=new Set();
 for(const [playerId,list] of byPlayer){
  list.sort((a,b)=>a.completedAt-b.completedAt);
  if(!Object.hasOwn(initialOwners,playerId)||!roster(initialOwners[playerId])){invalid.add(playerId);continue;}
  let owner=initialOwners[playerId],start=0,acquisition=null,previous=null;const periods=[];
  for(const e of list){
   if(e.fromRosterId!==owner||previous&&(e.completedAt===previous.completedAt||e.week<previous.week)){invalid.add(playerId);break;}
   periods.push({owner,start,end:e.week,acquisition});
   owner=e.toRosterId;start=e.week;acquisition=e;previous=e;
  }
  periods.push({owner,start,end:18,acquisition});spells.set(playerId,periods);
 }
 for(const g of games){
  if(g.status!=='complete'||!Number.isInteger(g.week)||g.week<1||g.week>18||!roster(g.rosterId)||g.rosterId===null||!Array.isArray(g.players))throw Error('Incomplete game evidence');
  for(const p of g.players){
   const k=g.week+'|'+p.playerId;if(typeof p.playerId!=='string'||!p.playerId||starts.has(k)||!Number.isFinite(p.points))throw Error('Invalid or duplicate starter');starts.add(k);
   if(!byPlayer.has(p.playerId))continue;
   const matches=(spells.get(p.playerId)||[]).filter(s=>s.owner===g.rosterId&&s.start<=g.week&&s.end>=g.week);
   if(invalid.has(p.playerId)||!matches.length||(matches.length!==1&&matches.some(s=>s.acquisition?.kind==='trade'))){exceptions.push({playerId:p.playerId,week:g.week,rosterId:g.rosterId,reason:invalid.has(p.playerId)?'ownership-chain-unverified':'ambiguous-or-missing-ownership-spell'});continue;}
   const e=matches[0].acquisition;
   if(e?.kind==='trade')credits.push({transactionId:e.eventId,playerId:p.playerId,rosterId:g.rosterId,week:g.week,points:p.points});
  }
 }
 return {leagueId,season,credits,exceptions,recordedPoints:credits.reduce((s,p)=>s+p.points,0),franchiseContinuityVerified:false,productionLostVerified:false};
}
