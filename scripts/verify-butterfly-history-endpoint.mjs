import assert from 'node:assert/strict';
import endpoint from '../netlify/functions/butterfly-history.mjs';
const revision='f209bf08bec85fe9e2c61b090b4248c7673c2e88';
const base='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/'+revision+'/data/sleeper/league-audit/';
const ids=new Set(),players=new Set();
for(const season of [2024,2025,2026]){
 const r=await fetch(base+season+'/transactions.json',{signal:AbortSignal.timeout(30000)});
 assert.ok(r.ok);
 for(const rows of Object.values(await r.json()))for(const t of rows)if(t.status==='complete'&&t.type==='trade'){
  ids.add(t.transaction_id);
  for(const p of Object.keys(t.adds??{}))players.add(p);
 }
}
assert.equal(ids.size,281);
let sides=0,provisional=0;
for(const id of ids){
 const response=await endpoint(new Request('https://example.test/?trade='+encodeURIComponent(id)));
 assert.equal(response.status,200,id);
 const view=await response.json();
 assert.equal(view.transactionId,id);assert.equal(view.sourceRevision,revision);assert.equal(view.launchAllowed,false);
 assert.ok(view.sides.length>=2);
 for(const side of view.sides){
  sides++;assert.equal(side.production.net,null);assert.equal(side.outcome,'unknown');
  assert.ok(side.links.every(e=>e.kind!=='candidate-draft'));
  provisional+=side.provisional?.links.filter(e=>e.kind==='candidate-draft').length??0;
 }
}
for(const player of players){
 const response=await endpoint(new Request('https://example.test/?player='+encodeURIComponent(player)));
 assert.equal(response.status,200,player);
 const view=await response.json();assert.equal(view.sourceRevision,revision);
 assert.ok(view.transactions.length>0);
 assert.ok(view.transactions.every(t=>ids.has(t.transactionId)));
}
assert.ok(provisional>0);
console.log(JSON.stringify({result:'BUTTERFLY_ENDPOINT_ARCHIVE_PASS',trades:ids.size,players:players.size,sides,provisionalLinkAppearances:provisional,launchAllowed:false}));
