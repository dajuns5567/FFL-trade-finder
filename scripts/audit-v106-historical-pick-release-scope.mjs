// Accepted Preview 682 only, with exact separate production authorization.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const base='b1759d54032cb3ef1c8fb99cd75f479d86eb1c63',preview='008d038276752c79a028aaa9f3378356da289059';
assert.equal(git('rev-parse','origin/main'),base,'Main moved; re-audit required');
git('fetch','--no-tags','origin',preview);
git('merge-base','--is-ancestor',preview,'HEAD');
const changes=['.github/workflows/netlify-v101-one-time-release-gate-ci.yml','.github/workflows/trade-history-2025-pick-values-audit.yml','.github/workflows/v106-historical-pick-release-rehearsal.yml','netlify.toml','scripts/audit-v106-historical-pick-release-scope.mjs','scripts/build-v106-historical-pick-release.mjs','tests/managers-preview-readonly-fallback.test.mjs'].sort();
assert.deepEqual(git('diff','--name-only',preview,'HEAD').split('\n').filter(Boolean).sort(),changes);
assert.equal(git('rev-parse','HEAD:value-history-v276.js'),'53d6abf7dfb85e6621027106ab9401650f444f71');
const entries=execFileSync('git',['ls-tree','HEAD'],{encoding:'utf8'}).split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n';
const tree=execFileSync('git',['mktree','--missing'],{input:entries,encoding:'utf8'}).trim();
const before=git('show',preview+':netlify.toml');
const after=before.replace('command = "node scripts/build-v105-new-site-release.mjs 99b3ffe2246a71562ff96de53332606c0141a5bf 195c57a79c66e879db78e8ddb3198464e19fa49f"','command = "node scripts/build-v106-historical-pick-release.mjs '+tree+' '+base+'"')
 .replace('process.exit(oldPreview||currentPreview||oneTime||v102||v103||v104||v105||newPreview||historicalPickPreview||v105new?1:0)',"let v106=false;if(e.SITE_ID==='226ade73-7e75-4e48-86b1-dc98684a5c36'&&e.CONTEXT==='production'&&e.BRANCH==='main'){try{v106=require('node:child_process').spawnSync(process.execPath,['scripts/build-v106-historical-pick-release.mjs','"+tree+"','"+base+"','--check-only'],{stdio:'inherit'}).status===0}catch{}};process.exit(oldPreview||currentPreview||oneTime||v102||v103||v104||v105||newPreview||historicalPickPreview||v105new||v106?1:0)");
assert.equal(git('show','HEAD:netlify.toml'),after,'Only exact new production gate and command may change');
console.log('V106_HISTORICAL_PICK_RELEASE_SCOPE_PASS '+tree);
