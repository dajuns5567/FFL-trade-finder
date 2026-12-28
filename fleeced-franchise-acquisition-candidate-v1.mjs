// H01a candidate continuity projection. Explicit links only; never join by roster number.
const key=(s,r)=>JSON.stringify([s,r]);
const roster=r=>typeof r==='string'&&/^(?:[1-9]|[12][0-9]|3[012])$/.test(r);
const season=s=>[2024,2025,2026].includes(s);
const fields=['transactions','pricedTransactions','assetAcquisitions','pricedAssetAcquisitions'];
const money=['allocatedAcquisitionCost','originalReceivedValue','originalSurrenderedValue'];
function add(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error('Unsafe franchise total');return n;}
export function candidateFranchiseAcquisitionTotals(totals,{boundaries,sourceRevision}={}){
 if(totals?.schema!==1||totals.franchiseContinuityVerified!==false||!Array.isArray(totals.seasonRosters)||!Array.isArray(boundaries)||typeof sourceRevision!=='string'||!sourceRevision)throw Error('Invalid candidate inputs');
 const incoming=new Map(),outgoing=new Set(),seenBoundaries=new Set();
 for(const b of boundaries){
  if(!season(b.fromSeason)||!season(b.toSeason)||b.toSeason!==b.fromSeason+1||seenBoundaries.has(b.toSeason)||!Array.isArray(b.links))throw Error('Invalid boundary');
  seenBoundaries.add(b.toSeason);
  for(const l of b.links){
   if(!roster(l.fromRosterId)||!roster(l.toRosterId))throw Error('Invalid roster link');
   const from=key(b.fromSeason,l.fromRosterId),to=key(b.toSeason,l.toRosterId);
   if(incoming.has(to)||outgoing.has(from))throw Error('Ambiguous franchise link');
   incoming.set(to,from);outgoing.add(from);
  }
 }
 const groups=new Map(),seen=new Set();
 for(const row of totals.seasonRosters){
  if(!season(row.season)||!roster(row.rosterId))throw Error('Invalid season roster');
  const id=key(row.season,row.rosterId);if(seen.has(id))throw Error('Duplicate season roster');seen.add(id);
  for(const f of fields)if(!Number.isSafeInteger(row[f])||row[f]<0)throw Error('Invalid count');
  if(row.pricedTransactions>row.transactions||row.pricedAssetAcquisitions>row.assetAcquisitions||row.assetAcquisitions<row.transactions||row.pricedAssetAcquisitions<row.pricedTransactions)throw Error('Invalid coverage');
  for(const f of money)if(row.pricedAssetAcquisitions?(!Number.isSafeInteger(row[f])||row[f]<0):row[f]!==null)throw Error('Invalid money');
  if(row.allocatedAcquisitionCost!==row.originalSurrenderedValue)throw Error('Unreconciled roster');
  let root=id;while(incoming.has(root))root=incoming.get(root);
  let group=groups.get(root);if(!group){group={candidateFranchiseId:root,seasonRosters:[],transactions:0,pricedTransactions:0,assetAcquisitions:0,pricedAssetAcquisitions:0,allocatedAcquisitionCost:null,originalReceivedValue:null,originalSurrenderedValue:null};groups.set(root,group);}
  group.seasonRosters.push({...row});
  for(const f of fields)group[f]=add(group[f],row[f]);
  for(const f of money)if(row[f]!==null)group[f]=add(group[f]??0,row[f]);
 }
 const rows=[...groups.values()].map(g=>({...g,seasonRosters:g.seasonRosters.sort((a,b)=>a.season-b.season||a.rosterId.localeCompare(b.rosterId)),coverage:g.transactions?g.pricedTransactions/g.transactions:null,assetCoverage:g.assetAcquisitions?g.pricedAssetAcquisitions/g.assetAcquisitions:null})).sort((a,b)=>a.candidateFranchiseId.localeCompare(b.candidateFranchiseId));
 return {schema:1,sourceRevision,scope:'candidate continuity projection of observed audited acquisition totals',franchiseContinuityVerified:false,rows};
}
