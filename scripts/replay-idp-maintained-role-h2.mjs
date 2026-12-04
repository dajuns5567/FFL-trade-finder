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
  // H2: only a previous actual V101 breakout may earn limited retention.
  // Half of peak support at most, fading with recent production and role.
  const retained=state.auditRetention&&good? .5*evidence.peak*
   Math.min(ramp(recentShare,.60,.70),ramp(recentPpg-Number(prior.ppg),0,3),
    ramp(ppgGain,0,3),ramp(snaps/team,.60,.65),snapEvidence,gamesEvidence):0;
  const support=Math.max(establishment,retained);`);
alt=replace(alt,'function breakdownQty25(','function candidateBreakdownQty25(');
alt=alt.replaceAll('breakdownQty25(s,','candidateBreakdownQty25(s,');
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline+alt,context);
const history=Object.fromEntries([2023,2024,2025].map(y=>[y,compact.stats[y]]));
assert.ok(Object.values(history).every(Boolean));
const qualify=(id,rs)=>({seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons});
const recent={},peaks={},prefix={},track={},names=id=>players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ');
let transitions=0,baseMovement=0,smoothMovement=0,h2Movement=0;
const changed=new Set(),changes=[];
function same(a,b){return Math.abs(a-b)<1e-7}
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
   context.state.auditEvidence[id]={peak:peaks[id]||0,recent:(recent[id]||[]).slice(-3)};
   context.state.auditRetention=false;const smooth=context.candidateMetrics25(a,id);
   context.state.auditRetention=true;const h2=context.candidateMetrics25(a,id);
   peaks[id]=Math.max(peaks[id]||0,v.verifiedRoleGrowthSupport||0);
   const series=track[id]??=[];
   const previous=series.at(-1);
   if(previous&&previous.week===week-1){transitions++;baseMovement+=Math.abs(v.ppg-previous.v);smoothMovement+=Math.abs(smooth.ppg-previous.smooth);h2Movement+=Math.abs(h2.ppg-previous.h2)}
   if(!same(v.ppg,h2.ppg))changed.add(id);
   series.push({week,v:v.ppg,smooth:smooth.ppg,h2:h2.ppg,actual:rs.samples.find(x=>x.currentSeason).ppg,support:v.verifiedRoleGrowthSupport,h2Support:h2.verifiedRoleGrowthSupport,peak:peaks[id]});
   if(week===last)changes.push({id,name:names(id),v:v.ppg,smooth:smooth.ppg,h2:h2.ppg,delta:h2.ppg-v.ppg});
 }
}
const rebuilt=aggregateWeeks(prefix);let discrepancies=[];
for(const id of ids){
 const a=rebuilt[id],b=stored[id];
 if(!a||!b||a.gp!==b.gp||Number(a.def_snp||0)!==Number(b.def_snp||0)||Number(a.tm_def_snp||0)!==Number(b.tm_def_snp||0))discrepancies.push(id);
}
assert.equal(discrepancies.length,0,'archive reconstruction mismatch');
const controls=Object.entries(track).filter(([id])=>/Dallas Turner|Greg Rousseau|Jacob Parrish|Chop Robinson|Elijah Ponder/i.test(names(id))).map(([id,series])=>({id,name:names(id),series}));
const report={type:'weighted production research, not canonical trade values',snapshot:manifest.generatedAt,week:last,verifiedCurrentIdps:ids.length,comparableIdps:Object.keys(track).length,transitions,changedIdps:changed.size,baseMovement,smoothMovement,h2Movement,controls,largestIncreases:changes.sort((a,b)=>b.delta-a.delta).slice(0,15),largestDecreases:changes.sort((a,b)=>a.delta-b.delta).slice(0,15)};
console.log(JSON.stringify(report,null,2));
