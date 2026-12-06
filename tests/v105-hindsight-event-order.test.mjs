import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const src=read('nonblocking-consensus-v277.js');
const history=read('value-history-v276.js'),league=read('league-hub-v451.js');
async function run({fail=false}={}){
 let phase='core',generation=0,ready=false,renderedGeneration=null;
 const trace=[];
 const state={};
 const ctx={state,document:{getElementById:()=>null},console:{warn(){},error(){}},
  updateData(){},async loadCore(){},
  async refreshConsensus(){phase='consensus';return 7},
  buildTeams(){generation++;ready=false;trace.push('teams')},
  renderAll(){renderedGeneration=generation;trace.push('render')},
  modeledPlayerValuesV319:{refresh(){trace.push('canonical');ready=!(fail&&phase==='consensus');return ready},get ready(){return ready}},
  cacheSet(){},cacheGet(){return null},status(){},
  CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail}},
  dispatchEvent(e){if(e.type==='fll:valuation-refreshed'){trace.push('event');assert.equal(ready,true);assert.equal(renderedGeneration,generation);assert.equal(e.detail.sourceCount,7)}}
 };
 ctx.window=ctx;
 vm.createContext(ctx);vm.runInContext(src,ctx);await ctx.updateData();await new Promise(r=>setImmediate(r));
 return {trace,phase:ctx.__fllValueRefresh.phase,consensus:ctx.__fllConsensusRefresh};
}
test('Hindsight receives consensus event only after final team state, canonical refresh, and render',async()=>{
 const r=await run();assert.deepEqual(r.trace,['canonical','teams','canonical','render','event']);assert.equal(r.phase,'complete');assert.equal(r.consensus.ok,true);
 assert.match(history,/addEventListener\('fll:valuation-refreshed',refreshTradeHistoryCurrentValuesV533\)/);
 assert.match(league,/addEventListener\('fll:valuation-refreshed'/);
 assert.match(league,/\['hall','managers','career','awards'\]\.includes\(currentView\)/);
});
test('unsuccessful canonical refresh emits no success event',async()=>{
 const r=await run({fail:true});assert.deepEqual(r.trace,['canonical','teams','canonical']);assert.equal(r.phase,'complete-with-lkg');assert.equal(r.consensus.ok,false);
});
