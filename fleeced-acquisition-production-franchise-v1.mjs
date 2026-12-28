// Aggregate original acquisition sides, not lifetime roster production.
// Observed subsets are descriptive, never certified complete net or counterfactual losses.
const key=(s,r)=>JSON.stringify([s,r]);
const sum=(xs,f)=>xs.length?xs.reduce((n,x)=>n+f(x),0):null;
export function aggregateAcquisitionProduction(result,boundaries){
 if(result?.productionTotalsVerified!==false||!Array.isArray(result.rows)||!Array.isArray(result.coverage)||!Array.isArray(boundaries))throw Error('Invalid candidate evidence');
 const incoming=new Map(),outgoing=new Set(),groups=new Map(),seen=new Set(),globalCredits=new Set(),windows=new Map(result.coverage.map(c=>[c.season,c.completedThrough]));
 for(const b of boundaries){
  if(b.toSeason!==b.fromSeason+1||!windows.has(b.fromSeason)||!windows.has(b.toSeason))throw Error('Invalid boundary');
  for(const l of b.links){const a=key(b.fromSeason,l.fromRosterId),z=key(b.toSeason,l.toRosterId);if(incoming.has(z)||outgoing.has(a))throw Error('Ambiguous franchise link');incoming.set(z,a);outgoing.add(a);}
 }
 const root=(s,r)=>{let k=key(s,r);while(incoming.has(k))k=incoming.get(k);return k;};
 const group=(s,r)=>{const k=root(s,r);if(!groups.has(k))groups.set(k,{candidateFranchiseId:k,received:[],surrendered:[],transactions:new Set()});return groups.get(k);};
 for(const t of result.rows){
  if(seen.has(t.transactionId)||!windows.has(t.season))throw Error('Duplicate or invalid transaction');seen.add(t.transactionId);
  const assets=new Set();
  for(const a of t.assets){
   const k=JSON.stringify([a.kind,a.assetId]);if(assets.has(k)||a.fromRosterId===a.toRosterId)throw Error('Invalid asset identity');assets.add(k);
   if(!Array.isArray(a.creditSeasons)||!Number.isSafeInteger(a.observedStarts)||a.observedStarts<0|| (a.observedStarts? !Number.isFinite(a.observedPoints):a.observedPoints!==null))throw Error('Invalid observed production');
   if(a.allocatedCost!==null&&(!Number.isSafeInteger(a.allocatedCost)||a.allocatedCost<0))throw Error('Invalid price');
   const creditWeeks=new Set();let starts=0,points=0;
   for(const c of a.creditSeasons){
    if(c.season<t.season||!windows.has(c.season)||!Array.isArray(c.weeks)||c.weeks.length!==c.starts||!Number.isFinite(c.points))throw Error('Invalid observation window');
    for(const w of c.weeks){const wk=key(c.season,w);if(!Number.isInteger(w)||w<1||w>windows.get(c.season)||creditWeeks.has(wk))throw Error('Duplicate or out-of-window observation');creditWeeks.add(wk);const playerId=a.kind==='player'?a.assetId:a.playerId;if(typeof playerId!=='string'||!playerId)throw Error('Missing credited player identity');const globalKey=JSON.stringify([c.season,w,playerId]);if(globalCredits.has(globalKey))throw Error('Duplicate player credit across acquisitions');globalCredits.add(globalKey);}
    starts+=c.starts;points+=c.points;
   }
   if(starts!==a.observedStarts||(starts&&Math.abs(points-a.observedPoints)>0.0001))throw Error('Observation totals mismatch');
   const entry={transactionId:t.transactionId,season:t.season,assetId:a.assetId,kind:a.kind,starts,points:a.observedPoints,cost:a.allocatedCost,creditSeasons:a.creditSeasons};
   const received=group(t.season,a.toRosterId),surrendered=group(t.season,a.fromRosterId);
   received.received.push(entry);surrendered.surrendered.push(entry);received.transactions.add(t.transactionId);surrendered.transactions.add(t.transactionId);
  }
 }
 const rows=[...groups.values()].map(g=>{
  const gained=g.received.filter(x=>x.points!==null),lost=g.surrendered.filter(x=>x.points!==null),priced=g.received.filter(x=>x.cost!==null),paired=gained.filter(x=>x.cost>0);
  const pointsGained=sum(gained,x=>x.points),pointsSurrendered=sum(lost,x=>x.points),pairedPoints=sum(paired,x=>x.points),pairedCost=sum(paired,x=>x.cost);
  return {candidateFranchiseId:g.candidateFranchiseId,transactions:g.transactions.size,receivedAssets:g.received.length,surrenderedAssets:g.surrendered.length,observedReceivedAssets:gained.length,observedSurrenderedAssets:lost.length,pricedAssets:priced.length,pairedAssets:paired.length,startsGained:gained.reduce((n,x)=>n+x.starts,0),startsSurrendered:lost.reduce((n,x)=>n+x.starts,0),pointsGained,pointsSurrendered,observedNet:pointsGained!==null&&pointsSurrendered!==null?pointsGained-pointsSurrendered:null,completeNet:null,allocatedCost:sum(priced,x=>x.cost),pairedPoints,pairedCost,observedPointsPer1000:pairedCost>0?1000*pairedPoints/pairedCost:null,observationWindows:result.coverage,pairedAcquisitions:paired};
 }).sort((a,b)=>a.candidateFranchiseId.localeCompare(b.candidateFranchiseId));
 const total=f=>rows.reduce((n,r)=>n+(r[f]??0),0);
 if(total('startsGained')!==result.extendedMatchedStarts||total('startsSurrendered')!==result.extendedMatchedStarts||Math.abs(total('pointsGained')-total('pointsSurrendered'))>0.0001)throw Error('Franchise conservation failed');
 return {schema:1,rows,productionTotalsVerified:false,franchiseContinuityVerified:false,scope:'observed original acquisitions; paired cost denominators only; incomplete windows and no counterfactual'};
}
