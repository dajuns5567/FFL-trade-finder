// V103 proposed release contract. Distinct model era for production-only
// 50/30/20 smoothing. Never label an unverified V102 fallback as V103.
import {createHash} from 'node:crypto';
import {V102_MODEL,validV102Snapshot} from './idp-v102-release-contract.mjs';
export const V103_MODEL='idp-v103-production-smoothing-v102-historical-lineage';
export const V103_CONTRACT='precision-idp-runtime-v103-20261205';
export const V103_BLOB='2638bdf08bcf6dc13c6e536f5cd4b01f7ff6984e';
const sha=x=>/^[a-f0-9]{40}$/.test(String(x||''));
export function v103Approved(env){
 return env.VALUE_HISTORY_SCHEDULED_MODEL===V103_MODEL&&env.VALUE_HISTORY_V103_APPROVED==='1'&&env.GITHUB_REF==='refs/heads/main'&&['schedule','workflow_run','workflow_dispatch'].includes(String(env.GITHUB_EVENT_NAME||''));
}
export function assertV103Runtime(env,source,commit){
 if(!v103Approved(env)||!sha(commit))throw Error('VALUE_HISTORY_PROMOTION_GUARD: V103 approval or revision missing');
 const bytes=Buffer.from(source),blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(blob!==V103_BLOB)throw Error('VALUE_HISTORY_PROMOTION_GUARD: V103 source mismatch');
 return blob;
}
// Evidence health is measured against every ranked eligible defender.
// Missing evidence is permitted for the interactive conservative fallback,
// but the durable collector must not silently mix raw and smoothed eras.
export function validV103EvidenceHealth(h){
 if(!h||h.schema!==1||h.sourceModel!==V102_MODEL||h.sourceBlob!=='83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974'||!Number.isInteger(h.season)||!Number.isInteger(h.completedWeek)||h.completedWeek<0||h.completedWeek>18||!Number.isFinite(Date.parse(h.generatedAt)))return false;
 if(h.mode==='in-season')return h.completedWeek>=1&&h.identityVerified===true&&[h.eligible,h.applied,h.noPrior].every(n=>Number.isInteger(n)&&n>=0)&&h.applied+h.noPrior===h.eligible&&h.rawParityFailures===0&&h.missingEvidence===0&&h.invalidPrior===0;
 return ['preseason-offseason','postseason-offseason'].includes(h.mode)&&h.identityVerified===true&&h.eligible===0&&h.applied===0&&h.noPrior===0&&h.rawParityFailures===0&&h.missingEvidence===0&&h.invalidPrior===0;
}
export function validV103Snapshot(s){
 if(s?.valuation_model!==V103_MODEL||s?.valuation_contract!==V103_CONTRACT||s?.provenance?.model_blob_sha!==V103_BLOB||!validV103EvidenceHealth(s?.provenance?.idp_smoothing_evidence))return false;
 // Preserve every existing V102 population, source and parity invariant.
 const p={...s.provenance,model_blob_sha:'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974'};
 return validV102Snapshot({...s,valuation_model:V102_MODEL,valuation_contract:'precision-idp-runtime-v102-20261204',provenance:p});
}
export function assertV103Archive(s,env){
 if(!v103Approved(env)||!validV103Snapshot(s))throw Error('VALUE_HISTORY_MODEL_GUARD: V103 requires approved exact runtime and complete verified smoothing evidence');
}
export function assertV103AwardPair(o,s,env){
 if(o?.model_used!==V103_MODEL&&s?.valuation_model!==V103_MODEL)return;
 assertV103Archive(s,env);
 if(o?.model_used!==V103_MODEL||o?.source_commit!==s.provenance.git_commit||o?.canonical_fingerprint!==s.fingerprint)throw Error('AWARD_CANONICAL_REFRESH_MISMATCH: V103 provenance');
}
// Preserve earlier archived eras; prevent a fresh scheduled rollback once
// the new era has actually begun. Historical imports remain permissible.
export function assertNoV103ScheduledRollback(items,incoming){
 const first=[...(items||[]),...(incoming||[])].filter(x=>x?.source==='scheduled'&&x.valuation_model===V103_MODEL&&x.valuation_contract===V103_CONTRACT&&Number.isFinite(Date.parse(x.t))).sort((a,b)=>Date.parse(a.t)-Date.parse(b.t))[0];
 if(!first)return;
 for(const s of incoming||[])if(s?.source==='scheduled'&&Date.parse(s.t)>=Date.parse(first.t)&&s.valuation_model!==V103_MODEL)throw Error('VALUE_HISTORY_MODEL_ROLLBACK: older scheduled model after V103 cutover');
}
