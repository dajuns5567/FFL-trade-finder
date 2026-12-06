import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ui=readFileSync(new URL('../value-history-v276.js',import.meta.url),'utf8');
const start=ui.indexOf('function historical2025PickEstimate('),end=ui.indexOf('function fairWithValue(',start);
assert(start>=0&&end>start);
let legacyCalls=0;
const ctx={retroactiveTradeHistoryPickValue:()=>{legacyCalls++;return 12001},historicalPlayerValue:()=>1234};
vm.createContext(ctx);vm.runInContext(ui.slice(start,end),ctx);
const asset=(round,extra={})=>({type:'pick',season:2025,round,...extra});
const value=(a)=>ctx.originalHistoricalPickValue(a,{});
test('2025 reconstruction uses established round curve and a 7000 ceiling for every verified slot',()=>{
 for(const round of [1,2,3]){
  let prior=Infinity;
  for(let slot=1;slot<=32;slot++){
   const a=asset(round,{historyProjectedSlot:slot,historyProjectionSource:'archived-before-trade'});
   const v=value(a);
   assert(Number.isFinite(v)&&v>0&&v<=7000);
   assert(v<=prior);prior=v;
  }
 }
 assert.equal(value(asset(1,{historyProjectedSlot:1,historyProjectionSource:'archived-before-trade'})),7000);
 assert.equal(legacyCalls,0);
});
test('unavailable slot uses labelled round-only estimate, independent of present ranks and eventual draft result',()=>{
 const values=[1,2,3].map(round=>value(asset(round)));
 assert(values[0]>values[1]&&values[1]>values[2]&&values[0]<7000);
 for(const slot of [1,9,14,32]){
  const a=asset(1,{historyProjectedSlot:slot,historyProjectionSource:'unavailable',historyPick:{draft_slot:slot}});
  assert.equal(value(a),values[0]);
  assert.match(ctx.historical2025PickNote(a),/Round-only estimate/);
 }
 assert.equal(legacyCalls,0);
});
test('recorded valid value retained; invalid inflated value is not represented as recorded',()=>{
 assert.equal(value(asset(1,{historyRecordedValue:6500})),6500);
 assert.match(ctx.historical2025PickNote(asset(1,{historyRecordedValue:6500})),/Recorded historical/);
 assert.equal(value(asset(1,{historyRecordedValue:12000})),value(asset(1)));
 assert.match(ctx.historical2025PickNote(asset(1,{historyRecordedValue:12000})),/Round-only/);
});
test('original analysis and historical comparison use same value and reject postdraft transfers',()=>{
 const a=asset(1,{historyRecordedValue:10005});
 assert.equal(ctx.tradeHistoryEvaluatorValue(a,{}),value(a));
 assert.equal(value(asset(1,{historyPick:{settlement_status:'post_draft_no_player_transfer'}})),null);
 assert.equal(value(asset(4)),null);
 assert.match(ui,/Number\(p\.season\)===2025\?originalHistoricalPickValue\(pickAsset,trade\)/);
 assert.match(ui,/historical2025PickNote\(pickAsset\)/);
 assert.match(ui,/historical2025PickNote\(asset\)/);
});
test('non-2025 original picks remain delegated to legacy model and current valuation path unchanged',()=>{
 assert.equal(value({type:'pick',season:2027,round:1}),12001);
 assert.equal(legacyCalls,1);
 assert.equal(ctx.tradeHistoryEvaluatorValue({type:'player',id:'42',owner:1},{sides:[{roster_id:1}]}),1234);
});

test('verified fixed draft board applies only after audited 2025 draft begins',()=>{
 const a=ui.indexOf('function historicalPickProjectionEvidence('),b=ui.indexOf('function historicalPickProjectedSlot(',a);
 assert(a>=0&&b>a);
 ctx.historicalPickSnapshotRow=()=>null;
 vm.runInContext(ui.slice(a,b),ctx);
 const p={season:2025,draft_slot:9,draft_id:'1180251688940855297',draft_result_source:'Sleeper completed draft + independent postdraft ownership reconstruction; verified audit 47593302038'};
 const evaluate=(date,pick=p)=>ctx.historicalPickProjectionEvidence({},pick,{season:2025,created:new Date(date).toISOString()});
 const before=evaluate(1750976139500),during=evaluate(1750976139501);
 assert.equal(before.slot,null);
 assert.equal(during.slot,9);assert.equal(during.source,'verified-draft-in-progress-2025');
 assert.equal(evaluate(1751416487304).slot,null);
 assert.equal(evaluate(1750976139501,{...p,draft_result_source:'unverified'}).slot,null);
 assert.equal(evaluate(1750976139501,{...p,settlement_status:'post_draft_no_player_transfer'}).slot,null);
 const v=value(asset(1,{historyProjectedSlot:during.slot,historyProjectionSource:during.source}));
 assert(v>value(asset(1))&&v<=7000);
});
