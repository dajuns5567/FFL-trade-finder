import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {V108_MODEL,V108_STAGE_BLOBS,assertV108Runtime} from '../scripts/idp-v108-release-contract.mjs';
const read=p=>readFileSync(p,'utf8');
test('both scheduled workflows support V108 only through explicit repository variables and retain main-only gates and shared writer lock',()=>{
 for(const path of ['.github/workflows/value-history-headless-refresh.yml','.github/workflows/league-all-time-highs-independent-capture.yml']){
  const yaml=read(path);
  assert.ok(yaml.includes("vars.FFL_HISTORY_SCHEDULED_MODEL"));
  assert.ok(yaml.includes("vars.FFL_HISTORY_V108_APPROVED || '0'"));
  assert.match(yaml,/github\.ref == 'refs\/heads\/main'/);
  assert.match(yaml,/group: value-history-durable-write/);
  assert.ok(yaml.indexOf('node scripts/archive-value-history.mjs')<yaml.indexOf('node scripts/archive-league-all-time-highs.mjs'));
  assert.ok(yaml.includes('node scripts/verify-scheduled-all-time-highs.mjs'));
  assert.ok(yaml.includes('node scripts/verify-durable-all-time-highs-readback.mjs'));
 }
 const h=read('.github/workflows/value-history-headless-refresh.yml'),a=read('.github/workflows/league-all-time-highs-independent-capture.yml');
 assert.ok(h.includes("VALUE_HISTORY_EXPECTED_MODEL:")&&h.includes("vars.FFL_HISTORY_V108_APPROVED == '1' && vars.FFL_HISTORY_SCHEDULED_MODEL == '"+V108_MODEL+"'"));
 assert.ok(a.includes('Persist matching V108 canonical history before Awards'));
});
test('actual V108 staged runtime required, no branch or unauthorized event accepted',()=>{
 const sources=Object.fromEntries(Object.keys(V108_STAGE_BLOBS).map(p=>[p,readFileSync(p)]));
 const env={VALUE_HISTORY_SCHEDULED_MODEL:V108_MODEL,VALUE_HISTORY_V108_APPROVED:'1',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule'};
 assert.deepEqual(assertV108Runtime(env,sources,'a'.repeat(40)),V108_STAGE_BLOBS);
 for(const override of [{GITHUB_REF:'refs/heads/test'},{GITHUB_EVENT_NAME:'pull_request'},{VALUE_HISTORY_V108_APPROVED:'0'}])assert.throws(()=>assertV108Runtime({...env,...override},sources,'a'.repeat(40)));
 assert.throws(()=>assertV108Runtime(env,{...sources,'valuation-idp-v36.js':'wrong'},'a'.repeat(40)));
});
test('first V108 observation immediately due even when last V103 is fresh; subsequent V108 uses normal cadence',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ffl-v108-due-'));
 try{
  const mock=join(dir,'mock.mjs');
  writeFileSync(mock,"globalThis.fetch=async()=>({ok:true,json:async()=>({items:[{source:'scheduled',t:new Date().toISOString(),valuation_model:process.env.TEST_LAST_MODEL}]})});");
  for(const last of ['idp-v103-production-smoothing-v102-historical-lineage',V108_MODEL]){
   const r=spawnSync(process.execPath,['--import',mock,'scripts/value-history-scheduled-due.mjs'],{encoding:'utf8',env:{...process.env,GITHUB_OUTPUT:'',VALUE_HISTORY_EXPECTED_MODEL:V108_MODEL,FORCE_SCHEDULED_REFRESH:'0',TEST_LAST_MODEL:last}});
   assert.equal(r.status,0,r.stderr);
   const result=JSON.parse(r.stdout);
   assert.equal(result.due,last!==V108_MODEL);
   assert.equal(result.model_change_due,last!==V108_MODEL);
  }
 }finally{rmSync(dir,{recursive:true,force:true})}
});
