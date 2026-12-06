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
     const mapped={player_id:player,draft_slot:roundPick,pick_no:pickNo,draft_id:id(draftId),source:'Sleeper completed draft selection + original slot + final traded-pick ownership'};
     if(out.has(key))ambiguous.add(key);
     else out.set(key,mapped);
   }
 }
 for(const key of ambiguous)out.delete(key);
 return out;
}

// Explicit, narrowly scoped league-owner confirmation from Sleeper's draft
// history, 2026-12-05. Independent read-only source audit 47592428233 verified
// the actual 2025 board's 1.09 / player 12504. Its public API currently has a
// null owner at 1.09 and assigns roster 14 to another column. Preserve the
// raw transaction and record that discrepancy, not a fabricated API match.
// This exception must never be generalized to other rounds or roster IDs.
export function resolveHistoricalTradePick(tx,pick,results){
 const season=id(pick?.season),round=positive(pick?.round),original=id(pick?.roster_id);
 if(id(tx?.transaction_id)==='1244091805729824768'&&tx?.type==='trade'&&tx?.status==='complete'&&
    season==='2025'&&round===1&&original==='14'&&id(pick?.owner_id)==='13'&&id(pick?.previous_owner_id)==='14'&&
    id(tx?.adds?.['2216'])==='14'&&id(tx?.drops?.['2216'])==='13'&&
    Array.isArray(tx?.roster_ids)&&tx.roster_ids.length===2&&tx.roster_ids.map(id).includes('13')&&tx.roster_ids.map(id).includes('14')){
   return {player_id:'12504',draft_slot:9,pick_no:9,draft_id:'1180251688940855297',
     source:'League owner confirmed Sleeper draft history; 1.09 selection verified in Sleeper API audit 47592428233; public ownership mapping disputed'};
 }
 if(!season||!round||!original)return null;
 return results.get(tradePickKey(season,round,original))||null;
}
