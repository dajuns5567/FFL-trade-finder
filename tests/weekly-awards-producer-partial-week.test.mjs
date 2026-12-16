import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {mergeCompletedWeeklyAwardStats} from '../netlify/functions/lib/weekly-award-stats-merge.mjs';
const backend=readFileSync(new URL('../netlify/functions/league-hub.mjs',import.meta.url),'utf8');
test('a partly successful 2026 Week 10 live feed does not erase the archived RB offensive leader',()=>{
 const live={WR1:{rec:7},RB1:{},LB1:{idp_tkl:12}};
 const archive={RB1:{rec:15},WR1:{rec:6},LB1:{idp_tkl:10}};
 const rows=mergeCompletedWeeklyAwardStats(live,archive);
 assert.equal(rows.RB1.rec,15,'missing live RB stats must be restored');
 assert.equal(rows.WR1.rec,7,'newer live points always override archive');
 assert.equal(rows.LB1.idp_tkl,12);
 assert.equal(Object.keys(rows).length,3);
});
test('complete live values are never double counted, and a missing archive is safe',()=>{
 assert.equal(mergeCompletedWeeklyAwardStats({RB1:{rec:20}},{RB1:{rec:10}}).RB1.rec,20);
 assert.deepEqual(mergeCompletedWeeklyAwardStats({RB1:{rec:20}},null),{RB1:{rec:20}});
});
test('archive fallback cannot create a new award unless the independent completed-week roster gate passed',()=>{
 assert.match(backend,/latestCompletedLeagueWeek\(\)/);
 assert.match(backend,/completedPublicationWeek\(Number\(p\.week\)\)/);
 assert.match(backend,/return verifiedLeagueWeekCoverage\(live\)\?/);
 assert.match(backend,/if\(verifiedLeagueWeekCoverage\(independent\)\)/);
 assert.match(backend,/const stats=mergeCompletedWeeklyAwardStats\(live,archive\?\.\[p\.week\]/);
 assert.match(backend,/const archiveBySeason=new Map\(\)/);
 assert.match(backend,/isTrustedWeeklyAwardCache\(rec,rec\.season,rec\.week\)/);
 assert.match(backend,/if\(persist&&strictPersist&&s\)/);
});

const gateSource=backend.slice(backend.indexOf('function verifiedLeagueWeekCoverage('),backend.indexOf('export function isTrustedWeeklyAwardCache('));
const gate=runInNewContext(gateSource+';verifiedLeagueWeekCoverage');
const teams=count=>Array.from({length:count},(_,i)=>({roster_id:String(i+1)}));
test('regular weeks still require a full, unique 32-roster field',()=>{
 const view={available:true,week:13,teams:teams(32)};
 assert.equal(gate(view),true);
 assert.equal(gate({...view,teams:teams(31)}),false);
 assert.equal(gate({...view,teams:[...teams(31),{roster_id:'1'}]}),false);
 assert.equal(gate({...view,championship_only:true}),false);
 assert.equal(gate({...view,available:false}),false);
});
test('playoff awards require the exact championship-only field, original roster proof and finalized data',()=>{
 for(const [week,count] of [[14,12],[15,8],[16,4],[17,2]]){
  const view={available:true,week,teams:teams(count),championship_only:true,eligible_roster_count:count,verified_roster_count:32};
  assert.equal(gate(view),true);
  assert.equal(gate({...view,teams:teams(32)}),false,'full league includes nonchampionship games');
  assert.equal(gate({...view,teams:teams(count-1)}),false);
  assert.equal(gate({...view,teams:[...teams(count-1),{roster_id:'1'}]}),false);
  assert.equal(gate({...view,championship_only:false}),false);
  assert.equal(gate({...view,verified_roster_count:31}),false);
  assert.equal(gate({...view,eligible_roster_count:count+1}),false);
  assert.equal(gate({...view,available:false}),false);
 }
});
