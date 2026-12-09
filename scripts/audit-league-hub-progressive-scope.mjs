// Strict candidate scope. No preview or production authorization.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const base='90e2d36ad468f355ad3106067a6e84d9400e03d8',published='60682b0c31158f5bcd64a0a1bfee6fa1184644fb',pin='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
assert.equal(git('rev-parse','origin/main'),base,'main moved; re-audit candidate');
assert.equal(git('rev-parse',base+':league-hub-v451.js'),'4e3706414988e9aee8508ee0b299ed38abcc4432');
git('fetch','--no-tags','--depth=1','origin',pin);
assert.equal(git('rev-parse','FETCH_HEAD'),pin);
assert.equal(git('rev-parse',pin+':league-hub-v451.js'),'4e3706414988e9aee8508ee0b299ed38abcc4432','actual deployed source');
assert.deepEqual(git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean).sort(),["league-hub-v451.js","scripts/audit-combined-weekly-badge-provenance.mjs","scripts/audit-inquirer-closed-preview-scope.mjs","scripts/audit-league-hub-progressive-scope.mjs","tests/league-hub-async-tab-race.test.mjs","tests/managers-preview-readonly-fallback.test.mjs"]);
assert.equal(git('hash-object','league-hub-v451.js'),'5f7301baad2dc7b2fa29d2d47a6632ee87f0587f');
assert.equal(git('hash-object','netlify.toml'),git('rev-parse',published+':netlify.toml'),'deployment gate must remain unchanged');
console.log('DAILY_PROGRESSIVE_SCOPE_PASS '+JSON.stringify({base,published,pin,runtime:'5f7301baad2dc7b2fa29d2d47a6632ee87f0587f',previewAuthorized:false,productionAuthorized:false}));
