// Permanent append-only draft observations. The public 5,000-row projection is
// intentionally independent. The caller commits this plan atomically with it.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {mergeDraftRecords,normalizeHistoricalDraftOwner,verifiedAwardRecords} from '../netlify/functions/lib/award-records-durable.mjs';
export const LEDGER_ROOT='value-history/league-awards/draft-observations';
export const LEDGER_INDEX=LEDGER_ROOT+'/index.json';
const SOURCE='github-canonical-draft-observation-ledger';
const CHUNK=500;
const digest=s=>createHash('sha256').update(s).digest('hex');
export const draftObservationKey=x=>[x.season,x.roster_id,x.player_id,x.pick_no,x.captured_value].join('|');
const normalizedKey=x=>draftObservationKey(normalizeHistoricalDraftOwner(x));
const encode=x=>JSON.stringify(x)+'\n';
const validRow=x=>x&&Number.isInteger(x.season)&&x.season>=2020&&x.season<=2100&&/^\d+$/.test(x.roster_id)&&Number(x.roster_id)>=1&&Number(x.roster_id)<=32&&/^\d+$/.test(x.player_id)&&Number.isInteger(x.pick_no)&&x.pick_no>=1&&x.pick_no<=512&&Number.isFinite(x.captured_value)&&x.captured_value>=0&&Number.isFinite(x.delta)&&Number.isFinite(Date.parse(x.captured_at));
export function validateLedger(index,readText){
 assert.equal(index?.schema_version,1);
 assert.equal(index.source,SOURCE);
 assert.equal(index.league_id,'1316867686394769408');
 assert.ok(Array.isArray(index.shards));
 assert.ok(Number.isInteger(index.record_count)&&index.record_count>=0);
 const keys=new Set(),paths=new Set(),rows=[];
 for(const s of index.shards){
  assert.match(s.path,new RegExp('^'+LEDGER_ROOT+'/[a-f0-9]{64}[.]json$'));
  assert.ok(!paths.has(s.path),'Duplicate ledger shard');paths.add(s.path);
  assert.ok(Number.isInteger(s.count)&&s.count>0&&s.count<=CHUNK);
  const raw=readText(s.path);
  assert.equal(digest(raw),s.sha256,'Corrupt ledger shard '+s.path);
  assert.equal(s.path,LEDGER_ROOT+'/'+s.sha256+'.json');
  const chunk=JSON.parse(raw);
  assert.ok(Array.isArray(chunk)&&chunk.length===s.count);
  for(const row of chunk){
   assert.ok(validRow(row),'Invalid durable observation');
   const k=draftObservationKey(row);assert.ok(!keys.has(k),'Duplicate observation '+k);
   keys.add(k);rows.push(row);
  }
 }
 assert.equal(rows.length,index.record_count);
 return rows;
}
export function recoverLegacyRevisions(revisions){
 const rows=[],seen=new Map();
 for(const v of revisions){
  assert.ok(verifiedAwardRecords(v),'Invalid historical archive revision');
  for(const row of v.records){
   assert.ok(validRow(row),'Invalid historical observation');
   const k=draftObservationKey(row),prior=seen.get(k);
   if(prior){
    // A key that aged out of the old 5,000-row window can reappear. Its
    // original observed timestamp/value evidence remains authoritative.
    if(Date.parse(row.captured_at)<Date.parse(prior.captured_at))throw Error('Legacy revisions out of chronological order');
   }else{seen.set(k,row);rows.push(row)}
  }
 }
 return mergeDraftRecords([],rows,{retainAll:true});
}
export function planLedger({index=null,existingRows=[],recoveredRows=[],observedRows=[],capturedAt}){
 assert.ok(Number.isFinite(Date.parse(capturedAt)));
 const known=new Map();
 for(const row of existingRows){assert.ok(validRow(row));const k=normalizedKey(row);assert.ok(!known.has(k));known.set(k,row)}
 if(index)assert.equal(known.size,index.record_count);
 else assert.equal(existingRows.length,0);
 const initialCount=known.size,add=[];
 for(const row of [...recoveredRows,...observedRows]){
  assert.ok(validRow(row),'Refuse malformed observation');
  const k=normalizedKey(row);
  if(!known.has(k)){const normalized=normalizeHistoricalDraftOwner(row);known.set(k,normalized);add.push(normalized)}
 }
 const shards=[...(index?.shards||[])],files=new Map();
 for(let i=0;i<add.length;i+=CHUNK){
  const chunk=add.slice(i,i+CHUNK),raw=encode(chunk),sha256=digest(raw),path=LEDGER_ROOT+'/'+sha256+'.json';
  assert.ok(!shards.some(s=>s.path===path));
  shards.push({path,count:chunk.length,sha256});files.set(path,raw);
 }
 const next=index&&add.length===0?index:{schema_version:1,league_id:'1316867686394769408',source:SOURCE,record_count:known.size,last_append_at:capturedAt,shards};
 if(next!==index)files.set(LEDGER_INDEX,encode(next));
 assert.equal(known.size,initialCount+add.length);
 return {index:next,files,added:add.length,rows:[...known.values()]};
}
export function assertLegacyProjectionCovered(rows,projection){
 const byKey=new Map(rows.map(r=>[normalizedKey(r),r]));
 for(const row of projection.records){
  const durable=byKey.get(normalizedKey(row));
  assert.ok(durable,'Legacy projection observation missing from ledger');
  assert.ok(Date.parse(durable.captured_at)<=Date.parse(row.captured_at),'Ledger lost first observation');
  if(durable.captured_at===row.captured_at)assert.ok(isDeepStrictEqual(normalizeHistoricalDraftOwner(durable),normalizeHistoricalDraftOwner(row)),'Ledger evidence mismatch');
 }
}
