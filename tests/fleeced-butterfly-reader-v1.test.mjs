import test from 'node:test';
import assert from 'node:assert/strict';
import {butterflyReader} from '../fleeced-butterfly-reader-v1.mjs';
import endpoint from '../netlify/functions/butterfly-history.mjs';
const league={league_id:'1113982138841436160',season:'2024'};
const trade={type:'trade',status:'complete',transaction_id:'123',status_updated:100,roster_ids:[1,2],adds:{'456':2},drops:{'456':1},draft_picks:[]};
const input={sourceRevision:'fixture',seasons:[{season:2024,league,weeks:[{week:1,transactions:[trade]}],coverage:{firstWeek:1,completedThrough:1}}]};
test('reader connects normalized trade and player lookup',()=>{
 const r=butterflyReader(input);
 assert.equal(r.readTrade('123').sides.length,2);
 assert.equal(r.readTrade('123').sourceRevision,'fixture');
 assert.deepEqual(r.readPlayer('456'),[{transactionId:'123',season:2024,at:100}]);
 assert.equal(r.readTrade('999'),null);
 assert.deepEqual(r.readPlayer('999'),[]);
});
test('endpoint rejects writes and invalid queries without fetching',async()=>{
 const original=globalThis.fetch;
 let calls=0;globalThis.fetch=async()=>{calls++;throw Error('unexpected fetch');};
 try{
  assert.equal((await endpoint(new Request('https://example.test/?trade=123',{method:'POST'}))).status,405);
  for(const q of ['','?trade=abc','?trade=123&player=456'])assert.equal((await endpoint(new Request('https://example.test/'+q))).status,400);
  assert.equal(calls,0);
  assert.equal((await endpoint(new Request('https://example.test/?trade=123'))).status,503);
  assert.ok(calls>0);
 }finally{globalThis.fetch=original;}
});
