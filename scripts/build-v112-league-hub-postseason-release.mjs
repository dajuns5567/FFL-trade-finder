// One owner-authorized V112 production cutover, exact PR merge only.
// Project the actual V111 published runtime plus the accepted League Hub assets.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const BASE='73522edf0b243edaa9f9888e19fe630f200e5e34',LIVE='5c40bc2b855a76f37e98c67fe6fe75a44fcc7c9a',PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d',TITLE="Release FFL V112 League Hub postseason once 2026-12-15",SITE='226ade73-7e75-4e48-86b1-dc98684a5c36';
const SELF="scripts/build-v112-league-hub-postseason-release.mjs",WF=".github/workflows/netlify-v101-one-time-release-gate-ci.yml";
const ALL={
  "netlify/functions/lib/league-hub-verified-playoff-week.mjs": "ca9b357b8801f7a16c54a9237464a6ef94795455",
  "netlify/functions/lib/league-completed-week.mjs": "d17aec48d178c9089abda5f3678c6b48bd8dccbb",
  "netlify/functions/lib/league-hot-seat.mjs": "713516e6c8b11ba91ee9a5b712ea41301390354f",
  "league-hub-v451.js": "492a452c43e26077441f51d79c96945697ea247d",
  "tests/league-hub-async-tab-race.test.mjs": "8a8f16135397123208d74580c85f1c7a126e012c",
  "tests/league-week-independent-news.test.mjs": "05b90b9958e9d7c24f40e56eb2805fc42be6da70",
  "tests/weekly-awards-scheduled-capture.test.mjs": "0febb4b334cd720820a5664b069a7b10cb01df69",
  "tests/league-hub-postseason-contract.test.mjs": "bf7a1d48ee795159c6acbb55f1b3965e96a15317",
  "tests/weekly-awards-producer-partial-week.test.mjs": "cddbb4949ff5901e4af47cc836432163f69054b6",
  "netlify/functions/league-hub.mjs": "44a4ad0c90ec2189909ee658b60e3828b115e95f",
  "netlify/functions/site-v29.mjs": "f4e57228a94b49074b10d69c3c7878f6d1af9f6c"
};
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
  "netlify/functions/lib/inquirer-championship-context.mjs": "f5868d6fa6c0f74bd258b4ad968e1cbea2f08f41"
};
const PRIOR={
  "netlify/functions/site-v29.mjs": "32e9eba6b1df68aca68ebc263046b5f6099ecdbd",
  "netlify/functions/lib/league-all-time-highs.mjs": "e82b80e12a1e9ea13bcdb5539620e37ce28c3110",
  "netlify/functions/ktc-adapter.mjs": "407ffa6f6a10caea43f3ff2f175bb66354af14ce",
  "league-hub-v451.js": "5f7301baad2dc7b2fa29d2d47a6632ee87f0587f",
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
  "ui-v18.js": "58cfb5fd2b29c1459e6e4b6770a0435540da9403"
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const raw=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024});
function have(ref){try{git('cat-file','-e',ref+'^{commit}')}catch{git('fetch','--no-tags','--depth=1','origin',ref);assert.equal(git('rev-parse','FETCH_HEAD'),ref)}}
function treeWithoutConfig(){return execFileSync('git',['mktree','--missing'],{input:raw('ls-tree','HEAD').split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n',encoding:'utf8'}).trim()}
function expectedConfig(tree){return raw('show',BASE+':netlify.toml').replace("  command = \"if [ \\\"$SITE_ID\\\" = \\\"a516be3b-6c65-4f54-a9fb-23c5361bf3d2\\\" ]","  command = \"if [ \\\"$SITE_ID\\\" = \\\"226ade73-7e75-4e48-86b1-dc98684a5c36\\\" ] && [ \\\"$CONTEXT\\\" = \\\"production\\\" ] && [ \\\"$(git log -1 --format=%s)\\\" = \\\"Release FFL V112 League Hub postseason once 2026-12-15\\\" ]; then node scripts/build-v112-league-hub-postseason-release.mjs @TREE@ 73522edf0b243edaa9f9888e19fe630f200e5e34; elif [ \\\"$SITE_ID\\\" = \\\"a516be3b-6c65-4f54-a9fb-23c5361bf3d2\\\" ]".replaceAll('@TREE@',tree)).replace(";process.exit(oldPreview||",";let v112=false;if(e.SITE_ID==='226ade73-7e75-4e48-86b1-dc98684a5c36'&&e.CONTEXT==='production'&&e.BRANCH==='main'){try{v112=require('node:child_process').spawnSync(process.execPath,['scripts/build-v112-league-hub-postseason-release.mjs','@TREE@','73522edf0b243edaa9f9888e19fe630f200e5e34','--check-only'],{stdio:'inherit'}).status===0}catch{}};process.exit(v112||oldPreview||".replaceAll('@TREE@',tree))}
function scope(tree){have(BASE);assert.match(tree,/^[a-f0-9]{40}$/);assert.equal(treeWithoutConfig(),tree);
 assert.deepEqual(git('diff','--name-only',BASE,'HEAD').split('\n').filter(Boolean).sort(),[...Object.keys(ALL),...["tests/managers-preview-readonly-fallback.test.mjs","tests/managers-spotlight-verified-week.test.mjs","tests/fleeced-daily-week-filter.test.mjs","scripts/verify-weekly-automation-contract.mjs","scripts/audit-combined-weekly-badge-provenance.mjs"],'netlify.toml',SELF,WF].sort());
 for(const [f,sha] of Object.entries(ALL))assert.equal(git('hash-object',f),sha,f);
 assert.equal(readFileSync('netlify.toml','utf8'),expectedConfig(tree));
 assert.equal(readFileSync(WF,'utf8'),raw('show',BASE+':'+WF).replace("          if(process.env.GITHUB_HEAD_REF==='fix/legacy-site-forwarding-20261212'){","          if(process.env.GITHUB_HEAD_REF==='release/v112-league-hub-postseason-20261215'){\n            execFileSync(process.execPath,['scripts/build-v112-league-hub-postseason-release.mjs','--scope'],{stdio:'inherit'});\n            process.exit(0);\n          }\n          if(process.env.GITHUB_HEAD_REF==='fix/legacy-site-forwarding-20261212'){"));
 assert.equal(git('status','--porcelain','--untracked-files=no'),'');
}
if(process.argv.includes('--scope')){scope(treeWithoutConfig());console.log('V112_RELEASE_SCOPE_PASS');process.exit(0)}
const e=process.env,tree=process.argv[2],parent=process.argv[3],head=git('rev-parse','HEAD');
assert.equal(e.NETLIFY,'true');assert.equal(e.SITE_ID,SITE);assert.equal(e.CONTEXT,'production');assert.equal(e.BRANCH,'main');assert.equal(e.COMMIT_REF,head);assert.equal(parent,BASE);assert.equal(git('log','-1','--format=%s'),TITLE);
const parents=git('cat-file','-p','HEAD').split('\n\n')[0].split('\n').filter(x=>x.startsWith('parent ')).map(x=>x.slice(7));
assert.equal(parents.length,2,'Protected PR merge required');assert.equal(parents[0],BASE);
scope(tree);
if(process.argv.includes('--check-only')){console.log('V112_PRODUCTION_GATE_PASS');process.exit(0)}
have(LIVE);have(PIN);
for(const [f,sha] of Object.entries(PRIOR))assert.equal(git('rev-parse',LIVE+':'+f),sha,'V111 source drift '+f);
for(const [f,sha] of Object.entries(RUNTIME))assert.equal(git('hash-object',f),sha,'Release source drift '+f);
git('restore','--source='+PIN,'--staged','--worktree','--','.',':(exclude)netlify.toml',':(exclude)'+SELF);
git('restore','--source='+head,'--staged','--worktree','--',...Object.keys(RUNTIME));
function verify(){
 assert.deepEqual(git('diff','--cached','--name-only',PIN).split('\n').filter(Boolean).sort(),['netlify.toml',SELF,...Object.keys(RUNTIME)].sort());
 assert.equal(git('diff','--name-only'),'');assert.equal(git('rev-parse','HEAD'),head);
 for(const [f,sha] of Object.entries(RUNTIME))assert.equal(git('hash-object',f),sha,f);
 assert.equal(git('ls-files','--others','--','netlify/functions'),'');
}
verify();execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});verify();
console.log('FFL_RELEASE_SOURCE '+JSON.stringify({triggerCommit:head,verifiedPreview:'ebdf96697fec3a0e0f1b0870dc140c31bdb23450',applicationSource:PIN,projectedTree:git('write-tree'),release:'V112-League-Hub-postseason',runtime:RUNTIME}));
