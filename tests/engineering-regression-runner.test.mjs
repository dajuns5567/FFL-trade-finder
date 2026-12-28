import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {assess,localEnv,verifyCheckout,runSuite,diagnostic,manifest} from '../scripts/engineering-regression-runner.mjs';
const script=fileURLToPath(new URL('../scripts/engineering-regression-runner.mjs',import.meta.url));
const names=['first','second'];
const tap='TAP version 13\n# Subtest: first\nok 1 - first\n# Subtest: second\nok 2 - second\n1..2\n# tests 2\n# pass 2\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n';
const success={status:0,signal:null,stdout:tap};
test('only complete matching TAP evidence passes',()=>{
  assert.equal(assess(success,names),null);
  assert.ok(assess({...success,stdout:tap.replace('ok 1 - first','ok 1 - wrong')},names));
  assert.ok(assess({...success,stdout:tap.replace('1..2','1..1')},names));
  for(const key of ['tests','pass','fail','cancelled','skipped','todo']){
    const row=out=>({...success,stdout:out});
    const line=new RegExp('^# '+key+' \\d+\\n','m');
    assert.ok(assess(row(tap.replace(line,'')),names),key+' missing');
    assert.ok(assess(row(tap.replace(line,'# '+key+' 7\n')),names),key+' wrong');
    assert.ok(assess(row(tap+tap.match(line)[0]),names),key+' duplicate');
  }
  for(const bad of [{status:1},{signal:'SIGKILL'},{error:Error('timeout')},{stdout:''}])assert.ok(assess({...success,...bad},names));
});
function fixture(t){
  const root=mkdtempSync(join(tmpdir(),'ffl-runner-test-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const cwd=join(root,'repo'),home=join(root,'home');mkdirSync(cwd);mkdirSync(home);
  const env=localEnv(home);
  const git=(...args)=>execFileSync('git',args,{cwd,env,encoding:'utf8'}).trim();
  const put=(path,value)=>writeFileSync(join(cwd,path),value);
  git('init','-q');put('protected.mjs','original');put('runtime.js','candidate');
  const commit=()=>{git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','fixture');return git('rev-parse','HEAD')};
  const head=commit();
  const m={suites:[{path:'protected.mjs',blob:git('hash-object','protected.mjs')}],pinned:{},runtime:['runtime.js'],historical:head+':runtime.js'};
  return {cwd,env,git,put,commit,head,m};
}
test('preflight checks exact revision, protected blobs and clean checkout',t=>{
  const f=fixture(t),check=(head=f.head,m=f.m)=>verifyCheckout(f.cwd,head,f.env,m);
  assert.equal(check()['runtime.js'],f.git('hash-object','runtime.js'));
  assert.throws(()=>check('HEAD'),/immutable/);
  assert.throws(()=>check('0'.repeat(40)),/HEAD does not match/);
  f.put('untracked.txt','unexpected');assert.throws(()=>check(),/not clean/);rmSync(join(f.cwd,'untracked.txt'));
  f.put('runtime.js','changed');assert.throws(()=>check(),/not clean/);
  f.git('update-index','--assume-unchanged','runtime.js');assert.throws(()=>check(),/bytes differ/);
  f.git('update-index','--no-assume-unchanged','runtime.js');f.put('runtime.js','candidate');
  f.put('protected.mjs','weakened');assert.throws(()=>check(f.commit()),/Protected source changed/);
});
test('missing prerequisite or tracked runtime is rejected',t=>{
  const f=fixture(t);
  assert.throws(()=>verifyCheckout(f.cwd,f.head,f.env,{...f.m,historical:'0'.repeat(40)+':runtime.js'}));
  assert.throws(()=>verifyCheckout(f.cwd,f.head,f.env,{...f.m,runtime:['absent.js']}),/Missing tracked/);
});
test('actual Node execution rejects failure, skip and missing test count',t=>{
  const f=fixture(t),suite={path:'case.test.mjs',names:['ok']};
  for(const [body,status] of [['test("ok",()=>{});','passed'],['test("bad",()=>{throw Error("bad")});','blocked'],['test.skip("skip",()=>{});','blocked'],['test.todo("todo");','blocked'],['test("wrong name",()=>{});','blocked'],['','blocked']]){
    f.put(suite.path,"import test from 'node:test';\n"+body);
    assert.equal(runSuite(f.cwd,f.env,suite).status,status,body);
  }
});
test('diagnostic never represents missing evidence as release approval',t=>{
  const f=fixture(t),r=diagnostic(f.cwd,f.head);
  assert.equal(r.diagnosticStatus,'blocked');assert.equal(r.releaseReady,false);
  assert.equal(r.suites.length,manifest.suites.length);assert.ok(r.suites.every(s=>s.status==='not_run'));
  for(const args of [[],['HEAD'],[f.head,'extra']]){
    const run=spawnSync(process.execPath,[script,...args],{cwd:f.cwd,env:f.env,encoding:'utf8'});
    assert.equal(run.status,2);assert.equal(run.stdout,'');
  }
});
