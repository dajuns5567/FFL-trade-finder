// Research only: causal weekly replay of exact V102 scoring and two experimental
// support rules. No runtime imports, publishing, consensus guesses or state writes.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {aggregateWeeks,rows} from '../netlify/functions/ppr-scoring.mjs';
import {weightPlan} from '../netlify/functions/history-weights.mjs';
const root=process.argv[2]||'data/sleeper';
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const source=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const manifest=read('manifest.json'),compact=read('offense-history.json'),players=read('players.json');
assert.equal(manifest.currentSeason,2026);
assert.equal(compact.completedWeek,manifest.currentSeasonCompletedWeek);
assert.equal(manifest.currentSeasonQualification.fullWeekValuationGate,true);
const year=manifest.currentSeason,last=manifest.currentSeasonCompletedWeek;
const weekly=read(year+'/qualified-weekly-stats.json');
const stored=read(year+'/season-stats.json');
const idp=p=>[p?.position,...(p?.fantasy_positions||[])].some(v=>['DL','DE','DT','NT','EDGE','LB','ILB','MLB','OLB','DB','CB','S','SS','FS'].includes(String(v).toUpperCase()));
const ids=Object.keys(players).filter(id=>idp(players[id])&&Object.hasOwn(stored,id));
const s21=source('valuation-idp-v21.js'),s25=source('scripts/candidates/valuation-idp-v25-perf-l2.js');
const take=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x,a);return s.slice(x,y)};
const context={state:{stats:{},league:{scoring_settings:manifest.currentLeagueScoringSettings},sleeperHistory:{}},scoring:{},auditEvidence:{}};
vm.createContext(context);
vm.runInContext(take(s21,'const clamp24=','function percentile24('),context);
const baseline=take(s25,'function breakdownQty25(','function historicalBenchmarkMetrics25(');
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,'expected one source match: '+a);return s.replace(a,b)};
let alt=replace(baseline,'function historyMetrics25(a,id)','function candidateMetrics25(a,id)');
// R: use a short causal average of previously observed raw V102 support,
// only while independent verified participation and scoring improvement persist.
// No recursive retention or permanent floor; a sustained change rolls out.
// R1 treats establishment and decline symmetrically; R2 tests asymmetric
// recognition after established evidence only. Neither changes actual PPG.
alt=replace(alt,'const support=Math.min(snapEvidence,scoringEvidence,gamesEvidence);',`const rawSupport=Math.min(snapEvidence,scoringEvidence,gamesEvidence);
  const evidence=state.auditEvidence?.[id]||{};
  const previous=evidence.previous||[],recent=evidence.recent||[];
  const valid=recent.length===3&&recent.every(x=>Number.isFinite(x.snaps)&&Number.isFinite(x.team)&&x.team>0&&x.snaps>=0&&x.snaps<=x.team);
  const recentShare=valid?recent.reduce((a,x)=>a+x.snaps,0)/recent.reduce((a,x)=>a+x.team,0):0;
  const latestShare=valid?recent.at(-1).snaps/recent.at(-1).team:0;
  const roleConfirmation=valid?Math.min(clamp25(0,(recentShare-.60)/.10,1),clamp25(0,(latestShare-.50)/.15,1)):0;
  const mature=previous.length===3&&currentGames>=8;
  const average=mature?([rawSupport,...previous].reduce((a,b)=>a+b,0)/4):rawSupport;
  const established=mature&&previous.every(x=>x>=.50);
  const effective=state.variant==='R1'&&mature?average:state.variant==='R2'&&established?Math.max(rawSupport,average):rawSupport;
  // Role-loss evidence removes retention; current season scoring still
  // must pass the original gates. No invented or projected scoring.
  // S1: robust central estimate of established evidence (median of the
  // current and four previous raw supports). Only retain when the three
  // preceding game observations independently confirmed a breakout.
  // S2: additionally require the recent opportunity to remain comparable
  // to the preceding three games, not just exceed an absolute snap share.
  const previous4=evidence.previous4||[],six=evidence.recent6||[];
  const established5=previous4.length===4&&currentGames>=9&&previous4.slice(-3).every(x=>x>=.50);
  const median=established5?[rawSupport,...previous4].sort((a,b)=>a-b)[2]:rawSupport;
  const valid6=six.length===6&&six.every(x=>Number.isFinite(x.snaps)&&Number.isFinite(x.team)&&x.team>0&&x.snaps>=0&&x.snaps<=x.team);
  const share=xs=>xs.reduce((a,x)=>a+x.snaps,0)/xs.reduce((a,x)=>a+x.team,0);
  const earlier=valid6?share(six.slice(0,3)):0;
  const later=valid6?share(six.slice(-3)):0;
  const relativeConfirmation=earlier>0?clamp25(0,(later/earlier-.80)/.20,1):0;
  const robust=rawSupport+(Math.max(rawSupport,median)-rawSupport)*roleConfirmation*(state.variant==='S2'?relativeConfirmation:1);
  const support=['S1','S2'].includes(state.variant)?robust:rawSupport+(effective-rawSupport)*roleConfirmation;`);
alt=replace(alt,'function breakdownQty25(','function candidateBreakdownQty25(');
alt=alt.replaceAll('breakdownQty25(s,','candidateBreakdownQty25(s,');
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline+alt,context);
const history=Object.fromEntries([2023,2024,2025].map(y=>[y,compact.stats[y]]));
assert.ok(Object.values(history).every(Boolean));
const qualify=(id,rs)=>({seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons});
const recent={},previousSupports={},prefix={},track={},names=id=>players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ');
const variants=['V102','R2','S1','S2'];
const all=[],levelChanges={R2:[],S1:[],S2:[]};
for(let week=1;week<=last;week++){
 assert.equal(manifest.currentSeasonQualification.weekFinalityByWeek[week].complete,true);
 prefix[week]=weekly[week]||{};
 const current=aggregateWeeks(prefix);
 // Use canonical compact season rows for historical data. Current weekly
 // aggregates use the identical importer aggregation function.
 context.state.stats={...history,[year]:current};
 context.state.sleeperHistory={currentSeason:year,weightPlan:weightPlan(year,week,'in_season')};
 context.state.auditEvidence={};
 for(const [id,row] of rows(prefix[week])){
   if(!idp(players[id]))continue;
   const one=context.state.stats[year][id];
   context.state.stats[year][id]={...row,gp:1};
   const pts=context.scoreSeason24(id,year,1,'idp')?.points;
   context.state.stats[year][id]=one;
   (recent[id]??=[]).push({snaps:Number(row.def_snp),team:Number(row.tm_def_snp),ppg:pts});
 }
 for(const id of ids){
   const rs=context.realScore24(id,'idp');
   if(!rs.samples.some(x=>x.currentSeason)||!rs.historicalSeasons)continue;
   const a=qualify(id,rs);
   const v=context.historyMetrics25(a,id);
   const lastObservation=track[id]?.at(-1);
   const advanced=!lastObservation||rs.samples.find(x=>x.currentSeason).games>lastObservation.games;
   const past=(previousSupports[id]||[]);
   // A bye or nonqualifying week must not shift the evidence window.
   context.state.auditEvidence[id]={previous:(advanced?past:past.slice(0,-1)).slice(-3),recent:(recent[id]||[]).slice(-3),previous4:(advanced?past:past.slice(0,-1)).slice(-4),recent6:(recent[id]||[]).slice(-6)};
   const currentSample=rs.samples.find(x=>x.currentSeason);
   const metric=m=>({ppg:m.ppg,support:m.verifiedRoleGrowthSupport,weight:m.currentSeasonWeight});
   const metrics={V102:metric(v)};
   for(const variant of variants.slice(1)){
     context.state.variant=variant;
     metrics[variant]=metric(context.candidateMetrics25(a,id));
   }
   const series=track[id]??=[],prior=series.at(-1);
   if(prior&&currentSample.games===prior.games+1){
     all.push({id,name:names(id),week,delta:Object.fromEntries(variants.map(k=>[k,metrics[k].ppg-prior.metrics[k].ppg])),before:prior.metrics,after:metrics});
   }
   if(!prior||currentSample.games>prior.games)(previousSupports[id]??=[]).push(v.verifiedRoleGrowthSupport||0);
   const prevSample=rs.samples.filter(x=>!x.currentSeason&&Number(x.games)>=8).sort((a,b)=>b.season-a.season)[0];
   const now=current[id],was=prevSample?history[prevSample.season]?.[id]:null;
   const exposure={priorSeason:prevSample?.season??null,priorGames:prevSample?.games??null,priorPpg:prevSample?.ppg??null,currentSnaps:Number(now?.def_snp??0),currentTeamSnaps:Number(now?.tm_def_snp??0),seasonShare:Number(now?.def_snp)/Number(now?.tm_def_snp),recent:context.state.auditEvidence[id].recent,priorSupport:context.state.auditEvidence[id].previous,previous4:context.state.auditEvidence[id].previous4,recent6:context.state.auditEvidence[id].recent6};
   series.push({week,games:currentSample.games,actual:currentSample.ppg,exposure,recent:context.state.auditEvidence[id].recent,metrics});
   if(week===last)for(const variant of variants.slice(1))levelChanges[variant].push({id,name:names(id),delta:metrics[variant].ppg-metrics.V102.ppg,base:metrics.V102.ppg,candidate:metrics[variant].ppg});

 }
}
const rebuilt=aggregateWeeks(prefix);let discrepancies=[];
for(const id of ids){
 const a=rebuilt[id],b=stored[id];
 if(!a||!b||a.gp!==b.gp||Number(a.def_snp||0)!==Number(b.def_snp||0)||Number(a.tm_def_snp||0)!==Number(b.tm_def_snp||0))discrepancies.push(id);
}
assert.equal(discrepancies.length,0,'archive reconstruction mismatch');
const controls=Object.entries(track).filter(([id])=>/Dallas Turner|Greg Rousseau|Jacob Parrish|Chop Robinson|Elijah Ponder|Deonte Banks|Amani Hooker|Devin Lloyd/i.test(names(id))).map(([id,series])=>({id,name:names(id),series:series.filter(x=>x.week>=8)}));
const summaries=Object.fromEntries(variants.map(k=>[k,{losses:Object.fromEntries([1,2,3,4].map(t=>[t,all.filter(x=>x.delta[k]<=-t).length])),gains:Object.fromEntries([1,2,3,4].map(t=>[t,all.filter(x=>x.delta[k]>=t).length])),worst:all.slice().sort((a,b)=>a.delta[k]-b.delta[k]).slice(0,5).map(x=>({id:x.id,name:x.name,week:x.week,delta:x.delta[k]}))}]));
assert.ok(levelChanges.R2.length>0&&Object.values(levelChanges).every(x=>x.length===levelChanges.R2.length),'final-week cohort missing');
const report={type:'causal robust role evidence S research, weighted PPG only',snapshot:manifest.generatedAt,verifiedCurrentIdps:ids.length,comparableIdps:Object.keys(track).length,transitions:all.length,summaries,controls,levelChanges:Object.fromEntries(Object.entries(levelChanges).map(([k,v])=>[k,{changed:v.filter(x=>Math.abs(x.delta)>1e-7).length,largest:v.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,12)}]))};
// Export only historical evidence already available at each player's game count.
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(Object.fromEntries(Object.entries(track).map(([id,series])=>[id,Object.fromEntries(series.map(x=>[x.games,{previous:x.exposure.priorSupport,recent:x.recent,previous4:x.exposure.previous4,recent6:x.exposure.recent6}]))]))));
console.log(JSON.stringify(report,null,2));
