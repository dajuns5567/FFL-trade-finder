import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base='8b5840321c12b3713a86c1d48ecce90b385cddef';
const old=execFileSync('git',['show',base+':ui-v18.js'],{encoding:'utf8'});
const next=readFileSync(new URL('../ui-v18.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=html.indexOf('function renderLeague(){'),end=html.indexOf('\nfunction renderAll()',start);
assert.ok(start>=0&&end>start);
const actualRender=html.slice(start,end);
function fixture(src){
 let reads=0,pickReads=0,revision=0;
 const teams=Array.from({length:32},(_,i)=>({id:i+1,name:'Team '+(i+1),roster:{players:Array.from({length:30},(_,j)=>String(i*30+j+1)),settings:{wins:i%13,losses:13-i%13}}}));
 const draftPicks=Array.from({length:288},(_,i)=>({type:'pick',id:'pick-'+i,season:2027+Math.floor(i/96),round:1+Math.floor(i%96/32),owner:i%32+1}));
 const state={teams,draftPicks,league:{name:'Fixture',season:2026},faab:Object.fromEntries(teams.map(t=>[t.id,t.id*2])),allAssets:[]};
 const table={innerHTML:''},info={innerHTML:''};
 const ctx={state,document:{getElementById:id=>id==='teamsTable'?table:id==='leagueInfo'?info:null,querySelector:()=>null},
  LEAGUE:'fixture',FALLBACK_SEASON:2026,esc:x=>String(x??''),baseValue:x=>{reads++;return 100+((Number(x.id)*17+revision*13)%9000)},
  pickValue:x=>{pickReads++;return 3000-x.round*250+(x.owner%7)*25+revision},
  teamStage(){},renderAll(){},console};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(actualRender,ctx);vm.runInContext(src,ctx);
 return {ctx,state,table,info,render(){ctx.renderLeague();return table.innerHTML},get reads(){return reads},get pickReads(){return pickReads},update(){revision++;state.draftPicks[0].owner=32;state.teams[0].roster.settings.wins=13},stages(){return JSON.parse(JSON.stringify(state.teams.map(t=>ctx.teamStage(t.id))))}};
}
test('actual league table retains identical HTML while 32 whole-league stage computations become one',()=>{
 const a=fixture(old),b=fixture(next);
 assert.equal(b.render(),a.render());assert.equal(b.info.innerHTML,a.info.innerHTML);
 assert.equal(a.reads,32*32*30);assert.equal(b.reads,32*30);
 assert.equal(a.pickReads,32*288);assert.equal(b.pickReads,288);
 console.log('TEAM_STAGE_RENDER_REUSE_ACCEPTANCE '+JSON.stringify({teams:32,baselinePlayerReads:a.reads,candidatePlayerReads:b.reads,baselinePickReads:a.pickReads,candidatePickReads:b.pickReads,identicalLeagueHTML:true,fixtureOnly:true}));
 assert.deepEqual(b.stages(),a.stages());
});
test('changed team records, player prices and pick ownership are reflected on next render and standalone calls',()=>{
 const a=fixture(old),b=fixture(next);
 assert.equal(b.render(),a.render());
 for(const f of [a,b])f.update();
 assert.equal(b.render(),a.render());
 assert.deepEqual(b.stages(),a.stages());
 for(const f of [a,b])f.update();
 assert.deepEqual(b.stages(),a.stages());
 assert.equal(b.render(),a.render());
});
test('unknown team, empty league, ties and exceptional renders do not retain a stale stage cache',()=>{
 const a=fixture(old),b=fixture(next);
 assert.deepEqual(JSON.parse(JSON.stringify(b.ctx.teamStage(999))),JSON.parse(JSON.stringify(a.ctx.teamStage(999))));
 for(const f of [a,b]){
  f.state.teams.forEach(t=>{t.roster.players=[];t.roster.settings={wins:1,losses:1}});f.state.draftPicks=[];
 }
 assert.equal(b.render(),a.render());assert.deepEqual(b.stages(),a.stages());
 for(const f of [a,b])f.state.teams=[];
 assert.equal(b.render(),a.render());
 const broken=fixture(next);broken.ctx.document.getElementById=()=>null;
 assert.throws(()=>broken.ctx.renderLeague());
 broken.update();
 const check=fixture(old);check.update();
 assert.deepEqual(broken.stages(),check.stages());
});
