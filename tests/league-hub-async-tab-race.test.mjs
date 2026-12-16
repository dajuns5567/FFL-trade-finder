import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../league-hub-v451.js',import.meta.url),'utf8');
const start=source.indexOf('let leagueHubRenderGeneration=0;');
const end=source.indexOf('\nfunction wireSection',start);
assert.ok(start>=0&&end>start,'extract the actual installed async League Hub renderer');
const hallHelper=source.slice(source.indexOf('async function collectHallRowsV659('),source.indexOf('function hallHTML('));
const coverageHelper=source.slice(source.indexOf('function verifiedLiveLeagueWeek('),source.indexOf('let liveLeagueWeekPendingV656='));
const section=coverageHelper+hallHelper+source.slice(start,end);
function fixture({week=null,selection='latest',openArticle='',weekPending=null}={}){
 let resolveFirst,rejectFirst;
 const pendingFirst=new Promise((resolve,reject)=>{resolveFirst=resolve;rejectFirst=reject});
 let requests=0;
 const host={style:{minHeight:''},innerHTML:'',getBoundingClientRect:()=>({height:500})};
 const tabs=['daily','awards','hall','managers'].map(v=>({
  dataset:{lhView:v},classList:{toggle(className,active){this.active=active}}
 }));
 const context={
  currentView:'daily',selectedManagerId:'',inquirerPreviewMode:false,dailyWeekSelection:selection,openBroadcastTeam:openArticle,liveLeagueWeekCache:null,
  window:{scrollY:0,innerHeight:700,scrollTo(){}},
  document:{getElementById:()=>host,querySelectorAll:()=>tabs},
  requestAnimationFrame:fn=>fn(),
  trades:()=>++requests===1?pendingFirst:Promise.resolve({trades:[]}),
  managers:async()=>({current:[],career:[]}),
  weekly:async()=>({available:false}),drafts:async()=>({draft_picks:[]}),
  weeklyAwards:async()=>({records:[]}),liveLeagueWeek:async()=>weekPending||week,
  reporterDirectory:async()=>({reporters:[]}),
  fetchPublishedInquirerArchive:async()=>[],
  fetch:async()=>({ok:true,json:async()=>({reports:[]})}),
  teamTradeStats:()=>[],currentAwards:()=>[],
  awardsHTML:()=>'<section data-test="awards">Awards page</section>',
  hallHTML:()=>'<section data-test="hall">Hall page</section>',
  syncAwards:()=>{},inquirerPreviewPollAttempts:0,
  spotlightWeek:async()=>null,dailyHTML:()=>'<section data-test="daily">Daily page</section>',
  captureAllTimeHighsOnSiteOpen:()=>Promise.resolve(),
  resolveDailyWeek:async w=>w,dailyEditionForWeek:async w=>w,dailyCompletedScoreboardHTML:w=>'<section data-test="early-scores">Week '+w.week+'</section>',
  esc:String,performance:{now:()=>0},console,setTimeout,Number,String,Math,Array,Object,Promise
 };
 vm.createContext(context);
 vm.runInContext(section+';globalThis.testRender=render',context);
 return{context,host,tabs,resolveFirst,rejectFirst};
}
test('a delayed Daily response must not override the selected Awards page',async()=>{
 const f=fixture();
 const old=f.context.testRender('daily');
 await f.context.testRender('awards');
 assert.match(f.host.innerHTML,/data-test="awards"/);
 f.resolveFirst({trades:[]});
 await old;
 assert.match(f.host.innerHTML,/data-test="awards"/);
 assert.equal(f.tabs.find(x=>x.dataset.lhView==='awards').classList.active,true);
});
test('a delayed Daily response must not override Hall of Fleeced either',async()=>{
 const f=fixture();
 const old=f.context.testRender('daily');
 await f.context.testRender('hall');
 f.resolveFirst({trades:[]});
 await old;
 assert.match(f.host.innerHTML,/data-test="hall"/);
});
test('guards reject late data and failed responses for all tab branches',()=>{
 assert.match(section,/requestGeneration=\+\+leagueHubRenderGeneration/);
 assert.ok((section.match(/requestGeneration!==leagueHubRenderGeneration\|\|currentView!==view/g)||[]).length>=7);
 assert.match(section,/catch\(error\)\{if\(requestGeneration!==leagueHubRenderGeneration/);
 assert.match(section,/if\(view==='awards'\)/);
 assert.match(section,/if\(view==='hall'\)/);
 assert.match(section,/if\(view==='managers'\|\|view==='career'\)/);
});

const verifiedWeek={available:true,season:2026,week:13,teams:Array.from({length:32},(_,i)=>({roster_id:String(i+1)}))};
test('verified scores paint before slow trades and final Daily still uses the complete renderer',async()=>{
 const f=fixture({week:verifiedWeek});
 const pending=f.context.testRender('daily');
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(f.host.innerHTML,/data-test="early-scores"/);
 assert.match(f.host.innerHTML,/Week 13/);
 assert.match(f.host.innerHTML,/Loading Inquirer/);
 assert.doesNotMatch(f.host.innerHTML,/No completed trades/);
 f.resolveFirst({trades:[]});await pending;
 assert.match(f.host.innerHTML,/data-test="daily"/);
});
test('partial scores never overwrite a new tab or a historical/open-article view',async()=>{
 const f=fixture({week:verifiedWeek});
 const old=f.context.testRender('daily');
 await f.context.testRender('awards');
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(f.host.innerHTML,/data-test="awards"/);
 f.resolveFirst({trades:[]});await old;
 assert.match(f.host.innerHTML,/data-test="awards"/);
 for(const options of [{selection:'2026:12'},{openArticle:'__league__'}]){
  const g=fixture({week:verifiedWeek,...options}),p=g.context.testRender('daily');
  await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(g.host.innerHTML,/early-scores/);
  g.resolveFirst({trades:[]});await p;
  assert.match(g.host.innerHTML,/data-test="daily"/);
 }
});
test('unverified or incomplete scores are never painted as completed data',async()=>{
 const f=fixture({week:{...verifiedWeek,teams:verifiedWeek.teams.slice(0,31)}});
 const p=f.context.testRender('daily');
 await new Promise(resolve=>setImmediate(resolve));
 assert.doesNotMatch(f.host.innerHTML,/early-scores/);
 f.resolveFirst({trades:[]});await p;
 assert.match(f.host.innerHTML,/data-test="daily"/);
});

test('late scoreboard cannot erase a terminal data error and Retry button',async()=>{
 let resolveWeek;
 const weekPending=new Promise(resolve=>resolveWeek=resolve);
 const f=fixture({weekPending}),p=f.context.testRender('daily');
 f.rejectFirst(Error('trade source unavailable'));await p;
 assert.match(f.host.innerHTML,/Retry/);
 resolveWeek(verifiedWeek);
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(f.host.innerHTML,/Retry/);
 assert.doesNotMatch(f.host.innerHTML,/early-scores/);
});
