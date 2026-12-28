import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {historicalDeliveryCandidate as build} from '../scripts/build-historical-delivery-candidate.mjs';
const p={schema:1,mode:'expanded-candidate',franchiseContinuityVerified:false,productionTotalsVerified:false,ownershipCoverageVerified:false,transactionWeekMappingVerified:false,players:[],franchises:Array.from({length:32},(_,i)=>({rosterId:String(i+1)})),coverage:[2024,2025,2026].map(season=>({season,completedThrough:season===2026?15:17})),sourceRevision:'p',privateField:'do-not-publish'};
const a={schema:1,franchiseContinuityVerified:false,assets:[],franchises:[],sourceRevision:'a',privateField:'do-not-publish'};
const data=build('HISTORICAL_SNAPSHOT '+JSON.stringify(p)+'\n'+JSON.stringify({verdict:'HISTORICAL_SNAPSHOT_CANDIDATE_PASS'}),'ACQUISITION_PREVIEW_EVIDENCE '+JSON.stringify(a)+'\n'+JSON.stringify({verdict:'FRANCHISE_ACQUISITION_ARCHIVE_CANDIDATE_PASS'}));
const paths=['value-history-v276.js','assets/idp-v114/value-history-v276.js'];
function factory(path){const s=readFileSync(new URL('../'+path,import.meta.url),'utf8'),start=s.indexOf('function createHistoricalDeliveryLoader('),end=s.indexOf('const loadHistoricalDeliveryCandidate=',start);assert.ok(start>=0&&end>start);const ctx={};vm.runInNewContext(s.slice(start,end),ctx);return ctx.createHistoricalDeliveryLoader;}
test('public projection drops unrelated audit fields',()=>assert.doesNotMatch(JSON.stringify(data),/privateField|do-not-publish/));
for(const path of paths){
 test(path+' disabled or unused loader never fetches',async()=>{let reads=0;const load=factory(path)({enabled:()=>false,fetchData:()=>{reads++;},verifyDigest:()=>true,install:()=>{}});assert.equal(reads,0);assert.equal(await load(),false);assert.equal(reads,0);});
 test(path+' concurrent reads deduplicate and cache successful candidate',async()=>{let reads=0,installs=0;const load=factory(path)({enabled:()=>true,fetchData:()=>{reads++;return data},verifyDigest:()=>true,install:()=>{installs++}});assert.deepEqual(await Promise.all([load(),load()]),[true,true]);assert.equal(await load(),false);assert.equal(reads,1);assert.equal(installs,1);});
 test(path+' digest failure is nonblocking and retries after cooldown',async()=>{let clock=0,reads=0,valid=false;const load=factory(path)({enabled:()=>true,fetchData:()=>{reads++;return data},verifyDigest:()=>valid,install:()=>{},now:()=>clock});assert.equal(await load(),false);assert.equal(await load(),false);assert.equal(reads,1);clock=60001;valid=true;assert.equal(await load(),true);assert.equal(reads,2);});
}
