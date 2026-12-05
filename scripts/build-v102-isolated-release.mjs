// One-time release projection. Normal builds still invoke the normal builder.
// The Netlify trigger revision and the actual application source are both
// logged explicitly; never describe the entire main tree as deployed.
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const PIN='79f2fe5fde33778bbb56f1549f5ee70262531205';
const MAIN_PARENT='73821571e33ddd5e4df44402c5541cffaa735f81';
const TITLE='Release FFL isolated V102 on main once 2026-12-04';
const SITE='a516be3b-6c65-4f54-a9fb-23c5361bf3d2';
const expected=process.argv[2],checkOnly=process.argv[3]==='--check-only';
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
 assert.equal(parents[0],MAIN_PARENT,'main moved; require new audit');
 assert.match(expected||'',/^[a-f0-9]{40}$/);
 assert.equal(treeWithoutConfig(),expected,'release payload tree differs');
}
if(checkOnly){try{validate()}catch(e){console.error('V102_RELEASE_GATE_DENIED '+e.message);process.exitCode=1}}
else if(subject!==TITLE){
 // All preexisting authorized releases/preview builds use their normal source.
 execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});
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
 const expectedBlobs={'valuation-idp-v25-perf.js':'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974','value-history-v276.js':'16d59ea3eed4b0a3707fe2b043a2077550189ef9','netlify/functions/lib/league-all-time-highs.mjs':'43a5c7c4f9c3486eb568801850f5db6d683e0aba'};
 for(const [file,blob] of Object.entries(expectedBlobs))assert.equal(git('hash-object',file),blob,file);
 // Reject unexpected untracked/ignored function files before bundling.
 const extra=git('ls-files','--others','--','netlify/functions');
 assert.equal(extra,'','untracked server source in build');
 execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});
 assert.equal(git('diff','--cached','--name-only',PIN),'netlify.toml');
 assert.equal(git('diff','--name-only'),'');
 assert.equal(git('ls-files','--others','--','netlify/functions'),'','unexpected generated function source');
 console.log('FFL_RELEASE_SOURCE '+JSON.stringify({triggerCommit:head,applicationSource:PIN,applicationTree:git('rev-parse',PIN+'^{tree}'),projectedTree:git('write-tree'),model:'idp-v102-sample-maturity-v101-role-growth-lineage',expectedBlobs,configOnlyDifference:true}));
}
