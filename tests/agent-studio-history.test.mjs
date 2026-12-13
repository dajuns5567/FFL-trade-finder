import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,symlinkSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('../tools/agent-studio/history.mjs',import.meta.url));
function fixture(t){
  const home=mkdtempSync(join(tmpdir(),'studio-history-'));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  const root=join(home,'Agent-Studio-runs');mkdirSync(root);
  function add(id,status='passed',at='2026-12-13T02:00:00.000Z',action='Check fixture'){
    const dir=join(root,id);mkdirSync(dir);
    const event=(sequence,action,status)=>({sequence,at,actor:'Workflow runner',action,status,...(status==='running'?{}:{durationMs:5})});
    const events=[event(1,action,'running')];
    if(status!=='running')events.push(event(2,action,status),event(3,'Close browser','running'),event(4,'Close browser','passed'));
    writeFileSync(join(dir,'timeline.json'),JSON.stringify({schema:1,status,events}));
    writeFileSync(join(dir,'report.html'),'<!doctype html><title>Local report</title>');
    return dir;
  }
  function run(...args){return spawnSync(process.execPath,[script,...args],{env:{...process.env,HOME:home},encoding:'utf8',timeout:10000});}
  return {home,root,add,run,html:()=>readFileSync(join(root,'index.html'),'utf8')};
}
test('indexes valid local runs newest first and links their reports',t=>{
  const f=fixture(t);f.add('run-Abc123');f.add('run-Def456','failed','2026-12-13T03:00:00.000Z');
  const r=f.run();assert.equal(r.status,0,r.stderr);const html=f.html();
  assert.ok(html.indexOf('run-Def456')<html.indexOf('run-Abc123'));
  assert.match(html,/href="run-Abc123\/report.html"/);assert.match(html,/href="run-Def456\/report.html"/);
  assert.match(html,/Workflow runner/);assert.match(html,/Check fixture/);assert.match(html,/5 ms/);
});
test('running history is not represented as a live agent or confirmed success',t=>{
  const f=fixture(t);f.add('run-Abc123','running');assert.equal(f.run().status,0);
  assert.match(f.html(),/Unfinished/);assert.match(f.html(),/No AI agent connected/);
});
test('rejects malformed or falsely passed timelines and escapes action text',t=>{
  const f=fixture(t);const bad=f.add('run-Bad123');writeFileSync(join(bad,'timeline.json'),'{');
  const incomplete=f.add('run-Bad456','running');const j=JSON.parse(readFileSync(join(incomplete,'timeline.json')));j.status='passed';writeFileSync(join(incomplete,'timeline.json'),JSON.stringify(j));
  f.add('run-Good12','passed',undefined,'<script>alert(1)</script>');assert.equal(f.run().status,0);const html=f.html();
  assert.doesNotMatch(html,/href="run-Bad/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
  assert.match(html,/2 unavailable or invalid/);
});
test('ignores symlinked runs, report files and unrelated entries',t=>{
  const f=fixture(t);const good=f.add('run-Good12');symlinkSync(good,join(f.root,'run-Link12'));
  const bad=f.add('run-Bad123');rmSync(join(bad,'report.html'));symlinkSync(join(good,'report.html'),join(bad,'report.html'));
  mkdirSync(join(f.root,'unrelated'));assert.equal(f.run().status,0);const html=f.html();
  assert.doesNotMatch(html,/href="run-(Link12|Bad123)/);assert.doesNotMatch(html,/unrelated/);
});
test('rejects unexpected arguments without creating index',t=>{
  const f=fixture(t);assert.equal(f.run('--url','https://example.com').status,2);assert.equal(existsSync(join(f.root,'index.html')),false);
});
test('empty history produces an honest empty state',t=>{
  const f=fixture(t);assert.equal(f.run().status,0);assert.match(f.html(),/No verified local runs/);
});
