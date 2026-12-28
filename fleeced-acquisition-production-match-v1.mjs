// Match direct, observed starter credits to original trade acquisitions.
// Candidate evidence only: missing credits are not evidence of zero production.
const key=(...v)=>JSON.stringify(v);
const id=v=>typeof v==='string'&&v.length>0;
const money=v=>Number.isSafeInteger(v)&&v>=0;
export function matchAcquisitionProduction({audit,trades,credits,coverage}){
 if(!Array.isArray(audit?.results)||!Array.isArray(trades)||!Array.isArray(credits)||!Array.isArray(coverage))throw Error('Missing evidence');
 const windows=new Map();
 for(const w of coverage){if(!Number.isInteger(w.season)||!Number.isInteger(w.completedThrough)||w.completedThrough<1||w.completedThrough>18||windows.has(w.season))throw Error('Invalid coverage');windows.set(w.season,w.completedThrough);}
 const tx=new Map(),creditIndex=new Map(),seen=new Set(),excluded=[];
 for(const t of trades){if(!id(t.transactionId)||tx.has(t.transactionId)||!Number.isSafeInteger(t.completedAt)||!windows.has(t.season)||!Array.isArray(t.rosterIds)||!Array.isArray(t.moves))throw Error('Invalid production transaction');tx.set(t.transactionId,t);}
 for(const c of credits){
  const k=key(c.season,c.week,c.playerId);
  if(seen.has(k)||!id(c.playerId)||!id(c.rosterId)||!id(c.transactionId)||!Number.isInteger(c.week)||c.week<1||c.week>windows.get(c.season)||!windows.has(c.season)||!Number.isFinite(c.points))throw Error('Invalid or duplicate starter credit');
  seen.add(k);const k2=key(c.transactionId,c.playerId,c.rosterId,c.season),list=creditIndex.get(k2)||[];list.push(c);creditIndex.set(k2,list);
 }
 const rows=[],auditIds=new Set(),used=new Set();
 for(const a of audit.results){
  if(!id(a.transactionId)||auditIds.has(a.transactionId))throw Error('Duplicate audit transaction');auditIds.add(a.transactionId);
  const t=tx.get(a.transactionId);
  if(!t||t.season!==a.season||t.rosterIds.length!==2||new Set(t.rosterIds).size!==2){excluded.push({transactionId:a.transactionId,reason:'unmatched-or-nonbilateral-trade'});continue;}
  const moves=t.moves,players=a.assets.filter(x=>x.kind==='player');
  if(new Set(moves.map(m=>m.asset)).size!==moves.length||moves.length!==players.length||moves.some(m=>!id(m.asset)||m.from===m.to||!t.rosterIds.includes(m.from)||!t.rosterIds.includes(m.to)||players.filter(p=>p.id===m.asset&&p.rosterId===m.to).length!==1)){excluded.push({transactionId:a.transactionId,reason:'unmatched-player-moves'});continue;}
  const allocations=a.status==='allocated'?a.allocations:[];
  if(a.status==='allocated'&&(allocations.length!==a.assets.length||allocations.some(x=>x.transactionId!==a.transactionId||x.completedAt!==t.completedAt||!money(x.allocatedCost)||!t.rosterIds.includes(x.acquiringRosterId)))){excluded.push({transactionId:a.transactionId,reason:'unmatched-price-identity'});continue;}
  const assets=moves.map(m=>{
   const cs=creditIndex.get(key(t.transactionId,m.asset,m.to,t.season))||[];
   for(const c of cs){const k=key(c.season,c.week,c.playerId);if(used.has(k))throw Error('Duplicate matched credit');used.add(k);}
   const prices=allocations.filter(x=>x.kind==='player'&&x.assetId===m.asset&&x.acquiringRosterId===m.to&&x.surrenderingRosterId===m.from);
   const price=prices.length===1?prices[0]:null,points=cs.length?cs.reduce((n,c)=>n+c.points,0):null;
   return {playerId:m.asset,fromRosterId:m.from,toRosterId:m.to,starts:cs.length,points,allocatedCost:price?.allocatedCost??null,estimated:price?.estimated??null,pointsPer1000:points!==null&&price?.allocatedCost>0?1000*points/price.allocatedCost:null};
  });
  const sides=t.rosterIds.map(rosterId=>{
   const incoming=assets.filter(x=>x.toRosterId===rosterId),outgoing=assets.filter(x=>x.fromRosterId===rosterId);
   const observed=xs=>xs.some(x=>x.points!==null)?xs.reduce((n,x)=>n+(x.points??0),0):null;
   const gained=observed(incoming),surrendered=observed(outgoing);
   return {rosterId,observedPointsGained:gained,observedPointsSurrendered:surrendered,observedNet:gained!==null&&surrendered!==null?gained-surrendered:null,completeNet:null,incomingObserved:incoming.filter(x=>x.points!==null).length,incomingPlayers:incoming.length,outgoingObserved:outgoing.filter(x=>x.points!==null).length,outgoingPlayers:outgoing.length};
  });
  rows.push({transactionId:t.transactionId,season:t.season,completedAt:t.completedAt,completedThrough:windows.get(t.season),scope:'same-season direct acquisition credits only',hasPicks:a.assets.some(x=>x.kind==='pick'),assets,sides});
 }
 return {schema:1,productionTotalsVerified:false,franchiseContinuityVerified:false,coverage,rows,excluded,matchedStarts:used.size,unmatchedStarts:seen.size-used.size};
}
