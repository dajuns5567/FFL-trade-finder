// Read-only release build projection experiment. Never runs a deploy.
// Netlify's root, redirects, function paths and dependency layout stay intact.
// A future production gate must independently authorize the exact main commit;
// this audit implementation refuses Netlify production and all live contexts.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const pinned='79f2fe5fde33778bbb56f1549f5ee70262531205';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
assert.equal(process.env.GITHUB_ACTIONS,'true','CI rehearsal only');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/idp-v102-main-build-projection-20261204');
assert.equal(process.env.GITHUB_EVENT_NAME,'push');
assert.ok(!process.env.NETLIFY&&!process.env.SITE_ID&&!process.env.CONTEXT,'never run in Netlify');
assert.equal(git('status','--porcelain','--untracked-files=no'),'','tracked checkout must start clean');
const gate=readFileSync('netlify.toml','utf8'),source=git('rev-parse','HEAD');
git('fetch','--depth=1','origin',pinned);
assert.equal(git('rev-parse','FETCH_HEAD'),pinned);
const pinnedConfig=execFileSync('git',['show',pinned+':netlify.toml'],{encoding:'utf8'});
assert.equal(pinnedConfig.slice(pinnedConfig.indexOf('[functions]')),gate.slice(gate.indexOf('[functions]')),'Netlify routing/function settings differ');
git('restore','--source='+pinned,'--staged','--worktree','--','.',':(exclude)netlify.toml');
assert.equal(git('diff','--cached','--name-only',pinned),'netlify.toml');
assert.equal(git('diff','--name-only'),'');
assert.equal(git('rev-parse','HEAD'),source,'main revision changed');
assert.equal(git('hash-object','valuation-idp-v25-perf.js'),'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974');
assert.equal(git('hash-object','value-history-v276.js'),'16d59ea3eed4b0a3707fe2b043a2077550189ef9');
assert.equal(git('hash-object','netlify/functions/lib/league-all-time-highs.mjs'),'43a5c7c4f9c3486eb568801850f5db6d683e0aba');
execFileSync(process.execPath,['scripts/build-public-site.mjs'],{stdio:'inherit'});
assert.equal(git('diff','--cached','--name-only',pinned),'netlify.toml');
assert.equal(git('diff','--name-only'),'');
writeFileSync('/tmp/v102-projection-source.json',JSON.stringify({head:source,pinned,tree:git('write-tree'),onlyConfigDiff:true,productionWrites:0}));
console.log('V102_PROJECTION_SOURCE '+readFileSync('/tmp/v102-projection-source.json','utf8'));
