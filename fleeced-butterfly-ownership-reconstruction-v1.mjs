// H02a candidate ownership reconstruction. Snapshot dates and completeness are
// external evidence; this helper never certifies a season boundary.
export function reverseOwnershipCandidate({rosters,events}={}){
 if(!Array.isArray(rosters)||!Array.isArray(events))throw Error('Invalid ownership evidence');
 const owners=new Map(),invalid=new Set(),rosterIds=new Set(),issues=[];
 const flag=(playerId,reason)=>{invalid.add(playerId);owners.delete(playerId);issues.push({playerId,reason});};
 const rid=x=>typeof x==='string'&&/^(?:[1-9]|[12][0-9]|3[012])$/.test(x);
 for(const r of rosters){
  const id=String(r.roster_id);
  if(!rid(id)||rosterIds.has(id)||!Array.isArray(r.players))throw Error('Invalid roster snapshot');
  rosterIds.add(id);
  for(const p of r.players){
   if(typeof p!=='string'||!p)throw Error('Invalid snapshot player');
   if(owners.has(p)||invalid.has(p))flag(p,'duplicate-snapshot-owner');
   else owners.set(p,id);
  }
 }
 const seen=new Set(),batches=new Map();
 for(const e of events){
  if(typeof e.playerId!=='string'||!e.playerId||typeof e.transactionId!=='string'||!e.transactionId||!Number.isSafeInteger(e.completedAt)||e.completedAt<=0||![e.fromRosterId,e.toRosterId].every(x=>x===null||rid(x)&&rosterIds.has(x))||e.fromRosterId===e.toRosterId)throw Error('Invalid ownership event');
  const k=JSON.stringify([e.transactionId,e.playerId]);if(seen.has(k))throw Error('Duplicate ownership event');seen.add(k);
  const batch=batches.get(e.completedAt)??[];batch.push(e);batches.set(e.completedAt,batch);
 }
 for(const [,batch] of [...batches].sort(([a],[b])=>b-a)){
  const counts=new Map();for(const e of batch)counts.set(e.playerId,(counts.get(e.playerId)??0)+1);
  for(const e of batch){
   const p=e.playerId;if(invalid.has(p))continue;
   if(counts.get(p)>1){flag(p,'simultaneous-ownership-events');continue;}
   if((owners.get(p)??null)!==e.toRosterId){flag(p,'reverse-owner-mismatch');continue;}
   if(e.fromRosterId===null)owners.delete(p);else owners.set(p,e.fromRosterId);
  }
 }
 return {candidateOwners:Object.fromEntries(owners),unresolvedPlayers:[...invalid].sort(),issues,boundaryVerified:false,launchAllowed:false};
}
