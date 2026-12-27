// Exact one-time V114 release; only an accepted, owner-authorized merge may build.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const MAIN='388f6b97d4aa7ce3f9ca2146ab42ca86db59e20b',BASE='322d674a19341f2bd092f656cce72104290e38f3',PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d',LIVE='7e8721385242a4b70cd46a8765209bec073f2dc5';
const ACCEPTED='a54d91f20500d09c296b228ecb82340ac66580f5',BASE_TREE='fdbbb1dcf587b413a2c76eb28360645cc49a19b0',RELEASE_TREE='4e9853ec908429a0a6ed66d771ed1d84e26c12b7';
const SITE='226ade73-7e75-4e48-86b1-dc98684a5c36',TITLE='Release FFL V114 directional IDP once 2026-12-26',SELF='scripts/build-v114-directional-release.mjs',WF='.github/workflows/netlify-v101-one-time-release-gate-ci.yml',BRANCH='release/v114-directional-idp-20261226';
const V113='scripts/build-v113-inquirer-editorial-release.mjs',PRESERVED='netlify/functions/lib/inquirer-championship-context.mjs';
const RUNTIME={
  "netlify/functions/site-v29.mjs": "f4e57228a94b49074b10d69c3c7878f6d1af9f6c",
  "netlify/functions/lib/league-all-time-highs.mjs": "e82b80e12a1e9ea13bcdb5539620e37ce28c3110",
  "netlify/functions/ktc-adapter.mjs": "407ffa6f6a10caea43f3ff2f175bb66354af14ce",
  "league-hub-v451.js": "492a452c43e26077441f51d79c96945697ea247d",
  "netlify/functions/value-history.mjs": "bdf138b18bf9948c36786ec85bac52064837b3d9",
  "netlify/functions/lib/trade-history-draft-lineage.mjs": "13ba263e337b4eda4cd8cba715f3bdf7ec85eb73",
  "netlify/functions/lib/trade-history-audited-draft-evidence.mjs": "c4f2ea9719e82775aefd4647450cc493531ccf3a",
  "value-history-v276.js": "28c636d43b54832628774ca27469d1d342afd148",
  "valuation-idp-v25-perf.js": "436b999f31727ec43277603d02e486dcbaeca5c0",
  "valuation-idp-v36.js": "7703d29ca21147cbeb5055df0e739180802d951f",
  "valuation-idp-v43.js": "d244049534d31df8331587d212b3cbfc8e8b12c8",
  "sleeper-history-client-v22.js": "06677015c0f3285eaaf816e69f8555cd3d6971c3",
  "ui-player-values-v139.js": "9b3dbf6078ecf21f475e396473647997d5099165",
  "nonblocking-consensus-v277.js": "1bb2abe15584c17ad1866758675d0e4cd0cf70dd",
  "draft-pick-rankings-v527.js": "5de742bd7888808431e195747a9c71d82019b083",
  "ui-v18.js": "58cfb5fd2b29c1459e6e4b6770a0435540da9403",
  "netlify/functions/lib/league-hub-verified-playoff-week.mjs": "ca9b357b8801f7a16c54a9237464a6ef94795455",
  "netlify/functions/lib/league-completed-week.mjs": "d17aec48d178c9089abda5f3678c6b48bd8dccbb",
  "netlify/functions/lib/league-hot-seat.mjs": "713516e6c8b11ba91ee9a5b712ea41301390354f",
  "netlify/functions/league-hub.mjs": "44a4ad0c90ec2189909ee658b60e3828b115e95f",
  "netlify/functions/lib/inquirer-championship-context.mjs": "f5868d6fa6c0f74bd258b4ad968e1cbea2f08f41",
  "netlify/functions/lib/inquirer-github-published.mjs": "2ee40d16cebe1dd9711e4ca1c5a3a27e0f461024",
  "netlify/functions/lib/inquirer-postseason-editorial-prose.mjs": "a87a87fe61fc49e72816d1ebe37c05a92122896f",
  "netlify/functions/lib/inquirer-preview-build-context.mjs": "44e3bf2494d22c98a38ed605e91a2490517aa870",
  "netlify/functions/lib/inquirer-week15-editorial-correction.mjs": "54736e9e74eedf98bc266071280bd101824623c4"
};
const OVERLAY=['assets/idp-v114/modeled-player-values-v319.js','assets/idp-v114/sleeper-history-client-v22.js','assets/idp-v114/valuation-idp-v21.js','assets/idp-v114/valuation-idp-v25-perf.js','assets/idp-v114/valuation-offense-v31.js','assets/idp-v114/value-history-v276.js','netlify/functions/lib/idp-v114-assets.mjs','netlify/functions/lib/league-all-time-highs.mjs','netlify/functions/site-v29.mjs'];
const root=process.cwd(),e=process.env;
const raw=(cwd,...a)=>execFileSync('git',a,{cwd,encoding:'utf8',maxBuffer:32*1024*1024});
const git=(cwd,...a)=>raw(cwd,...a).trim();
function have(ref){try{git(root,'cat-file','-e',ref+'^{commit}')}catch{git(root,'fetch','--no-tags','--depth=1','origin',ref);assert.equal(git(root,'rev-parse','FETCH_HEAD'),ref)}}
function masked(cwd,ref){return execFileSync('git',['mktree','--missing'],{cwd,input:raw(cwd,'ls-tree',ref).split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n',encoding:'utf8'}).trim()}
function config(prior,t){
 const site='226ade73-7e75-4e48-86b1-dc98684a5c36',title='Release FFL V114 directional IDP once 2026-12-26',self='scripts/build-v114-directional-release.mjs';
 const q='\\"';
 const start='  command = "if ';
 if(prior.split(start).length!==3||prior.split(';process.exit(v113||').length!==2)throw Error('V113 config boundary changed');
 const prefix='  command = "if [ '+q+'$SITE_ID'+q+' = '+q+site+q+' ] && [ '+q+'$CONTEXT'+q+' = '+q+'production'+q+' ] && [ '+q+'$(git log -1 --format=%s)'+q+' = '+q+title+q+' ]; then node '+self+' '+t+'; elif ';
 return prior.replace(start,()=>prefix).replace(';process.exit(v113||',()=>";let v114=false;if(e.SITE_ID==='"+site+"'&&e.CONTEXT==='production'&&e.BRANCH==='main'){try{v114=require('node:child_process').spawnSync(process.execPath,['"+self+"','"+t+"','--check-only'],{stdio:'inherit'}).status===0}catch{}};process.exit(v114||v113||");
}
function workflow(prior){
 const marker="          if(process.env.GITHUB_HEAD_REF==='release/v113-inquirer-editorial-20261224'){";
 if(prior.split(marker).length!==2)throw Error('Gate CI marker changed');
 return prior.replace(marker,()=>`          if(process.env.GITHUB_HEAD_REF==='release/v114-directional-idp-20261226'){
            execFileSync(process.execPath,['scripts/build-v114-directional-release.mjs','--scope'],{stdio:'inherit'});
            execFileSync(process.execPath,['scripts/build-v114-directional-release.mjs','--rehearse'],{stdio:'inherit'});
            process.exit(0);
          }
`+marker);
}
function scope(t){
 have(MAIN);assert.match(t,/^[a-f0-9]{40}$/);assert.equal(masked(root,'HEAD'),t);
 assert.deepEqual(git(root,'diff','--name-only',MAIN,'HEAD').split('\n').filter(Boolean).sort(),[SELF,WF,'netlify.toml'].sort());
 assert.equal(readFileSync('netlify.toml','utf8'),config(raw(root,'show',MAIN+':netlify.toml'),t));
 assert.equal(readFileSync(WF,'utf8'),workflow(raw(root,'show',MAIN+':'+WF)));
 assert.equal(git(root,'status','--porcelain','--untracked-files=no'),'');
}
const head=git(root,'rev-parse','HEAD');
if(process.argv.includes('--scope')){scope(masked(root,'HEAD'));console.log('V114_GATE_SCOPE_PASS');process.exit(0)}
if(process.argv.includes('--rehearse')){
 assert.equal(e.GITHUB_ACTIONS,'true');assert.equal(e.GITHUB_EVENT_NAME,'pull_request');assert.equal(e.GITHUB_HEAD_REF,BRANCH);assert.notEqual(e.NETLIFY,'true');
 const t=masked(root,'HEAD');scope(t);
 const parent=mkdtempSync(join(tmpdir(),'ffl-v114-gate-')),path=join(parent,'work');let added=false;
 try{
  git(root,'worktree','add','--quiet','--detach',path,head);added=true;
  git(path,'-c','user.name=Release rehearsal','-c','user.email=release@example.invalid','commit','--amend','-m',TITLE);
  const ref=git(path,'rev-parse','HEAD'),env={...e,NETLIFY:'true',SITE_ID:SITE,CONTEXT:'production',BRANCH:'main',COMMIT_REF:ref};
  const gate=JSON.parse(readFileSync(join(path,'netlify.toml'),'utf8').match(/^\s*ignore = (".*")$/m)[1]);
  const check=overrides=>spawnSync('sh',['-c',gate],{cwd:path,env:{...env,...overrides},encoding:'utf8',timeout:60000}).status;
  assert.equal(check({}),1,'Authorized exact merge must build');
  for(const neg of [{SITE_ID:'wrong-site'},{CONTEXT:'deploy-preview'},{BRANCH:'other'},{NETLIFY:'false'},{COMMIT_REF:'0'.repeat(40)}])assert.equal(check(neg),0,'Invalid context must skip');
  git(path,'-c','user.name=Release rehearsal','-c','user.email=release@example.invalid','commit','--allow-empty','-m',TITLE);
  assert.equal(check({COMMIT_REF:git(path,'rev-parse','HEAD')}),0,'Reused release title must skip');
  git(path,'reset','--hard',ref);
  // Execute the exact build in this disposable worktree, never on a remote site.
  execFileSync(process.execPath,[SELF,t],{cwd:path,env,stdio:'inherit'});
  console.log('V114_ONE_TIME_GATE_REHEARSAL_PASS');
 }finally{if(added)git(root,'worktree','remove','--force',path);rmSync(parent,{recursive:true,force:true})}
 process.exit(0);
}
assert.equal(e.NETLIFY,'true');assert.equal(e.SITE_ID,SITE);assert.equal(e.CONTEXT,'production');assert.equal(e.BRANCH,'main');assert.equal(e.COMMIT_REF,head);
assert.equal(git(root,'log','-1','--format=%s'),TITLE);
const parents=git(root,'show','-s','--format=%P','HEAD').split(' ');
assert.equal(parents.length,2);assert.equal(parents[0],MAIN);
scope(process.argv[2]);
if(process.argv.includes('--check-only')){console.log('V114_GATE_PASS');process.exit(0)}
for(const ref of [BASE,PIN,LIVE,ACCEPTED])have(ref);
const parent=mkdtempSync(join(tmpdir(),'ffl-v114-project-')),path=join(parent,'projection');let added=false;
try{
 git(root,'worktree','add','--quiet','--detach',path,BASE);added=true;
 git(path,'restore','--source='+PIN,'--staged','--worktree','--','.',':(exclude)netlify.toml',':(exclude)'+V113);
 git(path,'restore','--source='+BASE,'--staged','--worktree','--',...Object.keys(RUNTIME).filter(p=>p!==PRESERVED));
 git(path,'restore','--source='+LIVE,'--staged','--worktree','--',PRESERVED);
 assert.equal(git(path,'write-tree'),BASE_TREE,'Exact V113 projection');
 for(const [p,s] of Object.entries(RUNTIME))assert.equal(git(path,'hash-object',p),s,p);
 for(const p of OVERLAY){git(path,'restore','--source='+ACCEPTED,'--staged','--worktree','--',p);assert.equal(git(path,'hash-object',p),git(path,'rev-parse',ACCEPTED+':'+p),p)}
 const file=join(path,'netlify/functions/site-v29.mjs'),s=readFileSync(file,'utf8');
 const condition="  if(process.env.FFL_IDP_RUNTIME_MODEL===V114_MODEL ||\n     process.env.VALUE_HISTORY_CANDIDATE_MODEL===V114_MODEL ||\n     (process.env.VALUE_HISTORY_SCHEDULED_MODEL===V114_MODEL && process.env.VALUE_HISTORY_V114_APPROVED==='1'))html=directionalHtml(html);";
 assert.equal(s.split(condition).length,2);writeFileSync(file,s.replace(condition,'  html=directionalHtml(html);'));
 git(path,'add','--','netlify/functions/site-v29.mjs');
 assert.equal(git(path,'write-tree'),RELEASE_TREE,'Accepted projection identity');
 // Restore only the proven projected tree; retain the authorized Netlify configuration.
 git(root,'restore','--source='+RELEASE_TREE,'--staged','--worktree','--','.',':(exclude)netlify.toml');
 const verify=()=>{assert.equal(masked(root,git(root,'write-tree')),masked(root,RELEASE_TREE));assert.equal(git(root,'diff','--name-only'),'');assert.equal(git(root,'rev-parse','HEAD'),head);assert.equal(git(root,'ls-files','--others','--','netlify/functions'),'')};
 verify();execFileSync(process.execPath,['scripts/build-public-site.mjs'],{cwd:root,stdio:'inherit'});verify();
 console.log('V114_PRODUCTION_PROJECTION_PASS',JSON.stringify({baseline:BASE_TREE,projection:RELEASE_TREE,tree:git(root,'write-tree'),commit:head}));
}finally{if(added)git(root,'worktree','remove','--force',path);rmSync(parent,{recursive:true,force:true})}
