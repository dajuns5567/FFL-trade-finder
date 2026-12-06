// Private PR 672 preview only: project the exact published V104 application
// plus three verified startup scheduling files. Never authorize production.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const e=process.env;
const PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const VERIFIED='4814b8a060c71b857b6125dde0cba7c8874a335b';
const SITE='a516be3b-6c65-4f54-a9fb-23c5361bf3d2';
const blobs={
 'netlify/functions/value-history.mjs':'bdf138b18bf9948c36786ec85bac52064837b3d9',
 'netlify/functions/lib/trade-history-draft-lineage.mjs':'13ba263e337b4eda4cd8cba715f3bdf7ec85eb73',
 'netlify/functions/lib/trade-history-audited-draft-evidence.mjs':'c4f2ea9719e82775aefd4647450cc493531ccf3a',
 'value-history-v276.js':'611a7b1ecf65006ec89522886c77657bb445076c',
 'sleeper-history-client-v22.js':'f1f1e943c0fe31b767e6fa4b5a968e5e43f0301b',
 'team-context-v90.js':'4045c61658eafc60e684250c9915e1e896138da0',
 'team-context-owner-map-v368.js':'d2e1b93d175baca4f26afef478f69a3f577b4639'
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const run=()=>execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});
if(e.CONTEXT==='deploy-preview'&&String(e.REVIEW_ID)==='672'){
 assert.equal(e.SITE_ID,SITE);
 assert.equal(e.NETLIFY,'true');
 const head=git('rev-parse','HEAD');
 assert.equal(e.COMMIT_REF,head);
 assert.equal(git('status','--porcelain','--untracked-files=no'),'');
 for(const [f,sha] of Object.entries(blobs))assert.equal(git('hash-object',f),sha,'Unverified trade runtime '+f);
 git('fetch','--depth=1','origin',PIN);
 assert.equal(git('rev-parse','FETCH_HEAD'),PIN);
 const config=readFileSync('netlify.toml','utf8'),pinnedConfig=git('show',PIN+':netlify.toml');
 assert.equal(config.slice(config.indexOf('[functions]')).trim(),pinnedConfig.slice(pinnedConfig.indexOf('[functions]')).trim(),'routing or function config changed');
 git('restore','--source='+PIN,'--staged','--worktree','--','.',':(exclude)netlify.toml');
 git('restore','--source='+head,'--staged','--worktree','--',...Object.keys(blobs));
 const expected=['netlify.toml',...Object.keys(blobs)].sort();
 const verify=()=>{
  assert.deepEqual(git('diff','--cached','--name-only',PIN).split('\n').sort(),expected);
  assert.equal(git('diff','--name-only'),'');
  assert.equal(git('rev-parse','HEAD'),head);
  assert.equal(git('ls-files','--others','--','netlify/functions'),'');
  for(const [f,sha] of Object.entries(blobs))assert.equal(git('hash-object',f),sha,f);
  assert.equal(git('hash-object','valuation-idp-v25-perf.js'),'2638bdf08bcf6dc13c6e536f5cd4b01f7ff6984e');
 };
 verify();run();verify();
 console.log('PRIVATE_STARTUP_PREVIEW_SOURCE '+JSON.stringify({head,verified:VERIFIED,applicationSource:PIN,projectedTree:git('write-tree'),blobs,productionDeployment:false}));
}else{
 // Existing authorization remains exactly as it was. No new production gate.
 execFileSync(process.execPath,['scripts/build-v104-trade-history-release.mjs','909abf8dc0d4051c80a866c5df4bc29d49822c7d','c497640c898fb9d8842f9512fc5fa43dac16ed47'],{stdio:'inherit'});
}
