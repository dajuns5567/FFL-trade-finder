// New Netlify account V105 production projection. No Netlify authorization is
// granted by this file alone. The exact parent and payload must be reviewed
// and wired into the one-time gate separately.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const e=process.env;
const PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const VERIFIED='830e42b27396abd5cfaa2556e75428b50dd54db7';
const SITE='226ade73-7e75-4e48-86b1-dc98684a5c36';
const blobs={
 'netlify/functions/value-history.mjs':'bdf138b18bf9948c36786ec85bac52064837b3d9',
 'netlify/functions/lib/trade-history-draft-lineage.mjs':'13ba263e337b4eda4cd8cba715f3bdf7ec85eb73',
 'netlify/functions/lib/trade-history-audited-draft-evidence.mjs':'c4f2ea9719e82775aefd4647450cc493531ccf3a',
 'value-history-v276.js':'611a7b1ecf65006ec89522886c77657bb445076c',
 'ui-player-values-v139.js':'9b3dbf6078ecf21f475e396473647997d5099165',
 'nonblocking-consensus-v277.js':'1bb2abe15584c17ad1866758675d0e4cd0cf70dd',
 'draft-pick-rankings-v527.js':'5de742bd7888808431e195747a9c71d82019b083',
 'ui-v18.js':'58cfb5fd2b29c1459e6e4b6770a0435540da9403'
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const run=()=>execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});
const TITLE='Release FFL V105 new Netlify site once 2026-12-06';
const expected=process.argv[2],parent=process.argv[3],checkOnly=process.argv[4]==='--check-only';
const head=git('rev-parse','HEAD'),subject=git('log','-1','--format=%s');
function treeWithoutConfig(){
 const entries=execFileSync('git',['ls-tree','HEAD'],{encoding:'utf8'}).split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n';
 return execFileSync('git',['mktree','--missing'],{input:entries,encoding:'utf8'}).trim();
}
function validate(){
 assert.equal(e.SITE_ID,SITE);
 assert.equal(e.CONTEXT,'production');
 assert.equal(e.BRANCH,'main');
 assert.equal(e.NETLIFY,'true');
 assert.equal(e.COMMIT_REF,head);
 assert.equal(subject,TITLE);
 assert.equal(parent,'195c57a79c66e879db78e8ddb3198464e19fa49f','only approved main base');
 assert.match(parent||'',/^[a-f0-9]{40}$/);
 assert.match(expected||'',/^[a-f0-9]{40}$/);
 const parents=git('cat-file','-p','HEAD').split('\n\n')[0].split('\n').filter(x=>x.startsWith('parent ')).map(x=>x.slice(7));
 assert.equal(parents.length,2,'release requires a PR merge');
 assert.equal(parents[0],parent,'main parent moved; require new audit');
 assert.equal(treeWithoutConfig(),expected,'release payload tree differs');
 for(const [f,sha] of Object.entries(blobs))assert.equal(git('rev-parse','HEAD:'+f),sha,'unverified runtime '+f);
}
if(checkOnly){
 try{validate();console.log('V105_NEW_SITE_RELEASE_GATE_ACCEPTED')}catch(error){console.error('V105_NEW_SITE_RELEASE_GATE_DENIED '+error.message);process.exitCode=1}
}else if(subject===TITLE){
 validate();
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
 console.log('FFL_RELEASE_SOURCE '+JSON.stringify({triggerCommit:head,verifiedPreview:VERIFIED,applicationSource:PIN,projectedTree:git('write-tree'),blobs,release:'V105-new-site-only'}));
}else{
 // Existing authorization remains exactly as it was. No new production gate.
 if(e.SITE_ID===SITE&&e.CONTEXT==='deploy-preview'&&String(e.REVIEW_ID)==='680'){
  execFileSync(process.execPath,['scripts/build-v105-new-account-preview.mjs','680'],{stdio:'inherit'});
 }else{
  execFileSync(process.execPath,['scripts/build-v105-performance-release.mjs','e3e3c5e55734f2cf46de1526e91cf72d6d4179fa','ed261127b27dc13b947e3eae0dc7b130bd36f750'],{stdio:'inherit'});
 }
}
