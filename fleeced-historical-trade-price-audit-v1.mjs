import {allocateHistoricalTrade} from './fleeced-historical-acquisition-cost-v1.mjs';

// Audit raw historical snapshots, not display values (which may coerce null).
// 36 hours is a provisional freshness ceiling, not proof of execution price.
export function auditHistoricalTradePrices(entries,{maxAgeMs=36*3600000}={}){
 if(!Number.isSafeInteger(maxAgeMs)||maxAgeMs<0)throw Error('Invalid freshness ceiling');
 const counts={trades:entries.length,allocated:0,assets:0,verifiedPrices:0,reasons:{}},results=[],comparables=[];
 const ids=new Map();
 for(const {trade} of entries)ids.set(trade.id,(ids.get(trade.id)||0)+1);
 const sorted=entries.slice().sort((a,b)=>Date.parse(a.trade.created)-Date.parse(b.trade.created)||String(a.trade.id).localeCompare(String(b.trade.id)));
 for(const {trade,snapshot,reference=null} of sorted){
  const completedAt=Date.parse(trade.created),snapshotAt=Date.parse(snapshot?.t),ageMs=completedAt-snapshotAt;
  const valuationEra=typeof snapshot?.valuation_model==='string'&&/^[a-z0-9][a-z0-9._:-]{2,95}$/i.test(snapshot.valuation_model)?snapshot.valuation_model:null;
  const reasons=new Set(),assets=[];
  if(typeof trade.id!=='string'||!trade.id||ids.get(trade.id)!==1||!Number.isSafeInteger(completedAt)||completedAt<=0)reasons.add('invalid-or-duplicate-trade');
  if(!snapshot||!Number.isFinite(snapshotAt))reasons.add('missing-snapshot');
  else if(ageMs<0)reasons.add('future-snapshot');
  else if(ageMs>maxAgeMs)reasons.add('stale-snapshot');
  if(!valuationEra)reasons.add('missing-valuation-era');
  if(trade.hasWaiverBudget===true)reasons.add('unsupported-waiver-budget');
  const trusted=reasons.size===0;
  const rows=(kind)=>{const map=new Map();for(const row of (kind==='player'?snapshot?.rows:snapshot?.picks)||[]){const id=String(row.id);map.set(id,map.has(id)?null:row);}return map;};
  const players=rows('player'),picks=rows('pick');
  const sides=(trade.sides||[]).map(side=>({rosterId:side.roster_id,assets:[
   ...(side.player_ids||[]).map(id=>({kind:'player',id:String(id)})),
   ...(side.picks||[]).map(p=>({kind:'pick',id:`pick-${p.season}-${p.round}-${p.original_roster_id}`}))
  ].map(a=>{
   const value=(a.kind==='player'?players:picks).get(a.id)?.value;
   const verified=trusted&&Number.isSafeInteger(value)&&value>=0;
   counts.assets++;if(verified)counts.verifiedPrices++;
   if(!verified&&trusted)reasons.add('missing-or-invalid-original-price');
   assets.push({...a,rosterId:side.roster_id,verified,originalValue:verified?value:null});
   return {...a,originalValue:verified?value:null,priceSource:verified?'recorded-trade-time':null};
  })}));
  let result={status:'unallocated',allocations:[]};
  if(!reasons.size){result=allocateHistoricalTrade({transactionId:trade.id,completedAt,valuationEra,sides,comparables});if(result.status!=='allocated')reasons.add(result.reason);}
  if(result.status==='allocated'){
   counts.allocated++;
   for(const a of result.allocations)if(a.method==='exact-package')comparables.push({...a,paid:a.allocatedCost,priceSource:'recorded-trade-time'});
  }
  for(const reason of reasons)counts.reasons[reason]=(counts.reasons[reason]||0)+1;
  results.push({transactionId:trade.id,season:trade.season,snapshotTime:snapshot?.t||null,reference,ageMs:Number.isFinite(ageMs)?ageMs:null,valuationEra,assets,reasons:[...reasons],...result});
 }
 return {maxAgeMs,counts,results};
}
