import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {LEDGER_INDEX,validateLedger,recoverLegacyRevisions,planLedger,assertLegacyProjectionCovered} from './draft-observation-ledger.mjs';
import {validateScheduledHighs} from './archive-league-all-time-highs.mjs';
import {assertAwardsMatchCanonicalRefresh} from './awards-canonical-refresh-parity.mjs';
import {assertV102AwardPair} from './idp-v102-release-contract.mjs';
import {assertV103AwardPair} from './idp-v103-release-contract.mjs';
import {assertV108AwardPair} from './idp-v108-release-contract.mjs';
import {AWARD_RECORDS_PATH,nextAwardRecords,verifiedAwardRecords} from '../netlify/functions/lib/award-records-durable.mjs';
const token=process.env.GITHUB_TOKEN;
if(!token||process.env.GITHUB_REF!=='refs/heads/main'||!['schedule','workflow_dispatch','workflow_run'].includes(process.env.GITHUB_EVENT_NAME||''))throw Error('Only trusted main scheduled automation may archive awards');
const observation=validateScheduledHighs(JSON.parse(readFileSync(process.env.ALL_TIME_HIGHS_SCHEDULED_FILE||'.tmp/all-time-highs-scheduled.json','utf8')));
const snapshot=JSON.parse(readFileSync(process.env.VALUE_HISTORY_SNAPSHOT_FILE||'.tmp/value-history-scheduled.json','utf8'));
assertAwardsMatchCanonicalRefresh(observation,snapshot);
assertV102AwardPair(observation,snapshot,process.env);
assertV103AwardPair(observation,snapshot,process.env);
assertV108AwardPair(observation,snapshot,process.env);
const repository=process.env.GITHUB_REPOSITORY||'dajuns5567/FFL-trade-finder',branch='value-history-data';
assert.equal(repository,'dajuns5567/FFL-trade-finder');
const api='https://api.github.com/repos/'+repository+'/git/';
const headers={authorization:'Bearer '+token,accept:'application/vnd.github+json','content-type':'application/json','x-github-api-version':'2022-11-28','user-agent':'Fleeced-Scheduled-Award-Records/1.0'};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
function fetchTip(){
 const unshallow=git('rev-parse','--is-shallow-repository')==='true'?['--unshallow']:[];
 git('fetch','--no-tags',...unshallow,'origin','refs/heads/'+branch);
 assert.equal(git('rev-parse','--is-shallow-repository'),'false','Complete archive ancestry required');
 return git('rev-parse','FETCH_HEAD');
}
function hasFile(rev,path){
 return git('ls-tree',rev,'--',path).length>0;
}
const readText=(rev,path)=>execFileSync('git',['show',rev+':'+path],{encoding:'utf8',maxBuffer:32*1024*1024});
function readArchive(rev){
 const value=verifiedAwardRecords(JSON.parse(readText(rev,AWARD_RECORDS_PATH)));
 if(!value)throw Error('Unverified previous award archive');
 return value;
}
async function call(method,path,body){
 const r=await fetch(api+path,{method,headers,cache:'no-store',...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('Award ledger Git API '+method+' '+path+' '+r.status);
 return r.json();
}
const tip=fetchTip();
const before=readArchive(tip);
if(Date.parse(before.latest_observation_at)>Date.parse(observation.captured_at))throw Error('Refuse older award observation');
let index=null,existingRows=[],recoveredRows=[];
if(hasFile(tip,LEDGER_INDEX)){
 index=JSON.parse(readText(tip,LEDGER_INDEX));
 existingRows=validateLedger(index,path=>readText(tip,path));
 assertLegacyProjectionCovered(existingRows,before);
}else{
 // First run reconstructs every legacy revision, including any captured
 // after the original audit. Refuse an incomplete/shallow migration.
 const pinned='1d63de2e0beb9933d7cf18587a89fde253dd2b4b';
 git('merge-base','--is-ancestor',pinned,tip);
 const commits=git('log','--first-parent','--format=%H',tip,'--',AWARD_RECORDS_PATH).split('\n').filter(Boolean).reverse();
 assert.ok(commits.length>=14,'Incomplete legacy archive history');
 recoveredRows=recoverLegacyRevisions(commits.map(readArchive));
 assert.ok(recoveredRows.length>=5119,'Incomplete legacy recovery');
 assertLegacyProjectionCovered(recoveredRows,before);
}
const next=nextAwardRecords(before,observation);
const observedRows=nextAwardRecords(null,observation,{retainAllDraftRecords:true}).records;
const plan=planLedger({index,existingRows,recoveredRows,observedRows,capturedAt:observation.captured_at});
assertLegacyProjectionCovered(plan.rows,next);
if(JSON.stringify(before)===JSON.stringify(next)&&!plan.files.size){
 console.log('Scheduled award records already current; ledger verified');process.exit(0);
}
// A single commit publishes ledger shards, index and bounded public projection.
// Neither a partial upload nor a concurrent branch move can truncate history.
const files=new Map(plan.files);
files.set(AWARD_RECORDS_PATH,JSON.stringify(next)+'\n');
const entries=[...files].map(([path,content])=>({path,mode:'100644',type:'blob',content}));
const tree=await call('POST','trees',{base_tree:git('rev-parse',tip+'^{tree}'),tree:entries});
assert.match(tree.sha,/^[a-f0-9]{40}$/);
const commit=await call('POST','commits',{message:'Record verified scheduled award and draft history '+observation.captured_at,tree:tree.sha,parents:[tip]});
assert.match(commit.sha,/^[a-f0-9]{40}$/);
const updated=await call('PATCH','refs/heads/'+branch,{sha:commit.sha,force:false});
assert.equal(updated.object?.sha,commit.sha);
const savedTip=fetchTip();
git('merge-base','--is-ancestor',commit.sha,savedTip);
assert.deepEqual(readArchive(commit.sha),next,'Award record readback mismatch');
const savedIndex=JSON.parse(readText(commit.sha,LEDGER_INDEX));
assert.deepEqual(savedIndex,plan.index);
const savedRows=validateLedger(savedIndex,path=>readText(commit.sha,path));
assert.deepEqual(savedRows,plan.rows);
assertLegacyProjectionCovered(savedRows,next);
console.log('SCHEDULED_AWARD_RECORDS_DURABLE '+JSON.stringify({drafts:next.records.length,periods:next.history.length,captured_at:next.latest_observation_at}));
console.log('DRAFT_OBSERVATION_LEDGER_DURABLE '+JSON.stringify({records:savedRows.length,shards:savedIndex.shards.length,added:plan.added,recovered:recoveredRows.length,commit:commit.sha}));
