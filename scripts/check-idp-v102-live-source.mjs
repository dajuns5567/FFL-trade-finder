// Run only inside the disposable live-source worktree. No network/writes
// outside the local audit report. Assert actual published bytes, not filenames alone.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const [before,after,out]=process.argv.slice(2);
const runtime=['netlify/functions/lib/league-all-time-highs.mjs','valuation-idp-v25-perf.js','value-history-v276.js'].sort();
const browser=['valuation-idp-v25-perf.js','value-history-v276.js'].sort();
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),process.env.LIVE_SOURCE);
const changed=git('diff','--name-only').split('\n').filter(Boolean).sort();
assert.deepEqual(changed,runtime,'Unexpected source changes outside V102 runtime');
const expected={'valuation-idp-v25-perf.js':'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974','value-history-v276.js':'16d59ea3eed4b0a3707fe2b043a2077550189ef9','netlify/functions/lib/league-all-time-highs.mjs':'43a5c7c4f9c3486eb568801850f5db6d683e0aba'};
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
const report={base:process.env.LIVE_SOURCE,testedSource:process.env.TESTED_V102_SOURCE,runtimeChanges:runtime,expectedBlobs:expected,publishedAssets:Object.keys(a).length,publishedByteChanges:differences,securityHeadersUnchanged:true,deployGateUnchanged:true,productionWrites:0};
fs.writeFileSync(path.join(out,'scope.json'),JSON.stringify(report,null,2)+'\n');
console.log('V102_LIVE_SCOPE_DIFF '+JSON.stringify(report));
