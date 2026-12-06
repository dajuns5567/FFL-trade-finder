import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditedDraftResultsForLeague,reconstructAuditedDraft,resolveCompletedDraftResults,resolveHistoricalTradePick,tradePickKey} from '../netlify/functions/lib/trade-history-draft-lineage.mjs';

import {auditedDraftEvidence} from '../netlify/functions/lib/trade-history-audited-draft-evidence.mjs';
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
test('all 192 completed selections have unique independently reconciled original pick identities',()=>{
 for(const y of ['2025','2026']){
  const map=reconstructAuditedDraft(y,auditedDraftEvidence[y]);
  assert.equal(map.size,96);
  assert.equal(new Set([...map.values()].map(p=>p.pick_no)).size,96);
  assert.equal(new Set([...map.values()].map(p=>p.player_id)).size,96);
  for(const p of map.values())assert.equal(p.drafted_by_roster_id,String(auditedDraftEvidence[y].selections.find(x=>x.pick_no===p.pick_no).owner));
 }
});
test('systemic 2025 roster 14 and 26 correction covers all six rounds, not one transaction',()=>{
 const map=auditedDraftResultsForLeague({league_id:'1180251688940855296',season:'2025'});
 for(const [original,column,ids] of [[14,9,['12504','6911','12641']],[26,14,['12509','12510','12544']]]){
   for(let round=1;round<=3;round++){
     const p={season:'2025',round,roster_id:original};
     for(const transaction of [tx,{transaction_id:'unrelated'}]){
       const r=resolveHistoricalTradePick(transaction,p,map);
       assert.equal(r.player_id,ids[round-1]);assert.equal(r.draft_slot,column);
       assert.equal(r.pick_no,(round-1)*32+column);
       assert.match(r.source,/independent postdraft ownership reconstruction/);
     }
   }
 }
 const raw=JSON.stringify({tx,pick});
 assert.equal(resolveHistoricalTradePick(tx,pick,map).player_id,'12504');
 assert.equal(JSON.stringify({tx,pick}),raw);
});
test('manager departures and replacements cannot change frozen historical draft identities',()=>{
 const source={league_id:'1180251688940855296',season:'2025'};
 const expected=[...auditedDraftResultsForLeague(source)];
 for(const metadata of [
   {rosters:[{roster_id:14,owner_id:null},{roster_id:26,owner_id:null}],users:[]},
   {rosters:[{roster_id:14,owner_id:'new-manager'},{roster_id:26,owner_id:'another-manager'}],users:[{user_id:'new-manager'}]},
   {slot_to_roster_id:{9:null,14:14,'':26},draft_order:{}}
 ]){
   assert.deepEqual([...auditedDraftResultsForLeague({...source,...metadata})],expected);
 }
 const e=structuredClone(auditedDraftEvidence['2025']);
 e.original_slot_map={};
 assert.deepEqual([...reconstructAuditedDraft('2025',e)],expected);
});
test('audited ownership is fail-closed on incomplete, contradictory, or nonunique evidence',()=>{
 const e=structuredClone(auditedDraftEvidence['2025']);
 assert.throws(()=>reconstructAuditedDraft('2025',{...e,selections:e.selections.slice(1)}),/LINEAGE/);
 e.selections[0].live.chain=false;
 assert.throws(()=>reconstructAuditedDraft('2025',e),/LINEAGE/);
 assert.throws(()=>auditedDraftResultsForLeague({league_id:'1180251688940855296',season:'2026'}),/LINEAGE/);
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
 assert.match(backend,/auditedDraftResultsForLeague\(league\)/);
 assert.match(backend,/resolveCompletedDraftResults\(\{draft,draftId,picks,tradedPicks\}\)/);
 assert.match(backend,/mapped=resolveHistoricalTradePick\(tx,p,draftResults\)/);
 assert.match(backend,/original_roster_id:original,drafted_player_id:mapped\?\.player_id\|\|null,draft_slot:mapped\?\.draft_slot\|\|null/);
 assert.match(ui,/if\(p\?\.drafted_player_id\)\{/);
 assert.match(ui,/hindsightFromPick=\{season:Number\(p.season\)/);
 assert.match(ui,/historicalDraftSlotLabel\(p\)/);
});

test('original pick owner, actual drafting roster and subsequent player owner are different identities',()=>{
 const map=auditedDraftResultsForLeague({league_id:'1180251688940855296',season:'2025'});
 const examples=[[14,1,'12504','13'],[14,2,'6911','14'],[14,3,'12641','2'],[26,1,'12509','22'],[26,2,'12510','26'],[26,3,'12544','22']];
 for(const [original,round,player,drafter] of examples){
  const p={season:'2025',round,roster_id:original,owner_id:22};
  const r=resolveHistoricalTradePick({},p,map);
  assert.equal(r.player_id,player);assert.equal(r.drafted_by_roster_id,drafter);
 }
 const late=auditedDraftResultsForLeague({league_id:'1316867686394769408',season:'2026'}).get('2026|3|6');
 assert.equal(late.player_id,'13504');assert.equal(late.drafted_by_roster_id,'9');
 assert.equal(result().get('2025|1|5').drafted_by_roster_id,'13');
});
