// Realized production by original transaction side, not hypothetical retained points.
export function summarizeTradeProduction({trades,credits}){
 const byId=new Map(),seen=new Set();
 for(const t of trades){
  if(byId.has(t.transactionId)||!Array.isArray(t.rosterIds)||t.rosterIds.length<2||new Set(t.rosterIds).size!==t.rosterIds.length)throw Error('Invalid trade identity');
  byId.set(t.transactionId,{transactionId:t.transactionId,season:t.season,sides:t.rosterIds.map(rosterId=>({rosterId,starts:0,points:0}))});
 }
 let points=0;
 for(const c of credits){
  const k=c.season+'|'+c.week+'|'+c.playerId;
  const t=byId.get(c.transactionId),side=t?.sides.find(s=>s.rosterId===c.rosterId);
  if(!side||seen.has(k)||!Number.isFinite(c.points))throw Error('Invalid or duplicate trade production credit');
  seen.add(k);side.starts++;side.points+=c.points;points+=c.points;
 }
 const rows=[...byId.values()].map(t=>({...t,sides:t.sides.map(s=>({...s,otherSidesPoints:t.sides.reduce((n,o)=>n+(o===s?0:o.points),0),headToHeadNet:t.sides.length===2?s.points-t.sides.find(o=>o!==s).points:null}))}));
 return {trades:rows,starts:seen.size,points,productionTotalsVerified:false};
}
