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
// T: independent opportunity evidence measures the additional observed
// scoring expected at the previous season's actual points per defensive snap.
// Use observed efficiency as a decomposition, not as invented production.
// Keep the original seasonal scoring, historical anchors, and 70% ceiling.
// Only alter the two existing support ramps for verified positive evidence.
alt=replace(alt,'const support=Math.min(snapEvidence,scoringEvidence,gamesEvidence);',`const rawSupport=Math.min(snapEvidence,scoringEvidence,gamesEvidence);
  const addedAtPriorEfficiency=Number(prior.ppg)*snapGain;
  // Separate opportunity-related scoring gain from improved per-snap
  // efficiency. A strong observed role may support the scoring ramp without
  // requiring the same improvement to count twice.
  const opportunityExplained=clamp25(0,addedAtPriorEfficiency/Math.max(.01,ppgGain),1);
  const observedEfficiency=Number(current.ppg)/nowRate;
  const priorEfficiency=Number(prior.ppg)/priorRate;
  const efficiencyRatio=priorEfficiency>0?observedEfficiency/priorEfficiency:0;
  const confirm=clamp25(0,(efficiencyRatio-.80)/.20,1);
  const roleStrength=clamp25(0,(snaps/team-.65)/.15,1);
  // T1 retains the original raw snap-growth ramp; T2 uses the existing
  // continuous snap gain with corroborating full-time opportunity.
  const scoreSupport=scoringEvidence+(1-scoringEvidence)*opportunityExplained*confirm*roleStrength;
  const snapSupport=snapEvidence+(1-snapEvidence)*opportunityExplained*confirm*roleStrength;
  const t2=Math.min(snapSupport,scoreSupport,gamesEvidence);
  // U: fade only the incremental T2 evidence as a player approaches
  // the original eligibility gates. Original V102 support remains intact.
  // This addresses a new cliff introduced by granting positive support
  // right up to an abrupt return to baseShare. No final price controls.
  const wide=state.variant==='U2';
  const fade=Math.min(
    clamp25(0,(ppgGain-3)/(wide?3:2),1),
    clamp25(0,(Number(current.ppg)-12)/2,1),
    clamp25(0,(Number(current.ppg)/Math.max(.01,Number(prior.ppg))-1.20)/(wide?.15:.10),1),
    clamp25(0,(snapGain-.15)/.10,1)
  );
  const support=state.variant==='T2'?t2:
    ['U1','U2'].includes(state.variant)?rawSupport+(t2-rawSupport)*fade:rawSupport;`);
alt=replace(alt,'function breakdownQty25(','function candidateBreakdownQty25(');
alt=alt.replaceAll('breakdownQty25(s,','candidateBreakdownQty25(s,');
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline+alt,context);
const history=Object.fromEntries([2023,2024,2025].map(y=>[y,compact.stats[y]]));
assert.ok(Object.values(history).every(Boolean));
const qualify=(id,rs)=>({seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons});
const recent={},previousSupports={},prefix={},track={},names=id=>players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ');
const variants=['V102','T2','U1','U2'];
const all=[],levelChanges={T2:[],U1:[],U2:[]};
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
   context.state.auditEvidence[id]={previous:(advanced?past:past.slice(0,-1)).slice(-3),recent:(recent[id]||[]).slice(-3)};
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
   const exposure={priorSeason:prevSample?.season??null,priorGames:prevSample?.games??null,priorPpg:prevSample?.ppg??null,currentSnaps:Number(now?.def_snp??0),currentTeamSnaps:Number(now?.tm_def_snp??0),seasonShare:Number(now?.def_snp)/Number(now?.tm_def_snp),recent:context.state.auditEvidence[id].recent,priorSupport:context.state.auditEvidence[id].previous};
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
assert.ok(levelChanges.T2.length>0&&Object.values(levelChanges).every(x=>x.length===levelChanges.T2.length),'final-week cohort missing');
const report={type:'continuous incremental opportunity support U research, weighted PPG only',snapshot:manifest.generatedAt,verifiedCurrentIdps:ids.length,comparableIdps:Object.keys(track).length,transitions:all.length,summaries,controls,levelChanges:Object.fromEntries(Object.entries(levelChanges).map(([k,v])=>[k,{changed:v.filter(x=>Math.abs(x.delta)>1e-7).length,largest:v.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,12)}]))};
// Export only historical evidence already available at each player's game count.
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(Object.fromEntries(Object.entries(track).map(([id,series])=>[id,Object.fromEntries(series.map(x=>[x.games,{previous:x.exposure.priorSupport,recent:x.recent}]))]))));
console.log(JSON.stringify(report,null,2));
