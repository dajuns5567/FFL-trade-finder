// CI-only exact-source candidate configuration. This never selects a durable
// scheduled model, grants a repository approval, or invokes an archive writer.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {V103_MODEL,V103_BLOB} from './idp-v103-release-contract.mjs';
import {V108_MODEL,V108_BLOB,V108_STAGE_BLOBS} from './idp-v108-release-contract.mjs';
export function currentModelCiEnv(parent=process.env){
 assert.ok(['push','pull_request','workflow_dispatch'].includes(parent.GITHUB_EVENT_NAME),'Read-only CI event required');
 assert.ok(parent.GITHUB_REF&&parent.GITHUB_REF!=='refs/heads/main','Use a non-main ref for candidate CI');
 const blob=execFileSync('git',['hash-object','valuation-idp-v25-perf.js'],{encoding:'utf8'}).trim();
 assert.ok([V103_BLOB,V108_BLOB].includes(blob),'Unreviewed active model source; update CI contract explicitly');
 if(blob===V108_BLOB){assert.equal(parent.GITHUB_EVENT_NAME,'pull_request');for(const [p,b] of Object.entries(V108_STAGE_BLOBS))assert.equal(execFileSync('git',['hash-object',p],{encoding:'utf8'}).trim(),b);}
 const model=blob===V108_BLOB?V108_MODEL:V103_MODEL;
 const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 assert.match(sha,/^[a-f0-9]{40}$/);
 const env={...parent,CONTEXT:'deploy-preview',VALUE_HISTORY_SOURCE_COMMIT:sha,VALUE_HISTORY_CANDIDATE_MODEL:model,VALUE_HISTORY_READ_ONLY_CANDIDATE:'1',VALUE_HISTORY_SCHEDULED_MODEL:'idp-v96-single-source-continuous-v95-evidence',VALUE_HISTORY_V101_APPROVED:'0',VALUE_HISTORY_V102_APPROVED:'0',VALUE_HISTORY_V103_APPROVED:'0',VALUE_HISTORY_V108_APPROVED:'0'};
 for(const k of Object.keys(env))if(/TOKEN|SECRET|PASSWORD|NETLIFY_AUTH|^NETLIFY_BLOBS_CONTEXT$/i.test(k))delete env[k];
 return env;
}
