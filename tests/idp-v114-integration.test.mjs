import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import site from '../netlify/functions/site-v29.mjs';
import {V114_ASSETS,directionalHtml} from '../netlify/functions/lib/idp-v114-assets.mjs';
import {nextImport} from '../scripts/idp-weekly-continuity.mjs';
import {advance} from '../scripts/idp-directional-response.mjs';
import {V114_MODEL,V114_BLOB,V114_CONTRACT,V114_STAGE_BLOBS,v114Approved,assertV114Runtime,validV114Snapshot,assertV114Archive,assertV114AwardPair,assertNoV114ScheduledRollback} from '../scripts/idp-v114-release-contract.mjs';
import {V108_MODEL,validV108Snapshot} from '../scripts/idp-v108-release-contract.mjs';

function sample(season,week,day,raw=400,mode='in-season'){
 const generatedAt=new Date(Date.UTC(season,0,day)).toISOString();
 const result={ok:true,complete:true,currentSeason:season,completedWeek:week,generatedAt,weightPlan:{mode},
   currentSeasonQualification:{fullWeekValuationGate:true,finalGamesOnly:true}};
 if(mode==='in-season')result.idpProductionEvidenceV108={schema:1,sourceModel:'research-legacy-fixed-raw-v1',
   sourceBlob:'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974',season,completedWeek:week,generatedAt,scoringKey:'[["idp_sack",2]]',
   records:{player:{raw,games:week,prior:week===1?[]:[{games:week-1,score:360}]}}};
 return result;
}
test('weekly revisions always use the fixed preceding finalized week, including retries and cutover',()=>{
 const first=sample(2026,13,1),second=sample(2026,14,2,450);
 const a=nextImport(second,first,null);
 const revision=sample(2026,14,3,460);
 const b=nextImport(revision,a.compact,a.ledger);
 const expected=advance(revision,advance(first));
 assert.deepEqual(b.compact.idpDirectionalEvidence,expected);
 assert.deepEqual(nextImport(revision,b.compact,b.ledger),b);
 const next=sample(2026,15,4,500), c=nextImport(next,b.compact,b.ledger);
 assert.deepEqual(c.compact.idpDirectionalEvidence,advance(next,expected));
 const {idpDirectionalEvidence,...unchanged}=c.compact;
 assert.deepEqual(unchanged,next);
 assert.throws(()=>nextImport(sample(2026,17,5),c.compact,c.ledger),/Missing finalized week/);
 assert.throws(()=>nextImport(next,b.compact,null),/ledger/);
 assert.throws(()=>nextImport(sample(2026,14,3,475),b.compact,b.ledger),/Conflicting/);
 const bad=structuredClone(b.ledger);bad.base.records.player.value+=4;
 assert.throws(()=>nextImport(next,b.compact,bad),/Prior evidence/);
});
test('season close, offseason retries and the next opener keep independent anchors',()=>{
 const last=sample(2026,18,25),post=sample(2026,18,26,400,'postseason-offseason');
 const closed=nextImport(post,last,null);
 assert.ok(!Object.hasOwn(closed.compact,'idpDirectionalEvidence'));
 assert.deepEqual(nextImport(post,closed.compact,closed.ledger),closed);
 const pre=nextImport(sample(2027,0,1,400,'preseason-offseason'),closed.compact,closed.ledger);
 const opener=sample(2027,1,2,425);
 const start=nextImport(opener,pre.compact,pre.ledger);
 assert.deepEqual(start.compact.idpDirectionalEvidence,advance(opener));
 assert.throws(()=>nextImport(sample(2027,2,3),pre.compact,pre.ledger),/opener/);
 assert.throws(()=>nextImport(last,start.compact,start.ledger));
});
const approved={VALUE_HISTORY_SCHEDULED_MODEL:V114_MODEL,VALUE_HISTORY_V114_APPROVED:'1',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule'};
test('V114 requires exact stage bytes, main approval, complete evidence, canonical awards and forward archival',()=>{
 const sources=Object.fromEntries(Object.entries(V114_ASSETS).map(([k,a])=>[k,readFileSync(a.path)]));
 assert.deepEqual(assertV114Runtime(approved,sources,'a'.repeat(40)),V114_STAGE_BLOBS);
 assert.throws(()=>assertV114Runtime(approved,{...sources,'valuation-idp-v21.js':'tamper'},'a'.repeat(40)));
 for(const env of [{GITHUB_REF:'refs/heads/research'},{VALUE_HISTORY_V114_APPROVED:'0'},{GITHUB_EVENT_NAME:'pull_request'},{VALUE_HISTORY_SCHEDULED_MODEL:V108_MODEL}])assert.equal(v114Approved({...approved,...env}),false);
 const h={schema:1,sourceModel:'research-legacy-fixed-raw-v1',sourceBlob:'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974',
   mode:'in-season',season:2026,completedWeek:14,generatedAt:'2026-12-14',identityVerified:true,eligible:13,applied:12,noPrior:1,rawParityFailures:0,missingEvidence:0,invalidPrior:0};
 const s={version:5,league:'1316867686394769408',t:'2026-12-14',source:'scheduled',fingerprint:'fixture',valuation_model:V114_MODEL,valuation_contract:V114_CONTRACT,
   provenance:{canonical_parity:'exact',model_blob_sha:V114_BLOB,idp_stage_blobs:V114_STAGE_BLOBS,idp_smoothing_evidence:h,git_commit:'a'.repeat(40),
     consensus_sources:7,source_manifest:Array.from({length:7},(_,i)=>({name:'fixture'+i,hash:'ok',count:12}))},rows:Array(1000).fill({}),picks:Array(96).fill({}),teams:Array(32).fill({})};
 assert.ok(validV114Snapshot(s));assert.equal(validV108Snapshot(s),false);
 for(const change of [{candidate_read_only:true},{idp_stage_blobs:{}},{canonical_parity:'partial'},{idp_smoothing_evidence:{...h,missingEvidence:1}}])
   assert.throws(()=>assertV114Archive({...s,provenance:{...s.provenance,...change}},approved));
 const awards={model_used:V114_MODEL,source_commit:s.provenance.git_commit,canonical_fingerprint:s.fingerprint};
 assert.doesNotThrow(()=>assertV114AwardPair(awards,s,approved));
 assert.throws(()=>assertV114AwardPair({...awards,canonical_fingerprint:'other'},s,approved));
 assert.throws(()=>assertNoV114ScheduledRollback([s],[{...s,t:'2026-12-15',valuation_model:V108_MODEL}]));
});
test('both loader selections preserve V113 editorial and Hub dependencies and bind exact served bytes',async()=>{
 const original=process.env.FFL_IDP_RUNTIME_MODEL;
 try{
   delete process.env.FFL_IDP_RUNTIME_MODEL;
   const baseline=await(await site()).text();
   process.env.FFL_IDP_RUNTIME_MODEL=V114_MODEL;
   const selected=await(await site()).text();
   const scripts=h=>Array.from(h.matchAll(/<script src="([^"]+)"/g),m=>m[1]);
   const unchanged=src=>!Object.hasOwn(V114_ASSETS,src.split('?')[0].split('/').at(-1));
   assert.deepEqual(scripts(selected).filter(unchanged),scripts(baseline).filter(unchanged));
   for(const asset of Object.values(V114_ASSETS)){
     const bytes=readFileSync(asset.path);
     assert.equal(asset.blob,createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'));
     assert.equal(asset.integrity,'sha384-'+createHash('sha384').update(bytes).digest('base64'));
     assert.equal(selected.split('src="/'+asset.path+'?v='+asset.blob+'" integrity="'+asset.integrity+'"').length,2);
   }
   assert.throws(()=>directionalHtml(''),/script count/);
 }finally{if(original===undefined)delete process.env.FFL_IDP_RUNTIME_MODEL;else process.env.FFL_IDP_RUNTIME_MODEL=original}
});

test('browser and archive health verify Week 1 raw evidence before counting a no-prior row',async()=>{
 const {default:vm}=await import('node:vm');
 const source=readFileSync(V114_ASSETS['value-history-v276.js'].path,'utf8');
 const fn=source.slice(source.indexOf('window.valueHistoryV114EvidenceHealth='),source.indexOf('window.valueHistoryModelV90=null;'));
 const compact=sample(2027,1,2,425);
 const e=compact.idpProductionEvidenceV108,d=advance(compact);
 const player={x:{id:'player'},production:{m:{currentSeasonGames:1},value:425}};
 const h={...compact,complete:true,imported:true,idpProductionEvidence:e,idpDirectionalEvidence:d};
 const ctx={window:{state:{sleeperHistory:h},groupPos:x=>x.id==='player'?'IDP':'WR',
   ensureMaster:()=>[player,...Array.from({length:1000},()=>({x:{id:'off'}}))]},scoring:{idp_sack:2},
   V108_RAW_MODEL:e.sourceModel,V108_RAW_BLOB:e.sourceBlob};
 vm.runInNewContext(fn,ctx);
 const {validV114EvidenceHealth}=await import('../scripts/idp-v114-release-contract.mjs');
 assert.equal(validV114EvidenceHealth(ctx.window.valueHistoryV114EvidenceHealth()),true);
 player.production.value++;
 assert.equal(validV114EvidenceHealth(ctx.window.valueHistoryV114EvidenceHealth()),false);
});
