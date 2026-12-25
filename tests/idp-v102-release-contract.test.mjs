import * as v108 from '../scripts/idp-v108-release-contract.mjs';
import * as v114 from '../scripts/idp-v114-release-contract.mjs';
import {V103_MODEL,V103_CONTRACT,V103_BLOB,v103Approved,assertV103Runtime,validV103Snapshot,assertV103Archive,assertNoV103ScheduledRollback} from '../scripts/idp-v103-release-contract.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {V102_MODEL,V102_CONTRACT,V102_BLOB,v102Approved,assertV102Runtime,validV102Snapshot,assertV102Archive,assertV102AwardPair,assertNoV102ScheduledRollback} from '../scripts/idp-v102-release-contract.mjs';
const commit='73821571e33ddd5e4df44402c5541cffaa735f81';
const approved={VALUE_HISTORY_SCHEDULED_MODEL:V102_MODEL,VALUE_HISTORY_V102_APPROVED:'1',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule'};
const source=fs.readFileSync(new URL('../scripts/candidates/valuation-idp-v25-perf-l2.js',import.meta.url));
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

import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {validateScheduledHighs,nextDurableHighs} from '../scripts/archive-league-all-time-highs.mjs';
import {CANONICAL_AWARD_KEYS,verifiedCanonicalHighRecords} from '../netlify/functions/lib/league-all-time-highs.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const V101='idp-v101-verified-role-growth-v100-source-free-lineage',V96='idp-v96-single-source-continuous-v95-evidence';
const collector=read('scripts/value-history-headless-refresh.mjs'),writer=read('scripts/archive-value-history.mjs');
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const collectorGate=section(collector,'const requestedScheduledModel=',"const league='1316867686394769408';");
function collectorSelect(env,candidateModel='',bytes=source){
 const ctx={...v108,...v114,V103_MODEL,V103_CONTRACT,V103_BLOB,v103Approved,assertV103Runtime,validV103Snapshot,assertV103Archive,process:{env,cwd:()=>process.cwd()},createHash,readFileSync:()=>bytes,join,V102_MODEL,V102_CONTRACT,V102_BLOB,v102Approved,assertV102Runtime,V101_MODEL:V101,V96_MODEL:V96,V101_APPROVED_MODEL_BLOB:'443c8497a95e793665fb78474feaee49bd57e88f',V101_SCHEDULED_CONTRACT:'precision-idp-runtime-v101-20261119',SCHEDULED_VALUATION_CONTRACT:'precision-idp-runtime-20260919',sourceCommit:commit,candidateModel};
 vm.runInNewContext(collectorGate+';this.result={v102:acceptedValuationModel(V102_MODEL),v101:acceptedValuationModel(V101_MODEL),contract:scheduledContract,approvedV102}',ctx);
 return ctx.result;
}
function writerGate(s,env){
 const ctx={...v108,...v114,V103_MODEL,V103_CONTRACT,V103_BLOB,v103Approved,assertV103Runtime,validV103Snapshot,assertV103Archive,snap:s,process:{env},V102_MODEL,V102_CONTRACT,validV102Snapshot,assertV102Archive,V101_MODEL:V101,V96_MODEL:V96,V101_AUDITED_BLOB:'443c8497a95e793665fb78474feaee49bd57e88f',V101_SCHEDULED_CONTRACT:'precision-idp-runtime-v101-20261119',SCHEDULED_VALUATION_CONTRACT:'precision-idp-runtime-20260919'};
 vm.runInNewContext(section(writer,'  if(snap?.provenance?.candidate_read_only===true)','  payload={schema_version:1'),ctx);
}
test('actual collector and durable writer agree on V102 approval and refuse shadow/legacy relabeling',()=>{
 const r=collectorSelect(approved);
 assert.equal(r.v102,V102_MODEL);assert.equal(r.v101,null);assert.equal(r.contract,V102_CONTRACT);assert.equal(r.approvedV102,true);
 assert.doesNotThrow(()=>writerGate(snapshot(),approved));
 const preview={GITHUB_REF:'refs/heads/preview',GITHUB_EVENT_NAME:'push',VALUE_HISTORY_READ_ONLY_CANDIDATE:'1'};
 const shadow=collectorSelect(preview,V102_MODEL);
 assert.equal(shadow.v102,V102_MODEL);assert.match(shadow.contract,/candidate-readonly/);
 assert.throws(()=>collectorSelect({...approved,VALUE_HISTORY_V102_APPROVED:'0'}),/PROMOTION_GUARD/);
 assert.throws(()=>collectorSelect(approved,'',Buffer.concat([source,Buffer.from(' ')])),/blob mismatch/);
 assert.throws(()=>writerGate({...snapshot(),valuation_contract:shadow.contract},approved),/MODEL_GUARD/);
 assert.throws(()=>writerGate({...snapshot(),valuation_model:V101},approved),/MODEL_GUARD/);
 assert.throws(()=>writerGate({...snapshot(),provenance:{...snapshot().provenance,candidate_read_only:true}},approved),/MODEL_GUARD/);
});
test('archive import never accepts candidate contract, forged model or incomplete V102 provenance',()=>{
 const ctx={...v108,...v114,V103_MODEL,V103_CONTRACT,V103_BLOB,v103Approved,assertV103Runtime,validV103Snapshot,assertV103Archive,V102_MODEL,V102_CONTRACT,validV102Snapshot,V101_MODEL:V101,V96_MODEL:V96,V101_AUDITED_BLOB:'443c8497a95e793665fb78474feaee49bd57e88f',V101_SCHEDULED_CONTRACT:'precision-idp-runtime-v101-20261119',SCHEDULED_VALUATION_CONTRACT:'precision-idp-runtime-20260919',isKnownBadSnapshot:()=>false};
 vm.runInNewContext(section(writer,'function validSnapshot(s){','function monthOf(t){')+';this.validate=validSnapshot;',ctx);
 assert.equal(ctx.validate(snapshot()),true);
 assert.equal(ctx.validate({...snapshot(),valuation_contract:'precision-idp-runtime-v102-candidate-readonly-20261204'}),false);
 assert.equal(ctx.validate({...snapshot(),valuation_model:V101}),false);
 assert.equal(ctx.validate({...snapshot(),provenance:{...snapshot().provenance,model_blob_sha:'bad'}}),false);
});
const award=(model,offset=0)=>({schema_version:1,source:'canonical-live-32-team-awards',captured_at:new Date(Date.now()+offset).toISOString(),team_count:32,trade_count:72,draft_count:120,categories:20,canonical_fingerprint:'verified-123',model_used:model,source_commit:commit,observations:CANONICAL_AWARD_KEYS.flatMap((award_key,i)=>Array.from({length:32},(_,j)=>({award_key,roster_id:String(j+1),score:100+i+j,detail:'fixture'})))});
test('V101 to V102 keeps prior verified highs distinct and prevents unapproved and reverse migration',()=>{
 const prev=nextDurableHighs(null,award(V101));
 const input=award(V102_MODEL,1000);input.observations=input.observations.map(x=>({...x,score:x.score-1}));
 assert.throws(()=>validateScheduledHighs(input,{}),/INCOMPLETE/);
 const next=nextDurableHighs(prev,input,approved);
 assert.equal(next.model_used,V102_MODEL);
 assert.deepEqual(next.records,prev.records);
 assert.deepEqual(next.verified_history_by_model[V101],prev.verified_records);
 assert.equal(verifiedCanonicalHighRecords(next,'1316867686394769408').length,next.verified_records.length);
 assert.equal(next.verified_records[0].score,prev.verified_records[0].score-1);
 assert.throws(()=>nextDurableHighs(next,award(V101,2000),approved),/MODEL_ROLLBACK/);
});
test('V102 market era excludes the migration jump while preserving genuine historical movements',()=>{
 const server=read('netlify/functions/value-history.mjs'),ctx={Number,String,Array,Map,Set,Object,Date,Math};
 vm.runInNewContext(section(server,'function valuationModelId(snapshot){','async function indexedItemsAll(s){')+section(server,'function rowMap(snap){','function itemAtOrBefore(items,targetMs){'),ctx);
 const s=(t,value,valuation_model)=>({t,valuation_model,rows:[{id:'11667',value,overall:100,pos:'IDP',posRank:20},{id:'7532',value:4000,overall:42,pos:'WR',posRank:12}]});
 const rows=[s('2026-12-01T00:00:00Z',1000,V101),s('2026-12-02T00:00:00Z',1100,V101),s('2026-12-03T00:00:00Z',2100,V102_MODEL),s('2026-12-04T00:00:00Z',2125,V102_MODEL)];
 const market=ctx.marketFromSnapshots(rows);
 assert.equal(market.valuation_model,V102_MODEL);
 assert.equal(market.comparable_snapshot_count,2);
 assert.equal(market.marketRows.find(x=>x.id==='11667').deltaAll,125);
 assert.equal(ctx.pointsFromSnapshots(rows,'11667').length,4);
});

test('archive prevents scheduled rollback after V102 including the first mixed import batch',()=>{
 const first=snapshot(),prior={...first,t:'2026-12-03T21:00:00Z',valuation_model:V101,valuation_contract:'precision-idp-runtime-v101-20261119'};
 const rollback={...prior,t:'2026-12-05T00:00:00Z'};
 assert.doesNotThrow(()=>assertNoV102ScheduledRollback([first],[prior]));
 assert.doesNotThrow(()=>assertNoV102ScheduledRollback([first],[{...first,t:rollback.t}]));
 assert.throws(()=>assertNoV102ScheduledRollback([first],[rollback]),/MODEL_ROLLBACK/);
 assert.throws(()=>assertNoV102ScheduledRollback([prior],[first,rollback]),/MODEL_ROLLBACK/);
 assert.doesNotThrow(()=>assertNoV102ScheduledRollback([prior],[first]));
 // Exercise the actual writer chain, including the V108 and V114 partitions.
 const block=section(writer,'assertNoV114ScheduledRollback(index.items,incoming);','if(!incoming.length)');
 const run=(items,incoming)=>vm.runInNewContext(block,{...v108,...v114,index:{items},incoming,assertNoV102ScheduledRollback,assertNoV103ScheduledRollback});
 assert.throws(()=>run([first],[rollback]),/MODEL_ROLLBACK/);
 assert.throws(()=>run([prior],[first,rollback]),/MODEL_ROLLBACK/);
 assert.doesNotThrow(()=>run([prior],[first]));
});

test('independent daily Awards accepts V102 only with explicit approval and archives the same snapshot first',()=>{
 const workflow=read('.github/workflows/league-all-time-highs-independent-capture.yml');
 assert.match(workflow,/github\.ref == 'refs\/heads\/main'/);
 assert.match(workflow,/group: value-history-durable-write/);
 assert.match(workflow,/FFL_HISTORY_V102_APPROVED/);
 assert.match(workflow,/idp-v102-sample-maturity-v101-role-growth-lineage\)[\s\S]*?VALUE_HISTORY_V102_APPROVED/);
 const capture=workflow.indexOf('run: |\n          node scripts/value-history-headless-refresh.mjs');
 const verify=workflow.indexOf('run: node scripts/verify-scheduled-all-time-highs.mjs');
 const history=workflow.indexOf('run: node scripts/archive-value-history.mjs');
 const high=workflow.indexOf('run: node scripts/archive-league-all-time-highs.mjs');
 assert.ok(capture>=0&&verify>capture&&history>verify&&high>history);
 assert.match(workflow,/Persist matching V102 canonical history before Awards\n\s+if: env.VALUE_HISTORY_SCHEDULED_MODEL == 'idp-v102-sample-maturity-v101-role-growth-lineage'/);
});
test('actual due checker wakes immediately on V101 to V102 cutover',async()=>{
 const code=read('scripts/value-history-scheduled-due.mjs').replace(/^import[^\n]+\n/,'');
 const t=new Date().toISOString();
 for(const [last,expected] of [[V101,true],[V102_MODEL,false]]){
  let result;
  const ctx={...v108,...v114,V103_MODEL,V103_CONTRACT,V103_BLOB,v103Approved,assertV103Runtime,validV103Snapshot,assertV103Archive,process:{env:{VALUE_HISTORY_EXPECTED_MODEL:V102_MODEL}},fetch:async()=>({ok:true,json:async()=>({items:[{t,source:'scheduled',valuation_model:last}]})}),console:{log:x=>{result=JSON.parse(x)}},appendFileSync:()=>{}};
  await vm.runInNewContext('(async()=>{'+code+'})()',ctx);
  assert.equal(result.due,expected);
  assert.equal(result.model_change_due,expected);
 }
});
