import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base='13c68a06818a20536e7cc0ba81e51882a0529cad';
const original=execFileSync('git',['show',base+':nonblocking-consensus-v277.js'],{encoding:'utf8'});
const candidate=readFileSync(new URL('../nonblocking-consensus-v277.js',import.meta.url),'utf8');
const model=readFileSync(new URL('../modeled-player-values-v319.js',import.meta.url),'utf8');
const json=x=>JSON.parse(JSON.stringify(x));
async function exercise(source,{failure=false,incomplete=false}={}){
 const count=960,ids=Array.from({length:count},(_,i)=>String(i+1));
 const players=Object.fromEntries(ids.map((id,i)=>[id,{fantasy_positions:[i%2?'LB':'WR']}]));
 const state={league:{season:'2026'},users:[],rosters:[],players,stats:{},trending:{},rankings:{},tradedPicks:[],draftPicks:[],teams:[],allAssets:[]};
 const calls=[],events=[],renders=[],timers=[],cache=[];
 let generations=0,phase='core';
 const btn={disabled:false};
 const normalization={canonicalValue:a=>a.type==='pick'?3000:1000,playerValue:()=>1000,playerValueForRank:r=>Math.max(120,9999-(r-1)*10)};
 const ctx={state,document:{readyState:'loading',addEventListener(){},getElementById:id=>id==='updateBtn'?btn:null},
  tradeValueNormalizationV130:normalization,masterRankCache:null,valueCache:new Map(),fitCache:new Map(),stageCache:new Map(),
  updateData(){},setTimeout:f=>{timers.push(f);return timers.length},console:{warn(){},error(){}},
  CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail}},dispatchEvent:e=>events.push(e.type),
  status:msg=>calls.push(['status',String(msg)]),cacheGet:()=>null,cacheSet:(key,v)=>cache.push({key,rankings:v.rankings}),
  buildTeams(){
   calls.push(['teams',phase]);
   state.teams=Array.from({length:32},(_,i)=>({id:i+1}));
   state.allAssets=ids.map((id,i)=>({type:'player',id,owner:i%32+1}));
   ctx.masterRankCache=null;ctx.valueCache.clear();ctx.fitCache.clear();ctx.stageCache.clear();
  },
  ensureMaster(){
   if(!ctx.masterRankCache){
    generations++;calls.push(['rank',phase]);
    const order=phase==='consensus'?ids.slice().reverse():ids;
    const selected=incomplete&&phase==='consensus'?order.slice(1):order;
    ctx.masterRankCache=selected.map((id,i)=>({x:state.allAssets.find(a=>a.id===id),value:10000-i*7}));
   }
   return ctx.masterRankCache;
  },
  renderAll(){
   const rows=ctx.ensureMaster();
   renders.push({phase,values:rows.map(r=>[r.x.id,normalization.canonicalValue(r.x)])});
  },
  async loadCore(){ctx.buildTeams()},
  async refreshConsensus(){if(failure)throw Error('fixture source failed');phase='consensus';state.rankings={fresh:true};ctx.masterRankCache=null;return 7},
 };
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(model,ctx);vm.runInContext(source,ctx);
 await ctx.updateData();
 await new Promise(r=>setImmediate(r));
 while(timers.length)timers.shift()();
 return {generations,calls,events,renders,cache:json(cache),values:json([...ctx.modeledPlayerValuesV319.snapshot()]),ready:ctx.modeledPlayerValuesV319.ready,phase:ctx.__fllValueRefresh.phase,consensus:json({complete:ctx.__fllConsensusRefresh.complete,ok:ctx.__fllConsensusRefresh.ok,successful:ctx.__fllConsensusRefresh.successful}),teamCount:state.teams.length,btnDisabled:btn.disabled};
}
test('reuse canonical ranking cache after consensus; actual V319 map and visible values unchanged for 960 players',async()=>{
 const before=await exercise(original),after=await exercise(candidate);
 for(const key of ['values','renders','events','cache','ready','phase','consensus','teamCount','btnDisabled'])assert.deepEqual(after[key],before[key],key);
 assert.equal(after.values.length,960);
 assert.equal(after.ready,true);assert.equal(after.phase,'complete');
 assert.equal(after.teamCount,32);
 assert.equal(before.generations,3);assert.equal(after.generations,2);
 assert.ok(after.calls.findIndex(x=>x[0]==='teams'&&x[1]==='consensus')<after.calls.findIndex(x=>x[0]==='rank'&&x[1]==='consensus'));
 console.log('CONSENSUS_RENDER_REUSE_ACCEPTANCE '+JSON.stringify({baselineRankingGenerations:before.generations,candidateRankingGenerations:after.generations,verifiedPlayers:after.values.length,teams:after.teamCount,fixtureOnly:true,canonicalMapParity:true}));
});
test('failed consensus still reports last-known-good and leaves the prior canonical map intact',async()=>{
 const before=await exercise(original,{failure:true}),after=await exercise(candidate,{failure:true});
 for(const key of ['values','renders','events','cache','ready','phase','consensus','teamCount','btnDisabled','generations'])assert.deepEqual(after[key],before[key],key);
 assert.equal(after.phase,'complete-with-lkg');assert.equal(after.values.length,960);assert.equal(after.consensus.ok,false);
});
test('incomplete new ranking is rejected; no partial values published',async()=>{
 const before=await exercise(original,{incomplete:true}),after=await exercise(candidate,{incomplete:true});
 for(const key of ['values','renders','events','cache','ready','phase','consensus','teamCount','btnDisabled'])assert.deepEqual(after[key],before[key],key);
 assert.equal(after.phase,'complete-with-lkg');assert.equal(after.values.length,960);assert.equal(after.consensus.ok,false);
});
