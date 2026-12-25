// Actual production, never a reconstructed local page. No durable archive writes.
import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
const origin='https://ffl-trade-finder.netlify.app',reports=[];
const safePost=['/api/update','/.netlify/functions/update','/api/picks','/.netlify/functions/picks'];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
await mkdir('.tmp/full-production-freshness',{recursive:true});
for(const [mode,engine,options] of [['desktop',chromium,{viewport:{width:1440,height:900}}],['iphone',webkit,devices['iPhone 13']]]){
 const browser=await engine.launch();
 try{
  const context=await browser.newContext({...options,serviceWorkers:'block'});
  await context.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url()),method=req.method();
   // Only the existing bounded public refresh endpoints need POST.
   return ['GET','HEAD','OPTIONS'].includes(method)||(method==='POST'&&u.origin===origin&&safePost.includes(u.pathname))?route.continue():route.abort();
  });
  const page=await context.newPage(),errors=[],responses=[],checks=[];
  page.setDefaultTimeout(45000);
  page.on('pageerror',e=>errors.push(String(e.message).slice(0,500)));
  page.on('response',res=>{
   const u=new URL(res.url());
   if(u.origin===origin&&(u.pathname.startsWith('/.netlify/functions/')||u.pathname.startsWith('/api/')||u.pathname.startsWith('/sleeper-data/')))responses.push({path:u.pathname,query:u.search.slice(0,160),status:res.status()});
  });
  const record=async(name,fn)=>{
   try{const detail=await fn();const row={mode,name,ok:true,detail};checks.push(row);console.log('SITE_FRESHNESS_CHECK '+JSON.stringify(row))}
   catch(e){const row={mode,name,ok:false,error:String(e.message).slice(0,800)};checks.push(row);console.log('SITE_FRESHNESS_CHECK '+JSON.stringify(row))}
  };
  const nav=async(tab,action)=>{
   const b=page.locator('.tabs button[data-tab="'+tab+'"]').first();
   await b.click();
   if(action)await page.locator('#fleecedHeaderDropdown.open [data-fleeced-header-action="'+action+'"]').click();
   await page.locator('#'+tab).waitFor({state:'visible'});
  };
  const wait=async sel=>page.locator(sel).first().waitFor({state:'visible',timeout:90000});
  const rootInfo=async root=>page.locator('#'+root).evaluate(el=>{
   const shown=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
   const text=el.innerText||'';
   return {title:[...el.querySelectorAll('h2,h3,h4')].filter(shown).map(x=>x.innerText).slice(0,15),chars:text.length,excerpt:text.replace(/\s+/g,' ').slice(0,1300),warnings:[...el.querySelectorAll('.notice,.empty,.vh-empty,.lh-empty')].filter(shown).map(x=>x.innerText).filter(x=>/fail|unavailable|loading|stale|waiting/i.test(x)).slice(0,10),weekLabels:[...new Set(text.match(/\b(?:Week|WEEK)\s+\d{1,2}\b/g)||[])].slice(0,20),buttons:[...el.querySelectorAll('button')].filter(shown).length};
  });
  const ready=()=>page.waitForFunction(()=>{window.fllStateBridgeV141?.syncState?.();return window.state?.sleeperHistory?.complete&&window.__fllConsensusRefresh?.complete&&window.__fllValueRefresh?.inFlight===false&&window.modeledPlayerValuesV319?.ready&&window.valueHistoryV331?.currentRows?.().length>=700},null,{timeout:180000});
  const canonical=()=>page.evaluate(()=>{
   const vh=window.valueHistoryV331,rows=vh.currentRows(),h=window.state.sleeperHistory;
   return {rows,week:h.completedWeek,season:h.currentSeason,generatedAt:h.generatedAt,marker:window.fflIdpScoringModelV94,consensus:window.__fllConsensusRefresh,health:window.valueHistoryV108EvidenceHealth?.(),picks:vh.currentPickRows(),teams:vh.currentTeamRows()};
  });
  const res=await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:120000});
  assert(res?.ok(),'Production loader unavailable');
  await ready();
  const baseline=await canonical(),byId=new Map(baseline.rows.map(r=>[String(r.id),r]));
  const targetIds=['11667','10905'];
  console.log('SITE_FRESHNESS_BASELINE '+JSON.stringify({mode,week:baseline.week,season:baseline.season,generatedAt:baseline.generatedAt,marker:baseline.marker,consensus:baseline.consensus,health:baseline.health,players:baseline.rows.length,picks:baseline.picks.length,teams:baseline.teams.length,targets:baseline.rows.filter(r=>targetIds.includes(String(r.id)))}));
  await record('Canonical complete sources and V108 evidence',async()=>{assert.equal(baseline.marker,'research-legacy-five-game-fixed-v1');assert.equal(baseline.consensus.successful,7);assert.equal(baseline.health.applied+baseline.health.noPrior,baseline.health.eligible);assert.equal(baseline.health.missingEvidence+baseline.health.rawParityFailures+baseline.health.invalidPrior,0);return{players:baseline.rows.length,consensus:baseline.consensus.successful}});
  await record('All canonical consumer values and ranks',async()=>page.evaluate(()=>{
   const vh=window.valueHistoryV331,rows=vh.currentRows(),tv=window.tradeValueNormalizationV139,failures=[];
   for(const r of rows){const a={type:'player',id:r.id},actual=[tv.playerValue(a),tv.canonicalValue(a),window.baseValue(a),window.packageValue([a]),vh.currentEvaluatorValue(a),vh.hindsightValue(a,null),...['tradeEngine96','tradeEngine98','tradeEngine99'].filter(k=>typeof window[k]?.assetValue==='function').map(k=>window[k].assetValue(a))];if(actual.some(v=>Math.round(Number(v))!==r.value))failures.push({id:r.id,value:r.value,actual})}
   if(failures.length)throw Error('Canonical parity '+JSON.stringify(failures.slice(0,5)));
   return{players:rows.length,failures:0};
  }));
  await record('Home rankings and market movers',async()=>{await nav('home');return rootInfo('home')});
  for(const action of ['rank:ALL','rank:OFFENSE:ALL','rank:OFFENSE:QB','rank:OFFENSE:RB','rank:OFFENSE:WR','rank:OFFENSE:TE','rank:DEFENSE','rank:ROOKIES','rank:DRAFT'])await record('Player Values '+action,async()=>{
   await nav('rankings',action);await wait('#playerValuesBody');await page.waitForTimeout(450);
   const result=await page.evaluate(({action,targetIds})=>{
    const rows=window.valueHistoryV331.currentRows(),truth=new Map(rows.map(r=>[String(r.id),r])),dom=[...document.querySelectorAll('#playerValuesBody .valueRow19')];
    const number=s=>Number(String(s||'').replace(/[^0-9]/g,''));
    const mismatches=[],targets=[];
    for(const el of dom){const id=el.dataset.playerId,r=truth.get(id),meta=el.querySelector('.pv-history-meta')?.textContent||'',m=meta.match(/Value\s+([\d,]+).*?overall\s+#(\d+).*?(QB|RB|WR|TE|IDP)\s+#(\d+)/i);
      if(!r||!m||number(m[1])!==r.value||Number(m[2])!==r.overall||Number(m[4])!==r.posRank)mismatches.push({id,meta,canonical:r||null});
      if(targetIds.includes(id))targets.push({id,display:el.innerText,canonical:r});
    }
    return{rows:dom.length,assets:document.querySelectorAll('#playerValuesBody .asset').length,mismatches:mismatches.slice(0,12),mismatchCount:mismatches.length,targets,mode:document.querySelector('#playerValueFilter button:not(.secondary)')?.dataset.valueFilter};
   },{action,targetIds});
   console.log('SITE_RANKING_DOM '+JSON.stringify({mode,action,...result}));
   assert.equal(result.mismatchCount,0);assert(result.assets>0,'No visible value rows');if(action==='rank:DEFENSE'||action==='rank:ALL')assert.equal(result.targets.length,2);
   return result;
  });
  await record('Trade Finder controls and roster',async()=>{await nav('finder');const select=page.locator('#findTeam');const id=await select.locator('option').evaluateAll(xs=>xs.find(x=>x.value)?.value);assert(id);await select.selectOption(id);await page.locator('#findShop .shopCheck').first().waitFor({state:'attached'});return rootInfo('finder')});
  await record('Trade Evaluator controls',async()=>{await nav('evaluator');await wait('#evaluator select');return rootInfo('evaluator')});
  await record('Trade History completed transactions',async()=>{await nav('tradeHistory','trade-all');await wait('#tradeHistoryContent');await page.waitForFunction(()=>{const x=document.getElementById('tradeHistoryContent');return x?.textContent.trim()&&!/^Loading completed trades/i.test(x.textContent.trim())},null,{timeout:90000});return rootInfo('tradeHistory')});
  await record('Market Dashboard completed signals',async()=>{await nav('valueHistory','value:market');await wait('#vhMarketMovers');await wait('#vhMarketReversals');await page.waitForFunction(()=>{const e=document.getElementById('valueHistory');return e?.innerText.includes('Heating Up')&&e.innerText.includes('Cooling Down')&&!e.innerText.includes('Loading completed-week Fleeced signals')},null,{timeout:90000});return rootInfo('valueHistory')});
  const readTable=async sel=>{
   await wait(sel+' tbody tr');
   return page.locator(sel).evaluate(t=>{
    const truth=new Map(window.valueHistoryV331.currentRows().map(r=>[String(r.id),r])),headers=[...t.querySelectorAll('th')].map(x=>x.dataset.vhSort),rows=[...t.querySelectorAll('tbody tr')].map(tr=>({id:tr.querySelector('[data-vh-player]')?.dataset.vhPlayer,values:[...tr.querySelectorAll('td')].map(x=>x.textContent.trim())}));const valueCol=headers.indexOf('value'),rankCol=headers.indexOf('overall'),posCol=headers.indexOf('posRank'),mismatches=[];
    for(const r of rows){const v=truth.get(r.id),num=x=>Number(String(x||'').replace(/[^0-9]/g,''));if(!v||valueCol<0||rankCol<0||posCol<0||num(r.values[valueCol])!==v.value||num(r.values[rankCol])!==v.overall||num(r.values[posCol])!==v.posRank)mismatches.push({id:r.id,actual:r.values,expected:v});}
    return{headers,rows:rows.length,mismatches:mismatches.slice(0,8),mismatchCount:mismatches.length,targets:rows.filter(r=>['11667','10905'].includes(r.id))};
   });
  };
  await record('Full Market Value History current columns',async()=>{await nav('valueHistory','value:full-market');const t=await readTable('#vhMarketTable .vh-table');console.log('SITE_HISTORY_DOM '+JSON.stringify({mode,...t}));assert.equal(t.mismatchCount,0);return t});
  let teamId=null;
  const choose=async sel=>{await wait(sel);const s=page.locator(sel);const id=teamId||await s.locator('option').evaluateAll(xs=>xs.find(x=>x.value)?.value);assert(id);teamId=id;await s.selectOption(id);};
  await record('Player Value History roster current columns',async()=>{await nav('valueHistory','value:player');await choose('[data-vh-player-history-team]');const t=await readTable('#vhPlayerHistoryTeam .vh-table');assert.equal(t.mismatchCount,0);return t});
  await record('Track My Team current roster columns',async()=>{await nav('valueHistory','value:team');await choose('[data-vh-team-select]');const t=await readTable('#vhTrackedTeam .vh-table');assert.equal(t.mismatchCount,0);return t});
  await record('Dallas Turner player history current price',async()=>{await nav('valueHistory','value:player');await page.evaluate(()=>window.valueHistoryV331.openPlayer('11667'));await wait('#valueHistory .vh-profile-back');const r=await page.evaluate(()=>({current:document.querySelector('.vh-current-price-number,.vh-current .vh-big')?.textContent||null,canonical:window.valueHistoryV331.currentRows().find(r=>r.id==='11667'),text:document.getElementById('valueHistory').innerText.slice(0,900)}));assert.equal(Number(String(r.current||'').replace(/[^0-9]/g,'')),r.canonical.value);return r});
  await record('Fleeced Daily actual completed week',async()=>{await nav('leagueHub','league:daily');await wait('#leagueHubContent [data-lh-daily-week]');const r=await rootInfo('leagueHub');assert(r.weekLabels.some(x=>Number(x.match(/\d+/)?.[0])===Number(baseline.week)),'Completed week missing');return r});
  await record('Inquirer actual published article and 32 team options',async()=>{await nav('leagueHub','league:inquirer');await wait('#leagueHubContent .lh-league-overview');await wait('#leagueHubContent [data-lh-broadcast-article]');const r=await page.evaluate(()=>({heading:document.querySelector('#leagueHubContent .lh-report-title')?.innerText,article:document.querySelector('#leagueHubContent .lh-league-overview')?.innerText,options:document.querySelector('#leagueHubContent [data-lh-broadcast-article]')?.options.length}));assert.equal(r.options,33);assert(r.article?.length>200);assert(r.heading?.includes(String(baseline.week)),'Published week differs from completed week: '+r.heading);return{heading:r.heading,articleChars:r.article.length,options:r.options}});
  await record('Awards API and actual certified historical ranking',async()=>{const a=await page.evaluate(async()=>{const r=await fetch('/.netlify/functions/league-hub?award_highs=1',{cache:'no-store'});const j=await r.json();return{status:r.status,available:j.available,archive_status:j.archive_status,count:j.verified_records?.length,categories:new Set((j.verified_records||[]).map(x=>x.award_key)).size,teams:new Set((j.verified_records||[]).map(x=>x.roster_id)).size}});assert.equal(a.status,200);assert.equal(a.available,true);assert.equal(a.archive_status,'verified-canonical-records');assert(a.count>=500);assert.equal(a.categories,20);assert.equal(a.teams,32);await nav('leagueHub','league:awards');await wait('#leagueHubContent [data-lh-rankings="powerhouse"]');await page.locator('#leagueHubContent [data-lh-rankings="powerhouse"]').click();await wait('#leagueHubContent [data-lh-award-high="powerhouse"]');await page.locator('#leagueHubContent [data-lh-award-high="powerhouse"]').click();await wait('#leagueHubContent .lh-records');await page.waitForFunction(()=>{const r=document.querySelector('#leagueHubContent .lh-records');return r&&!r.querySelector('[data-lh-highs-pending]')&&!r.innerText.includes('No independently verified observations')},null,{timeout:90000});return {api:a,rendered:await rootInfo('leagueHub')}});
  for(const [name,action,selector] of [['Hall of Fleeced','league:hall','.lh-hall-page'],['Managers','league:managers','.lh-manager-grid']])await record(name,async()=>{await nav('leagueHub',action);await wait('#leagueHubContent '+selector);return rootInfo('leagueHub')});
  await record('League standings and settings',async()=>{await nav('league');return rootInfo('league')});
  await record('Methodology and consensus diagnostics',async()=>{await nav('settings');return rootInfo('settings')});
  await record('Published Inquirer and value-history API freshness',async()=>page.evaluate(async()=>{
   const get=async url=>{const r=await fetch(url,{cache:'no-store'});return {status:r.status,json:await r.json()}};
   const [index,history]=await Promise.all([get('/.netlify/functions/league-hub?broadcast_archive=1'),get('/.netlify/functions/value-history?health=1&readonly_preview=1')]);
   const reports=index.json.reports||[],latest=[...reports].sort((a,b)=>Number(a.season)-Number(b.season)||Number(a.week)-Number(b.week)).at(-1);
   const edition=latest?await get('/.netlify/functions/league-hub?broadcast_season='+latest.season+'&broadcast_week='+latest.week):null;
   return{inquirer:{status:index.status,latest,edition:edition?{status:edition.status,week:edition.json.week,teams:edition.json.teams?.length,available:edition.json.available}:null},history:{status:history.status,health:history.json}};
  }));
  const report={mode,checks,errors,responses:responses.filter(r=>r.status>=400),baseline:{week:baseline.week,consensus:baseline.consensus,marker:baseline.marker,targets:baseline.rows.filter(r=>targetIds.includes(r.id))}};
  reports.push(report);await writeFile('.tmp/full-production-freshness/'+mode+'.json',JSON.stringify(report,null,2));
  console.log('SITE_FRESHNESS_BROWSER_SUMMARY '+JSON.stringify({mode,checks:checks.length,failed:checks.filter(x=>!x.ok),errors,failedRequests:report.responses}));
  await context.close();
 }catch(e){reports.push({mode,fatal:String(e.message)});console.error('SITE_FRESHNESS_FATAL '+JSON.stringify({mode,error:String(e.message)}))}
 finally{await browser.close()}
}
await writeFile('.tmp/full-production-freshness/report.json',JSON.stringify(reports,null,2));
const failures=reports.flatMap(r=>r.fatal?[{mode:r.mode,error:r.fatal}]:r.checks.filter(c=>!c.ok));
console.log('SITE_FRESHNESS_SUMMARY '+JSON.stringify({browsers:reports.length,checks:reports.reduce((n,r)=>n+(r.checks?.length||0),0),failures}));
assert.equal(reports.length,2);assert.deepEqual(failures,[]);assert.ok(reports.every(r=>r.errors.length===0));
