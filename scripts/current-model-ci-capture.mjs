// Current production-model read-only CI. Do not grant actual repository
// approvals. Never invoke archive writers or persist simulated metadata.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {currentModelCiEnv} from './current-model-ci-env.mjs';
import {V103_MODEL,V103_CONTRACT,V103_BLOB,validV103EvidenceHealth,assertV103Archive,assertV103AwardPair} from './idp-v103-release-contract.mjs';
import {validateScheduledHighs} from './archive-league-all-time-highs.mjs';
import {assertAwardsMatchCanonicalRefresh} from './awards-canonical-refresh-parity.mjs';
const env=currentModelCiEnv();
env.VALUE_HISTORY_SNAPSHOT_FILE||='.tmp/current-model-ci-snapshot.json';
env.ALL_TIME_HIGHS_SCHEDULED_FILE||='.tmp/current-model-ci-highs.json';
const mode=process.argv[2]||'capture';
assert.ok(['capture','navigation'].includes(mode));
const args=mode==='navigation'?['scripts/navigation-live-runner-v656.mjs']:['scripts/value-history-headless-refresh.mjs'];
if(mode==='navigation')env.FFL_CI_CURRENT_MODEL='1';
const run=spawnSync(process.execPath,args,{env,stdio:'inherit',timeout:18*60*1000});
assert.equal(run.status,0,'Read-only V103 browser capture failed');
const s=JSON.parse(readFileSync(env.VALUE_HISTORY_SNAPSHOT_FILE,'utf8'));
const o=JSON.parse(readFileSync(env.ALL_TIME_HIGHS_SCHEDULED_FILE,'utf8'));
assert.equal(s.valuation_model,V103_MODEL);
assert.equal(s.provenance.candidate_read_only,true);
assert.equal(s.provenance.git_commit,env.VALUE_HISTORY_SOURCE_COMMIT);
assert.equal(s.provenance.model_blob_sha,V103_BLOB);
assert.ok(validV103EvidenceHealth(s.provenance.idp_smoothing_evidence));
assert.equal(s.provenance.canonical_parity,'exact');
assert.ok(s.provenance.consensus_sources>=7);
assert.ok(s.rows.length>=1000);
assert.ok(s.picks.length>=96);
assert.equal(s.teams.length,32);
assertAwardsMatchCanonicalRefresh(o,s);
// Only in-memory fixture for testing the existing scheduled validators.
const approval={VALUE_HISTORY_SCHEDULED_MODEL:V103_MODEL,VALUE_HISTORY_V103_APPROVED:'1',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule'};
assert.throws(()=>assertV103Archive(s,approval),/MODEL_GUARD/);
assert.throws(()=>validateScheduledHighs(o,{}),/INCOMPLETE/);
const fixture={...s,valuation_contract:V103_CONTRACT,provenance:{...s.provenance,candidate_read_only:false}};
validateScheduledHighs(o,approval);
assertV103AwardPair(o,fixture,approval);
console.log('CURRENT_MODEL_READONLY_CI '+JSON.stringify({mode,model:V103_MODEL,players:s.rows.length,picks:s.picks.length,teams:s.teams.length,sources:s.provenance.consensus_sources,awards:o.observations.length,parity:'exact',candidateRejectedByWriter:true,durableWrites:0}));
