// V102 release contract. Pure validation only; never performs network or writes.
// Existing V96 and V101 archives retain their original model/contract identity.
import {createHash} from 'node:crypto';
export const V102_MODEL='idp-v102-sample-maturity-v101-role-growth-lineage';
export const V102_CONTRACT='precision-idp-runtime-v102-20261204';
export const V102_BLOB='83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974';
const sha=x=>/^[a-f0-9]{40}$/.test(String(x||''));
export function v102Approved(env){
 return env.VALUE_HISTORY_SCHEDULED_MODEL===V102_MODEL&&
  env.VALUE_HISTORY_V102_APPROVED==='1'&&env.GITHUB_REF==='refs/heads/main'&&
  ['schedule','workflow_run','workflow_dispatch'].includes(String(env.GITHUB_EVENT_NAME||''));
}
export function assertV102Runtime(env,source,commit){
 if(!v102Approved(env)||!sha(commit))throw Error('VALUE_HISTORY_PROMOTION_GUARD: V102 requires explicit main approval and source revision');
 const blob=createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex');
 if(blob!==V102_BLOB)throw Error('VALUE_HISTORY_PROMOTION_GUARD: V102 source blob mismatch');
 return blob;
}
export function validV102Snapshot(s){
 const p=s?.provenance;
 return s?.version===5&&s?.league==='1316867686394769408'&&s?.source==='scheduled'&&
  Number.isFinite(Date.parse(s.t))&&typeof s.fingerprint==='string'&&s.fingerprint.length>0&&
  s.valuation_model===V102_MODEL&&s.valuation_contract===V102_CONTRACT&&
  p?.candidate_read_only!==true&&p?.canonical_parity==='exact'&&p?.model_blob_sha===V102_BLOB&&
  sha(p?.git_commit)&&Number(p?.consensus_sources)>=7&&Array.isArray(p?.source_manifest)&&
  new Set(p.source_manifest.filter(x=>x?.name&&x?.hash&&Number(x?.count)>0).map(x=>x.name)).size>=7&&
  Array.isArray(s.rows)&&s.rows.length>=1000&&Array.isArray(s.picks)&&s.picks.length>=96&&
  Array.isArray(s.teams)&&s.teams.length===32;
}
export function assertV102Archive(s,env){
 if(!v102Approved(env)||!validV102Snapshot(s))throw Error('VALUE_HISTORY_MODEL_GUARD: V102 requires approved exact-source scheduled snapshot');
}
export function assertV102AwardPair(o,s,env){
 if(o?.model_used!==V102_MODEL&&s?.valuation_model!==V102_MODEL)return;
 assertV102Archive(s,env);
 if(o?.model_used!==V102_MODEL||o?.source_commit!==s.provenance.git_commit||o?.canonical_fingerprint!==s.fingerprint)
  throw Error('AWARD_CANONICAL_REFRESH_MISMATCH: V102 provenance');
}

// Older observations may be imported at their original historical timestamp.
// Never append a new scheduled V96/V101 observation after a verified V102 era
// has begun, even if someone accidentally reselects an old scheduled model.
export function assertNoV102ScheduledRollback(items,incoming){
 const first=[...(items||[]),...(incoming||[])].filter(x=>x?.source==='scheduled'&&x.valuation_model===V102_MODEL&&x.valuation_contract===V102_CONTRACT&&Number.isFinite(Date.parse(x.t))).sort((a,b)=>Date.parse(a.t)-Date.parse(b.t))[0];
 if(!first)return;
 for(const s of incoming||[]){
  if(s?.source==='scheduled'&&Date.parse(s.t)>=Date.parse(first.t)&&s.valuation_model!==V102_MODEL&&!(s.valuation_model==='idp-v103-production-smoothing-v102-historical-lineage'&&s.valuation_contract==='precision-idp-runtime-v103-20261205'))
   throw Error('VALUE_HISTORY_MODEL_ROLLBACK: older scheduled model after V102 cutover');
 }
}
