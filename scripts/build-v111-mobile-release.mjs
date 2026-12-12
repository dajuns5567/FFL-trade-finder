// V111 loader-only projection on exact V110 runtime. No Netlify authorization is
// granted by this file alone. The exact parent and payload must be reviewed
// and wired into the one-time gate separately.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const e=process.env;
const PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const VERIFIED='70da5e32b729e93a9583b129171a92675017e7a7';
const V107='698179e8e191e4c92174d6f94195f22f65d1ffd9';
const SITE='226ade73-7e75-4e48-86b1-dc98684a5c36';
const V108='d785687361d0faa1c904c26bf715326573625622';
const KTC_VERIFIED='bd8d59ba2144bdd55b0abddadcf3d9602595a6b4';
const V109='fb57e76e0377d7d17e37452006b0a9bace230b15';
const AWARD_VERIFIED='5094c34ec6d2b351d4fb04d9dee57e57dfa1422b';
const V110='180d90acd04905232381f993d1bbf3b185943f0b';
const MOBILE_VERIFIED='ea269b248ccc2f2939624ccf80f19fb4f86012d4';
const blobs={
 'netlify/functions/site-v29.mjs':'32e9eba6b1df68aca68ebc263046b5f6099ecdbd',
 'netlify/functions/lib/league-all-time-highs.mjs':'e82b80e12a1e9ea13bcdb5539620e37ce28c3110',
 'netlify/functions/ktc-adapter.mjs':'407ffa6f6a10caea43f3ff2f175bb66354af14ce',
 'league-hub-v451.js':'5f7301baad2dc7b2fa29d2d47a6632ee87f0587f',
 'netlify/functions/value-history.mjs':'bdf138b18bf9948c36786ec85bac52064837b3d9',
 'netlify/functions/lib/trade-history-draft-lineage.mjs':'13ba263e337b4eda4cd8cba715f3bdf7ec85eb73',
 'netlify/functions/lib/trade-history-audited-draft-evidence.mjs':'c4f2ea9719e82775aefd4647450cc493531ccf3a',
 'value-history-v276.js':'28c636d43b54832628774ca27469d1d342afd148',
 'valuation-idp-v25-perf.js':'436b999f31727ec43277603d02e486dcbaeca5c0',
 'valuation-idp-v36.js':'7703d29ca21147cbeb5055df0e739180802d951f',
 'valuation-idp-v43.js':'d244049534d31df8331587d212b3cbfc8e8b12c8',
 'sleeper-history-client-v22.js':'06677015c0f3285eaaf816e69f8555cd3d6971c3',
 'ui-player-values-v139.js':'9b3dbf6078ecf21f475e396473647997d5099165',
 'nonblocking-consensus-v277.js':'1bb2abe15584c17ad1866758675d0e4cd0cf70dd',
 'draft-pick-rankings-v527.js':'5de742bd7888808431e195747a9c71d82019b083',
 'ui-v18.js':'58cfb5fd2b29c1459e6e4b6770a0435540da9403'
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const run=()=>execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});
const TITLE='Release FFL V111 mobile synchronization once 2026-12-12';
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
 assert.equal(parent,e.FFL_V111_RELEASE_PARENT,'only separately approved main base');
 assert.equal(expected,e.FFL_V111_RELEASE_TREE,'only separately approved release payload');
 assert.match(parent||'',/^[a-f0-9]{40}$/);
 assert.match(expected||'',/^[a-f0-9]{40}$/);
 const parents=git('cat-file','-p','HEAD').split('\n\n')[0].split('\n').filter(x=>x.startsWith('parent ')).map(x=>x.slice(7));
 assert.equal(parents.length,2,'release requires a PR merge');
 assert.equal(parents[0],parent,'main parent moved; require new audit');
 assert.equal(treeWithoutConfig(),expected,'release payload tree differs');
 for(const [f,sha] of Object.entries(blobs))assert.equal(git('rev-parse','HEAD:'+f),sha,'unverified runtime '+f);
}
if(checkOnly){
 try{validate();console.log('V111_MOBILE_GATE_ACCEPTED')}catch(error){console.error('V111_MOBILE_GATE_DENIED '+error.message);process.exitCode=1}
}else if(subject===TITLE){
 validate();
 assert.equal(git('status','--porcelain','--untracked-files=no'),'');
 for(const [f,sha] of Object.entries(blobs))assert.equal(git('hash-object',f),sha,'Unverified trade runtime '+f);
 git('fetch','--depth=1','origin',V110);
 assert.equal(git('rev-parse','FETCH_HEAD'),V110);
 git('fetch','--depth=1','origin',MOBILE_VERIFIED);
 assert.equal(git('rev-parse','FETCH_HEAD'),MOBILE_VERIFIED);
 assert.equal(git('rev-parse',MOBILE_VERIFIED+':netlify/functions/site-v29.mjs'),blobs['netlify/functions/site-v29.mjs']);
 git('fetch','--depth=1','origin',V109);
 assert.equal(git('rev-parse','FETCH_HEAD'),V109);
 git('fetch','--depth=1','origin',AWARD_VERIFIED);
 assert.equal(git('rev-parse','FETCH_HEAD'),AWARD_VERIFIED);
 assert.equal(git('rev-parse',AWARD_VERIFIED+':netlify/functions/lib/league-all-time-highs.mjs'),blobs['netlify/functions/lib/league-all-time-highs.mjs']);
 git('fetch','--depth=1','origin',V108);
 assert.equal(git('rev-parse','FETCH_HEAD'),V108);
 git('fetch','--depth=1','origin',KTC_VERIFIED);
 assert.equal(git('rev-parse','FETCH_HEAD'),KTC_VERIFIED);
 assert.equal(git('rev-parse',KTC_VERIFIED+':netlify/functions/ktc-adapter.mjs'),blobs['netlify/functions/ktc-adapter.mjs']);
 git('fetch','--depth=1','origin',VERIFIED);
 assert.equal(git('rev-parse','FETCH_HEAD'),VERIFIED);
 git('fetch','--depth=1','origin',V107);
 assert.equal(git('rev-parse','FETCH_HEAD'),V107);
 for(const [f,sha] of Object.entries(blobs)){
   if(f==='netlify/functions/site-v29.mjs')continue;
   assert.equal(git('rev-parse',V110+':'+f),sha,'V110 runtime drift '+f);
   if(f==='netlify/functions/lib/league-all-time-highs.mjs')continue;
   assert.equal(git('rev-parse',V109+':'+f),sha,'V109 runtime drift '+f);
   if(f==='netlify/functions/ktc-adapter.mjs')continue;
   assert.equal(git('rev-parse',V108+':'+f),sha,'V108 runtime drift '+f);
   if(f==='sleeper-history-client-v22.js')continue;
   const corrected=['valuation-idp-v25-perf.js','valuation-idp-v36.js','valuation-idp-v43.js','value-history-v276.js'].includes(f);
   assert.equal(git('rev-parse',(corrected?VERIFIED+':scripts/candidates/idp-preserved-production/':V107+':')+f),sha,'verified source differs '+f);
 }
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
  assert.equal(git('ls-files','--others','--','data'),'');
 };
 verify();run();verify();
 console.log('FFL_RELEASE_SOURCE '+JSON.stringify({triggerCommit:head,verifiedPreview:VERIFIED,applicationSource:PIN,projectedTree:git('write-tree'),blobs,release:'V111-mobile-synchronization'}));
}else{
 // Preserve the exact previous release dispatcher, including its denial paths.
 execFileSync(process.execPath,['scripts/build-v110-award-reader-release.mjs','2a114bc0b17adc745cea735d2635ad13d8af9608','8ac9f5db4ff8e76fec0282500c00e929c92c02fb'],{stdio:'inherit',env:{...e,FFL_V110_RELEASE_TREE:'2a114bc0b17adc745cea735d2635ad13d8af9608',FFL_V110_RELEASE_PARENT:'8ac9f5db4ff8e76fec0282500c00e929c92c02fb'}});
}
