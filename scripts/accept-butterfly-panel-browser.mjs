import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import endpoint from '../netlify/functions/butterfly-history.mjs';
const source=readFileSync(new URL('../assets/idp-v114/value-history-v276.js',import.meta.url),'utf8');
const helper=source.slice(source.indexOf('// H02a: shared responsive'),source.indexOf('function tradeCard(trade){'));
assert.ok(helper.length>1000);
const lookup=await endpoint(new Request('http://localhost/?player=2374'));
assert.equal(lookup.status,200);
const player=await lookup.json();
assert.ok(player.transactions.length);
const id=player.transactions[0].transactionId;
let requests=0;
const server=createServer(async(req,res)=>{
 if(req.method!=='GET'){res.writeHead(405);res.end();return;}
 if(req.url.startsWith('/.netlify/functions/butterfly-history?')){
  requests++;
  const r=await endpoint(new Request('http://localhost'+req.url));
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return;
 }
 if(req.url==='/'){
  res.writeHead(200,{'content-type':'text/html'});
  res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:16px sans-serif;margin:12px}details{padding:8px;border:1px solid;overflow-wrap:anywhere}summary{cursor:pointer}</style><main id="host"></main><script>const esc=x=>String(x??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll(String.fromCharCode(34),"&quot;");const playerName=String,teamName=String,dateShort=x=>new Date(x).toISOString().slice(0,10);'+helper+'document.getElementById("host").innerHTML=butterflyPanel("trade","'+id+'")+butterflyPanel("player","2374");</script>');return;
 }
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  const before=requests;
  await page.goto('http://127.0.0.1:'+server.address().port);
  assert.equal(requests,before);
  const trade=page.locator('details[data-vh-butterfly-kind="trade"]').first();
  await trade.locator('summary').click();
  await trade.getByText('Net starter points: unavailable', {exact:false}).first().waitFor();
  assert.equal(requests,before+1);
  await trade.locator('summary').click();await trade.locator('summary').click();
  assert.equal(requests,before+1);
  const p=page.locator('details[data-vh-butterfly-kind="player"]');
  await p.locator('summary').first().click();
  await p.locator('details summary').first().waitFor();
  assert.equal(requests,before+2);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.close();
 }
 console.log('BUTTERFLY_ISOLATED_BROWSER_PASS desktop=1280 mobile=390 launchAllowed=false');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
