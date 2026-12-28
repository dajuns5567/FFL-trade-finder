// H02a chronological acquisition graph. Nodes represent ownership spells,
// not unique players. Shared package ancestry is non-additive, not a price allocation.
const key=(...v)=>JSON.stringify(v);
const id=v=>typeof v==='string'&&v.length>0;
export function butterflyGraph({trades,ownershipEvents=[],draftOrigins=[],seasonBoundaries=[]}){
 if(![trades,ownershipEvents,draftOrigins,seasonBoundaries].every(Array.isArray))throw Error('Missing lineage evidence');
 const nodes=[],edges=[],held=new Map(),sides=[],exceptions=[],transactions=new Set();
 const timeline=[...trades.map(t=>({kind:'trade',at:t.completedAt,t})),...ownershipEvents.filter(e=>e.kind!=='trade').map(e=>({kind:'ownership',at:e.completedAt,e})),...draftOrigins.map(d=>({kind:'draft',at:d.draftCompletedAt,d})),...seasonBoundaries.map(b=>({kind:'boundary',at:b.completedAt,b}))].sort((a,b)=>a.at-b.at);
 if(timeline.some(x=>!Number.isSafeInteger(x.at)||x.at<=0))throw Error('Invalid chronology');
 const add=(asset,roster,season,at,transactionId,kind)=>{const n={nodeId:String(nodes.length),asset,roster,season,at,transactionId,kind,status:'open',closedAt:null,ownershipSpells:[{season,rosterId:roster,from:at,to:null}]};nodes.push(n);held.set(key(roster,asset),n);return n;};
 const close=(n,status,at)=>{n.status=status;n.closedAt=at;n.ownershipSpells.at(-1).to=at;held.delete(key(n.currentRoster??n.roster,n.asset));};
 for(let i=0;i<timeline.length;){
  let j=i+1;while(j<timeline.length&&timeline[j].at===timeline[i].at)j++;
  const batch=timeline.slice(i,j);i=j;
  // No arbitrary order for same-time overlapping ownership records.
  const touched=new Map();
  for(const x of batch){
   const assets=x.kind==='trade'?(x.t.moves||[]).map(m=>m.asset):x.kind==='ownership'?[x.e.playerId]:x.kind==='draft'?['pick:'+x.d.pickKey,x.d.playerId]:[];
   for(const a of new Set(assets))touched.set(a,(touched.get(a)||0)+1);
  }
  for(const x of batch){
   if(x.kind==='boundary'){
    const b=x.b;if(b.toSeason!==b.fromSeason+1||!Array.isArray(b.links))throw Error('Invalid boundary');
    if(batch.length!==1)throw Error('Ambiguous simultaneous season boundary');
    const from=new Map(),to=new Set();for(const l of b.links){if(from.has(l.fromRosterId)||to.has(l.toRosterId))throw Error('Ambiguous boundary');from.set(l.fromRosterId,l.toRosterId);to.add(l.toRosterId);}
    for(const [k,n] of [...held]){
     if(n.currentSeason!==undefined?n.currentSeason!==b.fromSeason:n.season!==b.fromSeason)continue;
     const [r,a]=JSON.parse(k),next=from.get(r);
     const pick=a.startsWith('pick:'),pk=a.slice(5);
     const prior=pick?b.priorFinalPickOwners?.[pk]:b.priorFinalOwners?.[a],following=pick?b.nextInitialPickOwners?.[pk]:b.nextInitialOwners?.[a];
     if(!next||prior!==r||following!==next||n.at>=x.at||(pick&&Number(pk.split('|')[0])<b.toSeason)){close(n,'unresolved-boundary',x.at);continue;}
     n.ownershipSpells.at(-1).to=x.at;n.ownershipSpells.push({season:b.toSeason,rosterId:next,from:x.at,to:null});
     held.delete(k);n.currentRoster=next;n.currentSeason=b.toSeason;held.set(key(next,a),n);
    }
    continue;
   }
   if(x.kind==='ownership'){
    const e=x.e,n=held.get(key(e.fromRosterId,e.playerId));
    if(n)close(n,touched.get(e.playerId)>1?'unresolved-simultaneous':'nontrade-exit',x.at);
    continue;
   }
   if(x.kind==='draft'){
    const d=x.d,a='pick:'+d.pickKey,n=held.get(key(d.rosterId,a));
    if(!n)continue;
    if(touched.get(a)>1||touched.get(d.playerId)>1||n.transactionId!==d.transactionId||(n.currentSeason??n.season)!==Number(d.pickKey.split('|')[0])||n.at>=x.at||held.has(key(d.rosterId,d.playerId))){close(n,'unresolved-draft',x.at);continue;}
    close(n,'converted',x.at);const child=add(d.playerId,d.rosterId,Number(d.pickKey.split('|')[0]),x.at,d.transactionId,'draft');edges.push({from:n.nodeId,to:child.nodeId,kind:'exact-draft',at:x.at,transactionId:d.transactionId});continue;
   }
   const t=x.t;
   if(!id(t.transactionId)||transactions.has(t.transactionId)||!Number.isInteger(t.season)||!Array.isArray(t.rosterIds)||new Set(t.rosterIds).size!==t.rosterIds.length||!Array.isArray(t.moves)||new Set(t.moves.map(m=>m.asset)).size!==t.moves.length||t.moves.some(m=>!id(m.asset)||m.from===m.to||!t.rosterIds.includes(m.from)||!t.rosterIds.includes(m.to)))throw Error('Invalid trade graph transaction');
   transactions.add(t.transactionId);
   const conflict=t.moves.some(m=>touched.get(m.asset)>1);
   const outgoing=new Map();
   for(const m of t.moves){
    const n=held.get(key(m.from,m.asset));if(!n)continue;
    const valid=(n.currentSeason??n.season)===t.season&&n.at<x.at&&!conflict;
    close(n,valid?'traded':'unresolved-trade',x.at);if(valid)outgoing.set(m.asset,n);
   }
   for(const r of t.rosterIds){
    const sent=t.moves.filter(m=>m.from===r),received=t.moves.filter(m=>m.to===r),parents=sent.map(m=>outgoing.get(m.asset)).filter(Boolean);
    const children=[];
    for(const m of received){
     const existing=held.get(key(r,m.asset));if(existing)close(existing,'unresolved-overlap',x.at);
     const child=add(m.asset,r,t.season,x.at,t.transactionId,'trade');children.push(child.nodeId);
     if(conflict){close(child,'unresolved-simultaneous',x.at);continue;}
     for(const p of parents)edges.push({from:p.nodeId,to:child.nodeId,kind:sent.length===1&&received.length===1?'exact-exchange':'shared-package',at:x.at,transactionId:t.transactionId});
    }
    sides.push({transactionId:t.transactionId,rosterId:r,season:t.season,at:x.at,received:children,surrendered:sent.map(m=>m.asset),parentNodes:parents.map(n=>n.nodeId),additionalUntrackedAssets:sent.filter(m=>!outgoing.has(m.asset)).map(m=>m.asset),unresolved:conflict});
   }
   if(conflict)exceptions.push({transactionId:t.transactionId,reason:'simultaneous-overlap'});
  }
 }
 return {schema:1,nodes,edges,sides,exceptions,franchiseContinuityVerified:false,allocationVerified:false,nonAdditive:true};
}
export function butterflyDescendants(graph,transactionId,rosterId){
 const side=graph.sides.find(s=>s.transactionId===transactionId&&s.rosterId===rosterId);if(!side)return null;
 const byId=new Map(graph.nodes.map(n=>[n.nodeId,n])),depth=new Map(side.received.map(n=>[n,0])),queue=[...side.received],links=[];
 for(let i=0;i<queue.length;i++){
  const parent=queue[i];for(const e of graph.edges.filter(e=>e.from===parent)){
   if(!byId.has(e.to)||Number(e.to)<=Number(e.from))throw Error('Invalid graph edge');
   links.push(e);const generation=depth.get(parent)+1;if(!depth.has(e.to)){depth.set(e.to,generation);queue.push(e.to);}else depth.set(e.to,Math.max(depth.get(e.to),generation));
  }
 }
 const nodes=[...depth].map(([n,generation])=>({...byId.get(n),generation})).sort((a,b)=>Number(a.nodeId)-Number(b.nodeId));
 const terminal=nodes.filter(n=>!links.some(e=>e.from===n.nodeId));
 const unresolved=side.unresolved||terminal.some(n=>n.status.startsWith('unresolved')||n.status==='traded');
 return {transactionId,rosterId,nodes,links,terminal,unresolved,sharedAssociation:links.some(e=>e.kind==='shared-package'),completeOutcome:null,nonAdditive:true};
}
