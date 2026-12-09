// Private Daily preview: exact published V106 runtime with one audited League Hub file changed.
// Never authorize production.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const e=process.env;
const PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const VERIFIED='2f6e7c72f82a50672a4bf9b1fd8cdca6d78fa72e';
const SITE='226ade73-7e75-4e48-86b1-dc98684a5c36';
const blobs={
 'league-hub-v451.js':'5f7301baad2dc7b2fa29d2d47a6632ee87f0587f',
 'netlify/functions/value-history.mjs':'bdf138b18bf9948c36786ec85bac52064837b3d9',
 'netlify/functions/lib/trade-history-draft-lineage.mjs':'13ba263e337b4eda4cd8cba715f3bdf7ec85eb73',
 'netlify/functions/lib/trade-history-audited-draft-evidence.mjs':'c4f2ea9719e82775aefd4647450cc493531ccf3a',
 'value-history-v276.js':'53d6abf7dfb85e6621027106ab9401650f444f71',
 'ui-player-values-v139.js':'9b3dbf6078ecf21f475e396473647997d5099165',
 'nonblocking-consensus-v277.js':'1bb2abe15584c17ad1866758675d0e4cd0cf70dd',
 'draft-pick-rankings-v527.js':'5de742bd7888808431e195747a9c71d82019b083',
 'ui-v18.js':'58cfb5fd2b29c1459e6e4b6770a0435540da9403'
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const run=()=>execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});
const approvedReview='687';
if(e.CONTEXT==='deploy-preview'&&String(e.REVIEW_ID)===approvedReview){
 assert.equal(e.SITE_ID,SITE);
 assert.equal(e.NETLIFY,'true');
 const head=git('rev-parse','HEAD');
 assert.equal(e.COMMIT_REF,head);
 git('fetch','--no-tags','--depth=1','origin',VERIFIED);
 assert.equal(git('rev-parse','FETCH_HEAD'),VERIFIED);
 assert.equal(git('rev-parse',VERIFIED+':league-hub-v451.js'),blobs['league-hub-v451.js']);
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
 console.log('PRIVATE_V106_DAILY_PREVIEW_SOURCE '+JSON.stringify({head,verified:VERIFIED,applicationSource:PIN,projectedTree:git('write-tree'),blobs,productionDeployment:false}));
}else{
 throw new Error('Private Daily preview 687 only; no production authorization');
}
