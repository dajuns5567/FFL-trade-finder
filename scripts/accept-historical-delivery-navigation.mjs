// Isolated browser navigation through the complete, unmodified Value History scripts.
// Controlled existing API fixtures, actual pinned historical package, no live network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {verifyHistoricalDeliveryPackage} from './verify-historical-delivery-candidate.mjs';
import {chromium} from 'playwright';
const raw=readFileSync(process.argv[2],'utf8'),receipt=verifyHistoricalDeliveryPackage(raw),data=JSON.parse(raw);
const players=data.acquisition.assets.filter(r=>r.kind==='player'&&r.pricedTransactions>0).slice(0,2).map(r=>r.assetId);
assert.equal(players.length,2);
const teams=data.acquisition.franchises.filter(r=>r.pricedTransactions>0&&r.seasonRosters.some(s=>s.season===2026)).slice(0,2).map(r=>r.seasonRosters.find(s=>s.season===2026).rosterId);
assert.equal(teams.length,2);
const paths=['value-history-v276.js','assets/idp-v114/value-history-v276.js'];
const sources=paths.map(p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'));
let downloads=0,writes=0;
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),send=(status,type,body)=>{res.writeHead(status,{'content-type':type,'cache-control':'no-store'});res.end(body);};
 if(req.method!=='GET'){writes++;return send(405,'text/plain','READ ONLY');}
 if(u.pathname==='/')return send(200,'text/html','<!doctype html><meta charset="utf-8"><nav class="tabs"></nav><main></main>');
 if(u.pathname==='/candidate.js')return send(200,'text/javascript',sources[Number(u.searchParams.get('copy'))]||'');
 if(u.pathname==='/data/historical-delivery-candidate.json'){downloads++;return setTimeout(()=>send(200,'application/json',raw),400);}
 if(u.pathname==='/.netlify/functions/value-history'){
  let body={};
  if(u.searchParams.has('trades'))body={trades:[],live_trade_feed:{state:'current'}};
  else if(u.searchParams.has('team_net'))body={points:[],player_count:1};
  else if(u.searchParams.has('market'))body={market:{marketRows:[],periods:{},latest:null}};
  else if(u.searchParams.has('player_id'))body={points:[],scoring_milestones:{}};
  return send(200,'application/json',JSON.stringify(body));
 }
 if(u.pathname==='/.netlify/functions/league-hub')return send(200,'application/json',JSON.stringify({records:[],awards:[]}));
 return send(404,'text/plain','fixture unavailable');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const [copy,path] of paths.entries()){
  const ctx=await browser.newContext({viewport:copy?{width:390,height:844}:{width:1280,height:900},serviceWorkers:'block'});
  await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
  await page.goto(origin);
  await page.evaluate(({players,teams})=>{
   const allAssets=players.map((id,i)=>({id,type:'player',owner:teams[i],pos:'WR'}));
   window.state={allAssets,players:Object.fromEntries(players.map(id=>[id,{name:'Fixture '+id,position:'WR'}])),teams:teams.map(id=>({id,name:'Fixture team '+id}))};
   window.ensureMaster=()=>allAssets.map(x=>({x}));
   window.playerName=id=>'Fixture '+id;window.teamName=id=>'Fixture team '+id;window.groupPos=()=> 'WR';
   window.tradeValueNormalizationV139={playerValue:()=>1000};
   window.__FFL_ENABLE_HISTORICAL_DELIVERY_CANDIDATE__=true;
  },{players,teams});
  const before=downloads;
  await page.addScriptTag({url:origin+'/candidate.js?copy='+copy});
  await page.waitForFunction(()=>typeof window.valueHistoryV331?.openPlayer==='function');
  assert.equal(downloads,before,'Unexpected startup historical download');
  await page.evaluate(ids=>{window.valueHistoryV331.openPlayer(ids[0]);window.valueHistoryV331.openPlayer(ids[1]);},players);
  await page.locator('#vhContent h2').filter({hasText:'Fixture '+players[1]}).waitFor({timeout:10000});
  await page.locator('#vhContent summary').filter({hasText:'Lifetime trade prices'}).waitFor({timeout:10000});
  assert.equal(downloads,before+1);
  await page.evaluate(id=>window.valueHistoryV331.openPlayer(id),players[0]);
  await page.locator('#vhContent h2').filter({hasText:'Fixture '+players[0]}).waitFor({timeout:10000});
  await page.locator('#vhContent summary').filter({hasText:'Lifetime trade prices'}).waitFor();
  assert.equal(downloads,before+1);
  await page.evaluate(id=>window.openValueHistoryTeamV458(id),teams[0]);
  await page.locator('#vhTrackedTeam summary').filter({hasText:'Franchise acquisition costs'}).waitFor({timeout:10000});
  await page.locator('[data-vh-team-select]').selectOption(teams[1]);
  await page.waitForFunction(id=>document.querySelector('[data-vh-team-select]')?.value===id&&document.querySelector('#vhTrackedTeam .vh-net-head')?.textContent.includes('Fixture team '+id),teams[1]);
  assert.equal(downloads,before+1);
  assert.equal(writes,0);
  assert.deepEqual(errors,[],path+' browser errors');
  await ctx.close();
 }
 console.log(JSON.stringify({verdict:'HISTORICAL_DELIVERY_NAVIGATION_CANDIDATE_PASS',...receipt,views:2,downloads,writes,deployments:0,fixtureApi:true}));
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
