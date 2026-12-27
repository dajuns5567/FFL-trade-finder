// V116 inactive exact V115-based historical attribution rehearsal.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const BASE='322d674a19341f2bd092f656cce72104290e38f3',PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d',LIVE='7e8721385242a4b70cd46a8765209bec073f2dc5';
const ACCEPTED='a54d91f20500d09c296b228ecb82340ac66580f5',BASE_TREE='fdbbb1dcf587b413a2c76eb28360645cc49a19b0',RELEASE_TREE='4e9853ec908429a0a6ed66d771ed1d84e26c12b7';
const SITE='226ade73-7e75-4e48-86b1-dc98684a5c36';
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
const CHECKPOINT='9a3aed5ca1d581f623f87a3668eb251a27207db3', MAIN='4c61f80e956b5f92e46d1a435f39d0666d3752f8';
const head=git(root,'rev-parse','HEAD');
const args=process.argv.slice(2);
const release=args[0]==='--release'||args[0]==='--check-only';
if(release){
 assert.equal(args.length,2);
 assert.match(args[1],/^[0-9a-f]{40}$/);
 assert.equal(e.NETLIFY,'true');
 assert.equal(e.SITE_ID,SITE);
 assert.equal(e.CONTEXT,'production');
 assert.equal(e.BRANCH,'main');
 assert.equal(e.COMMIT_REF,head);
 assert.equal(git(root,'show','-s','--format=%s',head),'Release FFL V116 historical draft award attribution once');
 const parents=git(root,'show','-s','--format=%P',head).split(' ');
 assert.equal(parents.length,2);
 assert.equal(parents[0],MAIN);
 assert.equal(git(root,'rev-parse',parents[1]+'^{tree}'),git(root,'rev-parse',head+'^{tree}'));
 assert.equal(masked(root,head),args[1],'Exact authorized release input tree');
}else{
 assert.deepEqual(args,['--rehearse']);
 assert.notEqual(e.NETLIFY,'true');
 assert.equal(e.GITHUB_ACTIONS,'true');
 assert.equal(e.GITHUB_EVENT_NAME,'pull_request');
 assert.equal(e.GITHUB_HEAD_REF,'fix/v116-historical-draft-award-attribution');
}
have(MAIN);
assert.equal(git(root,'status','--porcelain','--untracked-files=no'),'');
assert.deepEqual(git(root,'diff','--name-only',MAIN,head).split('\n').filter(Boolean).sort(),['scripts/build-v116-historical-draft-preview.mjs','.github/workflows/v116-historical-draft-attribution-ci.yml','netlify/functions/lib/award-records-durable.mjs','tests/v116-historical-draft-attribution.test.mjs','scripts/draft-observation-ledger.mjs','scripts/prepare-v116-award-archive.mjs','netlify.toml','.github/workflows/netlify-v101-one-time-release-gate-ci.yml'].sort());
assert.equal(git(root,'rev-parse',head+':netlify/functions/lib/award-records-durable.mjs'),'49da1cb95395e565a43b9ee8f935d1ea03d1a796');
if(args[0]==='--check-only')process.exit(0);
have(CHECKPOINT);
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
 const overlay={'netlify/functions/league-hub.mjs':'e1fced02053ff92092a92bfc7e1ce778602613b9','netlify/functions/lib/draft-award-attribution.mjs':'1d5096d3c39dce90313f5d3efdba6aaf6e4a01ee'};
 for(const [p,sha] of Object.entries(overlay)){
  assert.equal(git(root,'rev-parse',CHECKPOINT+':'+p),sha,p);
  git(path,'restore','--source='+CHECKPOINT,'--staged','--worktree','--',p);
 }
 const candidate=git(path,'write-tree');
 assert.equal(candidate,'a39d8dc923e7630bc19f77076adebe06f63aaca1','Exact accepted draft attribution projection');
 assert.deepEqual(git(path,'diff','--name-only',RELEASE_TREE,candidate).split('\n').sort(),Object.keys(overlay).sort());

 const awardPath='netlify/functions/lib/award-records-durable.mjs';
 assert.equal(git(path,'hash-object',awardPath),'e0d16829ba39a4aaf7ef68b852b21f797a9243a6');
 const projected=join(path,awardPath);
 const baseline=readFileSync(projected,'utf8');
 const audited=raw(root,'show',head+':'+awardPath);
 const insertion=audited.slice(audited.indexOf('// Audited 2025'),audited.indexOf('const draftKey='));
 function replaceOnce(source,before,after){
  assert.equal(source.split(before).length,2,before);
  return source.replace(before,after);
 }
 const patched=replaceOnce(baseline,'const draftKey=',insertion+'const draftKey=');
 const loop=' for(const row of [...previous,...incoming]){';
 writeFileSync(projected,replaceOnce(patched,loop,' for(const sourceRow of [...previous,...incoming]){\n  const row=normalizeHistoricalDraftOwner(sourceRow);'));
 git(path,'add','--',awardPath);
 const finalTree=git(path,'write-tree');
 assert.equal(finalTree,'7a7eacd7e0fea6122f3146a7abc80eaeb5e25092');
 assert.deepEqual(git(path,'diff','--name-only',candidate,finalTree).split('\n'),[awardPath]);
 assert.equal(git(path,'hash-object',awardPath),'59eef18df73407ff9285db1050d9669fa4bfafca');
 git(root,'restore','--source='+finalTree,'--staged','--worktree','--','.',':(exclude)netlify.toml');
 const verify=()=>{assert.equal(masked(root,git(root,'write-tree')),masked(root,finalTree));assert.equal(git(root,'diff','--name-only'),'');assert.equal(git(root,'rev-parse','HEAD'),head);assert.equal(git(root,'ls-files','--others','--','netlify/functions'),'')};
 verify();execFileSync(process.execPath,['scripts/build-public-site.mjs'],{cwd:root,stdio:'inherit'});verify();
 console.log('V116_EXACT_V115_PROJECTION_PASS',JSON.stringify({baseline:candidate,projection:finalTree,tree:git(root,'write-tree'),commit:head}));
}finally{if(added)git(root,'worktree','remove','--force',path);rmSync(parent,{recursive:true,force:true})}
