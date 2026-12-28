// H02a conservative root-relative capital ledger. No inferred prices.
// Price evidence is supplied by an adapter, never by this calculation.
import {butterflyDescendants} from './fleeced-butterfly-graph-v1.mjs';
const key=(...parts)=>JSON.stringify(parts);
const validPrice=p=>p&&Number.isFinite(p.value)&&p.value>=0&&typeof p.source==='string'&&p.source.length>0&&typeof p.basis==='string'&&p.basis.length>0&&Number.isSafeInteger(p.at)&&p.at>0&&p.verified===true;
export function butterflyCapital({graph,transactionId,rosterId,prices=[],terminalEvidence=[],asOf,basis}){
 if(!Number.isSafeInteger(asOf)||asOf<=0||typeof basis!=='string'||!basis)throw Error('Explicit valuation basis and observation end required');
 const lineage=butterflyDescendants(graph,transactionId,rosterId);if(!lineage)return null;
 const root=graph.sides.find(s=>s.transactionId===transactionId&&s.rosterId===rosterId);
 if(graph.nodes.some(n=>n.at>asOf||n.closedAt>asOf)||graph.sides.some(s=>s.at>asOf))throw Error('Graph exceeds observation end');
 const index=new Map(),terminalIndex=new Map();
 for(const p of prices){const k=key(p.transactionId,p.rosterId,p.asset);if(index.has(k))throw Error('Duplicate historical capital evidence');index.set(k,p);}
 for(const p of terminalEvidence){if(terminalIndex.has(p.nodeId))throw Error('Duplicate terminal evidence');terminalIndex.set(p.nodeId,p);}
 const included=new Set(lineage.nodes.map(n=>n.nodeId)),byId=new Map(graph.nodes.map(n=>[n.nodeId,n]));
 const original=[],additional=[],remaining=[],realized=[],unresolved=[];
 const lookup=(side,asset)=>{const p=index.get(key(side.transactionId,side.rosterId,asset));return validPrice(p)&&p.basis===basis&&p.at<=side.at&&p.transactionAt===side.at?p:null;};
 function capital(side,asset,rows){const p=lookup(side,asset);rows.push({transactionId:side.transactionId,rosterId:side.rosterId,asset,value:p?.value??null,source:p?.source??null,at:side.at});}
 for(const asset of root.surrendered)capital(root,asset,original);
 if(!root.surrendered.length)unresolved.push('missing-original-consideration');
 const downstream=graph.sides.filter(s=>s!==root&&s.parentNodes.some(n=>included.has(n)));
 for(const side of downstream){
  if(side.unresolved)unresolved.push('unresolved-downstream:'+side.transactionId);
  const recycled=new Set(side.parentNodes.filter(n=>included.has(n)).map(n=>byId.get(n).asset));
  for(const asset of side.surrendered)if(!recycled.has(asset))capital(side,asset,additional);
  if(!side.received.length)unresolved.push('unrecorded-exit:'+side.transactionId);
 }
 for(const n of lineage.terminal){
  const p=terminalIndex.get(n.nodeId);
  if(n.status==='open'){
   const ok=validPrice(p)&&p.basis===basis&&p.at===asOf&&p.kind==='remaining'&&p.asset===n.asset&&p.rosterId===(n.currentRoster??n.roster);
   remaining.push({nodeId:n.nodeId,asset:n.asset,value:ok?p.value:null,source:ok?p.source:null});
  }else if(n.status==='nontrade-exit'){
   // No assumed zero for a waiver, release, retirement or missing consideration.
   const ok=validPrice(p)&&p.basis===basis&&p.at===n.closedAt&&p.kind==='realized-exit'&&p.asset===n.asset&&p.rosterId===(n.currentRoster??n.roster);
   realized.push({nodeId:n.nodeId,asset:n.asset,value:ok?p.value:null,source:ok?p.source:null});
  }else unresolved.push('unresolved-terminal:'+n.nodeId);
 }
 if(lineage.unresolved)unresolved.push('unresolved-lineage');
 if(lineage.sharedAssociation)unresolved.push('shared-package-allocation-unverified');
 const total=rows=>rows.some(r=>r.value===null)?null:rows.reduce((sum,r)=>sum+r.value,0);
 const originalCost=total(original),additionalCapital=total(additional),remainingValue=total(remaining),realizedExits=total(realized);
 const complete=!unresolved.length&&[originalCost,additionalCapital,remainingValue,realizedExits].every(Number.isFinite);
 const net=complete?remainingValue+realizedExits-originalCost-additionalCapital:null;
 return {schema:1,transactionId,rosterId,basis,asOf,original,additional,remaining,realized,originalCost,additionalCapital,remainingValue,realizedExits,net,verdict:net===null?'unknown':net>0?'positive':net<0?'negative':'even',unresolved:[...new Set(unresolved)],nonAdditive:true,productionNet:null,franchiseContinuityVerified:false};
}
