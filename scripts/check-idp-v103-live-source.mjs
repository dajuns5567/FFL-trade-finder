// Run only inside the disposable live-source worktree. No network/writes
// outside the local audit report. Assert actual published bytes, not filenames alone.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const [before,after,out]=process.argv.slice(2);
const runtime=['netlify/functions/lib/league-all-time-highs.mjs','valuation-idp-v25-perf.js','value-history-v276.js','sleeper-history-client-v22.js'].sort();
const browser=['valuation-idp-v25-perf.js','value-history-v276.js','sleeper-history-client-v22.js'].sort();
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),process.env.LIVE_SOURCE);
const changed=git('diff','--name-only').split('\n').filter(Boolean).sort();
assert.deepEqual(changed,runtime,'Unexpected source changes outside V103 runtime');
const expected={'sleeper-history-client-v22.js':'72623117bd5dede550a70c7c9d1c2466ff7d94f0','valuation-idp-v25-perf.js':'2638bdf08bcf6dc13c6e536f5cd4b01f7ff6984e','value-history-v276.js':'623edaf0995ebece76d258e7ec5c028f550a3d51','netlify/functions/lib/league-all-time-highs.mjs':'949ba7712e3f44aefb5c5eb6de9e9e4ca09fc649'};
for(const f of runtime)assert.equal(git('hash-object',f),expected[f],f);
function inventory(root,dir=''){
 const result={};
 for(const f of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
  const name=path.join(dir,f.name);
  if(f.isDirectory())Object.assign(result,inventory(root,name));
  else if(f.isFile())result[name]=createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex');
  else throw Error('Nonregular published asset '+name);
 }
 return result;
}
const a=inventory(before),b=inventory(after);
assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),'Public asset inventory changed');
const differences=Object.keys(a).filter(k=>a[k]!==b[k]).sort();
assert.deepEqual(differences,browser,'Unexpected public asset bytes changed');
assert.ok(a['_headers']&&a['robots.txt']);
const report={base:process.env.LIVE_SOURCE,testedSource:process.env.TESTED_V103_SOURCE,runtimeChanges:runtime,expectedBlobs:expected,publishedAssets:Object.keys(a).length,publishedByteChanges:differences,securityHeadersUnchanged:true,deployGateUnchanged:true,productionWrites:0};
fs.writeFileSync(path.join(out,'scope.json'),JSON.stringify(report,null,2)+'\n');
console.log('V103_LIVE_SCOPE_DIFF '+JSON.stringify(report));
