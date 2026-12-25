// V114 is a separate archive era. The historical V108 validator stays pinned.
import {createHash} from 'node:crypto';
import {V102_MODEL,validV102Snapshot} from './idp-v102-release-contract.mjs';
import {validV108EvidenceHealth} from './idp-v108-release-contract.mjs';
import {V114_MODEL,V114_ASSETS} from '../netlify/functions/lib/idp-v114-assets.mjs';
export {V114_MODEL};
export const V114_CONTRACT='precision-idp-runtime-v114-directional-v1';
export const V114_BLOB=V114_ASSETS['valuation-idp-v25-perf.js'].blob;
export const V114_STAGE_BLOBS=Object.freeze(Object.fromEntries(Object.entries(V114_ASSETS)
  .filter(([name])=>name!=='value-history-v276.js').map(([name,asset])=>[name,asset.blob])));
const sha=x=>/^[a-f0-9]{40}$/.test(String(x||''));
export function v114Approved(env){
 return env.VALUE_HISTORY_SCHEDULED_MODEL===V114_MODEL&&env.VALUE_HISTORY_V114_APPROVED==='1'&&env.GITHUB_REF==='refs/heads/main'&&['schedule','workflow_run','workflow_dispatch'].includes(String(env.GITHUB_EVENT_NAME||''));
}
export function assertV114Runtime(env,sources,commit){
 if(!v114Approved(env)||!sha(commit))throw Error('VALUE_HISTORY_PROMOTION_GUARD: V114 approval or revision missing');
 const verified={};
 for(const [path,expected] of Object.entries(V114_STAGE_BLOBS)){
  if(!Object.hasOwn(sources||{},path))throw Error('VALUE_HISTORY_PROMOTION_GUARD: V114 missing source '+path);
  const bytes=Buffer.from(sources[path]),blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  if(blob!==expected)throw Error('VALUE_HISTORY_PROMOTION_GUARD: V114 source mismatch '+path);
  verified[path]=blob;
 }
 return verified;
}
function stageIdentity(x){return !!x&&Object.keys(x).length===Object.keys(V114_STAGE_BLOBS).length&&Object.entries(V114_STAGE_BLOBS).every(([path,sha])=>x[path]===sha);}
// Evidence health is measured against every ranked eligible defender.
// Missing evidence is permitted for the interactive conservative fallback,
// but the durable collector must not silently mix raw and smoothed eras.
export const validV114EvidenceHealth=validV108EvidenceHealth;
export function validV114Snapshot(s){
 if(s?.valuation_model!==V114_MODEL||s?.valuation_contract!==V114_CONTRACT||s?.provenance?.model_blob_sha!==V114_BLOB||!stageIdentity(s?.provenance?.idp_stage_blobs)||!validV114EvidenceHealth(s?.provenance?.idp_smoothing_evidence))return false;
 // Preserve every existing V102 population, source and parity invariant.
 const p={...s.provenance,model_blob_sha:'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974'};
 return validV102Snapshot({...s,valuation_model:V102_MODEL,valuation_contract:'precision-idp-runtime-v102-20261204',provenance:p});
}
export function assertV114Archive(s,env){
 if(!v114Approved(env)||!validV114Snapshot(s))throw Error('VALUE_HISTORY_MODEL_GUARD: V114 requires approved exact runtime and complete verified smoothing evidence');
}
export function assertV114AwardPair(o,s,env){
 if(o?.model_used!==V114_MODEL&&s?.valuation_model!==V114_MODEL)return;
 assertV114Archive(s,env);
 if(o?.model_used!==V114_MODEL||o?.source_commit!==s.provenance.git_commit||o?.canonical_fingerprint!==s.fingerprint)throw Error('AWARD_CANONICAL_REFRESH_MISMATCH: V114 provenance');
}
// Preserve earlier archived eras; prevent a fresh scheduled rollback once
// the new era has actually begun. Historical imports remain permissible.
export function assertNoV114ScheduledRollback(items,incoming){
 const first=[...(items||[]),...(incoming||[])].filter(x=>x?.source==='scheduled'&&x.valuation_model===V114_MODEL&&x.valuation_contract===V114_CONTRACT&&Number.isFinite(Date.parse(x.t))).sort((a,b)=>Date.parse(a.t)-Date.parse(b.t))[0];
 if(!first)return;
 for(const s of incoming||[])if(s?.source==='scheduled'&&Date.parse(s.t)>=Date.parse(first.t)&&(s.valuation_model!==V114_MODEL||s.valuation_contract!==V114_CONTRACT||!validV114Snapshot(s)))throw Error('VALUE_HISTORY_MODEL_ROLLBACK: older scheduled model after V114 cutover');
}
