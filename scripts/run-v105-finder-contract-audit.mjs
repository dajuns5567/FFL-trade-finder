// Test-only adapter. Never modify the approved production runtime or collector.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,unlinkSync,copyFileSync,mkdirSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import path from 'node:path';
import {V103_MODEL,V103_BLOB} from './idp-v103-release-contract.mjs';
const root=path.resolve(process.argv[2]||'isolated-v105');
assert.notEqual(root,process.cwd());
assert.notEqual(process.env.GITHUB_REF,'refs/heads/main');
assert.notEqual(process.env.GITHUB_EVENT_NAME,'schedule');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const preview='3329fa63387e8d78eaeb2fd10d13e471fab6e0fc';
const pin='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const expected={
 'netlify/functions/value-history.mjs':'bdf138b18bf9948c36786ec85bac52064837b3d9',
 'netlify/functions/lib/trade-history-draft-lineage.mjs':'13ba263e337b4eda4cd8cba715f3bdf7ec85eb73',
 'netlify/functions/lib/trade-history-audited-draft-evidence.mjs':'c4f2ea9719e82775aefd4647450cc493531ccf3a',
 'value-history-v276.js':'611a7b1ecf65006ec89522886c77657bb445076c',
 'ui-player-values-v139.js':'9b3dbf6078ecf21f475e396473647997d5099165',
 'nonblocking-consensus-v277.js':'1bb2abe15584c17ad1866758675d0e4cd0cf70dd',
 'draft-pick-rankings-v527.js':'5de742bd7888808431e195747a9c71d82019b083',
 'ui-v18.js':'58cfb5fd2b29c1459e6e4b6770a0435540da9403'
};
assert.equal(git('-C',root,'rev-parse','HEAD'),pin);
for(const [file,sha] of Object.entries(expected))assert.equal(git('-C',root,'hash-object',file),sha,file);
assert.deepEqual(git('-C',root,'diff','--cached','--name-only').split('\n').filter(Boolean).sort(),Object.keys(expected).sort());
assert.equal(git('-C',root,'diff','--name-only'),'');
assert.equal(git('-C',root,'hash-object','valuation-idp-v25-perf.js'),V103_BLOB);
assert.equal(git('hash-object','scripts/finder-live-browser-runner.mjs'),'b8e70b1a756a215dcc7f4eb460cec771223b5a2a');
assert.equal(git('hash-object','scripts/value-history-headless-refresh.mjs'),'e8fda0b6e0a2e38e510486e24830a7f6c7da30d5');
assert.equal(git('hash-object','scripts/idp-v103-release-contract.mjs'),'9a435274c646a02f18cb5e1c43dc14fb4e2db403');
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,'audit source anchor drift: '+a);return s.replace(a,b)};
const harness=['scripts/value-history-headless-refresh.mjs','scripts/idp-v102-release-contract.mjs','scripts/idp-v103-release-contract.mjs','scripts/finder-live-browser-audit.mjs','scripts/finder-scheduling-parity.mjs','scripts/finder-live-browser-runner.mjs'];
for(const file of harness){
 assert.equal(git('hash-object',file),git('rev-parse',preview+':'+file),'changed audit harness: '+file);
 copyFileSync(file,path.join(root,file));
}
// Preserve the exact existing 15-case desktop/mobile execution and all
// canonical readiness, parity, and V103 evidence gates in the collector.
// Only change the candidate-model selection. No scheduled approval.
let runner=readFileSync(path.join(root,'scripts/finder-live-browser-runner.mjs'),'utf8');
runner=replace(runner,"VALUE_HISTORY_CANDIDATE_MODEL:'idp-v101-verified-role-growth-v100-source-free-lineage'","VALUE_HISTORY_CANDIDATE_MODEL:"+JSON.stringify(V103_MODEL));
runner=replace(runner,"VALUE_HISTORY_V101_APPROVED:'0'","VALUE_HISTORY_V101_APPROVED:'0',VALUE_HISTORY_V102_APPROVED:'0',VALUE_HISTORY_V103_APPROVED:'0'");
let collector=readFileSync(path.join(root,'scripts/value-history-headless-refresh.mjs'),'utf8');
// The original collector can call generic local handlers. In this audit,
// prohibit non-read requests except the local consensus calculation and
// local snapshot sink. Neither is a durable archive publisher.
collector=replace(collector,"    let response;","    if(req.method!=='GET'&&req.method!=='HEAD'&&!(req.method==='POST'&&['/api/update','/.netlify/functions/update','/.netlify/functions/value-history'].includes(url.pathname))){res.writeHead(403);res.end('AUDIT READ ONLY');return}\n    let response;");
writeFileSync(path.join(root,'scripts/value-history-headless-refresh.mjs'),collector);
const file=path.join(root,'scripts/.finder-v105-audit-runner.mjs');
writeFileSync(file,runner);
console.log('V105_FINDER_TEST_ADAPTER_READY '+JSON.stringify({preview,model:V103_MODEL,scorer:V103_BLOB,approved:false,unchangedExistingFinderAudit:true}));
try{
 if(process.argv.includes('--check-only'))process.exitCode=0;
 else{
  const clean={...process.env};
  for(const key of Object.keys(clean))if(/TOKEN|SECRET|NETLIFY_AUTH|NETLIFY_BLOBS_CONTEXT|AWS_|GITHUB_APP_PRIVATE|VALUE_HISTORY_.*APPROVED/.test(key))delete clean[key];
  const result=spawnSync(process.execPath,[file],{cwd:root,stdio:'inherit',env:{...clean,VALUE_HISTORY_SOURCE_COMMIT:preview,VALUE_HISTORY_V101_APPROVED:'0',VALUE_HISTORY_V102_APPROVED:'0',VALUE_HISTORY_V103_APPROVED:'0'},timeout:1100000});
  if(result.error)throw result.error;
  assert.equal(result.status,0,'Existing actual-league Finder audit did not pass');
  console.log('V105_FINDER_MODEL_CONTRACT_AND_DESKTOP_MOBILE_ACCEPTANCE_PASS');
 }
}finally{unlinkSync(file)}
