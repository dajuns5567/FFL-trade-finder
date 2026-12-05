// Research only: causal weekly replay of actual V101 scoring and two experimental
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
const s21=source('valuation-idp-v21.js'),s25=source('valuation-idp-v25-perf.js');
const take=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x,a);return s.slice(x,y)};
const context={state:{stats:{},league:{scoring_settings:manifest.currentLeagueScoringSettings},sleeperHistory:{}},scoring:{},auditEvidence:{}};
vm.createContext(context);
vm.runInContext(take(s21,'const clamp24=','function percentile24('),context);
const baseline=take(s25,'function breakdownQty25(','function historicalBenchmarkMetrics25(');
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,'expected one source match: '+a);return s.replace(a,b)};
let alt=replace(baseline,'function historyMetrics25(a,id)','function candidateMetrics25(a,id)');
alt=replace(alt,'if(!prior||currentGames<6||Number(current.ppg)<12)return baseShare;','if(!prior||currentGames<6)return baseShare;');
alt=replace(alt,'if(snaps/team<.65||snapGain<.15||ppgGain<3||Number(current.ppg)<1.20*Number(prior.ppg))','if(snapGain<.15||ppgGain<=0)');
alt=replace(alt,'const support=Math.min(snapEvidence,scoringEvidence,gamesEvidence);',`const ramp=(x,lo,hi)=>clamp25(0,(x-lo)/(hi-lo),1);
  const establishment=Math.min(snapEvidence,scoringEvidence,gamesEvidence,
   ramp(Number(current.ppg),11,12),ramp(snaps/team,.60,.65),
   ramp(Number(current.ppg)/Math.max(.01,Number(prior.ppg)),1.15,1.20));
  const evidence=state.auditEvidence?.[id],recent=evidence?.recent||[];
  const good=recent.length===3&&recent.every(x=>Number.isFinite(x.snaps)&&Number.isFinite(x.team)&&x.team>0&&x.snaps>=0&&x.snaps<=x.team&&Number.isFinite(x.ppg));
  const recentShare=good?recent.reduce((s,x)=>s+x.snaps,0)/recent.reduce((s,x)=>s+x.team,0):0;
  const recentPpg=good?recent.reduce((s,x)=>s+x.ppg,0)/3:0;
  // N1/N2: retain 90% of mean support from two prior qualified games at most.
  // No recursive retention, no season peak, and no invented snaps.
  const priorSupports=evidence?.previous||[];
  const priorSupport=priorSupports.length===2?(priorSupports[0]+priorSupports[1])/2:0;
  const retained=state.variant!=='smooth'&&good? .90*priorSupport*
   Math.min(ramp(recentShare,.60,.70),ramp(ppgGain,0,3),
    ramp(snaps/team,.60,.65),snapEvidence,gamesEvidence,
    state.variant==='N1'?ramp(recentPpg-Number(prior.ppg),0,3):1):0;
  const support=Math.max(establishment,retained);`);
alt=replace(alt,'function breakdownQty25(','function candidateBreakdownQty25(');
alt=alt.replaceAll('breakdownQty25(s,','candidateBreakdownQty25(s,');
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline+alt,context);
const history=Object.fromEntries([2023,2024,2025].map(y=>[y,compact.stats[y]]));
assert.ok(Object.values(history).every(Boolean));
const qualify=(id,rs)=>({seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons});
const recent={},previousSupports={},prefix={},track={},names=id=>players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ');
const variants=['V101','smooth','N1','N2'];
const all=[],levelChanges={N1:[],N2:[]};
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
   context.state.auditEvidence[id]={previous:(previousSupports[id]||[]).slice(-2),recent:(recent[id]||[]).slice(-3)};
   const currentSample=rs.samples.find(x=>x.currentSeason);
   const metric=m=>({ppg:m.ppg,support:m.verifiedRoleGrowthSupport,weight:m.currentSeasonWeight});
   const metrics={V101:metric(v)};
   for(const variant of variants.slice(1)){
     context.state.variant=variant;
     metrics[variant]=metric(context.candidateMetrics25(a,id));
   }
   const series=track[id]??=[],prior=series.at(-1);
   if(prior&&currentSample.games===prior.games+1){
     all.push({id,name:names(id),week,delta:Object.fromEntries(variants.map(k=>[k,metrics[k].ppg-prior.metrics[k].ppg])),before:prior.metrics,after:metrics});
   }
   if(!prior||currentSample.games>prior.games)(previousSupports[id]??=[]).push(v.verifiedRoleGrowthSupport||0);
   series.push({week,games:currentSample.games,actual:currentSample.ppg,recent:context.state.auditEvidence[id].recent,metrics});
   if(week===last)for(const variant of ['N1','N2'])levelChanges[variant].push({id,name:names(id),delta:metrics[variant].ppg-metrics.V101.ppg,base:metrics.V101.ppg,candidate:metrics[variant].ppg});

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
const report={type:'causal short-window role retention research, weighted PPG only',snapshot:manifest.generatedAt,verifiedCurrentIdps:ids.length,comparableIdps:Object.keys(track).length,transitions:all.length,summaries,controls,levelChanges:Object.fromEntries(Object.entries(levelChanges).map(([k,v])=>[k,{changed:v.filter(x=>Math.abs(x.delta)>1e-7).length,largest:v.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,12)}]))};
console.log(JSON.stringify(report,null,2));
