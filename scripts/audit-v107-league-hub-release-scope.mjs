// Exact owner-tested Preview 687 release gate, not a new application change.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const base='7a878912856e5bff70c659f3b3e8d0a448d5e4f9',preview='f99f50c45d6662030321add7f3628461d4605f83';
assert.equal(git('rev-parse','origin/main'),base,'Main moved; re-audit required');
git('fetch','--no-tags','--depth=1','origin',preview);
assert.equal(git('rev-parse','FETCH_HEAD'),preview);
assert.deepEqual(git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean).sort(),[".github/workflows/netlify-v101-one-time-release-gate-ci.yml",".github/workflows/v107-league-hub-release-rehearsal.yml","netlify.toml","scripts/audit-v107-league-hub-release-scope.mjs","scripts/build-v107-league-hub-release.mjs","tests/managers-preview-readonly-fallback.test.mjs"]);
assert.equal(git('rev-parse','HEAD:league-hub-v451.js'),'5f7301baad2dc7b2fa29d2d47a6632ee87f0587f');
assert.equal(git('rev-parse','HEAD:league-hub-v451.js'),git('rev-parse',preview+':league-hub-v451.js'));
const entries=execFileSync('git',['ls-tree','HEAD'],{encoding:'utf8'}).split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n';
const tree=execFileSync('git',['mktree','--missing'],{input:entries,encoding:'utf8'}).trim();
const before=git('show',base+':netlify.toml');
const after=before.replace("command = \"node scripts/build-v106-historical-pick-release.mjs 6f676539489f32a7411d321ac118d5443433219e b1759d54032cb3ef1c8fb99cd75f479d86eb1c63\"",'command = "node scripts/build-v107-league-hub-release.mjs '+tree+' '+base+'"')
 .replace("process.exit(oldPreview||currentPreview||oneTime||v102||v103||v104||v105||newPreview||historicalPickPreview||v105new||v106||dailyPreview?1:0)","let v107=false;if(e.SITE_ID==='226ade73-7e75-4e48-86b1-dc98684a5c36'&&e.CONTEXT==='production'&&e.BRANCH==='main'){try{v107=require('node:child_process').spawnSync(process.execPath,['scripts/build-v107-league-hub-release.mjs','TREE_PLACEHOLDER','7a878912856e5bff70c659f3b3e8d0a448d5e4f9','--check-only'],{stdio:'inherit'}).status===0}catch{}};process.exit(oldPreview||currentPreview||oneTime||v102||v103||v104||v105||newPreview||historicalPickPreview||v105new||v106||dailyPreview||v107?1:0)".replace('TREE_PLACEHOLDER',tree));
assert.equal(git('show','HEAD:netlify.toml'),after,'Only exact one-time production gate and command may change');
console.log('V107_LEAGUE_HUB_RELEASE_SCOPE_PASS '+tree);
