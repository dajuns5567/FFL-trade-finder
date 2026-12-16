// PR 707 only. Reconstruct the published V111 runtime plus six checked League Hub assets.
// No production authorization, no writes to production storage, no data fixture publication.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const BASE="73522edf0b243edaa9f9888e19fe630f200e5e34", LIVE='5c40bc2b855a76f37e98c67fe6fe75a44fcc7c9a';
const SITE='226ade73-7e75-4e48-86b1-dc98684a5c36', REVIEW='707';
const SELF="scripts/build-league-hub-postseason-preview.mjs", WORKFLOW=".github/workflows/netlify-v101-one-time-release-gate-ci.yml";
const ALL={
  "netlify/functions/lib/league-hub-verified-playoff-week.mjs": "ca9b357b8801f7a16c54a9237464a6ef94795455",
  "netlify/functions/lib/league-completed-week.mjs": "d17aec48d178c9089abda5f3678c6b48bd8dccbb",
  "netlify/functions/lib/league-hot-seat.mjs": "713516e6c8b11ba91ee9a5b712ea41301390354f",
  "league-hub-v451.js": "492a452c43e26077441f51d79c96945697ea247d",
  "tests/league-hub-async-tab-race.test.mjs": "8a8f16135397123208d74580c85f1c7a126e012c",
  "tests/league-week-independent-news.test.mjs": "05b90b9958e9d7c24f40e56eb2805fc42be6da70",
  "tests/weekly-awards-scheduled-capture.test.mjs": "0febb4b334cd720820a5664b069a7b10cb01df69",
  "tests/league-hub-postseason-contract.test.mjs": "bf7a1d48ee795159c6acbb55f1b3965e96a15317",
  "tests/weekly-awards-producer-partial-week.test.mjs": "cddbb4949ff5901e4af47cc836432163f69054b6",
  "netlify/functions/league-hub.mjs": "44a4ad0c90ec2189909ee658b60e3828b115e95f",
  "netlify/functions/site-v29.mjs": "f4e57228a94b49074b10d69c3c7878f6d1af9f6c"
};
const RUNTIME={
  "netlify/functions/lib/league-hub-verified-playoff-week.mjs": "ca9b357b8801f7a16c54a9237464a6ef94795455",
  "netlify/functions/lib/league-completed-week.mjs": "d17aec48d178c9089abda5f3678c6b48bd8dccbb",
  "netlify/functions/lib/league-hot-seat.mjs": "713516e6c8b11ba91ee9a5b712ea41301390354f",
  "league-hub-v451.js": "492a452c43e26077441f51d79c96945697ea247d",
  "netlify/functions/league-hub.mjs": "44a4ad0c90ec2189909ee658b60e3828b115e95f",
  "netlify/functions/site-v29.mjs": "f4e57228a94b49074b10d69c3c7878f6d1af9f6c"
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
function have(ref){try{git('cat-file','-e',ref+'^{commit}')}catch{git('fetch','--no-tags','--depth=1','origin',ref);assert.equal(git('rev-parse','FETCH_HEAD'),ref)}}
function scope(){
 have(BASE);
 assert.deepEqual(git('diff','--name-only',BASE,'HEAD').split('\n').filter(Boolean).sort(),[...Object.keys(ALL),'netlify.toml',SELF,WORKFLOW].sort());
 for(const [f,sha] of Object.entries(ALL))assert.equal(git('hash-object',f),sha,'Candidate blob mismatch '+f);
 const prior=execFileSync('git',['show',BASE+':netlify.toml'],{encoding:'utf8'});
 const expected=prior.replace(";process.exit(oldPreview||",";let postseasonPreview=false;if(e.SITE_ID==='226ade73-7e75-4e48-86b1-dc98684a5c36'&&e.CONTEXT==='deploy-preview'&&String(e.REVIEW_ID)==='707'){try{postseasonPreview=require('node:child_process').spawnSync(process.execPath,['scripts/build-league-hub-postseason-preview.mjs','--check-only'],{stdio:'inherit'}).status===0}catch{}};process.exit(postseasonPreview||oldPreview||").replace("  command = \"if [ \\\"$SITE_ID\\\" = \\\"226ade73-7e75-4e48-86b1-dc98684a5c36\\\" ] && [ \\\"$REVIEW_ID\\\" = \\\"687\\\" ];","  command = \"if [ \\\"$SITE_ID\\\" = \\\"226ade73-7e75-4e48-86b1-dc98684a5c36\\\" ] && [ \\\"$REVIEW_ID\\\" = \\\"707\\\" ]; then node scripts/build-league-hub-postseason-preview.mjs; elif [ \\\"$SITE_ID\\\" = \\\"226ade73-7e75-4e48-86b1-dc98684a5c36\\\" ] && [ \\\"$REVIEW_ID\\\" = \\\"687\\\" ];");
 assert.equal(readFileSync('netlify.toml','utf8'),expected,'Preview-only config mismatch');
 const wf=execFileSync('git',['show',BASE+':'+WORKFLOW],{encoding:'utf8'});
 assert.equal(readFileSync(WORKFLOW,'utf8'),wf.replace("          if(process.env.GITHUB_HEAD_REF==='fix/legacy-site-forwarding-20261212'){","          if(process.env.GITHUB_HEAD_REF==='fix/league-hub-postseason-20261215'){\n            execFileSync(process.execPath,['scripts/build-league-hub-postseason-preview.mjs','--scope'],{stdio:'inherit'});\n            process.exit(0);\n          }\n          if(process.env.GITHUB_HEAD_REF==='fix/legacy-site-forwarding-20261212'){"));
 assert.equal(git('status','--porcelain','--untracked-files=no'),'');
}
if(process.argv.includes('--scope')){scope();console.log('LEAGUE_HUB_PREVIEW_SCOPE_PASS');process.exit(0)}
const e=process.env;
assert.equal(e.NETLIFY,'true');assert.equal(e.SITE_ID,SITE);assert.equal(e.CONTEXT,'deploy-preview');assert.equal(String(e.REVIEW_ID),REVIEW);
const head=git('rev-parse','HEAD');assert.equal(e.COMMIT_REF,head);
scope();
if(process.argv.includes('--check-only')){console.log('PR707_PRIVATE_PREVIEW_GATE_PASS');process.exit(0)}
have(LIVE);
git('restore','--source='+LIVE,'--staged','--worktree','--','.',':(exclude)netlify.toml',':(exclude)'+SELF);
git('restore','--source='+head,'--staged','--worktree','--',...Object.keys(RUNTIME));
function verify(afterBuild=false){
 assert.deepEqual(git('diff','--cached','--name-only',LIVE).split('\n').filter(Boolean).sort(),[...Object.keys(RUNTIME),'netlify.toml',SELF].sort());
 const generated='netlify/functions/lib/inquirer-preview-build-context.mjs';
 const changed=git('diff','--name-only');
 if(afterBuild){assert.ok(changed===''||changed===generated,'Unexpected generated file');assert.equal(readFileSync(generated,'utf8'),'// Generated for this build only.\nexport const inquirerPreviewBuild=false;\n');}
 else assert.equal(changed,'');
 assert.equal(git('rev-parse','HEAD'),head);
 for(const [f,sha] of Object.entries(RUNTIME))assert.equal(git('hash-object',f),sha,f);
}
verify();execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});verify(true);
console.log('PRIVATE_LEAGUE_HUB_PREVIEW_SOURCE '+JSON.stringify({head,liveBase:LIVE,projectedTree:git('write-tree'),runtime:RUNTIME,productionDeployment:false}));
