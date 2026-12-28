// Assembled original application browser acceptance; real HTML, static assets and SRI.
// Controlled existing API fixtures, actual pinned historical package, no live network.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,lstatSync,realpathSync,existsSync} from 'node:fs';
import {join,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {verifyHistoricalDeliveryPackage} from './verify-historical-delivery-candidate.mjs';
import {chromium} from 'playwright';
const root=realpathSync(process.argv[2]);
assert.ok(root.startsWith(realpathSync(tmpdir())+'/ffl-historical-local-')&&root.endsWith('/candidate'),'Expected isolated assembly directory');
const raw=readFileSync(join(root,'data/historical-delivery-candidate.json'),'utf8'),receipt=verifyHistoricalDeliveryPackage(raw),data=JSON.parse(raw);
const extensionPath=join(root,'data/acquisition-production-extension.json'),extensionRaw=existsSync(extensionPath)?readFileSync(extensionPath,'utf8'):null;
const extensionReceipt=extensionRaw?(await import('./verify-acquisition-production-extension.mjs')).verifyAcquisitionProductionExtension(extensionRaw):null;
const extension=extensionRaw?JSON.parse(extensionRaw):null;
const players=data.acquisition.assets.filter(r=>r.kind==='player'&&r.pricedTransactions>0).slice(0,2).map(r=>r.assetId);
assert.equal(players.length,2);
const teams=data.acquisition.franchises.filter(r=>r.pricedTransactions>0&&r.seasonRosters.some(s=>s.season===2026)).slice(0,2).map(r=>r.seasonRosters.find(s=>s.season===2026).rosterId);
assert.equal(teams.length,2);
const html=readFileSync(join(root,'index.html'),'utf8');
const asset='assets/idp-v114/value-history-v276.js';
const integrity='sha384-'+createHash('sha384').update(readFileSync(join(root,asset))).digest('base64');
assert.ok(html.includes('integrity="'+integrity+'"')&&html.includes('ffl-local-historical-delivery'));
const inventory=new Set();
function scan(dir,prefix=''){for(const name of readdirSync(dir)){const rel=prefix+name,p=join(dir,name),st=lstatSync(p);assert.ok(!st.isSymbolicLink());if(st.isDirectory())scan(p,rel+'/');else if(st.isFile()&&/\.(?:js|css|json|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|webmanifest)$/.test(rel))inventory.add(rel);}}
scan(root);
let downloads=0,extensionDownloads=0,writes=0,blocked=0;
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),send=(status,type,body)=>{res.writeHead(status,{'content-type':type,'cache-control':'no-store'});res.end(body);};
 if(req.method!=='GET'){writes++;return send(405,'text/plain','READ ONLY');}
 if(u.pathname==='/')return send(200,'text/html',html);
 if(u.pathname==='/data/historical-delivery-candidate.json'){downloads++;return setTimeout(()=>send(200,'application/json',raw),400);}
 if(u.pathname==='/data/acquisition-production-extension.json'&&extensionRaw){extensionDownloads++;return setTimeout(()=>send(200,'application/json',extensionRaw),450);}
 if(u.pathname==='/.netlify/functions/value-history'){
  let body={};
  if(u.searchParams.has('trades'))body={trades:[],live_trade_feed:{state:'current'}};
  else if(u.searchParams.has('team_net'))body={points:[],player_count:1};
  else if(u.searchParams.has('market'))body={market:{marketRows:[],periods:{},latest:null}};
  else if(u.searchParams.has('player_id'))body={points:[],scoring_milestones:{}};
  return send(200,'application/json',JSON.stringify(body));
 }
 if(u.pathname==='/.netlify/functions/league-hub')return send(200,'application/json',JSON.stringify({records:[],awards:[]}));
 const rel=u.pathname.slice(1);if(inventory.has(rel)){const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'}[extname(rel)]||'application/octet-stream';return send(200,mime,readFileSync(join(root,rel)));}
 return send(404,'text/plain','fixture unavailable');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const copy of [0,1]){
  const ctx=await browser.newContext({viewport:copy?{width:390,height:844}:{width:1280,height:900},serviceWorkers:'block'});
  await ctx.route('**/*',r=>{if(r.request().url().startsWith(origin+'/')&&r.request().method()==='GET')return r.continue();blocked++;return r.abort();});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
  const before=downloads,beforeExtension=extensionDownloads;
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.valueHistoryV331?.openPlayer==='function');
  assert.equal(await page.locator('script[src*="/assets/idp-v114/value-history-v276.js"]').getAttribute('data-directional-verified'),'1','Actual SRI load receipt missing');
  assert.equal(await page.evaluate(()=>window.__FFL_ENABLE_HISTORICAL_DELIVERY_CANDIDATE__),true);
  assert.equal(downloads,before,'Unexpected startup historical download');
  assert.equal(extensionDownloads,beforeExtension,'Unexpected startup extension download');
  assert.equal(await page.evaluate(()=>window.__FFL_ENABLE_ACQUISITION_PRODUCTION_EXTENSION__===true),!!extension);
  await page.evaluate(({players,teams})=>{
   const allAssets=players.map((id,i)=>({id,type:'player',owner:teams[i],pos:'WR'}));
   const fixture={allAssets,players:Object.fromEntries(players.map(id=>[id,{name:'Fixture '+id,full_name:'Fixture '+id,position:'WR'}])),teams:teams.map(id=>({id,name:'Fixture team '+id}))};
   Object.assign(window.state,fixture);
   if(typeof state!=='undefined')Object.assign(state,fixture);
   window.ensureMaster=()=>allAssets.map(x=>({x}));
   window.playerName=id=>'Fixture '+id;window.teamName=id=>'Fixture team '+id;window.groupPos=()=> 'WR';
   window.tradeValueNormalizationV139={playerValue:()=>1000};
  },{players,teams});
  await page.evaluate(ids=>{window.valueHistoryV331.openPlayer(ids[0]);window.valueHistoryV331.openPlayer(ids[1]);},players);
  await page.locator('#vhContent h2').filter({hasText:'Fixture '+players[1]}).waitFor({timeout:10000});
  await page.locator('#vhContent summary').filter({hasText:'Lifetime trade prices'}).waitFor({timeout:10000});
  assert.equal(downloads,before+1);
  if(extension){
   const id=players[1],rs=extension.assets.filter(a=>a.playerId===id);assert.ok(rs.length);
   const expected=rs.reduce((n,a)=>n+a.observedStarts,0).toLocaleString('en-US');
   const panel=page.locator('#vhContent details').filter({has:page.locator('summary').filter({hasText:'Acquisition production — player'})});
   await panel.locator('summary').waitFor({timeout:10000});await panel.locator('summary').click();
   assert.equal(await panel.locator('tr').filter({has:page.locator('th',{hasText:'Observed starter appearances'})}).locator('td').innerText(),expected);
   assert.equal(extensionDownloads,beforeExtension+1);
  }
  await page.evaluate(id=>window.valueHistoryV331.openPlayer(id),players[0]);
  await page.locator('#vhContent h2').filter({hasText:'Fixture '+players[0]}).waitFor({timeout:10000});
  await page.locator('#vhContent summary').filter({hasText:'Lifetime trade prices'}).waitFor();
  assert.equal(downloads,before+1);
  await page.evaluate(id=>window.openValueHistoryTeamV458(id),teams[0]);
  await page.locator('#vhTrackedTeam summary').filter({hasText:'Franchise acquisition costs'}).waitFor({timeout:10000});
  await page.locator('[data-vh-team-select]').selectOption(teams[1]);
  try{
   const expected=data.acquisition.franchises.find(r=>r.seasonRosters.some(x=>x.season===2026&&x.rosterId===String(teams[1])));
   const production=data.production.franchises.find(r=>r.rosterId===String(teams[1]));
   assert.ok(expected&&production);
   await page.waitForFunction(({id,cost,points})=>{
    const host=document.querySelector('#vhTrackedTeam');
    const selected=host?.querySelector('.vh-team-neighbor.current b')?.textContent.trim();
    const summaries=[...host?.querySelectorAll('summary')||[]].map(e=>e.textContent.trim());
    return document.querySelector('[data-vh-team-select]')?.value===String(id)&&selected==='Fixture team '+id&&
     summaries.includes('Franchise acquisition costs — '+cost)&&summaries.includes('Franchise Legacy — '+points+' career starter pts');
   },{id:teams[1],cost:expected.allocatedAcquisitionCost.toLocaleString('en-US'),points:production.points.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})},{timeout:10000});
  }catch(error){
   console.error('ASSEMBLED_TEAM_SWITCH_DIAGNOSTIC '+JSON.stringify({viewport:copy,expected:teams[1],expectedType:typeof teams[1],errors,dom:await page.evaluate(()=>({selection:document.querySelector('[data-vh-team-select]')?.value,head:document.querySelector('#vhTrackedTeam .vh-net-head')?.textContent,content:document.querySelector('#vhTrackedTeam')?.innerText.slice(0,1800)}))}));
   throw error;
  }
  assert.equal(downloads,before+1);
  if(extension){
   const row=extension.franchises.find(r=>r.currentRosterId===String(teams[1]));assert.ok(row);
   const panel=page.locator('#vhTrackedTeam details').filter({has:page.locator('summary').filter({hasText:'Acquisition production — franchise'})});
   await panel.locator('summary').waitFor({timeout:10000});await panel.locator('summary').click();
   for(const [label,value] of [['Observed points gained',row.pointsGained],['Observed points surrendered',row.pointsSurrendered],['Observed net production',row.observedNet],['Points per 1,000 matched value',row.observedPointsPer1000]]){
    assert.equal(await panel.locator('tr').filter({has:page.locator('th',{hasText:label})}).locator('td').innerText(),value===null?'Unavailable':value.toLocaleString('en-US',{maximumFractionDigits:2}));
   }
   assert.equal(extensionDownloads,beforeExtension+1);
  }
  assert.equal(writes,0);
  assert.deepEqual(errors,[],'Assembled browser errors');
  await ctx.close();
 }
 console.log(JSON.stringify({verdict:'HISTORICAL_DELIVERY_ASSEMBLED_BROWSER_PASS',...receipt,extension:extensionReceipt,views:2,downloads,extensionDownloads,writes,blocked,deployments:0,fixtureApi:true,assembledHtml:true}));
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
