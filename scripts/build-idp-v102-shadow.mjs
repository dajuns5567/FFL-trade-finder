// Read-only rehearsal of the exact staged V102 scorer. The real scheduled
// writer remains untouched and intentionally rejects this unapproved era.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const file=f=>new URL(f,import.meta.url);
const source=fs.readFileSync(file('../valuation-idp-v25-perf.js'));
const blob=createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex');
assert.equal(blob,'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974');
assert.deepEqual(source,fs.readFileSync(file('./candidates/valuation-idp-v25-perf-l2.js')));
assert.equal(process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE,'1');
assert.equal(process.env.VALUE_HISTORY_CANDIDATE_MODEL,'idp-v102-sample-maturity-v101-role-growth-lineage');
assert.notEqual(process.env.GITHUB_EVENT_NAME,'schedule');
assert.notEqual(process.env.GITHUB_REF,'refs/heads/main');
let code=fs.readFileSync(file('./value-history-headless-refresh.mjs'),'utf8');
const one=(a,b)=>{assert.equal(code.split(a).length,2,a);code=code.replace(a,b)};
one('candidateModel!==V101_MODEL',"candidateModel!=='idp-v102-sample-maturity-v101-role-growth-lineage'");
one("if(req.method!=='POST')return historyReadStub(url);","if(req.method!=='POST')return historyReadStub(url);\n  return json({ok:false,error:'V102 shadow: history writes disabled'},403);");
one('const scheduledContract=approvedScheduledModel?V101_SCHEDULED_CONTRACT:SCHEDULED_VALUATION_CONTRACT;', "const scheduledContract='precision-idp-runtime-v102-candidate-readonly-20261204';");
fs.writeFileSync(file('./.idp-v102-shadow.generated.mjs'),code);
