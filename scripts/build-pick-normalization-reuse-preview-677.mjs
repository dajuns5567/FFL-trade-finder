// Private PR 677 preview only: exact published V104 application with
// four verified startup performance improvements. Never authorize production.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const e=process.env;
const PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const VERIFIED='dc1a36b08f4b6ff26d0ecfa6b36a7185ab7a249e';
const SITE='a516be3b-6c65-4f54-a9fb-23c5361bf3d2';
const blobs={
 'netlify/functions/value-history.mjs':'bdf138b18bf9948c36786ec85bac52064837b3d9',
 'netlify/functions/lib/trade-history-draft-lineage.mjs':'13ba263e337b4eda4cd8cba715f3bdf7ec85eb73',
 'netlify/functions/lib/trade-history-audited-draft-evidence.mjs':'c4f2ea9719e82775aefd4647450cc493531ccf3a',
 'value-history-v276.js':'611a7b1ecf65006ec89522886c77657bb445076c',
 'ui-player-values-v139.js':'9b3dbf6078ecf21f475e396473647997d5099165',
 'nonblocking-consensus-v277.js':'1bb2abe15584c17ad1866758675d0e4cd0cf70dd',
 'draft-pick-rankings-v527.js':'5de742bd7888808431e195747a9c71d82019b083',
 'trade-value-normalization-v139.js':'3644e8076358e6cc0e08d943bed383fa4b4f65e7'
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const run=()=>execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});
if(e.CONTEXT==='deploy-preview'&&String(e.REVIEW_ID)==='677'){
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
  assert.equal(git('hash-object','sleeper-history-client-v22.js'),'72623117bd5dede550a70c7c9d1c2466ff7d94f0');
 };
 verify();run();verify();
 console.log('PRIVATE_PICK_NORMALIZATION_REUSE_PREVIEW_SOURCE '+JSON.stringify({head,verified:VERIFIED,applicationSource:PIN,projectedTree:git('write-tree'),blobs,productionDeployment:false}));
}else{
 // Existing authorization remains exactly as it was. No new production gate.
 execFileSync(process.execPath,['scripts/build-v104-trade-history-release.mjs','909abf8dc0d4051c80a866c5df4bc29d49822c7d','c497640c898fb9d8842f9512fc5fa43dac16ed47'],{stdio:'inherit'});
}
