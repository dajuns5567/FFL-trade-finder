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
alt=replace(alt,'const supportedBreakoutGuard=1.5+3*verifiedRoleGrowthSupport;',`// Experimental guard only: never alter current share or observed points.
 const past=state.auditEvidence?.[id]||[];
 const currentSupport=verifiedRoleGrowthSupport;
 let guardSupport=currentSupport;
 // Concave guard: less amplification from a marginal support decline.
 if(state.variant==='J1'&&currentSupport>0)guardSupport=Math.sqrt(currentSupport);
 // Causal one/two-game rolling guard. Apply only while the player still
 // meets the original V101 role/scoring gate; no support without current evidence.
 if(state.variant==='J2'&&currentSupport>0&&past.length)
  guardSupport=(currentSupport+past.at(-1))/2;
 if(state.variant==='J3'&&currentSupport>0&&past.length>=2)
  guardSupport=(currentSupport+past.at(-1)+past.at(-2))/3;
 const supportedBreakoutGuard=1.5+3*guardSupport;`);
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline+alt,context);
const history=Object.fromEntries([2023,2024,2025].map(y=>[y,compact.stats[y]]));
assert.ok(Object.values(history).every(Boolean));
const qualify=(id,rs)=>({seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons});
const prefix={},track={},priorSupports={},names=id=>players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ');
const variants=['V101','J1','J2','J3'];
const all=[];
for(let week=1;week<=last;week++){
 assert.equal(manifest.currentSeasonQualification.weekFinalityByWeek[week].complete,true);
 prefix[week]=weekly[week]||{};
 const current=aggregateWeeks(prefix);
 context.state.stats={...history,[year]:current};
 context.state.sleeperHistory={currentSeason:year,weightPlan:weightPlan(year,week,'in_season')};
 context.state.auditEvidence=priorSupports;
 for(const id of ids){
  const rs=context.realScore24(id,'idp');
  if(!rs.samples.some(x=>x.currentSeason)||!rs.historicalSeasons)continue;
  const a=qualify(id,rs),v=context.historyMetrics25(a,id),series=track[id]??=[];
  const current=rs.samples.find(x=>x.currentSeason);
  const measure=m=>({ppg:m.ppg,uncapped:m.uncappedPpg,legacy:m.legacyPpg,guard:m.scoringGuardPpg,support:m.verifiedRoleGrowthSupport,weight:m.currentSeasonWeight});
  const metrics={V101:measure(v)};
  for(const variant of variants.slice(1)){
    context.state.variant=variant;
    const m=context.candidateMetrics25(a,id);
    assert.equal(m.currentSeasonWeight,v.currentSeasonWeight);
    assert.equal(m.uncappedPpg,v.uncappedPpg);
    assert.equal(m.verifiedRoleGrowthSupport,v.verifiedRoleGrowthSupport);
    metrics[variant]=measure(m);
  }
  const prior=series.at(-1),record={week,games:current.games,actual:current.ppg,metrics};
  if(prior&&prior.week===week-1&&current.games===prior.games+1){
    const delta=Object.fromEntries(variants.map(k=>[k,metrics[k].ppg-prior.metrics[k].ppg]));
    all.push({id,name:names(id),week,delta,actualBefore:prior.actual,actualAfter:current.ppg,before:prior.metrics,after:metrics});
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
const controls=Object.entries(track).filter(([id])=>/Dallas Turner|Greg Rousseau|Jacob Parrish|Chop Robinson|Elijah Ponder|Deonte Banks|Paulson Adebo|Micah Parsons/i.test(names(id))).map(([id,series])=>({id,name:names(id),series:series.filter(x=>x.week>=9)}));
console.log(JSON.stringify({type:'guard-only PPG tail screen, not canonical value acceptance',snapshot:manifest.generatedAt,verifiedCurrentIdps:ids.length,comparableIdps:Object.keys(track).length,singleGameTransitions:all.length,summaries,controls,largestBaselineLosses:all.slice().sort((a,b)=>a.delta.V101-b.delta.V101).slice(0,8).map(compactRow)},null,2));
