import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('../tools/agent-studio/readiness.mjs',import.meta.url));
function run(t,...args){
  const home=mkdtempSync(join(tmpdir(),'studio-check-'));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  return spawnSync(process.execPath,[script,...args],{env:{...process.env,HOME:home},encoding:'utf8',timeout:10000});
}
test('check reports hardware without launching a browser or exposing the home path',t=>{
  const r=run(t,'--check');
  assert.equal(r.status,0,r.stderr);
  const j=JSON.parse(r.stdout);
  assert.equal(j.mode,'check'); assert.equal(j.browser,'not-run');
  assert.equal(j.playwright,null); assert.ok(j.memoryMiB>0); assert.ok(j.cpus>0);
  assert.ok(!r.stdout.includes('studio-check-'));
});
test('browser run fails closed if the pinned local installation is missing',t=>{
  const r=run(t,'--headless');
  assert.equal(r.status,1,r.stderr); assert.equal(JSON.parse(r.stdout).browser,'blocked');
  assert.match(JSON.parse(r.stdout).reason,/Playwright 1\.55\.0/);
});
test('rejects arbitrary destinations or modes',t=>{
  const r=run(t,'https://example.com'); assert.equal(r.status,2); assert.equal(r.stdout,'');
});
