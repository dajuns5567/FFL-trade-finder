import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=['value-history-v276.js','assets/idp-v114/value-history-v276.js'];
function render(path,kind){const s=readFileSync(new URL('../'+path,import.meta.url),'utf8'),name=kind+'AcquisitionPreviewMarkup',a=s.indexOf('function '+name+'('),b=s.indexOf('function '+kind+'LegacyPreviewMarkup(',a);assert.ok(a>=0&&b>a);const ctx={esc:x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;')};vm.runInNewContext(s.slice(a,b),ctx);return ctx[name];}
const p={kind:'player',assetId:'p',transactions:2,pricedTransactions:1,unpricedTransactions:1,exactCount:0,estimatedCount:1,allocatedAcquisitionCost:120,originalMarketValueExchanged:100,premium:20,lowestPrice:120,highestPrice:120,averagePrice:120};
const f={transactions:2,pricedTransactions:1,assetAcquisitions:3,pricedAssetAcquisitions:1,allocatedAcquisitionCost:120,originalReceivedValue:100,originalSurrenderedValue:120,seasonRosters:[{season:2026,rosterId:'1'}]};
const snap={schema:1,sourceRevision:'fixture',franchiseContinuityVerified:false,assets:[p],franchises:[f]};
for(const path of paths){
 test(path+' player coverage and cost labels',()=>{const r=render(path,'player');assert.equal(r(null,'p'),'');assert.equal(r(snap,'missing'),'');assert.match(r(snap,'p'),/1\/2 trades priced/);assert.match(r(snap,'p'),/1 estimated/);assert.equal(r({...snap,assets:[{...p,premium:99}]},'p'),'');});
 test(path+' unknown prices remain unavailable',()=>{const r=render(path,'player');const h=r({...snap,assets:[{...p,pricedTransactions:0,unpricedTransactions:2,estimatedCount:0,allocatedAcquisitionCost:null,originalMarketValueExchanged:null,premium:null,lowestPrice:null,highestPrice:null,averagePrice:null}]},'p');assert.match(h,/Unavailable/);assert.match(h,/0\/2 trades priced/);});
 test(path+' franchise candidate coverage and identity',()=>{const r=render(path,'franchise');assert.equal(r(null,'1'),'');assert.equal(r(snap,'2'),'');assert.match(r(snap,'1'),/pending certification/);assert.match(r(snap,'1'),/1\/3 asset acquisitions priced/);assert.equal(r({...snap,franchises:[{...f,originalSurrenderedValue:99}]},'1'),'');});
}
test('desktop and mobile acquisition preview parity',()=>{for(const kind of ['player','franchise'])assert.equal(render(paths[0],kind)(snap,kind==='player'?'p':'1'),render(paths[1],kind)(snap,kind==='player'?'p':'1'));});
