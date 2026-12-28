// Attribute only the final pre-draft acquisition of a pick, not every historical transfer.
export function draftTradeOrigins({transfers,selections}){
 const groups=new Map(),seen=new Set(),origins=[],exceptions=[];
 for(const t of transfers){
  const key=t.pickKey+'|'+t.transactionId;
  if(seen.has(key)||!Number.isSafeInteger(t.completedAt)||!t.fromRosterId||!t.toRosterId||t.fromRosterId===t.toRosterId)throw Error('Invalid pick transfer');
  seen.add(key);const list=groups.get(t.pickKey)||[];list.push(t);groups.set(t.pickKey,list);
 }
 for(const [pickKey,list] of groups){
  const d=selections.get(pickKey);if(!d)continue;
  if(!Number.isSafeInteger(d.draft_completed_at)||!d.player_id||!d.drafted_by_roster_id){exceptions.push(pickKey);continue;}
  const pre=list.filter(t=>t.completedAt<d.draft_completed_at).sort((a,b)=>a.completedAt-b.completedAt);
  if(!pre.length)continue;
  if(pre.some((t,i)=>i>0&&(t.completedAt===pre[i-1].completedAt||t.fromRosterId!==pre[i-1].toRosterId))||pre.at(-1).toRosterId!==d.drafted_by_roster_id){exceptions.push(pickKey);continue;}
  const t=pre.at(-1);origins.push({pickKey,playerId:d.player_id,rosterId:d.drafted_by_roster_id,transactionId:t.transactionId,originSeason:t.season,draftCompletedAt:d.draft_completed_at});
 }
 return {origins,exceptions};
}
