import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {V103_MODEL,validV103EvidenceHealth} from './idp-v103-release-contract.mjs';
const origin='https://animated-dasik-3de74a.netlify.app';
const expected={'valuation-idp-v25-perf.js':'2638bdf08bcf6dc13c6e536f5cd4b01f7ff6984e','sleeper-history-client-v22.js':'72623117bd5dede550a70c7c9d1c2466ff7d94f0','value-history-v276.js':'623edaf0995ebece76d258e7ec5c028f550a3d51'};
for(const [file,sha] of Object.entries(expected)){
 const res=await fetch(origin+'/'+file+'?v103_readback='+Date.now(),{cache:'no-store'});
 assert.equal(res.status,200,file);
 const bytes=Buffer.from(await res.arrayBuffer());
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,file);
}
const res=await fetch(origin+'/?v103_readback='+Date.now());
assert.equal(res.status,200);
assert.equal(res.headers.get('x-content-type-options'),'nosniff');
assert.equal(res.headers.get('x-frame-options'),'DENY');
assert.match(res.headers.get('content-security-policy')||'',/frame-ancestors 'none'/);
assert.match(res.headers.get('x-robots-tag')||'',/noindex/);
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({serviceWorkers:'block'});
 const blocked=[],errors=[];
 await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url()),method=req.method();
   if(['GET','HEAD','OPTIONS'].includes(method)||method==='POST'&&u.origin===origin&&['/api/update','/api/picks','/.netlify/functions/update','/.netlify/functions/picks'].includes(u.pathname))return route.continue();
   blocked.push({method,path:u.pathname});return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:false,read_only:true})});
 });
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(String(e.message)));
 const response=await page.goto(origin+'/?v103_readback='+Date.now(),{waitUntil:'domcontentloaded',timeout:120000});
 assert.ok(response?.ok());
    await page.waitForFunction(()=>{
      try{window.fllStateBridgeV141?.syncState?.()}catch{}
      const players=window.state?.players||{};
      const sleeper=window.state?.sleeperHistory;
      const consensus=window.__fllConsensusRefresh;
      const refresh=window.__fllValueRefresh;
      const modeled=window.modeledPlayerValuesV319;
      const vh=window.valueHistoryV331;
      const status=String(document.getElementById('updateStatus')?.textContent||'').toLowerCase();
      const busy=/loading|updating|refreshing/.test(status);
      return Object.keys(players).length>=700&&sleeper?.complete===true&&consensus?.complete===true&&consensus?.ok===true&&Number(consensus?.successful)>=7&&refresh?.inFlight===false&&refresh?.phase==='complete'&&modeled?.ready===true&&!busy&&typeof vh?.currentRows==='function';
    },null,{timeout:240000});

  const captureCurrent=()=>page.evaluate(async()=>{
    const verifiedModel=typeof window.verifyValueHistoryModelV95==='function'
      ?await window.verifyValueHistoryModelV95():null;
    const vh=window.valueHistoryV331;
    const rows=vh.currentRows();
    let picks=[];let teams=[];
    try{picks=typeof vh.currentPickRows==='function'?vh.currentPickRows():[]}catch{}
    try{teams=typeof vh.currentTeamRows==='function'?vh.currentTeamRows(rows):[]}catch{}
    const canonical=window.tradeValueNormalizationV139||window.tradeValueNormalizationV130||{};
    // The old fixed valuation_contract tag was identical through many
    // revisions. Capture the exact publisher-input fingerprints and runner
    // commit so future jumps can be traced without guessing a player's rank.
    const sourceManifest=Object.entries(window.state?.rankings||{}).map(([name,src])=>{
      const data=src?.data||{},keys=Object.keys(data).sort();
      let h=2166136261;
      for(const key of keys){
        const chunk=key+':'+JSON.stringify(data[key])+'|';
        for(let i=0;i<chunk.length;i++){h^=chunk.charCodeAt(i);h=Math.imul(h,16777619)}
      }
      return{name,count:Number(src?.playerCount)||keys.length,hash:(h>>>0).toString(36)};
    }).sort((a,b)=>a.name.localeCompare(b.name));
    // Compare the Player Values display, Finder, Evaluator, package math and
    // archived Value History against ONE live canonical V319 model.
    // Never invent missing prices or silently suppress a disagreement.
    const valueParityMismatches=[],compare=(id,consumer,actual,expected)=>{
      const n=Number(actual);
      if(!Number.isFinite(n)||Math.round(n)!==expected)
        valueParityMismatches.push({id:String(id),consumer,actual:Number.isFinite(n)?n:null,canonical:expected});
    };
    const modeled=window.modeledPlayerValuesV319,snapshot=modeled?.snapshot?.();
    const engineNames=['tradeEngine96','tradeEngine98','tradeEngine99'];
    const engines=engineNames.filter(name=>typeof window[name]?.assetValue==='function');
    const canPlayerValues=typeof window.playerValuesV139?.homeTopPlayers==='function';
    const canFinderEvaluator=typeof window.section1V130?.fair==='function';
    const canHindsight=typeof vh?.currentEvaluatorValue==='function'&&typeof vh?.hindsightValue==='function';
    const consumerReady=!!(modeled?.ready&&snapshot instanceof Map&&
      typeof canonical.playerValue==='function'&&typeof canonical.canonicalValue==='function'&&
      typeof window.baseValue==='function'&&typeof window.packageValue==='function'&&
      engines.length>=1&&canPlayerValues&&canFinderEvaluator&&canHindsight);
    const rankIds=new Set(rows.map(r=>String(r.id)));
    for(const r of rows){
      const asset={type:'player',id:String(r.id)},expected=Number(r.value);
      compare(r.id,'normalization.playerValue',canonical.playerValue?.(asset),expected);
      compare(r.id,'normalization.canonicalValue',canonical.canonicalValue?.(asset),expected);
      compare(r.id,'global.baseValue',window.baseValue?.(asset),expected);
      compare(r.id,'global.packageValue',window.packageValue?.([asset]),expected);
      compare(r.id,'modeled.snapshot',snapshot?.get(String(r.id)),expected);
      compare(r.id,'tradeHistory.hindsight',vh?.hindsightValue?.(asset,null),expected);
      compare(r.id,'tradeHistory.currentEvaluator',vh?.currentEvaluatorValue?.(asset),expected);
      for(const name of engines)compare(r.id,name,window[name].assetValue(asset),expected);
      if(valueParityMismatches.length>=30)break;
    }
    const topRows=canPlayerValues?window.playerValuesV139.homeTopPlayers(10):[];
    const historyById=new Map(rows.map(r=>[String(r.id),r]));
    for(const r of topRows){
      const truth=historyById.get(String(r.id));
      if(!truth){valueParityMismatches.push({id:String(r.id),consumer:'playerValues.homeTopPlayers',error:'missing history rank'});continue}
      compare(r.id,'playerValues.homeTopPlayers',r.value,truth.value);
      compare(r.id,'playerValues.overallRank',r.rank,truth.overall);
      compare(r.id,'playerValues.posRank',r.posRank,truth.posRank);
    }
    if(!topRows.length)valueParityMismatches.push({consumer:'playerValues.homeTopPlayers',error:'no visible ranked players'});
    const uniqueAssets=(window.state?.allAssets||[]).filter(a=>a?.type==='player'&&rankIds.has(String(a.id)));
    const sample=uniqueAssets.slice(0,10);
    if(sample.length>=2){
      const expected=sample.reduce((sum,a)=>sum+Number(historyById.get(String(a.id))?.value||0),0);
      compare('sample-package','normalization.package',canonical.canonicalPackageValue?.(sample),expected);
      compare('sample-package','global.package',window.packageValue?.(sample),expected);
    }else valueParityMismatches.push({consumer:'package',error:'insufficient rostered assets'});
    return {rows,picks,teams,sourceManifest,valuationModel:verifiedModel,idpSmoothingEvidence:verifiedModel==='idp-v103-production-smoothing-v102-historical-lineage'?window.valueHistoryV103EvidenceHealth?.():null,refresh:window.__fllValueRefresh||null,modeledReady:modeled?.ready===true,modeledVersion:Number(modeled?.meta?.version)||0,consumerReady,consumerCount:engines.length+8,valueParityMismatches,status:String(document.getElementById('updateStatus')?.textContent||'')};
  });

 const first=await captureCurrent();
 await page.waitForTimeout(1500);
 const second=await captureCurrent();
 assert.equal(second.valuationModel,V103_MODEL);
 assert.ok(validV103EvidenceHealth(second.idpSmoothingEvidence),JSON.stringify(second.idpSmoothingEvidence));
 assert.ok(second.rows.length>=700);
 assert.equal(second.teams.length,32);
 assert.equal(second.picks.length,288);
 assert.ok(second.consumerReady);
 assert.deepEqual(second.valueParityMismatches,[]);
 assert.deepEqual(first.rows,second.rows);
 assert.deepEqual(first.sourceManifest,second.sourceManifest);
 assert.equal(second.refresh?.phase,'complete');
 assert.equal(second.refresh?.inFlight,false);
 assert.deepEqual(errors,[]);
 const turner=await page.evaluate(()=>{const row=window.valueHistoryV331.currentRows().find(r=>/dallas turner/i.test(window.playerName?.(String(r.id))||''));return row?{id:row.id,value:row.value,overall:row.overall,posRank:row.posRank}:null});
 console.log('V103_PUBLIC_READBACK '+JSON.stringify({assetHashes:expected,players:second.rows.length,picks:second.picks.length,teams:second.teams.length,sources:second.sourceManifest.length,model:second.valuationModel,evidence:second.idpSmoothingEvidence,consumerParity:'exact',browserErrors:errors.length,blockedWrites:blocked,turner}));

 // Verify the production read APIs consume the SAME durable V103 snapshot.
 const archive=await (await fetch('https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/value-history-data/value-history/index.json',{cache:'no-store'})).json();
 const expectedEntry=archive.items.at(-1);
 assert.equal(expectedEntry.valuation_model,V103_MODEL);
 const snap=await (await fetch('https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/value-history-data/'+expectedEntry.path,{cache:'no-store'})).json();
 assert.equal(snap.fingerprint,expectedEntry.fingerprint);
 async function getHistory(query){
  const u=new URL('/.netlify/functions/value-history',origin);
  for(const [k,v] of Object.entries(query))u.searchParams.set(k,v);
  u.searchParams.set('readonly_preview','1');
  u.searchParams.set('audit',String(Date.now()));
  const r=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(90000)});
  assert.equal(r.status,200,u.pathname+' '+JSON.stringify(query));
  return r.json();
 }
 const [health,player,market,insights]=await Promise.all([
  getHistory({health:'1'}),getHistory({player_id:'11667'}),getHistory({market:'1'}),getHistory({market_insights:'1'})
 ]);
 const m=market.market,p=player.points.find(x=>x.t===snap.t),record=snap.rows.find(x=>String(x.id)==='11667');
 assert.ok(health.components.githubArchive.reachable);
 assert.ok(Date.parse(health.components.githubArchive.latest)>=Date.parse(snap.t));
 assert.equal(p?.value,record.value);
 assert.equal(p?.valuation_model,V103_MODEL);
 assert.equal(m.valuation_model,V103_MODEL);
 assert.ok(Date.parse(m.latest)>=Date.parse(snap.t));
 const byId=new Map(m.marketRows.map(x=>[String(x.id),x]));
 if(m.latest===snap.t)for(const row of snap.rows){
  assert.equal(byId.get(String(row.id))?.value,row.value,'market row '+row.id);
 }
 assert.equal(insights.valuation_model,V103_MODEL);
 assert.ok(Date.parse(insights.through)>=Date.parse(snap.t));
 assert.equal(m.periods['7D'].movement_basis,'same-model-segment-sum');
 const teamChecks=[];
 // Read sequential batches to keep production load bounded.
 for(let i=0;i<snap.teams.length;i+=4){
  const batch=await Promise.all(snap.teams.slice(i,i+4).map(async row=>{
   const h=await getHistory({team_net:'1',team_id:String(row.id)});
   const point=h.points.find(x=>x.t===snap.t);
   assert.equal(point?.value,row.value,'team '+row.id);
   assert.equal(point?.valuation_model,V103_MODEL);
   return String(row.id);
  }));
  teamChecks.push(...batch);
 }
 console.log('V103_HISTORY_PUBLIC_READBACK '+JSON.stringify({snapshot:snap.t,fingerprint:snap.fingerprint,archiveCount:archive.items.length,healthArchiveLatest:health.components.githubArchive.latest,turnerHistory:p,marketLatest:m.latest,marketRows:m.marketRows.length,marketModel:m.valuation_model,marketInsightsThrough:insights.through,teamHistoriesVerified:teamChecks.length,marketMovementBasis:m.periods['7D'].movement_basis}));

}finally{await browser.close()}
