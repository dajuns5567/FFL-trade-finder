import {V114_MODEL,V114_CONTRACT,V114_BLOB,V114_STAGE_BLOBS,v114Approved,assertV114Runtime,validV114EvidenceHealth} from './idp-v114-release-contract.mjs';
import {V114_ASSETS} from '../netlify/functions/lib/idp-v114-assets.mjs';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { createHash } from 'node:crypto';
import {V102_MODEL,V102_CONTRACT,V102_BLOB,v102Approved,assertV102Runtime} from './idp-v102-release-contract.mjs';
import {V103_MODEL,V103_CONTRACT,V103_BLOB,v103Approved,assertV103Runtime,validV103EvidenceHealth} from './idp-v103-release-contract.mjs';
import {V108_MODEL,V108_CONTRACT,V108_BLOB,V108_STAGE_BLOBS,v108Approved,assertV108Runtime,validV108EvidenceHealth} from './idp-v108-release-contract.mjs';
import siteV29 from '../netlify/functions/site-v29.mjs';
import updateHandler from '../netlify/functions/update.mjs';
import {retryScheduledConsensus} from './scheduled-consensus-retry.mjs';
import picksHandler from '../netlify/functions/picks.mjs';
import valueHistoryReadHandler from '../netlify/functions/value-history.mjs';

const snapshotFile=process.env.VALUE_HISTORY_SNAPSHOT_FILE||'.tmp/value-history-scheduled.json';
// Scheduled jobs may run from main while checking out a pinned, verified
// valuation release. Record the actual checked-out source SHA, never mistake
// the triggering main workflow SHA for the model's source revision.
const sourceCommit=String(process.env.VALUE_HISTORY_SOURCE_COMMIT||process.env.GITHUB_SHA||'').trim()||null;
const SCHEDULED_VALUATION_CONTRACT='precision-idp-runtime-20260919';
const V101_SCHEDULED_CONTRACT='precision-idp-runtime-v101-20261119';
const V101_APPROVED_MODEL_BLOB='443c8497a95e793665fb78474feaee49bd57e88f';
const V96_MODEL='idp-v96-single-source-continuous-v95-evidence';
const V101_MODEL='idp-v101-verified-role-growth-v100-source-free-lineage';
// V106 candidate: accept an actual V101 runtime only in an explicitly
// read-only CI collector. Default scheduled production remains strictly V96;
// never write candidate values to the existing V96 history.
const candidateModel=String(process.env.VALUE_HISTORY_CANDIDATE_MODEL||'').trim();
if(candidateModel&&(
  (![V101_MODEL,V102_MODEL,V103_MODEL,V108_MODEL,V114_MODEL].includes(candidateModel))||
  process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE!=='1'||
  process.env.GITHUB_EVENT_NAME==='schedule'
))throw Error('Refuse unapproved or potentially durable Value History candidate model');
// This is a gated, never-default promotion. A draft PR cannot activate cron:
// GitHub schedules run only the repository's default branch. Two explicit
// repository-variable switches, a trusted main-branch event and the exact
// full-population-audited V101 scoring source blob are required. Otherwise
// existing V96 collection remains the sole durable schedule model.
const requestedScheduledModel=String(process.env.VALUE_HISTORY_SCHEDULED_MODEL||'').trim()||V96_MODEL;
const approvedScheduledModel=requestedScheduledModel===V101_MODEL&&
  process.env.VALUE_HISTORY_V101_APPROVED==='1'&&
  process.env.GITHUB_REF==='refs/heads/main'&&
  ['schedule','workflow_run','workflow_dispatch'].includes(String(process.env.GITHUB_EVENT_NAME||''));
const approvedV102=v102Approved(process.env);
const approvedV103=v103Approved(process.env);
const approvedV114=v114Approved(process.env);
const approvedV108=v108Approved(process.env);
if(![V96_MODEL,V101_MODEL,V102_MODEL,V103_MODEL,V108_MODEL,V114_MODEL].includes(requestedScheduledModel)||
   requestedScheduledModel===V101_MODEL&&!approvedScheduledModel||
   requestedScheduledModel===V102_MODEL&&!approvedV102||requestedScheduledModel===V103_MODEL&&!approvedV103||requestedScheduledModel===V108_MODEL&&!approvedV108||requestedScheduledModel===V114_MODEL&&!approvedV114)
  throw new Error('VALUE_HISTORY_PROMOTION_GUARD: unapproved scheduled model selection');
if(approvedScheduledModel){
 const source=readFileSync(join(process.cwd(),'valuation-idp-v25-perf.js'));
 const blob=createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex');
 if(blob!==V101_APPROVED_MODEL_BLOB)
  throw new Error('VALUE_HISTORY_PROMOTION_GUARD: V101 runtime differs from fully audited valuation source');
 if(!/^[a-f0-9]{40}$/.test(String(sourceCommit||'')))
  throw new Error('VALUE_HISTORY_PROMOTION_GUARD: no verifiable source revision');
}
if(approvedV102)assertV102Runtime(process.env,readFileSync(join(process.cwd(),'valuation-idp-v25-perf.js')),sourceCommit);
if(approvedV103)assertV103Runtime(process.env,readFileSync(join(process.cwd(),'valuation-idp-v25-perf.js')),sourceCommit);
let directionalStageBlobs=null;
if(approvedV114 || candidateModel===V114_MODEL){
 const pr=candidateModel===V114_MODEL && process.env.GITHUB_EVENT_NAME==='pull_request' &&
   /^refs\/pull\/\d+\/merge$/.test(process.env.GITHUB_REF||'') && process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE==='1' &&
   process.env.V100_CONSENSUS_FIXTURE_MODE==='replay' && !!process.env.V100_CONSENSUS_FIXTURE_FILE &&
   !!process.env.V108_READ_ONLY_COMPACT_FILE && requestedScheduledModel===V96_MODEL;
 if(!/^[a-f0-9]{40}$/.test(sourceCommit||'') || (candidateModel ? !pr || approvedV114 : !approvedV114))
   throw Error('V114 requires a verified revision and approved main capture or frozen read-only PR');
 if(approvedV114 && (process.env.V100_CONSENSUS_FIXTURE_MODE || process.env.V100_CONSENSUS_FIXTURE_FILE || process.env.V108_READ_ONLY_COMPACT_FILE || process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE==='1'))
   throw Error('V114 scheduled capture forbids replay inputs');
 const sources={};
 for(const [name,asset] of Object.entries(V114_ASSETS)){
   const bytes=readFileSync(join(process.cwd(),asset.path));
   if(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!==asset.blob)throw Error('V114 source mismatch '+name);
   sources[name]=bytes;
 }
 directionalStageBlobs=approvedV114?assertV114Runtime(process.env,sources,sourceCommit):V114_STAGE_BLOBS;
}
let v108StageBlobs=null;
if(approvedV108||candidateModel===V108_MODEL){
 const sources=Object.fromEntries(Object.keys(V108_STAGE_BLOBS).map(p=>[p,readFileSync(join(process.cwd(),p))]));
 if(approvedV108)v108StageBlobs=assertV108Runtime(process.env,sources,sourceCommit);
 else{
  if(process.env.GITHUB_REF==='refs/heads/main'||process.env.GITHUB_EVENT_NAME!=='pull_request'||!sourceCommit||!/^[a-f0-9]{40}$/.test(sourceCommit))throw Error('V108 candidate must be a read-only PR runtime');
  v108StageBlobs=Object.fromEntries(Object.entries(sources).map(([p,bytes])=>[p,createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')]));
  if(Object.entries(V108_STAGE_BLOBS).some(([p,sha])=>v108StageBlobs[p]!==sha))throw Error('V108 candidate source mismatch');
 }
}
if(candidateModel===V103_MODEL){
 const bytes=readFileSync(join(process.cwd(),'valuation-idp-v25-perf.js'));
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(blob!==V103_BLOB||process.env.GITHUB_REF==='refs/heads/main'||approvedV103)throw Error('VALUE_HISTORY_PROMOTION_GUARD: invalid V103 shadow source or event');
}
if(candidateModel===V102_MODEL){
 const bytes=readFileSync(join(process.cwd(),'valuation-idp-v25-perf.js'));
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(blob!==V102_BLOB||process.env.GITHUB_REF==='refs/heads/main'||approvedV102)
  throw Error('VALUE_HISTORY_PROMOTION_GUARD: invalid V102 shadow source or event');
}
const acceptedValuationModel=value=>{
 const model=String(value||'').trim();
 if(candidateModel)return model===candidateModel?candidateModel:null;
 if(approvedV114)return model===V114_MODEL?V114_MODEL:null;
 if(approvedV108)return model===V108_MODEL?V108_MODEL:null;
 if(approvedV103)return model===V103_MODEL?V103_MODEL:null;
 if(approvedV102)return model===V102_MODEL?V102_MODEL:null;
 if(approvedScheduledModel)return model===V101_MODEL?V101_MODEL:null;
 return model===V96_MODEL?V96_MODEL:null;
};
const scheduledContract=approvedV114?V114_CONTRACT:candidateModel===V114_MODEL?'precision-idp-runtime-v114-candidate-readonly':approvedV108?V108_CONTRACT:candidateModel===V108_MODEL?'precision-idp-runtime-v108-candidate-readonly':approvedV103?V103_CONTRACT:candidateModel===V103_MODEL?'precision-idp-runtime-v103-candidate-readonly-20261205':approvedV102?V102_CONTRACT:candidateModel===V102_MODEL?'precision-idp-runtime-v102-candidate-readonly-20261204':approvedScheduledModel?V101_SCHEDULED_CONTRACT:SCHEDULED_VALUATION_CONTRACT;
const league='1316867686394769408';

function fingerprint(rows,picks=[],teams=[]){
  let h=2166136261;
  for(const r of rows){const x=`${r.id}:${r.value}:${r.overall}:${r.posRank}|`;for(let i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)}}
  for(const p of picks){const x=`P:${p.id}:${p.value}:${p.season}:${p.round}:${p.original_owner}|`;for(let i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)}}
  for(const t of teams){const x=`T:${t.id}:${t.value}:${t.player_count}|`;for(let i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)}}
  return (h>>>0).toString(36);
}
function json(body,status=200){return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})}
function mime(path){return ({'.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}[extname(path).toLowerCase()]||'application/octet-stream')}
async function body(req){const chunks=[];for await(const c of req)chunks.push(c);return Buffer.concat(chunks)}
async function requestFromNode(req,origin){
  const raw=await body(req),headers=new Headers();
  for(const [k,v] of Object.entries(req.headers))if(v!=null)headers.set(k,Array.isArray(v)?v.join(', '):String(v));
  const init={method:req.method||'GET',headers};
  if(raw.length&&req.method!=='GET'&&req.method!=='HEAD')init.body=raw;
  return new Request(new URL(req.url||'/',origin),init);
}
async function send(res,response){
  res.statusCode=response.status;response.headers.forEach((v,k)=>res.setHeader(k,v));
  const bytes=Buffer.from(await response.arrayBuffer());res.end(bytes);
}
// Scope transient upstream recovery to the local read-only collector.
// Retry individual trade inputs, not the entire parallel history fan-out.
if(candidateModel && process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE==='1'){
  const originalFetch=globalThis.fetch.bind(globalThis);
  globalThis.fetch=async function(input,init){
    const headers=new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    if(headers.get('user-agent')!=='FFL-TradeFinder-TradeHistory/1.0')return originalFetch(input,init);
    if(String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()!=='GET')return originalFetch(input,init);
    for(let attempt=0;attempt<4;attempt++){
      try{
        const response=await originalFetch(input,{...init,signal:init?.signal || AbortSignal.timeout(15000)});
        if(![429,500,502,503,504].includes(response.status)||attempt===3)return response;
        await response.body?.cancel();
        console.warn('candidate-trade-input-retry',JSON.stringify({attempt:attempt+1,status:response.status,host:new URL(input instanceof Request ? input.url : input).hostname}));
      }catch(error){if(attempt===3 || init?.signal?.aborted)throw error;}
      await new Promise(resolve=>setTimeout(resolve,1000*2**attempt+Math.floor(Math.random()*500)));
    }
  };
}
async function historyReadStub(url){
 // All-Time Highs scheduled observation must see genuine completed Sleeper
 // trades, never the collector's legacy empty-trades fixture.
 if(url.searchParams.get('trades')==='1'){
  const safe=new URL(url);safe.searchParams.set('readonly_preview','1');
  // Read-only acceptance must tolerate transient upstream failures without
  // substituting synthetic trades or relaxing the completed-history gate.
  const read=()=>valueHistoryReadHandler(new Request(safe.toString(),{method:'GET'}));
  if(!candidateModel || process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE!=='1')return read();
  for(let attempt=0;attempt<3;attempt++){
    const response=await read();
    if(![429,500,502,503,504].includes(response.status)||attempt===2)return response;
    await response.body?.cancel();
    console.warn('candidate-trade-history-retry',JSON.stringify({attempt:attempt+1,status:response.status}));
    await new Promise(resolve=>setTimeout(resolve,1500*2**attempt));
  }
 }
  if(url.searchParams.get('market')==='1')return json({tracking_since:null,latest:null,snapshot_count:0,periods:{'1D':{},'7D':{},'30D':{},'90D':{},'1Y':{},'ALL':{}},marketRows:[]});
  if(url.searchParams.get('health')==='1')return json({ok:true,source:'scheduled-local-runtime',components:{githubArchive:{reachable:true},netlifyLive:{reachable:false}}});
  if(url.searchParams.get('team_net')==='1')return json({points:[],source:'scheduled-local-runtime'});
  if(url.searchParams.get('trades')==='1')return json({trades:[],source:'scheduled-local-runtime'});
  return json({points:[],source:'scheduled-local-runtime'});
}
async function valueHistory(req){
  const url=new URL(req.url);
  if(req.method!=='POST')return historyReadStub(url);
  if(candidateModel===V114_MODEL||approvedV114||candidateModel===V108_MODEL||approvedV108)return json({ok:false,error:'V108 capture forbids browser history writes'},403);
  let payload={};try{payload=await req.json()}catch{return json({ok:false,error:'Invalid JSON'},400)}
  const rows=Array.isArray(payload.rows)?payload.rows:[],picks=Array.isArray(payload.picks)?payload.picks:[],teams=Array.isArray(payload.teams)?payload.teams:[];
  if(String(payload.league)!==league||rows.length<100)return json({ok:false,error:'Scheduled snapshot payload incomplete'},400);
  if(payload.source!=='scheduled')return json({ok:false,error:'Scheduled local collector only accepts source=scheduled'},400);
  const t=new Date().toISOString(),fp=fingerprint(rows,picks,teams);
  const valuationModel=acceptedValuationModel(payload.valuation_model);
  if(!valuationModel)return json({ok:false,error:'scheduled capture missing approved valuation-model evidence'},409);
  const snap={version:5,league,t,fingerprint:fp,source:'scheduled',valuation_contract:scheduledContract,valuation_model:valuationModel,rows,picks,teams};
  mkdirSync(join(process.cwd(),'.tmp'),{recursive:true});
  writeFileSync(snapshotFile,JSON.stringify(snap,null,2)+'\n');
  return json({ok:true,t,fingerprint:fp,source:'scheduled',count:rows.length});
}
// Optional V100 acceptance replay: both model variants must receive the
// IDENTICAL verified publisher payload, not two independently timed refreshes.
// No network write, Netlify Blob mutation, or promoted consensus source.
async function pinnedConsensusUpdate(req){
 const file=process.env.V100_CONSENSUS_FIXTURE_FILE,
  mode=process.env.V100_CONSENSUS_FIXTURE_MODE;
 if(req.method!=='POST')return updateHandler(req);
 if(!file||!mode)return retryScheduledConsensus(req,updateHandler);
 if(mode==='replay'){
  let bytes;try{bytes=readFileSync(file)}catch{throw Error('Missing V100 pinned publisher payload')}
  const parsed=JSON.parse(bytes.toString('utf8'));
  if(parsed?.integrity?.all_sources_valid!==true||Number(parsed?.summary?.successful)<7)
   throw Error('Refuse incomplete V100 publisher replay');
  return new Response(bytes,{status:200,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
 }
 if(mode==='record'){
  const response=await updateHandler(req),copy=await response.clone().json();
  if(!response.ok||copy?.integrity?.all_sources_valid!==true||Number(copy?.summary?.successful)<7)
   throw Error('Refuse unverified publisher source fixture');
  mkdirSync(join(process.cwd(),'.tmp'),{recursive:true});
  writeFileSync(file,JSON.stringify(copy));
  return response;
 }
 throw Error('Unsupported V100 publisher fixture mode');
}
async function genericFunction(name,req){
  if(name==='update')return pinnedConsensusUpdate(req);
  if(name==='picks')return picksHandler(req);
  const safe=String(name||'').replace(/[^a-zA-Z0-9_-]/g,'');
  if(!safe)return json({ok:false,error:'Unknown function'},404);
  try{const mod=await import(`../netlify/functions/${safe}.mjs`);return mod.default(req)}
  catch(e){console.warn('local-function-fallback',safe,String(e?.message||e));return json({ok:false,error:`Local function unavailable: ${safe}`},404)}
}
async function proxySleeperData(url){
  const suffix=url.pathname.replace(/^\/sleeper-data\//,'');
  // An immutable local scoring fixture is permitted only for the read-only
  // V108 PR capture. Durable runs must use the published Sleeper snapshot.
  if(suffix==='offense-history.json'&&process.env.V108_READ_ONLY_COMPACT_FILE){
    if((candidateModel!==V108_MODEL && candidateModel!==V114_MODEL)||process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE!=='1'||process.env.GITHUB_EVENT_NAME!=='pull_request')throw Error('V108 local fixture forbidden outside read-only PR');
    return new Response(readFileSync(process.env.V108_READ_ONLY_COMPACT_FILE),{headers:{'content-type':'application/json','cache-control':'no-store'}});
  }
  const ref=/^[a-f0-9]{40}$/.test(String(process.env.V100_SLEEPER_SOURCE_SHA||''))?process.env.V100_SLEEPER_SOURCE_SHA:'sleeper-data';
  const target=`https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/${ref}/data/sleeper/${suffix}${url.search}`;
  // Retry only transient upstream failures; never substitute stale or fabricated data.
  let r;
  for(let attempt=0;attempt<4;attempt++){
    try{
      r=await fetch(target,{headers:{'user-agent':'Fleeced-Scheduled-Local-Runtime/1.0',accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(![429,500,502,503,504].includes(r.status)||attempt===3)break;
      await r.body?.cancel();
    }catch(error){if(attempt===3)throw error;}
    await new Promise(resolve=>setTimeout(resolve,1000*2**attempt));
  }
  const bytes=Buffer.from(await r.arrayBuffer());
  const headers=new Headers({'content-type':r.headers.get('content-type')||'application/json; charset=utf-8','cache-control':'no-store'});
  const etag=r.headers.get('etag');if(etag)headers.set('etag',etag);
  const modified=r.headers.get('last-modified');if(modified)headers.set('last-modified',modified);
  return new Response(bytes,{status:r.status,headers});
}
function staticResponse(pathname){
  let rel=decodeURIComponent(pathname).replace(/^\/+/, '');
  if(!rel||rel.includes('..'))return null;
  const staticRoot=normalize(join(process.cwd(),process.env.PUBLIC_SITE_STATIC_ROOT||'.'));
  const path=normalize(join(staticRoot,rel));
  if(!path.startsWith(staticRoot+'/'))return null;
  try{if(!statSync(path).isFile())return null;return new Response(readFileSync(path),{headers:{'content-type':mime(path),'cache-control':'no-store'}})}catch{return null}
}

const server=createServer(async(req,res)=>{
  try{
    const origin=`http://127.0.0.1:${server.address()?.port||0}`,url=new URL(req.url||'/',origin);
    let response;
    if(url.pathname==='/'||url.pathname==='/.netlify/functions/site-v29')response=await siteV29();
    else if(url.pathname==='/api/update')response=await pinnedConsensusUpdate(await requestFromNode(req,origin));
    else if(url.pathname==='/api/picks')response=await picksHandler(await requestFromNode(req,origin));
    else if(url.pathname==='/.netlify/functions/value-history')response=await valueHistory(await requestFromNode(req,origin));
    else if(url.pathname.startsWith('/.netlify/functions/'))response=await genericFunction(url.pathname.split('/').pop(),await requestFromNode(req,origin));
    else if(url.pathname.startsWith('/sleeper-data/'))response=await proxySleeperData(url);
    else response=staticResponse(url.pathname)||new Response('Not found',{status:404});
    await send(res,response);
  }catch(e){
    console.error('local-runtime-request-error',req.url,String(e?.stack||e));
    res.statusCode=500;res.end('local runtime error');
  }
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const port=server.address().port,siteUrl=`http://127.0.0.1:${port}/`;
for(const required of ['offense-history.json']){
  const r=await fetch(`${siteUrl}sleeper-data/${required}?preflight=${Date.now()}`,{cache:'no-store'});
  if(!r.ok)throw new Error(`Required Sleeper artifact ${required} failed local proxy preflight: ${r.status}`);
  const j=await r.json();
  if(!j||typeof j!=='object'||j.ok!==true)throw new Error(`Required Sleeper artifact ${required} failed JSON validation`);
}
const url=new URL(siteUrl);url.searchParams.set('vh_source','scheduled');url.searchParams.set('vh_ts',String(Date.now()));
console.log(JSON.stringify({event:'scheduled-refresh-target',runtime:'github-main-local',site:url.origin,commit:sourceCommit},null,2));

const browser=await chromium.launch({headless:true,chromiumSandbox:true});
try{
  const page=await browser.newPage();
  const pageErrors=[];
  const failedRequests=[];
  page.setDefaultTimeout(240000);
  page.on('console',msg=>{if(['error','warning'].includes(msg.type()))console.log(`browser-${msg.type()}:`,msg.text())});
  page.on('pageerror',err=>{pageErrors.push(String(err?.stack||err?.message||err));console.log('browser-pageerror:',String(err?.stack||err?.message||err))});
  page.on('requestfailed',req=>{const row={url:req.url(),failure:req.failure()?.errorText||'unknown'};failedRequests.push(row);console.log('browser-requestfailed:',JSON.stringify(row))});
  page.on('response',res=>{if(res.status()>=400)console.log('browser-http-error:',res.status(),res.url())});

  const response=await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:120000});
  if(!response||!response.ok())throw new Error(`Local Fleeced load failed: ${response?.status()||'no response'}`);

  try{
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
  }catch(e){
    const readiness=await page.evaluate(()=>{
      try{window.fllStateBridgeV141?.syncState?.()}catch{}
      const rankings=window.state?.rankings||{};
      return {
        players:Object.keys(window.state?.players||{}).length,
        sleeperComplete:window.state?.sleeperHistory?.complete===true,
        sleeperSource:window.state?.sleeperHistory?.source||null,
        consensusMarker:window.__fllConsensusRefresh||null,
        valueRefresh:window.__fllValueRefresh||null,
        modeledReady:window.modeledPlayerValuesV319?.ready===true,
        modeledMeta:window.modeledPlayerValuesV319?.meta||null,
        modeledVersion:Number(window.modeledPlayerValuesV319?.meta?.version)||0,
        consensusSources:Object.values(rankings).filter(src=>(Number(src?.playerCount)||Object.keys(src?.data||{}).length)>0).length,
        valueHistoryApi:!!window.valueHistoryV331,
        hasCurrentRows:typeof window.valueHistoryV331?.currentRows==='function',
        status:String(document.getElementById('updateStatus')?.textContent||'')
      };
    });
    throw new Error(`Scheduled readiness timeout: ${JSON.stringify(readiness)}`,{cause:e});
  }

  const readiness=await page.evaluate(()=>{
    try{window.fllStateBridgeV141?.syncState?.()}catch{}
    const rankings=window.state?.rankings||{};
    return {
      players:Object.keys(window.state?.players||{}).length,
      sleeperComplete:window.state?.sleeperHistory?.complete===true,
      sleeperSource:window.state?.sleeperHistory?.source||null,
      consensusMarker:window.__fllConsensusRefresh||null,
      valueRefresh:window.__fllValueRefresh||null,
      modeledReady:window.modeledPlayerValuesV319?.ready===true,
      modeledMeta:window.modeledPlayerValuesV319?.meta||null,
      modeledVersion:Number(window.modeledPlayerValuesV319?.meta?.version)||0,
      consensusSources:Object.values(rankings).filter(src=>(Number(src?.playerCount)||Object.keys(src?.data||{}).length)>0).length,
      status:String(document.getElementById('updateStatus')?.textContent||'')
    };
  });
  if(!readiness.sleeperComplete||readiness.consensusMarker?.ok!==true||Number(readiness.consensusMarker?.successful)<7)throw new Error(`Scheduled refresh inputs incomplete: ${JSON.stringify(readiness)}`);

  if(process.env.IDP_AUDIT_SPOTLIGHT==='1'){
    const diagnostic=await page.evaluate(()=>{
      const ranked=typeof window.ensureMaster==='function'?window.ensureMaster():[];
      const norm=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,'');
      const wanted=new Set(['keyroncrawford','natelandman']);
      const rows=[],suspects=[],lbPeers=[];
      let idp=0,lbRank=0;
      for(let i=0;i<ranked.length;i++){
        const z=ranked[i],id=String(z.x?.id||''),group=window.groupPos?.(z.x);
        if(group!=='IDP')continue;
        idp++;
        const name=window.playerName?.(id)||id,clean=norm(name),
          p=window.state?.players?.[id]||{},
          isLB=['LB','ILB','MLB','OLB'].includes(String(p.position||'').toUpperCase())
            ||(Array.isArray(p.fantasy_positions)&&p.fantasy_positions.some(q=>['LB','ILB','MLB','OLB'].includes(String(q).toUpperCase()))),
          lbIndex=isLB?++lbRank:null,
          d=window.state?.consensusComposite?.detailsById?.[id]||{},
          audit=window.idpScoringAudit?.(id)||{},
          cv=Number(z.consensus),src=(Array.isArray(d.idpSources)?d.idpSources:[])
           .filter(x=>!String(x).endsWith(' (not listed)')),
          seasons=(audit.seasons||[]).map(x=>({year:x.season,games:x.games,ppg:x.ppg,
           current:x.currentSeason,points:x.points})),
          entry={id,name,position:p.position,team:p.team,age:p.age,years_exp:p.years_exp,
           active:p.active,overall:i+1,idpRank:idp,served:z.value,
           canonical:window.tradeValueNormalizationV139?.canonicalValue?.(z.x),
           modelPrecision:z.marketPrecisionValueV386,
           consensus:cv,consensusRank:d.idpRank,sourceCount:src.length,sources:src,
           sourceDetails:{kind:d.kind,idpValue:d.idpValue,
             singleSourceEvidence:d.idpSingleSourceEvidence||null},
           rawDynastySourceRanks:Object.entries(window.state?.rankings||{})
            .filter(([key,src])=>src?.kind==='idp'||/IDP Show Combined IDP/i.test(key))
            .map(([key,src])=>({source:key,
              rawRank:src?.data?.[String(name).trim().toLowerCase()]??null,
              population:src?.playerCount??Object.keys(src?.data||{}).length}))
            .filter(x=>x.rawRank!==null),
           qualifyingSeasons:audit.qualifyingSeasons,confidence:audit.confidence,
           scoringValue:audit.productionValue,scoringPpg:audit.ppg,
           seasons,lbRank:lbIndex,trace:{
             v25:audit.v25RuntimeTrace?{
               ppgPercentile:audit.v25RuntimeTrace.ppgPercentile,
               relativeAboveP50:audit.v25RuntimeTrace.relativeAboveP50,
               confidence:audit.v25RuntimeTrace.confidence,
               benchmarkP50:audit.v25RuntimeTrace.benchmarkP50,
               benchmarkP99:audit.v25RuntimeTrace.benchmarkP99,
               scoringValue:audit.v25RuntimeTrace.productionValue
             }:null,
             otherContext:audit.otherContextValue,
             modelWeights:audit.modelWeights
           },production:{v25:z.production?.value,context:z.context,
             v72Baseline:z.production?.idpOverallTradeCurveBaselineV72,
             v72Factor:z.production?.idpOverallTradeCurveFactorV72,
             noConsensusFallback:z.production?.idpUnverifiedNoConsensusFallbackV73}};
        if(wanted.has(clean)||clean.includes('landman')||clean.includes('crawford'))
          rows.push(entry);
        if(idp<=100&&(!Number(audit.qualifyingSeasons)||!src.length))
          suspects.push(entry);
        if(isLB&&Number(audit.qualifyingSeasons)>0){
          lbPeers.push(entry);
        }
      }
      const landman=lbPeers.find(x=>norm(x.name)==='natelandman');
      const supported=lbPeers.filter(x=>Number(x.qualifyingSeasons)>=2
          &&Number(x.scoringPpg)>=9&&Number(x.scoringPpg)<=17);
      const sorted=lbPeers.sort((a,b)=>a.lbRank-b.lbRank);
      const top100Idps=ranked.slice(0,100).filter(z=>window.groupPos?.(z.x)==='IDP');
      const top200Idps=ranked.slice(0,200).filter(z=>window.groupPos?.(z.x)==='IDP');
      return{totalRanked:ranked.length,idpTotal:idp,
        idpInOverallTop100:top100Idps.length,idpInOverallTop200:top200Idps.length,
        top100Ids:top100Idps.map(z=>({name:window.playerName?.(z.x.id),id:z.x.id,value:z.value})),
        singleSourcePlayers:lbPeers.filter(z=>z.sourceDetails?.singleSourceEvidence).length,
        spotlights:rows,top100IdpWeakEvidence:suspects.slice(0,35),
        linebackerComparison:{
          landmanId:landman?.id||null,
          eligible:lbPeers.length,
          comparableCount:supported.length,
          directPeers:supported.map(x=>({
            name:x.name,id:x.id,overall:x.overall,idpRank:x.idpRank,lbRank:x.lbRank,
            value:x.canonical,sourceCount:x.sourceCount,consensus:x.consensus,
            qual:x.qualifyingSeasons,ppg:x.scoringPpg,scoringValue:x.scoringValue,
            context:x.trace.otherContext,percentile:x.trace.v25?.ppgPercentile,
            age:x.age,yearsExp:x.years_exp
          })).slice(0,140),
          neighboringLBs:sorted.filter(x=>Math.abs(x.lbRank-(landman?.lbRank||0))<=25)
            .map(x=>({name:x.name,lbRank:x.lbRank,idpRank:x.idpRank,
              overall:x.overall,ppg:x.scoringPpg,seasons:x.qualifyingSeasons,
              consensus:x.consensus,sourceCount:x.sourceCount,score:x.scoringValue,
              context:x.trace.otherContext,value:x.canonical})),
          roleBenchmark:window.idpV25RoleBenchmarkCounterfactual?.().controls
            ?.filter(x=>String(x.id)==='8659')||[]
        }
      };
    });
    console.log('IDP_IDENTITY_EVIDENCE_AUDIT '+JSON.stringify(diagnostic));
    if(diagnostic.idpInOverallTop100>14)throw new Error(
      'IDP single-source retention unexpectedly crowded overall top 100: '+
        diagnostic.idpInOverallTop100);
  }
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
    return {rows,picks,teams,sourceManifest,valuationModel:verifiedModel,idpSmoothingEvidence:verifiedModel==='idp-v114-directional-production'?window.valueHistoryV114EvidenceHealth?.():verifiedModel==='idp-v108-preserved-five-game-v103-historical-lineage'?window.valueHistoryV108EvidenceHealth?.():verifiedModel==='idp-v103-production-smoothing-v102-historical-lineage'?window.valueHistoryV103EvidenceHealth?.():null,idpStageBlobs:verifiedModel==='idp-v114-directional-production'?window.valueHistoryV114StageBlobs:verifiedModel==='idp-v108-preserved-five-game-v103-historical-lineage'?window.valueHistoryV108StageBlobs:null,refresh:window.__fllValueRefresh||null,modeledReady:modeled?.ready===true,modeledVersion:Number(modeled?.meta?.version)||0,consumerReady,consumerCount:engines.length+8,valueParityMismatches,status:String(document.getElementById('updateStatus')?.textContent||'')};
  });
  const sameRows=(a,b)=>{
    if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
    for(let i=0;i<a.length;i++){
      const x=a[i],y=b[i];
      if(String(x?.id)!==String(y?.id)||Number(x?.value)!==Number(y?.value)||Number(x?.overall)!==Number(y?.overall)||Number(x?.posRank)!==Number(y?.posRank)||String(x?.pos)!==String(y?.pos))return false;
    }
    return true;
  };
  let captured=null,lastDiagnosis=null;
  for(let attempt=0;attempt<4;attempt++){
    const first=await captureCurrent();
    await page.waitForTimeout(1500);
    const second=await captureCurrent();
    const stable=sameRows(first.rows,second.rows)&&JSON.stringify(first.sourceManifest)===JSON.stringify(second.sourceManifest)&&first.modeledVersion===second.modeledVersion&&first.valuationModel===second.valuationModel&&JSON.stringify(first.idpSmoothingEvidence)===JSON.stringify(second.idpSmoothingEvidence)&&second.refresh?.inFlight===false&&second.refresh?.phase==='complete'&&second.modeledReady===true&&second.consumerReady===true&&!second.valueParityMismatches?.length&&!/loading|updating|refreshing/i.test(second.status||'');
    if(stable){captured=second;break}
    // Diagnostic evidence is read-only and intentionally bounded. Never
    // hide a failed parity check by accepting a partial history snapshot.
    lastDiagnosis={attempt:attempt+1,firstRows:first.rows?.length||0,
      lastRows:second.rows?.length||0,stableRows:sameRows(first.rows,second.rows),
      stableSources:JSON.stringify(first.sourceManifest)===JSON.stringify(second.sourceManifest),
      firstVersion:first.modeledVersion,lastVersion:second.modeledVersion,
      model:first.valuationModel,modelAfter:second.valuationModel,
      refreshPhase:second.refresh?.phase,refreshInFlight:second.refresh?.inFlight,
      modeledReady:second.modeledReady,consumerReady:second.consumerReady,
      mismatchCount:second.valueParityMismatches?.length||0,
      mismatchSample:(second.valueParityMismatches||[]).slice(0,12),
      status:String(second.status||'').slice(0,140)};
    if(attempt<3)await page.waitForTimeout(2000);
  }
  if(!captured)throw new Error('Scheduled capture never reached stable canonical value parity: '+JSON.stringify(lastDiagnosis));
  const valuationModel=acceptedValuationModel(captured.valuationModel);
  if(!valuationModel)throw new Error('Scheduled capture lacks the approved live valuation model contract');
  if(valuationModel===V114_MODEL&&(!validV114EvidenceHealth(captured.idpSmoothingEvidence)||!directionalStageBlobs||Object.entries(V114_STAGE_BLOBS).some(([p,sha])=>captured.idpStageBlobs?.[p]!==sha)))throw Error('Incomplete V114 source/evidence verification');
  if(valuationModel===V108_MODEL&&(!validV108EvidenceHealth(captured.idpSmoothingEvidence)||Object.entries(V108_STAGE_BLOBS).some(([p,sha])=>captured.idpStageBlobs?.[p]!==sha||v108StageBlobs?.[p]!==sha)))throw Error('VALUE_HISTORY_MODEL_GUARD: incomplete V108 source/evidence verification');
  if(valuationModel===V103_MODEL&&!validV103EvidenceHealth(captured.idpSmoothingEvidence))throw Error('VALUE_HISTORY_MODEL_GUARD: incomplete V103 smoothing evidence');
  if(!Array.isArray(captured.rows)||captured.rows.length<700)throw new Error(`Scheduled capture returned only ${captured.rows?.length||0} player rows`);
  if(captured.rows.some(r=>!Number.isFinite(Number(r?.value))||!Number.isFinite(Number(r?.overall))))throw new Error('Scheduled capture contains non-finite player values/ranks');
  if(!captured.consumerReady||captured.valueParityMismatches?.length)throw new Error(`Scheduled capture diverged across Player Values, Finder, Evaluator or History: ${JSON.stringify(captured.valueParityMismatches)}`);

  // V100 offline acceptance only: preserve full model-stage evidence for the
  // local baseline/candidate pair. No archive, GitHub or Netlify writes.
  if(process.env.V100_AUDIT_FILE){
    const probe=await page.evaluate(()=>typeof window.idpV100EvidenceProbe==='function'
      ?window.idpV100EvidenceProbe('12978'):null);
    console.log('V100_PONDER_EVIDENCE_PROBE '+JSON.stringify(probe));
    const diagnostic=await page.evaluate(()=>window.ensureMaster()
      .filter(z=>z?.x?.type==='player').map(z=>{
        const id=String(z.x.id),p=z.production||{},
          source=window.state?.consensusComposite?.detailsById?.[id]||{},
          sources=(source.idpSources||[]).filter(name=>!String(name).endsWith(' (not listed)'));
        return{id,group:window.groupPos(z.x),unscaledValue:Number(z.value),
          compositeValue:window.state?.consensusComposite?.byId?.[id]??null,
          sourceCount:sources.length,qualifyingSeasons:p.a?.qualifyingSeasons??null,
          fallback:z.fallback===true,
          sourceFreeBreakout:p.idpV100SourceFreeBreakout||null,
          preFallbackValue:p.idpV100PreFallbackValue??null,
          candidateFallbackValue:p.idpV100CandidateFallbackValue??null};
      }));
    mkdirSync(join(process.cwd(),'.tmp'),{recursive:true});
    writeFileSync(process.env.V100_AUDIT_FILE,JSON.stringify({
      contract:'v100-offline-only-model-stage-audit',
      sourceCommit,
      rows:diagnostic
    },null,2)+'\n');
    console.log(JSON.stringify({event:'v100-offline-stage-audit',
      players:diagnostic.length,
      eligible:diagnostic.filter(z=>z.sourceFreeBreakout?.verified===true).length}));
  }

  const t=new Date().toISOString(),fp=fingerprint(captured.rows,captured.picks,captured.teams);
  const snap={version:5,league,t,fingerprint:fp,source:'scheduled',valuation_contract:scheduledContract,valuation_model:valuationModel,provenance:{git_commit:sourceCommit,modeled_version:captured.modeledVersion,consensus_sources:Number(readiness.consensusMarker?.successful)||0,source_manifest:captured.sourceManifest,canonical_parity:'exact',candidate_read_only:candidateModel?true:undefined,model_blob_sha:valuationModel===V114_MODEL?V114_BLOB:valuationModel===V108_MODEL?V108_BLOB:approvedV103||candidateModel===V103_MODEL?V103_BLOB:approvedV102?V102_BLOB:approvedScheduledModel?V101_APPROVED_MODEL_BLOB:undefined,idp_stage_blobs:valuationModel===V114_MODEL?directionalStageBlobs:valuationModel===V108_MODEL?v108StageBlobs:undefined,idp_smoothing_evidence:[V103_MODEL,V108_MODEL,V114_MODEL].includes(valuationModel)?captured.idpSmoothingEvidence:undefined},rows:captured.rows,picks:captured.picks,teams:captured.teams};
  mkdirSync(join(process.cwd(),'.tmp'),{recursive:true});
  writeFileSync(snapshotFile,JSON.stringify(snap,null,2)+'\n');
  // Separate award observation: failures must not fabricate highs or roll
  // back an otherwise valid canonical valuation history capture.
  const highsFile=process.env.ALL_TIME_HIGHS_SCHEDULED_FILE||'.tmp/all-time-highs-scheduled.json';
  let awardCaptureStatus='not-started';
  try{
   const observations=await page.evaluate(()=>window.fleecedAwardHighsScheduledObservation?.());
   if(observations?.team_count!==32||observations?.categories!==20||
      observations?.observations?.length<500||observations?.trade_count<1)
    throw Error('Unverified or incomplete 32-team awards from scheduled runtime');
   writeFileSync(highsFile,JSON.stringify({
    ...observations,canonical_fingerprint:fp,
    model_used:valuationModel,source_commit:sourceCommit
   },null,2)+'\n');
   awardCaptureStatus='captured:'+observations.observations.length;
   console.log('ALL_TIME_HIGHS_SCHEDULED_CAPTURE '+JSON.stringify({
    captured_at:observations.captured_at,records:observations.observations.length,
    trades:observations.trade_count,drafts:observations.draft_count
   }));
  }catch(error){
   awardCaptureStatus='unavailable:'+String(error?.message||error).slice(0,200);
   console.warn('ALL_TIME_HIGHS_SCHEDULED_CAPTURE_UNAVAILABLE',String(error?.stack||error));
  }


  console.log(JSON.stringify({ok:true,runtime:'github-main-local',readiness,canonicalParity:'exact',modeledVersion:captured.modeledVersion,pageErrors:pageErrors.length,failedRequests:failedRequests.length,allTimeHighs:awardCaptureStatus,snapshot:{t,source:'scheduled',count:captured.rows.length,fingerprint:fp}},null,2));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
