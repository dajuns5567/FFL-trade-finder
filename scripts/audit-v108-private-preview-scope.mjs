// Review 691 scope only. No deployment or publication authorization.
// Pin the previously built preview inventory byte-for-byte; only this audit
// and its workflow dispatch may be added after the verified preview commit.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:64*1024*1024}).trim();
const base='698179e8e191e4c92174d6f94195f22f65d1ffd9';
const preview='3e9723d6915173adb0957ba7b5ba7fec50ed8cbf';
const ci=['.github/workflows/netlify-v101-one-time-release-gate-ci.yml','scripts/audit-v108-private-preview-scope.mjs'];
assert.equal(git('merge-base','origin/main','HEAD'),base,'main baseline moved; re-audit before release');
git('merge-base','--is-ancestor',preview,'HEAD');
const expected=[".github/workflows/idp-v108-history-contract.yml",".github/workflows/import-sleeper-history.yml",".github/workflows/netlify-v101-one-time-release-gate-ci.yml",".github/workflows/value-history-headless-refresh.yml","netlify.toml","scripts/archive-league-all-time-highs.mjs","scripts/archive-scheduled-award-records.mjs","scripts/archive-value-history.mjs","scripts/audit-combined-weekly-badge-provenance.mjs","scripts/audit-v108-private-preview-scope.mjs","scripts/build-idp-v108-smoothing-compact.mjs","scripts/build-v108-private-preview.mjs","scripts/candidates/v108/valuation-idp-v25-perf.js","scripts/candidates/v108/valuation-idp-v36.js","scripts/candidates/v108/valuation-idp-v43.js","scripts/candidates/valuation-idp-v108-raw.js","scripts/idp-v108-release-contract.mjs","scripts/test-idp-v108-release-contract.mjs","scripts/value-history-headless-refresh.mjs","scripts/verify-idp-v108-smoothing-compact.mjs","scripts/verify-scheduled-all-time-highs.mjs","tests/managers-preview-readonly-fallback.test.mjs","tests/value-history-candidate-headless-contract.test.mjs","tests/value-history-model-era-v90.test.mjs","tests/value-history-v107-scheduled-promotion.test.mjs","value-history-v276.js"];
assert.deepEqual(git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean).sort(),expected,'unexpected V108 scope');
assert.deepEqual(git('diff','--name-only',preview,'HEAD').split('\n').filter(Boolean).sort(),ci.sort(),'preview runtime changed after validation');
for(const file of expected.filter(f=>!ci.includes(f)))assert.equal(git('rev-parse','HEAD:'+file),git('rev-parse',preview+':'+file),'changed validated preview source '+file);
const cfg=git('show',base+':netlify.toml');
const marker=';process.exit(oldPreview||';
assert.equal(cfg.split(marker).length,2);
const expectedConfig=cfg.replace(marker,";const v108Preview=e.SITE_ID==='226ade73-7e75-4e48-86b1-dc98684a5c36'&&e.CONTEXT==='deploy-preview'&&String(e.REVIEW_ID)==='691';process.exit(v108Preview||oldPreview||").replace('[context.deploy-preview]\n  command = "if ','[context.deploy-preview]\n  command = "if [ \\"$SITE_ID\\" = \\"226ade73-7e75-4e48-86b1-dc98684a5c36\\" ] && [ \\"$REVIEW_ID\\" = \\"691\\" ]; then node scripts/build-v108-private-preview.mjs; elif ');
assert.equal(git('show','HEAD:netlify.toml'),expectedConfig,'only exact private review gate and preview build command may change');
console.log('V108_PRIVATE_PREVIEW_SCOPE_PASS '+JSON.stringify({base,preview,files:expected.length,productionAuthorization:false}));
