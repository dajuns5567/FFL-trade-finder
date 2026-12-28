// Package ancestry is a non-additive association, never a per-asset allocation.
export function packageReturns({trades,credits,ownershipEvents=[]}){
 const held=new Map(),ancestry=new Map(),rows=new Map(),seen=new Set();
 const key=(r,a)=>JSON.stringify([r,a]);
 for(const t of [...trades].sort((a,b)=>a.completedAt-b.completedAt)){
  const moves=t.moves??[],updates=[];
  for(const r of t.rosterIds){
   const outgoing=moves.filter(m=>m.from===r),incoming=moves.filter(m=>m.to===r),parents=new Set();
   for(const m of outgoing){
    const p=held.get(key(r,m.asset));
    if(!p||p.season!==t.season||p.at>=t.completedAt)continue;
    if(ownershipEvents.some(e=>e.season===t.season&&e.playerId===m.asset&&e.completedAt>p.at&&e.completedAt<=t.completedAt&&e.kind!=='trade'&&(e.fromRosterId===r||e.toRosterId===r)))continue;
    for(const a of p.ancestors)parents.add(a);
   }
   const own=key(t.transactionId,r);
   for(const m of incoming){
    ancestry.set(key(own,m.asset),new Set(parents));
    updates.push([key(r,m.asset),{season:t.season,at:t.completedAt,ancestors:new Set([...parents,own])}]);
   }
  }
  for(const m of moves)held.delete(key(m.from,m.asset));
  for(const [k,v] of updates)held.set(k,v);
 }
 for(const c of credits){
  for(const a of ancestry.get(key(key(c.transactionId,c.rosterId),c.playerId))??[]){
   const k=key(a,JSON.stringify([c.season,c.week,c.playerId]));
   if(seen.has(k))continue;seen.add(k);
   const [transactionId,rosterId]=JSON.parse(a),r=rows.get(a)??{transactionId,rosterId,associatedStarts:0,associatedPoints:0};
   r.associatedStarts++;r.associatedPoints+=c.points;rows.set(a,r);
  }
 }
 return {rows:[...rows.values()],nonAdditive:true,allocationVerified:false};
}
