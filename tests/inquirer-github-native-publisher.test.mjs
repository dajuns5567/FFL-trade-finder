import test from 'node:test';
import assert from 'node:assert/strict';
import {completeMatchups,buildSourceTeams,selectValueHistoryWindow,buildArchivedMarketContext,completeVerifiedMarketDesk,verifyForwardPublicationLedger,inspectInquirerNewspaperVoice,inspectCompletedStandingsContract,restoreWeeklyPlayoffDesk,inspectMajorRecapArchitecture} from '../scripts/publish-inquirer-github-native.mjs';
import {githubPublishedInquirerIndex,githubPublishedInquirerEdition,githubInquirerArchiveBranch} from '../netlify/functions/lib/inquirer-github-published.mjs';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {teamFix} from '../netlify/functions/lib/inquirer-week09-editorial-correction.mjs';
import {INQUIRER_TEAM_DESKS,INQUIRER_RECAP_BEATS} from '../netlify/functions/inquirer-format-contract.mjs';
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const rosters=Array.from({length:32},(_,i)=>({roster_id:i+1,owner_id:'u'+(i+1),
 settings:{wins:i%3,losses:i%2},players:['player_'+(i+1)]}));
const users=rosters.map(r=>({user_id:r.owner_id,display_name:'Manager '+r.roster_id,metadata:{team_name:'Fantasy Team '+r.roster_id}}));
const players=Object.fromEntries(rosters.map(r=>['player_'+r.roster_id,{full_name:'Player '+r.roster_id,position:'RB',team:'NYJ'}]));
const matchup=()=>rosters.map((r,i)=>({roster_id:r.roster_id,matchup_id:Math.floor(i/2)+1,
 points:105+i,players_points:{['player_'+r.roster_id]:105+i},players:['player_'+r.roster_id],starters:['player_'+r.roster_id]}));
test('GitHub publisher only accepts 16 completed paired Sleeper matchups',()=>{
 assert.equal(completeMatchups(matchup()),true);
 const incomplete=matchup();incomplete[0].players_points={};
 assert.equal(completeMatchups(incomplete),false);
 const wrong=matchup();wrong[0].roster_id=2;
 assert.equal(completeMatchups(wrong),false);
 const missing=matchup();missing[0].points=null;
 assert.equal(completeMatchups(missing),false);
});
test('completed Sleeper standings rank winning rosters ahead of winless rosters',()=>{
 const teams=buildSourceTeams({league:{roster_positions:['RB','BN']},week:10,
  matchups:matchup(),history:[[10,matchup()]],nextMatchups:matchup(),rosters,users,players,
  previousEdition:{teams:[]}});
 const byId=new Map(teams.map(t=>[Number(t.roster_id),t]));
 assert.equal(byId.get(32).league_context.standings_rank,1);
 assert.equal(byId.get(1).league_context.standings_rank,32);
 assert.deepEqual(byId.get(32).league_context.record,{wins:1,losses:0,ties:0});
 assert.deepEqual(byId.get(32).league_context.streak,{type:'W',length:1});
 assert.equal(byId.get(32).league_context.points_for,136);
 assert.equal(new Set(teams.map(t=>t.league_context.standings_rank)).size,32);
});
test('GitHub source team data are sourced from named Sleeper fantasy managers',()=>{
 const teams=buildSourceTeams({league:{roster_positions:['RB','BN']},week:10,
  matchups:matchup(),history:[[10,matchup()]],nextMatchups:matchup(),rosters,users,players,
  previousEdition:{teams:[]}});
 assert.equal(teams.length,32);
 assert.equal(teams[0].team_name,'Fantasy Team 1');
 assert.equal(teams[0].opponent_name,'Fantasy Team 2');
 assert.equal(teams[0].opponent_points,106);
 assert.equal(teams[0].starter_details[0].name,'Player 1');
 assert.equal(teams[0].starter_details[0].points,105);
 assert.equal(teams[0].projected,null,'Unavailable projections are unknown, not fabricated zero scores');
 assert.equal(teams[0].projection_coverage,0);
 assert.equal(teams[0].trade_history.length,0);
 assert.equal(teams[0].best_lineup_miss,null,'No eligible bench candidate in single-starter fixture');
});
const mockFetch=files=>async url=>{
 const rel=url.split('/inquirer-archive/inquirer-archive/')[1];
 const body=files[rel];
 return{ok:body!==undefined,status:body===undefined?404:200,
  arrayBuffer:async()=>Buffer.from(typeof body==='string'?body:JSON.stringify(body))};
};
test('GitHub public index is sequential and does not trust orphaned Week 12',async()=>{
 const fetcher=mockFetch({'forward/index.json':{schema_version:1,reports:[
  {season:2026,week:12,path:'forward/2026/week-12.json',team_count:32,sha256:'a'.repeat(64)}
 ]}});
 await assert.rejects(githubPublishedInquirerIndex(fetcher),/Nonsequential/);
});
test('unpublished new week returns null without defaulting to Week 2',async()=>{
 const fetcher=mockFetch({});
 const index=await githubPublishedInquirerIndex(fetcher);
 assert.deepEqual(index.reports,[]);
 assert.equal(await githubPublishedInquirerEdition(2026,10,fetcher),null);
});
test('tampered Github issue is never visible',async()=>{
 const payload=JSON.stringify({season:2026,week:10,available:true,teams:[]});
 const fetcher=mockFetch({'forward/index.json':{schema_version:1,reports:[
  {season:2026,week:10,path:'forward/2026/week-10.json',team_count:32,
   sha256:createHash('sha256').update('different').digest('hex'),generated_at:'2026-11-20T00:00:00Z'}
 ]},'forward/2026/week-10.json':payload});
 await assert.rejects(githubPublishedInquirerEdition(2026,10,fetcher),/digest mismatch/);
});
test('missing prior edition is not silently replaced by a generated copy',async()=>{
 const fake=mockFetch({'forward/index.json':{schema_version:1,reports:[
  {season:2026,week:10,path:'forward/2026/week-10.json',team_count:32,sha256:'a'.repeat(64)}
 ]}});
 await assert.rejects(githubPublishedInquirerEdition(2026,10,fake),/digest mismatch/);
});

test('public weekly endpoint does not run the stateful old Netlify generation path',async()=>{
 const fs=await import('node:fs');
 const source=fs.readFileSync(new URL('../netlify/functions/league-hub.mjs',import.meta.url),'utf8');
 const route=source.slice(source.lastIndexOf("if(u.searchParams.get('weekly')==='1')"),source.lastIndexOf("if(u.searchParams.get('reporters')==='1')"));
 assert.match(route,/GitHub Actions owns Inquirer publication/);
 assert.match(route,/broadcastArchive\(\)/);
 assert.match(route,/broadcastStored\(latest.season,latest.week\)/);
 assert.match(route,/preview_editorial/);
});

test('historical dynasty snapshot window never includes future data',()=>{
 const index={league_id:'1316867686394769408',items:[
  {t:'2026-11-01T00:00:00Z',path:'value-history/snapshots/2026/11/a.json'},
  {t:'2026-11-09T00:00:00Z',path:'value-history/snapshots/2026/11/b.json'},
  {t:'2026-11-20T00:00:00Z',path:'value-history/snapshots/2026/11/c.json'}]};
 const pair=selectValueHistoryWindow(index,'2026-11-12T00:00:00Z');
 assert.equal(pair.latest.t,'2026-11-09T00:00:00Z');
 assert.equal(pair.baseline.t,'2026-11-01T00:00:00Z');
 assert.equal(selectValueHistoryWindow(index,'2026-11-01T00:00:00Z'),null);
});
test('real archived master values produce grounded team and player market movement',()=>{
 const make=(t,teamValue,playerValue)=>({t,valuation_contract:'same-canonical',valuation_model:'same-model',
  teams:[{id:'1',value:teamValue,player_count:1}],
  rows:[{id:'p1',value:playerValue,pos:'WR'}]});
 const a=buildArchivedMarketContext({baseline:make('2026-11-01T00:00:00Z',1200,1000),
  latest:make('2026-11-09T00:00:00Z',1300,1100)});
 assert.equal(a.teams[0].delta,100);
 assert.equal(a.player_deltas[0].delta,100);
 assert.equal(a.playerValues.p1,1100);
 const bad=make('2026-11-09T00:00:00Z',1300,1100);bad.valuation_model='other';
 assert.throws(()=>buildArchivedMarketContext({baseline:make('2026-11-01T00:00:00Z',1200,1000),latest:bad}),/Noncomparable/);
});

test('clipped value analysis gets factual detail without changing independent word minimum',()=>{
 const team={team_name:'Fantasy Tigers',opponent_name:'Fantasy Eagles',points:132.3,
  value_history_week:{value:51000,baseline_value:50000,delta:1000},
  value_history_player_movers:{risers:[{player_name:'Confirmed Player',delta:500}],fallers:[]},
  inquirer_article:{sections:[{kind:'value',paragraphs:['A measured movement.']}]}
 };
 const edition={teams:[team]};
 assert.equal(completeVerifiedMarketDesk(edition),1);
 const value=team.inquirer_article.sections[0].paragraphs.join(' ');
 assert.match(value,/50,000/);
 assert.match(value,/51,000/);
 assert.match(value,/Confirmed Player/);
 assert.match(value,/Fantasy Eagles/);
 assert(value.split(/\s+/).length>=25);
 assert.equal(completeVerifiedMarketDesk(edition),0);
 team.value_history_week=null;
 team.inquirer_article.sections[0].paragraphs=['Value unknown.'];
 assert.equal(completeVerifiedMarketDesk(edition),0);
});

test('Sleeper division peers and records replace stock division prose context',()=>{
 const groups=rosters.map((r,i)=>({...r,settings:{...r.settings,division:Math.floor(i/4)+1}}));
 const teams=buildSourceTeams({league:{roster_positions:['RB','BN'],metadata:{division_1:'AFC North'}},
  week:10,matchups:matchup(),history:[[10,matchup()]],nextMatchups:matchup(),
  rosters:groups,users,players,previousEdition:{teams:[]}});
 assert.equal(teams[0].division_name,'AFC North');
 assert.equal(teams[0].conference,'AFC');
 assert.equal(teams[0].division_context.division_size,4);
 assert.equal(teams[0].division_context.ahead_teams.length+teams[0].division_context.behind_teams.length,3);
 assert.equal(teams[0].division_context.snapshot_through_week,10);
 assert(teams[0].next_opponent_division_context);
});

test('forward publication ledger refuses missing, corrupted, and nonconsecutive editions',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'inquirer-ledger-'));
 try{
  const edition={season:2026,week:10,available:true,published_locked:true,
   teams:Array.from({length:32},(_,i)=>({roster_id:i+1})),
   league_overview:{headline:'Verified weekly report'}};
  const raw=JSON.stringify(edition);
  const sha256=createHash('sha256').update(raw).digest('hex');
  const index={schema_version:1,reports:[{season:2026,week:10,
   path:'forward/2026/week-10.json',sha256,team_count:32}]};
  await assert.rejects(verifyForwardPublicationLedger(index,root),/missing despite index/);
  await mkdir(path.join(root,'forward/2026'),{recursive:true});
  await writeFile(path.join(root,index.reports[0].path),'corrupted');
  await assert.rejects(verifyForwardPublicationLedger(index,root),/SHA-256 integrity/);
  await writeFile(path.join(root,index.reports[0].path),raw);
  assert.equal(await verifyForwardPublicationLedger(index,root),1);
  await assert.rejects(verifyForwardPublicationLedger({...index,reports:[...index.reports,index.reports[0]]},root),/Invalid forward publication ledger entry/);
  await assert.rejects(verifyForwardPublicationLedger({...index,reports:[{...index.reports[0],week:11,path:'forward/2026/week-11.json'}]},root),/missing despite index/);
  assert.equal(await verifyForwardPublicationLedger({schema_version:1,reports:[]},root),0);
 }finally{await rm(root,{recursive:true,force:true})}
});

test('only the PR 574 deploy preview reads the isolated publication archive',()=>{
 assert.equal(githubInquirerArchiveBranch({CONTEXT:'production',REVIEW_ID:'574'}),'inquirer-archive');
 assert.equal(githubInquirerArchiveBranch({CONTEXT:'deploy-preview',REVIEW_ID:'573'}),'inquirer-archive');
 assert.equal(githubInquirerArchiveBranch({CONTEXT:'branch-deploy',REVIEW_ID:'574'}),'inquirer-archive');
 assert.equal(githubInquirerArchiveBranch({CONTEXT:'deploy-preview',REVIEW_ID:'574'}),'inquirer-preview-574-r3');
});

test('approved newspaper architecture remains eight team desks and six recap beats',()=>{
 assert.deepEqual(INQUIRER_TEAM_DESKS,['lede','players','management','hot-seat','cool-throne','value','sentiment','outlook']);
 assert.deepEqual(INQUIRER_RECAP_BEATS,['lead','standings','players','decisions','league','outlook']);
});
test('Week 9 attributed reader correction preserves four distinct reporter voices',()=>{
 const base={team_name:'New York Jets',opponent_name:'New England Patriots',
  next_opponent_name:'Jacksonville Jags',manager_name:'kevinfalkenstein',
  points:81.7,opponent_points:79.7,won:true,
  starter_details:[{name:'Tykee Smith',points:25.3}]};
 const reporters=['walter-mercer','tess-delaney','mack-hollis','nora-voss'];
 for(const kind of ['lede','management','cool-throne','sentiment','outlook']){
  const lines=reporters.map(reporter_id=>teamFix({...base,reporter_id},kind));
  assert.equal(new Set(lines).size,4,kind+' must keep four independent reporter constructions');
  for(const line of lines){
   assert.ok(line.includes(base.team_name)||line.includes(base.manager_name),kind+' must attribute the fantasy team or manager');
   assert.match(line,/\b(?:81\.7|79\.7|25\.3|Jacksonville Jags)\b/);
   assert.doesNotMatch(line,/not (?:the )?NFL|not a result between NFL franchises|not interchangeable/i);
  }
 }
});
test('Week 9 corrected newspaper keeps the original six-beat structure and removes explanatory anti-prose',()=>{
 const src=readFileSync(new URL('../netlify/functions/lib/inquirer-week09-editorial-correction.mjs',import.meta.url),'utf8');
 assert.match(src,/blocks\[0\]\.paragraphs=/);
 for(const kind of [0,1,2,3,4,5])assert.match(src,new RegExp('blocks\\['+kind+'\\]\\.paragraphs='));
 assert.doesNotMatch(src,/not a result between NFL franchises|not the NFL standings|not interchangeable NFL-team prose/);
 assert.match(src,/original_archive_unchanged:true/);
 assert.match(src,/hash\(original\)!==ORIGINAL_SHA/);
});

test('forward edition rejects explanatory non-newsroom prose but not ordinary named football copy',()=>{
 const build=paragraph=>({teams:[{roster_id:1,inquirer_article:{sections:[{kind:'lede',paragraphs:[paragraph]}]}}],
  league_overview:{sections:[{heading:'The back page',paragraphs:['The Jets beat New England in a close game.'],
   blocks:[{kind:'lead',paragraphs:['The Chargers beat the Raiders with Arvell Reese leading the defense.']}]}]}});
 assert.equal(inspectInquirerNewspaperVoice(build('The New York Jets beat New England 81.7–79.7.')).length,0);
 assert.equal(inspectInquirerNewspaperVoice(build('This is not a result between NFL franchises.')).length,1);
 assert.equal(inspectInquirerNewspaperVoice(build('The New York Jets faced New England. Not the NFL standings.')).length,1);
});

test('published newsroom can never promote a losing team to the top of the table',()=>{
 const teams=buildSourceTeams({league:{roster_positions:['RB','BN']},week:10,
  matchups:matchup(),history:[[10,matchup()]],nextMatchups:matchup(),rosters,users,players,
  previousEdition:{teams:[]}});
 assert.deepEqual(inspectCompletedStandingsContract({week:1,teams}),[]);
 const swapped=structuredClone(teams);
 swapped[0].league_context.standings_rank=1;
 assert(inspectCompletedStandingsContract({week:1,teams:swapped}).some(x=>x.id==='missing-or-incomplete-standings-rank'));
 const missing=structuredClone(teams);
 missing[0].league_context.standings_rank=null;
 assert(inspectCompletedStandingsContract({week:1,teams:missing}).length>0);
});

test('forward recap retains the five locked newsroom sections and verified playoff race',()=>{
 const teamSource=buildSourceTeams({league:{roster_positions:['RB','BN']},week:10,
  matchups:matchup(),history:[[10,matchup()]],nextMatchups:matchup(),rosters,users,players,
  previousEdition:{teams:[]}});
 const edition={season:2026,week:10,teams:teamSource,
  league_overview:{sections:[
   {heading:'Week 10: League-Wide Reckoning',paragraphs:['Lead story']},
   {heading:'Contender Line',paragraphs:['Contender story']},
   {heading:'Back Page',paragraphs:['Trades and moves']},
   {heading:'Next Week',paragraphs:['Next week preview']}
  ]}};
 assert.equal(inspectMajorRecapArchitecture(edition).length,2);
 assert.equal(restoreWeeklyPlayoffDesk(edition),true);
 assert.deepEqual(inspectMajorRecapArchitecture(edition),[]);
 assert.equal(edition.league_overview.sections.length,5);
 const race=edition.league_overview.sections[1].paragraphs.join(' ');
 assert.match(race,/first place/i);
 assert.match(race,/Fourth place/);
 assert.match(race,/Week 14 wildcard round/);
 assert.equal(restoreWeeklyPlayoffDesk(edition),false,'do not double-insert race desk');
 const next={...edition,week:11,league_overview:{sections:edition.league_overview.sections.filter((_,i)=>i!==1)}};
 assert.equal(restoreWeeklyPlayoffDesk(next),true);
 assert.notEqual(next.league_overview.sections[1].paragraphs.join(' '),race);
 assert.doesNotMatch(next.league_overview.sections[1].paragraphs.join(' '),/convenient collapse|borrow points/);
});

test('authorized initial production cutover is exact-site and exact-commit; regular weekly editions never deploy Netlify',()=>{
 const config=readFileSync(new URL('../netlify.toml',import.meta.url),'utf8');
 const release='Release FFL Inquirer GitHub-native reader cutover 2026-11-22';
 assert.ok(config.includes(release),'authorized one-time Inquirer reader release must be permitted');
 assert.match(config,/SITE_ID==='a516be3b-6c65-4f54-a9fb-23c5361bf3d2'/);
 assert.match(config,/e\.CONTEXT==='production'&&e\.BRANCH==='main'/);
 assert.ok(!config.includes('[functions."inquirer-publish-scheduled"]'),
  'ongoing newspaper publication must not schedule a Netlify deployment');
 const workflow=readFileSync(new URL('../.github/workflows/inquirer-github-native-publisher.yml',import.meta.url),'utf8');
 assert.match(workflow,/ref: inquirer-archive/);
 assert.match(workflow,/git push origin HEAD:inquirer-archive/);
 assert.match(workflow,/github\.ref == 'refs\/heads\/main' && \(github\.event_name == 'schedule' \|\| github\.event_name == 'workflow_dispatch' \|\| github\.event_name == 'push'\)/);
});

 test('a recent valuation transition uses genuine shorter same-model observations, never the prior model',async()=>{
 const {selectComparableMarketSnapshots}=await import('../scripts/publish-inquirer-github-native.mjs');
 const league='1316867686394769408';
 const make=(t,model,n)=>({league,t,fingerprint:'f'+n,valuation_model:model,valuation_contract:'contract-'+model,rows:Array.from({length:100},(_,i)=>({id:String(i+1),value:100+i})),teams:Array.from({length:32},(_,i)=>({id:String(i+1),value:1000+i}))});
 const snaps=[make('2026-11-14T00:00:00Z','old',1),make('2026-11-21T03:52:00Z','old',2),make('2026-11-21T04:35:00Z','new',3),make('2026-11-23T20:36:00Z','new',4),make('2026-11-25T00:00:00Z','new',5)];
 const items=snaps.map((s,i)=>({t:s.t,path:'value-history/snapshots/2026/11/'+i+'.json',fingerprint:s.fingerprint,valuation_model:s.valuation_model,valuation_contract:s.valuation_contract}));
 const read=async row=>snaps.find(s=>s.t===row.t);
 const result=await selectComparableMarketSnapshots({league_id:league,items},'2026-11-24T23:00:00Z',read);
 assert.equal(result.latest.t,snaps[3].t);assert.equal(result.baseline.t,snaps[2].t);assert.equal(result.period,'ERA');assert.ok(result.elapsedHours<168);
 const market=buildArchivedMarketContext(result);assert.equal(market.period,'ERA');assert.equal(market.teams.length,32);
 await assert.rejects(()=>selectComparableMarketSnapshots({league_id:league,items:items.filter((_,i)=>i!==2)},'2026-11-24T23:00:00Z',read),/No second comparable/);
 const old=await selectComparableMarketSnapshots({league_id:league,items},'2026-11-21T04:00:00Z',read);
 assert.equal(old.period,'7D');assert.equal(old.baseline.t,snaps[0].t);
 });

 test('source retries recover rate limits and server errors but not permanent access restrictions',async()=>{
 const {fetchInquirerJson}=await import('../scripts/publish-inquirer-github-native.mjs');
 let calls=0;const statuses=[429,503,200];
 const read=async()=>{const status=statuses[calls++];return{status,ok:status===200,json:async()=>({verified:true})}};
 assert.deepEqual(await fetchInquirerJson('https://fixture.invalid/data',read,async()=>{}),{verified:true});assert.equal(calls,3);
 calls=0;await assert.rejects(()=>fetchInquirerJson('https://fixture.invalid/data',async()=>{calls++;return{status:403,ok:false}},async()=>{}),/403/);assert.equal(calls,1);
 });
 test('a due but unavailable week is not a successful publication',()=>{
 const source=readFileSync(new URL('../scripts/publish-inquirer-github-native.mjs',import.meta.url),'utf8');
 assert.match(source,/result\.state==='not-ready'&&Number\.isInteger\(result\.week\)\)process\.exitCode=3/);
 assert.match(source,/published:false,admitted:/);
 });

 test('unattended ledger advances Week 11 to Week 12 only after the clock advances; retry never skips a held issue',async()=>{
 const {inquirerPublicationPlan}=await import('../scripts/publish-inquirer-github-native.mjs');
 const index=weeks=>({schema_version:1,reports:weeks.map(week=>({season:2026,week}))});
 const plan=(current,weeks)=>inquirerPublicationPlan({season:2026,current,index:index(weeks)});
 assert.deepEqual(plan(12,[10]),{state:'due',season:2026,week:11,finalized_through:11,missing_weeks:1});
 assert.equal(plan(12,[10,11]).state,'up-to-date');
 assert.equal(plan(13,[10]).week,11,'a held Week 11 must be retried before Week 12');
 assert.deepEqual(plan(13,[10,11]),{state:'due',season:2026,week:12,finalized_through:12,missing_weeks:1});
 assert.equal(plan(13,[10,11,12]).state,'up-to-date');
 assert.throws(()=>plan(13,[10,12]),/Nonsequential/);
 assert.throws(()=>plan(13,[10,11,11]),/Nonsequential/);
 assert.throws(()=>plan(0,[10]),/clock/);
 assert.throws(()=>plan(NaN,[10]),/clock/);
 });
 test('scheduled publication reads the exact immutable predecessor and never overwrites a staged issue',()=>{
 const source=readFileSync(new URL('../scripts/publish-inquirer-github-native.mjs',import.meta.url),'utf8');
 assert.match(source,/read\(\(week===10\?'2026\/':'forward\/2026\/'\)\+'week-'/);
 assert.match(source,/fs\.writeFile\(path\.join\(archiveRoot,rel\),contents,\{flag:'wx'\}\)/);
 const workflow=readFileSync(new URL('../.github/workflows/inquirer-github-native-publisher.yml',import.meta.url),'utf8');
 assert.match(workflow,/cron: '19,49 \* \* \* \*'/);
 assert.match(workflow,/cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \|\| \(github\.event_name == 'push' && github\.ref != 'refs\/heads\/main'\) \}\}/);
 assert.match(workflow,/INQUIRER_VERIFY_LIVE_SITE: '1'/);
 assert.match(workflow,/node scripts\/verify-inquirer-published-readback\.mjs/);
 });

test('isolated copy-forward repair preserves factual sentences and refuses mixed failures',async()=>{
 const {repairIsolatedCopyForward}=await import('../scripts/publish-inquirer-github-native.mjs');
 const filler=Array.from({length:40},(_,i)=>'Independent context for the weekly fantasy standings '+i+'.').join(' ');
 const phrase='The weak starting return is fair game for the rival chat.';
 const factual='Against Tennessee Titans, Seattle Seahawks recorded 51.1 while Keaton Mitchell posted 0.0.';
 const team={team_name:'Seattle Seahawks',opponent_name:'Tennessee Titans',starter_details:[{name:'Keaton Mitchell'}],inquirer_article:{sections:[{kind:'management',paragraphs:[factual+' '+phrase+' '+filler]}]}};
 team.inquirer_article.paragraphs=team.inquirer_article.sections.flatMap(s=>s.paragraphs);
 const edition={teams:[team]},verdict={quality:{issues:[{id:'same-team-copy-forward',team:team.team_name,examples:[factual,phrase]}]},audit:{ok:true},independent:{ok:true},canonical:{ok:true},voiceIssues:[],standingsIssues:[],recapArchitectureIssues:[]};
 const before=structuredClone(edition);
 assert.equal(repairIsolatedCopyForward(edition,{...verdict,audit:{ok:false}}),false);
 assert.deepEqual(edition,before);
 assert.equal(repairIsolatedCopyForward(edition,verdict),true);
 assert(edition.teams[0].inquirer_article.paragraphs[0].includes(factual));
 assert(!edition.teams[0].inquirer_article.paragraphs[0].includes(phrase));
 assert.equal(repairIsolatedCopyForward(edition,verdict),false);
});

test('Week 12 preview archive is isolated from production and other previews',()=>{
 assert.equal(githubInquirerArchiveBranch({CONTEXT:'deploy-preview',REVIEW_ID:'661'}),'inquirer-preview-661');
 assert.equal(githubInquirerArchiveBranch({CONTEXT:'production',REVIEW_ID:'661'}),'inquirer-archive');
 assert.equal(githubInquirerArchiveBranch({CONTEXT:'branch-deploy',REVIEW_ID:'661'}),'inquirer-archive');
 assert.equal(githubInquirerArchiveBranch({CONTEXT:'deploy-preview',REVIEW_ID:'660'}),'inquirer-archive');
});

test('future weeks can repair varied isolated editorial echoes without changing named or numeric facts',async()=>{
 const {repairIsolatedCopyForward}=await import('../scripts/publish-inquirer-github-native.mjs');
 const phrase='The excuses have become considerably more entertaining than the weekly discussion.';
 const second='The familiar argument has worn out its welcome in the group chat.';
 const fact='Against Tennessee Titans, Seattle Seahawks recorded 51.1 while Keaton Mitchell posted 0.0.';
 const filler=Array.from({length:40},(_,i)=>'Independent context for the weekly fantasy standings '+i+'.').join(' ');
 const team={team_name:'Seattle Seahawks',opponent_name:'Tennessee Titans',starter_details:[{name:'Keaton Mitchell'}],inquirer_article:{sections:[{kind:'management',paragraphs:[fact+' '+phrase+' '+second+' '+filler]}]}};
 const edition={week:13,teams:[team]},verdict={quality:{issues:[{id:'same-team-copy-forward',team:team.team_name,examples:[fact,phrase,second]}]},audit:{ok:true},independent:{ok:true},canonical:{ok:true},voiceIssues:[],standingsIssues:[],recapArchitectureIssues:[]};
 const alternate=structuredClone(edition);
 assert.equal(repairIsolatedCopyForward(alternate,verdict,{skip:1}),true);
 assert(alternate.teams[0].inquirer_article.paragraphs[0].includes(phrase));
 assert(!alternate.teams[0].inquirer_article.paragraphs[0].includes(second));
 assert(alternate.teams[0].inquirer_article.paragraphs[0].includes(fact));
 assert.equal(repairIsolatedCopyForward(edition,verdict),true);
 assert(!edition.teams[0].inquirer_article.paragraphs[0].includes(phrase));
 assert(edition.teams[0].inquirer_article.paragraphs[0].includes(fact));
});

test('historical editorial echo repair accepts only one complete nonfactual sentence and preserves the full admission gate',async()=>{
 const {repairIsolatedCopyForward}=await import('../scripts/publish-inquirer-github-native.mjs');
 const phrase='The verdict was loud, conditional, and unlikely to survive the next inconvenient box score.';
 const factual='Against Tennessee Titans, Seattle Seahawks recorded 51.1 while Keaton Mitchell posted 0.0.';
 const filler=Array.from({length:40},(_,i)=>'Independent context for the weekly fantasy standings '+i+'.').join(' ');
 const team={team_name:'Seattle Seahawks',opponent_name:'Tennessee Titans',starter_details:[{name:'Keaton Mitchell'}],inquirer_article:{sections:[{kind:'outlook',paragraphs:[factual+' '+phrase+' '+filler]}]}};
 const edition={week:13,teams:[team]};
 const issue={id:'prior-week-prose-reuse',team:team.team_name,count:1,excerpt:'the verdict was loud conditional and unlikely to survive the next inconvenient box score'};
 const verdict={quality:{issues:[issue]},audit:{ok:true},independent:{ok:true},canonical:{ok:true},voiceIssues:[],standingsIssues:[],recapArchitectureIssues:[]};
 for(const altered of [{...issue,count:2},{...issue,excerpt:issue.excerpt.slice(0,-6)},{...issue,excerpt:'x'.repeat(150)},{...issue,excerpt:'against tennessee titans seattle seahawks recorded 51 1 while keaton mitchell posted 0 0'}]){
  const copy=structuredClone(edition);
  assert.equal(repairIsolatedCopyForward(copy,{...verdict,quality:{issues:[altered]}}),false);
  assert.deepEqual(copy,edition);
 }
 assert.equal(repairIsolatedCopyForward(structuredClone(edition),{...verdict,independent:{ok:false}}),false);
 assert.equal(repairIsolatedCopyForward(edition,verdict),true);
 assert(edition.teams[0].inquirer_article.paragraphs[0].includes(factual));
 assert(!edition.teams[0].inquirer_article.paragraphs[0].includes(phrase));
 assert.equal(repairIsolatedCopyForward(edition,verdict),false);
});

test('bundled preview context survives missing serverless runtime build variables',()=>{
 assert.equal(githubInquirerArchiveBranch({},true),'inquirer-preview-661');
 assert.equal(githubInquirerArchiveBranch({},false),'inquirer-archive');
 assert.equal(githubInquirerArchiveBranch({CONTEXT:'production'},false),'inquirer-archive');
 const build=readFileSync(new URL('../scripts/build-public-site.mjs',import.meta.url),'utf8');
 assert.match(build,/process\.env\.SITE_ID==='a516be3b-6c65-4f54-a9fb-23c5361bf3d2'&&process\.env\.CONTEXT==='deploy-preview'&&String\(process\.env\.REVIEW_ID\)==='661'/);
 assert.match(build,/writeFileSync\(new URL\('\.\.\/netlify\/functions\/lib\/inquirer-preview-build-context\.mjs'/);
});

test('scheduled editorial retries explore disjoint bounded candidate banks',async()=>{
 const {inquirerCandidateSalts}=await import('../scripts/publish-inquirer-github-native.mjs');
 const first=inquirerCandidateSalts();
 assert.deepEqual(first,[5,0,1,2,3,4,6,7,8,9,10,11,12,13,14,15]);
 const seen=new Set();
 for(let bank=0;bank<64;bank++)for(const salt of inquirerCandidateSalts(bank)){
  assert(!seen.has(salt));seen.add(salt);
 }
 assert.equal(seen.size,1024);
 assert.throws(()=>inquirerCandidateSalts(-1));
 assert.throws(()=>inquirerCandidateSalts(64));
});

test('verified projections are attributed to the correct team, opponent and starter',()=>{
 const map=Object.fromEntries(rosters.map(r=>['player_'+r.roster_id,r.roster_id+20]));
 map.player_3=0;
 const input={league:{season:'2026',roster_positions:['RB','BN']},week:13,matchups:matchup(),history:[[13,matchup()]],nextMatchups:matchup(),rosters,users,players,previousEdition:{teams:[]}};
 const teams=buildSourceTeams({...input,projectionEvidence:{map,noScoring:['player_3']}});
 assert.equal(teams.length,32);
 assert(teams.every(t=>t.projection_coverage===1&&t.projection_source==='sleeper-weekly-player-projections'));
 assert.equal(teams[0].projected,21);
 assert.equal(teams[0].opponent_projected,22);
 assert.equal(teams[0].starter_details[0].projected,21);
 assert.equal(teams[2].projected,0);
 assert.equal(teams[2].starter_details[0].projected,null);
 assert.equal(teams[2].projection_no_published_scoring_count,1);
 const partial={...map};delete partial.player_1;
 const incomplete=buildSourceTeams({...input,projectionEvidence:{map:partial,noScoring:['player_3']}});
 assert.equal(incomplete[0].projected,null);
 assert.equal(incomplete[0].projection_coverage,0);
 assert.equal(incomplete[1].opponent_projected,null);
});

test('commissioner Week 14 schedule chooses tied first seeds without imposing points-for',async()=>{
 const {scheduledWildcardByePair}=await import('../netlify/functions/lib/inquirer-championship-context.mjs');
 const conferenceById=Object.fromEntries(rosters.map(r=>[String(r.roster_id),r.roster_id<=16?'AFC':'NFC']));
 const pairs=[[2,16],[5,9],[3,7],[27,29],[19,24],[18,22],[13,31],[12,26],[4,30],[8,28],[11,20],[10,17],[6,32],[14,23],[15,25],[1,21]];
 const rows=rosters.map(r=>{const i=pairs.findIndex(p=>p.includes(r.roster_id));return{roster_id:r.roster_id,matchup_id:i<0?null:i+1,points:0}});
 const regular=Object.fromEntries(rosters.map(r=>[String(r.roster_id),{record:{wins:6,losses:7,ties:0},points_for:900}]));
 regular['13']={record:{wins:13,losses:0,ties:0},points_for:1299};
 regular['31']={record:{wins:10,losses:3,ties:0},points_for:1286};
 regular['27']={record:{wins:10,losses:3,ties:0},points_for:1426};
 const inputs={rosters,conferenceById,wildcardMatchups:rows,regular};
 assert.deepEqual(scheduledWildcardByePair(inputs),['13','31']);
 assert.throws(()=>scheduledWildcardByePair({...inputs,wildcardMatchups:rows.slice(1)}),/coverage/);
 const wrong=structuredClone(rows);wrong.find(x=>x.roster_id===31).matchup_id=2;
 assert.throws(()=>scheduledWildcardByePair({...inputs,wildcardMatchups:wrong}),/championship schedule/);
 const additional=structuredClone(rows);additional.find(x=>x.roster_id===16).matchup_id=4;additional.find(x=>x.roster_id===29).matchup_id=1;
 assert.throws(()=>scheduledWildcardByePair({...inputs,wildcardMatchups:additional}),/bye pairing/);
 const finalized=rows.map(m=>({...m,points:m.matchup_id===7?0:100+Number(m.roster_id),players_points:{x:100}}));
 const {championshipContext}=await import('../netlify/functions/lib/inquirer-championship-context.mjs');
 const result=championshipContext({week:14,bracket:[],rosters,conferenceById,matchups:finalized,byePair:['13','31']});
 assert.equal(result.verifiedPairs.size,14);
 assert.equal(result.contexts['12'].made_playoffs,false);
 assert.equal(result.contexts['13'].bye_week_matchup,true);
 const invalid=structuredClone(regular);invalid['27'].record={wins:11,losses:2,ties:0};
 assert.throws(()=>scheduledWildcardByePair({...inputs,regular:invalid}),/conference-leading/);
});

test('historical manual wildcard and official three-round bracket exclude placement results',async()=>{
 const {championshipContext}=await import('../netlify/functions/lib/inquirer-championship-context.mjs');
 const conferenceById=Object.fromEntries(rosters.map(r=>[String(r.roster_id),r.roster_id<=16?'AFC':'NFC']));
 const byePair=['1','17'];
 const games=[[[1,17],[2,7],[3,6],[4,5],[18,23],[19,22],[20,21]],[[1,2],[3,4],[17,18],[19,20]],[[1,3],[17,19]],[[1,17]]];
 const rows=pairs=>pairs.flatMap(([a,b],i)=>[{roster_id:a,matchup_id:i+1,points:i===0&&pairs===games[0]?0:120,players_points:{a:120}},{roster_id:b,matchup_id:i+1,points:i===0&&pairs===games[0]?0:100,players_points:{b:100}}]);
 const wildcardMatchups=rows(games[0]);
 const bracket=games.slice(1).flatMap((round,i)=>round.map(([a,b])=>({r:i+1,t1:a,t2:b,w:a,l:b,...(i===1?{t1_from:{w:1},t2_from:{w:2}}:i===2?{p:1}:{})})));
 bracket.push({r:2,t1:2,t2:4,w:2,l:4,t1_from:{l:1},t2_from:{l:2}},{r:3,p:3,t1:3,t2:19,w:3,l:19});
 for(let week=14;week<=17;week++){
  const matchups=rows(games[week-14]);
  const result=championshipContext({week,bracket:week===14?[]:bracket,rosters,conferenceById,matchups,wildcardMatchups,byePair});
  assert.equal(Object.keys(result.contexts).length,32);assert.equal(result.verifiedPairs.size,[14,8,4,2][week-14]);assert.equal(result.contexts['8'].made_playoffs,false);assert.equal(result.contexts['7'].eliminated_week,14);
  if(week===14)for(const x of byePair){assert(result.contexts[x].alive);assert(result.contexts[x].advanced_this_week);assert(!result.contexts[x].eliminated)}
  if(week===17){assert.equal(result.champion,'1');assert.equal(result.runner,'17')}
 }
});

test('postseason projection totals retain independent roster coverage without consolation opponent data',()=>{
 const rows=matchup().map((m,i)=>({...m,matchup_id:i<2?1:null}));
 const championship={verifiedPairs:new Map([['1','2'],['2','1']]),contexts:Object.fromEntries(rosters.map(r=>[String(r.roster_id),{championship_matchup:r.roster_id<=2,bye_week_matchup:false,alive:false}]))};
 const map=Object.fromEntries(rosters.map(r=>['player_'+r.roster_id,10+r.roster_id]));
 const teams=buildSourceTeams({league:{roster_positions:['RB','BN']},week:17,matchups:rows,history:Array.from({length:13},(_,i)=>[i+1,matchup()]),rosters,users,players,championship,projectionEvidence:{map,noScoring:[]}});
 assert.equal(teams.length,32);
 assert.equal(teams[0].projected,11);assert.equal(teams[0].opponent_projected,12);
 assert.equal(teams[2].projected,13);assert.equal(teams[2].opponent_projected,null);assert.equal(teams[2].opponent_name,null);assert.equal(teams[2].won,null);
 assert.equal(teams[2].league_context.record.wins+teams[2].league_context.record.losses+teams[2].league_context.record.ties,13);
});

test('roster-only postseason column uses NFL production, not zeroed matchup scores or consolation opponents',async()=>{
 const {composePostseasonRosterColumn}=await import('../netlify/functions/lib/inquirer-postseason-roster-column.mjs');
 const team={roster_id:'9',team_name:'Houston Texans',manager_name:'Manager Nine',points:0,opponent_points:null,league_context:{record:{wins:7,losses:6,ties:0}},playoff_context:{championship_matchup:false,bye_week_matchup:false,eliminated:true,eliminated_week:14},
 postseason_roster_facts:[{id:'1',name:'Example Player',season_avg:13.2,season_games:14,recent_form:{series:[{week:15,points:18.4}]}}],
 value_history_week:{baseline_value:15000,value:15200,delta:200},inquirer_article:{headline:'Fictional loss',sections:INQUIRER_TEAM_DESKS.map(kind=>({kind,heading:'Heading '+kind,paragraphs:['Fictional loss to consolation opponent']}))}};
 const out=composePostseasonRosterColumn(team,{week:15});
 assert.equal(out.inquirer_article.sections.length,8);
 const prose=out.inquirer_article.paragraphs.join(' ');
 assert.match(prose,/18\.4 fantasy points/);assert.match(prose,/Week 14/);assert(!/consolation opponent|Fictional loss/.test(prose));
 assert(prose.split(/\s+/).length>=300);
 const bye=composePostseasonRosterColumn({...team,playoff_context:{championship_matchup:false,bye_week_matchup:true}},{week:14});
 assert.match(bye.inquirer_article.paragraphs.join(' '),/No\. 1 seed advances/);
 assert.equal(composePostseasonRosterColumn(team,{week:13}),team);
});

test('market depth repair never invents a postseason opponent',()=>{
 for(const week of [14,15,16,17]){
  const make=(id,p)=>({roster_id:String(id),team_name:'Team '+id,points:0,opponent_name:null,
   playoff_context:p,value_history_week:{baseline_value:12000,value:12100,delta:100},
   inquirer_article:{sections:[{kind:'value',paragraphs:['Market moved.']}]}});
  const teams=[make(1,{championship_matchup:false,bye_week_matchup:week===14}),make(2,{championship_matchup:false,bye_week_matchup:false})];
  const edition={week,teams};
  assert.equal(completeVerifiedMarketDesk(edition),2);
  for(const t of teams){
   const prose=t.inquirer_article.paragraphs.join(' ');
   assert.match(prose,/12,000/);
   assert.match(prose,/12,100/);
   assert.doesNotMatch(prose,/fantasy result against|the opponent|0\.0-point|undefined|null/);
   assert(prose.split(/\s+/).length>=25);
  }
  assert.equal(completeVerifiedMarketDesk(edition),0,'second pass leaves the completed desks unchanged');
 }
});
test('postseason roster articles retain all eight desks across every championship week',async()=>{
 const {composePostseasonRosterColumn}=await import('../netlify/functions/lib/inquirer-postseason-roster-column.mjs');
 for(const week of [14,15,16,17]){
  for(const roster of rosters){
   const id=roster.roster_id,bye=week===14&&id===1;
   const context={championship_matchup:false,bye_week_matchup:bye,eliminated:!bye&&id%2===0,eliminated_week:14};
   const team={roster_id:String(id),team_name:'Fantasy Team '+id,manager_name:'Manager '+id,
    points:0,opponent_points:null,playoff_context:context,league_context:{record:{wins:7,losses:6,ties:0}},
    postseason_roster_facts:[{id:'p'+id,name:'Player '+id,season_avg:11,season_games:week,recent_form:{series:[{week,points:12.4}]}}],
    value_history_week:{baseline_value:15000,value:15200,delta:200},
    inquirer_article:{headline:'Incorrect loss',sections:INQUIRER_TEAM_DESKS.map(kind=>({kind,heading:'Desk '+kind,paragraphs:['Incorrect loss to the opponent.']}))}};
   const out=composePostseasonRosterColumn(team,{week,salt:id});
   assert.deepEqual(out.inquirer_article.sections.map(s=>s.kind),INQUIRER_TEAM_DESKS);
   const prose=out.inquirer_article.paragraphs.join(' ');
   assert.match(prose,/12\.4 fantasy points/);
   assert.doesNotMatch(prose,/Incorrect loss|the opponent|0\.0-point|undefined|null/);
   assert(prose.split(/\s+/).length>=300,'Week '+week+' roster '+id+' falls below minimum article depth');
   assert.equal(out.inquirer_article.sections.find(s=>s.kind==='sentiment').paragraphs.length,2);
   if(bye)assert.match(prose,/No\. 1 seed advances/);
  }
 }
});

test('postseason recap excludes placement games and distinguishes bye advancement and the final',async()=>{
 const {composePostseasonRecap}=await import('../netlify/functions/lib/inquirer-postseason-roster-column.mjs');
 const {championshipContext}=await import('../netlify/functions/lib/inquirer-championship-context.mjs');
 const {inquirerWeekClassification}=await import('../netlify/functions/inquirer-reporters.mjs');
 const conferenceById=Object.fromEntries(rosters.map(r=>[String(r.roster_id),r.roster_id<=16?'AFC':'NFC']));
 const rounds=[[[1,17],[2,7],[3,6],[4,5],[18,23],[19,22],[20,21]],[[1,2],[3,4],[17,18],[19,20]],[[1,3],[17,19]],[[1,17]]];
 const rows=(pairs,bye=false)=>pairs.flatMap(([a,b],i)=>[{roster_id:a,matchup_id:i+1,points:bye&&i===0?0:120,players_points:{a:120}},{roster_id:b,matchup_id:i+1,points:bye&&i===0?0:100,players_points:{b:100}}]);
 const wildcardMatchups=rows(rounds[0],true);
 const bracket=rounds.slice(1).flatMap((round,i)=>round.map(([a,b])=>({r:i+1,t1:a,t2:b,w:a,l:b,...(i===1?{t1_from:{w:1},t2_from:{w:2}}:i===2?{p:1}:{})})));
 const original={sections:[{reporter:{id:'walter-mercer'},blocks:INQUIRER_RECAP_BEATS.map(kind=>({kind,heading:'Old '+kind,paragraphs:['A fictional consolation loss.']}))},...['walter-mercer','tess-delaney','mack-hollis','nora-voss'].map(id=>({reporter:{id},paragraphs:['A fictional consolation loss.']}))],hot_takes:[]};
 const history=Array.from({length:13},(_,i)=>[i+1,matchup()]);
 for(const week of [14,15,16,17]){
  const pairRows=rows(rounds[week-14],week===14),championship=championshipContext({week,bracket:week===14?[]:bracket,rosters,conferenceById,matchups:pairRows,wildcardMatchups,byePair:['1','17']});
  const fullRows=matchup().map(m=>({...m,...(pairRows.find(x=>x.roster_id===m.roster_id)||{matchup_id:100+Math.floor(m.roster_id/2),points:9999})}));
  const market={teams:rosters.map(r=>({team_id:String(r.roster_id),value:15000+r.roster_id,baseline_value:15000,delta:r.roster_id})),player_deltas:[]};
  const teams=buildSourceTeams({league:{roster_positions:['RB','BN']},week,matchups:fullRows,history,rosters,users,players,championship,market});
  for(const t of teams)t.postseason_roster_facts=[{name:'Player '+t.roster_id,recent_form:{series:[{week,points:14+Number(t.roster_id)}]}}];
  const classification=inquirerWeekClassification(week,2026);
  const recap=composePostseasonRecap(structuredClone(original),teams,{week,classification});
  assert.equal(recap.sections.length,5);
  assert.deepEqual(recap.sections[0].blocks.map(b=>b.kind),INQUIRER_RECAP_BEATS);
  assert.deepEqual(recap.sections[0].paragraphs,recap.sections[0].blocks.flatMap(b=>b.paragraphs));
  assert.deepEqual(inspectMajorRecapArchitecture({week,league_overview:recap}),[]);
  const prose=recap.paragraphs.join(' ');
  assert.doesNotMatch(prose,/9999|9,999|fictional consolation loss|undefined|null/);
  if(week===14)assert.match(prose,/conference No\. 1 seeds without an elimination game/);
  if(week===17){assert.match(prose,/Champion: Fantasy Team 1\. Runner-up: Fantasy Team 17\./);assert.match(prose,/no subsequent championship matchup/);}
 }
 assert.equal(composePostseasonRecap(original,[],{week:13,classification:inquirerWeekClassification(13,2026)}),original);
});

// Explicit opt-in: this runs the actual publisher, including strict editorial
// admission, against deterministic synthetic inputs in an OS temporary directory.
// It never accesses or writes a real archive or a network endpoint.
test('isolated full publisher simulation for Weeks 13 through 17',{skip:process.env.INQUIRER_SIMULATE_POSTSEASON!=='1'},async()=>{
 const {runGithubInquirerPublisher,LEAGUE_ID,inquirerPublicationPlan}=await import('../scripts/publish-inquirer-github-native.mjs');
 const {readFile}=await import('node:fs/promises');
 const root=await mkdtemp(path.join(tmpdir(),'inquirer-synthetic-postseason-'));
 const season=2026,positions=['QB','RB','WR','RB'];
 const ids=Array.from({length:32},(_,i)=>Array.from({length:4},(_,j)=>String(1000+i*4+j)));
 const clubs=Array.from({length:32},(_,i)=>({roster_id:i+1,owner_id:'sim'+(i+1),players:ids[i],settings:{wins:13,losses:13,division:Math.floor(i/4)+1}}));
 const cities=['Alder','Birch','Cedar','Dover','Elm','Fairview','Grove','Harbor','Ivy','Juniper','Kingsport','Lake','Maple','Northfield','Oak','Pine','Quartz','Ridge','Summit','Timber','Union','Vale','Willow','York','Zephyr','Ash','Brook','Cliff','Delta','Evergreen','Forest','Granite'];
 const simUsers=clubs.map((r,i)=>({user_id:r.owner_id,display_name:'Manager '+cities[i],metadata:{team_name:cities[i]+' Club'}}));
 const simPlayers=Object.fromEntries(ids.flatMap((group,i)=>group.map((id,j)=>[id,{full_name:['Alex','Blake','Casey','Drew'][j]+' '+cities[i],position:positions[j],team:'NYJ',age:23+(i+j)%8,years_exp:1+(i+j)%6}])));
 const league={season:String(season),roster_positions:['QB','RB','WR','BN'],scoring_settings:{rush_yd:.1,rec:1,rec_yd:.1,pass_yd:.04,pass_td:4},metadata:Object.fromEntries(Array.from({length:8},(_,i)=>['division_'+(i+1),(i<4?'AFC':'NFC')+' '+['North','South','East','West'][i%4]]))};
 const rounds=[[[1,17],[2,7],[3,6],[4,5],[18,23],[19,22],[20,21]],[[1,2],[3,4],[17,18],[19,20]],[[1,3],[17,19]],[[1,17]]];
 const bracket=rounds.slice(1).flatMap((round,i)=>round.map(([a,b])=>({r:i+1,t1:a,t2:b,w:a,l:b,...(i===1?{t1_from:{w:1},t2_from:{w:2}}:i===2?{p:1}:{})})));
 const stat=(week,i,j)=>{
  const n=25+(i*17+j*13+week*11)%80;
  return j===0?{pass_yd:180+n,pass_td:1+(i+week)%3,pass_att:35,pass_cmp:20+(i%8)}:j===2?{rec:3+(i+week)%7,rec_yd:n,rec_tgt:10}:{rush_yd:n,rush_att:9+(i+week)%15,rec:(i+j+week)%4,rec_yd:10+(i*3+week)%25};
 };
 const score=s=>Object.entries(league.scoring_settings).reduce((n,[k,v])=>n+(s[k]||0)*v,0);
 const weekly=w=>Object.fromEntries(ids.flatMap((group,i)=>group.map((id,j)=>[id,stat(w,i,j)])));
 const games=w=>{
  const stats=weekly(w),pairs=w<=13?Array.from({length:16},(_,i)=>[i*2+1,i*2+2]):rounds[w-14]||[];
  return clubs.map((r,i)=>{
   const pairIndex=pairs.findIndex(pair=>pair.includes(r.roster_id)),pair=pairs[pairIndex],isBye=w===14&&pairIndex===0;
   const playerPoints=Object.fromEntries(r.players.map(id=>[id,Number(score(stats[id]).toFixed(2))]));
   const starterPoints=r.players.slice(0,3).reduce((n,id)=>n+playerPoints[id],0);
   // Force the two conference leaders and simulated official bracket winners.
   // The fixture results are synthetic; NFL production remains independently scored.
   const points=isBye?0:w<=13?starterPoints+([1,17].includes(r.roster_id)?200:0):pair?Number((pair[0]===r.roster_id?150+pairIndex:95+pairIndex).toFixed(2)):starterPoints;
   return{roster_id:r.roster_id,matchup_id:pairIndex>=0?pairIndex+1:null,points,players:r.players,starters:r.players.slice(0,3),players_points:playerPoints};
  });
 };
 const stamp=w=>new Date(Date.UTC(2026,8,1+(w-1)*7)).toISOString();
 const snapshots=Array.from({length:19},(_,i)=>{
  const w=i+1,t=stamp(w),file='value-history/snapshots/2026/09/sim-'+w+'.json',fingerprint='sim-'+w;
  return{entry:{t,path:file,fingerprint,valuation_model:'synthetic-test-only',valuation_contract:'synthetic-test-only'},
   data:{league:LEAGUE_ID,t,fingerprint,valuation_model:'synthetic-test-only',valuation_contract:'synthetic-test-only',
    rows:Object.keys(simPlayers).map((id,j)=>({id,value:1000+j*11+w*((j%9)-4),pos:simPlayers[id].position})),
    teams:clubs.map((r,j)=>({id:String(r.roster_id),value:20000+j*307+w*((j%11)-5)*31,player_count:4}))}};
 });
 const index={schema_version:1,reports:[]},manifest={schema_version:1,season,entries:[]};
 const hash=raw=>createHash('sha256').update(raw).digest('hex');
 const fixture=w=>({available:true,published_locked:true,season,week:w,teams:clubs.map((r,i)=>({roster_id:String(r.roster_id),team_name:simUsers[i].metadata.team_name,manager_name:simUsers[i].display_name,inquirer_article:{headline:'Synthetic predecessor fixture '+w,sections:[],paragraphs:[]}})),league_overview:{headline:'Synthetic predecessor fixture '+w,sections:[]}});
 const put=async(w,forward)=>{
  const rel=(forward?'forward/':'')+'2026/week-'+String(w).padStart(2,'0')+'.json',raw=JSON.stringify(fixture(w));
  await writeFile(path.join(root,rel),raw);
  if(forward)index.reports.push({season,week:w,path:rel,sha256:hash(raw),team_count:32});
  else manifest.entries.push({week:w,path:rel,sha256:hash(raw)});
 };
 try{
  await mkdir(path.join(root,'2026'),{recursive:true});await mkdir(path.join(root,'forward/2026'),{recursive:true});
  for(let w=3;w<=9;w++)await put(w,false);
  await writeFile(path.join(root,'manifest.json'),JSON.stringify(manifest));
  for(let w=10;w<=12;w++)await put(w,true);
  const indexPath=path.join(root,'forward/index.json');
  await writeFile(indexPath,JSON.stringify(index));
  const results=[];
  let contiguous=true;
  for(let week=13;week<=17;week++){
   const fetcher=async url=>{
    const u=new URL(url),p=u.pathname;
    let body;
    if(p==='/v1/state/nfl')body={season:String(season),week:week+1};
    else if(p==='/v1/league/'+LEAGUE_ID)body=league;
    else if(p.endsWith('/rosters'))body=clubs;
    else if(p.endsWith('/users'))body=simUsers;
    else if(p==='/v1/players/nfl')body=simPlayers;
    else if(p.includes('/matchups/'))body=games(Number(p.split('/').at(-1)));
    else if(p.includes('/transactions/'))body=[];
    else if(p.includes('/winners_bracket'))body=bracket;
    else if(p.includes('/stats/nfl/regular/'))body=weekly(Number(p.split('/').at(-1)));
    else if(p.includes('/projections/nfl/'))body=weekly(Number(p.split('/').at(-1)));
    else if(p.endsWith('/scoreboard'))body={events:[{date:stamp(week)}]};
    else if(p.endsWith('/value-history/index.json'))body={league_id:LEAGUE_ID,items:snapshots.map(s=>s.entry)};
    else if(p.includes('/value-history/snapshots/'))body=snapshots.find(s=>p.endsWith(s.entry.path))?.data;
    if(body===undefined)throw Error('Synthetic publisher received an unexpected URL '+url);
    return new Response(JSON.stringify(body),{status:200});
   };
   const before=JSON.parse(await readFile(indexPath,'utf8'));
   let result;
   try{result=await runGithubInquirerPublisher({archiveRoot:root,fetcher,now:new Date(week>=14?Date.UTC(2026,11,17+(week-14)*7,11):Date.parse(stamp(week+1)))});}
   catch(error){result={state:'exception',reason:String(error?.stack||error)}}
   const after=JSON.parse(await readFile(indexPath,'utf8'));
   if(result.state==='completed'){
    assert.equal(result.week,week);
    assert.equal(after.reports.length,before.reports.length+1);
    assert.deepEqual(after.reports.slice(0,-1),before.reports);
    await verifyForwardPublicationLedger(after,root);
    const reader=async url=>{
     const rel='forward/'+url.split('/forward/').at(-1).split('?')[0];
     try{return new Response(await readFile(path.join(root,rel)),{status:200})}
     catch(e){if(e.code==='ENOENT')return new Response('',{status:404});throw e}
    };
    const publicEdition=await githubPublishedInquirerEdition(season,week,reader);
    assert.equal(publicEdition?.teams?.length,32);
    assert.equal(publicEdition?.week,week);
    const replay=await runGithubInquirerPublisher({archiveRoot:root,fetcher});
    assert.equal(replay.state,'up-to-date');
    assert.deepEqual(JSON.parse(await readFile(indexPath,'utf8')),after);
    index.reports=after.reports;
   }else{
    assert.deepEqual(after,before,'A held or failed candidate must leave the archive unchanged');
    contiguous=false;
    // Explicit diagnostic predecessor only: let later rounds reach the full
    // gate rather than hiding their defects behind the first held week.
    // This never counts as a passing publication or sequential acceptance.
    index.reports=before.reports;
    await put(week,true);
    await writeFile(indexPath,JSON.stringify(index));
   }
   results.push({week,state:result.state,stage:result.stage,reason:result.reason,issue_counts:result.issue_counts,contiguous});
   console.log('SYNTHETIC_POSTSEASON_WEEK '+JSON.stringify(results.at(-1)));
  }
  console.log('SYNTHETIC_POSTSEASON_RESULT '+JSON.stringify(results));
  assert.equal(inquirerPublicationPlan({season,current:18,index}).state,'up-to-date');
  assert(contiguous,'Strict publication simulations did not all pass: '+JSON.stringify(results));
 }finally{await rm(root,{recursive:true,force:true})}
});

test('owner-approved Week 12 cannot be regenerated or staged from altered bytes or a different predecessor ledger',async()=>{
 const {APPROVED_WEEK12_DIGEST,validateApprovedWeek12Bytes}=await import('../scripts/publish-inquirer-github-native.mjs');
 assert.equal(APPROVED_WEEK12_DIGEST,'6e3a01b348e2d2c3b43b705714e890cc5ec2618a193635a2b6df8a2a9e561b23');
 const previous=[10,11].map(week=>({season:2026,week,path:'forward/2026/week-'+week+'.json',sha256:'a'.repeat(64),team_count:32}));
 const approved={season:2026,week:12,path:'forward/2026/week-12.json',sha256:APPROVED_WEEK12_DIGEST,team_count:32};
 const production={schema_version:1,reports:previous};
 const preview={schema_version:1,reports:[...previous,approved]};
 assert.throws(()=>validateApprovedWeek12Bytes(Buffer.from('regenerated content'),preview,production),/digest or ledger mismatch/);
 const divergent=structuredClone(preview);divergent.reports[0].sha256='b'.repeat(64);
 assert.throws(()=>validateApprovedWeek12Bytes(Buffer.from('{}'),divergent,production),/predecessor ledger differs/);
 assert.throws(()=>validateApprovedWeek12Bytes(Buffer.from('{}'),preview,{schema_version:1,reports:[]}),/exact Week 10–11 predecessors/);
 const altered=structuredClone(preview);altered.reports[2].sha256=createHash('sha256').update('{}').digest('hex');
 assert.throws(()=>validateApprovedWeek12Bytes(Buffer.from('{}'),altered,production),/digest or ledger mismatch/);
});

test('2026 playoff publication holds until Thursday 06:00 Eastern and permits late recovery',async()=>{
 const {playoffPublicationDue}=await import('../scripts/publish-inquirer-github-native.mjs');
 for(const [week,gate] of [[14,'2026-12-17T11:00:00Z'],[15,'2026-12-24T11:00:00Z'],[16,'2026-12-31T11:00:00Z'],[17,'2027-01-07T11:00:00Z']]){
  const t=Date.parse(gate);
  assert.equal(playoffPublicationDue({season:2026,week,now:new Date(t-1)}),false);
  assert.equal(playoffPublicationDue({season:2026,week,now:new Date(t)}),true);
  assert.equal(playoffPublicationDue({season:2026,week,now:new Date(t+86400000)}),true);
 }
 assert.equal(playoffPublicationDue({season:2026,week:13,now:new Date('2026-12-01')}),true);
 assert.equal(playoffPublicationDue({season:2027,week:1,now:new Date('2027-09-01')}),true);
});
test('established official bracket supersedes zeroed or reversed wildcard points',async()=>{
 const {championshipContext}=await import('../netlify/functions/lib/inquirer-championship-context.mjs');
 const conferenceById=Object.fromEntries(rosters.map(r=>[String(r.roster_id),r.roster_id<=16?'AFC':'NFC']));
 const byePair=['1','17'];
 const wild=[[1,17],[2,7],[3,6],[4,5],[18,23],[19,22],[20,21]];
 const official=[[1,2],[3,4],[17,18],[19,20]];
 const rows=(pairs,zero=false)=>pairs.flatMap(([a,b],i)=>[{roster_id:a,matchup_id:i+1,points:zero?0:120,players_points:{a:120}},{roster_id:b,matchup_id:i+1,points:zero?0:100,players_points:{b:100}}]);
 const bracket=official.map(([a,b])=>({r:1,t1:a,t2:b,w:a,l:b}));
 const input={week:15,bracket,rosters,conferenceById,matchups:rows(official),wildcardMatchups:rows(wild,true),byePair};
 const result=championshipContext(input);
 assert.equal(result.verifiedPairs.size,8);
 assert.equal(result.contexts['7'].eliminated_week,14);
 assert.equal(result.contexts['2'].eliminated_week,15);
 // Real Sleeper returned official t1/t2 but null w/l despite final scoring.
 const blank=bracket.map(n=>({...n,w:null,l:null}));
 const fallback=championshipContext({...input,bracket:blank});
 assert.deepEqual(fallback,result);
 const tie=rows(official);tie[0].points=tie[1].points;
 assert.throws(()=>championshipContext({...input,bracket:blank,matchups:tie}),/winner not verified/);
 const partial=structuredClone(blank);partial[0].w=1;
 assert.throws(()=>championshipContext({...input,bracket:partial}),/Invalid official championship advancement/);
 const second=[[1,3],[17,19]];
 const past=[...blank,...second.map(([a,b])=>({r:2,t1:a,t2:b,w:null,l:null,t1_from:{w:1},t2_from:{w:2}}))];
 const next=championshipContext({...input,week:16,bracket:past,matchups:rows(second),completedRoundMatchups:{15:rows(official)}});
 assert.equal(next.contexts['1'].advanced_this_week,true);
 assert.equal(next.contexts['3'].eliminated_week,16);
 assert.throws(()=>championshipContext({...input,week:16,bracket:past,matchups:rows(second)}),/scoring not finalized/);
 const invalid=structuredClone(bracket);invalid[0].t2=8;invalid[0].l=8;
 assert.throws(()=>championshipContext({...input,bracket:invalid}),/official championship field/);
});


test('Week 15 reader correction fails closed on unrelated or altered edition identity',async()=>{
 const {correctWeek15ReaderEdition,WEEK15_SOURCE_SHA}=await import('../netlify/functions/lib/inquirer-week15-editorial-correction.mjs');
 for(const original of [null,{season:2027,week:15,editorial_revision:113,published_locked:true},{season:2026,week:14,editorial_revision:113,published_locked:true},{season:2026,week:15,editorial_revision:112,published_locked:true},{season:2026,week:15,editorial_revision:113,published_locked:false},{season:2026,week:15,editorial_revision:113,published_locked:true}]){
  assert.equal(correctWeek15ReaderEdition(original,WEEK15_SOURCE_SHA),original);
 }
 const original={season:2026,week:15,editorial_revision:113,published_locked:true};
 assert.equal(correctWeek15ReaderEdition(original,'0'.repeat(64)),original);
});
