// Read-only rehearsal of the deployed V113 projection, NOT a deployment entrypoint.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {V114_ASSETS,V114_MODEL,directionalHtml} from '../netlify/functions/lib/idp-v114-assets.mjs';
const BASE='322d674a19341f2bd092f656cce72104290e38f3';
const ACCEPTED='a54d91f20500d09c296b228ecb82340ac66580f5';
const SITE='netlify/functions/site-v29.mjs';
const AWARDS='netlify/functions/lib/league-all-time-highs.mjs';
const MANIFEST='netlify/functions/lib/idp-v114-assets.mjs';
const assets=Object.entries(V114_ASSETS).filter(([name,a])=>name!==a.path).map(([,a])=>a.path);
const overlay=[SITE,AWARDS,MANIFEST,...assets].sort();
assert.notEqual(process.env.NETLIFY,'true','Rehearsal cannot run on Netlify');
assert.equal(process.env.GITHUB_ACTIONS,'true','Use a read-only GitHub Actions rehearsal');
assert.equal(process.env.GITHUB_EVENT_NAME,'pull_request');
const root=mkdtempSync(join(tmpdir(),'ffl-v114-projection-'));
const work=join(root,'projection');
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const run=(args,env)=>execFileSync(process.execPath,args,{cwd:work,env,maxBuffer:32*1024*1024,encoding:'utf8'});
const cleanEnv={...process.env,NETLIFY:'false',SITE_ID:'',CONTEXT:'',FFL_IDP_RUNTIME_MODEL:'',
  VALUE_HISTORY_CANDIDATE_MODEL:'',VALUE_HISTORY_SCHEDULED_MODEL:'',VALUE_HISTORY_V114_APPROVED:'0'};
const baselineEnv={...cleanEnv,GITHUB_HEAD_REF:'release/v113-inquirer-editorial-20261224'};
const hash=b=>createHash('sha256').update(b).digest('hex');
function inventory(){
 const files=new Map();
 function visit(dir){
  for(const e of readdirSync(join(work,'.public-site',dir),{withFileTypes:true})){
   const p=join(dir,e.name);
   if(e.isDirectory())visit(p);else {assert.ok(e.isFile(),p);files.set(p,hash(readFileSync(join(work,'.public-site',p))));}
  }
 }
 visit('');return [...files].sort((a,b)=>a[0].localeCompare(b[0]));
}
function render(env=cleanEnv){
 return JSON.parse(run(['--input-type=module','-e',
  'import site from "./netlify/functions/site-v29.mjs";const r=await site();if(!r.ok)throw Error("Loader failed");console.log(JSON.stringify({body:await r.text(),revision:r.headers.get("x-fll-client-revision")}))'],env));
}
function reconstruct(){
 const log=run(['scripts/build-v113-inquirer-editorial-release.mjs','--rehearse'],baselineEnv);
 assert.ok(log.includes('V113_PROJECTION_PASS'),log);
 return {tree:git(work,'write-tree'),files:inventory(),page:render()};
}
let added=false;
try{
 git(process.cwd(),'merge-base','--is-ancestor',ACCEPTED,'HEAD');
 git(process.cwd(),'worktree','add','--quiet','--detach',work,BASE);added=true;
 const before=reconstruct();
 for(const p of overlay){
  git(work,'restore','--source='+ACCEPTED,'--staged','--worktree','--',p);
  assert.equal(git(work,'hash-object',p),git(work,'rev-parse',ACCEPTED+':'+p),p);
 }
 const selected=render({...cleanEnv,FFL_IDP_RUNTIME_MODEL:V114_MODEL});
 const original=render();
 assert.deepEqual(original,before.page,'Unselected candidate changed V113 loader');
 const strip=s=>s.replace(/(<meta name="fll-client-revision" content=")[a-f0-9]{64}(">)/g,'$1REVISION$2');
 assert.equal(strip(selected.body),strip(directionalHtml(before.page.body)),'Unrelated HTML change');
 assert.notEqual(selected.revision,before.page.revision,'Client revision must change');
 assert.match(selected.revision,/^[a-f0-9]{64}$/);
 // Bake the already-tested selection into the DISPOSABLE projected site function.
 // This avoids depending on build-only variables reaching the deployed Lambda.
 const p=join(work,SITE);
 const condition="  if(process.env.FFL_IDP_RUNTIME_MODEL===V114_MODEL ||\n     process.env.VALUE_HISTORY_CANDIDATE_MODEL===V114_MODEL ||\n     (process.env.VALUE_HISTORY_SCHEDULED_MODEL===V114_MODEL && process.env.VALUE_HISTORY_V114_APPROVED==='1'))html=directionalHtml(html);";
 const source=readFileSync(p,'utf8');
 assert.equal(source.split(condition).length,2,'Exact reviewed model selection missing');
 writeFileSync(p,source.replace(condition,'  html=directionalHtml(html);'));
 git(work,'add','--',SITE);
 assert.deepEqual(git(work,'diff','--cached','--name-only',before.tree).split('\n').filter(Boolean).sort(),overlay);
 assert.deepEqual(render(),selected,'Baked runtime differs from reviewed selection');
 run(['scripts/build-public-site.mjs'],cleanEnv);
 assert.equal(git(work,'diff','--name-only'),'','Build mutated tracked source');
 const after=inventory(), old=new Map(before.files),next=new Map(after);
 const replaced=new Set(Object.entries(V114_ASSETS).filter(([n,a])=>n!==a.path).map(([n])=>n));
 for(const [name,digest] of old)if(next.has(name)||!replaced.has(name))assert.equal(next.get(name),digest,'Unrelated public bytes changed: '+name);
 for(const [name] of next)if(!old.has(name))assert.ok(assets.includes(name),'Unexpected public file: '+name);
 for(const a of Object.values(V114_ASSETS)){
  const bytes=readFileSync(join(work,'.public-site',a.path));
  assert.equal('sha384-'+createHash('sha384').update(bytes).digest('base64'),a.integrity,a.path);
 }
 const releaseTree=git(work,'write-tree');
 // Rollback rehearsal is confined to this temporary worktree; no remote writes.
 git(work,'reset','--hard',BASE);
 const restored=reconstruct();
 assert.deepEqual(restored,before,'Rollback did not reconstruct exact V113 bytes / loader');
 console.log('V114_PRODUCTION_PROJECTION_REHEARSAL_PASS '+JSON.stringify({
   baseline:BASE,accepted:ACCEPTED,baselineTree:before.tree,releaseTree,
   baselineFiles:before.files.length,releaseFiles:after.length,overlay,
   baselineRevision:before.page.revision,releaseRevision:selected.revision,
   rollbackExact:true,productionAuthorized:false}));
}finally{
 if(added)git(process.cwd(),'worktree','remove','--force',work);
 rmSync(root,{recursive:true,force:true});
}
