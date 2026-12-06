#!/usr/bin/env node
// Full original FLEECED browser rehearsal. No deployment, production credentials or live requests.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
const root=path.resolve(process.argv[2]||'');
assert(root&&root!=='/','Checkout directory required');
const {default:render}=await import(pathToFileURL(path.join(root,'netlify/functions/site-v29.mjs')).href);
const originalFetch=globalThis.fetch;
globalThis.fetch=()=>{throw Error('BLOCKED: server renderer attempted outbound fetch')};
let html;
try{const response=await render();assert.equal(response.status,200);html=await response.text();}
finally{globalThis.fetch=originalFetch}
assert(html.length>20000);
let denied=0,served=0;
const failedLocalAssets=[];
const servedScripts=new Set();
const mime=f=>f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':f.endsWith('.svg')?'image/svg+xml':'application/octet-stream';
const server=createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,'http://127.0.0.1');
    if(req.method!=='GET'){denied++;res.writeHead(405);res.end('READ ONLY');return}
    if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);return}
    if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/.netlify/')){denied++;res.writeHead(403);res.end('NO LIVE API');return}
    const target=path.resolve(root,'.'+decodeURIComponent(u.pathname));
    if(!target.startsWith(root+path.sep)){denied++;res.writeHead(403);res.end();return}
    if(!(await stat(target)).isFile()){res.writeHead(404);res.end();return}
    const bytes=await readFile(target);served++;
    if(target.endsWith('.js'))servedScripts.add(u.pathname);
    res.writeHead(200,{'content-type':mime(target),'cache-control':'no-store'});res.end(bytes);
  }catch{if(/\.(js|css)(\?|$)/.test(req.url||''))failedLocalAssets.push(req.url);res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='http://127.0.0.1:'+port){denied++;return route.abort('blockedbyclient')}
  if(route.request().method()!=='GET'){denied++;return route.abort('blockedbyclient')}
  return route.continue();
 });
 const page=await context.newPage();
 const failedResponses=[],pageErrors=[];
 page.on('pageerror',error=>pageErrors.push(String(error.stack||error)));
 page.on('response',response=>{if(response.status()>=400&&/\.(js|css)(\?|$)/.test(response.url()))failedResponses.push({status:response.status(),url:new URL(response.url()).pathname})});
 await page.goto('http://127.0.0.1:'+port+'/',{waitUntil:'domcontentloaded',timeout:30000});
 await page.waitForTimeout(2500);
 const title=await page.title();
 const body=await page.locator('body').innerText();
 assert(body.includes('Fleeced!')||body.includes('FLEECED'),'Rendered application branding missing from browser DOM');
 assert(body.toLowerCase().includes('trade'),'Trade Finder not present in browser');
 const scripts=await page.locator('script[src]').count();
 assert(scripts>=10,'Original application script graph missing from HTML');
 assert(servedScripts.size>=10,'Original application JavaScript files were not actually served');
 assert.deepEqual(failedLocalAssets,[],'Missing local asset requests');
 assert.deepEqual(failedResponses,[],'Browser received broken JS/CSS assets');
 const functional=await page.evaluate(()=>({
  tradeMode:!!document.querySelector('#findMode'),
  tradeIntent:!!document.querySelector('#tradeTier94'),
  visibleInputs:document.querySelectorAll('input,select,button').length,
  deferredBoot:typeof window.__fllDeferredBoot==='function',
  sectionRelease:window.__section1Release||null,
  scriptRuntimeReady:document.readyState
 }));
 assert(functional.tradeMode,'Trade Finder mode selector missing from DOM');
 assert(functional.tradeIntent,'Trade construction intent selector missing from DOM');
 assert(functional.visibleInputs>=10,'Trade Finder has insufficient interactive controls');
 assert(functional.deferredBoot,'FLEECED deferred application boot was not installed');
 const intentCheck=await page.evaluate(()=>{
  const selector=document.querySelector('#tradeTier94');
  const hidden=!selector?.getClientRects().length;
  if(!selector)throw Error('Trade intent selector missing');
  if(![...selector.options].some(o=>o.value==='up'))throw Error('Tier-up intent unavailable');
  selector.value='up';
  selector.dispatchEvent(new Event('change',{bubbles:true}));
  return {value:selector.value,hidden,change_dispatched:true};
 });
 assert.equal(intentCheck.value,'up','Tier-up selection did not persist');
 // This is a DOM-event contract test; do not claim a real visible user interaction
 // when the app requires offline-blocked data/API initialization to reveal its controls.
 const valuation=await page.evaluate(()=>{
  const normalize=window.tradeValueNormalizationV139;
  if(!normalize||typeof normalize.playerValueForRank!=='function'||typeof normalize.canonicalPackageValue!=='function')return null;
  const ranks=[1,2,25,100,325,326,500,907];
  const values=ranks.map(r=>normalize.playerValueForRank(r,907));
  return {ranks,values,package_empty:normalize.canonicalPackageValue([]),release:window.__tradeValueNormalization||null};
 });
 assert(valuation,'Canonical V139 valuation module not initialized');
 assert.equal(valuation.values[0],9999,'Rank-one canonical value changed');
 assert.equal(valuation.values[4],1825,'Rank-325 canonical value changed');
 assert.equal(valuation.values.at(-1),120,'Rank-907 canonical floor changed');
 assert(valuation.values.every((v,i,a)=>Number.isFinite(v)&&v>=120&&v<=9999&&(i===0||v<=a[i-1])),'Canonical valuation must be finite and monotone');
 assert.equal(valuation.package_empty,0,'Empty canonical package must value at zero');

 const packageCheck=await page.evaluate(()=>{
  const api=window.tradeValueNormalizationV139;
  const original=window.playerRankValue;
  try{
   const ranks=new Map([['rank1',1],['rank25',25],['rank325',325]]);
   window.playerRankValue=a=>({rank:ranks.get(a?.id)||907});
   const assets=['rank1','rank25','rank325'].map(id=>({id,type:'player'}));
   const individual=assets.map(a=>api.canonicalValue(a));
   const together=api.canonicalPackageValue(assets);
   const reversed=api.canonicalPackageValue([...assets].reverse());
   const duplicate=api.canonicalPackageValue([assets[1],assets[1]]);
   return {individual,together,reversed,duplicate};
  }finally{window.playerRankValue=original}
 });
 assert.deepEqual(packageCheck.individual.length,3);
 assert.equal(packageCheck.individual[0],9999,'Synthetic rank-one player value changed');
 assert.equal(packageCheck.individual[2],1825,'Synthetic rank-325 player value changed');
 assert.equal(packageCheck.together,packageCheck.individual.reduce((a,b)=>a+b,0),'Canonical trade package is not sum of player values');
 assert.equal(packageCheck.reversed,packageCheck.together,'Reversing trade assets changed package value');
 assert.equal(packageCheck.duplicate,packageCheck.individual[1]*2,'Repeated asset calculation not additive');

 const recommendationFixture=await page.evaluate(()=>{
  const finder=window.tradeFinderV168;
  const normalizer=window.tradeValueNormalizationV139;
  if(!finder||typeof finder.blankGivePackages!=='function'||typeof finder.packageShape!=='function')return null;
  const oldState=window.state;
  const oldRank=window.playerRankValue;
  const players=Array.from({length:10},(_,i)=>({id:'fixture-player-'+i,type:'player',owner:i<6?1:2,name:'Fixture '+i}));
  const picks=Array.from({length:4},(_,i)=>({id:'fixture-pick-'+i,type:'pick',owner:i<2?1:2,season:2027,round:1,original_owner:i+1}));
  try{
   window.state={...(oldState||{}),allAssets:[...players,...picks],teams:[{id:1},{id:2}]};
   window.playerRankValue=a=>({rank:players.findIndex(p=>p.id===a.id)+1||1});
   const packages=finder.blankGivePackages(1);
   const shapes=packages.map(pkg=>finder.packageShape(pkg));
   return {
    count:packages.length,
    max:finder.MAX_RESULTS,
    all_owned:packages.every(pkg=>pkg.every(a=>Number(a.owner)===1)),
    distinct_packages:new Set(packages.map(pkg=>pkg.map(a=>a.id).sort().join('|'))).size,
    nonempty:packages.every(pkg=>pkg.length>=1&&pkg.length<=3),
    contains_single:packages.some(pkg=>pkg.length===1),
    contains_multi:packages.some(pkg=>pkg.length>1),
    shapes:[...new Set(shapes)].sort(),
    finite_values:packages.every(pkg=>Number.isFinite(normalizer.canonicalPackageValue(pkg)))
   };
  }finally{window.state=oldState;window.playerRankValue=oldRank}
 });
 assert(recommendationFixture,'Production Trade Finder package-generator API missing');
 assert(recommendationFixture.count>0,'Trade Finder failed to generate candidate outgoing packages');
 assert(recommendationFixture.count<=80,'Trade Finder outgoing candidate cap exceeded');
 assert(recommendationFixture.all_owned,'Trade Finder offered an asset not owned by the selected team');
 assert.equal(recommendationFixture.distinct_packages,recommendationFixture.count,'Trade Finder generated duplicate asset packages');
 assert(recommendationFixture.nonempty&&recommendationFixture.contains_single&&recommendationFixture.contains_multi,'Trade Finder package shape diversity or size invalid');
 assert(recommendationFixture.finite_values,'Trade Finder candidate package valuation not finite');
 const fullRecommendation=await page.evaluate(async()=>{
  const finder=window.tradeFinderV168,api=window.tradeValueNormalizationV139;
  const oldState=window.state,oldRank=window.playerRankValue,oldFair=window.section1V130?.fair;
  const teamSelect=document.querySelector('#findTeam'),mode=document.querySelector('#tradeTier94'),style=document.querySelector('#findMode');
  if(!finder?.generateAsync||!teamSelect||!mode)return {unsupported:true};
  const oldTeam=teamSelect.value,oldMode=mode.value,oldStyle=style?.value;
  const players=Array.from({length:8},(_,i)=>({id:'recommend-player-'+i,type:'player',owner:i<4?1:2,name:'Rehearsal Player '+i}));
  try{
   window.state={...(oldState||{}),allAssets:players,teams:[{id:1},{id:2}]};
   window.playerRankValue=a=>({rank:players.findIndex(p=>p.id===a.id)+1});
   window.section1V130=window.section1V130||{};
   window.section1V130.fair=(give,recv)=>{
     const av=xs=>api.canonicalPackageValue(xs);
     const a=av(give),b=av(recv);
     return {rejected:false,score:85,edgeEffective:b-a,edgeRaw:b-a,aRaw:a,bRaw:b,aAdj:0,bAdj:0,aEffective:a,bEffective:b};
   };
   if(![...teamSelect.options].some(o=>o.value==='1'))teamSelect.add(new Option('Rehearsal Team 1','1'));
   teamSelect.value='1';
   mode.value='neutral';
   if(style)style.value='balanced';
   const rows=await finder.generateAsync(0);
   return {unsupported:false,count:rows.length,validOwners:rows.every(row=>row.me===1&&row.other===2&&row.give.every(a=>a.owner===1)&&row.recv.every(a=>a.owner===2)),nonempty:rows.every(row=>row.give.length>0&&row.recv.length>0),finite:rows.every(row=>Number.isFinite(row.f?.score)&&Number.isFinite(row.recommend)&&Number.isFinite(row.f?.aRaw)&&Number.isFinite(row.f?.bRaw)),sample:rows.slice(0,2).map(row=>({give:row.give.map(a=>a.id),receive:row.recv.map(a=>a.id),score:row.f.score}))};
  }finally{
   window.state=oldState;window.playerRankValue=oldRank;
   if(window.section1V130){if(oldFair===undefined)delete window.section1V130.fair;else window.section1V130.fair=oldFair}
   teamSelect.value=oldTeam;mode.value=oldMode;if(style)style.value=oldStyle;
  }
 });
 assert.equal(fullRecommendation.unsupported,false,'Trade Finder full recommendation entrypoint missing');
 assert(fullRecommendation.count>0,'No complete recommendations generated from controlled rosters and fairness contract');
 assert(fullRecommendation.validOwners,'Recommendation crossed asset or partner ownership boundaries');
 assert(fullRecommendation.nonempty&&fullRecommendation.finite,'Recommendation missing packages or finite fairness metrics');

 // Optional regression for the trade-history identity repair. The actual
 // application renders controlled historical fixtures, not live API data.
 // Values are synthetic solely to exercise the existing analysis UI.
 if(process.argv.includes('--draft-lineage')){
  const fixtures=[
   {id:'1244091805729824768',created:'2025-06-01T12:00:00Z',season:2025,roster_ids:['13','14'],team_names:{'13':'Denver Doncos','14':'Roster 14'},sides:[
    {roster_id:'13',player_ids:[],picks:[{season:2025,round:1,original_roster_id:'14',drafted_player_id:'12504',draft_slot:9,pick_no:9,drafted_by_roster_id:'13',drafted_by_team_name:'Denver Doncos',received_by_roster_id:'13'}],then_picks:[{id:'pick-2025-1-14',value:4000}],then_players:[]},
    {roster_id:'14',player_ids:['2216'],picks:[],then_players:[{id:'2216',value:4000}],then_picks:[]}]},
   {id:'1245775460558708736',created:'2025-06-06T12:00:00Z',season:2025,roster_ids:['2','14'],team_names:{'2':'Miami Dolphins','14':'Roster 14'},sides:[
    {roster_id:'2',player_ids:[],picks:[{season:2025,round:3,original_roster_id:'14',drafted_player_id:'12641',draft_slot:9,pick_no:73,drafted_by_roster_id:'2',drafted_by_team_name:'Miami Dolphins',received_by_roster_id:'2'}],then_picks:[{id:'pick-2025-3-14',value:1000}],then_players:[]},
    {roster_id:'14',player_ids:['5086'],picks:[],then_players:[{id:'5086',value:1000}],then_picks:[]}]},
   {id:'1384371029907890176',created:'2026-07-19T12:00:00Z',season:2026,roster_ids:['7','9'],team_names:{'7':'Cleveland Browns','9':'Houston Texans'},sides:[
    {roster_id:'7',player_ids:[],picks:[{season:2026,round:3,original_roster_id:'6',drafted_player_id:'13504',draft_slot:29,pick_no:93,drafted_by_roster_id:'9',drafted_by_team_name:'Houston Texans',received_by_roster_id:'7',settlement_status:'post_draft_no_player_transfer'}],then_picks:[{id:'pick-2026-3-6',value:1000}],then_players:[]},
    {roster_id:'9',player_ids:[],picks:[{season:2028,round:3,original_roster_id:'7',received_by_roster_id:'9'}],then_picks:[{id:'pick-2028-3-7',value:1000}],then_players:[]}]}];
  const tradePayload={trades:fixtures,live_trade_feed:{state:'current'}};
  await page.route('**/.netlify/functions/value-history?**',route=>{
   const url=new URL(route.request().url());
   if(url.origin==='http://127.0.0.1:'+port&&route.request().method()==='GET'&&url.searchParams.get('trades')==='1')return route.fulfill({json:tradePayload});
   return route.fallback();
  });
  await page.evaluate(fixtures=>{
   const players={'12504':{full_name:'Kaleb Johnson',position:'RB',team:'PIT'},'12641':{full_name:'Jaylin Lane',position:'WR',team:'WAS'},'13504':{full_name:'Darrell Jackson',position:'DL'},'2216':{full_name:'Mike Evans',position:'WR'},'5086':{full_name:'Fixture counterparty',position:'RB'}};
   for(const p of Object.values(players))p.fantasy_positions=[p.position];
   state.players={...state.players,...players};
   state.teams=[{id:13,name:'Denver Doncos'},{id:14,name:'Roster 14'},{id:2,name:'Miami Dolphins'},{id:7,name:'Cleveland Browns'},{id:9,name:'Houston Texans'},{id:6,name:'Roster 6'}];
   state.allAssets=Object.keys(players).map(id=>({id,type:'player',owner:2,name:players[id].full_name}));
   state.allAssets.push({id:'pick-2028-3-7',type:'pick',season:2028,round:3,original_owner:7,owner:9});
   const real=window.tradeValueNormalizationV130;
   window.tradeValueNormalizationV130={...real,canonicalValue:a=>a?.type==='pick'?1000:2000};
   window.primeTradeHistoryCacheV515({trades:fixtures,live_trade_feed:{state:'current'}});
  },fixtures);
  const tab=page.locator('.tabs button[data-tab="tradeHistory"]');
  await tab.click({timeout:15000});
  // A trusted header click opens its dropdown, not the underlying tab.
  // Select the actual All Trade History menu action as a user would.
  await page.locator('#fleecedHeaderDropdown [data-fleeced-header-action="trade-all"]').click({timeout:15000});
  await page.waitForFunction(()=>document.getElementById('tradeHistory')&&!document.getElementById('tradeHistory').hidden);
  // Re-prime after navigation, then exercise the actual public render path.
  // Startup API checks and tab handlers must not race the offline fixture.
  await page.evaluate(payload=>{
   if(!window.primeTradeHistoryCacheV515(payload))throw Error('Trade History fixture rejected');
   window.openTradeHistoryTeamV455('');
  },tradePayload);
  console.log('TRADE_BROWSER_START '+JSON.stringify(await page.evaluate(()=>({hidden:document.getElementById('tradeHistory')?.hidden,display:getComputedStyle(document.getElementById('tradeHistory')).display,content:document.getElementById('tradeHistoryContent')?.innerText.slice(0,1800),cards:document.querySelectorAll('[data-vh-trade-card-id]').length}))));
  const checks=[
   {id:fixtures[0].id,player:'Kaleb Johnson',slot:'2025 1.09',team:'Denver Doncos'},
   {id:fixtures[1].id,player:'Jaylin Lane',slot:'2025 3.09',team:'Miami Dolphins'},
   {id:fixtures[2].id,player:'Darrell Jackson',slot:'2026 3.29',team:'Houston Texans',different:true}];
  const results=[];
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
   await page.setViewportSize(viewport);
   for(const c of checks){
    const card=page.locator('[data-vh-trade-card-id="'+c.id+'"]');
    try{await card.waitFor({state:'visible',timeout:15000});}catch(error){
     console.error('TRADE_BROWSER_FAILURE '+JSON.stringify({id:c.id,viewport,pageErrors,dom:await page.evaluate(()=>({hidden:document.getElementById('tradeHistory')?.hidden,display:getComputedStyle(document.getElementById('tradeHistory')).display,content:document.getElementById('tradeHistoryContent')?.innerText.slice(0,4000),cards:[...document.querySelectorAll('[data-vh-trade-card-id]')].map(el=>({id:el.dataset.vhTradeCardId,rects:el.getClientRects().length}))}))}));
     throw error;
    }
    const verify=async(loc,section)=>{
     const content=await loc.innerText({timeout:15000});
     assert(content.includes(c.player)&&content.includes(c.slot)&&content.includes('Drafted by '+c.team),section+' incorrect draft identity: '+content);
     if(c.different)assert(content.includes('Different from pick recipient')&&content.includes('No player transfer in this trade'),section+' conflated selecting roster with trade recipient or credited a player not transferred');
     if(c.id===fixtures[0].id)assert(!content.includes('Tre Harris'),'Old incorrect Evans identity returned');
    };
    await verify(card.locator('.vh-compact-trade'),'compact trade');
    const hindsight=card.locator('[data-vh-trade-toggle="hindsight"]'),original=card.locator('[data-vh-trade-toggle="original"]');
    await hindsight.click();
    await verify(card.locator('.vh-hindsight'),'Hindsight');
    if(c.different)assert.equal(await card.locator('.vh-hindsight .vh-result-board').count(),0,'used pick without player transfer cannot have an inferred Hindsight grade');
    await original.click();
    await verify(card.locator('.vh-history-section').filter({hasText:'Original Trade Analysis'}),'Original Trade Analysis');
    await verify(card.locator('.vh-history-section').filter({hasText:'Historical value comparison'}),'Historical value comparison');
    await original.click();await hindsight.click();
    results.push({width:viewport.width,id:c.id,sections:4});
   }
  }
  console.log('TRADE_LINEAGE_BROWSER_ACCEPTANCE '+JSON.stringify({checks:results,fixtureValuesOnly:true,liveApiWrites:0}));
 }
 const result={browser:'chromium',functional,trade_intent_dom_event:intentCheck,valuation,packageCheck,recommendationFixture,fullRecommendation,root_rendered:true,body_length:body.length,script_tags:scripts,served_js_files:servedScripts.size,failed_js_css:failedResponses.length,local_asset_requests:served,external_or_write_requests_denied:denied,html_bytes:Buffer.byteLength(html),publishers_executed:0,production_credentials_used:false};
 console.log('FULL FLEECED BROWSER REHEARSAL PASS '+JSON.stringify(result));
 await context.close();
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
