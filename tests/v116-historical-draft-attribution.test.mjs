import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeHistoricalDraftOwner,mergeDraftRecords,nextAwardRecords} from '../netlify/functions/lib/award-records-durable.mjs';
const row={season:2025,pick_no:14,player_id:'12509',roster_id:'13',captured_value:1234,delta:500,captured_at:'2026-12-25T06:07:28.744Z'};
test('exact audited ownership only; historical fields and input unchanged',()=>{
 for(const [pick,player,old,correct] of [[14,'12509','13','22'],[46,'12510','14','26'],[78,'12544','2','22']]){
  const input={...row,pick_no:pick,player_id:player,roster_id:old};
  assert.deepEqual(normalizeHistoricalDraftOwner(input),{...input,roster_id:correct});
  assert.equal(input.roster_id,old);
 }
 for(const change of [{season:2024},{season:2026},{player_id:'99999'},{pick_no:15},{roster_id:'22'},{roster_id:'7'},{roster_id:''}]){
  const input={...row,...change};assert.equal(normalizeHistoricalDraftOwner(input),input);
 }
});
test('legacy and canonical duplicate normalized before deduplication',()=>{
 const correct={...row,roster_id:'22'};
 assert.deepEqual(mergeDraftRecords([row],[correct]),[correct]);
 assert.deepEqual(mergeDraftRecords([correct],[row]),[correct]);
 assert.deepEqual(mergeDraftRecords([row],[{...row,captured_value:2000}],{retainAll:true}),[correct,{...correct,captured_value:2000}]);
});
test('scheduled merge corrects stale records and preserves award history and unassigned evidence',()=>{
 const history=[{period:'prior',awards:[{key:'existing'}]}];
 const unassigned={season:2025,player_id:'12504',pick_no:9,reason:'source-roster-unassigned'};
 const observation={award_period:'next',award_winners:Array.from({length:20},(_,i)=>({key:String(i)})),draft_records:[row],captured_at:row.captured_at};
 const result=nextAwardRecords({records:[row],history,unattributed_draft_records:[unassigned]},observation);
 assert.deepEqual(result.records,[{...row,roster_id:'22'}]);
 assert.deepEqual(result.unattributed_draft_records,[unassigned]);
 assert.deepEqual(result.history.find(x=>x.period==='prior'),history[0]);
});

test('scheduled publisher can append against legacy shards without a second ownership key',async()=>{
 const {planLedger,assertLegacyProjectionCovered}=await import('../scripts/draft-observation-ledger.mjs');
 const prior=planLedger({observedRows:[row],capturedAt:row.captured_at});
 const corrected={...row,roster_id:'22'};
 const archived=prior.index;
 const plan=planLedger({index:archived,existingRows:[row],observedRows:[corrected],capturedAt:row.captured_at});
 assert.equal(plan.files.size,0);
 assert.deepEqual(plan.rows,[row]);
 assertLegacyProjectionCovered(plan.rows,{records:[corrected]});
 assert.throws(()=>assertLegacyProjectionCovered(plan.rows,{records:[{...corrected,delta:999}]}),/evidence mismatch/);
});
