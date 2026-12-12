// Synthetic contract fixtures only; no archive reads or writes.
import assert from 'node:assert/strict';
import {V108_MODEL,V108_CONTRACT,V108_BLOB,V108_RAW_MODEL,V108_RAW_BLOB,V108_STAGE_BLOBS,v108Approved,assertV108Runtime,validV108EvidenceHealth,validV108Snapshot,assertV108Archive,assertV108AwardPair,assertNoV108ScheduledRollback} from './idp-v108-release-contract.mjs';
const revision='a'.repeat(40),t='2026-12-08T23:00:00Z';
const env={VALUE_HISTORY_SCHEDULED_MODEL:V108_MODEL,VALUE_HISTORY_V108_APPROVED:'1',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule'};
const health={schema:1,sourceModel:V108_RAW_MODEL,sourceBlob:V108_RAW_BLOB,mode:'in-season',season:2026,completedWeek:13,generatedAt:t,identityVerified:true,eligible:400,applied:398,noPrior:2,rawParityFailures:0,missingEvidence:0,invalidPrior:0};
const snap={version:5,league:'1316867686394769408',source:'scheduled',t,fingerprint:'synthetic-only',valuation_model:V108_MODEL,valuation_contract:V108_CONTRACT,provenance:{git_commit:revision,canonical_parity:'exact',model_blob_sha:V108_BLOB,idp_stage_blobs:{...V108_STAGE_BLOBS},idp_smoothing_evidence:health,consensus_sources:7,source_manifest:Array.from({length:7},(_,i)=>({name:'test-'+i,hash:'fixture',count:1}))},rows:Array.from({length:1000},()=>({})),picks:Array.from({length:96},()=>({})),teams:Array.from({length:32},()=>({}))};
assert.equal(v108Approved(env),true);
assert.equal(v108Approved({...env,GITHUB_REF:'refs/heads/preview'}),false);
assert.equal(v108Approved({...env,VALUE_HISTORY_V108_APPROVED:'0'}),false);
assert.equal(v108Approved({...env,GITHUB_EVENT_NAME:'pull_request'}),false);
assert.throws(()=>assertV108Runtime(env,{},revision),/missing source/);
assert.throws(()=>assertV108Runtime(env,{'valuation-idp-v25-perf.js':'tampered'},revision),/source mismatch/);
assert.equal(validV108EvidenceHealth(health),true);
for(const mutation of [{sourceBlob:'b'.repeat(40)},{sourceModel:'old'},{identityVerified:false},{eligible:0,applied:0,noPrior:0},{applied:397},{rawParityFailures:1},{missingEvidence:1},{invalidPrior:1},{completedWeek:19},{generatedAt:'invalid'}]){
 assert.equal(validV108EvidenceHealth({...health,...mutation}),false,JSON.stringify(mutation));
}
assert.equal(validV108EvidenceHealth({...health,mode:'postseason-offseason',eligible:0,applied:0,noPrior:0}),true);
assert.equal(validV108Snapshot(snap),true);
assert.doesNotThrow(()=>assertV108Archive(snap,env));
assert.throws(()=>assertV108Archive(snap,{...env,GITHUB_REF:'refs/heads/preview'}));
for(const p of [{candidate_read_only:true},{canonical_parity:'wrong'},{consensus_sources:6},{idp_stage_blobs:{}},{idp_stage_blobs:{...V108_STAGE_BLOBS,'valuation-idp-v36.js':'b'.repeat(40)}},{idp_smoothing_evidence:{...health,missingEvidence:1}}]){
 assert.equal(validV108Snapshot({...snap,provenance:{...snap.provenance,...p}}),false);
}
const awards={model_used:V108_MODEL,source_commit:revision,canonical_fingerprint:snap.fingerprint};
assert.doesNotThrow(()=>assertV108AwardPair(awards,snap,env));
assert.throws(()=>assertV108AwardPair({...awards,canonical_fingerprint:'mismatch'},snap,env));
const old={...snap,t:'2026-12-07T00:00:00Z',valuation_model:'idp-v103-production-smoothing-v102-historical-lineage',valuation_contract:'precision-idp-runtime-v103-20261205'};
const archive=[old,snap];const before=JSON.stringify(archive);
assert.doesNotThrow(()=>assertNoV108ScheduledRollback(archive,[old]));
assert.doesNotThrow(()=>assertNoV108ScheduledRollback(archive,[{...snap,t:'2026-12-09T00:00:00Z'}]));
assert.throws(()=>assertNoV108ScheduledRollback(archive,[{...old,t:'2026-12-09T00:00:00Z'}]),/ROLLBACK/);
assert.throws(()=>assertNoV108ScheduledRollback(archive,[{...snap,t:'2026-12-09T00:00:00Z',provenance:{...snap.provenance,idp_stage_blobs:{}}}]),/ROLLBACK/);
assert.equal(JSON.stringify(archive),before);
console.log('V108 proposed publication contract synthetic checks PASS; no publication authorized');
