import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {V103_MODEL,V103_CONTRACT,V103_BLOB,v103Approved,assertV103Runtime,validV103EvidenceHealth,validV103Snapshot,assertV103Archive,assertV103AwardPair,assertNoV103ScheduledRollback} from '../scripts/idp-v103-release-contract.mjs';
import {V102_MODEL,V102_CONTRACT,V102_BLOB,assertNoV102ScheduledRollback} from '../scripts/idp-v102-release-contract.mjs';
import {nextDurableHighs} from '../scripts/archive-league-all-time-highs.mjs';
import {CANONICAL_AWARD_KEYS,verifiedCanonicalHighRecords} from '../netlify/functions/lib/league-all-time-highs.mjs';
const sha='f2a9c101c3a92d82c3ba70533a6743c9ba9b7b89';
const approval={VALUE_HISTORY_SCHEDULED_MODEL:V103_MODEL,VALUE_HISTORY_V103_APPROVED:'1',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule'};
const oldApproval={...approval,VALUE_HISTORY_SCHEDULED_MODEL:V102_MODEL,VALUE_HISTORY_V102_APPROVED:'1'};
const health=()=>({schema:1,sourceModel:V102_MODEL,sourceBlob:V102_BLOB,mode:'in-season',season:2026,completedWeek:12,generatedAt:'2026-12-05T00:00:00Z',identityVerified:true,eligible:509,applied:509,noPrior:0,rawParityFailures:0,missingEvidence:0,invalidPrior:0});
const snapshot=()=>({version:5,league:'1316867686394769408',source:'scheduled',t:'2026-12-05T21:00:00Z',fingerprint:'verified-test',valuation_model:V103_MODEL,valuation_contract:V103_CONTRACT,provenance:{canonical_parity:'exact',model_blob_sha:V103_BLOB,git_commit:sha,consensus_sources:7,source_manifest:Array.from({length:7},(_,i)=>({name:'publisher'+i,hash:'hash'+i,count:100})),idp_smoothing_evidence:health()},rows:Array(1151).fill({id:'fixture'}),picks:Array(288).fill({id:'pick'}),teams:Array(32).fill({id:'team'})});
test('exact V103 approval, source and main event required',()=>{
 const src=fs.readFileSync(new URL('../scripts/candidates/valuation-idp-v25-perf-yw3.js',import.meta.url));
 assert.equal(assertV103Runtime(approval,src,sha),V103_BLOB);
 for(const e of [{},{...approval,VALUE_HISTORY_V103_APPROVED:'0'},{...approval,GITHUB_REF:'refs/heads/draft'},{...approval,GITHUB_EVENT_NAME:'push'},oldApproval]){
  assert.equal(v103Approved(e),false);assert.throws(()=>assertV103Runtime(e,src,sha),/PROMOTION_GUARD/);assert.throws(()=>assertV103Archive(snapshot(),e),/MODEL_GUARD/);
 }
 assert.throws(()=>assertV103Runtime(approval,Buffer.concat([src,Buffer.from(' ')]),sha),/PROMOTION_GUARD/);
});
test('complete evidence health required, including early and off season',()=>{
 assert.equal(validV103EvidenceHealth(health()),true);
 for(const h of [{...health(),identityVerified:false},{...health(),applied:508},{...health(),missingEvidence:1},{...health(),invalidPrior:1},{...health(),rawParityFailures:1},{...health(),sourceBlob:'wrong'},{...health(),completedWeek:19}])assert.equal(validV103EvidenceHealth(h),false);
 assert.equal(validV103EvidenceHealth({...health(),completedWeek:1,eligible:0,applied:0}),true);
 assert.equal(validV103EvidenceHealth({...health(),applied:508,noPrior:1}),true);
 assert.equal(validV103EvidenceHealth({...health(),mode:'postseason-offseason',completedWeek:18,eligible:0,applied:0}),true);
});
test('reject shadow, missing evidence, partial sources and false awards pair',()=>{
 const s=snapshot();assert.equal(validV103Snapshot(s),true);assert.doesNotThrow(()=>assertV103Archive(s,approval));
 for(const mutate of [x=>x.provenance.candidate_read_only=true,x=>delete x.provenance.idp_smoothing_evidence,x=>x.provenance.idp_smoothing_evidence.missingEvidence=1,x=>x.provenance.consensus_sources=6,x=>x.valuation_contract='precision-idp-runtime-v103-candidate-readonly-20261205',x=>x.teams.pop()]){
  const bad=snapshot();mutate(bad);assert.equal(validV103Snapshot(bad),false);assert.throws(()=>assertV103Archive(bad,approval),/MODEL_GUARD/);
 }
 const o={model_used:V103_MODEL,source_commit:sha,canonical_fingerprint:s.fingerprint};
 assert.doesNotThrow(()=>assertV103AwardPair(o,s,approval));
 assert.throws(()=>assertV103AwardPair({...o,canonical_fingerprint:'wrong'},s,approval),/MISMATCH/);
});
test('allow only forward V102 to V103 boundary, preserve older imports',()=>{
 const now=snapshot(),old={...now,t:'2026-12-04T21:00:00Z',valuation_model:V102_MODEL,valuation_contract:V102_CONTRACT};
 assert.doesNotThrow(()=>assertNoV102ScheduledRollback([old],[now]));
 assert.doesNotThrow(()=>assertNoV103ScheduledRollback([now],[old]));
 assert.throws(()=>assertNoV103ScheduledRollback([now],[{...old,t:'2026-12-06T00:00:00Z'}]),/MODEL_ROLLBACK/);
});
const award=(model,offset=0,adjust=0)=>({schema_version:1,source:'canonical-live-32-team-awards',captured_at:new Date(Date.now()+offset).toISOString(),team_count:32,trade_count:72,draft_count:120,categories:20,canonical_fingerprint:'verified-test',model_used:model,source_commit:sha,observations:CANONICAL_AWARD_KEYS.flatMap((award_key,i)=>Array.from({length:32},(_,j)=>({award_key,roster_id:String(j+1),score:100+i+j+adjust,detail:'fixture'})))});
test('V103 establishes distinct verified award ledger without rewriting prior model highs',()=>{
 const old=nextDurableHighs(null,award(V102_MODEL),oldApproval);
 const now=nextDurableHighs(old,award(V103_MODEL,1000,-1),approval);
 assert.deepEqual(now.records,old.records);
 assert.deepEqual(now.verified_history_by_model[V102_MODEL],old.verified_records);
 assert.equal(verifiedCanonicalHighRecords(now,'1316867686394769408').length,now.verified_records.length);
 assert.throws(()=>nextDurableHighs(now,award(V102_MODEL,2000),oldApproval),/MODEL_ROLLBACK/);
});
