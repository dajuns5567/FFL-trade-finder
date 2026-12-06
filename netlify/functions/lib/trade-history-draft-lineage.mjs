import {auditedDraftEvidence} from './trade-history-audited-draft-evidence.mjs';
// Historical trade pick identity is (season, round, original roster).
// Draft-board column, actual round pick number, and selecting roster are
// different fields. Never substitute a roster number for a draft position.
const id=v=>v==null?'':String(v).trim();
const positive=v=>Number.isInteger(Number(v))&&Number(v)>0?Number(v):null;
const validSlot=(v,teams)=>{const n=positive(v);return n&&n<=teams?n:null};
export const tradePickKey=(season,round,original)=>[id(season),positive(round),id(original)].join('|');

export function resolveCompletedDraftResults({draft,draftId,picks,tradedPicks}){
 const out=new Map(),ambiguous=new Set();
 const season=id(draft?.season),teams=positive(draft?.settings?.teams),rounds=positive(draft?.settings?.rounds);
 if(draft?.status!=='complete'||!season||!teams||!rounds||!id(draftId)||!Array.isArray(picks)||!Array.isArray(tradedPicks))return out;
 const slots=new Map(),duplicateRosters=new Set();
 for(const [column,owner] of Object.entries(draft?.slot_to_roster_id||{})){
   const slot=validSlot(column,teams),roster=validSlot(owner,teams);
   if(!slot||!roster)continue;
   if(slots.has(roster))duplicateRosters.add(roster);
   else slots.set(roster,slot);
 }
 const finalOwners=new Map(),conflicts=new Set();
 for(const p of tradedPicks){
   const round=positive(p?.round),original=validSlot(p?.roster_id,teams),owner=validSlot(p?.owner_id,teams);
   if(id(p?.season)!==season||!round||round>rounds||!original)continue;
   const key=tradePickKey(season,round,original);
   if(!owner||(finalOwners.has(key)&&finalOwners.get(key)!==owner))conflicts.add(key);
   else finalOwners.set(key,owner);
 }
 const numberCounts=new Map();
 for(const p of picks){
   const n=positive(p?.pick_no);if(n)numberCounts.set(n,(numberCounts.get(n)||0)+1);
 }
 for(const [original,column] of slots){
   if(duplicateRosters.has(original))continue;
   for(let round=1;round<=rounds;round++){
     const key=tradePickKey(season,round,original);
     if(conflicts.has(key))continue;
     const candidates=picks.filter(p=>positive(p?.round)===round&&positive(p?.draft_slot)===column);
     if(candidates.length!==1)continue;
     const p=candidates[0],pickNo=positive(p?.pick_no),player=id(p?.player_id);
     // pick_no is the actual overall selection number; draft_slot is the
     // board column (e.g. a snake round runs in reverse).
     const roundPick=pickNo==null?null:validSlot(pickNo-(round-1)*teams,teams);
     if(!player||!roundPick||numberCounts.get(pickNo)!==1)continue;
     const actualOwner=validSlot(p?.roster_id,teams),expected=finalOwners.get(key)??original;
     if(actualOwner!==expected)continue;
     const mapped={player_id:player,draft_slot:roundPick,pick_no:pickNo,draft_id:id(draftId),drafted_by_roster_id:String(actualOwner),draft_completed_at:positive(draft.last_picked),source:'Sleeper completed draft selection + original slot + final traded-pick ownership'};
     if(out.has(key))ambiguous.add(key);
     else out.set(key,mapped);
   }
 }
 for(const key of ambiguous)out.delete(key);
 return out;
}

// Reconstruct every original roster's draft column from its full vector
// of final pick owners and independently reconstructed player ownership.
// No roster ID is a draft position, and no individual trade is special.
export function reconstructAuditedDraft(season,evidence){
 const y=id(season),teams=positive(evidence?.teams),rounds=positive(evidence?.rounds);
 const fail=()=>{throw Error('TRADE_DRAFT_LINEAGE: invalid or ambiguous audited draft '+y)};
 if(!teams||!rounds||!id(evidence?.draft_id)||evidence?.selections?.length!==teams*rounds||!Array.isArray(evidence?.traded_picks))fail();
 const actual=new Map(),final=new Map(),playerIds=new Set(),pickNumbers=new Set();
 for(const p of evidence.traded_picks){
   const r=positive(p.round),original=validSlot(p.roster_id,teams),owner=validSlot(p.owner_id,teams);
   if(id(p.season)!==y||!r||r>rounds||!original||!owner)fail();
   const k=tradePickKey(y,r,original);
   if(final.has(k))fail();
   final.set(k,owner);
 }
 for(const p of evidence.selections){
   const column=validSlot(p.column,teams),round=positive(p.round),owner=validSlot(p.owner,teams),n=positive(p.pick_no),player=id(p.player_id);
   if(!column||!round||round>rounds||!owner||!player||n!==(round-1)*teams+column||
      p.archive?.chain!==true||p.live?.chain!==true||p.archive.owner!==owner||p.live.owner!==owner||
      playerIds.has(player)||pickNumbers.has(n))fail();
   playerIds.add(player);pickNumbers.add(n);
   const k=column+'|'+round;
   if(actual.has(k))fail();
   actual.set(k,p);
 }
 const out=new Map(),used=new Set();
 for(let original=1;original<=teams;original++){
   const candidates=[];
   for(let column=1;column<=teams;column++){
     let match=true;
     for(let round=1;round<=rounds;round++){
       const owner=final.get(tradePickKey(y,round,original))??original;
       if(actual.get(column+'|'+round)?.owner!==owner){match=false;break}
     }
     if(match)candidates.push(column);
   }
   if(candidates.length!==1||used.has(candidates[0]))fail();
   const column=candidates[0];used.add(column);
   for(let round=1;round<=rounds;round++){
     const p=actual.get(column+'|'+round);
     out.set(tradePickKey(y,round,original),{player_id:id(p.player_id),draft_slot:column,pick_no:p.pick_no,draft_id:id(evidence.draft_id),drafted_by_roster_id:String(p.owner),draft_completed_at:positive(evidence.draft_completed_at),source:'Sleeper completed draft + independent postdraft ownership reconstruction; verified audit '+evidence.source_run});
   }
 }
 if(used.size!==teams||out.size!==teams*rounds)fail();
 return out;
}
const auditedLeagues={'1180251688940855296':'2025','1316867686394769408':'2026'};
export function auditedDraftResultsForLeague(league){
 const season=auditedLeagues[id(league?.league_id)];
 if(!season)return null;
 if(id(league?.season)!==season)throw Error('TRADE_DRAFT_LINEAGE: historical league season mismatch');
 return reconstructAuditedDraft(season,auditedDraftEvidence[season]);
}
export function resolveHistoricalTradePick(tx,pick,results){
 const season=id(pick?.season),round=positive(pick?.round),original=id(pick?.roster_id);
 if(!season||!round||!original)return null;
 const result=results.get(tradePickKey(season,round,original));
 if(!result)return null;
 // Completed post-draft pick transfers preserve the actual selection, but
 // transaction adds/drops, not the pick key, establish a player transfer.
 // An explicitly transferred player is already counted as a player asset.
 const completed=positive(tx?.status_updated),draftEnd=positive(result.draft_completed_at);
 const postDraft=!!(completed&&draftEnd&&completed>draftEnd);
 if(!postDraft)return result;
 const received=id(pick.owner_id),from=id(tx?.drops?.[result.player_id]),to=id(tx?.adds?.[result.player_id]);
 const playerTransferred=!!(received&&from&&from!==received&&to===received);
 return {...result,settlement_status:playerTransferred?'post_draft_player_transferred_separately':'post_draft_no_player_transfer'};
}
