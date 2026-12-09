// Strict candidate scope. No preview or production authorization.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const base='90e2d36ad468f355ad3106067a6e84d9400e03d8',published='60682b0c31158f5bcd64a0a1bfee6fa1184644fb',pin='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
assert.equal(git('rev-parse','origin/main'),base,'main moved; re-audit candidate');
assert.equal(git('rev-parse',base+':league-hub-v451.js'),'4e3706414988e9aee8508ee0b299ed38abcc4432');
git('fetch','--no-tags','--depth=1','origin',pin);
assert.equal(git('rev-parse','FETCH_HEAD'),pin);
assert.equal(git('rev-parse',pin+':league-hub-v451.js'),'4e3706414988e9aee8508ee0b299ed38abcc4432','actual deployed source');
assert.deepEqual(git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean).sort(),[".github/workflows/netlify-v101-one-time-release-gate-ci.yml","league-hub-v451.js","netlify.toml","scripts/audit-combined-weekly-badge-provenance.mjs","scripts/audit-inquirer-closed-preview-scope.mjs","scripts/audit-league-hub-progressive-scope.mjs","scripts/build-v106-daily-preview.mjs","tests/league-hub-async-tab-race.test.mjs","tests/managers-preview-readonly-fallback.test.mjs"]);
assert.equal(git('hash-object','league-hub-v451.js'),'5f7301baad2dc7b2fa29d2d47a6632ee87f0587f');
assert.equal(git('hash-object','netlify.toml'),'6bb8ba7c97309ebeccd8193d625ad5bae12cc15f','only reviewed private preview gate');
assert.equal(git('hash-object','scripts/build-v106-daily-preview.mjs'),'8ed0bfad975e1545640add9189ddc1cce7b27755');
const command=JSON.parse(readFileSync('netlify.toml','utf8').match(/^\s*ignore = (".*")$/m)[1]);
for(const [site,context,review,expected] of [
 ['226ade73-7e75-4e48-86b1-dc98684a5c36','deploy-preview','687',1],
 ['a516be3b-6c65-4f54-a9fb-23c5361bf3d2','deploy-preview','687',0],
 ['226ade73-7e75-4e48-86b1-dc98684a5c36','deploy-preview','99999',0],
 ['226ade73-7e75-4e48-86b1-dc98684a5c36','production','687',0],
 ['226ade73-7e75-4e48-86b1-dc98684a5c36','branch-deploy','687',0],
 ['226ade73-7e75-4e48-86b1-dc98684a5c36','deploy-preview','682',1]
]){
 const result=spawnSync('sh',['-c',command],{encoding:'utf8',env:{...process.env,SITE_ID:site,SITE_NAME:'ffl-trade-finder',CONTEXT:context,REVIEW_ID:review,BRANCH:'main',NETLIFY:'true',COMMIT_REF:git('rev-parse','HEAD')}});
 assert.equal(result.status,expected,site+' '+context+' '+review+' '+result.stderr);
}
console.log('DAILY_PROGRESSIVE_SCOPE_PASS '+JSON.stringify({base,published,pin,runtime:'5f7301baad2dc7b2fa29d2d47a6632ee87f0587f',previewAuthorized:true,productionAuthorized:false}));
