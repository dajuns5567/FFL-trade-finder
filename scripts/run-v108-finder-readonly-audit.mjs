// Preserve the frozen Finder test harness. Select actual V108 only in PR CI.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {spawnSync,execFileSync} from 'node:child_process';
import {V108_MODEL,V108_STAGE_BLOBS} from './idp-v108-release-contract.mjs';
assert.equal(process.env.GITHUB_EVENT_NAME,'pull_request');
assert.notEqual(process.env.GITHUB_REF,'refs/heads/main');
const git=(...a)=>execFileSync('git',a,{encoding:'utf8'}).trim();
for(const [file,hash] of Object.entries(V108_STAGE_BLOBS))assert.equal(git('hash-object',file),hash);
const file='scripts/finder-live-browser-runner.mjs',tmp='scripts/.finder-v108-readonly-runner.mjs';
const old=readFileSync(file,'utf8');
assert.equal(git('hash-object',file),git('rev-parse','180d90acd04905232381f993d1bbf3b185943f0b:'+file));
const anchor="VALUE_HISTORY_CANDIDATE_MODEL:'idp-v101-verified-role-growth-v100-source-free-lineage'";
assert.equal(old.split(anchor).length,2);
writeFileSync(tmp,old.replace(anchor,'VALUE_HISTORY_CANDIDATE_MODEL:'+JSON.stringify(V108_MODEL)));
try{
 const env={...process.env};
 for(const key of Object.keys(env))if(/TOKEN|SECRET|NETLIFY_AUTH|NETLIFY_BLOBS_CONTEXT|AWS_|GITHUB_APP_PRIVATE|VALUE_HISTORY_.*APPROVED/.test(key))delete env[key];
 const r=spawnSync(process.execPath,[tmp],{stdio:'inherit',env:{...env,VALUE_HISTORY_SOURCE_COMMIT:git('rev-parse','HEAD'),VALUE_HISTORY_V108_APPROVED:'0'},timeout:1100000});
 if(r.error)throw r.error;assert.equal(r.status,0);
}finally{unlinkSync(tmp)}
