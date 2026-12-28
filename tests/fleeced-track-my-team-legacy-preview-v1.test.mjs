import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=["value-history-v276.js","assets/idp-v114/value-history-v276.js"];
function renderer(path){const s=readFileSync(new URL('../'+path,import.meta.url),'utf8');const start=s.indexOf('function franchiseLegacyPreviewMarkup('),end=s.indexOf('function renderTrackedTeamTable(',start);assert.ok(start>=0&&end>start);const ctx={esc:x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),playerName:id=>id==='a'?'<former>':id};vm.runInNewContext(s.slice(start,end),ctx);return ctx.franchiseLegacyPreviewMarkup;}
const row={rosterId:'1',games:1,starts:2,points:8,tradeStarts:1,tradePoints:10,seasons:{2024:{games:1,starts:2,points:8,tradeStarts:1,tradePoints:10}}};
const snapshot={schema:1,franchiseContinuityVerified:false,productionTotalsVerified:false,coverage:[{season:2024,completedThrough:1}],franchises:[row],players:[{playerId:'a',contributions:[{rosterId:'1',season:2024,points:10,starts:1}]},{playerId:'b',contributions:[{rosterId:'1',season:2024,points:-2,starts:1}]}]};
for(const path of paths){
 test(path+' absent preview leaves existing UI unchanged',()=>assert.equal(renderer(path)(undefined,'1'),''));
 test(path+' candidate franchise and former players',()=>{const html=renderer(path)(snapshot,'1');assert.match(html,/Franchise Legacy/);assert.match(html,/8\.00/);assert.match(html,/&lt;former>/);assert.match(html,/-2\.00/);assert.match(html,/data-vh-player="a"/);assert.match(html,/pending certification/);});
 test(path+' unknown team and inconsistent points rejected',()=>{const r=renderer(path);assert.equal(r(snapshot,'2'),'');assert.equal(r({...snapshot,franchises:[{...row,points:9}]},'1'),'');});
}
test('both candidate renderers match',()=>assert.equal(renderer(paths[0])(snapshot,'1'),renderer(paths[1])(snapshot,'1')));
