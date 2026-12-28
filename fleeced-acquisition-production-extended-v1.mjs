// Separate candidate extension. Direct same-season results remain unchanged.
// Cross-season links are explicit evidence, not assumed roster-number continuity.
import {matchAcquisitionProduction} from './fleeced-acquisition-production-match-v1.mjs';
const key=(...v)=>JSON.stringify(v);
export function extendAcquisitionProduction(input){
 const {audit,trades,credits,coverage,boundaries,draftOrigins,pickTransfers}=input;
 if(!Array.isArray(boundaries)||!Array.isArray(draftOrigins)||!Array.isArray(pickTransfers))throw Error('Missing origin evidence');
 const direct=matchAcquisitionProduction(input),rows=direct.rows.map(r=>({...r,assets:r.assets.map(a=>({...a,kind:'player',assetId:a.playerId,creditSeasons:[],additionalStarts:0,additionalPoints:null}))}));
 const rowById=new Map(rows.map(r=>[r.transactionId,r])),auditById=new Map(audit.results.map(r=>[r.transactionId,r])),tradeById=new Map(trades.map(t=>[t.transactionId,t]));
 const windows=new Map(coverage.map(c=>[c.season,c.completedThrough])),links=new Map();
 for(const b of boundaries){
  if(b.toSeason!==b.fromSeason+1||!Array.isArray(b.links)||links.has(b.fromSeason)||!windows.has(b.fromSeason)||!windows.has(b.toSeason))throw Error('Invalid boundary');
  const from=new Map(),to=new Set();
  for(const l of b.links){if(typeof l.fromRosterId!=='string'||typeof l.toRosterId!=='string'||from.has(l.fromRosterId)||to.has(l.toRosterId))throw Error('Ambiguous boundary');from.set(l.fromRosterId,l.toRosterId);to.add(l.toRosterId);}
  links.set(b.fromSeason,from);
 }
 const follow=(roster,from,to)=>{for(let y=from;y<to;y++){roster=links.get(y)?.get(roster);if(roster===undefined)return null;}return roster;};
 const used=new Set(),unresolved=[];
 const groups=new Map();
 function record(asset,c,category){
  const k=key(c.season,c.week,c.playerId);if(used.has(k))throw Error('Duplicate extended credit');used.add(k);
  const sk=key(c.season,category),g=groups.get(asset)||new Map(),s=g.get(sk)||{season:c.season,category,starts:0,points:0,weeks:[]};s.starts++;s.points+=c.points;s.weeks.push(c.week);g.set(sk,s);groups.set(asset,g);
 }
 // Establish every audited pick as a separate cost basis; only a final verified
 // pre-draft transfer can connect it to a drafted player.
 for(const row of rows){
  const a=auditById.get(row.transactionId),t=tradeById.get(row.transactionId);
  for(const p of a.assets.filter(x=>x.kind==='pick')){
   const parts=/^pick-(\d{4})-(\d+)-(\d+)$/.exec(p.id);
   if(!parts)continue;
   const pickKey=parts.slice(1).join('|');
   const ts=pickTransfers.filter(x=>x.transactionId===row.transactionId&&x.pickKey===pickKey&&x.toRosterId===p.rosterId&&x.completedAt===t.completedAt&&t.rosterIds.includes(x.fromRosterId)&&x.fromRosterId!==x.toRosterId);
   if(ts.length!==1)continue;
   const transfer=ts[0],prices=a.status==='allocated'?a.allocations.filter(x=>x.kind==='pick'&&x.assetId===p.id&&x.acquiringRosterId===p.rosterId&&x.surrenderingRosterId===transfer.fromRosterId):[];
   const price=prices.length===1?prices[0]:null;
   row.assets.push({kind:'pick',assetId:p.id,pickKey,playerId:null,fromRosterId:transfer.fromRosterId,toRosterId:transfer.toRosterId,starts:0,points:null,allocatedCost:price?.allocatedCost??null,estimated:price?.estimated??null,pointsPer1000:null,creditSeasons:[],additionalStarts:0,additionalPoints:null});
  }
 }
 for(const c of credits){
  const row=rowById.get(c.transactionId);
  if(!row){unresolved.push({reason:'unmatched-transaction',...c});continue;}
  let asset=null,category=null;
  if(c.pickKey){
   const origins=draftOrigins.filter(o=>o.transactionId===c.transactionId&&o.pickKey===c.pickKey&&o.playerId===c.playerId&&o.originSeason===row.season&&o.draftCompletedAt===c.draftCompletedAt);
   const candidates=row.assets.filter(a=>a.kind==='pick'&&a.pickKey===c.pickKey);
   const draftSeason=Number(c.pickKey.split('|')[0]);
   if(origins.length===1&&candidates.length===1&&draftSeason>=row.season&&c.season>=draftSeason&&origins[0].draftCompletedAt>row.completedAt&&follow(candidates[0].toRosterId,row.season,draftSeason)===origins[0].rosterId&&follow(origins[0].rosterId,draftSeason,c.season)===c.rosterId){asset=candidates[0];asset.playerId=c.playerId;category='draft-conversion';}
  }else{
   const candidates=row.assets.filter(a=>a.kind==='player'&&a.playerId===c.playerId&&follow(a.toRosterId,row.season,c.season)===c.rosterId);
   if(candidates.length===1&&c.season>=row.season&&(c.season===row.season||c.originSeason===row.season)){asset=candidates[0];category=c.season===row.season?'direct':'retained-cross-season';}
  }
  if(!asset){unresolved.push({reason:'unresolved-acquisition-origin',...c});continue;}
  record(asset,c,category);
 }
 let directStarts=0;
 for(const row of rows){
  for(const a of row.assets){
   a.creditSeasons=[...(groups.get(a)?.values()||[])].map(c=>({...c,weeks:c.weeks.sort((x,y)=>x-y)})).sort((x,y)=>x.season-y.season||x.category.localeCompare(y.category));
   const direct=a.creditSeasons.filter(x=>x.category==='direct'),extra=a.creditSeasons.filter(x=>x.category!=='direct');
   const count=direct.reduce((n,x)=>n+x.starts,0);directStarts+=count;
   if(count!==a.starts)throw Error('Direct baseline reconciliation failed');
   a.additionalStarts=extra.reduce((n,x)=>n+x.starts,0);a.additionalPoints=extra.length?extra.reduce((n,x)=>n+x.points,0):null;
   a.observedStarts=a.starts+a.additionalStarts;a.observedPoints=a.observedStarts?(a.points??0)+(a.additionalPoints??0):null;
   a.observedPointsPer1000=a.observedPoints!==null&&a.allocatedCost>0?1000*a.observedPoints/a.allocatedCost:null;
  }
  row.scope='observed direct, retained and final draft-conversion credits; incomplete candidate';
  row.sides=row.sides.map(s=>{
   const incoming=row.assets.filter(a=>a.toRosterId===s.rosterId),outgoing=row.assets.filter(a=>a.fromRosterId===s.rosterId);
   const sum=xs=>xs.some(a=>a.observedPoints!==null)?xs.reduce((n,a)=>n+(a.observedPoints??0),0):null;
   const gained=sum(incoming),surrendered=sum(outgoing);
   return {...s,extendedObservedPointsGained:gained,extendedObservedPointsSurrendered:surrendered,extendedObservedNet:gained!==null&&surrendered!==null?gained-surrendered:null,completeNet:null};
  });
 }
 if(directStarts!==direct.matchedStarts||used.size+unresolved.length!==credits.length)throw Error('Extended credit reconciliation failed');
 return {...direct,rows,directMatchedStarts:directStarts,extendedMatchedStarts:used.size,extendedUnmatchedStarts:unresolved.length,unresolved,productionTotalsVerified:false};
}
