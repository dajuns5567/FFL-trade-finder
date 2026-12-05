import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {V102_MODEL,V102_CONTRACT,V102_BLOB,v102Approved,assertV102Runtime,validV102Snapshot,assertV102Archive,assertV102AwardPair} from '../scripts/idp-v102-release-contract.mjs';
const commit='73821571e33ddd5e4df44402c5541cffaa735f81';
const approved={VALUE_HISTORY_SCHEDULED_MODEL:V102_MODEL,VALUE_HISTORY_V102_APPROVED:'1',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule'};
const source=fs.readFileSync(new URL('../valuation-idp-v25-perf.js',import.meta.url));
const snapshot=()=>({version:5,league:'1316867686394769408',source:'scheduled',t:'2026-12-04T21:00:00Z',fingerprint:'abcdef',valuation_model:V102_MODEL,valuation_contract:V102_CONTRACT,provenance:{canonical_parity:'exact',model_blob_sha:V102_BLOB,git_commit:commit,consensus_sources:7,source_manifest:Array.from({length:7},(_,i)=>({name:'publisher'+i,hash:'hash'+i,count:100}))},rows:Array(1151).fill({id:'fixture'}),picks:Array(288).fill({id:'pick'}),teams:Array(32).fill({id:'team'})});
test('V102 runtime must match approved exact scorer, main event, and source revision',()=>{
 assert.equal(assertV102Runtime(approved,source,commit),V102_BLOB);
 assert.throws(()=>assertV102Runtime(approved,Buffer.concat([source,Buffer.from(' ')]),commit),/blob mismatch/);
 assert.throws(()=>assertV102Runtime(approved,source,'bad'),/PROMOTION_GUARD/);
 for(const e of [{},{...approved,VALUE_HISTORY_V102_APPROVED:'0'},{...approved,VALUE_HISTORY_SCHEDULED_MODEL:'idp-v101-verified-role-growth-v100-source-free-lineage'},{...approved,GITHUB_REF:'refs/heads/draft'},{...approved,GITHUB_EVENT_NAME:'push'},{...approved,GITHUB_EVENT_NAME:'pull_request'}]){
  assert.equal(v102Approved(e),false);
  assert.throws(()=>assertV102Runtime(e,source,commit),/PROMOTION_GUARD/);
  assert.throws(()=>assertV102Archive(snapshot(),e),/MODEL_GUARD/);
 }
});
test('V102 archive requires complete exact provenance and distinct model era',()=>{
 const s=snapshot();assert.equal(validV102Snapshot(s),true);assert.doesNotThrow(()=>assertV102Archive(s,approved));
 for(const f of [
  x=>x.provenance.candidate_read_only=true,x=>x.provenance.model_blob_sha='bad',x=>x.provenance.canonical_parity='partial',x=>x.provenance.consensus_sources=6,x=>x.provenance.source_manifest=Array(7).fill({name:'one',hash:'h',count:100}),x=>x.provenance.source_manifest[0].count=0,x=>x.provenance.git_commit='bad',x=>x.valuation_contract='precision-idp-runtime-v101-20261119',x=>x.valuation_model='idp-v101-verified-role-growth-v100-source-free-lineage',x=>x.source='browser',x=>x.rows=[],x=>x.teams.pop(),x=>x.picks=[]
 ]){const bad=snapshot();f(bad);assert.equal(validV102Snapshot(bad),false);assert.throws(()=>assertV102Archive(bad,approved),/MODEL_GUARD/)}
});
test('V102 awards can only pair with an authorized matching durable observation',()=>{
 const s=snapshot(),o={model_used:V102_MODEL,source_commit:commit,canonical_fingerprint:s.fingerprint};
 assert.doesNotThrow(()=>assertV102AwardPair(o,s,approved));
 for(const bad of [{...o,source_commit:'bad'},{...o,canonical_fingerprint:'wrong'},{...o,model_used:'idp-v101-verified-role-growth-v100-source-free-lineage'}])
  assert.throws(()=>assertV102AwardPair(bad,s,approved),/MISMATCH/);
 assert.throws(()=>assertV102AwardPair(o,{...s,provenance:{...s.provenance,candidate_read_only:true}},approved),/MODEL_GUARD/);
 assert.throws(()=>assertV102AwardPair(o,s,{}),/MODEL_GUARD/);
});
