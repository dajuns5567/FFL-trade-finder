import {archiveWriteAuthorized,rejectArchiveWrite,readBoundedJson} from './lib/public-release-authorization.mjs';
import {snapshotsThroughEdition} from './lib/inquirer-market-window.mjs';
import {playerWeeklyMilestoneAwards} from './lib/player-weekly-milestone-awards.mjs';
import {verifiedSleeperCompletedAwardWeek} from './lib/league-award-completion-fallback.mjs';
import {liveTradeWeekLimit,mergeCompletedTradeAuditWeeks} from './lib/trade-history-live-source.mjs';
import {auditedDraftResultsForLeague,resolveCompletedDraftResults,resolveHistoricalTradePick} from './lib/trade-history-draft-lineage.mjs';
import {getPickOrder5050,postCutoverTrade} from './lib/pick-order-5050.mjs';
import {auditHistoricalTradePrices} from '../../fleeced-historical-trade-price-audit-v1.mjs';
import { getStore } from '@netlify/blobs';

const LEAGUE='1316867686394769408';
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const store=()=>getStore('fll-value-history-v2');
function safeStore(){try{return store()}catch(e){console.warn('value-history-store-init',e);return null}}
const ARCHIVE_RAW='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/value-history-data/value-history';
const SCHEDULED_VALUATION_CONTRACT='precision-idp-runtime-20260919';
let archiveIndexCache=null,archiveIndexCacheAt=0;
async function archiveJson(path){
  const r=await fetch(`${ARCHIVE_RAW}/${path}?ts=${Date.now()}`,{headers:{accept:'application/json','user-agent':'FFL-TradeFinder-ValueHistoryArchive/1.0'},cache:'no-store'});
  if(!r.ok)throw new Error(`archive fetch ${r.status}: ${path}`);
  return r.json();
}
async function archiveIndex(){
  const now=Date.now();
  if(archiveIndexCache&&now-archiveIndexCacheAt<30000)return archiveIndexCache;
  try{
    const idx=await archiveJson('index.json');
    archiveIndexCache=idx&&Array.isArray(idx.items)?{...idx,items:idx.items.filter(item=>!isKnownBadHistoryTime(item?.t)),reachable:true,error:null}:{items:[],months:[],reachable:true,error:null};
    archiveIndexCacheAt=now;return archiveIndexCache;
  }catch(e){
    return{items:[],months:[],reachable:false,error:String(e?.message||e)};
  }
}
function archiveItemAtOrBefore(items,targetMs){
  let best=items[0]||null;
  for(const item of items||[]){const ms=new Date(item?.t||'').getTime();if(!Number.isFinite(ms))continue;if(ms<=targetMs)best=item;else break}
  return best;
}
function archiveRelativePath(path){
  const p=String(path||'').replace(/^\/+/, '');
  return p.startsWith('value-history/')?p.slice('value-history/'.length):p;
}
async function archiveSnapshot(item){
  if(!item?.path)return null;
  try{const snap=await archiveJson(archiveRelativePath(item.path));return snap?.t&&Array.isArray(snap?.rows)?snap:null}catch{return null}
}
async function archiveAllSnapshots(){
  const idx=await archiveIndex(),months=[...new Set((idx.months||[]).map(String).filter(Boolean))].sort(),out=[],seen=new Set();
  for(const month of months){
    try{
      const bundle=await archiveJson(`months/${month}.json`);
      for(const snap of bundle?.snapshots||[])if(snap?.t&&Array.isArray(snap.rows)&&!isKnownBadHistoryTime(snap.t)&&!seen.has(String(snap.t))){seen.add(String(snap.t));out.push(snap)}
    }catch(e){console.warn('value-history-archive-month',month,e)}
  }
  // Monthly bundles are an optimization only. The append-only index/per-snapshot files
  // are authoritative, so always backfill any indexed timestamp missing from a bundle.
  for(const item of idx.items||[]){
    const t=String(item?.t||'');
    if(!t||seen.has(t)||isKnownBadHistoryTime(t))continue;
    const snap=await archiveSnapshot(item);
    if(snap?.t&&!seen.has(String(snap.t))){seen.add(String(snap.t));out.push(snap)}
  }
  out.sort((a,b)=>String(a.t).localeCompare(String(b.t)));return out;
}
function mergeSnapshots(...groups){
  const map=new Map();
  for(const group of groups)for(const snap of group||[]){if(!snap?.t||!Array.isArray(snap.rows))continue;map.set(String(snap.t),snap)}
  return[...map.values()].sort((a,b)=>String(a.t).localeCompare(String(b.t)));
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LEGACY_INDEX_KEY='snapshot-index.json';
const LATEST_KEY='latest.json';
const MONTHS_KEY='history-months.json';
const MONTH_INDEX_PREFIX='indexes/';
const LEGACY_MAX=500;
const V346_KTC_CUTOFF_MS=Date.parse('2026-09-08T05:23:00.000Z');
const V346_CLEANUP_KEY='maintenance/v346-ktc-history-scrub.json';
const V348_CLEANUP_KEY='maintenance/v348-consensus-history-scrub.json';
const V348_BAD_WINDOWS=[[Date.parse('2026-09-08T20:00:00.000Z'),Date.parse('2026-09-08T20:01:00.000Z')],[Date.parse('2026-09-08T22:08:00.000Z'),Date.parse('2026-09-08T22:09:00.000Z')]];
const V380_CLEANUP_KEY='maintenance/v380-partial-week-history-scrub.json';
const V380_BAD_WINDOW=[Date.parse('2026-09-10T03:25:00.000Z'),Date.parse('2026-09-10T03:35:00.000Z')];
const V381_CLEANUP_KEY='maintenance/v381-partial-week-history-scrub.json';
const V381_BAD_WINDOW=[Date.parse('2026-09-10T03:20:00.000Z'),Date.parse('2026-09-10T03:46:38.700Z')];
const V391_CLEANUP_KEY='maintenance/v391-remove-20260909-235110-history.json';
const V486_CLEANUP_KEY='maintenance/v486-remove-partial-consensus-after-20260915-0100-et.json';
const V487_CLEANUP_KEY='maintenance/v487-remove-20260915-011941-et-everywhere.json';
const V490_CLEANUP_KEY='maintenance/v490-remove-20260915-0100-through-0157-et.json';
const V491_CLEANUP_KEY='maintenance/v491-remove-latest-bad-snapshot.json';
const V492_CLEANUP_KEY='maintenance/v492b-remove-post-0207-et-bad-history-all-players.json';
const V494_CLEANUP_KEY='maintenance/v494-remove-20260916-0057-through-20260919-1537-et.json';
const V494_BAD_FROM_MS=Date.parse('2026-09-16T04:57:00.000Z');
const V494_BAD_UNTIL_MS=Date.parse('2026-09-19T19:38:00.000Z');
const V494_TRADE_REFERENCE_MINUTE='2026-09-19T22:01';
const V495_CLEANUP_KEY='maintenance/v495-remove-20260919-174721-et-unstable-scheduled.json';
const V495_BAD_TIMES=new Set(['2026-09-19T21:47:21.051Z']);
const V496_CLEANUP_KEY='maintenance/v496-reset-value-history-baseline-20260919-180138-et.json';
const V498_CLEANUP_KEY='maintenance/v498-remove-20260919-190948-et-invalid-scheduled.json';
const V498_BAD_TIMES=new Set(['2026-09-19T23:09:48.738Z']);
const V499_CLEANUP_KEY='maintenance/v499-remove-user-requested-20260919-20-points.json';
const V499_BAD_TIMES=new Set(['2026-09-19T23:38:30.077Z','2026-09-20T06:20:50.829Z','2026-09-20T06:23:39.657Z','2026-09-20T12:25:37.233Z','2026-09-20T16:31:11.607Z','2026-09-20T19:29:04.241Z','2026-09-20T22:29:01.016Z']);
const V500_CLEANUP_KEY='maintenance/v500-remove-existing-scheduled-refresh-points.json';
const V500_EXISTING_SCHEDULED_CUTOFF_MS=Date.parse('2026-09-22T01:15:00.000Z');
const V501_CLEANUP_KEY='maintenance/v501-remove-sep8-sep9-points.json';
const V496_BASELINE_T='2026-09-19T22:01:38.323Z';
const V496_BASELINE_MS=Date.parse(V496_BASELINE_T);
const V492_BAD_FROM_MS=Date.parse('2026-09-15T06:07:00.000Z');
const V492_BAD_UNTIL_MS=Date.parse('2026-09-16T00:20:00.000Z');
const V486_BAD_FROM_MS=Date.parse('2026-09-15T05:00:00.000Z');
// This was a one-time contamination interval, not a permanent cutoff. Future
// headless/page-load/manual snapshots must continue to be accepted and tracked.
const V486_BAD_UNTIL_MS=Date.parse('2026-09-15T05:35:00.000Z');
const V490_BAD_FROM_MS=Date.parse('2026-09-15T05:00:00.000Z');
const V490_BAD_UNTIL_MS=Date.parse('2026-09-15T05:58:00.000Z');
const V391_BAD_WINDOW=[Date.parse('2026-09-10T03:51:00.000Z'),Date.parse('2026-09-10T03:52:00.000Z')];
const isInWindow=(t,[a,b])=>{const ms=new Date(t||'').getTime();return Number.isFinite(ms)&&ms>=a&&ms<b};
const isV380BadTime=t=>isInWindow(t,V380_BAD_WINDOW);
const isV381BadTime=t=>isInWindow(t,V381_BAD_WINDOW);
const isV391BadTime=t=>isInWindow(t,V391_BAD_WINDOW);
const isV486BadTime=t=>{const ms=new Date(t||'').getTime();return Number.isFinite(ms)&&ms>=V486_BAD_FROM_MS&&ms<V486_BAD_UNTIL_MS};
const V487_BAD_WINDOW=[Date.parse('2026-09-15T05:19:00.000Z'),Date.parse('2026-09-15T05:20:00.000Z')];
const isV487BadTime=t=>isInWindow(t,V487_BAD_WINDOW);
const isV490BadTime=t=>{const ms=new Date(t||'').getTime();return Number.isFinite(ms)&&ms>=V490_BAD_FROM_MS&&ms<V490_BAD_UNTIL_MS};
const isV492BadTime=t=>{const ms=new Date(t||'').getTime();return Number.isFinite(ms)&&ms>=V492_BAD_FROM_MS&&ms<V492_BAD_UNTIL_MS};
const isV494BadTime=t=>{const ms=new Date(t||'').getTime();return Number.isFinite(ms)&&ms>=V494_BAD_FROM_MS&&ms<V494_BAD_UNTIL_MS};
const isV495BadTime=t=>V495_BAD_TIMES.has(String(t||''));
const isV496PreBaseline=t=>{const ms=new Date(t||'').getTime();return Number.isFinite(ms)&&ms<V496_BASELINE_MS};
const isV498BadTime=t=>V498_BAD_TIMES.has(String(t||''));
const isV499BadTime=t=>V499_BAD_TIMES.has(String(t||''));
const isKnownBadHistoryTime=t=>isV380BadTime(t)||isV381BadTime(t)||isV391BadTime(t)||isV486BadTime(t)||isV487BadTime(t)||isV490BadTime(t)||isV492BadTime(t)||isV494BadTime(t)||isV495BadTime(t)||isV498BadTime(t)||isV499BadTime(t);

function cleanRows(rows){
  if(!Array.isArray(rows))return[];
  const out=[];
  for(const r of rows){
    const id=String(r?.id||'').trim(),value=Math.round(Number(r?.value)),overall=Math.round(Number(r?.overall)),posRank=Math.round(Number(r?.posRank));
    const pos=String(r?.pos||'').toUpperCase();
    if(!id||!Number.isFinite(value)||value<0||value>12000||!Number.isFinite(overall)||overall<1||overall>10000||!Number.isFinite(posRank)||posRank<1||posRank>10000)continue;
    if(!['QB','RB','WR','TE','IDP'].includes(pos))continue;
    out.push({id,value,overall,pos,posRank});
  }
  return out.slice(0,5000);
}
function cleanPicks(picks){
  if(!Array.isArray(picks))return[];
  const out=[];
  for(const p of picks){
    const id=String(p?.id||'').trim(),value=Math.round(Number(p?.value)),season=Math.round(Number(p?.season)),round=Math.round(Number(p?.round)),original_owner=Math.round(Number(p?.original_owner)),owner=Math.round(Number(p?.owner)),projected_slot=Math.round(Number(p?.projected_slot));
    if(!id||!Number.isFinite(value)||value<0||value>12000||!Number.isFinite(season)||season<2020||season>2100||!Number.isFinite(round)||round<1||round>10||!Number.isFinite(original_owner)||original_owner<1)continue;
    out.push({id,value,season,round,original_owner,owner:Number.isFinite(owner)?owner:0,...(projected_slot>=1&&projected_slot<=32?{projected_slot}:{})});
  }
  return out.slice(0,1000);
}
function cleanTeams(teams){
  if(!Array.isArray(teams))return[];
  const out=[];
  for(const t of teams){
    const id=String(t?.id||'').trim(),value=Math.round(Number(t?.value)),player_count=Math.round(Number(t?.player_count));
    if(!id||!Number.isFinite(value)||value<0||value>500000||!Number.isFinite(player_count)||player_count<0||player_count>100)continue;
    out.push({id,value,player_count});
  }
  out.sort((a,b)=>a.id.localeCompare(b.id));return out.slice(0,100);
}
function fingerprint(rows,picks=[],teams=[]){
  let h=2166136261;
  for(const r of rows){const x=`${r.id}:${r.value}:${r.overall}:${r.posRank}|`;for(let i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)}}
  for(const p of picks){const x=`P:${p.id}:${p.value}:${p.season}:${p.round}:${p.original_owner}:${Number(p.projected_slot)||0}|`;for(let i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)}}
  for(const t of teams){const x=`T:${t.id}:${t.value}:${t.player_count}|`;for(let i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)}}
  return (h>>>0).toString(36);
}
async function retry(fn,wait=120){
  let last;
  for(let attempt=0;attempt<2;attempt++){
    try{return await fn()}catch(e){last=e;if(attempt===0)await sleep(wait)}
  }
  throw last||new Error('value history storage operation failed');
}
async function safeGet(s,key){
  try{return await retry(()=>s.get(key,{type:'json'}),120)}catch{return null}
}
function monthKey(t){
  const d=new Date(t);
  return Number.isFinite(d.getTime())?d.toISOString().slice(0,7):'';
}
function monthIndexKey(month){return`${MONTH_INDEX_PREFIX}${month}.json`}
function normalizeItems(value,limit=Infinity){
  const items=Array.isArray(value?.items)?value.items:[],out=[],seen=new Set();
  for(const x of items){
    const key=String(x?.key||'').trim(),t=String(x?.t||'').trim();
    if(!key||!key.startsWith('snapshots/')||seen.has(key))continue;
    seen.add(key);out.push({key,t});
  }
  out.sort((a,b)=>String(a.t||a.key).localeCompare(String(b.t||b.key)));
  return Number.isFinite(limit)?out.slice(-limit):out;
}
function normalizeMonths(value){
  const months=Array.isArray(value?.months)?value.months.map(String).filter(x=>/^\d{4}-\d{2}$/.test(x)):[];
  return [...new Set(months)].sort();
}
async function readSnapshotsBounded(s,items,batchSize=25){
  const snaps=[];
  for(let i=0;i<items.length;i+=batchSize){
    const batch=items.slice(i,i+batchSize);
    const rows=await Promise.all(batch.map(async item=>{try{return await s.get(item.key,{type:'json'})}catch{return null}}));
    for(const snap of rows)if(snap?.t&&Array.isArray(snap?.rows)&&!isKnownBadHistoryTime(snap.t))snaps.push(snap);
  }
  snaps.sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  return snaps;
}
// Model revisions are tracked as observation metadata, never as a price
// correction. Unattributed legacy history stays intact; historical snapshots
// are never deleted, rewritten, or used as inferred valuation benchmarks.
function valuationModelId(snapshot){
 const raw=String(snapshot?.valuation_model||'').trim();
 // Scheduled capture-contract strings describe the collector, NOT the model.
 // Inferring a model revision from historical valuation_contract metadata
 // fabricates September "model changes" in pre-V90 archives. Only an
 // explicitly supplied, well-formed valuation_model can establish an era.
 return /^[a-z0-9][a-z0-9._:-]{2,95}$/i.test(raw)?raw:null;
}
// Market-only provenance reconciliation for a verified silent handoff:
// the final untagged archive observation may already contain the next
// explicitly tagged model's values. Assign the preceding observation to
// that model ONLY when the full player population is near-identical.
// Do not modify immutable historical snapshots or infer from a single player.
function marketSilentModelBridge(before,tagged){
 if(valuationModelId(before)!==null||valuationModelId(tagged)===null)return false;
 const old=rowMap(before),next=rowMap(tagged),min=Math.min(old.size,next.size);
 if(min<100)return false;
 let shared=0,near=0,totalDiff=0;
 for(const [id,row] of old){
  const other=next.get(id);
  if(!other||String(other.pos)!==String(row.pos))continue;
  const a=Number(row.value),b=Number(other.value);
  if(!Number.isFinite(a)||!Number.isFinite(b))continue;
  shared++;
  const delta=Math.abs(a-b);
  if(delta<=10)near++;
  totalDiff+=delta;
 }
 return shared>=Math.ceil(min*.9)&&near>=Math.ceil(shared*.96)&&
  totalDiff/shared<=6;
}
function effectiveMarketModels(ordered){
 const ids=ordered.map(valuationModelId);
 for(let i=1;i<ordered.length;i++){
  const current=ids[i],previous=ids[i-1];
  if(current&&previous===null&&marketSilentModelBridge(ordered[i-1],ordered[i]))
   ids[i-1]=current;
 }
 return ids;
}
function comparableMarketEra(snaps){
 const ordered=(snaps||[]).filter(x=>x?.t&&Array.isArray(x?.rows))
  .slice().sort((a,b)=>String(a.t).localeCompare(String(b.t)));
 if(!ordered.length)return{snaps:[],model:null,changedAt:null,priorModel:null};
 const modelIds=effectiveMarketModels(ordered),model=modelIds.at(-1);
 // Unversioned history remains unversioned unless population-level evidence
 // identifies a silent transition immediately before a tagged snapshot.
 if(!model&&!modelIds.some(Boolean))
  return{snaps:ordered,model:null,changedAt:null,priorModel:null};
 let first=ordered.length-1;
 while(first>0&&modelIds[first-1]===model)first--;
 return{snaps:ordered.slice(first),model,
  changedAt:first>0?ordered[first].t:null,
  priorModel:first>0?modelIds[first-1]:null};
}
function pointsFromSnapshots(snaps,playerId){
  const points=[];
  for(const snap of snaps){
    const row=snap?.rows?.find?.(r=>String(r.id)===playerId);
    if(row)points.push({t:snap.t,value:row.value,overall:row.overall,pos:row.pos,posRank:row.posRank,valuation_model:valuationModelId(snap)});
  }
  points.sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  return points;
}
async function indexedItemsAll(s){
  const legacy=normalizeItems(await safeGet(s,LEGACY_INDEX_KEY),LEGACY_MAX);
  const months=normalizeMonths(await safeGet(s,MONTHS_KEY));
  const all=[],seen=new Set(),add=item=>{if(item?.key&&!seen.has(item.key)){seen.add(item.key);all.push(item)}};
  for(const item of legacy)add(item);
  for(const month of months){
    const idx=normalizeItems(await safeGet(s,monthIndexKey(month)));
    for(const item of idx)add(item);
  }
  all.sort((a,b)=>String(a.t||a.key).localeCompare(String(b.t||b.key)));
  return{items:all,months,hasPartitioned:months.length>0};
}
async function listSnapshots(s){
  return retry(()=>s.list({prefix:'snapshots/'}),120);
}
async function listedItems(s){
  const listing=await listSnapshots(s);
  return (listing?.blobs||[]).map(b=>({key:b.key,t:''}));
}
async function allItems(s){
  const indexed=await indexedItemsAll(s);
  if(indexed.items.length)return{...indexed,source:indexed.hasPartitioned?'partitioned-index':'legacy-index'};
  try{
    const listed=await listedItems(s);
    return{items:listed,months:[],hasPartitioned:false,source:listed.length?'list':'empty'};
  }catch{return{items:[],months:[],hasPartitioned:false,source:'unavailable'}}
}
async function writeFilteredIndexes(s,keepItems){
  const keep=new Map(keepItems.map(x=>[x.key,x]));
  const legacy=normalizeItems(await safeGet(s,LEGACY_INDEX_KEY),LEGACY_MAX).filter(x=>keep.has(x.key));
  await retry(()=>s.setJSON(LEGACY_INDEX_KEY,{version:2,items:legacy.slice(-LEGACY_MAX)}),120);
  const months=normalizeMonths(await safeGet(s,MONTHS_KEY));
  for(const month of months){
    const key=monthIndexKey(month),items=normalizeItems(await safeGet(s,key)).filter(x=>keep.has(x.key));
    await retry(()=>s.setJSON(key,{version:2,month,items}),120);
  }
}
async function scrubV346KtcContamination(s){
  const marker=await safeGet(s,V346_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[];
  const bad=items.filter(x=>{const ms=new Date(x?.t||'').getTime();return Number.isFinite(ms)&&ms>V346_KTC_CUTOFF_MS});
  const keep=items.filter(x=>!bad.some(b=>b.key===x.key));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v346-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v346-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){
    const snap=await safeGet(s,last.key);
    if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:2,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows),key:last.key,count:snap.rows.length}),120);
  }else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,cutoff:'2026-09-08T05:23:00.000Z',removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V346_CLEANUP_KEY,result),120);return result;
}
async function scrubV348ConsensusContamination(s){
  const marker=await safeGet(s,V348_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[];
  const isBad=item=>{const ms=new Date(item?.t||'').getTime();return Number.isFinite(ms)&&V348_BAD_WINDOWS.some(([a,b])=>ms>=a&&ms<b)};
  const bad=items.filter(isBad),keep=items.filter(item=>!isBad(item));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v348-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v348-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:2,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows),key:last.key,count:snap.rows.length}),120)}
  const result={done:true,windows:['2026-09-08 16:00 EDT','2026-09-08 18:08 EDT'],removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V348_CLEANUP_KEY,result),120);return result;
}
async function scrubV380PartialWeekSnapshot(s){
  const marker=await safeGet(s,V380_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV380BadTime(item?.t)),keep=items.filter(item=>!isV380BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v380-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v380-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:2,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows),key:last.key,count:snap.rows.length}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,window:['2026-09-09 23:25 EDT','2026-09-09 23:35 EDT'],removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V380_CLEANUP_KEY,result),120);return result;
}
async function scrubV381PartialWeekHistory(s){
  const marker=await safeGet(s,V381_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV381BadTime(item?.t)),keep=items.filter(item=>!isV381BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v381-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v381-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows),key:last.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,window:['2026-09-09 23:20 EDT','2026-09-09 23:46:38.700 EDT'],removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V381_CLEANUP_KEY,result),120);return result;
}
async function scrubV391RequestedTimestamp(s){
  const marker=await safeGet(s,V391_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV391BadTime(item?.t)),keep=items.filter(item=>!isV391BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v391-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v391-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows),key:last.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,window:['2026-09-09 23:51 EDT','2026-09-09 23:52 EDT'],removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V391_CLEANUP_KEY,result),120);return result;
}
async function scrubV486PartialConsensus(s){
  const marker=await safeGet(s,V486_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV486BadTime(item?.t)),keep=items.filter(item=>!isV486BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v486-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v486-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows),key:last.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,from:'2026-09-15 01:00 EDT',through:'2026-09-15 01:35 EDT',removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V486_CLEANUP_KEY,result),120);return result;
}
async function scrubV487RequestedTimestamp(s){
  const marker=await safeGet(s,V487_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV487BadTime(item?.t)),keep=items.filter(item=>!isV487BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v487-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v487-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows),key:last.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,window:['2026-09-15 01:19 EDT','2026-09-15 01:20 EDT'],removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V487_CLEANUP_KEY,result),120);return result;
}
async function scrubV490RequestedInterval(s){
  const marker=await safeGet(s,V490_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV490BadTime(item?.t)),keep=items.filter(item=>!isV490BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v490-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v490-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:last.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,window:['2026-09-15 01:00 EDT','2026-09-15 01:58 EDT'],removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V490_CLEANUP_KEY,result),120);return result;
}
async function scrubV491LatestSnapshot(s){
  const marker=await safeGet(s,V491_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],last=items[items.length-1]||null;
  if(!last){const result={done:true,removed:0,completedAt:new Date().toISOString()};await retry(()=>s.setJSON(V491_CLEANUP_KEY,result),120);return result}
  const keep=items.filter(x=>x.key!==last.key);
  try{await retry(()=>s.delete(last.key),120)}catch(e){console.warn('v491-history-delete',last.key,e)}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v491-history-reindex',e)}
  const prior=keep[keep.length-1]||null;
  if(prior){const snap=await safeGet(s,prior.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:prior.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,removed:1,removed_key:last.key,removed_at:last.t||null,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V491_CLEANUP_KEY,result),120);return result;
}
async function scrubV492Post0214History(s){
  const marker=await safeGet(s,V492_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV492BadTime(item?.t)),keep=items.filter(item=>!isV492BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v492-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v492-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:last.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,window:['all players from 2026-09-15 02:07 EDT','before 2026-09-15 20:20 EDT'],removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V492_CLEANUP_KEY,result),120);return result;
}
async function scrubV494RequestedInterval(s){
  const marker=await safeGet(s,V494_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV494BadTime(item?.t)),keep=items.filter(item=>!isV494BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v494-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v494-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:last.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,from:'2026-09-16 00:57 EDT',through:'2026-09-19 15:37 EDT',removed:bad.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V494_CLEANUP_KEY,result),120);return result;
}
async function scrubV495UnstableScheduledSnapshot(s){
  const marker=await safeGet(s,V495_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV495BadTime(item?.t)),keep=items.filter(item=>!isV495BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v495-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v495-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:last.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,removed:bad.length,removed_times:bad.map(x=>x.t),completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V495_CLEANUP_KEY,result),120);return result;
}
async function scrubV498InvalidScheduledSnapshot(s){
  const marker=await safeGet(s,V498_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV498BadTime(item?.t)),keep=items.filter(item=>!isV498BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v498-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v498-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){const snap=await safeGet(s,last.key);if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:last.key,count:snap.rows.length,source:snap.source||null}),120)}
  else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,removed:bad.length,removed_times:bad.map(x=>x.t),reason:'invalid scheduled snapshot used stale valuation logic',completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V498_CLEANUP_KEY,result),120);return result;
}
async function scrubV499UserRequestedSnapshots(s){
  const marker=await safeGet(s,V499_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV499BadTime(item?.t)),keep=items.filter(item=>!isV499BadTime(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v499-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v499-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){
    const snap=await safeGet(s,last.key);
    if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:last.key,count:snap.rows.length,source:snap.source||null}),120)
  }else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,removed:bad.length,removed_times:bad.map(x=>x.t),reason:'user-requested Value History point deletion',completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V499_CLEANUP_KEY,result),120);return result;
}
async function scrubV500ExistingScheduledSnapshots(s){
  const marker=await safeGet(s,V500_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await allItems(s),items=indexed.items||[],bad=[],keep=[];
  for(let i=0;i<items.length;i+=25){
    const batch=items.slice(i,i+25);
    const rows=await Promise.all(batch.map(async item=>({item,snap:await safeGet(s,item.key)})));
    for(const {item,snap} of rows){
      const t=String(snap?.t||item?.t||''),ms=new Date(t).getTime(),scheduled=String(snap?.source||'').toLowerCase()==='scheduled';
      if(scheduled&&Number.isFinite(ms)&&ms<=V500_EXISTING_SCHEDULED_CUTOFF_MS)bad.push({...item,t});
      else keep.push(item);
    }
  }
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v500-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v500-history-reindex',e)}
  const last=keep.slice().sort((a,b)=>String(a.t||a.key).localeCompare(String(b.t||b.key))).at(-1)||null;
  if(last){
    const snap=await safeGet(s,last.key);
    if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:last.key,count:snap.rows.length,source:snap.source||null}),120)
  }else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,removed:bad.length,removed_times:bad.map(x=>x.t),cutoff:new Date(V500_EXISTING_SCHEDULED_CUTOFF_MS).toISOString(),criterion:'source === scheduled',preserved:keep.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V500_CLEANUP_KEY,result),120);return result;
}

async function scrubV501Sep8Sep9Snapshots(s){
  const marker=await safeGet(s,V501_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await allItems(s),items=indexed.items||[],bad=[],keep=[];
  for(const item of items){
    const t=String(item?.t||'');
    if(/^2026-09-(08|09)T/.test(t))bad.push(item);else keep.push(item);
  }
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v501-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v501-history-reindex',e)}
  const last=keep.slice().sort((a,b)=>String(a.t||a.key).localeCompare(String(b.t||b.key))).at(-1)||null;
  if(last){
    const snap=await safeGet(s,last.key);
    if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:last.key,count:snap.rows.length,source:snap.source||null}),120)
  }else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,removed:bad.length,removed_times:bad.map(x=>x.t),criterion:'2026-09-08 or 2026-09-09',preserved:keep.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V501_CLEANUP_KEY,result),120);return result;
}

async function scrubV496BaselineReset(s){
  const marker=await safeGet(s,V496_CLEANUP_KEY);if(marker?.done)return marker;
  const indexed=await indexedItemsAll(s),items=indexed.items||[],bad=items.filter(item=>isV496PreBaseline(item?.t)),keep=items.filter(item=>!isV496PreBaseline(item?.t));
  for(const item of bad){try{await retry(()=>s.delete(item.key),120)}catch(e){console.warn('v496-history-delete',item.key,e)}}
  try{await writeFilteredIndexes(s,keep)}catch(e){console.warn('v496-history-reindex',e)}
  const last=keep[keep.length-1]||null;
  if(last){
    const snap=await safeGet(s,last.key);
    if(snap?.t&&Array.isArray(snap?.rows))await retry(()=>s.setJSON(LATEST_KEY,{version:3,t:snap.t,fingerprint:snap.fingerprint||fingerprint(snap.rows,snap.picks||[],snap.teams||[]),key:last.key,count:snap.rows.length,source:snap.source||null}),120)
  }else await retry(()=>s.delete(LATEST_KEY),120).catch(()=>{});
  const result={done:true,baseline:V496_BASELINE_T,removed:bad.length,remaining:keep.length,completedAt:new Date().toISOString()};
  await retry(()=>s.setJSON(V496_CLEANUP_KEY,result),120);
  return result;
}
async function latestFallback(s,playerId){
  const latest=await safeGet(s,LATEST_KEY),key=String(latest?.key||'').trim();
  if(!key)return{reachable:true,points:[],source:'empty'};
  const snap=await safeGet(s,key);
  if(!snap)return{reachable:false,points:[],source:'latest-unreadable'};
  return{reachable:true,points:pointsFromSnapshots([snap],playerId),source:'latest-fallback'};
}
async function getPlayerHistory(s,playerId){
  const archiveSnaps=await archiveAllSnapshots();
  let indexed={items:[],source:s?'empty':'unavailable'},localSnaps=[];
  if(s){
    try{indexed=await allItems(s);localSnaps=indexed.items.length?await readSnapshotsBounded(s,indexed.items,25):[]}catch(e){indexed={items:[],source:'unavailable',error:String(e?.message||e)}}
  }
  const snaps=mergeSnapshots(archiveSnaps,localSnaps);
  if(snaps.length){
    const source=archiveSnaps.length?(localSnaps.length?'github-archive+netlify-live':'github-archive'):'netlify-live';
    return{points:pointsFromSnapshots(snaps,playerId),source,snapshotCount:snaps.length,partial:indexed.source==='unavailable'&&archiveSnaps.length>0};
  }
  if(s&&indexed.source==='unavailable'){
    const fallback=await latestFallback(s,playerId);
    if(fallback.reachable)return{points:fallback.points,source:fallback.source,snapshotCount:fallback.source==='empty'?0:1,partial:true};
  }
  return{points:[],source:indexed.source==='unavailable'?'unavailable':'empty',snapshotCount:0,partial:indexed.source==='unavailable'};
}
async function getTeamNetHistory(s,playerIds,teamId=''){
  const ids=[...new Set((playerIds||[]).map(String).filter(Boolean))].slice(0,100),wanted=new Set(ids),tid=String(teamId||'').trim();
  if(!ids.length&&!tid)return{points:[],playerCount:0,source:'empty'};
  const archiveSnaps=await archiveAllSnapshots();
  let indexed={items:[],source:s?'empty':'unavailable'},localSnaps=[];
  if(s){
    try{indexed=await allItems(s);localSnaps=indexed.items.length?await readSnapshotsBounded(s,indexed.items,25):[]}catch(e){indexed={items:[],source:'unavailable',error:String(e?.message||e)}}
  }
  const snaps=mergeSnapshots(archiveSnaps,localSnaps);
  if(!snaps.length)return{points:[],playerCount:ids.length,source:indexed.source};
  const points=[];
  for(const snap of snaps){
    const exact=tid?(snap?.teams||[]).find(t=>String(t?.id)===tid):null;
    if(exact&&Number.isFinite(Number(exact.value))){
      points.push({t:snap.t,value:Math.round(Number(exact.value)),playerCount:Number(exact.player_count)||0,teamSnapshot:true,valuation_model:valuationModelId(snap)});
      continue;
    }
    if(!ids.length)continue;
    let value=0,found=0;
    for(const row of snap?.rows||[]){
      if(!wanted.has(String(row?.id)))continue;
      const n=Number(row?.value);if(!Number.isFinite(n))continue;
      value+=n;found++;
    }
    points.push({t:snap.t,value:Math.round(value),playersFound:found,playerCount:ids.length,teamSnapshot:false,valuation_model:valuationModelId(snap)});
  }
  const source=archiveSnaps.length?(localSnaps.length?'github-archive+netlify-live':'github-archive'):'netlify-live';
  return{points,playerCount:points.length?Number(points[points.length-1]?.playerCount)||ids.length:ids.length,source,snapshotCount:snaps.length,partial:indexed.source==='unavailable'&&archiveSnaps.length>0};
}
async function getAllTeamWeekMovement(s,asOf=null){
  const archiveSnaps=await archiveAllSnapshots();
  let indexed={items:[],source:s?'empty':'unavailable'},localSnaps=[];
  if(s){try{indexed=await allItems(s);localSnaps=indexed.items.length?await readSnapshotsBounded(s,indexed.items,25):[]}catch(e){indexed={items:[],source:'unavailable',error:String(e?.message||e)}}}
  const snaps=snapshotsThroughEdition(mergeSnapshots(archiveSnaps,localSnaps).filter(x=>x?.t&&Array.isArray(x?.teams)&&x.teams.length),asOf);
  if(!snaps.length)return{teams:[],player_deltas:[],source:indexed.source,snapshotCount:0,trackingSince:null,latest:null};
  const modelEra=comparableMarketEra(snaps),active=modelEra.snaps;
  const latest=active[active.length-1],latestMs=new Date(latest.t).getTime(),targetMs=latestMs-7*86400000;
  let base=active[0];for(const snap of active){const ms=new Date(snap.t).getTime();if(Number.isFinite(ms)&&ms<=targetMs)base=snap;else if(Number.isFinite(ms)&&ms>targetMs)break}
  const exactSeven=new Date(base.t).getTime()<=targetMs,baseMap=new Map((base.teams||[]).map(x=>[String(x?.id||''),x])),out=[];
  for(const row of latest.teams||[]){
    const id=String(row?.id||''),value=Number(row?.value),prior=baseMap.get(id),baseValue=Number(prior?.value);
    if(!id||!Number.isFinite(value))continue;
    const delta=Number.isFinite(baseValue)?Math.round(value-baseValue):null,pct=Number.isFinite(baseValue)&&baseValue!==0?delta/baseValue*100:null;
    out.push({team_id:id,value:Math.round(value),baseline_value:Number.isFinite(baseValue)?Math.round(baseValue):null,delta,pct,baseline_t:base.t,latest_t:latest.t,period:exactSeven?'7D':'AVAILABLE',player_count:Number(row?.player_count)||0});
  }
  out.sort((a,b)=>(Number(b.delta)||0)-(Number(a.delta)||0)||Number(a.team_id)-Number(b.team_id));

  // Use the exact same baseline/latest snapshots as the team movement window so
  // team-level Week movement and the player movers explaining it cannot drift.
  const basePlayers=new Map((base.rows||[]).map(x=>[String(x?.id||''),x])),playerDeltas=[];
  for(const row of latest.rows||[]){
    const id=String(row?.id||''),value=Number(row?.value),prior=basePlayers.get(id),baseValue=Number(prior?.value);
    if(!id||!Number.isFinite(value)||!Number.isFinite(baseValue))continue;
    const delta=Math.round(value-baseValue);
    if(!delta)continue;
    playerDeltas.push({
      player_id:id,
      value:Math.round(value),
      baseline_value:Math.round(baseValue),
      delta,
      pct:baseValue!==0?delta/baseValue*100:null,
      position:String(row?.pos||''),
      baseline_t:base.t,
      latest_t:latest.t,
      period:exactSeven?'7D':'AVAILABLE'
    });
  }
  playerDeltas.sort((a,b)=>Math.abs(Number(b.delta))-Math.abs(Number(a.delta))||Number(b.delta)-Number(a.delta)||String(a.player_id).localeCompare(String(b.player_id)));

  const source=archiveSnaps.length?(localSnaps.length?'github-archive+netlify-live':'github-archive'):'netlify-live';
  return{teams:out,player_deltas:playerDeltas,source,snapshotCount:snaps.length,trackingSince:active[0].t,latest:latest.t,valuation_model:modelEra.model,model_change_at:modelEra.changedAt,baseline:base.t,period:exactSeven?'7D':'AVAILABLE'};
}
function rowMap(snap){return new Map((snap?.rows||[]).map(r=>[String(r.id),r]))}
function baselineFor(snaps,latestMs,days){
  if(!snaps.length)return null;
  const target=latestMs-days*86400000;
  let best=snaps[0];
  for(const snap of snaps){
    const ms=new Date(snap.t).getTime();
    if(!Number.isFinite(ms))continue;
    if(ms<=target)best=snap;else break;
  }
  return best;
}
function deltaRow(latest,base){
  if(!latest||!base)return null;
  const delta=Number(latest.value)-Number(base.value);
  return{
    id:String(latest.id),value:Number(latest.value),overall:Number(latest.overall),pos:String(latest.pos),posRank:Number(latest.posRank),
    delta,pct:Number(base.value)?delta/Number(base.value)*100:0,
    overallDelta:Number(base.overall)-Number(latest.overall),
    posRankDelta:Number(base.posRank)-Number(latest.posRank),
    fromValue:Number(base.value),fromOverall:Number(base.overall),fromPosRank:Number(base.posRank)
  };
}
function metricsAgainst(latestSnap,baseSnap,firstSeen=null){
  const latest=rowMap(latestSnap),base=rowMap(baseSnap),out=new Map();
  for(const [id,row] of latest){
    const archived=base.get(id),fallback=!archived?firstSeen?.get(id):null,prior=archived||fallback?.row;
    // A first observation is a baseline, never an invented movement.
    if(!prior||String(fallback?.t||baseSnap?.t)===String(latestSnap?.t))continue;
    const d=deltaRow(row,prior);
    if(d){d.baseline_t=archived?baseSnap?.t:fallback.t;d.available_history=!archived;out.set(id,d)}
  }
  return out;
}
function marketPeriod(latest,base,firstSeen=null){
  const metrics=metricsAgainst(latest,base,firstSeen),rows=[...metrics.values()];
  const valueRisers=rows.filter(x=>x.delta>0).sort((a,b)=>b.delta-a.delta||b.value-a.value);
  const valueFallers=rows.filter(x=>x.delta<0).sort((a,b)=>a.delta-b.delta||b.value-a.value);
  const rankRisers=rows.filter(x=>x.overallDelta>0).sort((a,b)=>b.overallDelta-a.overallDelta||b.value-a.value);
  const rankFallers=rows.filter(x=>x.overallDelta<0).sort((a,b)=>a.overallDelta-b.overallDelta||b.value-a.value);
  const posRankRisers=rows.filter(x=>x.posRankDelta>0).sort((a,b)=>b.posRankDelta-a.posRankDelta||b.value-a.value);
  const posRankFallers=rows.filter(x=>x.posRankDelta<0).sort((a,b)=>a.posRankDelta-b.posRankDelta||b.value-a.value);
  return{valueRisers,valueFallers,rankRisers,rankFallers,posRankRisers,posRankFallers,metrics};
}
// Preserve real market moves across valuation-model boundaries without ever
// subtracting prices from DIFFERENT models. Each segment contributes only
// independently observed first-to-last movement under its own model.
// Historical values/ranks are never rewritten or treated as current prices.
function contiguousMarketMovement(snaps,days){
  const ordered=(snaps||[]).filter(s=>s?.t&&Array.isArray(s?.rows))
    .slice().sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  if(!ordered.length)return marketPeriod(null,null);
  const latest=ordered.at(-1),latestMs=Date.parse(latest.t);
  const start=days==null?Date.parse(ordered[0].t):latestMs-days*86400000;
  const inside=ordered.filter(s=>Date.parse(s.t)>=start);
  // An old sparse archive sample is NOT a valid seven-day baseline. Permit
  // only a close preceding observation to anchor the actual requested window.
  const before=days==null?null:ordered.filter(s=>Date.parse(s.t)<start).at(-1);
  const tolerance=days==null?0:Math.min(days>=30?7:1,Math.max(.25,days/5))*86400000;
  const anchor=before&&start-Date.parse(before.t)<=tolerance?before:null;
  const windowed=anchor?[anchor,...inside]:inside;
  const base=windowed[0]||null;
  const groups=[],modelIds=effectiveMarketModels(windowed);
  for(let i=0;i<windowed.length;i++){
    const snap=windowed[i],model=modelIds[i],last=groups.at(-1);
    if(last&&last.model===model)last.snaps.push(snap);
    else groups.push({model,snaps:[snap]});
  }
  const totals=new Map(),current=rowMap(latest);
  let qualifyingSegments=0;
  for(const group of groups){
    if(group.snaps.length<2)continue;
    const first=group.snaps[0],end=group.snaps.at(-1);
    // A player entering after the window's first sample still has a real
    // comparable baseline: their own first recorded value inside the segment.
    // Do not invent prior appearances or bridge a player's model change.
    const firstSeen=new Map();
    for(const snapshot of group.snaps)for(const row of snapshot.rows||[]){
      const id=String(row?.id||'');
      if(id&&!firstSeen.has(id))firstSeen.set(id,{t:snapshot.t,row});
    }
    const actual=marketPeriod(end,first,firstSeen);
    qualifyingSegments++;
    for(const part of actual.metrics.values()){
      const now=current.get(String(part.id));
      if(!now||String(now.pos)!==String(part.pos))continue;
      const id=String(part.id),prev=totals.get(id);
      // Only actual comparable changes accumulate. The switch between models
      // is deliberately excluded from the sum of price and ranking changes.
      totals.set(id,{id,pos:now.pos,value:Number(now.value),overall:Number(now.overall),
        posRank:Number(now.posRank),delta:(prev?.delta||0)+part.delta,
        overallDelta:(prev?.overallDelta||0)+part.overallDelta,
        posRankDelta:(prev?.posRankDelta||0)+part.posRankDelta,
        // Sum only independently VERIFIED percentage changes. Never derive
        // percentage from today's price minus cross-model price deltas.
        pct:(prev?.pct||0)+part.pct,
        fromValue:prev?null:part.fromValue,fromOverall:null,fromPosRank:null,
        baseline_t:prev?.baseline_t||part.baseline_t||first.t,
        available_history:!!(prev?.available_history||part.available_history),
        through_t:end.t,comparable_segments:(prev?.comparable_segments||0)+1,
        measurement:'sum-of-recorded-same-model-movements'});
    }
  }
  const list=[...totals.values()];
  return{
    valueRisers:list.filter(r=>r.delta>0).sort((a,b)=>b.delta-a.delta||b.value-a.value),
    valueFallers:list.filter(r=>r.delta<0).sort((a,b)=>a.delta-b.delta||b.value-a.value),
    rankRisers:list.filter(r=>r.overallDelta>0).sort((a,b)=>b.overallDelta-a.overallDelta||b.value-a.value),
    rankFallers:list.filter(r=>r.overallDelta<0).sort((a,b)=>a.overallDelta-b.overallDelta||b.value-a.value),
    posRankRisers:list.filter(r=>r.posRankDelta>0).sort((a,b)=>b.posRankDelta-a.posRankDelta||b.value-a.value),
    posRankFallers:list.filter(r=>r.posRankDelta<0).sort((a,b)=>a.posRankDelta-b.posRankDelta||b.value-a.value),
    metrics:totals,qualifyingSegments,baseline:base?.t||null
  };
}
function marketFromSnapshots(snaps){
  const ordered=(snaps||[]).filter(s=>s?.t&&Array.isArray(s?.rows)).slice().sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  if(!ordered.length)return{tracking_since:null,latest:null,snapshot_count:0,periods:{'1D':{},'7D':{},'30D':{},'90D':{},'1Y':{},'ALL':{}},marketRows:[],has1:false,has7:false,has30:false,has90:false,has365:false};
  const modelEra=comparableMarketEra(ordered),active=modelEra.snaps;
  const first=active[0],latest=active[active.length-1],latestMs=new Date(latest.t).getTime(),firstMs=new Date(first.t).getTime();
  const bases={
    '1D':baselineFor(active,latestMs,1)||first,
    '7D':baselineFor(active,latestMs,7)||first,
    '30D':baselineFor(active,latestMs,30)||first,
    '90D':baselineFor(active,latestMs,90)||first,
    '1Y':baselineFor(active,latestMs,365)||first,
    'ALL':first
  };
  const firstSeen=new Map(),firstInYear=new Map(),yearStartMs=Date.parse(bases['1Y']?.t);
  for(const snap of active)for(const row of snap.rows||[]){
    const id=String(row?.id||'');
    if(!id)continue;
    if(!firstSeen.has(id))firstSeen.set(id,{t:snap.t,row});
    // A 1Y fallback must be inside the actual 1Y baseline period.
    // Do not resurrect a pre-window price when an asset disappears and returns.
    if(Date.parse(snap.t)>=yearStartMs&&!firstInYear.has(id))firstInYear.set(id,{t:snap.t,row});
  }
  // V98 continuity: do not discard earlier REAL movements from a selected
  // time window just because a valuation model revision landed yesterday.
  // Never calculate a delta ACROSS the model-change boundary.
  const periods={},motions={};
  for(const [label,base] of Object.entries(bases)){
    const days=label==='ALL'?null:label==='1Y'?365:Number(label.slice(0,-1));
    const p=contiguousMarketMovement(ordered,days);
    motions[label]=p.metrics;
    periods[label]={valueRisers:p.valueRisers,valueFallers:p.valueFallers,rankRisers:p.rankRisers,rankFallers:p.rankFallers,posRankRisers:p.posRankRisers,posRankFallers:p.posRankFallers,
      baseline:p.baseline,comparable_segments:p.qualifyingSegments,movement_basis:'same-model-segment-sum'};
  }
  const m1=motions['1D'],m7=motions['7D'],m30=motions['30D'],m365=motions['1Y'],mAll=motions.ALL;
  const latestMap=rowMap(latest);
  const marketRows=[...latestMap.values()].map(r=>{
    const id=String(r.id),d1=m1.get(id),d7=m7.get(id),d30=m30.get(id),d365=m365.get(id),dAll=mAll.get(id);
    return{id,value:r.value,overall:r.overall,pos:r.pos,posRank:r.posRank,delta1:d1?.delta??null,delta7:d7?.delta??null,delta30:d30?.delta??null,delta365:d365?.delta??null,deltaAll:dAll?.delta??null,delta365From:d365?.baseline_t??null,deltaAllFrom:dAll?.baseline_t??null,delta365Available:(d365?.available_history??false)||(!((latestMs-firstMs)>=365*86400000)&&d365!=null),deltaAllAvailable:dAll?.available_history??false,posRankDelta1:d1?.posRankDelta??null,posRankDelta7:d7?.posRankDelta??null,posRankDelta30:d30?.posRankDelta??null,posRankDelta365:d365?.posRankDelta??null,posRankDeltaAll:dAll?.posRankDelta??null,overallDelta7:d7?.overallDelta??null,overallDelta30:d30?.overallDelta??null};
  }).sort((a,b)=>b.value-a.value);
  // The archive never restarts when a valuation model changes. Only the
  // comparable-market baseline restarts; retain the original tracking date.
  const prior=ordered.slice(0,ordered.length-active.length),priorEra=comparableMarketEra(prior).snaps;
  const earlier=priorEra.length>=2?marketPeriod(priorEra.at(-1),priorEra[0]):null;
  return{
    tracking_since:ordered[0].t,comparable_since:first.t,latest:latest.t,snapshot_count:ordered.length,comparable_snapshot_count:active.length,
    archived_era:earlier?{tracking_since:priorEra[0].t,through:priorEra.at(-1).t,
      snapshot_count:priorEra.length,valuation_model:valuationModelId(priorEra.at(-1)),
      valueRisers:earlier.valueRisers.slice(0,10),valueFallers:earlier.valueFallers.slice(0,10)}:null,
    valuation_model:modelEra.model,model_change_at:modelEra.changedAt,prior_valuation_model:modelEra.priorModel,periods,marketRows,
    has1:latestMs-Date.parse(ordered[0].t)>=1*86400000,
    has7:latestMs-Date.parse(ordered[0].t)>=7*86400000,
    has30:latestMs-Date.parse(ordered[0].t)>=30*86400000,
    has90:latestMs-Date.parse(ordered[0].t)>=90*86400000,
    has365:latestMs-Date.parse(ordered[0].t)>=365*86400000
  };
}
function itemAtOrBefore(items,targetMs){
  let best=items[0]||null;
  for(const item of items){
    const ms=new Date(item?.t||'').getTime();
    if(!Number.isFinite(ms))continue;
    if(ms<=targetMs)best=item;else break;
  }
  return best;
}
// Market Dashboard, heat map, position indexes, volatility, highs/lows and
// Full Market History MUST read the identical verified snapshot population.
// The prior Movers endpoint sampled only a subset, while Intelligence
// read every indexed observation: identical windows therefore drifted.
// Monthly archive bundles accelerate reads; index backfill remains authoritative.
let marketSnapshotSourceCache=null,marketSnapshotSourceAt=0,marketSnapshotSourcePending=null;
const MARKET_SOURCE_TTL_MS=30000;
async function getMarketSourceSnapshots(s){
 const now=Date.now();
 if(marketSnapshotSourceCache&&now-marketSnapshotSourceAt<MARKET_SOURCE_TTL_MS)
  return marketSnapshotSourceCache;
 if(marketSnapshotSourcePending)return marketSnapshotSourcePending;
 marketSnapshotSourcePending=(async()=>{
  const archived=await archiveAllSnapshots();
  const indexed=s?await allItems(s):{items:[]};
  const live=s?await readSnapshotsBounded(s,indexed.items||[],25):[];
  // Immutable indexed archive wins if a transient local Blob has the same
  // timestamp; unique newer local observations still extend the timeline.
  const snaps=mergeSnapshots(live,archived);
  if(!snaps.length&&(archived.length||indexed.items?.length))
   throw Error('market snapshots indexed but unreadable');
  return{snaps,archive_snapshot_count:archived.length,
    local_snapshot_count:indexed.items?.length||0};
 })();
 try{
  const result=await marketSnapshotSourcePending;
  marketSnapshotSourceCache=result;marketSnapshotSourceAt=Date.now();
  return result;
 }finally{marketSnapshotSourcePending=null}
}
async function getMarketSummary(s){
 const source=await getMarketSourceSnapshots(s);
 const market=marketFromSnapshots(source.snaps);
 market.archive_snapshot_count=source.archive_snapshot_count;
 market.local_snapshot_count=source.local_snapshot_count;
 market.analytics_source='canonical-complete-archive-and-recent-local';
 return market;
}
// EXACT archived Market Intelligence pipeline from player-signal-layer-r1.
// Read-only analytics of existing archived Value History snapshots.
let marketInsightsCache=null,marketInsightsCacheAt=0;
function marketInsightAverage(snapshot,pos=null,limit=24){
  const rows=(snapshot?.rows||[]).filter(r=>(!pos||String(r?.pos||'')===String(pos))&&Number.isFinite(Number(r?.value))&&Number(r.value)>0).slice().sort((a,b)=>Number(b.value)-Number(a.value)).slice(0,limit);
  if(!rows.length)return{average:null,count:0};
  return{average:rows.reduce((n,r)=>n+Number(r.value),0)/rows.length,count:rows.length};
}
function marketVolatilitySummary(ordered,pos=null,limit=24){
  const series=[];
  for(const snap of ordered||[]){
    const z=marketInsightAverage(snap,pos,limit);
    if(Number.isFinite(Number(z.average))&&z.average>0)series.push({t:snap.t,value:Number(z.average),count:z.count});
  }
  if(series.length<2)return{pos:pos||'OVERALL',available:false,observations:series.length,range_pct:null,avg_step_pct:null,current_index:null};
  const base=series[0].value,indexed=series.map(x=>({...x,index:base>0?x.value/base*100:null})).filter(x=>Number.isFinite(x.index)),
    vals=indexed.map(x=>x.index),high=Math.max(...vals),low=Math.min(...vals),mid=(high+low)/2,
    steps=indexed.slice(1).map((x,i)=>Math.abs((x.index-indexed[i].index)/indexed[i].index*100)).filter(Number.isFinite),
    avgStep=steps.length?steps.reduce((a,b)=>a+b,0)/steps.length:null;
  return{pos:pos||'OVERALL',available:true,observations:indexed.length,constituents:indexed.at(-1)?.count||0,current_index:Number(indexed.at(-1).index.toFixed(2)),high_index:Number(high.toFixed(2)),low_index:Number(low.toFixed(2)),range_pct:mid>0?Number(((high-low)/mid*100).toFixed(2)):null,avg_step_pct:Number.isFinite(avgStep)?Number(avgStep.toFixed(3)):null,tracking_since:indexed[0]?.t||null,through:indexed.at(-1)?.t||null};
}
function marketInsightWindow(ordered,label,days=null){
  if(!ordered.length)return[];
  if(label==='ALL'||days===null||days===undefined)return ordered.slice();
  const windowDays=Number(days);
  if(!Number.isFinite(windowDays)||windowDays<=0)return[];
  const latestMs=Date.parse(ordered.at(-1).t),start=latestMs-windowDays*86400000;
  // Range and volatility observations must be INSIDE the selected
  // window. A prior archive point may anchor a different comparison
  // but must not contaminate the window's high/low range.
  return ordered.filter(s=>{
   const at=Date.parse(s.t);
   return Number.isFinite(at)&&at>=start&&at<=latestMs;
  });
}
function marketInsightRange(snaps,label,historySnaps=snaps){
  const ordered=(snaps||[]).filter(s=>s?.t&&Array.isArray(s?.rows)).slice().sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  if(ordered.length<2)return{label,available:false,snapshot_count:ordered.length,tracking_since:ordered[0]?.t||null,through:ordered.at(-1)?.t||null,position_indexes:[],market_volatility:null,position_volatility:[],player_changes:[],new_highs:[],new_lows:[],volatility:[]};
  const first=ordered[0],latest=ordered.at(-1),positions=['QB','RB','WR','TE','IDP'],position_indexes=[];
  for(const pos of positions){
    const baseSnap=ordered.find(s=>marketInsightAverage(s,pos).count>0)||first,base=marketInsightAverage(baseSnap,pos),z=marketInsightAverage(latest,pos);
    if(!Number.isFinite(z.average))continue;
    position_indexes.push({
      pos,count:z.count,current_avg:Number(z.average.toFixed(2)),
      baseline_avg:Number.isFinite(base.average)?Number(base.average.toFixed(2)):null,
      index:Number.isFinite(base.average)&&base.average>0?Number((z.average/base.average*100).toFixed(2)):null,
      change_pct:Number.isFinite(base.average)&&base.average>0?Number(((z.average-base.average)/base.average*100).toFixed(2)):null,
      baseline_t:baseSnap.t,through_t:latest.t
    });
  }
  const market_volatility=marketVolatilitySummary(ordered,null,300),
    position_volatility=positions.map(pos=>marketVolatilitySummary(ordered,pos,24));
  const prior=new Map(),full=new Map(),firstSeen=new Map();
  for(let i=0;i<ordered.length;i++){
    const snap=ordered[i],isLatest=i===ordered.length-1;
    for(const row of snap.rows||[]){
      const id=String(row?.id||''),value=Number(row?.value);if(!id||!Number.isFinite(value)||value<=0)continue;
      const rowPos=String(row?.pos||'');if(!firstSeen.has(id))firstSeen.set(id,{id,pos:rowPos,value,overall:Number(row?.overall),posRank:Number(row?.posRank),t:snap.t});
      const bucket=full.get(id)||{id,pos:rowPos,positions:new Set(rowPos?[rowPos]:[]),high:value,low:value,high_t:snap.t,low_t:snap.t,observations:0};
      bucket.pos=rowPos||bucket.pos||'';if(rowPos)bucket.positions.add(rowPos);bucket.observations++;
      if(value>bucket.high){bucket.high=value;bucket.high_t=snap.t}
      if(value<bucket.low){bucket.low=value;bucket.low_t=snap.t}
      full.set(id,bucket);
      if(!isLatest){
        const p=prior.get(id)||{high:value,low:value,high_t:snap.t,low_t:snap.t,observations:0};
        p.pos=String(row?.pos||p.pos||'');p.observations++;
        if(value>p.high){p.high=value;p.high_t=snap.t}
        if(value<p.low){p.low=value;p.low_t=snap.t}
        prior.set(id,p);
      }
    }
  }
  const new_highs=[],new_lows=[],volatility=[],player_changes=[];
  // A new high/low is an event anywhere INSIDE the selected market window,
  // not merely a record still standing on the last refresh. Revisit all
  // observations chronologically and record strict crossings versus earlier
  // verified observations in that same period. Retain the latest occurrence
  // per player, including the real event timestamp.
  const recordHighs=new Map(),recordLows=new Map(),seenRecords=new Map();
  // Build the prior record baseline from ALL earlier verified snapshots.
  // Events count only if they occur inside the selected 7D (or other) window.
  // The first observation in a window must not automatically become a
  // record merely because earlier history was excluded from its range.
  const completeHistory=(historySnaps||[]).filter(s=>s?.t&&Array.isArray(s.rows))
    .slice().sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  const windowDays=label==='1Y'?365:/^(1D|7D|30D|90D)$/.test(label)?Number(label.slice(0,-1)):null;
  const latestMs=Date.parse(latest.t);
  const recordWindowStartMs=Number.isFinite(windowDays)?latestMs-windowDays*86400000:Date.parse(ordered[0].t);
  for(const snapshot of completeHistory){
    const eventMs=Date.parse(snapshot.t);
    if(!Number.isFinite(eventMs)||eventMs>latestMs)continue;
    // The index baseline can predate seven days; baseline observations
    // anchor comparisons but cannot themselves count as 7D events.
    const insideWindow=eventMs>=recordWindowStartMs;
    for(const row of snapshot.rows||[]){
      const id=String(row?.id||''),value=Number(row?.value),pos=String(row?.pos||'');
      if(!id||!Number.isFinite(value)||value<=0)continue;
      const aggregate=full.get(id);
      if(!aggregate||(aggregate.positions?.size||0)>1)continue;
      const prev=seenRecords.get(id);
      if(prev){
        if(insideWindow&&value>prev.high)recordHighs.set(id,{id,pos,value,previous_high:prev.high,previous_high_t:prev.high_t,gain:value-prev.high,t:snapshot.t});
        if(insideWindow&&value<prev.low)recordLows.set(id,{id,pos,value,previous_low:prev.low,previous_low_t:prev.low_t,drop:value-prev.low,t:snapshot.t});
      }
      seenRecords.set(id,{
        high:Math.max(prev?.high??value,value),
        low:Math.min(prev?.low??value,value),
        high_t:value>(prev?.high??Infinity)?snapshot.t:(prev?.high_t||snapshot.t),
        low_t:value<(prev?.low??-Infinity)?snapshot.t:(prev?.low_t||snapshot.t)
      });
    }
  }
  new_highs.push(...recordHighs.values());
  new_lows.push(...recordLows.values());
  for(const row of latest.rows||[]){
    const id=String(row?.id||''),value=Number(row?.value),p=prior.get(id),all=full.get(id),rowPos=String(row?.pos||'');
    if(!id||!Number.isFinite(value)||!all)continue;
    const identityClean=(all.positions?.size||0)<=1&&(!all.pos||!rowPos||String(all.pos)===rowPos);
    if(!identityClean)continue;
    const base=firstSeen.get(id),baseValue=Number(base?.value);
    if(base&&String(base.t)!==String(latest.t)&&String(base.pos||rowPos)===rowPos&&Number.isFinite(baseValue)&&baseValue>0){
      const delta=value-baseValue;
      const latestOverall=Number(row?.overall),latestPosRank=Number(row?.posRank),baseOverall=Number(base?.overall),basePosRank=Number(base?.posRank);
      player_changes.push({id,pos:rowPos,value,overall:latestOverall,posRank:latestPosRank,from_value:baseValue,from_overall:Number.isFinite(baseOverall)?baseOverall:null,from_pos_rank:Number.isFinite(basePosRank)?basePosRank:null,from_t:base.t,delta,pct:Number((delta/baseValue*100).toFixed(4)),overall_delta:Number.isFinite(baseOverall)&&Number.isFinite(latestOverall)?baseOverall-latestOverall:null,pos_rank_delta:Number.isFinite(basePosRank)&&Number.isFinite(latestPosRank)?basePosRank-latestPosRank:null,through_t:latest.t});
    }
    const mid=(Number(all.high)+Number(all.low))/2,range=Number(all.high)-Number(all.low),drawdown=Number(all.high)>0?(value-Number(all.high))/Number(all.high)*100:null;
    volatility.push({id,pos:rowPos,value,high:Number(all.high),low:Number(all.low),range,range_pct:mid>0?Number((range/mid*100).toFixed(2)):null,drawdown_pct:Number.isFinite(drawdown)?Number(drawdown.toFixed(2)):null,observations:Number(all.observations)||0,identity_clean:true,high_t:all.high_t,low_t:all.low_t});
  }
  new_highs.sort((a,b)=>b.gain-a.gain||b.value-a.value);new_lows.sort((a,b)=>a.drop-b.drop||b.value-a.value);
  volatility.sort((a,b)=>Number(b.range_pct||0)-Number(a.range_pct||0)||b.range-a.range);
  return{label,available:true,snapshot_count:ordered.length,tracking_since:first.t,through:latest.t,position_indexes,market_volatility,position_volatility,player_changes,new_highs:new_highs.slice(0,50),new_lows:new_lows.slice(0,50),volatility};
}
// Heat maps and indexes must report verified price MOVEMENT across the
// selected window, even when V96/V101 introduced a different price scale.
// marketInsightRange is retained for high/low/volatility records within the
// latest comparable era, while the movement overlays use exactly the same
// segment-summed algorithm already accepted by the Market Movers dashboard.
// No subtraction across valuation-model boundaries, no invented baseline.
function verifiedMarketIntelligenceMovement(allSnapshots,days,recorded){
 const result=contiguousMarketMovement(allSnapshots,days);
 const movements=[...result.metrics.values()].map(row=>({
   id:row.id,pos:row.pos,value:row.value,overall:row.overall,
   posRank:row.posRank,delta:row.delta,pct:Number(row.pct.toFixed(4)),
   from_value:row.comparable_segments===1?row.fromValue:null,
   from_t:row.baseline_t,through_t:row.through_t,
   overall_delta:row.overallDelta,pos_rank_delta:row.posRankDelta,
   comparable_segments:row.comparable_segments,
   measurement:'sum-of-recorded-same-model-movements'
 }));
 const byId=new Map(movements.map(row=>[String(row.id),row]));
 const latest=allSnapshots.at(-1);
 const positions=['QB','RB','WR','TE','IDP'];
 const indexes=[];
 for(const pos of positions){
   const ranked=(latest?.rows||[]).filter(r=>String(r?.pos)===pos&&Number(r?.value)>0)
     .sort((a,b)=>Number(b.value)-Number(a.value)).slice(0,24);
   const confirmed=ranked.map(row=>byId.get(String(row.id))).filter(Boolean);
   if(!ranked.length)continue;
   const avgPct=confirmed.length?confirmed.reduce((sum,row)=>sum+row.pct,0)/confirmed.length:0;
   indexes.push({pos,count:confirmed.length,cohort_count:ranked.length,
     index:confirmed.length?Number((100+avgPct).toFixed(2)):null,
     change_pct:confirmed.length?Number(avgPct.toFixed(2)):null,
     baseline_avg:null,current_avg:null,
     baseline_t:confirmed.map(x=>x.from_t).filter(Boolean).sort()[0]||null,
     through_t:latest?.t||null,
     measurement:'equal-weight-verifiable-same-model-percent-movement',
     comparable_segments:result.qualifyingSegments});
 }
 return{...recorded,player_changes:movements,position_indexes:indexes,
   movement_basis:'sum-of-recorded-same-model-movements',
   movement_segments:result.qualifyingSegments,
   movement_observations:allSnapshots.length};
}
function marketInsightsFromSnapshots(snaps){
 const ordered=(snaps||[]).filter(s=>s?.t&&Array.isArray(s?.rows))
   .slice().sort((a,b)=>String(a.t).localeCompare(String(b.t)));
 const modelEra=comparableMarketEra(ordered),active=modelEra.snaps;
 if(ordered.length<2)return{available:false,snapshot_count:ordered.length,comparable_snapshot_count:active.length,
   valuation_model:modelEra.model,model_change_at:modelEra.changedAt,through:active.at(-1)?.t||null,ranges:{}};
 const definitions={'1D':1,'7D':7,'30D':30,'90D':90,'1Y':365,'ALL':null},ranges={};
 for(const [label,days] of Object.entries(definitions)){
   // Do not count different-era prices as a high/low or a valuation swing.
   // The record/volatility layer stays on the contiguous tagged era.
   const recordSeries=marketInsightWindow(active,label,days);
   const records=marketInsightRange(recordSeries,label,active);
   ranges[label]=verifiedMarketIntelligenceMovement(ordered,days,records);
 }
 const all=ranges.ALL;
 return{available:true,snapshot_count:ordered.length,comparable_snapshot_count:active.length,
   valuation_model:modelEra.model,model_change_at:modelEra.changedAt,
   tracking_since:ordered[0].t,comparable_since:active[0]?.t||null,through:ordered.at(-1).t,
   ranges,position_indexes:all.position_indexes,new_highs:all.new_highs,
   new_lows:all.new_lows,volatility:all.volatility,
   movement_basis:'sum-of-recorded-same-model-movements'};
}
async function getMarketInsights(s){
  const source=await getMarketSourceSnapshots(s);
  const latest=source.snaps.at(-1)?.t||null;
  if(marketInsightsCache&&marketInsightsCache.through===latest&&
      Date.now()-marketInsightsCacheAt<MARKET_SOURCE_TTL_MS)
    return marketInsightsCache;
  const result=marketInsightsFromSnapshots(source.snaps);
  result.analytics_source='canonical-complete-archive-and-recent-local';
  marketInsightsCache=result;marketInsightsCacheAt=Date.now();
  return result;
}

async function appendIndex(s,key,t){
  const legacy=normalizeItems(await safeGet(s,LEGACY_INDEX_KEY),LEGACY_MAX).filter(x=>x.key!==key);
  legacy.push({key,t});legacy.sort((a,b)=>String(a.t||a.key).localeCompare(String(b.t||b.key)));
  await retry(()=>s.setJSON(LEGACY_INDEX_KEY,{version:2,items:legacy.slice(-LEGACY_MAX)}),120);

  const month=monthKey(t);
  if(!month)return;
  const monthKeyName=monthIndexKey(month),monthly=normalizeItems(await safeGet(s,monthKeyName)).filter(x=>x.key!==key);
  monthly.push({key,t});monthly.sort((a,b)=>String(a.t||a.key).localeCompare(String(b.t||b.key)));
  await retry(()=>s.setJSON(monthKeyName,{version:2,month,items:monthly}),120);

  const months=normalizeMonths(await safeGet(s,MONTHS_KEY));
  if(!months.includes(month)){
    months.push(month);months.sort();
    await retry(()=>s.setJSON(MONTHS_KEY,{version:2,months}),120);
  }
}
const SCORING_API='https://api.sleeper.app/v1';
const SCORING_RAW='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/sleeper-data/data/sleeper';
const TRADE_AUDIT_SEASONS=[2024,2025,2026];
let tradeAuditCache=null;
const scoringCache=new Map(),playerMilestoneCache=new Map();
async function scoringJson(url){
  const r=await fetch(url,{headers:{accept:'application/json','user-agent':'FFL-TradeFinder-ValueHistoryScoring/1.0'},cache:'no-store'});
  if(!r.ok)throw new Error(`scoring fetch ${r.status}`);
  return r.json();
}
function weeklyPlayerRow(payload,id){
  if(!payload)return null;
  if(!Array.isArray(payload)){const direct=payload?.[id];if(direct)return direct?.stats&&typeof direct.stats==='object'?direct.stats:direct}
  const rows=Array.isArray(payload)?payload:Object.values(payload||{});
  const row=rows.find(x=>String(x?.player_id||x?.id||'')===String(id));
  return row?(row?.stats&&typeof row.stats==='object'?row.stats:row):null;
}
function leagueScore(stats,scoring){
  let total=0,seen=false;
  for(const [key,weightRaw] of Object.entries(scoring||{})){
    const raw=stats?.[key]??(String(key).startsWith('idp_')?stats?.[String(key).slice(4)]:undefined),weight=Number(weightRaw),value=Number(raw);
    if(!Number.isFinite(weight)||!Number.isFinite(value))continue;
    seen=true;total+=weight*value;
  }
  return seen?Number(total.toFixed(2)):null;
}
function weeklyHasData(weekly){return Object.values(weekly||{}).some(v=>Array.isArray(v)?v.length>0:(v&&typeof v==='object'&&Object.keys(v).length>0))}
async function liveSeasonWeeks(year,maxWeek=18){
  const count=Math.max(0,Math.min(18,Number(maxWeek)||0));
  const pairs=await Promise.all(Array.from({length:count},async(_,i)=>{const week=i+1;try{return[week,await scoringJson(`${SCORING_API}/stats/nfl/regular/${year}/${week}`)]}catch{return[week,{}]}}));
  return Object.fromEntries(pairs);
}
async function scoringSeasonWeeks(year,currentSeason,currentCompletedWeek=18){
  const isCurrent=Number(year)===Number(currentSeason),limit=isCurrent?Math.max(0,Math.min(18,Number(currentCompletedWeek)||0)):18,key=String(year)+'|'+(isCurrent?limit:'final'),cached=scoringCache.get(key),now=Date.now();
  if(cached&&now-cached.t<(isCurrent?30000:86400000))return cached.weekly;
  let weekly={};
  if(isCurrent){
    weekly=await liveSeasonWeeks(year,limit);
    // Sleeper's current-season endpoint may return several successful weeks
    // while the most recently finalized week's response is missing/partial.
    // A single successful older week must not suppress the verified archive
    // fallback for Week 10 (or any future completed week).
    const archived=await scoringJson(`${SCORING_RAW}/${year}/weekly-stats.json?ts=${Date.now()}`).catch(()=>({}));
    for(let week=1;week<=limit;week++){
      const historical=archived?.[week]||archived?.[String(week)];
      if(!historical)continue;
      const rows=new Map();
      for(const row of scoringPayloadRows(historical))
        if(row.id&&row.stats&&Object.keys(row.stats).length)rows.set(row.id,row.stats);
      for(const row of scoringPayloadRows(weekly[week]))
        if(row.id&&row.stats&&Object.keys(row.stats).length)rows.set(row.id,row.stats);
      if(rows.size)weekly[week]=Object.fromEntries(rows);
    }
  }else{
    weekly=await scoringJson(`${SCORING_RAW}/${year}/weekly-stats.json?ts=${Date.now()}`).catch(()=>({}));
    if(!weeklyHasData(weekly))weekly=await liveSeasonWeeks(year,18);
  }
  scoringCache.set(key,{t:now,weekly});return weekly;
}
function scoringPayloadRows(payload){
  if(!payload)return[];
  if(Array.isArray(payload))return payload.map((row,i)=>({id:String(row?.player_id||row?.id||i),stats:row?.stats&&typeof row.stats==='object'?row.stats:row}));
  return Object.entries(payload||{}).map(([key,row])=>({id:String(row?.player_id||row?.id||key),stats:row?.stats&&typeof row.stats==='object'?row.stats:row}));
}
function weeklyAwardGroup(position){
  const p=String(position||'').toUpperCase();
  if(['QB','RB','WR','TE'].includes(p))return'offense';
  if(['DL','DE','DT','NT','EDGE','LB','DB','CB','S'].includes(p))return'defense';
  return'';
}
function nflWeekStartIso(season,week){
  const y=Number(season),w=Number(week);if(!y||!w)return null;
  const sep1=new Date(Date.UTC(y,8,1)),firstMonday=1+((8-sep1.getUTCDay())%7),kickoff=new Date(Date.UTC(y,8,firstMonday+3+(w-1)*7));
  return kickoff.toISOString();
}
async function canonicalWeeklyAwards(origin){
  try{
    const shared=getStore('fleeced-league-hub',{consistency:'strong'});
    const saved=await shared.get('awards/weekly.json',{type:'json'});
    const records=Array.isArray(saved?.records)?saved.records:Array.isArray(saved)?saved:[];
    const trusted=records.filter(record=>{
      const season=Number(record?.season),week=Number(record?.week);
      if(!Number.isInteger(season)||!Number.isInteger(week)||week<1||week>17)return false;
      const verified=record?.award_source==='sleeper-finalized-matchups'&&
        Number(record?.verified_roster_count)===32;
      const newsroom=Number(record?.newsroom_editorial_revision)>=39&&
        record?.newsroom_engine==='v31-forward';
      if(!verified&&!newsroom)return false;
      return ['offense','defense'].every(group=>{
        const winner=record?.players_of_week?.[group];
        return winner?.player_id&&winner.points!=null&&Number.isFinite(Number(winner.points));
      })&&Array.isArray(record?.manager_awards)&&
        ['highest-scorer','lowest-scorer'].every(type=>
          record.manager_awards.some(a=>a?.type===type));
    });
    if(trusted.length)return trusted;
  }catch(error){
    console.warn('player-weekly-awards-shared-read-unavailable',String(error?.message||error));
  }
  // Keep the previous browser/public endpoint fallback where the Blob cache
  // is unavailable. No unverified score may mint an award in either path.
  try{
    const base=String(origin||'').replace(/\/$/,'');if(!base)return[];
    const r=await fetch(`${base}/.netlify/functions/league-hub?weekly_awards=1`,
      {headers:{accept:'application/json','user-agent':'FFL-TradeFinder-ValueHistoryScoring/1.0'},cache:'no-store'});
    if(!r.ok)return[];
    const payload=await r.json();
    return Array.isArray(payload?.records)?payload.records:[];
  }catch{return[]}
}
// Independent Sleeper matchup finalization, not the Inquirer publication
// cursor or NFL's calendar week, authorizes new Player-of-the-Week badges.
let verifiedAwardWeekCache=null,verifiedAwardWeekCacheAt=0;
async function verifiedCompletedAwardWeek(origin,season,nflState){
 const base=String(origin||'').replace(/\/$/,'');
 if(verifiedAwardWeekCache?.season===season&&Date.now()-verifiedAwardWeekCacheAt<30000)
  return verifiedAwardWeekCache.week;
 // Team-protected Deploy Previews reject internal same-origin function fetches.
 // Instead, verify identical Sleeper matchup completion + applied standings.
 const protectedPreview=/^https:\/\/deploy-preview-\d+--/.test(base);
 if(base&&!protectedPreview)try{
  const response=await fetch(`${base}/.netlify/functions/league-hub?league_latest=1`,
   {headers:{accept:'application/json','user-agent':'FFL-TradeFinder-ValueHistoryScoring/1.0'},cache:'no-store'});
  if(response.ok){
   const data=await response.json(),week=Number(data?.week);
   if(data?.available===true&&Number(data?.season)===Number(season)&&
     Number.isInteger(week)&&week>=1&&week<=17&&
     Array.isArray(data?.teams)&&data.teams.length===32&&
     new Set(data.teams.map(row=>String(row?.roster_id??''))).size===32&&
     data.teams.every(row=>row?.roster_id!=null&&row?.points!=null&&
      row?.opponent_points!=null&&Number.isFinite(Number(row.points))&&
      Number.isFinite(Number(row.opponent_points)))){
    verifiedAwardWeekCache={season,week};verifiedAwardWeekCacheAt=Date.now();
    return week;
   }
  }
 }catch(error){
  console.warn('player-weekly-awards-verified-hub-read-unavailable',String(error?.message||error));
 }
 const week=await verifiedSleeperCompletedAwardWeek({
  season,nflState,leagueId:LEAGUE,
  read:path=>scoringJson(SCORING_API+path)
 });
 if(week>0){
  verifiedAwardWeekCache={season,week};verifiedAwardWeekCacheAt=Date.now();
 }
 return week;
}
async function scoringMilestones(playerId){
  const origin=String(arguments[1]||''),cacheKey=String(playerId),cachedMilestone=playerMilestoneCache.get(cacheKey),now=Date.now();
  if(cachedMilestone&&now-cachedMilestone.t<60000)return cachedMilestone.value;
  try{
    const [league,players,canonicalRecords,nflState]=await Promise.all([
      scoringJson(`${SCORING_API}/league/${LEAGUE}`),
      scoringJson(`${SCORING_API}/players/nfl`).catch(()=>({})),
      canonicalWeeklyAwards(origin),
      scoringJson(`${SCORING_API}/state/nfl`).catch(()=>({}))
    ]),currentSeason=Number(league?.season),currentCompletedWeek=Number(nflState?.season)>Number(league?.season)?18:
      Math.max(0,Math.min(18,(Number(nflState?.week)||1)-1)),scoring=league?.scoring_settings||{};
    if(!currentSeason||!Object.keys(scoring).length)return null;
    const verifiedCurrentWeek=await verifiedCompletedAwardWeek(origin,currentSeason,nflState);
    const years=[currentSeason,currentSeason-1,currentSeason-2,currentSeason-3],weeklyByYear={},canonicalByKey=new Map((canonicalRecords||[]).filter(r=>r?.players_of_week).map(r=>[Number(r.season)+'|'+Number(r.week),r]));
    await Promise.all(years.map(async y=>weeklyByYear[y]=await scoringSeasonWeeks(y,currentSeason,currentCompletedWeek)));
    let highWeek=null,highSeason=null,highPpg=null;const weeklyAwards=[];
    for(const year of years){
      let total=0,games=0;
      for(let week=1;week<=18;week++){
        const payload=weeklyByYear[year]?.[week],row=weeklyPlayerRow(payload,playerId);
        if(row){const points=leagueScore(row,scoring);if(points!=null){games++;total+=points;if(!highWeek||points>highWeek.points)highWeek={points,season:year,week}}}
        const canonical=canonicalByKey.get(Number(year)+'|'+Number(week));
        // Canonical League Hub awards are authoritative. During a weekly
        // cache lag, fall back to the identical completed-week Sleeper scoring
        // calculation for BOTH the current season and historical seasons.
        // Never infer an award from an in-progress or missing stat feed.
        const awards=playerWeeklyMilestoneAwards({
          playerId,season:year,week,currentSeason,currentCompletedWeek,
          canonical,payload,players,scoring,score:leagueScore,
          verifiedCompletedWeek:year<currentSeason?17:Math.min(17,currentCompletedWeek,verifiedCurrentWeek)
        });
        for(const award of awards)weeklyAwards.push({
          ...award,week_started_at:nflWeekStartIso(year,week)
        });
      }
      total=Number(total.toFixed(2));
      if(games>=8){
        const ppg=Number((total/games).toFixed(2));
        if(!highSeason||total>highSeason.points)highSeason={points:total,season:year,games};
        if(!highPpg||ppg>highPpg.points)highPpg={points:ppg,season:year,games,total};
      }
    }
    weeklyAwards.sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week));
    const value={source:'Sleeper weekly regular-season stats + league scoring settings',weeklyAwardSource:'Fleeced locked completed-week awards with historical Sleeper fallback',qualifyingSeasonMinimumGames:8,highWeek,highSeason,highPpg,weeklyAwards,refreshedAt:new Date().toISOString()};
    playerMilestoneCache.set(cacheKey,{t:Date.now(),value});return value;
  }catch(e){console.warn('value-history-scoring',e);return null}
}
async function tradeJson(url){
  const r=await fetch(url,{headers:{accept:'application/json','user-agent':'FFL-TradeFinder-TradeHistory/1.0'},cache:'no-store'});
  if(!r.ok)throw new Error(`trade history fetch ${r.status}`);
  return r.json();
}
function auditUrl(season,file){return`${SCORING_RAW}/league-audit/${season}/${file}.json?ts=${Date.now()}`}
function historicalTeamNames(users,rosters){
  const userById=new Map((users||[]).map(u=>[String(u?.user_id||''),u])),out={};
  for(const r of rosters||[]){
    const rid=String(r?.roster_id||'');if(!rid)continue;const u=userById.get(String(r?.owner_id||''))||{};
    out[rid]=String(u?.metadata?.team_name||u?.display_name||`Roster ${rid}`);
  }
  return out;
}
async function exactDraftResultMap(league){
  // Completed audited seasons use immutable reconstructed ownership, not mutable draft-board metadata.
  const audited=auditedDraftResultsForLeague(league);if(audited)return audited;
  const leagueId=String(league?.league_id||'');if(!leagueId)return new Map();
  const drafts=await tradeJson(`${SCORING_API}/league/${leagueId}/drafts`).catch(()=>[]),out=new Map(),ambiguous=new Set();
  for(const meta of Array.isArray(drafts)?drafts:[]){
    const draftId=String(meta?.draft_id||'');if(!draftId)continue;
    const [draft,picks,tradedPicks]=await Promise.all([
      tradeJson(`${SCORING_API}/draft/${draftId}`).catch(()=>null),
      tradeJson(`${SCORING_API}/draft/${draftId}/picks`).catch(()=>null),
      tradeJson(`${SCORING_API}/draft/${draftId}/traded_picks`).catch(()=>null)
    ]);
    const mapped=resolveCompletedDraftResults({draft,draftId,picks,tradedPicks});
    for(const [key,result] of mapped){
      if(out.has(key)&&(out.get(key)?.player_id!==result.player_id||out.get(key)?.draft_id!==result.draft_id||out.get(key)?.pick_no!==result.pick_no||out.get(key)?.drafted_by_roster_id!==result.drafted_by_roster_id)){ambiguous.add(key);out.delete(key)}
      else if(!ambiguous.has(key))out.set(key,result);
    }
  }
  return out;
}
function normalizeCompletedTrade(tx,week,season,teamNames,draftResults,draftSeasonTeamNames={}){
  if(tx?.type!=='trade'||tx?.status!=='complete')return null;
  const rosterIds=[...new Set((tx.roster_ids||[]).map(String).filter(Boolean))],adds=tx.adds&&typeof tx.adds==='object'?tx.adds:{},picks=Array.isArray(tx.draft_picks)?tx.draft_picks:[];
  const createdMs=Number(tx.status_updated||tx.created),created=Number.isFinite(createdMs)?new Date(createdMs).toISOString():null;
  if(!created||rosterIds.length<2)return null;
  const sides=rosterIds.map(rosterId=>({
    roster_id:rosterId,
    player_ids:Object.entries(adds).filter(([,rid])=>String(rid)===rosterId).map(([id])=>String(id)),
    picks:picks.filter(p=>String(p?.owner_id||'')===rosterId).map(p=>{
      const pickSeason=String(p?.season||''),round=Number(p?.round)||null,original=p?.roster_id==null?null:String(p.roster_id),mapped=resolveHistoricalTradePick(tx,p,draftResults);
      const selectingRoster=mapped?.drafted_by_roster_id||null,selectionNames=draftSeasonTeamNames[pickSeason]||(String(season)===pickSeason?teamNames:{});
      return{season:pickSeason,round,original_roster_id:original,drafted_player_id:mapped?.player_id||null,draft_slot:mapped?.draft_slot||null,pick_no:mapped?.pick_no||null,draft_id:mapped?.draft_id||null,draft_result_source:mapped?.source||null,draft_completed_at:mapped?.draft_completed_at||null,settlement_status:mapped?.settlement_status||null,received_by_roster_id:rosterId,drafted_by_roster_id:selectingRoster,drafted_by_team_name:selectingRoster?selectionNames?.[selectingRoster]||null:null};
    })
  }));
  return{id:String(tx.transaction_id||''),created,season:Number(season)||null,week:Number(week)||null,roster_ids:rosterIds,team_names:teamNames||{},sides,...(Array.isArray(tx.waiver_budget)&&tx.waiver_budget.length?{hasWaiverBudget:true}:{})};
}
async function importedCompletedTrades({forceLive=false}={}){
  const now=Date.now();if(!forceLive&&tradeAuditCache&&now-tradeAuditCache.t<60000)return tradeAuditCache.value;
  // Historical audits are immutable snapshots, not a live transaction feed.
  // The 2026 audit stopped refreshing after the early season; check Sleeper
  // directly for current-week completed transactions on every cache refresh.
  const seasonBundles=await Promise.all(TRADE_AUDIT_SEASONS.map(async season=>{
    const [transactions,league,users,rosters]=await Promise.all([
      tradeJson(auditUrl(season,'transactions')),
      tradeJson(auditUrl(season,'league')),
      tradeJson(auditUrl(season,'users')),
      tradeJson(auditUrl(season,'rosters'))
    ]);
    const teamNames=historicalTeamNames(users,rosters);
    return{season,transactions,league,teamNames};
  }));
  const liveBundle=seasonBundles.find(bundle=>Number(bundle.season)===Number(seasonBundles.at(-1)?.season));
  const liveSeason=Number(liveBundle?.season)||0;
  let liveStatus={state:'unavailable',season:liveSeason,checked_through_week:null,failed_weeks:[]};
  let liveTeamNames={};
  if(liveBundle&&liveSeason){
    const state=await tradeJson(`${SCORING_API}/state/nfl`).catch(()=>null);
    const through=liveTradeWeekLimit(state,liveSeason);
    const results=await Promise.allSettled(Array.from({length:through},(_,i)=>
      tradeJson(`${SCORING_API}/league/${String(liveBundle.league?.league_id||LEAGUE)}/transactions/${i+1}`)));
    const weeks={},failed=[];
    for(let i=0;i<results.length;i++){
      const result=results[i];
      if(result.status==='fulfilled'&&Array.isArray(result.value))weeks[i+1]=result.value;
      else failed.push(i+1);
    }
    // Keep original audited team names for historical trades; only newly
    // recovered live transactions use the current Sleeper manager/team names.
    const [users,rosters]=await Promise.all([
      tradeJson(`${SCORING_API}/league/${String(liveBundle.league?.league_id||LEAGUE)}/users`).catch(()=>null),
      tradeJson(`${SCORING_API}/league/${String(liveBundle.league?.league_id||LEAGUE)}/rosters`).catch(()=>null)
    ]);
    if(Array.isArray(users)&&Array.isArray(rosters))
      liveTeamNames=historicalTeamNames(users,rosters);
    liveBundle.transactions=mergeCompletedTradeAuditWeeks(liveBundle.transactions,weeks);
    liveStatus={state:failed.length?'partial':'current',season:liveSeason,
      checked_through_week:through,failed_weeks:failed};
    if(failed.length)console.warn('trade-history-live-sleeper-partial',
      {season:liveSeason,failed_weeks:failed});
  }
  const combinedDraftResults=new Map(),ambiguous=new Set();
  for(const bundle of seasonBundles){
    const draftResults=await exactDraftResultMap(bundle.league);
    for(const [key,mapped] of draftResults){
      if(combinedDraftResults.has(key)&&(combinedDraftResults.get(key)?.player_id!==mapped?.player_id||combinedDraftResults.get(key)?.draft_id!==mapped?.draft_id||combinedDraftResults.get(key)?.pick_no!==mapped?.pick_no||combinedDraftResults.get(key)?.drafted_by_roster_id!==mapped?.drafted_by_roster_id)){ambiguous.add(key);combinedDraftResults.delete(key)}
      else if(!ambiguous.has(key))combinedDraftResults.set(key,mapped);
    }
  }
  for(const key of ambiguous)combinedDraftResults.delete(key);
  const draftSeasonTeamNames=Object.fromEntries(seasonBundles.map(b=>[String(b.season),b.teamNames]));
  const trades=[],seen=new Set();
  for(const bundle of seasonBundles)for(const [week,rows] of Object.entries(bundle.transactions||{}))
    for(const tx of Array.isArray(rows)?rows:[]){
      const t=normalizeCompletedTrade(tx,week,bundle.season,tx.__live_trade?
        {...bundle.teamNames,...liveTeamNames}:bundle.teamNames,combinedDraftResults,draftSeasonTeamNames);
      if(!t)continue;
      const id=Number(bundle.season)+'|'+String(t.id||t.created+'|'+t.roster_ids.join(','));
      if(seen.has(id))continue;
      seen.add(id);trades.push(t);
    }
  trades.sort((a,b)=>String(b.created).localeCompare(String(a.created)));
  const value={trades,live_trade_feed:liveStatus};
  tradeAuditCache={t:now,value};return value;
}
function closestSnapshotItem(items,targetMs,maxGapMs=36*3600000){
  let best=null,bestGap=Infinity;
  for(const item of items||[]){
    const ms=new Date(item?.t||'').getTime();if(!Number.isFinite(ms))continue;
    const gap=Math.abs(ms-targetMs);if(gap<bestGap){bestGap=gap;best=item}
  }
  return best&&bestGap<=maxGapMs?best:null;
}
function playerValuesFromMap(side,map){
  const ids=side?.player_ids||[],values=[],missing=[];
  for(const id of ids){const row=map.get(String(id)),n=Number(row?.value);if(Number.isFinite(n))values.push({id:String(id),value:Math.round(n)});else missing.push(String(id))}
  return{values,missing,complete:missing.length===0,total:values.reduce((n,x)=>n+x.value,0)};
}
function pickMap(snap){return new Map((snap?.picks||[]).map(p=>[String(p.id),p]))}
function pickValuesFromSide(side,map){
  const values=[],missing=[];
  for(const p of side?.picks||[]){
    const id=`pick-${Number(p?.season)||0}-${Number(p?.round)||0}-${Number(p?.original_roster_id)||0}`,row=map.get(id),n=Number(row?.value);
    if(Number.isFinite(n)){const projected_slot=Math.round(Number(row?.projected_slot));values.push({id,value:Math.round(n),season:Number(p.season),round:Number(p.round),original_roster_id:Number(p.original_roster_id)||null,...(projected_slot>=1&&projected_slot<=32?{projected_slot}:{})})}else missing.push(id);
  }
  return{values,missing,complete:missing.length===0,total:values.reduce((n,x)=>n+x.value,0)};
}
async function completedTradeHistory(s,{forceLive=false,priceAudit=false}={}){
  const {trades,live_trade_feed}=await importedCompletedTrades({forceLive});
  // The dated trade snapshot's VALUE remains immutable. The displayed
  // projected pick order only changes for trades completed after Sep 24, 2026.
  // A transaction in week N uses the preceding fully completed week (N-1);
  // never use later results to fabricate its original trade-time draft rank.
  const afterCutover=trades.filter(t=>postCutoverTrade(t)&&(t.sides||[]).some(side=>(side.picks||[]).length));
  const weeks=[...new Set(afterCutover.map(t=>Math.max(1,Math.min(14,Number(t.week)-1))).filter(Number.isFinite))];
  const rankByWeek=new Map();
  await Promise.all(weeks.map(async week=>{
    try{
      const rows=await getPickOrder5050(LEAGUE,week);
      if(rows.length===32)rankByWeek.set(week,Object.fromEntries(rows.map(row=>[String(row.id),row.projectedSlot])));
    }catch(e){console.warn('trade-time-pick-order-unavailable',week,String(e?.message||e))}
  }));
  for(const trade of afterCutover){
    const completedWeek=Math.max(1,Math.min(14,Number(trade.week)-1)),slots=rankByWeek.get(completedWeek);
    trade.ranking_at_trade=slots?{method:'50% record rank + 50% points-for rank',
      standings_week:completedWeek,season:trade.season,slots}:null;
  }
  const archiveSnaps=await archiveAllSnapshots();
  let localSnaps=[],localState=s?'empty':'unavailable';
  if(s){
    try{
      const indexed=await allItems(s);localState=indexed.source;
      localSnaps=indexed.items.length?await readSnapshotsBounded(s,indexed.items,25):[];
    }catch(e){localState='unavailable'}
  }
  const snaps=mergeSnapshots(archiveSnaps,localSnaps);
  const emptyTrade=t=>({...t,trade_snapshot_t:null,current_snapshot_t:null,sides:t.sides.map(side=>({...side,then_players:[],then_players_complete:false,then_picks:[],then_picks_complete:false,current_players:[],current_players_complete:false}))});
  if(!snaps.length)return{source:'Sleeper audited transactions (2024–2026) + live current-season Sleeper trades + exact Sleeper draft results',live_trade_feed,history_source:localState,tracking_since:null,latest:null,trades:trades.map(emptyTrade),...(priceAudit?{historical_price_audit:auditHistoricalTradePrices(trades.map(trade=>({trade,snapshot:null})))}:{})};
  const latestSnap=snaps[snaps.length-1],latestMap=rowMap(latestSnap||{rows:[]});
  const closestSnap=ms=>{let best=null;for(const snap of snaps){const sm=new Date(snap?.t||'').getTime();if(!Number.isFinite(sm))continue;if(sm<=ms)best=snap;else break}return best};
  const requestedTradeReference=snaps.find(snap=>String(snap?.t||'').slice(0,16)===V494_TRADE_REFERENCE_MINUTE)||null;
  const priceEntries=[];
  const out=trades.map(trade=>{
    const ms=new Date(trade.created).getTime(),inRequestedWindow=Number.isFinite(ms)&&ms>=V494_BAD_FROM_MS&&ms<V494_BAD_UNTIL_MS,histSnap=inRequestedWindow?requestedTradeReference:(Number.isFinite(ms)?closestSnap(ms):null),histMap=rowMap(histSnap||{rows:[]}),histPickMap=pickMap(histSnap||{picks:[]});
    if(priceAudit)priceEntries.push({trade,snapshot:histSnap,reference:inRequestedWindow?'requested-2026-09-19-1801-et':null});
    const sides=trade.sides.map(side=>{
      const then=histSnap?playerValuesFromMap(side,histMap):{values:[],missing:[...(side.player_ids||[])],complete:false,total:null},thenPicks=histSnap?pickValuesFromSide(side,histPickMap):{values:[],missing:(side.picks||[]).map(p=>`pick-${p.season}-${p.round}-${p.original_roster_id}`),complete:false,total:null},current=playerValuesFromMap(side,latestMap);
      return{...side,then_players:then.values,then_players_complete:Boolean(histSnap&&then.complete),then_player_total:histSnap&&then.complete?then.total:null,then_picks:thenPicks.values,then_picks_complete:Boolean(histSnap&&thenPicks.complete),then_pick_total:histSnap&&thenPicks.complete?thenPicks.total:null,current_players:current.values,current_players_complete:current.complete,current_player_total:current.complete?current.total:null};
    });
    return{...trade,trade_snapshot_t:histSnap?.t||null,trade_snapshot_reference:inRequestedWindow?'requested-2026-09-19-1801-et':null,current_snapshot_t:latestSnap?.t||null,sides};
  });
  const historySource=archiveSnaps.length?(localSnaps.length?'github-archive+netlify-live':'github-archive'):'netlify-live';
  return{source:'Sleeper audited transactions (2024–2026) + live current-season Sleeper trades + exact Sleeper draft results',live_trade_feed,history_source:historySource,tracking_since:snaps[0]?.t||null,latest:latestSnap?.t||null,trades:out,...(priceAudit?{historical_price_audit:auditHistoricalTradePrices(priceEntries)}:{})};
}
async function health(s){
  const arch=await archiveIndex();
  let latest=null,indexed={items:[],source:s?'empty':'unavailable'};
  if(s){latest=await safeGet(s,LATEST_KEY);try{indexed=await allItems(s)}catch(e){indexed={items:[],source:'unavailable',error:String(e?.message||e)}}}
  const archiveCount=(arch.items||[]).length,liveCount=(indexed.items||[]).length,total=Math.max(archiveCount,liveCount);
  return{
    ok:archiveCount>0||liveCount>0||indexed.source!=='unavailable',
    storage:archiveCount>0||liveCount>0?'reachable':(indexed.source==='unavailable'&&!arch.reachable?'unavailable':'degraded'),
    source:archiveCount&&liveCount?'github-archive+netlify-live':archiveCount?'github-archive':liveCount?'netlify-live':indexed.source,
    snapshotCount:total,latest:latest?.t||arch.latest||null,
    components:{
      githubArchive:{reachable:arch.reachable!==false,snapshotCount:archiveCount,latest:arch.latest||null,error:arch.error||null},
      netlifyLive:{reachable:indexed.source!=='unavailable',snapshotCount:liveCount,latest:latest?.t||null,error:indexed.error||null}
    }
  };
}

export { monthKey, marketFromSnapshots, baselineFor, marketInsightsFromSnapshots, marketInsightRange };

export default async (req,context)=>{
  try{
    const denied=rejectArchiveWrite(req,context);if(denied)return denied;
    const url=new URL(req.url),s=safeStore();
    // Deploy Previews are experimental branches; never let their page loads
    // overwrite the canonical league's shared history or run cleanup writes.
    // Check both the request hostname and Netlify's runtime deploy context.
    const isDeployPreview=/^(?:deploy-preview-\d+|[a-f0-9]{24})--precious-dango-fb4633\.netlify\.app$/i.test(url.hostname)||process.env.CONTEXT==='deploy-preview';
    const readonlyPreview=isDeployPreview||(req.method==='GET'&&url.searchParams.get('readonly_preview')==='1');
    if(s&&!readonlyPreview&&req.method==='POST'&&archiveWriteAuthorized(req,context)){
      try{await scrubV346KtcContamination(s)}catch(e){console.warn('v346-history-scrub',e)}
      try{await scrubV348ConsensusContamination(s)}catch(e){console.warn('v348-history-scrub',e)}
      try{await scrubV380PartialWeekSnapshot(s)}catch(e){console.warn('v380-history-scrub',e)}
      try{await scrubV381PartialWeekHistory(s)}catch(e){console.warn('v381-history-scrub',e)}
      try{await scrubV391RequestedTimestamp(s)}catch(e){console.warn('v391-history-scrub',e)}
      try{await scrubV486PartialConsensus(s)}catch(e){console.warn('v486-history-scrub',e)}
      try{await scrubV487RequestedTimestamp(s)}catch(e){console.warn('v487-history-scrub',e)}
      try{await scrubV490RequestedInterval(s)}catch(e){console.warn('v490-history-scrub',e)}
      try{await scrubV491LatestSnapshot(s)}catch(e){console.warn('v491-history-scrub',e)}
      try{await scrubV492Post0214History(s)}catch(e){console.warn('v492-history-scrub',e)}
      try{await scrubV494RequestedInterval(s)}catch(e){console.warn('v494-history-scrub',e)}
      try{await scrubV495UnstableScheduledSnapshot(s)}catch(e){console.warn('v495-history-scrub',e)}
      try{await scrubV498InvalidScheduledSnapshot(s)}catch(e){console.warn('v498-history-scrub',e)}
      try{await scrubV499UserRequestedSnapshots(s)}catch(e){console.warn('v499-history-scrub',e)}
      try{await scrubV500ExistingScheduledSnapshots(s)}catch(e){console.warn('v500-history-scrub',e)}
      try{await scrubV501Sep8Sep9Snapshots(s)}catch(e){console.warn('v501-history-scrub',e)}
    }
    if(req.method==='GET'){
      if(url.searchParams.get('archive_export')==='1'){
        if(!s)return json({error:'netlify live buffer unavailable'},503);
        const indexed=await allItems(s),sinceMs=new Date(String(url.searchParams.get('since')||'')).getTime();
        const items=(indexed.items||[]).filter(item=>{const ms=new Date(item?.t||'').getTime();return !Number.isFinite(sinceMs)||!Number.isFinite(ms)||ms>sinceMs});
        const snapshots=await readSnapshotsBounded(s,items,25);
        return json({schema_version:1,league_id:LEAGUE,source:'netlify-live-buffer',snapshot_count:snapshots.length,snapshots});
      }
      if(url.searchParams.get('health')==='1'){
        const h=await health(s);
        return json(h,h.ok?200:503);
      }
      if(url.searchParams.get('team_highs')==='1'){
        const archived=await archiveAllSnapshots().catch(()=>[]),indexed=s?await allItems(s).catch(()=>({items:[]})):{items:[]},live=s?await readSnapshotsBounded(s,indexed.items||[],25).catch(()=>[]):[],snaps=mergeSnapshots(archived,live),highs={};
        for(const snap of snaps)for(const row of snap?.teams||[]){const id=String(row?.id||''),value=Number(row?.value);if(!id||!Number.isFinite(value))continue;if(!highs[id]||value>highs[id].value)highs[id]={team_id:id,value:Math.round(value),t:snap.t}}
        return json({team_highs:true,highs:Object.values(highs),snapshot_count:snaps.length,history_state:snaps.length?'ok':'empty'});
      }
      if(url.searchParams.get('market_insights')==='1'){
        const insights=await retry(()=>getMarketInsights(s),180);
        return json({market_insights:true,...insights,history_state:insights.available?'ok':'empty'});
      }
      if(url.searchParams.get('market')==='1'){
        const market=await retry(()=>getMarketSummary(s),180);
        return json({market,history_state:'ok'});
      }
      if(url.searchParams.get('trades')==='1'){
        const result=await retry(()=>completedTradeHistory(s,{forceLive:url.searchParams.get('trades_fresh')==='1',priceAudit:url.searchParams.get('historical_price_audit')==='1'}),180);
        return json(result);
      }
      if(url.searchParams.get('player_scoring')==='1'){
        const playerId=String(url.searchParams.get('player_id')||'').trim();
        if(!/^[A-Za-z0-9_-]{1,64}$/.test(playerId))return json({error:'Valid player_id required'},400);
        const milestones=await scoringMilestones(playerId,url.origin);
        return json({player_id:playerId,scoring_milestones:milestones});
      }
      if(url.searchParams.get('team_net_all')==='1'){
        const result=await retry(()=>getAllTeamWeekMovement(s,url.searchParams.get('inquirer_as_of')),180);
        return json({team_net_all:true,...result});
      }
      if(url.searchParams.get('team_net')==='1'){
        const ids=String(url.searchParams.get('player_ids')||'').split(',').map(x=>x.trim()).filter(Boolean),teamId=String(url.searchParams.get('team_id')||'').trim();
        if(ids.length>256||ids.some(id=>! /^[A-Za-z0-9_-]{1,64}$/.test(id))||(teamId&&(!/^\d{1,2}$/.test(teamId)||Number(teamId)<1||Number(teamId)>32)))return json({error:'Invalid team history selection'},400);
        const result=await retry(()=>getTeamNetHistory(s,ids,teamId),180);
        return json({team_net:true,points:result.points||[],player_count:result.playerCount||0,history_state:result.source,snapshot_count:result.snapshotCount||0});
      }
      const playerId=String(url.searchParams.get('player_id')||'').trim();
      if(!/^[A-Za-z0-9_-]{1,64}$/.test(playerId))return json({error:'Valid player_id required'},400);
      const result=await retry(()=>getPlayerHistory(s,playerId),180);
      return json({player_id:playerId,points:result.points||[],scoring_milestones:null,history_state:result.source,snapshot_count:result.snapshotCount||0,partial:!!result.partial});
    }
    if(req.method!=='POST')return json({error:'method not allowed'},405);
    if(isDeployPreview)return json({error:'deploy previews are read-only for canonical value history'},403);
    if(!s)return json({error:'live history store unavailable'},503);
    const parsed=await readBoundedJson(req,2*1024*1024);if(parsed.error)return parsed.error;const body=parsed.body;
    if(String(body?.league||'')!==LEAGUE)return json({error:'league mismatch'},400);
    const rows=cleanRows(body?.rows),picks=cleanPicks(body?.picks),teams=cleanTeams(body?.teams),source=['scheduled','page-load','manual-update'].includes(String(body?.source||''))?String(body.source):'page-load';
    if(rows.length<100)return json({error:'incomplete snapshot'},400);
    rows.sort((a,b)=>a.id.localeCompare(b.id));picks.sort((a,b)=>a.id.localeCompare(b.id));
    const fp=fingerprint(rows,picks,teams);
    const t=new Date().toISOString(),key=`snapshots/${t.replace(/[:.]/g,'-')}.json`;
    const suppliedModel=String(body?.valuation_model||'').trim();
    // V94/V95 snapshots retain their original models. A new verified
    // source-reliability consensus curve is V96 and must not be mixed into
    // either existing market-movement era.
    const valuationModel=/^(?:idp-v94-v92-balanced-stable-veteran|idp-v95-verified-production-floor-v92-balanced|idp-v96-single-source-continuous-v95-evidence)$/.test(suppliedModel)?suppliedModel:null;
    if(!valuationModel)return json({error:'verified IDP valuation-model contract required; snapshot not stored'},409);
    const snapshot={version:5,league:LEAGUE,t,fingerprint:fp,source,
      valuation_contract:source==='scheduled'?SCHEDULED_VALUATION_CONTRACT:null,
      valuation_model:valuationModel,rows,picks,teams};
    await retry(()=>s.setJSON(key,snapshot),120);
    await appendIndex(s,key,t);
    await retry(()=>s.setJSON(LATEST_KEY,{version:3,t,fingerprint:fp,key,count:rows.length,source}),120);
    return json({ok:true,stored:true,t,source,valuation_model:valuationModelId(snapshot),count:rows.length,pick_count:picks.length,team_count:teams.length});
  }catch(e){
    console.error('value-history',e);
    return json({error:'history unavailable'},503);
  }
};


// Netlify edge admission limit: cap costly calls across warm instances.
// A minute of normal concurrent league use fits within this budget.
export const config={rateLimit:{action:'rate_limit',aggregateBy:'domain',windowSize:60,windowLimit:600}};
