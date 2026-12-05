import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeDraftRecords,mergeAwardPeriods,nextAwardRecords,verifiedAwardRecords} from '../netlify/functions/lib/award-records-durable.mjs';
const fixture={captured_at:'2026-11-25T12:00:00Z',source_commit:'a'.repeat(40),canonical_fingerprint:'abcdef',award_period:'Sep 14, 2026',
 award_winners:Array.from({length:20},(_,i)=>({key:'category-'+i,title:'Category '+i,roster_id:'1',detail:'Winner'})),
 draft_records:[{season:2026,roster_id:'1',player_id:'12345',pick_no:1,captured_value:1000,delta:500}]};
test('trusted scheduled history appends without losing original first observation or replacing period winners',()=>{
 const a=nextAwardRecords(null,fixture);
 assert.equal(verifiedAwardRecords(a),a);assert.equal(a.records.length,1);assert.equal(a.history.length,1);
 const next=nextAwardRecords(a,{...fixture,captured_at:'2026-11-25T13:00:00Z',award_winners:fixture.award_winners.map(x=>({...x,roster_id:'2'}))});
 assert.deepEqual(next.records,a.records);assert.deepEqual(next.history,a.history);
 const c=nextAwardRecords(next,{...fixture,captured_at:'2026-11-25T14:00:00Z',draft_records:fixture.draft_records.map(x=>({...x,captured_value:1100,delta:600}))});
 assert.equal(c.records.length,2);assert.deepEqual(c.records[0],a.records[0]);
 assert.equal(mergeDraftRecords(a.records,c.records).length,2);assert.deepEqual(mergeAwardPeriods(a.history,c.history),a.history);
});
test('incomplete or malformed scheduled observations fail closed',()=>{
 for(const patch of [{award_winners:[]},{draft_records:[]},{draft_records:[{...fixture.draft_records[0],roster_id:'99'}]},{captured_at:'invalid'}])assert.throws(()=>nextAwardRecords(null,{...fixture,...patch}));
 assert.equal(verifiedAwardRecords({schema_version:1,records:[],history:[]}),null);
});

test('completed source picks with missing roster ownership remain audit-only and never enter team draft records',()=>{
 const missing=[{season:2025,pick_no:9,player_id:'12504',roster_id:'',captured_value:2000,delta:100},
 {season:2025,pick_no:41,player_id:'6911',roster_id:null,captured_value:3000,delta:200},
 {season:2025,pick_no:73,player_id:'12641',roster_id:'',captured_value:4000,delta:300}];
 const observation={...fixture,draft_records:[...fixture.draft_records,...missing]};
 const a=nextAwardRecords(null,observation);
 assert.equal(a.records.length,1);
 assert.equal(a.history.length,1);
 assert.equal(a.unattributed_draft_records.length,3);
 assert.deepEqual(a.unattributed_draft_records.map(x=>x.pick_no),[9,41,73]);
 assert(a.unattributed_draft_records.every(x=>x.reason==='source-roster-unassigned'&&!('roster_id' in x)&&!('captured_value' in x)));
 assert.deepEqual(nextAwardRecords(a,observation),a);
 assert.deepEqual(nextAwardRecords(a,fixture).unattributed_draft_records,a.unattributed_draft_records);
 assert.throws(()=>nextAwardRecords(null,{...fixture,draft_records:missing}),/no attributable draft selections/);
 for(const patch of [{roster_id:0},{roster_id:'99'},{roster_id:'',player_id:'invalid'},{roster_id:'',pick_no:513}]){
  assert.throws(()=>nextAwardRecords(null,{...fixture,draft_records:[...fixture.draft_records,{...missing[0],...patch}]}),/Invalid scheduled draft record/);
 }
});

test('permanent draft ledger can exceed 5000 without expanding the legacy public payload',()=>{
 const old=Array.from({length:5119},(_,i)=>({...fixture.draft_records[0],captured_value:i+1,captured_at:new Date(Date.UTC(2026,10,25,12,0,i)).toISOString()}));
 const next=nextAwardRecords({...nextAwardRecords(null,fixture),records:old},{...fixture,captured_at:'2026-11-26T00:00:00Z',draft_records:[{...fixture.draft_records[0],captured_value:9000}]},{retainAllDraftRecords:true});
 assert.equal(next.records.length,5120);
 assert.deepEqual(next.records.slice(0,5119),old);
 assert.equal(mergeDraftRecords([],next.records).length,5000);
 const repeated=mergeDraftRecords(next.records,[{...old[0],captured_at:'2026-11-27T00:00:00Z'}],{retainAll:true});
 assert.deepEqual(repeated,next.records);
});
