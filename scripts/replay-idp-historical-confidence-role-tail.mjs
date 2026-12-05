// Research only: isolate V101 scoring guard from weighting. Three candidate
// guard variants screen single-game tails. No runtime imports, publishing, consensus guesses or state writes.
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
alt=replace(alt,'function breakdownQty25(','function candidateBreakdownQty25(');
alt=alt.replaceAll('breakdownQty25(s,','candidateBreakdownQty25(s,');
alt=replace(alt,'const legacyPpg=samples.reduce((total,row)=>total+Number(row.ppg||0)*Number(row.assignedWeight||0),0)/coverage;',`const originalLegacyPpg=samples.reduce((total,row)=>total+Number(row.ppg||0)*Number(row.assignedWeight||0),0)/coverage;
 const variant=state.variant||'V101';
 const small=!!current&&historicalWeight>0&&currentGames<8;
 const fade=small?clamp25(0,(8-currentGames)/4,1):0;
 let legacyPpg=originalLegacyPpg;
 if(small&&variant!=='V101'){
  const assignedShare=Number(current.assignedWeight||0)/coverage;
  const boundedShare=Math.min(assignedShare,v75CurrentShare);
  const adjustedShare=assignedShare+(boundedShare-assignedShare)*fade;
  const historicalPpg=samples.filter(s=>s!==current).reduce((sum,s)=>sum+Number(s.ppg||0)*Number(s.assignedWeight||0),0)/historicalWeight;
  legacyPpg=adjustedShare*Number(current.ppg||0)+(1-adjustedShare)*historicalPpg;
 }
 let evidenceConfidence=clamp25(0,Number(a.confidence||0),1);
 // No-game veteran confidence uses the original preseason historical
 // weights for actual qualifying historical years, not the shrunken in-season bucket.
 if(variant!=='V101'&&state.sleeperHistory?.weightPlan?.mode==='in-season'&&samples.some(s=>!s.currentSeason&&Number(s.games)>=8)){
  const historical=samples.filter(s=>!s.currentSeason&&Number(s.games)>=8);
  const y=Number(state.sleeperHistory?.currentSeason);
  const histCoverage=historical.reduce((sum,s)=>sum+({1:.60,2:.30,3:.10}[y-Number(s.season)]||0),0);
  const n=historical.length,hc=n>=3?1:n===2?.74:n===1?.42:.20;
  const anchor=clamp25(.08,clamp25(.20,histCoverage,1)*(.66+.34*hc),1);
  if(variant==='L2'||variant==='L3'){
   const maturity=clamp25(0,currentGames/8,1);
   evidenceConfidence=anchor+(Math.max(anchor,evidenceConfidence)-anchor)*maturity;
  }
 }`);
alt=replace(alt,'confidence:clamp25(0,Number(a.confidence||0),1),coverage:1','confidence:evidenceConfidence,coverage:1');
// L3: independent established opportunity dampens marginal changes
// in the evidence weighting, never replacing actual current production.
// Preserve the existing minimum gate, 70% ceiling, and full-support endpoint.
// Concave support reduces double-counting the same seasonal scoring decline.
alt=replace(alt,'return baseShare+(sustainedRoleShare-baseShare)*support;',`const effective=state.variant==='L3'?Math.sqrt(support):support;
  const supportedShare=Math.min(.70,v75CurrentShare+.15*effective);
  return baseShare+(supportedShare-baseShare)*effective;`);
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline+alt,context);
const history=Object.fromEntries([2023,2024,2025].map(y=>[y,compact.stats[y]]));
assert.ok(Object.values(history).every(Boolean));
const qualify=(id,rs)=>({seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons});
const prefix={},track={},priorSupports={},names=id=>players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ');
const variants=['V101','L1','L2','L3'];
const all=[],firstGame=[];
for(let week=1;week<=last;week++){
 assert.equal(manifest.currentSeasonQualification.weekFinalityByWeek[week].complete,true);
 prefix[week]=weekly[week]||{};
 const current=aggregateWeeks(prefix);
 context.state.stats={...history,[year]:current};
 context.state.sleeperHistory={currentSeason:year,weightPlan:weightPlan(year,week,'in_season')};
 context.state.auditEvidence=priorSupports;
 for(const id of ids){
  const rs=context.realScore24(id,'idp');
  if(!rs.historicalSeasons)continue;
  const a=qualify(id,rs),v=context.historyMetrics25(a,id),series=track[id]??=[];
  const current=rs.samples.find(x=>x.currentSeason)||{games:0,ppg:null};
  const measure=m=>({confidence:m.confidence,ppg:m.ppg,uncapped:m.uncappedPpg,legacy:m.legacyPpg,guard:m.scoringGuardPpg,support:m.verifiedRoleGrowthSupport,weight:m.currentSeasonWeight});
  const metrics={V101:measure(v)};
  for(const variant of variants.slice(1)){
    context.state.variant=variant;
    const m=context.candidateMetrics25(a,id);
    if(variant!=='L3'){assert.equal(m.currentSeasonWeight,v.currentSeasonWeight);assert.equal(m.uncappedPpg,v.uncappedPpg);}
    if(current.games>=8&&variant==='L1'){assert.equal(m.ppg,v.ppg);assert.equal(m.confidence,v.confidence);}
    assert.equal(m.verifiedRoleGrowthSupport,v.verifiedRoleGrowthSupport);
    metrics[variant]=measure(m);
  }
  const prior=series.at(-1),record={week,games:current.games,actual:current.ppg,metrics};
  if(prior&&prior.week===week-1&&current.games===prior.games+1){
    const delta=Object.fromEntries(variants.map(k=>[k,metrics[k].ppg-prior.metrics[k].ppg]));
    const row={id,name:names(id),week,delta,actualBefore:prior.actual,actualAfter:current.ppg,before:prior.metrics,after:metrics};all.push(row);if(prior.games===0)firstGame.push(row);
  }
  // Only count previous qualified games, never duplicate a bye week.
  if(!prior||current.games>prior.games)(priorSupports[id]??=[]).push(v.verifiedRoleGrowthSupport||0);
  series.push(record);
 }
}
const rebuilt=aggregateWeeks(prefix);
const discrepancies=ids.filter(id=>!rebuilt[id]||rebuilt[id].gp!==stored[id].gp||['def_snp','tm_def_snp'].some(k=>Number(rebuilt[id][k]||0)!==Number(stored[id][k]||0)));
assert.equal(discrepancies.length,0,'archive reconstruction mismatch');
const compactRow=x=>({name:x.name,id:x.id,week:x.week,delta:x.delta,actualBefore:x.actualBefore,actualAfter:x.actualAfter,before:x.before,after:x.after});
const summaries=Object.fromEntries(variants.map(k=>[k,{losses:Object.fromEntries([1,2,3,4].map(t=>[t,all.filter(x=>x.delta[k]<=-t).length])),gains:Object.fromEntries([1,2,3,4].map(t=>[t,all.filter(x=>x.delta[k]>=t).length])),worst:all.slice().sort((a,b)=>a.delta[k]-b.delta[k]).slice(0,5).map(x=>({id:x.id,name:x.name,week:x.week,delta:x.delta[k]}))}]));
const controls=Object.entries(track).filter(([id])=>/Dallas Turner|Greg Rousseau|Jacob Parrish|Chop Robinson|Elijah Ponder|Deonte Banks|Paulson Adebo|Micah Parsons|Myles Garrett|Devin Lloyd|Amani Hooker/i.test(names(id))).map(([id,series])=>({id,name:names(id),series:series.filter(x=>x.week>=9)}));
console.log(JSON.stringify({type:'historical-confidence and role-weight screen, not canonical value acceptance',snapshot:manifest.generatedAt,verifiedCurrentIdps:ids.length,comparableIdps:Object.keys(track).length,singleGameTransitions:all.length,firstGameTransitions:firstGame.length,summaries,controls,largestBaselineLosses:all.slice().sort((a,b)=>a.delta.V101-b.delta.V101).slice(0,8).map(compactRow)},null,2));
