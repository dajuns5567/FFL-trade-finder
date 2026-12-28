// Local browser acceptance for exact extracted historical delivery helpers and actual pinned package.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {verifyHistoricalDeliveryPackage} from './verify-historical-delivery-candidate.mjs';
const raw=readFileSync(process.argv[2],'utf8'),receipt=verifyHistoricalDeliveryPackage(raw);
const {chromium}=await import('playwright');
const paths=['value-history-v276.js','assets/idp-v114/value-history-v276.js'];
let reads=0;
const server=createServer((req,res)=>{
 if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'content-type':'text/html','cache-control':'no-store'});res.end('<!doctype html><meta charset="utf-8"><main id="result"></main>');return;}
 if(req.method==='GET'&&req.url==='/data/historical-delivery-candidate.json'){reads++;res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(raw);return;}
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const [i,path] of paths.entries()){
  const ctx=await browser.newContext({viewport:i?{width:390,height:844}:{width:1280,height:900},serviceWorkers:'block'});
  await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
  const page=await ctx.newPage();await page.goto(origin);
  const source=readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const slice=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start);assert(start>=0&&end>start);return source.slice(start,end)};
  const before=reads;
  await page.addScriptTag({content:'const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll(String.fromCharCode(34),"&quot;");\n'+slice('function createHistoricalDeliveryLoader(','async function loadPlayer(')+slice('function playerAcquisitionPreviewMarkup(','function playerLegacyPreviewMarkup(')+slice('function franchiseAcquisitionPreviewMarkup(','function franchiseLegacyPreviewMarkup(')+'\nwindow.fixtureLoad=loadHistoricalDeliveryCandidate;window.fixturePlayer=playerAcquisitionPreviewMarkup;window.fixtureFranchise=franchiseAcquisitionPreviewMarkup;'});
  assert.equal(reads,before);
  assert.equal(await page.evaluate(()=>window.fixtureLoad()),false);
  assert.equal(reads,before);
  const result=await page.evaluate(async()=>{
   window.__FFL_ENABLE_HISTORICAL_DELIVERY_CANDIDATE__=true;
   const loaded=await Promise.all([window.fixtureLoad(),window.fixtureLoad()]);
   const a=window.__FFL_LOCAL_ACQUISITION_SNAPSHOT__,p=window.__FFL_LOCAL_HISTORICAL_SNAPSHOT__;
   const player=a.assets.find(r=>r.kind==='player'&&r.pricedTransactions>0);
   const roster=a.franchises.find(r=>r.pricedTransactions>0&&r.seasonRosters.some(s=>s.season===2026)).seasonRosters.find(s=>s.season===2026).rosterId;
   document.getElementById('result').innerHTML=window.fixturePlayer(a,player.assetId)+window.fixtureFranchise(a,roster);
   return {loaded,cached:await window.fixtureLoad(),players:p.players.length,assets:a.assets.length,text:document.getElementById('result').textContent};
  });
  assert.deepEqual(result.loaded,[true,true]);assert.equal(result.cached,false);assert.equal(reads,before+1);assert.equal(result.players,770);assert.equal(result.assets,513);assert.match(result.text,/Lifetime trade prices/);assert.match(result.text,/Franchise acquisition costs/);assert.match(result.text,/pending certification/);
  await ctx.close();
 }
 console.log(JSON.stringify({verdict:'HISTORICAL_DELIVERY_BROWSER_HELPER_PASS',...receipt,views:2,downloads:reads,deployments:0}));
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
