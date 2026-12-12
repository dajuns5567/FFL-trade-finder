// Production URL only. No history/award mutations, no forced price or rank.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chromium,webkit,devices} from 'playwright';
import {V108_MODEL,V108_STAGE_BLOBS,validV108EvidenceHealth} from './idp-v108-release-contract.mjs';
const origin='https://ffl-trade-finder.netlify.app';
const expected={...V108_STAGE_BLOBS,'sleeper-history-client-v22.js':'06677015c0f3285eaaf816e69f8555cd3d6971c3','value-history-v276.js':'28c636d43b54832628774ca27469d1d342afd148'};
const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const safePost=new Set(['/api/update','/.netlify/functions/update','/api/picks','/.netlify/functions/picks']);
const reports=[];
async function observe(page,label,url,cacheMode,validatedCache){
 const delivered={},pending=[],errors=[],writesBlocked=[];
 const listener=res=>{
  const u=new URL(res.url()),file=u.pathname.slice(1);
  if(u.origin===origin&&Object.hasOwn(expected,file))pending.push((async()=>{
   const headers=res.headers(),key=res.url(),etag=headers.etag||null;
   const info={url:u.pathname+u.search,status:res.status(),etag,cacheControl:headers['cache-control']||null,age:headers.age||null};
   try{
    if(res.status()===304){
     const prior=validatedCache.get(key),requestHeaders=await res.request().allHeaders(),conditional=requestHeaders['if-none-match']||null;
     if(!prior||!prior.etag||(!etag&&!conditional)||(etag&&etag!==prior.etag)||(conditional&&!conditional.split(',').map(x=>x.trim()).includes(prior.etag)))throw Error('304 lacks verified same-context validator');
     delivered[file]={...info,hash:prior.hash,revalidated:true};
    }else{
     const b=await res.body(),digest=hash(b);
     delivered[file]={...info,hash:digest};
     if(res.status()===200&&digest===expected[file]&&etag)validatedCache.set(key,{hash:digest,etag});
    }
   }catch(e){delivered[file]={...info,error:String(e.message)}}
  })());
 };
 page.on('response',listener);
 page.on('pageerror',e=>errors.push(String(e.message).slice(0,300)));
 // A network route disables browser HTTP cache. Use only for the fresh
 // safety-restricted capture; warm cache is tested separately via GET-only
 // browser navigation and an init-script write guard that retains cache.
 const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
 assert.ok(response?.ok(),'Hosted loader unavailable: '+response?.status());
 let timedOut=false;
 try{await page.waitForFunction(()=>{
  window.fllStateBridgeV141?.syncState?.();
  return window.state?.sleeperHistory?.complete===true&&window.__fllConsensusRefresh?.complete===true&&window.__fllValueRefresh?.phase==='complete'&&window.__fllValueRefresh?.inFlight===false&&window.modeledPlayerValuesV319?.ready===true&&typeof window.valueHistoryV331?.currentRows==='function';
 },null,{timeout:180000});}catch{timedOut=true;}
 // Open the real Player Values tab through the same UI path as a league member.
 const tab=page.locator('.tabs button[data-tab="rankings"]').first();
 let uiError=null;
 try{await tab.click({timeout:15000});await page.locator('#fleecedHeaderDropdown.open [data-fleeced-header-action="rank:DEFENSE"]').click({timeout:15000});await page.locator('#playerValuesBody .valueRow19').first().waitFor({state:'visible',timeout:20000});}catch(e){uiError=String(e.message).slice(0,500)}
 const captured=await page.evaluate(async()=>{
  const h=window.state?.sleeperHistory,e=h?.idpProductionEvidence;
  const rows=window.valueHistoryV331?.currentRows?.()||[];
  const id=Object.keys(window.state?.players||{}).find(id=>String(window.playerName?.(id)||'').toLowerCase()==='dallas turner');
  const row=rows.find(r=>String(r.id)===String(id));
  const branchId=Object.keys(window.state?.players||{}).find(id=>String(window.playerName?.(id)||'').toLowerCase()==='brian branch');
  const defenders=rows.filter(r=>r.pos==='IDP');
  const displayed=Object.fromEntries([['turner',id],['branch',branchId]].map(([key,pid])=>{
   const el=document.querySelector('#playerValuesBody [data-player-id="'+pid+'"]');
   return [key,el?{text:el.innerText,meta:el.querySelector('.pv-history-meta')?.textContent||null}:null];
  }));
  const branch=rows.find(r=>String(r.id)===String(branchId))||null;
  const idpNeighbors=defenders.filter(r=>r.posRank>=19&&r.posRank<=37).map(r=>({...r,name:window.playerName?.(r.id)}));

  const audit=id?window.idpScoringAudit?.(id):null;
  const a={type:'player',id};
  let model=null,modelError=null;
  try{model=await window.verifyValueHistoryModelV95?.()}catch(e){modelError=String(e.message)}
  return{branch,displayed,idpNeighbors,url:location.href,standalone:matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,marker:window.fflIdpScoringModelV94,model,modelError,stageBlobs:window.valueHistoryV108StageBlobs||null,health:window.valueHistoryV108EvidenceHealth?.()||null,history:{complete:h?.complete,generatedAt:h?.generatedAt,week:h?.completedWeek,model:e?.sourceModel,records:Object.keys(e?.records||{}).length,turner:e?.records?.[id]||null},consensus:window.__fllConsensusRefresh||null,refresh:window.__fllValueRefresh||null,rows:rows.length,turner:row||null,prices:id?{base:window.baseValue?.(a),canonical:window.tradeValueNormalizationV139?.canonicalValue?.(a),evaluator:window.valueHistoryV331?.currentEvaluatorValue?.(a),hindsight:window.valueHistoryV331?.hindsightValue?.(a,null)}:null,scoring:audit?{ppg:audit.ppg,productionValue:audit.productionValue,smoothing:audit.idpProductionSmoothing||audit.v25RuntimeTrace?.idpProductionSmoothing||null,seasons:(audit.seasons||[]).map(s=>({season:s.season,games:s.games,ppg:s.ppg}))}:null,scripts:[...document.scripts].filter(s=>s.src&&/valuation-idp-v(25-perf|36|43)\.js|sleeper-history-client-v22\.js|value-history-v276\.js/.test(s.src)).map(s=>s.src),status:document.getElementById('updateStatus')?.textContent||null};
 });
 await Promise.allSettled(pending);
 page.off('response',listener);
 const report={label,cacheMode,timedOut,uiError,loaderCache:response.headers()['cache-control']||null,delivered,errors:errors.slice(0,12),...captured};
 reports.push(report);
 console.log('V108_HOSTED_READBACK '+JSON.stringify(report));
}
for(const [name,engine,options] of [['desktop',chromium,{viewport:{width:1440,height:900}}],['iphone-webkit',webkit,devices['iPhone 13']]]){
 const browser=await engine.launch({headless:true});
 try{
  const context=await browser.newContext({...options,serviceWorkers:'block'});
  // Block browser-initiated mutations without disabling the HTTP cache.
  // Existing read-only update/picks POSTs remain available.
  await context.addInitScript(({safe})=>{
   const allowed=(url,method)=>{const u=new URL(url,location.href);return ['GET','HEAD','OPTIONS'].includes(String(method||'GET').toUpperCase())||(u.origin===location.origin&&safe.includes(u.pathname)&&String(method).toUpperCase()==='POST')};
   const f=window.fetch;window.fetch=function(input,init){const url=typeof input==='string'||input instanceof URL?String(input):input.url;const method=init?.method||input?.method||'GET';if(!allowed(url,method))return Promise.resolve(new Response('Read-only audit',{status:405}));return f.apply(this,arguments)};
   const open=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(method,url,...args){if(!allowed(url,method))throw Error('Read-only audit blocked mutation');return open.call(this,method,url,...args)};
   navigator.sendBeacon=()=>false;
  },{safe:[...safePost]});
  const page=await context.newPage();
  const validatedCache=new Map();
  await observe(page,name+'-fresh',origin+'/','normal',validatedCache);
  await observe(page,name+'-warm-relaunch',origin+'/','same context',validatedCache);
  await observe(page,name+'-explicit-refresh',origin+'/?v108_readback='+Date.now(),'cache-busted document',validatedCache);
  await context.close();
 }finally{await browser.close()}
}
let failures=[];
for(const r of reports){
 if(r.timedOut||r.model!==V108_MODEL||!validV108EvidenceHealth(r.health)||!r.turner||r.consensus?.successful!==7)failures.push(r.label+': incomplete current model/evidence/consensus');
 for(const [file,blob] of Object.entries(expected))if(r.delivered[file]?.hash!==blob)failures.push(r.label+': '+file+' served hash '+r.delivered[file]?.hash);
 if(r.uiError||!r.displayed?.turner?.meta||!r.displayed?.branch?.meta||!r.branch)failures.push(r.label+': visible Player Values rows missing');
 for(const key of ['turner','branch']){
  const row=r[key],meta=r.displayed?.[key]?.meta||'';
  const shown=Number(meta.match(/IDP\s*#(\d+)/)?.[1]);
  if(row&&shown!==row.posRank)failures.push(r.label+': '+key+' UI rank '+shown+' differs from canonical '+row.posRank);
 }
 if(r.turner&&Object.values(r.prices||{}).some(p=>Math.round(Number(p))!==Number(r.turner.value)))failures.push(r.label+': Turner value mismatch');
}
console.log('V108_HOSTED_SUMMARY '+JSON.stringify({runs:reports.length,failures,turner:reports.map(r=>({label:r.label,model:r.model,rank:r.turner?.posRank,value:r.turner?.value,week:r.history?.week,consensus:r.consensus?.successful}))}));
assert.deepEqual(failures,[]);
