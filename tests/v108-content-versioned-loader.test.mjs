import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import site from '../netlify/functions/site-v29.mjs';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const expected={
 'valuation-idp-v25-perf.js':'436b999f31727ec43277603d02e486dcbaeca5c0',
 'valuation-idp-v36.js':'7703d29ca21147cbeb5055df0e739180802d951f',
 'valuation-idp-v43.js':'d244049534d31df8331587d212b3cbfc8e8b12c8',
 'sleeper-history-client-v22.js':'06677015c0f3285eaaf816e69f8555cd3d6971c3',
 'value-history-v276.js':'28c636d43b54832628774ca27469d1d342afd148'
};
test('V108 loader references each approved runtime by exact content identity',async()=>{
 const r=await site();assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 const html=await r.text();
 for(const [file,blob] of Object.entries(expected)){
  assert.equal(git('hash-object',file),blob);
  const references=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(x=>x[1]).filter(src=>src.split('?')[0]==='/'+file);
  assert.deepEqual(references,['/'+file+'?v='+blob]);
 }
});
test('V108 cache-only candidate does not change the five approved files',()=>{
 for(const [file,blob] of Object.entries(expected))assert.equal(git('hash-object',file),blob);
});
