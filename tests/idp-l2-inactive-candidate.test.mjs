import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {weightPlan} from '../netlify/functions/history-weights.mjs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const active=read('valuation-idp-v25-perf.js'),v101=read('scripts/candidates/valuation-idp-v25-perf-v101.js'),candidate=read('scripts/candidates/valuation-idp-v25-perf-l2.js');
const start='function historyMetrics25(',end='function historicalBenchmarkMetrics25(';
function parts(s){const i=s.indexOf(start),j=s.indexOf(end,i);assert.ok(i>=0&&j>i);return [s.slice(0,i),s.slice(i,j),s.slice(j)]}
function calc(s,opts={}){
 const {week=12,games=3,actual=3,prior=[21.321875,14.879411764705882,12.1625],confidence=1,nowSnaps=0,pastSnaps=0,teamSnaps=0}=opts;
 const plan=weightPlan(2026,week,'in_season');
 const historical=prior.flatMap((ppg,i)=>ppg==null?[]:[{season:2025-i,currentSeason:false,games:16,ppg,assignedWeight:plan.yearWeights[2025-i]}]);
 const samples=[...(games?[{season:2026,currentSeason:true,games,ppg:actual,assignedWeight:plan.yearWeights[2026]}]:[]),...historical];
 const ctx={state:{sleeperHistory:{currentSeason:2026,weightPlan:plan},stats:{2026:{fixture:{def_snp:nowSnaps,tm_def_snp:teamSnaps}},2025:{fixture:{def_snp:pastSnaps}}}},clamp25:(lo,x,hi)=>Math.max(lo,Math.min(x,hi)),breakdownQty25:()=>0};
 vm.runInNewContext(parts(s)[1],ctx);
 return ctx.historyMetrics25({seasons:samples,confidence,qualifyingSeasons:samples.length},'fixture');
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('inactive frozen L2 changes only historyMetrics25 and preserves exact active V101',()=>{
 assert.equal(active,v101);
 const a=parts(active),b=parts(candidate);assert.equal(a[0],b[0]);assert.equal(a[2],b[2]);assert.notEqual(a[1],b[1]);assert.doesNotMatch(candidate,/__idpSmallSampleResearchVariant/);
});
test('three-game veteran guard cannot replace the matured current-season share',()=>{
 const a=calc(active),b=calc(candidate);near(a.currentSeasonWeight,b.currentSeasonWeight);near(b.ppg,15.13788789167628);assert.ok(a.ppg<b.ppg);near(b.ppg,b.uncappedPpg);
});
test('calendar progression without a new game leaves the guarded production anchor stable',()=>{
 const a=calc(candidate,{week:10}),b=calc(candidate,{week:12});near(a.ppg,b.ppg);
});
test('verified complete historical confidence is retained before and after first game',()=>{
 for(const games of [0,1,2,8,12])near(calc(candidate,{games,confidence:games?1:.576}).confidence,1);
});
test('missing prior seasons reduce confidence and no current-only evidence is invented',()=>{
 for(const games of [0,1,3,8]){
  const m=calc(candidate,{games,prior:[12,null,null],confidence:.35});
  assert.ok(m.confidence<.7);assert.ok(m.confidence>0);
 }
 for(const games of [1,2,6,12]){
  const opts={games,prior:[null,null,null],confidence:.32};const a=calc(active,opts),b=calc(candidate,opts);
  near(a.ppg,b.ppg);near(a.confidence,b.confidence);
 }
});
test('mature verified role-growth share and guard stay identical to V101',()=>{
 const opts={games:10,actual:15.4,prior:[7.7,null,null],nowSnaps:600,teamSnaps:800,pastSnaps:300,confidence:.85};
 const a=calc(active,opts),b=calc(candidate,opts);
 for(const k of ['ppg','currentSeasonWeight','verifiedRoleGrowthSupport','scoringGuardPpg','uncappedPpg'])near(a[k],b[k]);
});
test('preseason history without a game remains unchanged',()=>{
 const a=calc(active,{week:0,games:0,confidence:.8}),b=calc(candidate,{week:0,games:0,confidence:.8});
 near(a.ppg,b.ppg);near(a.confidence,b.confidence);
});
