// Strict isolated successor audit; no production permission, no network or live writes.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const base='ed261127b27dc13b947e3eae0dc7b130bd36f750';
const preview='3329fa63387e8d78eaeb2fd10d13e471fab6e0fc';
const pin='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const oldFinder='10cab63ce7437d9fdc80e3e5ca8c97462514ca7c';
const changes={
 'ui-player-values-v139.js':'9b3dbf6078ecf21f475e396473647997d5099165',
 'nonblocking-consensus-v277.js':'1bb2abe15584c17ad1866758675d0e4cd0cf70dd',
 'draft-pick-rankings-v527.js':'5de742bd7888808431e195747a9c71d82019b083',
 'ui-v18.js':'58cfb5fd2b29c1459e6e4b6770a0435540da9403'
};
const trade={
 'netlify/functions/value-history.mjs':'bdf138b18bf9948c36786ec85bac52064837b3d9',
 'netlify/functions/lib/trade-history-draft-lineage.mjs':'13ba263e337b4eda4cd8cba715f3bdf7ec85eb73',
 'netlify/functions/lib/trade-history-audited-draft-evidence.mjs':'c4f2ea9719e82775aefd4647450cc493531ccf3a',
 'value-history-v276.js':'611a7b1ecf65006ec89522886c77657bb445076c'
};
assert.equal(git('rev-parse','origin/main'),base,'main moved: re-audit');
git('merge-base','--is-ancestor',preview,'HEAD');
const allowed=['scripts/audit-v105-performance-runtime.mjs','.github/workflows/v105-performance-exact-audit.yml','tests/v105-hindsight-event-order.test.mjs'].sort();
assert.deepEqual(git('diff','--name-only',preview,'HEAD').split('\n').filter(Boolean).sort(),allowed);
for(const [file,sha] of Object.entries({...changes,...trade})){
 assert.equal(git('rev-parse',preview+':'+file),sha,file);
 assert.equal(git('hash-object',file),sha,file);
}
assert.equal(git('hash-object','trade-value-normalization-v139.js'),'b294f4330106a5c9cdc4cb9d1cf002b90135f250');
const guard=readFileSync('tests/finder-verified-653-regression.test.mjs','utf8');
const raw=guard.match(/const pinned=(\[[\s\S]*?\]);/);
assert.ok(raw,'Finder checkpoint list missing');
const pinned=JSON.parse(raw[1]);
const intentional=[];
for(const file of pinned){
 const frozen=git('rev-parse',oldFinder+':'+file);
 const current=changes[file]||git('rev-parse',pin+':'+file);
 if(frozen!==current){
   assert.equal(current,changes[file],'unreviewed Finder dependency change: '+file);
   intentional.push(file);
 }
}
assert.deepEqual(intentional.sort(),['draft-pick-rankings-v527.js','nonblocking-consensus-v277.js','ui-player-values-v139.js']);
console.log('V105_EXACT_SUCCESSOR_PROVENANCE_PASS '+JSON.stringify({preview,base,pin,unchangedFinderDependencies:pinned.length-intentional.length,reviewedSuccessors:intentional,releaseAuthorized:false}));
