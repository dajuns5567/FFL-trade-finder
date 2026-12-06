import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base='cd194f41b4556593c9a564fb8bb9c0d0f09ee08d';
const candidate=readFileSync(new URL('../ui-player-values-v139.js',import.meta.url),'utf8');
const original=execFileSync('git',['show',base+':ui-player-values-v139.js'],{encoding:'utf8'});
function fixture(source){
 const handlers=new Map(),clicks=new Map(),nodes=new Map(),timers=[];
 let builds=0,writes=0,version=1;
 const rows=Array.from({length:960},(_,i)=>({x:{type:'player',id:String(i+1)},value:960-i}));
 const players=Object.fromEntries(rows.map((r,i)=>[r.x.id,{full_name:'Player '+r.x.id,fantasy_positions:[i%2?'WR':'LB'],team:'PHI',years_exp:1}]));
 const section={hidden:true,_html:'',querySelector:s=>nodes.get(s.slice(1))||null,
  set innerHTML(v){this._html=v;nodes.set('playerValuesBody',{_html:'',set innerHTML(x){writes++;this._html=x},get innerHTML(){return this._html}});nodes.set('allValueSearch',{value:'',addEventListener:(n,f)=>clicks.set('search:'+n,f)});for(const id of ['playerValueFilter','playerPositionFilter'])nodes.set(id,{style:{},querySelectorAll:()=>[],addEventListener:(n,f)=>clicks.set(id+':'+n,f)})},
  get innerHTML(){return this._html}
 };
 nodes.set('rankings',section);
 const ctx={document:{head:{appendChild:n=>nodes.set(n.id,n)},getElementById:id=>nodes.get(id)||null,querySelector:()=>null,createElement:()=>({}),addEventListener:(n,f)=>handlers.set('document:'+n,f)},
  state:{players,allAssets:[],sleeperHistory:{complete:true,currentSeason:2026}},
  ensureMaster:()=>{builds++;return rows},groupPos:a=>Number(a.id)%2?'IDP':'WR',
  playerName:id=>'Player '+id,playerRankValue:a=>({rank:Number(a.id),consensus:Number(a.id),value:1000-Number(a.id)}),
  tradeValueNormalizationV139:{playerValue:a=>Math.max(120,10000-Number(a.id)*version)},
  idpScoringAudit:()=>({qualifyingSeasons:1,seasons:[{season:2026,games:10,ppg:5,points:50,currentSeason:true}],ppg:5,confidence:1,productionValue:500}),
  offenseScoringAudit:()=>({qualifyingSeasons:1,ppg:10,confidence:1,productionValue:1000}),
  rawScore:()=>({seasons:1,ppg:10,confidence:1}),renderAll:()=>{},
  setTimeout:f=>{timers.push(f);return timers.length},addEventListener:(n,f)=>handlers.set(n,f)};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(source,ctx);
 const api=ctx.playerValuesV139,emit=n=>handlers.get(n)?.(),flush=()=>{while(timers.length)timers.shift()()};
 return {ctx,section,nodes,api,emit,flush,get builds(){return builds},get writes(){return writes},setVersion:v=>{version=v},html:()=>nodes.get('playerValuesBody')?.innerHTML,search:q=>{nodes.get('allValueSearch').value=q;clicks.get('search:input')()},filter:m=>clicks.get('playerValueFilter:click')({target:{closest:()=>({dataset:{valueFilter:m}})}})};
}
test('hidden startup avoids full row rendering; opening produces exact original output for all 960 players',()=>{
 const before=fixture(original),after=fixture(candidate);
 for(const f of [before,after]){
  f.api.ensureAllValues();f.ctx.renderAll();f.flush();f.emit('fll:canonical-values-ready');f.emit('fll:valuation-refreshed');
 }
 assert.ok(before.writes>=4);
 assert.equal(after.writes,0);
 assert.equal(after.builds,0);
 assert.ok(after.nodes.get('allValueSearch'));
 for(const f of [before,after]){f.section.hidden=false;f.api.ensureAllValues()}
 assert.equal(after.html(),before.html());
 assert.equal((after.html().match(/data-player-id=/g)||[]).length,960);
 console.log('HIDDEN_PLAYER_VALUES_ACCEPTANCE '+JSON.stringify({oldHiddenWrites:before.writes-1,newHiddenWrites:after.writes-1,rows:960,identicalVisibleMarkup:true}));
});
test('filter/search persists across refresh; latest canonical values render on reopening',()=>{
 const f=fixture(candidate);f.api.ensureAllValues();f.section.hidden=false;f.api.ensureAllValues();
 f.filter('OFFENSE');f.search('Player 2');
 assert.ok(f.html().includes('data-player-id="2"'));
 assert.ok(!f.html().includes('data-player-id="1"'));
 const old=f.html();f.setVersion(2);f.emit('fll:valuation-refreshed');assert.notEqual(f.html(),old);
 assert.equal(f.nodes.get('allValueSearch').value,'Player 2');
 f.section.hidden=true;const writes=f.writes;
 f.setVersion(3);f.api.ensureAllValues();f.emit('fll:canonical-values-ready');assert.equal(f.writes,writes);
 f.section.hidden=false;f.api.ensureAllValues();assert.equal(f.nodes.get('allValueSearch').value,'Player 2');
 assert.ok(f.html().includes('data-player-id="2"'));
 assert.ok(!f.html().includes('data-player-id="1"'));
 assert.notEqual(f.html(),old);
});
test('Home top players data remains available even when full values table is hidden',()=>{
 const before=fixture(original),after=fixture(candidate);
 assert.deepEqual(JSON.parse(JSON.stringify(after.api.homeTopPlayers(10))),JSON.parse(JSON.stringify(before.api.homeTopPlayers(10))));
 assert.equal(after.writes,0);
});
