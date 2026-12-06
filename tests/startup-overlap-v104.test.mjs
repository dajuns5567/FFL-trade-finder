import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
const base='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const files=['sleeper-history-client-v22.js','team-context-v90.js','team-context-owner-map-v368.js'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const json=x=>JSON.parse(JSON.stringify(x));
async function exercise(version,{failProjection=false,failImporter=false,failCore=false}={}){
 const calls=[],renders=[],errors=[],state={players:{},stats:{},teams:[]};
 const ctx={state,console:{warn(){},error(...x){errors.push(String(x[0]))}},setTimeout,Date,Promise,Map,Set,
  localStorage:{getItem(){return null},setItem(){}},document:{getElementById(){return null}},
  esc:String,groupPos:()=>'',masterRankCache:null,valueCache:new Map(),fitCache:new Map(),stageCache:new Map(),
  tradeScore:()=>({finderScore:50}),explainTrade:()=>[],teamStage:()=>({}),teamName:String,
  renderAll(){renders.push({history:state.sleeperHistory?.complete===true,projection:ctx.teamContext90?.status||null})},
  async loadCore(){calls.push('core:start');await sleep(120);if(failCore)throw Error('core failure');state.players=players;state.stats={'2025':{legacy:{gp:1}}};calls.push('core:done')},
  async fetch(url){
   const importer=String(url).startsWith('/sleeper-data/'),label=importer?'importer':'projection';
   calls.push(label+':start');
   const n=calls.filter(x=>x===label+':start').length;
   await sleep(importer?100:80);calls.push(label+':done');
   if(importer?failImporter:failProjection&&n===1)return {ok:false,status:503};
   return {ok:true,status:200,json:async()=>artifact,text:async()=>csv,headers:{get:()=> '2026-12-05T00:00:00Z'}};
  }
 };
 ctx.window=ctx;vm.createContext(ctx);
 for(const f of files)vm.runInContext(version==='base'?execFileSync('git',['show',base+':'+f],{encoding:'utf8'}):readFileSync(f,'utf8'),ctx,{filename:f});
 const entries=Object.entries(ctx.teamContextOwnerIdentity368.projectionOwnerIds);
 state.teams=entries.map(([name,owner],i)=>({name,id:i+1,owner}));
 const csv=['Data as of 2026-11-14','Selected week 12','Team,Rank,Conf,Division,Exp Points,Exp Wins,Playoff %,Title %',...entries.map(([name],i)=>[name,i+1,'A','B',2000-i,9,60,4].join(','))].join('\n');
 const players=Object.fromEntries(Array.from({length:90},(_,i)=>[String(i+1),{fantasy_positions:['WR']}]));
 const stats=Object.fromEntries([2023,2024,2025].map(y=>[y,Object.fromEntries(Object.keys(players).map(id=>[id,{gp:10,pts_ppr:100}]))]));
 const artifact={ok:true,source:'Sleeper importer snapshot',complete:true,weightPlan:{yearWeights:{2023:.2,2024:.3,2025:.5},mode:'offseason'},stats,availableYears:[2023,2024,2025],currentSeason:2026,qualifiedCurrentStats:{},generatedAt:'2026-12-05T00:00:00Z'};
 const t=performance.now();
 if(failCore){await assert.rejects(ctx.loadCore(),/core failure/);await sleep(130);return {calls}}
 await ctx.loadCore();
 const elapsed=Math.round(performance.now()-t);
 const projection=ctx.teamContext90;
 return {elapsed,calls,renders,errors,history:json(state.sleeperHistory),stats:json(state.stats),projection:json({status:projection.status,sourceDate:projection.sourceDate,selectedWeek:projection.selectedWeek,usingFallback:projection.usingFallback,teams:[...projection.teams]})};
}
test('overlap transfers without changing validated history or projection mapping',async()=>{
 const before=await exercise('base'),after=await exercise('candidate');
 for(const k of ['history','stats','projection','renders','errors'])assert.deepEqual(after[k],before[k],k);
 assert.equal(before.calls.filter(x=>x==='projection:start').length,2);
 assert.equal(after.calls.filter(x=>x==='projection:start').length,1);
 assert.ok(before.calls.indexOf('importer:start')>before.calls.indexOf('core:done'));
 assert.ok(after.calls.indexOf('importer:start')<after.calls.indexOf('core:done'));
 assert.ok(after.calls.indexOf('projection:start')<after.calls.indexOf('core:done'));
 assert.equal(after.projection.teams.length,32);
 console.log('STARTUP_OVERLAP_FIXTURE '+JSON.stringify({baselineMs:before.elapsed,candidateMs:after.elapsed,baselineRequests:before.calls,candidateRequests:after.calls,validatedTeams:32,historyParity:true,fixtureOnly:true}));
});
test('projection retry preserves verified owner mapping after first request failure',async()=>{
 const before=await exercise('base',{failProjection:true}),after=await exercise('candidate',{failProjection:true});
 for(const k of ['history','stats','projection','renders','errors'])assert.deepEqual(after[k],before[k],k);
 assert.equal(after.calls.filter(x=>x==='projection:start').length,2);
});
test('failed importer retains previous stats and explicit incomplete history flag',async()=>{
 const before=await exercise('base',{failImporter:true}),after=await exercise('candidate',{failImporter:true});
 for(const k of ['history','stats','projection','renders','errors'])assert.deepEqual(after[k],before[k],k);
 assert.equal(after.history.complete,false);
});
test('prefetch failures are handled even if core loading fails',async()=>{
 const after=await exercise('candidate',{failCore:true,failProjection:true,failImporter:true});
 assert.ok(after.calls.includes('projection:done')&&after.calls.includes('importer:done'));
});
