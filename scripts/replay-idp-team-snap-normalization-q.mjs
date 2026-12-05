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
// Q1: verified player participation ratio relative to last season, rather than
// per-game raw snap volume. Q2: retain the original minimum scoring gates but
// broaden the evidence ramp only for independently corroborated participation.
// All thresholds experimental; no named-player adjustment and no new prices.
alt=replace(alt,'const snapGain=priorRate>0?nowRate/priorRate-1:0;',`const rawSnapGain=priorRate>0?nowRate/priorRate-1:0;
  const priorTeam=Number(state.auditEvidence?.[id]?.priorTeamSnaps),verified=state.auditEvidence?.[id]?.priorVerified===true;
  const priorShare=priorTeam>=past&&past>0?past/priorTeam:0;
  const snapGain=verified&&priorShare>0?(snaps/team)/priorShare-1:rawSnapGain;`);
alt=replace(alt,'const scoringEvidence=clamp25(0,(ppgGain-3)/2,1);',`const scoringEvidence=clamp25(0,(ppgGain-3)/(state.variant==='Q2'&&verified&&snapGain>=.30?1:2),1);`);
alt=replace(alt,'function breakdownQty25(','function candidateBreakdownQty25(');
alt=alt.replaceAll('breakdownQty25(s,','candidateBreakdownQty25(s,');
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline+alt,context);
const history=Object.fromEntries([2023,2024,2025].map(y=>[y,compact.stats[y]]));
assert.ok(Object.values(history).every(Boolean));
const qualify=(id,rs)=>({seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons});
const oldWeekly=read('2025/weekly-stats.json'),priorRebuilt=aggregateWeeks(oldWeekly);
const priorVerified={};
for(const id of ids){
 const a=priorRebuilt[id],b=history[2025]?.[id];
 if(!a||!b)continue;
 const k=['gp','def_snp'];
 // Compact prior-year scoring rows omit team snaps. Require exact games and
 // player-snap parity with the reconstructed archive, plus valid team-snap
 // evidence for every weekly row contributing positive defensive snaps.
 const evidence=Object.values(oldWeekly).flatMap(w=>rows(w).filter(([key])=>String(key)===id).map(([,row])=>row)).filter(row=>Number(row.def_snp)>0);
 priorVerified[id]=k.every(key=>Number.isFinite(Number(a[key]))&&Number(a[key])===Number(b[key]))&&Number(b.def_snp)>0&&Number(a.tm_def_snp)>=Number(b.def_snp)&&evidence.length>0&&evidence.every(row=>Number.isFinite(Number(row.tm_def_snp))&&Number(row.tm_def_snp)>=Number(row.def_snp));
}
const recent={},previousSupports={},prefix={},track={},names=id=>players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ');
const variants=['V102','Q1','Q2'];
const all=[],levelChanges={Q1:[],Q2:[]};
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
   context.state.auditEvidence[id]={priorVerified:priorVerified[id]===true&&rs.samples.filter(x=>!x.currentSeason&&Number(x.games)>=8).sort((a,b)=>b.season-a.season)[0]?.season===2025,priorTeamSnaps:priorVerified[id]===true?Number(priorRebuilt[id].tm_def_snp):null,recent:(recent[id]||[]).slice(-3)};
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
   const priorOK=prevSample?.season===2025&&priorVerified[id]===true;
   // Only verified most-recent 2025 rows may enable the alternate measure.
   // Override candidate evidence for players whose chosen prior is earlier.
   const exposure={priorVerified:priorOK,priorSeason:prevSample?.season??null,priorGames:prevSample?.games??null,priorPpg:prevSample?.ppg??null,priorSnaps:Number(was?.def_snp??0),priorTeamSnaps:priorOK?Number(priorRebuilt[id].tm_def_snp):null,currentSnaps:Number(now?.def_snp??0),currentTeamSnaps:Number(now?.tm_def_snp??0),rawSnapGain:was&&prevSample?(Number(now.def_snp)/currentSample.games)/(Number(was.def_snp)/prevSample.games)-1:null,shareGain:priorOK?(Number(now.def_snp)/Number(now.tm_def_snp))/(Number(was.def_snp)/Number(priorRebuilt[id].tm_def_snp))-1:null};
   series.push({week,games:currentSample.games,actual:currentSample.ppg,exposure,recent:context.state.auditEvidence[id].recent,metrics});
   if(week===last)for(const variant of ['Q1','Q2'])levelChanges[variant].push({id,name:names(id),delta:metrics[variant].ppg-metrics.V102.ppg,base:metrics.V102.ppg,candidate:metrics[variant].ppg});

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
const report={type:'verified team-snap normalization Q research, weighted PPG only',verifiedPriorDenominators:Object.values(priorVerified).filter(Boolean).length,snapshot:manifest.generatedAt,verifiedCurrentIdps:ids.length,comparableIdps:Object.keys(track).length,transitions:all.length,summaries,controls,levelChanges:Object.fromEntries(Object.entries(levelChanges).map(([k,v])=>[k,{changed:v.filter(x=>Math.abs(x.delta)>1e-7).length,largest:v.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,12)}]))};
console.log(JSON.stringify(report,null,2));
