// Local-only V102 scheduled contract rehearsal. Never run a durable writer.
// Simulated process approval is not an Actions repository-variable change.
// Do not upload or preserve an approved-looking test snapshot.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {V102_MODEL,V102_CONTRACT,V102_BLOB,assertV102Archive,assertV102AwardPair,assertNoV102ScheduledRollback} from './idp-v102-release-contract.mjs';
import {assertAwardsMatchCanonicalRefresh} from './awards-canonical-refresh-parity.mjs';
import {nextDurableHighs} from './archive-league-all-time-highs.mjs';
import {verifiedCanonicalHighRecords} from '../netlify/functions/lib/league-all-time-highs.mjs';
import {nextAwardRecords} from '../netlify/functions/lib/award-records-durable.mjs';
assert.equal(process.env.GITHUB_EVENT_NAME,'push');
assert.equal(process.env.GITHUB_REF,'refs/heads/release/idp-v102-small-sample-staging-20261204');
const root=process.argv[2];
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const index=read(root+'/index.json'),prior=read(root+'/all-time-highs.json'),periods=read(root+'/period-and-draft-records.json');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'v102-local-contract-'));
const approved={VALUE_HISTORY_SCHEDULED_MODEL:V102_MODEL,VALUE_HISTORY_V102_APPROVED:'1',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule'};
const env={...process.env,...approved,VALUE_HISTORY_CANDIDATE_MODEL:'',VALUE_HISTORY_READ_ONLY_CANDIDATE:'0',VALUE_HISTORY_SOURCE_COMMIT:process.env.GITHUB_SHA,VALUE_HISTORY_SNAPSHOT_FILE:path.join(tmp,'snapshot.json'),ALL_TIME_HIGHS_SCHEDULED_FILE:path.join(tmp,'highs.json')};
for(const k of Object.keys(env))if(/TOKEN|SECRET|PASSWORD|NETLIFY_AUTH|^NETLIFY_BLOBS_CONTEXT$/i.test(k))delete env[k];
try{
 // The unmodified collector writes ONLY local files. Both actual durable
 // writers are deliberately absent from this subprocess invocation.
 const run=spawnSync(process.execPath,['scripts/value-history-headless-refresh.mjs'],{env,stdio:'inherit',timeout:12*60*1000});
 assert.equal(run.status,0,'actual approved-branch local capture failed');
 const snap=read(env.VALUE_HISTORY_SNAPSHOT_FILE),awards=read(env.ALL_TIME_HIGHS_SCHEDULED_FILE);
 assert.equal(snap.valuation_model,V102_MODEL);
 assert.equal(snap.valuation_contract,V102_CONTRACT);
 assert.equal(snap.provenance.model_blob_sha,V102_BLOB);
 assert.equal(snap.provenance.git_commit,process.env.GITHUB_SHA);
 assert.notEqual(snap.provenance.candidate_read_only,true);
 assertV102Archive(snap,approved);
 assertAwardsMatchCanonicalRefresh(awards,snap);
 assertV102AwardPair(awards,snap,approved);
 assertNoV102ScheduledRollback(index.items,[snap]);
 assert.throws(()=>assertV102Archive(snap,{}),/MODEL_GUARD/);
 const verify=spawnSync(process.execPath,['scripts/verify-scheduled-all-time-highs.mjs'],{env,stdio:'inherit',timeout:60000});
 assert.equal(verify.status,0,'actual scheduled Awards verification failed');
 const next=nextDurableHighs(prior,awards,approved);
 assert.deepEqual(next.verified_history_by_model[prior.model_used],prior.verified_records);
 assert.equal(verifiedCanonicalHighRecords(next,snap.league).length,awards.observations.length);
 const draft=nextAwardRecords(periods,awards);
 for(const p of periods.history)assert.deepEqual(draft.history.find(x=>x.period===p.period),p);
 console.log('V102_APPROVED_LOCAL_ACCEPTANCE '+JSON.stringify({players:snap.rows.length,picks:snap.picks.length,teams:snap.teams.length,consensusSources:snap.provenance.consensus_sources,contract:snap.valuation_contract,blob:snap.provenance.model_blob_sha,parity:snap.provenance.canonical_parity,priorHighsRetained:prior.verified_records.length,newVerifiedHighs:next.verified_records.length,previousDrafts:periods.records.length,nextDrafts:draft.records.length,actualRepositoryApprovalChanged:false,durableWrites:0}));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
