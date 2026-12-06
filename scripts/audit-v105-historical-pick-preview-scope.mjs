// Exact PR 682 scope, no production permission. All prior releases retain their existing gates.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const base='b1759d54032cb3ef1c8fb99cd75f479d86eb1c63';
assert.equal(git('rev-parse','origin/main'),base,'Production baseline moved; re-audit required');
git('merge-base','--is-ancestor',base,'HEAD');
const exact={
 '.github/workflows/trade-history-2025-pick-values-audit.yml':'c646cc431123f4df161449cb43196a560152bdb3',
 'netlify.toml':'5e354ade27cec5d7badeb90549a41a15c071bf0a',
 'scripts/build-v105-historical-pick-preview.mjs':'d5e7a0526f4bfcb9b330be73b829b2836f14ca3e',
 'tests/trade-history-2025-pick-values.test.mjs':'964d2467ca7375e4ac737a6f6e83054e419b4e93',
 'value-history-v276.js':'53d6abf7dfb85e6621027106ab9401650f444f71'
};
const ci=['.github/workflows/netlify-v101-one-time-release-gate-ci.yml','scripts/audit-combined-weekly-badge-provenance.mjs','tests/managers-preview-readonly-fallback.test.mjs','scripts/audit-v105-historical-pick-preview-scope.mjs'];
assert.deepEqual(git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean).sort(),[...Object.keys(exact),...ci].sort());
for(const [p,sha] of Object.entries(exact))assert.equal(git('rev-parse','HEAD:'+p),sha,p);
for(const p of ['scripts/build-v105-new-site-release.mjs','scripts/build-v105-new-account-preview.mjs','scripts/build-public-site.mjs'])assert.equal(git('rev-parse','HEAD:'+p),git('rev-parse',base+':'+p),p);
console.log('HISTORICAL_PICK_PREVIEW_SCOPE_PASS: exact historical file, preview-only configuration and CI reconciliation; no production authorization');
