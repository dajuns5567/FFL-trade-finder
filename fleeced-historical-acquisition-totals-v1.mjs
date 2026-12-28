// H01a: aggregate audited allocations only. Season-roster identity is not franchise continuity.
const valid=v=>Number.isSafeInteger(v)&&v>=0;
const sum=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error('Unsafe aggregate');return n;};
const fresh=()=>({transactions:0,pricedTransactions:0,unpricedTransactions:0,allocatedAcquisitionCost:null,originalMarketValueExchanged:null,premium:null,lowestPrice:null,highestPrice:null,averagePrice:null,exactCount:0,estimatedCount:0,markers:[]});
function observe(row,a,trade){
 row.transactions++;
 if(!a){row.unpricedTransactions++;return;}
 row.pricedTransactions++;
 row.allocatedAcquisitionCost=sum(row.allocatedAcquisitionCost??0,a.allocatedCost);
 row.originalMarketValueExchanged=sum(row.originalMarketValueExchanged??0,a.originalValue);
 row.premium=sum(row.premium??0,a.premium);
 row.lowestPrice=row.lowestPrice===null?a.allocatedCost:Math.min(row.lowestPrice,a.allocatedCost);
 row.highestPrice=row.highestPrice===null?a.allocatedCost:Math.max(row.highestPrice,a.allocatedCost);
 row.averagePrice=row.allocatedAcquisitionCost/row.pricedTransactions;
 row[a.estimated?'estimatedCount':'exactCount']++;
 row.markers.push({transactionId:trade.transactionId,completedAt:a.completedAt,snapshotTime:trade.snapshotTime,valuationEra:a.valuationEra,price:a.allocatedCost,originalValue:a.originalValue,method:a.method,estimated:a.estimated});
}
export function historicalAcquisitionTotals(audit){
 if(!Array.isArray(audit?.results))throw Error('Missing audit results');
 const assets=new Map(),rosters=new Map(),seen=new Set(),excluded=[];
 const ordered=audit.results.slice().sort((a,b)=>String(a.transactionId).localeCompare(String(b.transactionId)));
 const occurrences=new Map();
 for(const t of ordered)occurrences.set(t.transactionId,(occurrences.get(t.transactionId)||0)+1);
 for(const t of ordered){
  if(typeof t.transactionId!=='string'||!t.transactionId||occurrences.get(t.transactionId)!==1){excluded.push({transactionId:t.transactionId,reason:'ambiguous-trade-identity'});continue;}
  if(!Array.isArray(t.assets)||!Array.isArray(t.allocations))throw Error('Invalid audit row');
  const byAsset=new Map(),duplicates=new Set();
  for(const a of t.assets){if(!['player','pick'].includes(a.kind)||typeof a.id!=='string'||!a.id)throw Error('Invalid asset identity');const k=JSON.stringify([a.kind,a.id]);if(byAsset.has(k))duplicates.add(k);else byAsset.set(k,a);}
  const allocated=new Map();
  if(t.status==='allocated'){
   if(duplicates.size||t.allocations.length!==byAsset.size)throw Error('Invalid allocated package');
   for(const a of t.allocations){
    const k=JSON.stringify([a.kind,a.assetId]),source=byAsset.get(k);
    if(allocated.has(k)||!source||source.verified!==true||source.originalValue!==a.originalValue||a.transactionId!==t.transactionId||a.acquiringRosterId!==source.rosterId||!valid(a.originalValue)||!valid(a.allocatedCost)||a.premium!==a.allocatedCost-a.originalValue||!['exact-package','proportional','comparable-weighted'].includes(a.method)||a.estimated!==(a.method!=='exact-package'))throw Error('Untraceable allocation');
    allocated.set(k,a);
   }
   const totals=new Map();
   for(const a of allocated.values()){for(const id of [a.acquiringRosterId,a.surrenderingRosterId])if(typeof id!=='string'||!id)throw Error('Missing roster identity');const x=totals.get(a.acquiringRosterId)||{cost:0,received:0,surrendered:0};x.cost=sum(x.cost,a.allocatedCost);x.received=sum(x.received,a.originalValue);totals.set(a.acquiringRosterId,x);const y=totals.get(a.surrenderingRosterId)||{cost:0,received:0,surrendered:0};y.surrendered=sum(y.surrendered,a.originalValue);totals.set(a.surrenderingRosterId,y);}
   if(totals.size!==2||[...totals.values()].some(x=>x.cost!==x.surrendered))throw Error('Unreconciled package');
  }else if(t.allocations.length)throw Error('Unallocated trade has prices');
  for(const [k,source] of byAsset){
   const a=allocated.get(k),row=assets.get(k)||{kind:source.kind,assetId:source.id,...fresh()};
   observe(row,a,t);assets.set(k,row);
   if(duplicates.has(k)||!Number.isInteger(t.season)||typeof source.rosterId!=='string'||!source.rosterId)continue;
   const rk=JSON.stringify([t.season,source.rosterId]),rr=rosters.get(rk)||{season:t.season,rosterId:source.rosterId,transactions:0,pricedTransactions:0,assetAcquisitions:0,pricedAssetAcquisitions:0,allocatedAcquisitionCost:null,originalReceivedValue:null,originalSurrenderedValue:null};
   const tk=JSON.stringify([rk,t.transactionId]);if(!seen.has(tk)){seen.add(tk);rr.transactions++;if(a)rr.pricedTransactions++;}
   rr.assetAcquisitions++;
   if(a){rr.pricedAssetAcquisitions++;rr.allocatedAcquisitionCost=sum(rr.allocatedAcquisitionCost??0,a.allocatedCost);rr.originalReceivedValue=sum(rr.originalReceivedValue??0,a.originalValue);rr.originalSurrenderedValue=sum(rr.originalSurrenderedValue??0,a.allocatedCost);}
   rosters.set(rk,rr);
  }
 }
 const rows=[...assets.values()].map(r=>({...r,coverage:r.pricedTransactions/r.transactions,markers:r.markers.sort((a,b)=>a.completedAt-b.completedAt||a.transactionId.localeCompare(b.transactionId))})).sort((a,b)=>a.kind.localeCompare(b.kind)||a.assetId.localeCompare(b.assetId));
 return {schema:1,scope:'observed audited trades only',franchiseContinuityVerified:false,assets:rows,seasonRosters:[...rosters.values()].sort((a,b)=>a.season-b.season||a.rosterId.localeCompare(b.rosterId)),excluded};
}
