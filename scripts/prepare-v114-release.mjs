// Ordinary offline package rehearsal. The existing Netlify authorization gate
// remains the only path to a production release.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {V114_ASSETS,V114_MODEL} from '../netlify/functions/lib/idp-v114-assets.mjs';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const base='322d674a19341f2bd092f656cce72104290e38f3', head=git('rev-parse','HEAD');
const tmp=mkdtempSync(join(tmpdir(),'ffl-v114-package-'));
const identities=new Map(),trees=[];
try{
 for(const [side,revision,model] of [['baseline',base,''],['release',head,V114_MODEL]]){
   const path=join(tmp,side);
   git('worktree','add','--quiet','--detach',path,revision);
   trees.push(path);
   execFileSync(process.execPath,['scripts/build-public-site.mjs'],{cwd:path,env:{...process.env,FFL_IDP_RUNTIME_MODEL:model,
     VALUE_HISTORY_CANDIDATE_MODEL:'',VALUE_HISTORY_SCHEDULED_MODEL:'',VALUE_HISTORY_V114_APPROVED:'0'}});
   const files=new Map();
   function visit(dir){
     for(const entry of readdirSync(join(path,'.public-site',dir),{withFileTypes:true})){
       const name=join(dir,entry.name);
       if(entry.isDirectory())visit(name);
       else files.set(name,createHash('sha256').update(readFileSync(join(path,'.public-site',name))).digest('hex'));
     }
   }
   visit('');
   identities.set(side,files);
 }
 const old=identities.get('baseline'),current=identities.get('release');
 const replaced=new Set(Object.entries(V114_ASSETS).filter(([name,asset])=>name!==asset.path).map(([name])=>name));
 const allowed=new Set(Object.values(V114_ASSETS).map(a=>a.path));
 for(const [name,hash] of old){
   if(current.has(name)||!replaced.has(name))assert.equal(current.get(name),hash,'V113 output changed: '+name);
 }
 for(const [name] of current)if(!old.has(name))assert.ok(allowed.has(name),'Unexpected new output '+name);
 for(const {path} of Object.values(V114_ASSETS))assert.ok(current.has(path),'Missing runtime '+path);
 console.log(JSON.stringify({source:head,baseline:base,baselineFiles:old.size,releaseFiles:current.size,verifiedStages:Object.keys(V114_ASSETS).length}));
}finally{
 for(const path of trees.reverse())git('worktree','remove','--force',path);
 rmSync(tmp,{recursive:true,force:true});
}
