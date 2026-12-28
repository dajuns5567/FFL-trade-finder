import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=['value-history-v276.js','assets/idp-v114/value-history-v276.js'];
function render(path,withEvidence){const s=readFileSync(new URL('../'+path,import.meta.url),'utf8'),a=s.indexOf('function renderPlayerProfile('),b=s.indexOf('\n  const meta=',a);assert.ok(a>=0&&b>a);const box={innerHTML:''};const ctx={document:{getElementById:()=>box},livePlayerMeta:()=>({value:123,overall:5,pos:'WR',posRank:2}),esc:String,fmt:String,playerName:()=> 'Example',playerLegacyPreviewMarkup:(snap,id)=>snap&&id==='p'?'<details>Legacy evidence</details>':'',playerAcquisitionPreviewMarkup:(snap,id)=>snap&&id==='p'?'<details>Acquisition evidence</details>':'',__FFL_LOCAL_HISTORICAL_SNAPSHOT__:withEvidence?{}:null,__FFL_LOCAL_ACQUISITION_SNAPSHOT__:withEvidence?{}:null};vm.runInNewContext(s.slice(a,b)+'\n}',ctx);ctx.renderPlayerProfile('p',[]);return box.innerHTML;}
for(const path of paths){
 test(path+' no-chart player retains both evidence panels',()=>{const h=render(path,true);assert.match(h,/Legacy evidence/);assert.match(h,/Acquisition evidence/);assert.match(h,/historical movement remains unavailable/);assert.match(h,/Current Player Values price/);assert.doesNotMatch(h,/<svg/);});
 test(path+' absent evidence retains existing empty chart message',()=>{const h=render(path,false);assert.match(h,/No historical observations recorded yet/);assert.doesNotMatch(h,/Legacy evidence|Acquisition evidence/);});
}
test('no-chart path parity',()=>assert.equal(render(paths[0],true),render(paths[1],true)));
