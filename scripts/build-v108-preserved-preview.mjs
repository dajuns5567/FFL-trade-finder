// Private V108 hosted acceptance only. Reconstruct the exact V107 public
// projection and replace only the four audited valuation consumer/scorer files.
// Use finalized W13 evidence in a preview-only static asset. No shared writes.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import assert from 'node:assert/strict';
const e=process.env;
const PIN='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d',V107='698179e8e191e4c92174d6f94195f22f65d1ffd9',DATA='9f47ad9d215ab629b67f1bcfe4786966738a4a98';
const SITE='226ade73-7e75-4e48-86b1-dc98684a5c36',REVIEW='692';
const old={
 'league-hub-v451.js':'5f7301baad2dc7b2fa29d2d47a6632ee87f0587f',
 'netlify/functions/value-history.mjs':'bdf138b18bf9948c36786ec85bac52064837b3d9',
 'netlify/functions/lib/trade-history-draft-lineage.mjs':'13ba263e337b4eda4cd8cba715f3bdf7ec85eb73',
 'netlify/functions/lib/trade-history-audited-draft-evidence.mjs':'c4f2ea9719e82775aefd4647450cc493531ccf3a',
 'ui-player-values-v139.js':'9b3dbf6078ecf21f475e396473647997d5099165',
 'nonblocking-consensus-v277.js':'1bb2abe15584c17ad1866758675d0e4cd0cf70dd',
 'draft-pick-rankings-v527.js':'5de742bd7888808431e195747a9c71d82019b083',
 'ui-v18.js':'58cfb5fd2b29c1459e6e4b6770a0435540da9403'
};
const corrected={'valuation-idp-v25-perf.js':'436b999f31727ec43277603d02e486dcbaeca5c0','valuation-idp-v36.js':'7703d29ca21147cbeb5055df0e739180802d951f','valuation-idp-v43.js':'d244049534d31df8331587d212b3cbfc8e8b12c8','value-history-v276.js':'28c636d43b54832628774ca27469d1d342afd148'};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:64*1024*1024}).trim();
const run=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'});
assert.equal(e.SITE_ID,SITE);assert.equal(e.CONTEXT,'deploy-preview');assert.equal(String(e.REVIEW_ID),REVIEW);assert.equal(e.NETLIFY,'true');
const head=git('rev-parse','HEAD');assert.equal(e.COMMIT_REF,head);assert.equal(git('status','--porcelain','--untracked-files=no'),'');
for(const sha of [PIN,V107,DATA]){git('fetch','--no-tags','--depth=1','origin',sha);assert.equal(git('rev-parse','FETCH_HEAD'),sha);}
for(const [f,sha] of Object.entries(old))assert.equal(git('rev-parse',V107+':'+f),sha);
const source={};
for(const [f,sha] of Object.entries(corrected)){const p='scripts/candidates/idp-preserved-production/'+f;assert.equal(git('hash-object',p),sha);source[f]=readFileSync(p);}
const cfg=readFileSync('netlify.toml','utf8'),pinned=git('show',PIN+':netlify.toml');assert.equal(cfg.slice(cfg.indexOf('[functions]')).trim(),pinned.slice(pinned.indexOf('[functions]')).trim(),'function and routing config must remain identical');
const temp=mkdtempSync(join(tmpdir(),'v108-preview-'));
for(const f of ['manifest.json','offense-history.json','players.json','2026/qualified-weekly-stats.json','2026/season-stats.json']){const p=join(temp,f);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,execFileSync('git',['show',DATA+':data/sleeper/'+f],{maxBuffer:64*1024*1024}));}
run('scripts/build-idp-smoothing-compact.mjs',temp,join(temp,'legacy.json'));
run('scripts/verify-idp-smoothing-compact.mjs',join(temp,'offense-history.json'),join(temp,'legacy.json'));
run('scripts/build-idp-five-game-parallel.mjs',temp);
const fixture=join(temp,'offense-history-five-game.json');
run('scripts/verify-idp-five-game-parallel.mjs',join(temp,'legacy.json'),fixture);
const compact=JSON.parse(readFileSync(fixture,'utf8'));assert.equal(compact.completedWeek,13);assert.equal(Object.keys(compact.idpProductionEvidence.records).length,809);
git('restore','--source='+PIN,'--staged','--worktree','--','.',':(exclude)netlify.toml');
git('restore','--source='+V107,'--staged','--worktree','--',...Object.keys(old));
for(const [f,bytes] of Object.entries(source)){writeFileSync(f,bytes);git('add','--',f);assert.equal(git('hash-object',f),corrected[f]);}
const client='sleeper-history-client-v22.js';
assert.equal(git('hash-object',client),'72623117bd5dede550a70c7c9d1c2466ff7d94f0');
const original=readFileSync(client,'utf8'),marker="const SNAPSHOT_URL='/sleeper-data/offense-history.json';";
assert.equal(original.split(marker).length,2);
writeFileSync(client,original.replace(marker,"const SNAPSHOT_URL='/data/v108-preserved-preview-offense-history.json';"));git('add','--',client);
const expected=['netlify.toml',...Object.keys(old),...Object.keys(corrected),client].sort();
assert.deepEqual(git('diff','--cached','--name-only',PIN).split('\n').sort(),expected);
assert.equal(git('diff','--name-only'),'');
assert.equal(git('ls-files','--others','--','netlify/functions'),'');
run('scripts/build-public-site.mjs');
mkdirSync('.public-site/data',{recursive:true});copyFileSync(fixture,'.public-site/data/v108-preserved-preview-offense-history.json');
for(const [f,sha] of Object.entries(corrected))assert.equal(git('hash-object','.public-site/'+f),sha);
assert.equal(git('rev-parse','HEAD'),head);
console.log('PRIVATE_V108_PRESERVED_PREVIEW_SOURCE '+JSON.stringify({head,applicationSource:PIN,publishedV107:V107,fixture:DATA,completedWeek:13,productionDeployment:false,projectedTree:git('write-tree'),corrected}));
