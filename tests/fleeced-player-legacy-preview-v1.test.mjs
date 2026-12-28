import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=["value-history-v276.js","assets/idp-v114/value-history-v276.js"];
function renderer(path){const s=readFileSync(new URL('../'+path,import.meta.url),'utf8'),a=s.indexOf('function playerLegacyPreviewMarkup('),b=s.indexOf('function renderPlayerProfile(',a);assert.ok(a>=0&&b>a);const ctx={esc:x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),teamName:id=>id==='1'?'<former>':'Team '+id};vm.runInNewContext(s.slice(a,b),ctx);return ctx.playerLegacyPreviewMarkup;}
const row={playerId:'p',points:8,starts:3,contributions:[{season:2024,rosterId:'1',points:10,starts:1},{season:2025,rosterId:'1',points:0,starts:1},{season:2025,rosterId:'2',points:-2,starts:1}]};
const snap={schema:1,productionTotalsVerified:false,franchiseContinuityVerified:false,coverage:[{season:2024,completedThrough:17},{season:2025,completedThrough:17}],players:[row]};
for(const path of paths){
 test(path+' absent or unknown player leaves UI unchanged',()=>{const r=renderer(path);assert.equal(r(null,'p'),'');assert.equal(r(snap,'missing'),'');});
 test(path+' contributions reconcile including zero and negative points',()=>{const h=renderer(path)(snap,'p');assert.match(h,/Player Legacy/);assert.match(h,/8\.00/);assert.match(h,/&lt;former>/);assert.match(h,/-2\.00/);assert.match(h,/pending certification/);assert.match(h,/2 franchises with recorded starts/);});
 test(path+' inconsistent or duplicate contributions rejected',()=>{const r=renderer(path);assert.equal(r({...snap,players:[{...row,points:9}]},'p'),'');assert.equal(r({...snap,players:[{...row,contributions:[...row.contributions,row.contributions[0]]}]},'p'),'');});
}
test('both renderers match',()=>assert.equal(renderer(paths[0])(snap,'p'),renderer(paths[1])(snap,'p')));
