import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveCompletedDraftResults,resolveHistoricalTradePick,tradePickKey} from '../netlify/functions/lib/trade-history-draft-lineage.mjs';

const tx={transaction_id:'1244091805729824768',type:'trade',status:'complete',roster_ids:[13,14],adds:{2216:14},drops:{2216:13}};
const pick={season:'2025',round:1,roster_id:14,owner_id:13,previous_owner_id:14};
const draftId='1180251688940855297';
// Minimal fixture directly from the recorded 2025 Sleeper board and trade.
// The owner-confirmed outcome is deliberately distinct from the public
// API mapping, so a change to the lookup cannot silently restore Tre Harris.
const draft={season:'2025',status:'complete',settings:{teams:32,rounds:3},slot_to_roster_id:{9:null,14:14,'':26,24:13,10:5}};
const picks=[
 {round:1,draft_slot:9,pick_no:9,roster_id:null,player_id:'12504'},
 {round:1,draft_slot:14,pick_no:14,roster_id:13,player_id:'12509'},
 {round:1,draft_slot:10,pick_no:10,roster_id:13,player_id:'12514'},
 {round:2,draft_slot:14,pick_no:46,roster_id:14,player_id:'12510'},
 {round:3,draft_slot:14,pick_no:78,roster_id:2,player_id:'12544'},
 {round:1,draft_slot:24,pick_no:24,roster_id:12,player_id:'12536'}
];
const tradedPicks=[pick,{season:'2025',round:1,roster_id:5,owner_id:13},{season:'2025',round:3,roster_id:14,owner_id:2},{season:'2025',round:1,roster_id:13,owner_id:12}];
const result=(overrides={})=>resolveCompletedDraftResults({draft,draftId,picks,tradedPicks,...overrides});
test('Doncos Evans transaction resolves to owner-confirmed Kaleb Johnson at 1.09; raw trade unchanged',()=>{
 const raw=JSON.stringify({tx,pick});
 const map=result();
 assert.equal(map.get('2025|1|14').player_id,'12509','public API conflict remains visible in raw mapping');
 const selected=resolveHistoricalTradePick(tx,pick,map);
 assert.equal(selected.player_id,'12504');
 assert.equal(selected.draft_slot,9);
 assert.equal(selected.pick_no,9);
 assert.equal(selected.draft_id,draftId);
 assert.match(selected.source,/owner confirmed.*ownership mapping disputed/i);
 assert.equal(JSON.stringify({tx,pick}),raw);
});
test('manual confirmation is constrained to exact trade and original pick; no unrelated reassignment',()=>{
 const map=result();
 for(const altered of [{...tx,transaction_id:'other'},{...tx,adds:{2216:13}},{...tx,drops:{2216:14}},{...tx,roster_ids:[13,14,15]}]){
  assert.equal(resolveHistoricalTradePick(altered,pick,map)?.player_id,'12509');
 }
 assert.equal(resolveHistoricalTradePick(tx,{...pick,round:2},map)?.player_id,'12510');
 assert.equal(resolveHistoricalTradePick(tx,{...pick,round:3},map)?.player_id,'12544');
 assert.equal(resolveHistoricalTradePick(tx,{...pick,roster_id:5},map)?.player_id,'12514');
 assert.equal(resolveHistoricalTradePick(tx,{...pick,season:'2026'},map),null);
});
test('use actual round selection not original roster ID, receiving roster ID, or overall pick number',()=>{
 const m=result();
 assert.equal(m.get('2025|1|5').draft_slot,10);
 assert.equal(m.get('2025|1|13').draft_slot,24);
 assert.equal(m.get('2025|2|14').draft_slot,14);
 assert.equal(m.get('2025|2|14').pick_no,46);
 assert.equal(m.get('2025|3|14').player_id,'12544');
});
test('missing slot, missing final owner, incomplete draft, unavailable ownership evidence fail closed',()=>{
 assert.equal(result().has('2025|1|26'),false);
 assert.equal(result().has('2025|1|null'),false);
 assert.equal(result({draft:{...draft,status:'drafting'}}).size,0);
 assert.equal(result({tradedPicks:null}).size,0);
 const bad=picks.map(p=>p.pick_no===14?{...p,roster_id:99}:p);
 assert.equal(result({picks:bad}).has('2025|1|14'),false);
 assert.equal(result({tradedPicks:[...tradedPicks,{...pick,owner_id:12}]}).has('2025|1|14'),false);
});
test('ambiguous roster columns, duplicate selection numbers and duplicate round-column records are rejected',()=>{
 assert.equal(result({draft:{...draft,slot_to_roster_id:{...draft.slot_to_roster_id,15:14}}}).has('2025|1|14'),false);
 assert.equal(result({picks:[...picks,{...picks[1],player_id:'different'}]}).has('2025|1|14'),false);
 assert.equal(result({picks:[...picks,{...picks[1],draft_slot:15}]}).has('2025|1|14'),false);
});
test('snake draft board column is not the actual pick within a reverse-order round',()=>{
 const m=resolveCompletedDraftResults({draft:{season:'2024',status:'complete',settings:{teams:32,rounds:2},slot_to_roster_id:{4:17}},draftId:'snake',picks:[{round:2,draft_slot:4,pick_no:61,roster_id:17,player_id:'p'}],tradedPicks:[]});
 assert.equal(m.get('2024|2|17').draft_slot,29);
 assert.equal(m.get('2024|2|17').pick_no,61);
});
test('runtime applies result to all trade views through shared normalized source and preserves original pick identity',()=>{
 const backend=readFileSync(new URL('../netlify/functions/value-history.mjs',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../value-history-v276.js',import.meta.url),'utf8');
 assert.match(backend,/resolveCompletedDraftResults\(\{draft,draftId,picks,tradedPicks\}\)/);
 assert.match(backend,/mapped=resolveHistoricalTradePick\(tx,p,draftResults\)/);
 assert.match(backend,/original_roster_id:original,drafted_player_id:mapped\?\.player_id\|\|null,draft_slot:mapped\?\.draft_slot\|\|null/);
 assert.match(ui,/if\(p\?\.drafted_player_id\)\{/);
 assert.match(ui,/hindsightFromPick=\{season:Number\(p.season\)/);
 assert.match(ui,/historicalDraftSlotLabel\(p\)/);
});
