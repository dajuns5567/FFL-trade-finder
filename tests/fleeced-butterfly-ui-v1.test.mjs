import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=['value-history-v276.js','assets/idp-v114/value-history-v276.js'];
const sources=paths.map(p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const helper=s=>s.slice(s.indexOf('// H02a: shared responsive'),s.indexOf('function tradeCard(trade){'));
test('both history assets have identical Butterfly implementation and entry points',()=>{
 assert.equal(helper(sources[0]),helper(sources[1]));
 for(const s of sources){
  assert.ok(s.includes("butterflyPanel('trade',trade.transaction_id||trade.id)"));
  assert.equal(s.split("butterflyPanel('player',id)").length-1,2);
  assert.ok(helper(s).includes('not additional assets'));
 }
});
test('panel requests only on expansion, supports retry and avoids repeated reads',async()=>{
 let handler,calls=0,fail=true;
 const body={textContent:'',innerHTML:''};
 const panel={matches:()=>true,open:false,dataset:{vhButterflyKind:'player',vhButterflyId:'456'},querySelector:()=>body};
 const ctx=vm.createContext({document:{addEventListener:(name,fn)=>{assert.equal(name,'toggle');handler=fn;}},esc:String,playerName:String,teamName:String,dateShort:String,encodeURIComponent,fetch:async()=>{calls++;return {ok:!fail,status:fail?503:200,json:async()=>({transactions:[{transactionId:'123',at:100}]})};}});
 vm.runInContext(helper(sources[0]),ctx);
 assert.equal(calls,0);
 await handler({target:panel});assert.equal(calls,0);
 panel.open=true;await handler({target:panel});assert.equal(calls,1);assert.equal(panel.dataset.loaded,undefined);
 fail=false;await handler({target:panel});assert.equal(calls,2);assert.match(body.innerHTML,/123/);
 await handler({target:panel});assert.equal(calls,2);
});
test('invalid identifiers never create a panel',()=>{
 const ctx=vm.createContext({document:{addEventListener(){}},esc:String});
 vm.runInContext(helper(sources[0]),ctx);
 assert.equal(vm.runInContext("butterflyPanel('trade','bad')",ctx),'');
 assert.match(vm.runInContext("butterflyPanel('trade','123')",ctx),/details/);
});
