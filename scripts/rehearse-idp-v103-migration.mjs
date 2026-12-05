// Dry-run migration against a pinned immutable production archive and the
// actual read-only V103 browser observation. All resulting records remain
// in memory. The approval object is a test fixture, not repository approval.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {V103_MODEL,V103_CONTRACT,V103_BLOB,assertV103Archive,assertV103AwardPair,assertNoV103ScheduledRollback} from './idp-v103-release-contract.mjs';
import {assertNoV102ScheduledRollback} from './idp-v102-release-contract.mjs';
import {assertAwardsMatchCanonicalRefresh} from './awards-canonical-refresh-parity.mjs';
import {validateScheduledHighs,nextDurableHighs} from './archive-league-all-time-highs.mjs';
import {verifiedCanonicalHighRecords} from '../netlify/functions/lib/league-all-time-highs.mjs';
import {nextAwardRecords,verifiedAwardRecords} from '../netlify/functions/lib/award-records-durable.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const root=process.argv[2];
assert.ok(root);
assert.notEqual(process.env.GITHUB_REF,'refs/heads/main');
assert.equal(process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE,'1');
const index=read(root+'/index.json'),previous=read(root+'/all-time-highs.json'),periods=read(root+'/period-and-draft-records.json');
const shadow=read(process.env.VALUE_HISTORY_SNAPSHOT_FILE),awards=read(process.env.ALL_TIME_HIGHS_SCHEDULED_FILE);
const old='idp-v102-sample-maturity-v101-role-growth-lineage';
assert.equal(previous.model_used,old);
assert.equal(index.items.at(-1).valuation_model,old);
assert.equal(shadow.valuation_model,V103_MODEL);
assert.equal(shadow.provenance.candidate_read_only,true);
assert.equal(shadow.provenance.canonical_parity,'exact');
assertAwardsMatchCanonicalRefresh(awards,shadow);
assert.throws(()=>validateScheduledHighs(awards,{}),/INCOMPLETE/);
assert.throws(()=>assertV103Archive(shadow,{}),/MODEL_GUARD/);
const approvedFixture={VALUE_HISTORY_SCHEDULED_MODEL:V103_MODEL,VALUE_HISTORY_V103_APPROVED:'1',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule'};
// Simulate the approved contract metadata ONLY in this in-memory fixture.
// Never write, upload or reuse this simulated scheduled snapshot.
const simulated={...shadow,valuation_contract:V103_CONTRACT,provenance:{...shadow.provenance,candidate_read_only:false,model_blob_sha:V103_BLOB}};
assert.throws(()=>assertV103Archive(shadow,approvedFixture),/MODEL_GUARD/);
assertV103Archive(simulated,approvedFixture);
assertV103AwardPair(awards,simulated,approvedFixture);
assertNoV102ScheduledRollback(index.items,[simulated]);
assertNoV103ScheduledRollback(index.items,[simulated]);
assert.throws(()=>assertNoV103ScheduledRollback([...index.items,simulated],[{...index.items.at(-1),t:new Date(Date.parse(simulated.t)+60000).toISOString()}]),/MODEL_ROLLBACK/);
const next=nextDurableHighs(previous,awards,approvedFixture);
assert.equal(next.model_used,V103_MODEL);
assert.deepEqual(next.verified_history_by_model[old],previous.verified_records);
const verified=verifiedCanonicalHighRecords(next,'1316867686394769408');
assert.equal(verified.length,awards.observations.length);
const map=new Map(verified.map(x=>[x.award_key+'|'+x.roster_id,x]));
for(const o of awards.observations)assert.equal(map.get(o.award_key+'|'+o.roster_id)?.score,o.score);
assert.throws(()=>nextDurableHighs(next,{...awards,model_used:old,captured_at:new Date(Date.parse(awards.captured_at)+60000).toISOString()},{...approvedFixture,VALUE_HISTORY_SCHEDULED_MODEL:old,VALUE_HISTORY_V102_APPROVED:'1'}),/MODEL_ROLLBACK/);
const oldByKey=new Map(next.records.map(x=>[x.award_key+'|'+x.roster_id,x]));
for(const x of previous.records)assert.ok(oldByKey.get(x.award_key+'|'+x.roster_id)?.score>=x.score);
assert.ok(verifiedAwardRecords(periods));
const nextPeriods=nextAwardRecords(periods,awards);
assert.ok(verifiedAwardRecords(nextPeriods));
for(const p of periods.history)assert.deepEqual(nextPeriods.history.find(x=>x.period===p.period),p);
const key=x=>[x.season,x.roster_id,x.player_id,x.pick_no,x.captured_value].join('|');
const newKeys=new Set(nextPeriods.records.map(key));
assert.ok(nextPeriods.records.length<=5000);
if(nextPeriods.records.length<5000)for(const p of periods.records)assert.ok(newKeys.has(key(p)),'historical draft record lost');
console.log('V103_MIGRATION_DRY_RUN '+JSON.stringify({existingSnapshots:index.items.length,oldModel:old,priorVerifiedHighs:previous.verified_records.length,newVerifiedHighs:verified.length,retainedModelEra:next.verified_history_by_model[old].length,priorDraftRecords:periods.records.length,nextDraftRecords:nextPeriods.records.length,priorPeriods:periods.history.length,nextPeriods:nextPeriods.history.length,shadowRejected:true,rollbackRejected:true,writeCount:0}));
