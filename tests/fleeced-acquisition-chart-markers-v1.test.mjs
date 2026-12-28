import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=['value-history-v276.js','assets/idp-v114/value-history-v276.js'];
const pts=[{t:'2026-12-01T10:00:00Z',value:100,valuation_model:'era'},{t:'2026-12-01T12:00:00Z',value:110,valuation_model:'era'}];
const marker={transactionId:'t',completedAt:Date.parse('2026-12-01T11:00:00Z'),snapshotTime:pts[0].t,valuationEra:'era',price:150,originalValue:100,method:'exact-package',estimated:false};
const snap=m=>({schema:1,franchiseContinuityVerified:false,assets:[{kind:'player',assetId:'p',markers:m}]});
function load(path){const s=readFileSync(new URL('../'+path,import.meta.url),'utf8'),a=s.indexOf('function historicalTradeChartMarkers('),b=s.indexOf('function valueChart(',a);assert.ok(a>=0&&b>a);const ctx={esc:s=>String(s).replaceAll('<','&lt;')};vm.runInNewContext(s.slice(a,b),ctx);return ctx;}
for(const path of paths){
 test(path+' actual trade time interpolates on observation axis',()=>{const c=load(path),r=c.historicalTradeChartMarkers(snap([marker]),'p',pts);assert.equal(r.length,1);assert.equal(r[0].index,.5);assert.match(c.historicalTradeMarkerLayer(r,i=>i*100,y=>y),/circle/);});
 test(path+' unsupported or out of window prices omitted',()=>{const c=load(path);for(const m of [{...marker,price:null},{...marker,valuationEra:'other'},{...marker,completedAt:Date.parse('2026-12-02')},{...marker,originalValue:99}])assert.equal(c.historicalTradeChartMarkers(snap([m]),'p',pts).length,0);assert.equal(c.historicalTradeChartMarkers(snap([marker,marker]),'p',pts).length,0);});
 test(path+' estimated acquisition visually distinct',()=>{const c=load(path),r=c.historicalTradeChartMarkers(snap([{...marker,method:'proportional',estimated:true}]),'p',pts);assert.match(c.historicalTradeMarkerLayer(r,i=>i*100,y=>y),/diamond|<path/);});
}
test('marker parity',()=>{const a=load(paths[0]),b=load(paths[1]);assert.equal(a.historicalTradeMarkerLayer(a.historicalTradeChartMarkers(snap([marker]),'p',pts),i=>i,y=>y),b.historicalTradeMarkerLayer(b.historicalTradeChartMarkers(snap([marker]),'p',pts),i=>i,y=>y));});
