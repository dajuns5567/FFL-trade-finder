import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import site from '../netlify/functions/site-v29.mjs';
import {V114_MODEL,V114_ASSETS} from '../netlify/functions/lib/idp-v114-assets.mjs';
import endpoint from '../netlify/functions/butterfly-history.mjs';
process.env.VALUE_HISTORY_CANDIDATE_MODEL=V114_MODEL;
const response=await site();assert.ok(response.ok);
const original=await response.text(),asset=V114_ASSETS['value-history-v276.js'],bytes=readFileSync(asset.path);
const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const sri='sha384-'+createHash('sha384').update(bytes).digest('base64');
const html=original.replace('/'+asset.path+'?v='+asset.blob,'/'+asset.path+'?v='+blob).replace(asset.integrity,sri);
assert.notEqual(html,original);
const player='2374',lookup=await endpoint(new Request('http://localhost/?player='+player));
assert.equal(lookup.status,200);const history=await lookup.json();assert.ok(history.transactions.length);
const id=history.transactions[0].transactionId;
const tracked=new Set(execFileSync('git',['ls-files','-z']).toString().split('\0'));
let reads=0,writes=0,blocked=0;
const server=createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost'),send=(status,type,body)=>{res.writeHead(status,{'content-type':type,'cache-control':'no-store'});res.end(body);};
 if(req.method!=='GET'){writes++;return send(405,'text/plain','READ ONLY');}
 if(u.pathname==='/')return send(200,'text/html',html);
 if(u.pathname==='/.netlify/functions/butterfly-history'){reads++;const r=await endpoint(new Request('http://localhost'+req.url));return send(r.status,'application/json',await r.text());}
 if(u.pathname==='/.netlify/functions/value-history'){
 const body=u.searchParams.has('trades')?{trades:[{id,transaction_id:id,created:history.transactions[0].at,season:history.transactions[0].season,roster_ids:[1,2],sides:[]}],live_trade_feed:{state:'current'}}:u.searchParams.has('market')?{market:{marketRows:[],periods:{},latest:null}}:{points:[],scoring_milestones:{}};
 return send(200,'application/json',JSON.stringify(body));}
 if(u.pathname==='/.netlify/functions/league-hub')return send(200,'application/json','{"records":[],"awards":[]}');
 const rel=u.pathname.slice(1),ext=extname(rel);
 if(tracked.has(rel)&&! /^(netlify|scripts|tests|docs|\.github)\//.test(rel)&&/\.(js|css|json|png|jpg|jpeg|svg|webp|ico|woff2?|ttf|webmanifest)$/.test(rel)&&existsSync(rel)&&statSync(rel).isFile())return send(200,{'.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'}[ext]||'application/octet-stream',readFileSync(rel));
 return send(404,'text/plain','fixture unavailable');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 const ctx=await browser.newContext({viewport,serviceWorkers:'block'});
 await ctx.route('**/*',r=>{if(r.request().url().startsWith(origin+'/')&&r.request().method()==='GET')return r.continue();blocked++;return r.abort();});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const before=reads;
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof window.valueHistoryV331?.openPlayer==='function');
 assert.equal(await page.locator('script[src*="/assets/idp-v114/value-history-v276.js"]').getAttribute('data-directional-verified'),'1');
 await page.evaluate(id=>{
 const allAssets=[{id,type:'player',owner:'1',pos:'WR'}];
 const fixture={allAssets,players:{[id]:{name:'Fixture '+id,full_name:'Fixture '+id,position:'WR'}},teams:[{id:'1',name:'Fixture team 1'},{id:'2',name:'Fixture team 2'}]};
 Object.assign(window.state,fixture);if(typeof state!=='undefined')Object.assign(state,fixture);
 window.ensureMaster=()=>allAssets.map(x=>({x}));window.playerName=id=>'Fixture '+id;window.teamName=id=>'Fixture team '+id;window.groupPos=()=> 'WR';window.tradeValueNormalizationV139={playerValue:()=>1000};
 window.valueHistoryV331.openPlayer(id);
 },player);
 const panel=page.locator('#vhContent details[data-vh-butterfly-kind="player"]');
 await panel.locator('summary').waitFor();assert.equal(reads,before);
 await panel.locator('summary').click();
 const nested=panel.locator('details[data-vh-butterfly-kind="trade"]').first();
 await nested.locator('summary').click();
 await nested.getByText('Net starter points: unavailable',{exact:false}).first().waitFor();
 assert.equal(reads,before+2);
 await page.locator('.tabs button[data-tab="tradeHistory"]').evaluate(el=>el.click());
 const trade=page.locator('#tradeHistoryContent details[data-vh-butterfly-kind="trade"]').first();
 await trade.locator('summary').click();
 await trade.getByText('Net starter points: unavailable',{exact:false}).first().waitFor();
 assert.equal(reads,before+3);
 assert.equal(writes,0);assert.deepEqual(errors,[]);
 await ctx.close();
 }
 console.log(JSON.stringify({result:'BUTTERFLY_ASSEMBLED_BROWSER_PASS',views:2,reads,writes,blocked,fixtureApi:true,launchAllowed:false}));
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
