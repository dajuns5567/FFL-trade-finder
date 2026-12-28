// Trace unambiguous one-for-one exchanges only. Chain views are non-additive.
export function traceTradeReturns({trades,credits,ownershipEvents=[]}){
 const ordered=[...trades].sort((a,b)=>a.completedAt-b.completedAt),held=new Map(),parents=new Map(),ambiguous=[];
 const key=(r,p)=>r+'|'+p;
 for(const t of ordered){
  const moves=t.moves??[];
  const updates=[];
  for(const [k,p] of held){const [r,asset]=k.split('|');if(ownershipEvents.some(e=>e.playerId===asset&&e.season===p.season&&e.completedAt>p.completedAt&&e.completedAt<=t.completedAt&&e.kind!=='trade'&&(e.fromRosterId===r||e.toRosterId===r)))held.delete(k);}

  for(const r of t.rosterIds){
   const outgoing=moves.filter(m=>m.from===r),incoming=moves.filter(m=>m.to===r);
   const prior=outgoing.map(m=>held.get(key(r,m.asset))).filter(Boolean);
   if(prior.length&&(outgoing.length!==1||incoming.length!==1||t.hasPicks||prior.some(p=>p.season!==t.season||p.completedAt>=t.completedAt)))ambiguous.push({transactionId:t.transactionId,rosterId:r});
   for(const m of incoming){
    const node=t.transactionId+'|'+r+'|'+m.asset;
    if(prior.length===1&&outgoing.length===1&&incoming.length===1&&!t.hasPicks&&prior[0].season===t.season&&prior[0].completedAt<t.completedAt)parents.set(node,prior[0].node);
    updates.push([key(r,m.asset),{node,season:t.season,completedAt:t.completedAt}]);
   }
  }
  for(const m of moves)held.delete(key(m.from,m.asset));
  for(const [k,v] of updates)held.set(k,v);
 }
 const returns=new Map();
 for(const c of credits){
  let node=c.transactionId+'|'+c.rosterId+'|'+c.playerId;const visited=new Set();
  while(parents.has(node)){
   node=parents.get(node);if(visited.has(node))throw Error('Trade lineage cycle');visited.add(node);
   const [transactionId,rosterId]=node.split('|'),k=transactionId+'|'+rosterId;
   const row=returns.get(k)||{transactionId,rosterId,descendantStarts:0,descendantPoints:0};row.descendantStarts++;row.descendantPoints+=c.points;returns.set(k,row);
  }
 }
 return {links:parents.size,ambiguous,returns:[...returns.values()],nonAdditive:true};
}
