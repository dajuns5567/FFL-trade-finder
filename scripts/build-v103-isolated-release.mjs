// One-time release projection. Normal builds still invoke the normal builder.
// The Netlify trigger revision and the actual application source are both
// logged explicitly; never describe the entire main tree as deployed.
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const MAIN_PARENT=process.argv[3];
const TITLE='Release FFL isolated V103 on main once 2026-12-05';
const SITE='a516be3b-6c65-4f54-a9fb-23c5361bf3d2';
const expected=process.argv[2],checkOnly=process.argv[4]==='--check-only';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const env=process.env;
const head=git('rev-parse','HEAD'),subject=git('log','-1','--format=%s');
function treeWithoutConfig(){
 const entries=execFileSync('git',['ls-tree','HEAD'],{encoding:'utf8'}).split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n';
 return execFileSync('git',['mktree','--missing'],{input:entries,encoding:'utf8'}).trim();
}
function validate(){
 assert.equal(env.SITE_ID,SITE);
 assert.equal(env.CONTEXT,'production');
 assert.equal(env.BRANCH,'main');
 assert.equal(env.NETLIFY,'true');
 assert.equal(env.COMMIT_REF,head,'Netlify commit must match checkout');
 assert.equal(subject,TITLE);
 const parents=git('cat-file','-p','HEAD').split('\n\n')[0].split('\n').filter(l=>l.startsWith('parent ')).map(l=>l.slice(7));
 assert.equal(parents.length,2,'release must be a PR merge');
 assert.match(MAIN_PARENT||'',/^[a-f0-9]{40}$/);
 assert.equal(parents[0],MAIN_PARENT,'main moved; require new audit');
 assert.match(expected||'',/^[a-f0-9]{40}$/);
 assert.equal(treeWithoutConfig(),expected,'release payload tree differs');
}
if(checkOnly){try{validate()}catch(e){console.error('V103_RELEASE_GATE_DENIED '+e.message);process.exitCode=1}}
else if(subject!==TITLE){
 // Preserve the previous one-time gate and its normal-build behavior.
 execFileSync(process.execPath,['scripts/build-v102-isolated-release.mjs','96bd02155a93c4f996f39ca43afe7e277103c7c4'],{stdio:'inherit'});
}else{
 validate();
 assert.equal(git('status','--porcelain','--untracked-files=no'),'','tracked checkout must start clean');
 const config=readFileSync('netlify.toml','utf8');
 git('fetch','--depth=1','origin',PIN);
 assert.equal(git('rev-parse','FETCH_HEAD'),PIN);
 const pinnedConfig=execFileSync('git',['show',PIN+':netlify.toml'],{encoding:'utf8'});
 assert.equal(pinnedConfig.slice(pinnedConfig.indexOf('[functions]')),config.slice(config.indexOf('[functions]')),'routing or function config changed');
 // Only the ephemeral build worktree/index is projected. No branch/ref writes.
 git('restore','--source='+PIN,'--staged','--worktree','--','.',':(exclude)netlify.toml');
 assert.equal(git('diff','--cached','--name-only',PIN),'netlify.toml');
 assert.equal(git('diff','--name-only'),'');
 assert.equal(git('rev-parse','HEAD'),head);
 const expectedBlobs={'sleeper-history-client-v22.js':'72623117bd5dede550a70c7c9d1c2466ff7d94f0','valuation-idp-v25-perf.js':'2638bdf08bcf6dc13c6e536f5cd4b01f7ff6984e','value-history-v276.js':'623edaf0995ebece76d258e7ec5c028f550a3d51','netlify/functions/lib/league-all-time-highs.mjs':'949ba7712e3f44aefb5c5eb6de9e9e4ca09fc649'};
 for(const [file,blob] of Object.entries(expectedBlobs))assert.equal(git('hash-object',file),blob,file);
 // Reject unexpected untracked/ignored function files before bundling.
 const extra=git('ls-files','--others','--','netlify/functions');
 assert.equal(extra,'','untracked server source in build');
 execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});
 assert.equal(git('diff','--cached','--name-only',PIN),'netlify.toml');
 assert.equal(git('diff','--name-only'),'');
 assert.equal(git('ls-files','--others','--','netlify/functions'),'','unexpected generated function source');
 console.log('FFL_RELEASE_SOURCE '+JSON.stringify({triggerCommit:head,applicationSource:PIN,applicationTree:git('rev-parse',PIN+'^{tree}'),projectedTree:git('write-tree'),model:'idp-v103-production-smoothing-v102-historical-lineage',expectedBlobs,configOnlyDifference:true}));
}
