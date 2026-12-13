import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,readdirSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('../tools/agent-studio/local-demo.mjs',import.meta.url));
function run(t,...args){
  const home=mkdtempSync(join(tmpdir(),'studio-demo-'));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  return {home,result:spawnSync(process.execPath,[script,...args],{env:{...process.env,HOME:home},encoding:'utf8',timeout:10000})};
}
test('missing pinned browser package writes a failed local report and action timeline',t=>{
  const {home,result}=run(t);
  assert.equal(result.status,1,result.stderr);
  const root=join(home,'Agent-Studio-runs');
  const names=readdirSync(root); assert.equal(names.length,1);
  const timeline=JSON.parse(readFileSync(join(root,names[0],'timeline.json'),'utf8'));
  assert.equal(timeline.status,'failed');
  assert.deepEqual(timeline.events.map(e=>[e.action,e.status]),[
    ['Open isolated Chromium','running'],['Open isolated Chromium','failed'],['Close browser','running'],['Close browser','passed']
  ]);
  assert.match(readFileSync(join(root,names[0],'report.html'),'utf8'),/No AI agent connected/);
  assert.match(result.stdout,/Workflow runner/);
  assert.doesNotMatch(result.stdout,/"status":"passed".*"action":"Open isolated Chromium"/);
});
test('rejects all extra arguments before creating run files',t=>{
  const {home,result}=run(t,'--url','https://example.com');
  assert.equal(result.status,2); assert.equal(existsSync(join(home,'Agent-Studio-runs')),false);
});
