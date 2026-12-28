// Historical acquisition cost allocation. Input prices must be recorded original
// trade-time values in a common valuation era. No current-value fallback.
// Comparable evidence is supplied by a separate validated historical sampler.
const validValue=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export function allocateHistoricalTrade({transactionId,completedAt,valuationEra,sides,comparables=[]}){
 if(typeof transactionId!=='string'||!transactionId||!Number.isSafeInteger(completedAt)||completedAt<=0)throw Error('Invalid trade identity');
 const unavailable=reason=>({transactionId,status:'unallocated',reason,allocations:[]});
 if(!Array.isArray(sides)||sides.length!==2)return unavailable('multi-team-or-incomplete');
 if(!valuationEra)return unavailable('missing-valuation-era');
 const rosterIds=new Set(),assetIds=new Set();
 for(const side of sides){
  if(typeof side.rosterId!=='string'||!side.rosterId||rosterIds.has(side.rosterId)||!Array.isArray(side.assets)||!side.assets.length)return unavailable('invalid-package');
  rosterIds.add(side.rosterId);
  for(const a of side.assets){
   if(!['player','pick'].includes(a.kind)||typeof a.id!=='string'||!a.id||assetIds.has(a.kind+'|'+a.id))return unavailable('duplicate-or-invalid-asset');
   assetIds.add(a.kind+'|'+a.id);
   if(!validValue(a.originalValue)||a.priceSource!=='recorded-trade-time')return unavailable('missing-original-value');
  }
 }
 const allocations=[];
 for(let i=0;i<2;i++){
  const side=sides[i],other=sides[1-i],total=other.assets.reduce((n,a)=>n+a.originalValue,0),market=side.assets.reduce((n,a)=>n+a.originalValue,0);
  if(!Number.isSafeInteger(total)||!Number.isSafeInteger(market)||market===0)return unavailable('zero-or-invalid-denominator');
  const evidence=side.assets.map(a=>{
   // Same asset, earlier, same-era exact single-asset acquisitions only.
   // Distinct trade IDs and a bounded 90-day lookback avoid lookahead bias.
   const seen=new Map(),conflicts=new Set();
   for(const c of comparables){
    if(c.kind!==a.kind||c.assetId!==a.id||c.valuationEra!==valuationEra||c.method!=='exact-package'||c.priceSource!=='recorded-trade-time'||typeof c.transactionId!=='string'||!c.transactionId||c.transactionId===transactionId||!Number.isSafeInteger(c.completedAt)||c.completedAt>=completedAt||completedAt-c.completedAt>90*86400000||!validValue(c.paid)||!validValue(c.originalValue)||c.originalValue===0)continue;
    const ratio=c.paid/c.originalValue,old=seen.get(c.transactionId);
    if(old!==undefined&&old!==ratio)conflicts.add(c.transactionId);else seen.set(c.transactionId,ratio);
   }
   for(const id of conflicts)seen.delete(id);
   const ratios=[...seen.values()].sort((a,b)=>a-b);
   if(ratios.length<3)return {count:ratios.length,weight:a.originalValue,used:false};
   const mid=Math.floor(ratios.length/2),median=ratios.length%2?ratios[mid]:(ratios[mid-1]+ratios[mid])/2;
   // Conservative shrinkage toward original market value, capped at 25%.
   const factor=1+Math.max(-0.25,Math.min(0.25,(median-1)*0.5));
   return {count:ratios.length,weight:a.originalValue*factor,used:true,median,factor};
  });
  // A centerpiece adjustment is deliberately unavailable without independent
  // evidence beyond the same-asset comparable sample. Size alone is not evidence.
  const method=side.assets.length===1?'exact-package':evidence.some(e=>e.used)?'comparable-weighted':'proportional';
  const weights=method==='exact-package'?[1]:evidence.map(e=>e.weight),sum=weights.reduce((n,w)=>n+w,0);
  if(!Number.isFinite(sum)||sum<=0)return unavailable('invalid-weight');
  const parts=weights.map((w,j)=>({j,raw:total*w/sum}));
  const rounded=parts.map(p=>Math.floor(p.raw));let remainder=total-rounded.reduce((n,v)=>n+v,0);
  if(remainder<0||remainder>parts.length)return unavailable('rounding-reconciliation-failed');
  const order=parts.slice().sort((a,b)=>(b.raw-Math.floor(b.raw))-(a.raw-Math.floor(a.raw))||side.assets[a.j].kind.localeCompare(side.assets[b.j].kind)||side.assets[a.j].id.localeCompare(side.assets[b.j].id));
  for(let k=0;k<remainder;k++)rounded[order[k].j]++;
  if(rounded.reduce((n,v)=>n+v,0)!==total)return unavailable('package-reconciliation-failed');
  side.assets.forEach((a,j)=>allocations.push({transactionId,completedAt,valuationEra,kind:a.kind,assetId:a.id,acquiringRosterId:side.rosterId,surrenderingRosterId:other.rosterId,originalValue:a.originalValue,allocatedCost:rounded[j],premium:rounded[j]-a.originalValue,method,comparableCount:method==='exact-package'?0:evidence[j].count,comparableUsed:method!=='exact-package'&&evidence[j].used,estimated:method!=='exact-package'}));
 }
 return {transactionId,status:'allocated',allocations};
}
