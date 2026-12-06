import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const approved='a393a6d04a9eb4c2a45d53640332ab2518489392';
const title='Release FFL isolated V103 on main once 2026-12-05';
const site='a516be3b-6c65-4f54-a9fb-23c5361bf3d2';
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const root=git(process.cwd(),'rev-parse','--show-toplevel');
const command=JSON.parse(readFileSync(join(root,'netlify.toml'),'utf8').match(/^\s*ignore = (".*")$/m)[1]);
function gate(cwd,overrides={}){
 const env={...process.env,SITE_ID:site,SITE_NAME:'animated-dasik-3de74a',CONTEXT:'production',BRANCH:'main',NETLIFY:'true',COMMIT_REF:git(cwd,'rev-parse','HEAD'),REVIEW_ID:'99999',...overrides};
 for(const k of Object.keys(env))if(/TOKEN|SECRET|PASSWORD|^GIT_(DIR|WORK_TREE|INDEX_FILE)$/i.test(k))delete env[k];
 const r=spawnSync('sh',['-c',command],{cwd,env,encoding:'utf8',timeout:60000});
 assert.ifError(r.error);
 assert.ok([0,1].includes(r.status),r.stderr);
 return r.status;
}
test('V103 gate denies ordinary CI and unauthorized preview builds',()=>{
 assert.equal(gate(root),0);
 assert.equal(gate(root,{CONTEXT:'deploy-preview'}),0);
 assert.equal(gate(root,{CONTEXT:'branch-deploy'}),0);
});
test('exact approved V103 merge builds once; copied title and wrong context fail closed',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ffl-v103-gate-')),work=join(dir,'checkout');
 try{
  git(root,'worktree','add','--detach',work,approved);
  assert.equal(git(work,'log','-1','--format=%s'),title);
  assert.equal(git(work,'rev-parse','HEAD'),approved);
  assert.equal(gate(work),1,'only the actual approved release can build');
  for(const env of [{SITE_ID:'wrong-site'},{BRANCH:'other'},{CONTEXT:'deploy-preview'},{NETLIFY:'false'},{COMMIT_REF:'0'.repeat(40)}])assert.equal(gate(work,env),0);
  git(work,'-c','user.name=Gate rehearsal','-c','user.email=rehearsal@example.invalid','commit','--allow-empty','-m',title);
  assert.equal(gate(work),0,'copying the release title cannot reopen deployment');
 }finally{
  try{git(root,'worktree','remove','--force',work)}finally{rmSync(dir,{recursive:true,force:true})}
 }
});
