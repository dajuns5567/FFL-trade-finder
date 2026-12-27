// Read-only release preflight; never grants Netlify or archival approval.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {V114_ASSETS,V114_MODEL} from '../netlify/functions/lib/idp-v114-assets.mjs';
import {v114Approved} from './idp-v114-release-contract.mjs';
const base='322d674a19341f2bd092f656cce72104290e38f3';
const accepted='a54d91f20500d09c296b228ecb82340ac66580f5';
const git=(...args)=>execFileSync('git',args,{maxBuffer:32*1024*1024});
const sha=(bytes)=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
git('merge-base','--is-ancestor',base,accepted);
git('merge-base','--is-ancestor',accepted,'HEAD');
for(const [name,asset] of Object.entries(V114_ASSETS)){
 const bytes=readFileSync(asset.path);
 assert.equal(sha(bytes),asset.blob,name);
 assert.equal('sha384-'+createHash('sha384').update(bytes).digest('base64'),asset.integrity,name);
 assert.deepEqual(bytes,git('show',accepted+':'+asset.path),name);
}
for(const p of ['netlify.toml','scripts/build-v113-inquirer-editorial-release.mjs','scripts/idp-v108-release-contract.mjs']){
 assert.deepEqual(readFileSync(p),git('show',base+':'+p),'Historical release boundary changed: '+p);
}
const env={VALUE_HISTORY_SCHEDULED_MODEL:V114_MODEL,VALUE_HISTORY_V114_APPROVED:'1',GITHUB_REF:'refs/pull/715/merge',GITHUB_EVENT_NAME:'pull_request'};
assert.equal(v114Approved(env),false);
assert.equal(v114Approved({...env,GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule',VALUE_HISTORY_V114_APPROVED:'0'}),false);
console.log('V114_RELEASE_BOUNDARY_PASS',JSON.stringify({baseline:base,accepted,assets:Object.keys(V114_ASSETS).length,productionAuthorized:false}));
