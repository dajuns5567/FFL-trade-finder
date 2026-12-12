import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import site from '../netlify/functions/site-v29.mjs';
const expected={
  "valuation-idp-v25-perf.js": "436b999f31727ec43277603d02e486dcbaeca5c0",
  "valuation-idp-v36.js": "7703d29ca21147cbeb5055df0e739180802d951f",
  "valuation-idp-v43.js": "d244049534d31df8331587d212b3cbfc8e8b12c8",
  "sleeper-history-client-v22.js": "06677015c0f3285eaaf816e69f8555cd3d6971c3",
  "value-history-v276.js": "28c636d43b54832628774ca27469d1d342afd148",
  "nonblocking-consensus-v277.js": "1bb2abe15584c17ad1866758675d0e4cd0cf70dd",
  "ui-player-values-v139.js": "9b3dbf6078ecf21f475e396473647997d5099165",
  "draft-pick-rankings-v527.js": "5de742bd7888808431e195747a9c71d82019b083",
  "ui-v18.js": "58cfb5fd2b29c1459e6e4b6770a0435540da9403",
  "league-hub-v451.js": "5f7301baad2dc7b2fa29d2d47a6632ee87f0587f"
};
const response=await site();assert.equal(response.status,200);
const html=await response.text();
assert.match(response.headers.get('x-fll-client-revision'),/^[a-f0-9]{64}$/);
assert(html.includes('<meta name="fll-client-revision" content="'+response.headers.get('x-fll-client-revision')+'">'));
const script=html.match(/<script id="fll-foreground-refresh-v111">([\s\S]*?)<\/script>/)?.[1];
assert(script);
test('every corrected runtime uses exact content cache identity, without changing bytes',()=>{
 assert.equal(response.headers.get('cache-control'),'no-store');
 for(const [file,blob] of Object.entries(expected)){
  assert.equal(execFileSync('git',['hash-object',file],{encoding:'utf8'}).trim(),blob);
  const refs=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]).filter(x=>x.split('?')[0]==='/'+file);
  assert.deepEqual(refs,['/'+file+'?v='+blob]);
 }
});
function fixture({age=360000,view='rankings',inFlight=false,hidden=false}={}){
 let now=Date.now(),calls=0;const handlers={},doc={hidden,querySelector:s=>s.includes('fll-client-revision')?null:s.includes('.tab:not')?{id:view}:null,addEventListener:(n,f)=>handlers[n]=f};
 const window={__fllValueRefresh:{inFlight,completedAt:new Date(now-age).toISOString()},updateData:async()=>{calls++;window.__fllValueRefresh.inFlight=true},addEventListener:(n,f)=>handlers[n]=f};
 vm.runInNewContext(script,{window,document:doc,Date:{now:()=>now,parse:Date.parse},Promise,console,setTimeout:f=>f()});
 return {window,doc,handlers,calls:()=>calls,setView:v=>view=v,advance:ms=>now+=ms};
}
test('stale phone foreground triggers same canonical update exactly once',()=>{
 const f=fixture();f.handlers.visibilitychange();f.handlers.focus();f.handlers.pageshow({persisted:true});assert.equal(f.calls(),1);
});
test('fresh, hidden, booting and in-flight sessions do not refresh',()=>{
 for(const opts of [{age:1000},{hidden:true},{inFlight:true}]){const f=fixture(opts);f.handlers.focus();assert.equal(f.calls(),0)}
 const f=fixture();delete f.window.__fllValueRefresh;f.handlers.focus();assert.equal(f.calls(),0);
});
test('active Finder or evaluator inputs are not reset; update on subsequent safe navigation',()=>{
 for(const view of ['finder','evaluator','tradeHistory','leagueHub','valueHistory']){const f=fixture({view});f.handlers.focus();assert.equal(f.calls(),0);f.setView('rankings');f.handlers.click({target:{closest:()=>true}});assert.equal(f.calls(),1)}
});
test('BFCache resume works and normal initial pageshow does not duplicate startup',()=>{
 const f=fixture();f.handlers.pageshow({persisted:false});assert.equal(f.calls(),0);f.handlers.pageshow({persisted:true});assert.equal(f.calls(),1);
});

test('future release mismatch reloads once only on safe view and without trade work',async()=>{
 const revision='old',next='new';let now=Date.now(),reloads=0,requests=0,view='rankings',work=false;
 const handlers={},storage=new Map();
 const document={hidden:false,querySelector:s=>s.includes('fll-client-revision')?{content:revision}:s.includes('.tab:not')?{id:view}:work?{}:null,addEventListener:(n,f)=>handlers[n]=f};
 const window={__fllValueRefresh:{inFlight:false,completedAt:new Date(now).toISOString()},updateData:async()=>{},addEventListener:(n,f)=>handlers[n]=f};
 vm.runInNewContext(script,{window,document,Date:{now:()=>now,parse:Date.parse},Promise,console,setTimeout:f=>f(),location:{pathname:'/',reload:()=>reloads++},sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},fetch:async(u,o)=>{requests++;assert.equal(o.cache,'no-store');assert.equal(o.method,'HEAD');return{ok:true,headers:{get:()=>next}}}});
 const flush=()=>new Promise(r=>setImmediate(r));
 view='finder';handlers.focus();await flush();assert.equal(requests,0);
 view='rankings';work=true;handlers.focus();await flush();assert.equal(reloads,0);
 work=false;now+=61000;handlers.focus();await flush();assert.equal(reloads,1);
 now+=61000;handlers.focus();await flush();assert.equal(reloads,1);
});
