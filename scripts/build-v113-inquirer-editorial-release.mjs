// Exact owner-authorized V113 editorial projection; no unrelated main runtime.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const BASE="99725d3bb9c86b75f96a63085fd9533e68039162", PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d', TITLE="Release FFL V113 Inquirer editorial once 2026-12-24", SELF="scripts/build-v113-inquirer-editorial-release.mjs", WF=".github/workflows/netlify-v101-one-time-release-gate-ci.yml", SITE='226ade73-7e75-4e48-86b1-dc98684a5c36';
const LIVE='7e8721385242a4b70cd46a8765209bec073f2dc5';
const PRESERVED=["netlify/functions/lib/inquirer-championship-context.mjs"];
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
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const raw=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:32*1024*1024});
function have(ref){try{git('cat-file','-e',ref+'^{commit}')}catch{git('fetch','--no-tags','--depth=1','origin',ref);assert.equal(git('rev-parse','FETCH_HEAD'),ref)}}
function tree(){return execFileSync('git',['mktree','--missing'],{input:raw('ls-tree','HEAD').split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n',encoding:'utf8'}).trim()}
function config(t){return raw('show',BASE+':netlify.toml').replace('  command = "if ', '  command = "'+"if [ \\\"$SITE_ID\\\" = \\\"226ade73-7e75-4e48-86b1-dc98684a5c36\\\" ] && [ \\\"$CONTEXT\\\" = \\\"production\\\" ] && [ \\\"$(git log -1 --format=%s)\\\" = \\\"Release FFL V113 Inquirer editorial once 2026-12-24\\\" ]; then node scripts/build-v113-inquirer-editorial-release.mjs @TREE@; elif ".replaceAll('@TREE@',t)+'if ').replace('elif if ','elif ').replace(';process.exit(v112||',";let v113=false;if(e.SITE_ID==='226ade73-7e75-4e48-86b1-dc98684a5c36'&&e.CONTEXT==='production'&&e.BRANCH==='main'){try{v113=require('node:child_process').spawnSync(process.execPath,['scripts/build-v113-inquirer-editorial-release.mjs','@TREE@','--check-only'],{stdio:'inherit'}).status===0}catch{}};process.exit(v113||v112||".replaceAll('@TREE@',t))}
function scope(t){have(BASE);assert.match(t,/^[a-f0-9]{40}$/);assert.equal(tree(),t);assert.deepEqual(git('diff','--name-only',BASE,'HEAD').split('\n').filter(Boolean).sort(),[SELF,WF,'netlify.toml'].sort());assert.equal(readFileSync('netlify.toml','utf8'),config(t));assert.equal(readFileSync(WF,'utf8'),raw('show',BASE+':'+WF).replace("          if(process.env.GITHUB_HEAD_REF==='release/v112-league-hub-postseason-20261215'){","          if(process.env.GITHUB_HEAD_REF==='release/v113-inquirer-editorial-20261224'){\n            execFileSync(process.execPath,['scripts/build-v113-inquirer-editorial-release.mjs','--scope'],{stdio:'inherit'});\n            execFileSync(process.execPath,['scripts/build-v113-inquirer-editorial-release.mjs','--rehearse'],{stdio:'inherit'});\n            process.exit(0);\n          }\n          if(process.env.GITHUB_HEAD_REF==='release/v112-league-hub-postseason-20261215'){"));have(LIVE);for(const [p,s] of Object.entries(RUNTIME))assert.equal(PRESERVED.includes(p)?git('rev-parse',LIVE+':'+p):git('hash-object',p),s,p);assert.equal(git('status','--porcelain','--untracked-files=no'),'')}
const head=git('rev-parse','HEAD'),e=process.env,rehearse=process.argv.includes('--rehearse');
if(process.argv.includes('--scope')){scope(tree());console.log('V113_SCOPE_PASS');process.exit(0)}
if(rehearse){assert.equal(e.GITHUB_ACTIONS,'true');assert.equal(e.GITHUB_EVENT_NAME,'pull_request');assert.equal(e.GITHUB_HEAD_REF,"release/v113-inquirer-editorial-20261224");assert.notEqual(e.NETLIFY,'true');scope(tree())}else{assert.equal(e.NETLIFY,'true');assert.equal(e.SITE_ID,SITE);assert.equal(e.CONTEXT,'production');assert.equal(e.BRANCH,'main');assert.equal(e.COMMIT_REF,head);assert.equal(git('log','-1','--format=%s'),TITLE);const parents=git('show','-s','--format=%P','HEAD').split(' ');assert.equal(parents.length,2);assert.equal(parents[0],BASE);scope(process.argv[2]);if(process.argv.includes('--check-only')){console.log('V113_GATE_PASS');process.exit(0)}}
have(PIN);git('restore','--source='+PIN,'--staged','--worktree','--','.',':(exclude)netlify.toml',':(exclude)'+SELF);git('restore','--source='+head,'--staged','--worktree','--',...Object.keys(RUNTIME).filter(p=>!PRESERVED.includes(p)));if(PRESERVED.length)git('restore','--source='+LIVE,'--staged','--worktree','--',...PRESERVED);
function verify(){assert.deepEqual(git('diff','--cached','--name-only',PIN).split('\n').filter(Boolean).sort(),['netlify.toml',SELF,...Object.keys(RUNTIME)].sort());assert.equal(git('diff','--name-only'),'');assert.equal(git('rev-parse','HEAD'),head);for(const [p,s] of Object.entries(RUNTIME))assert.equal(git('hash-object',p),s,p);assert.equal(git('ls-files','--others','--','netlify/functions'),'')}
verify();execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});verify();console.log('V113_PROJECTION_PASS',JSON.stringify({source:PIN,tree:git('write-tree'),runtime:RUNTIME}));
