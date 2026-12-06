import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../value-history-v276.js',import.meta.url),'utf8');
const start=src.indexOf('const TRADE_HISTORY_REFRESH_MS=5*60*1000;');
const end=src.indexOf('function refreshVisibleTradeHistory()',start);
assert.ok(start>=0&&end>start);
function fixture({phase='core',hidden=false,shared=false,fail=false}={}){
 const timers=new Map(),listeners=new Map(),requests=[],renders=[],warnings=[];
 let next=0;
 const ctx={API:'/.netlify/functions/value-history',tradeHistoryCache:null,tradeHistoryCacheAt:0,
  __fllValueRefresh:{phase},
  document:{hidden,getElementById:()=>({hidden})},
  renderTradeHistory:()=>renders.push('render'),
  console:{warn:(...a)=>warnings.push(a)},
  setTimeout:(fn,delay)=>{timers.set(++next,{fn,delay});return next},
  clearTimeout:id=>timers.delete(id),
  addEventListener:(n,fn)=>listeners.set(n,fn),
  removeEventListener:(n,fn)=>{if(listeners.get(n)===fn)listeners.delete(n)},
  fetch:async(url)=>{requests.push(url);return {ok:!fail,status:fail?503:200,json:async()=>({trades:[{id:'verified'}],live_trade_feed:{state:'current'}})}}
 };
 ctx.window=ctx;
 if(shared)ctx.fleecedTradeHistorySharedCacheV515={trades:[{id:'old'}]};
 vm.createContext(ctx);
 vm.runInContext(src.slice(start,end),ctx);
 return {ctx,timers,listeners,requests,renders,warnings,
  ready:()=>listeners.get('fll:valuation-refreshed')?.(),
  timer:()=>{const [id,t]=[...timers.entries()][0];timers.delete(id);t.fn()},
  flush:()=>new Promise(r=>setImmediate(r))
 };
}
const fresh='/.netlify/functions/value-history?trades=1&trades_fresh=1';
test('core loading has no competing full trade download; canonical completion triggers one forced refresh',async()=>{
 const f=fixture({shared:true});
 f.ctx.searchTradesOnSiteOpen();f.ctx.searchTradesOnSiteOpen();
 assert.deepEqual(f.requests,[]);
 assert.equal(f.timers.size,1);
 assert.equal([...f.timers.values()][0].delay,30000);
 f.ready();await f.flush();
 assert.deepEqual(f.requests,[fresh]);
 assert.equal(f.timers.size,0);assert.equal(f.listeners.size,0);
 assert.equal(f.ctx.tradeHistoryCache.trades[0].id,'verified');
 f.ready();f.ctx.searchTradesOnSiteOpen();await f.flush();
 assert.deepEqual(f.requests,[fresh]);
 assert.equal(f.renders.length,1);
});
test('opening Trade History early immediately takes the forced refresh, bypassing shared cache',async()=>{
 const f=fixture({shared:true});
 f.ctx.searchTradesOnSiteOpen();
 const a=f.ctx.tradeHistoryFetch(),b=f.ctx.tradeHistoryFetch();
 assert.equal((await a).trades[0].id,'verified');
 assert.equal((await b).trades[0].id,'verified');
 f.ready();await f.flush();
 assert.deepEqual(f.requests,[fresh]);assert.equal(f.timers.size,0);
 await f.ctx.tradeHistoryFetch();assert.equal(f.requests.length,1);
});
test('hidden tab and stalled or failed core still perform a bounded automatic fresh search',async()=>{
 const f=fixture({hidden:true});
 f.ctx.searchTradesOnSiteOpen();
 f.timer();await f.flush();
 assert.deepEqual(f.requests,[fresh]);assert.equal(f.renders.length,0);
 assert.equal(f.listeners.size,0);
});
test('already completed or failed boot schedules the fresh search immediately',async()=>{
 for(const phase of ['complete','complete-with-lkg','failed']){
  const f=fixture({phase});
  f.ctx.searchTradesOnSiteOpen();assert.equal([...f.timers.values()][0].delay,0);
  f.timer();await f.flush();assert.deepEqual(f.requests,[fresh]);
 }
});
