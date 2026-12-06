import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base='8b5840321c12b3713a86c1d48ecce90b385cddef';
const old=execFileSync('git',['show',base+':trade-value-normalization-v139.js'],{encoding:'utf8'});
const next=readFileSync(new URL('../trade-value-normalization-v139.js',import.meta.url),'utf8');
const overlay=readFileSync(new URL('../draft-pick-rankings-v527.js',import.meta.url),'utf8');
const json=x=>JSON.parse(JSON.stringify(x));
const league='1316867686394769408';
const feed=(week=13,flip=false)=>({status:'current',source:'sleeper-live-rosters',league_id:league,season:2026,standings_season:2026,completed_week:week,teams:Array.from({length:32},(_,i)=>({roster_id:i+1,projected_slot:flip?32-i:i+1,record_rank:i+1,points_rank:i+1,combined_rank:i+1,wins:Math.floor(week/2),losses:week-Math.floor(week/2),ties:0,points_for:1000+i+(flip?1:0)}))});
function fixture(src,verified=true){
 let revision=0,sourceCalls=0,failed=false,missing=false,standings=feed();
 const picks=Array.from({length:288},(_,i)=>{const year=2027+Math.floor(i/96),round=1+Math.floor(i%96/32),rid=i%32+1;return {type:'pick',id:'pick-'+year+'-'+round+'-'+rid,season:year,round,original_owner:rid,owner:rid%32+1}});
 const players=Array.from({length:960},(_,i)=>({type:'player',id:String(i+1),owner:i%32+1}));
 const state={league:{league_id:league,season:2026},allAssets:[...players,...picks]};
 const value=a=>Math.max(5,Math.round(((a.round===1?4200:a.round===2?1200:450)-a.original_owner*(a.round===1?70:a.round===2?15:5)+revision*17)*Math.pow(.88,a.season-2027)/5)*5);
 const project=a=>{sourceCalls++;if(failed)throw Error('fixture unavailable');return {value:missing?0:value(a),projectedSlot:a.original_owner,originalTeam:'Roster '+a.original_owner,currentOwnerTeam:'Roster '+a.owner,source:'fixture'}};
 const ctx={state,baseValue:()=>999,packageValue:()=>999,pickValue:a=>missing?0:value(a),playerRankValue:a=>({rank:Number(a.id)}),teamName:id=>'Roster '+id,
  draftPickProjection90:project,draftPickProjection92:project,
  document:{readyState:'loading',hidden:false,addEventListener(){},getElementById:()=>null,createElement:()=>({})},
  localStorage:{getItem:()=>verified?JSON.stringify(standings):null,setItem(){}},console:{warn(){}},setInterval(){},addEventListener(){},fetch:async()=>({ok:true,json:async()=>standings}),renderAll(){}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);vm.runInContext(overlay,ctx);
 const api=ctx.tradeValueNormalizationV139;
 const values=()=>json(picks.map(a=>({id:a.id,price:api.pickValue(a),context:api.pickContext(a),canonical:api.canonicalValue(a)})));
 return {api,picks,players,state,ctx,values,get calls(){return sourceCalls},reset(){sourceCalls=0},change(){revision++},fail(v){failed=v},missing(v){missing=v},setStandings(v){standings=v},refresh(){return ctx.draftPickRankingsV527.refresh(true)}};
}
test('all 288 normalized pick prices, full contexts, and package totals stay identical with fewer source lookups',()=>{
 const a=fixture(old),b=fixture(next);
 assert.deepEqual(b.values(),a.values());
 assert.equal(b.api.pickScale(),a.api.pickScale());
 assert.equal(b.api.canonicalPackageValue([b.picks[3],b.picks[170],b.picks[287],b.players[2]]),a.api.canonicalPackageValue([a.picks[3],a.picks[170],a.picks[287],a.players[2]]));
 assert.ok(b.calls<a.calls*.7, 'must avoid repeated source-anchor lookups');
 console.log('PICK_NORMALIZATION_REUSE_ACCEPTANCE '+JSON.stringify({picks:288,baselineSourceCalls:a.calls,candidateSourceCalls:b.calls,identicalPricesAndContexts:true,fixtureOnly:true}));
});
test('same-week corrections, new standings, changed ownership and season universe take effect without persistent scale cache',async()=>{
 const a=fixture(old),b=fixture(next);
 for(const f of [a,b]){f.change();f.setStandings(feed(13,true));await f.refresh();f.picks[0].owner=31}
 assert.deepEqual(b.values(),a.values());
 for(const f of [a,b]){f.setStandings(feed(14));await f.refresh();f.state.allAssets=f.state.allAssets.filter(x=>x.type!=='pick'||x.season>2027)}
 assert.deepEqual(b.values(),a.values());
});
test('unavailable projection, zero source fallback and 960 player rank values preserve parity',()=>{
 const a=fixture(old,false),b=fixture(next,false);
 for(const f of [a,b])f.fail(true);
 assert.deepEqual(b.values(),a.values());
 for(const f of [a,b]){f.fail(false);f.missing(true)}
 assert.deepEqual(b.values(),a.values());
 assert.ok(b.values().every(x=>x.price===120));
 assert.deepEqual(b.players.map(p=>b.api.playerValue(p)),a.players.map(p=>a.api.playerValue(p)));
});
