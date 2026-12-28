// V118 exact V117-based manager weekly badges. Production requires exact one-time gate.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const BASE='322d674a19341f2bd092f656cce72104290e38f3',PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d',LIVE='7e8721385242a4b70cd46a8765209bec073f2dc5';
const ACCEPTED='a54d91f20500d09c296b228ecb82340ac66580f5',BASE_TREE='fdbbb1dcf587b413a2c76eb28360645cc49a19b0',RELEASE_TREE='4e9853ec908429a0a6ed66d771ed1d84e26c12b7';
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
const CHECKPOINT='9a3aed5ca1d581f623f87a3668eb251a27207db3', MAIN='47595ea67c1341b6c97a14535722f5524ad8e1ac';
const head=git(root,'rev-parse','HEAD');
const V117_MAIN='273df2d4133b2c29898f77c85c390908d14f5505';
const args=process.argv.slice(2),release=args[0]==='--release'||args[0]==='--check-only',subject='Release FFL V118 manager weekly badge attribution once';
const builder='scripts/build-v118-manager-weekly-badges-preview.mjs';
const mask=(cwd,ref)=>execFileSync('git',['mktree','--missing'],{cwd,input:raw(cwd,'ls-tree',ref).split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n',encoding:'utf8'}).trim();
function expectedConfig(tree){
 const prev=raw(root,'show',V117_MAIN+':netlify.toml'),check='node '+builder+' --check-only '+tree+' >/dev/null 2>&1';
 assert.equal(prev.split('  command = "if ').length,3);
 assert.equal(prev.split('  ignore = "if ').length,2);
 return prev.replace('  command = "if ','  command = "if '+check+'; then node '+builder+' --release '+tree+'; elif ').replace('  ignore = "if ','  ignore = "if '+check+'; then exit 1; fi; if ');
}
have(MAIN);have(V117_MAIN);
assert.equal(git(root,'status','--porcelain','--untracked-files=no'),'');
assert.equal(git(root,'merge-base',V117_MAIN,head),V117_MAIN);
assert.deepEqual(git(root,'diff','--name-only',V117_MAIN,head).split('\n').filter(Boolean).sort(),['league-hub-v451.js','tests/v118-manager-weekly-badges.test.mjs','.github/workflows/netlify-v101-one-time-release-gate-ci.yml','.github/workflows/v118-manager-weekly-badges.yml',builder,'scripts/test-v118-release-gate.mjs','netlify.toml'].sort());
const inputTree=mask(root,head);
assert.equal(raw(root,'show',head+':netlify.toml'),expectedConfig(inputTree),'Exact approved gate configuration');
if(release){
 assert.equal(args.length,2);assert.equal(args[1],inputTree);
 assert.equal(e.NETLIFY,'true');assert.equal(e.SITE_ID,'226ade73-7e75-4e48-86b1-dc98684a5c36');assert.equal(e.CONTEXT,'production');assert.equal(e.BRANCH,'main');assert.equal(e.COMMIT_REF,head);
 assert.equal(git(root,'show','-s','--format=%s',head),subject);
 const parents=git(root,'show','-s','--format=%P',head).split(' ');
 assert.equal(parents.length,2);assert.equal(parents[0],V117_MAIN);
 assert.equal(git(root,'rev-parse',parents[1]+'^{tree}'),git(root,'rev-parse',head+'^{tree}'));
 if(args[0]==='--check-only')process.exit(0);
}else{
 assert.deepEqual(args,['--rehearse']);assert.notEqual(e.NETLIFY,'true');
 assert.equal(e.GITHUB_ACTIONS,'true');assert.equal(e.GITHUB_EVENT_NAME,'pull_request');assert.equal(e.GITHUB_HEAD_REF,'fix/v118-manager-weekly-badges');
}
const HUB='league-hub-v451.js',OLD='492a452c43e26077441f51d79c96945697ea247d',NEW='ea766aa46bd6a7a9db6770cad17c3ec197edee00';
const SITE_LOADER='netlify/functions/site-v29.mjs',V116_TREE='7a7eacd7e0fea6122f3146a7abc80eaeb5e25092',V117_TREE='a415f2e7a424b4b630dda3fb069c86e173e4b548';
have(CHECKPOINT);
for(const ref of [BASE,PIN,LIVE,ACCEPTED])have(ref);
const parent=mkdtempSync(join(tmpdir(),'ffl-v118-project-')),path=join(parent,'projection');let added=false;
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
 const audited=raw(root,'show',MAIN+':'+awardPath);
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
 assert.equal(finalTree,V116_TREE);
 assert.equal(git(path,'hash-object',HUB),OLD);
 assert.equal(git(path,'hash-object',SITE_LOADER),'1cc7923ff8687f83f9cd4e31a61b91c388d000be');
 const render=()=>execFileSync(process.execPath,['--input-type=module','-e',"import site from './netlify/functions/site-v29.mjs';const response=await site();if(!response.ok)throw Error('site loader');process.stdout.write(await response.text())"],{cwd:path,encoding:'utf8',maxBuffer:32*1024*1024});
 const beforeHtml=render();
 assert.ok(beforeHtml.includes('/'+HUB+'?v='+OLD),'Prior deployed loader points to V116 asset');
 git(path,'restore','--source='+V117_MAIN,'--staged','--worktree','--',HUB);
 const loaderFile=join(path,SITE_LOADER),oldLoader=readFileSync(loaderFile,'utf8');
 writeFileSync(loaderFile,replaceOnce(oldLoader,'"'+HUB+'": "'+OLD+'"','"'+HUB+'": "'+NEW+'"'));
 git(path,'add','--',SITE_LOADER);
 assert.equal(git(path,'hash-object',SITE_LOADER),'9274271b4a92394c48d001684563c4110d3b8705');
 const v117=git(path,'write-tree');
 assert.equal(v117,V117_TREE);
 assert.deepEqual(git(path,'diff','--name-only',V116_TREE,v117).split('\n').sort(),[HUB,SITE_LOADER].sort());

 const v117Html=render();
 assert.ok(v117Html.includes('/'+HUB+'?v='+NEW));
 const v118Head='95b1654966517db1912145b8be4c6213289180bc';
 assert.equal(git(root,'rev-parse',head+':'+HUB),v118Head);
 git(path,'restore','--source='+head,'--staged','--worktree','--',HUB);
 writeFileSync(loaderFile,replaceOnce(readFileSync(loaderFile,'utf8'),'"'+HUB+'": "'+NEW+'"','"'+HUB+'": "'+v118Head+'"'));
 git(path,'add','--',SITE_LOADER);
 const v118=git(path,'write-tree'),newLoader=git(path,'hash-object',SITE_LOADER),after=render();
 assert.equal(v118,'09ab6a68e0ca4b2f572fa9e05b23998dc4d0e159');assert.equal(newLoader,'92df02edf47a1c6f60550e0f857415c9ae67d102');
 assert.deepEqual(git(path,'diff','--name-only',V117_TREE,v118).split('\n').sort(),[HUB,SITE_LOADER].sort());
 const revision=html=>html.match(/<meta name="fll-client-revision" content="([a-f0-9]{64})"/)?.[1];
 assert.ok(revision(v117Html)&&revision(after)&&revision(v117Html)!==revision(after));assert.equal(revision(after),'b8a5e24b9e33e9a4e8c43856bd3e8a3cf1a9a65c93627bdb5df9286e070b7326');
 assert.ok(after.includes('/'+HUB+'?v='+v118Head)&&!after.includes('/'+HUB+'?v='+NEW));
 assert.equal(after.replaceAll(v118Head,NEW).replaceAll(revision(after),revision(v117Html)),v117Html);
 execFileSync(process.execPath,['scripts/build-public-site.mjs'],{cwd:path,stdio:'inherit'});
 assert.equal(git(path,'hash-object',join(path,'.public-site',HUB)),v118Head);
 assert.equal(git(path,'write-tree'),v118);
 assert.equal(git(path,'diff','--name-only'),'');
 assert.equal(git(path,'ls-files','--others','--','netlify/functions'),'');
 for(const testPath of ['tests/v117-manager-draft-profile.test.mjs','tests/v118-manager-weekly-badges.test.mjs'])
  writeFileSync(join(path,testPath),raw(root,'show',head+':'+testPath));
 execFileSync(process.execPath,['--test','tests/v117-manager-draft-profile.test.mjs','tests/v118-manager-weekly-badges.test.mjs','tests/managers-client-refresh-runtime.test.mjs'],{cwd:path,stdio:'inherit'});
 assert.equal(git(root,'rev-parse','HEAD'),head);
 assert.equal(git(root,'status','--porcelain','--untracked-files=no'),'');
 if(release){
  git(root,'restore','--source='+v118,'--staged','--worktree','--','.',':(exclude)netlify.toml');
  const verify=()=>{assert.equal(mask(root,git(root,'write-tree')),mask(root,v118));assert.equal(git(root,'diff','--name-only'),'');assert.equal(git(root,'rev-parse','HEAD'),head);assert.equal(git(root,'ls-files','--others','--','netlify/functions'),'');};
  verify();execFileSync(process.execPath,['scripts/build-public-site.mjs'],{cwd:root,stdio:'inherit'});verify();
  assert.equal(git(root,'hash-object',join(root,'.public-site',HUB)),v118Head);
 }
 console.log('V118_EXACT_V117_PROJECTION_PASS',JSON.stringify({baseline:V117_TREE,projection:v118,changed:[HUB,SITE_LOADER],asset:v118Head,loader:newLoader,revision:revision(after),commit:head}));
}finally{if(added)git(root,'worktree','remove','--force',path);rmSync(parent,{recursive:true,force:true})}
