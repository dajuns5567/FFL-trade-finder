// Exercise production gates and the full builder in an ephemeral, unpublished worktree.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const root=process.cwd();
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const base='47595ea67c1341b6c97a14535722f5524ad8e1ac',builder='scripts/build-v117-manager-draft-profile-preview.mjs',site='226ade73-7e75-4e48-86b1-dc98684a5c36',title='Release FFL V117 manager draft profile attribution once';
assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(process.env.GITHUB_EVENT_NAME,'pull_request');assert.equal(process.env.GITHUB_HEAD_REF,'fix/v117-manager-draft-profile-attribution');assert.notEqual(process.env.NETLIFY,'true');
const head=git(root,'rev-parse','HEAD'),parents=git(root,'show','-s','--format=%P',head).split(' ');
// The generic gate workflow checks out the merge ref; use the exact candidate head.
const candidate=parents.length===2&&parents[0]===base?parents[1]:head;
const tree=git(root,'rev-parse',candidate+'^{tree}');
const config=execFileSync('git',['show',candidate+':netlify.toml'],{cwd:root,encoding:'utf8'});
const gate=config.match(/^\s*ignore = (".*")$/m)?.[1];assert.ok(gate);
const input=config.match(/build-v117-manager-draft-profile-preview\.mjs --check-only ([a-f0-9]{40})/)?.[1];assert.ok(input);
const entries=execFileSync('git',['ls-tree',candidate],{cwd:root,encoding:'utf8'}).split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n';
assert.equal(execFileSync('git',['mktree','--missing'],{cwd:root,input:entries,encoding:'utf8'}).trim(),input);
const temp=mkdtempSync(join(tmpdir(),'ffl-v117-gate-')),work=join(temp,'candidate');
const make=(msg,second=true)=>git(root,'-c','user.name=V117 rehearsal','-c','user.email=rehearsal@example.invalid','commit-tree',tree,'-p',base,...(second?['-p',candidate]:[]),'-m',msg);
const synthetic=make(title),wrongTitle=make('Ordinary V117 merge'),singleParent=make(title,false);
let added=false;
try{
 git(root,'worktree','add','--quiet','--detach',work,synthetic);added=true;
 const env={...process.env,NETLIFY:'true',SITE_ID:site,CONTEXT:'production',BRANCH:'main',COMMIT_REF:synthetic};
 const check=(e=env,arg=input)=>spawnSync(process.execPath,[builder,'--check-only',arg],{cwd:work,env:e,encoding:'utf8',timeout:60000}).status;
 const ignore=(e=env)=>spawnSync('sh',['-c',JSON.parse(gate)],{cwd:work,env:e,encoding:'utf8',timeout:60000}).status;
 assert.equal(check(),0);assert.equal(ignore(),1);
 for(const bad of [{SITE_ID:'wrong'},{CONTEXT:'deploy-preview',REVIEW_ID:'721'},{BRANCH:'not-main'},{COMMIT_REF:candidate},{NETLIFY:'false'}]){
  assert.notEqual(check({...env,...bad}),0);assert.equal(ignore({...env,...bad}),0);
 }
 assert.notEqual(check(env,'0'.repeat(40)),0);
 for(const sha of [wrongTitle,singleParent]){
  git(work,'checkout','--detach',sha);
  assert.notEqual(check({...env,COMMIT_REF:sha}),0);assert.equal(ignore({...env,COMMIT_REF:sha}),0);
 }
 git(work,'checkout','--detach',synthetic);
 // Full production-mode simulation, no Netlify CLI, credentials, or network write.
 execFileSync(process.execPath,[builder,'--release',input],{cwd:work,env,stdio:'inherit',timeout:180000});
 assert.equal(git(work,'hash-object',join(work,'.public-site','league-hub-v451.js')),'ea766aa46bd6a7a9db6770cad17c3ec197edee00');
 assert.equal(readFileSync(join(work,'netlify.toml'),'utf8'),config);
 assert.equal(git(root,'rev-parse','HEAD'),head);
 console.log('V117_EXACT_RELEASE_GATE_PASS',JSON.stringify({input,synthetic,productionSimulation:true}));
}finally{if(added)git(root,'worktree','remove','--force',work);rmSync(temp,{recursive:true,force:true})}
