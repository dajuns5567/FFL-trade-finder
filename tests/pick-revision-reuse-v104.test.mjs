import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base='42a80748e98ee0fa82cb5751309d54c2da5aa3a0';
const original=execFileSync('git',['show',base+':draft-pick-rankings-v527.js'],{encoding:'utf8'});
const candidate=readFileSync(new URL('../draft-pick-rankings-v527.js',import.meta.url),'utf8');
const league='1316867686394769408';
const feed=(week=13,flip=false)=>({status:'current',source:'sleeper-live-rosters',league_id:league,season:2026,standings_season:2026,completed_week:week,teams:Array.from({length:32},(_,i)=>({roster_id:i+1,projected_slot:flip?32-i:i+1,record_rank:i+1,points_rank:i+1,combined_rank:i+1,wins:Math.floor(week/2),losses:week-Math.floor(week/2),ties:0,points_for:1000+i+(flip?1:0)}))});
function fixture(source,initial=null){
 const picks=Array.from({length:288},(_,i)=>{const year=2027+Math.floor(i/96),round=1+Math.floor(i%96/32),rid=i%32+1;return {type:'pick',id:'pick-'+year+'-'+round+'-'+rid,season:year,round,original_owner:rid,owner:rid%32+1}});
 let serializations=0,renders=0,next=feed(),failed=false;
 const sourceProjection=a=>({projectedSlot:16,value:Math.round((a.round===1?4200:a.round===2?1200:450)*Math.pow(.88,a.season-2027)/5)*5,originalTeam:'Roster '+a.original_owner,currentOwnerTeam:'Roster '+a.owner});
 const norm={pickContext:sourceProjection,pickValue:a=>ctx.draftPickProjection92(a).value};
 const ctx={state:{league:{league_id:league,season:2026},allAssets:picks},
  JSON:{parse:JSON.parse,stringify(v){if(Array.isArray(v)&&v.length===32&&Array.isArray(v[0]))serializations++;return JSON.stringify(v)}},
  document:{readyState:'loading',hidden:false,addEventListener(){},getElementById:()=>null,createElement:()=>({})},
  localStorage:{getItem:()=>initial?JSON.stringify(initial):null,setItem(){}},
  console:{warn(){}},setInterval(){},addEventListener(){},
  draftPickProjection90:sourceProjection,draftPickProjection92:sourceProjection,
  tradeValueNormalizationV139:norm,
  renderAll(){renders++},
  fetch:async()=>({ok:!failed,status:503,json:async()=>next})};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(source,ctx);
 const output=()=>JSON.parse(JSON.stringify(picks.map(p=>[ctx.draftPickProjection90(p),ctx.draftPickProjection92(p),norm.pickContext(p)])));
 return {ctx,picks,output,refresh:()=>ctx.draftPickRankingsV527.refresh(true),setFeed:f=>{next=f},setFailed:v=>{failed=v},get serializations(){return serializations},get renders(){return renders}};
}
test('all 288 pick projections and contexts match for cached, fresh and corrected standings',async()=>{
 const before=fixture(original,feed()),after=fixture(candidate,feed());
 assert.deepEqual(after.output(),before.output());
 for(const next of [feed(),feed(13,true),feed(14),feed(12)]){
  for(const f of [before,after]){f.setFeed(next);await f.refresh()}
  assert.deepEqual(after.output(),before.output());assert.equal(after.renders,before.renders);
 }
 assert.ok(before.serializations>1000);
 assert.ok(after.serializations<10);
 console.log('PICK_REVISION_REUSE_ACCEPTANCE '+JSON.stringify({picks:288,baselineRevisionSerializations:before.serializations,candidateRevisionSerializations:after.serializations,projectionParity:true,fixtureOnly:true}));
});
test('missing/failed standings preserve existing fallback, verified cache and ownership',async()=>{
 const before=fixture(original),after=fixture(candidate);
 assert.deepEqual(after.output(),before.output());
 for(const f of [before,after])await f.refresh();
 const saved=after.output();
 for(const f of [before,after]){f.setFailed(true);await f.refresh()}
 assert.deepEqual(after.output(),before.output());assert.deepEqual(after.output(),saved);
 assert.equal(after.renders,before.renders);
});
