import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const paths=['value-history-v276.js','assets/idp-v114/value-history-v276.js'];
for(const path of paths){
 function fixture(){const s=readFileSync(new URL('../'+path,import.meta.url),'utf8'),a=s.indexOf('async function loadTrackedTeam(){'),b=s.indexOf('function teamNetPointTradeMap(',a);assert.ok(a>=0&&b>a);const host={innerHTML:''},paints=[],pending={};const ctx={currentView:'team',trackedTeamId:'1',syncSubnav(){},document:{getElementById:()=>host},state:{allAssets:[]},marketCache:{},ensureMarketCache:async()=>{},teamNetFetch:(ids,id)=>new Promise(resolve=>pending[id]=resolve),loadHistoricalDeliveryCandidate:async()=>false,renderTrackedTeamTable:d=>paints.push(d),tradeHistoryCache:{}};vm.runInNewContext(s.slice(a,b),ctx);return {ctx,paints,pending};}
 test(path+' old team response cannot repaint new selection',async()=>{const {ctx,paints,pending}=fixture();const a=ctx.loadTrackedTeam();ctx.trackedTeamId='2';const b=ctx.loadTrackedTeam();pending['2']({team:'2'});await b;pending['1']({team:'1'});await a;assert.deepEqual(paints,[{team:'2'}]);});
 test(path+' leaving team view prevents delayed repaint',async()=>{const {ctx,paints,pending}=fixture();const a=ctx.loadTrackedTeam();ctx.currentView='player';pending['1']({team:'1'});await a;assert.equal(paints.length,0);});
}
