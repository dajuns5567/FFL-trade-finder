import {auditedDraftResultsForLeague} from './trade-history-draft-lineage.mjs';
// Use the selecting roster, never the original pick owner or today's owner.
export function awardDraftSelections({league,draft,draftId,picks}){
 const season=Number(draft?.season||league?.season);
 const raw=p=>({season,round:Number(p?.round)||null,pick_no:Number(p?.pick_no)||null,draft_slot:Number(p?.draft_slot)||null,roster_id:String(p?.roster_id||''),player_id:String(p?.player_id||''),draft_id:String(draftId||'')});
 const audited=auditedDraftResultsForLeague(league);
 if(!audited)return (picks||[]).map(raw);
 const expected=[...audited].filter(([,p])=>p.draft_id===String(draftId));
 if(!expected.length)return (picks||[]).map(raw);
 const byNumber=new Map(expected.map(([key,p])=>[p.pick_no,{...p,key}]));
 if(draft?.status!=='complete'||season!==Number(league.season)||!Array.isArray(picks)||picks.length!==expected.length)throw Error('DRAFT_AWARD_ATTRIBUTION: incomplete audited draft '+draftId);
 const seen=new Set();
 return picks.map(p=>{
  const row=raw(p),verified=byNumber.get(row.pick_no);
  if(!verified||seen.has(row.pick_no)||row.player_id!==verified.player_id||row.draft_slot!==verified.draft_slot||row.round!==Number(verified.key.split('|')[1]))throw Error('DRAFT_AWARD_ATTRIBUTION: conflicting selection '+draftId+' #'+row.pick_no);
  seen.add(row.pick_no);
  return {...row,roster_id:verified.drafted_by_roster_id,source_roster_id:row.roster_id||null,original_roster_id:verified.key.split('|')[2],draft_result_source:verified.source};
 });
}
export function assertAuditedAwardDraftCoverage(league,rows){
 const audited=auditedDraftResultsForLeague(league);
 if(!audited)return;
 for(const [,p] of audited){
  const matches=rows.filter(r=>r.draft_id===p.draft_id&&r.pick_no===p.pick_no&&r.player_id===p.player_id&&r.roster_id===p.drafted_by_roster_id);
  if(matches.length!==1)throw Error('DRAFT_AWARD_ATTRIBUTION: missing or duplicate historical award selection '+p.draft_id+' #'+p.pick_no);
 }
}
