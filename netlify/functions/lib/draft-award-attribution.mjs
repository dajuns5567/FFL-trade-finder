import {auditedDraftResultsForLeague} from './trade-history-draft-lineage.mjs';

const id=v=>v==null?'':String(v);

// Only the exact two audited league/draft identities receive reconstructed
// selecting rosters. The immutable trade lineage is the single source of truth.
export function draftAwardAttribution(league,drafts){
 const results=auditedDraftResultsForLeague(league);
 if(!results)return null;
 const byDraft=new Map();
 for(const [key,result] of results){
  const [season,round,original]=key.split('|');
  const draftId=id(result.draft_id),pickNo=Number(result.pick_no);
  if(!byDraft.has(draftId))byDraft.set(draftId,new Map());
  const byPick=byDraft.get(draftId);
  if(byPick.has(pickNo))throw Error('DRAFT_AWARD_ATTRIBUTION: duplicate audited pick');
  byPick.set(pickNo,{...result,season:Number(season),round:Number(round),original_roster_id:original});
 }
 for(const draftId of byDraft.keys())if(!Array.isArray(drafts)||drafts.filter(d=>id(d?.draft_id)===draftId).length!==1)
  throw Error('DRAFT_AWARD_ATTRIBUTION: audited draft missing or ambiguous');
 return byDraft;
}

export function draftAwardRows({league,season,draft,draftId,picks,attribution}){
 const did=id(draftId),audited=attribution?.get(did);
 const legacy=p=>({season:Number(draft?.season||season),round:Number(p?.round)||null,pick_no:Number(p?.pick_no)||null,draft_slot:Number(p?.draft_slot)||null,roster_id:String(p?.roster_id||''),player_id:String(p?.player_id||''),draft_id:did});
 // Unaudited 2024 and other drafts retain the prior source behavior.
 if(!audited)return (picks||[]).map(legacy);
 if(draft?.status!=='complete'||id(draft?.draft_id)!==did||Number(draft?.season)!==Number(season)||
    (draft?.league_id!=null&&id(draft.league_id)!==id(league?.league_id))||
    !Array.isArray(picks)||picks.length!==audited.size)
  throw Error('DRAFT_AWARD_ATTRIBUTION: incomplete or mismatched audited draft');
 const seen=new Set();
 return picks.map(p=>{
  const row=legacy(p),verified=audited.get(row.pick_no);
  if(!verified||seen.has(row.pick_no)||row.player_id!==verified.player_id||row.season!==verified.season||
     row.round!==verified.round||row.draft_slot!==verified.draft_slot)
   throw Error('DRAFT_AWARD_ATTRIBUTION: selection identity mismatch');
  seen.add(row.pick_no);
  // Retain raw selecting roster separately from the original pick owner.
  return {...row,roster_id:verified.drafted_by_roster_id,source_roster_id:row.roster_id,
   original_roster_id:verified.original_roster_id,draft_result_source:verified.source};
 });
}
