// H02a candidate ownership reconstruction. Snapshot dates and completeness are
// external evidence; this helper never certifies a season boundary.
export function reverseOwnershipCandidate({rosters,events}={}){
 if(!Array.isArray(rosters)||!Array.isArray(events))throw Error('Invalid ownership evidence');
 const owners=new Map(),invalid=new Set(),rosterIds=new Set(),issues=[],matchedSuffix=[],continuityGaps=[];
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
   if((owners.get(p)??null)!==e.toRosterId){continuityGaps.push({playerId:p,transactionId:e.transactionId,completedAt:e.completedAt,expectedOwner:e.toRosterId,observedOwner:owners.get(p)??null});flag(p,'reverse-owner-mismatch');continue;}
   matchedSuffix.push({playerId:p,transactionId:e.transactionId,completedAt:e.completedAt,fromRosterId:e.fromRosterId,toRosterId:e.toRosterId});
   if(e.fromRosterId===null)owners.delete(p);else owners.set(p,e.fromRosterId);
  }
 }
 return {candidateOwners:Object.fromEntries(owners),unresolvedPlayers:[...invalid].sort(),issues,matchedSuffix,continuityGaps,boundaryVerified:false,launchAllowed:false};
}

// Exclude reconciled draft acquisitions from inherited ownership candidates.
// This is a candidate filter, not proof of an exact draft or renewal timestamp.
export function excludeDraftAcquisitionCandidates({starting,postDraft,selections,events}){
 if(!starting?.candidateOwners||!postDraft?.candidateOwners||!Array.isArray(postDraft.unresolvedPlayers)||!Array.isArray(starting.unresolvedPlayers)||!Array.isArray(selections)||!Array.isArray(events))throw Error('Invalid draft exclusion evidence');
 const excluded=new Set(),seen=new Set(),blocked=new Set([...starting.unresolvedPlayers,...postDraft.unresolvedPlayers]);
 for(const d of selections){
  if(typeof d.player_id!=='string'||!d.player_id||seen.has(d.player_id)||!Number.isSafeInteger(d.draft_completed_at)||d.draft_completed_at<=0||typeof d.drafted_by_roster_id!=='string')throw Error('Invalid draft selection');
  seen.add(d.player_id);
  if(!blocked.has(d.player_id)&&Object.hasOwn(starting.candidateOwners,d.player_id)&&Object.hasOwn(postDraft.candidateOwners,d.player_id)&&starting.candidateOwners[d.player_id]===d.drafted_by_roster_id&&postDraft.candidateOwners[d.player_id]===d.drafted_by_roster_id&&!events.some(e=>e.playerId===d.player_id&&e.completedAt<=d.draft_completed_at))excluded.add(d.player_id);
 }
 return {candidateOwners:Object.fromEntries(Object.entries(starting.candidateOwners).filter(([p])=>!excluded.has(p))),excludedPlayers:[...excluded].sort(),boundaryVerified:false,launchAllowed:false};
}

// Compare independently audited final draft ownership with the complete observed
// pre-draft transfer chain. This is candidate evidence, not a dated renewal.
export function draftPickContinuityCandidates({transfers,selections}){
 if(!Array.isArray(transfers)||!Array.isArray(selections))throw Error('Invalid pick evidence');
 const seen=new Set(),out=[];
 for(const d of selections){
  const k=d.pickKey;
  if(typeof k!=='string'||!/^\d{4}\|[1-9]\d*\|(?:[1-9]|[12][0-9]|3[012])$/.test(k)||seen.has(k)||!Number.isSafeInteger(d.draftCompletedAt)||d.draftCompletedAt<=0)throw Error('Invalid pick selection');
  seen.add(k);
  const rows=transfers.filter(t=>t.pickKey===k&&t.completedAt<d.draftCompletedAt).sort((a,b)=>a.completedAt-b.completedAt);
  const original=k.split('|')[2];let owner=original,reason=null,last=0;
  for(const t of rows){
   if(!Number.isSafeInteger(t.completedAt)||t.completedAt<=last||t.from!==owner||t.from===t.to||! /^(?:[1-9]|[12][0-9]|3[012])$/.test(t.to)){reason='broken-or-ambiguous-chain';break;}
   owner=t.to;last=t.completedAt;
  }
  if(transfers.some(t=>t.pickKey===k&&t.completedAt===d.draftCompletedAt))reason='simultaneous-draft-transfer';
  if(!reason&&owner!==d.rosterId)reason='draft-owner-mismatch';
  out.push({pickKey:k,chainMatched:reason===null,reason,transferCount:rows.length,acquisitionTransactionId:rows.at(-1)?.transactionId??null,boundaryVerified:false});
 }
 return out;
}
