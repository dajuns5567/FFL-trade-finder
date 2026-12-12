// Proposed V108 isolated five-game production model contract. Not wired to any publisher.
// Require all three served scoring-stage identities and independently verified raw evidence.
// Historical eras remain immutable; activation requires separate explicit approval.
import {createHash} from 'node:crypto';
import {V102_MODEL,validV102Snapshot} from './idp-v102-release-contract.mjs';
export const V108_MODEL='idp-v108-preserved-five-game-v103-historical-lineage';
export const V108_CONTRACT='precision-idp-runtime-v108-five-game-v1';
export const V108_BLOB='436b999f31727ec43277603d02e486dcbaeca5c0';
export const V108_RAW_MODEL='research-legacy-fixed-raw-v1';
export const V108_RAW_BLOB='83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974';
export const V108_STAGE_BLOBS=Object.freeze({
 'valuation-idp-v25-perf.js':V108_BLOB,
 'valuation-idp-v36.js':'7703d29ca21147cbeb5055df0e739180802d951f',
 'valuation-idp-v43.js':'d244049534d31df8331587d212b3cbfc8e8b12c8'
});
const sha=x=>/^[a-f0-9]{40}$/.test(String(x||''));
export function v108Approved(env){
 return env.VALUE_HISTORY_SCHEDULED_MODEL===V108_MODEL&&env.VALUE_HISTORY_V108_APPROVED==='1'&&env.GITHUB_REF==='refs/heads/main'&&['schedule','workflow_run','workflow_dispatch'].includes(String(env.GITHUB_EVENT_NAME||''));
}
export function assertV108Runtime(env,sources,commit){
 if(!v108Approved(env)||!sha(commit))throw Error('VALUE_HISTORY_PROMOTION_GUARD: V108 approval or revision missing');
 const verified={};
 for(const [path,expected] of Object.entries(V108_STAGE_BLOBS)){
  if(!Object.hasOwn(sources||{},path))throw Error('VALUE_HISTORY_PROMOTION_GUARD: V108 missing source '+path);
  const bytes=Buffer.from(sources[path]),blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  if(blob!==expected)throw Error('VALUE_HISTORY_PROMOTION_GUARD: V108 source mismatch '+path);
  verified[path]=blob;
 }
 return verified;
}
function stageIdentity(x){return !!x&&Object.keys(x).length===3&&Object.entries(V108_STAGE_BLOBS).every(([path,sha])=>x[path]===sha);}
// Evidence health is measured against every ranked eligible defender.
// Missing evidence is permitted for the interactive conservative fallback,
// but the durable collector must not silently mix raw and smoothed eras.
export function validV108EvidenceHealth(h){
 if(!h||h.schema!==1||h.sourceModel!==V108_RAW_MODEL||h.sourceBlob!==V108_RAW_BLOB||!Number.isInteger(h.season)||!Number.isInteger(h.completedWeek)||h.completedWeek<0||h.completedWeek>18||!Number.isFinite(Date.parse(h.generatedAt)))return false;
 if(h.mode==='in-season')return h.completedWeek>=1&&h.identityVerified===true&&h.eligible>0&&[h.eligible,h.applied,h.noPrior].every(n=>Number.isInteger(n)&&n>=0)&&h.applied+h.noPrior===h.eligible&&h.rawParityFailures===0&&h.missingEvidence===0&&h.invalidPrior===0;
 return ['preseason-offseason','postseason-offseason'].includes(h.mode)&&h.identityVerified===true&&h.eligible===0&&h.applied===0&&h.noPrior===0&&h.rawParityFailures===0&&h.missingEvidence===0&&h.invalidPrior===0;
}
export function validV108Snapshot(s){
 if(s?.valuation_model!==V108_MODEL||s?.valuation_contract!==V108_CONTRACT||s?.provenance?.model_blob_sha!==V108_BLOB||!stageIdentity(s?.provenance?.idp_stage_blobs)||!validV108EvidenceHealth(s?.provenance?.idp_smoothing_evidence))return false;
 // Preserve every existing V102 population, source and parity invariant.
 const p={...s.provenance,model_blob_sha:'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974'};
 return validV102Snapshot({...s,valuation_model:V102_MODEL,valuation_contract:'precision-idp-runtime-v102-20261204',provenance:p});
}
export function assertV108Archive(s,env){
 if(!v108Approved(env)||!validV108Snapshot(s))throw Error('VALUE_HISTORY_MODEL_GUARD: V108 requires approved exact runtime and complete verified smoothing evidence');
}
export function assertV108AwardPair(o,s,env){
 if(o?.model_used!==V108_MODEL&&s?.valuation_model!==V108_MODEL)return;
 assertV108Archive(s,env);
 if(o?.model_used!==V108_MODEL||o?.source_commit!==s.provenance.git_commit||o?.canonical_fingerprint!==s.fingerprint)throw Error('AWARD_CANONICAL_REFRESH_MISMATCH: V108 provenance');
}
// Preserve earlier archived eras; prevent a fresh scheduled rollback once
// the new era has actually begun. Historical imports remain permissible.
export function assertNoV108ScheduledRollback(items,incoming){
 const first=[...(items||[]),...(incoming||[])].filter(x=>x?.source==='scheduled'&&x.valuation_model===V108_MODEL&&x.valuation_contract===V108_CONTRACT&&Number.isFinite(Date.parse(x.t))).sort((a,b)=>Date.parse(a.t)-Date.parse(b.t))[0];
 if(!first)return;
 for(const s of incoming||[])if(s?.source==='scheduled'&&Date.parse(s.t)>=Date.parse(first.t)&&(s.valuation_model!==V108_MODEL||s.valuation_contract!==V108_CONTRACT||!validV108Snapshot(s)))throw Error('VALUE_HISTORY_MODEL_ROLLBACK: older scheduled model after V108 cutover');
}
