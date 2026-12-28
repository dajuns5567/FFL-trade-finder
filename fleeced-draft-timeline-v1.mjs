// Preserve observed selection separately from inferred ownership and transaction events.
export function integrateDraftTimeline(timeline,drafts){
 if(timeline?.schema!==1||timeline.ownershipCoverageVerified!==false||!Array.isArray(drafts))throw Error('Invalid draft timeline input');
 const players=new Map(timeline.players.map(p=>[p.playerId,{...p,events:p.events.slice(),draftSelections:[]}]));
 const seen=new Set(),counts={},corrections=[],excludedDrafts=[];
 for(const {season,leagueId,draft,picks,audited} of drafts){
  // Canonical draft identity comes from the audited selection map, never from array order.
  const canonicalIds=season===2024?new Set(['1118967740322250752']):new Set(audited instanceof Map?[...audited.values()].map(a=>a.draft_id):[]);
  if(canonicalIds.size!==1)throw Error('Missing canonical draft identity: '+season);
  if(!canonicalIds.has(draft.draft_id)){excludedDrafts.push({season,draftId:draft.draft_id,picks:picks.length});continue;}
  const expected=season===2024?416:96;
  if(![2024,2025,2026].includes(season)||seen.has(season)||draft.status!=='complete'||String(draft.season)!==String(season)||!Number.isSafeInteger(draft.last_picked)||draft.last_picked<=0||picks.length!==expected)throw Error('Invalid completed draft: '+JSON.stringify({season,draftId:draft.draft_id,status:draft.status,draftSeason:draft.season,lastPicked:draft.last_picked,picks:picks.length,expected,duplicate:seen.has(season)}));
  seen.add(season);const byPick=new Map(),ids=new Set();
  for(const p of picks){if(!Number.isInteger(p.pick_no)||p.pick_no<1||p.pick_no>expected||byPick.has(p.pick_no)||!p.player_id||ids.has(String(p.player_id)))throw Error('Duplicate or invalid selection');byPick.set(p.pick_no,p);ids.add(String(p.player_id));}
  const auditByPick=new Map();
  if(season!==2024){
   if(!(audited instanceof Map)||audited.size!==expected)throw Error('Missing audited rookie draft');
   for(const [pickKey,a] of audited){if(auditByPick.has(a.pick_no)||a.draft_id!==draft.draft_id||a.draft_completed_at!==draft.last_picked)throw Error('Conflicting draft identity');auditByPick.set(a.pick_no,{...a,pickKey});}
  }else if(draft.draft_id!=='1118967740322250752')throw Error('Unexpected inaugural draft');
  for(const [pickNo,p] of byPick){
   const playerId=String(p.player_id),a=auditByPick.get(pickNo),rawRosterId=String(p.roster_id);
   if(season!==2024&&(!a||a.player_id!==playerId))throw Error('Draft player mismatch');
   const rosterId=a?.drafted_by_roster_id??rawRosterId;
   const validRoster=v=>typeof v==='string'&&/^(?:[1-9]|[12][0-9]|3[012])$/.test(v);
   if(!validRoster(rosterId)||(!validRoster(rawRosterId)&&!a))throw Error('Invalid selecting roster: '+JSON.stringify({season,pickNo,playerId,rawRosterId,rosterId,audited:!!a}));
   // An independently audited rookie selection may recover an invalid raw roster field.
   // Preserve the raw field verbatim; do not infer an inaugural owner from a draft slot.
   if(rosterId!==rawRosterId)corrections.push({season,playerId,pickNo,rawRosterId,rosterId});
   const row=players.get(playerId)??{playerId,events:[],draftSelections:[],ownershipIntervalsVerified:false};
   row.draftSelections.push({season,leagueId,draftId:draft.draft_id,pickNo,playerId,rawRosterId,rosterId,pickKey:a?.pickKey??null,draftCompletedAt:draft.last_picked,selectedAt:null,source:a?.source??'observed inaugural Sleeper selection'});
   players.set(playerId,row);
  }
  counts[season]=expected;
 }
 if(seen.size!==3)throw Error('Incomplete draft chain');
 return {...timeline,scope:'observed transactions and completed draft selections; uninterrupted ownership not certified',players:[...players.values()].sort((a,b)=>a.playerId.localeCompare(b.playerId)),draftCounts:counts,excludedDrafts,draftCorrections:corrections,draftSelections: Object.values(counts).reduce((n,c)=>n+c,0)};
}
