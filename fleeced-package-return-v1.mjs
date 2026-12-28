// Package ancestry is a non-additive association, never a per-asset allocation.
export function packageReturns({trades,credits,ownershipEvents=[],draftOrigins=[],seasonBoundaries=[]}){
 const held=new Map(),ancestry=new Map(),rows=new Map(),seen=new Set();
 const key=(r,a)=>JSON.stringify([r,a]);
 const timeline=[...trades,...seasonBoundaries.map(b=>({boundary:b,completedAt:b.completedAt})),...draftOrigins.map(d=>({draft:d,completedAt:d.draftCompletedAt}))].sort((a,b)=>a.completedAt-b.completedAt);
 for(const t of timeline){
  if(t.boundary){
   const b=t.boundary;
   for(const [k,p] of held){
    const [r,asset]=JSON.parse(k);
    if(asset.startsWith('pick:')||p.season!==b.fromSeason)continue;
    const eligible=b.links.some(l=>l.fromRosterId===r&&l.toRosterId===r)&&b.priorFinalOwners[asset]===r&&b.nextInitialOwners[asset]===r&&!ownershipEvents.some(e=>e.playerId===asset&&e.season===b.fromSeason&&e.completedAt>p.at&&e.kind!=='trade');
    if(eligible)held.set(k,{...p,season:b.toSeason});else held.delete(k);
   }
   continue;
  }
  if(t.draft){const d=t.draft,r=d.rosterId,asset='pick:'+d.pickKey,p=held.get(key(r,asset));if(p&&p.at<t.completedAt&&p.ancestors.has(key(d.transactionId,r))){const own=key(d.transactionId,r);ancestry.set(key(own,d.playerId),new Set([...p.ancestors].filter(a=>a!==own)));held.set(key(r,d.playerId),{...p,season:Number(d.pickKey.split('|')[0]),at:t.completedAt});held.delete(key(r,asset));}continue;}

  const moves=t.moves??[],updates=[];
  for(const r of t.rosterIds){
   const outgoing=moves.filter(m=>m.from===r),incoming=moves.filter(m=>m.to===r),parents=new Set();
   for(const m of outgoing){
    const p=held.get(key(r,m.asset));
    if(!p||(!m.asset.startsWith('pick:')&&p.season!==t.season)||p.at>=t.completedAt)continue;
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
