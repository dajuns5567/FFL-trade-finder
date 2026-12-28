// Read-only completed player transfer ledger. Pick lineage remains separate.
export function historicalPlayerTransfers({leagueId,season,weeks}={}){
 if(typeof leagueId!=='string'||!/^\d+$/.test(leagueId)||![2024,2025,2026].includes(season)||!Array.isArray(weeks)||weeks.length>18)throw Error('Invalid ledger scope');
 const seen=new Map(),seenWeeks=new Set(),transfers=[];
 for(const w of weeks){
  if(!Number.isInteger(w?.week)||w.week<1||w.week>18||seenWeeks.has(w.week)||!Array.isArray(w.transactions)||w.transactions.length>10000)throw Error('Invalid transaction week');
  seenWeeks.add(w.week);
  for(const tx of w.transactions){
   if(tx?.type!=='trade'||tx.status!=='complete')continue;
   const id=tx.transaction_id,at=tx.status_updated;
   if(typeof id!=='string'||!id.trim()||!Number.isSafeInteger(at)||at<=0||!Array.isArray(tx.roster_ids)||tx.roster_ids.length<2||tx.roster_ids.some(r=>!Number.isInteger(r)||r<1||r>32)||new Set(tx.roster_ids).size!==tx.roster_ids.length)throw Error('Invalid completed trade identity');
   const normalize=o=>{if(o==null)return [];if(typeof o!=='object'||Array.isArray(o))throw Error('Invalid player transfer map');return Object.entries(o).sort(([a],[b])=>a.localeCompare(b));};
   const adds=normalize(tx.adds),drops=normalize(tx.drops),from=new Map(drops),to=new Map(adds);
   const fingerprint=JSON.stringify([at,[...tx.roster_ids].sort((a,b)=>a-b),adds,drops,tx.draft_picks??[]]);
   if(seen.has(id)){if(seen.get(id)!==fingerprint)throw Error('Conflicting completed transaction');continue;}
   seen.set(id,fingerprint);
   for(const playerId of new Set([...from.keys(),...to.keys()])){
    const a=from.get(playerId),b=to.get(playerId);
    if(!/^[A-Za-z0-9_-]{1,80}$/.test(playerId)||!tx.roster_ids.includes(a)||!tx.roster_ids.includes(b)||a===b)throw Error('Unverified player transfer');
    transfers.push({leagueId,season,transactionId:id,completedAt:at,playerId,fromRosterId:String(a),toRosterId:String(b)});
   }
  }
 }
 return {leagueId,season,completedTrades:seen.size,transfers:transfers.sort((a,b)=>a.completedAt-b.completedAt||a.transactionId.localeCompare(b.transactionId)||a.playerId.localeCompare(b.playerId)),franchiseContinuityVerified:false};
}
