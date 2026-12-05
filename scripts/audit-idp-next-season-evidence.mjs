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
const idp=p=>[p?.position,...(p?.fantasy_positions||[])].some(v=>['DL','DE','DT','NT','EDGE','LB','ILB','MLB','OLB','DB','CB','S','SS','FS'].includes(String(v).toUpperCase()));
const ids=Object.keys(players).filter(id=>idp(players[id]));
const s21=source('valuation-idp-v21.js'),s25=source('scripts/candidates/valuation-idp-v25-perf-l2.js');
const take=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x,a);return s.slice(x,y)};
const context={state:{stats:{},league:{scoring_settings:manifest.currentLeagueScoringSettings},sleeperHistory:{}},scoring:{},auditEvidence:{}};
vm.createContext(context);
vm.runInContext(take(s21,'const clamp24=','function percentile24('),context);
const baseline=take(s25,'function breakdownQty25(','function historicalBenchmarkMetrics25(');
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,'expected one source match: '+a);return s.replace(a,b)};
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline,context);

// Historical archive may not contain the full three-season lookback for
// earlier years; do not manufacture absent years or infer team snaps.
// Current league scoring is held fixed throughout. The target is the
// next season's actual observed qualifying PPG, not a dynasty price.
const histories=compact.stats;
const samples=[],coverage=[];
const variants={unchanged:x=>x.old,full:x=>x.updated,half:x=>(x.old+x.updated)/2,quarter:x=>x.old+.25*(x.updated-x.old)};
const summarize=rs=>({n:rs.length,players:new Set(rs.map(x=>x.id)).size,metrics:Object.fromEntries(Object.entries(variants).map(([k,predict])=>[k,rs.length?{mae:rs.reduce((a,x)=>a+Math.abs(predict(x)-x.outcome),0)/rs.length,rmse:Math.sqrt(rs.reduce((a,x)=>a+(predict(x)-x.outcome)**2,0)/rs.length),bias:rs.reduce((a,x)=>a+predict(x)-x.outcome,0)/rs.length}:null]))});
for(const year of [2024,2025]){
 const weekly=read(year+'/weekly-stats.json'),full=aggregateWeeks(weekly),nextYear=year+1;
 const nextRows=nextYear===2026?read('2026/season-stats.json'):histories[nextYear];
 const prior=Object.fromEntries(Object.entries(histories).filter(([y])=>Number(y)<year&&Number(y)>=year-3));
 assert.ok(Object.keys(prior).length>0);
 const complete=histories[year];assert.ok(complete&&nextRows);
 const candidateIds=ids.filter(id=>full[id]&&complete[id]);
 const exact=candidateIds.filter(id=>['gp','def_snp'].every(k=>Number.isFinite(Number(full[id][k]))&&Number(full[id][k])===Number(complete[id][k])));
 const exactSet=new Set(exact);
 // Independently check scoring parity between reconstructed and compact
 // historical season rows using the identical live league-scoring function.
 context.state.sleeperHistory={currentSeason:year,weightPlan:weightPlan(year,18,'in_season')};
 context.state.stats={[year]:full};
 const points=Object.fromEntries(exact.map(id=>[id,context.scoreSeason24(id,year,1,'idp')?.points]));
 context.state.stats={[year]:complete};
 const verified=exact.filter(id=>Number.isFinite(points[id])&&Math.abs(points[id]-Number(context.scoreSeason24(id,year,1,'idp')?.points))<1e-6);
 const nextScores={};
 context.state.stats={[nextYear]:nextRows};context.state.sleeperHistory={currentSeason:nextYear,weightPlan:weightPlan(nextYear,nextYear===2026?12:18,'in_season')};
 for(const id of verified){const t=context.scoreSeason24(id,nextYear,1,'idp');if(t&&t.games>=8&&Number.isFinite(t.ppg))nextScores[id]=t;}
 const recent={},track={},prefix={};let eligible=0,missingNext=0;
 for(let week=1;week<=12;week++){
  prefix[week]=weekly[week]||{};
  const current=aggregateWeeks(prefix);
  context.state.stats={...prior,[year]:current};context.state.sleeperHistory={currentSeason:year,weightPlan:weightPlan(year,week,'in_season')};
  for(const [id,row] of rows(prefix[week])){
   if(!exactSet.has(id))continue;
   (recent[id]??=[]).push({snaps:Number(row.def_snp),team:Number(row.tm_def_snp)});
  }
  for(const id of verified){
   const rs=context.realScore24(id,'idp'),now=rs.samples.find(x=>x.currentSeason);
   if(!now||!rs.historicalSeasons)continue;
   const series=track[id]??=[];
   if(series.length&&series.at(-1).games===now.games)continue;
   const m=context.historyMetrics25({seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons},id);
   const before=series.at(-2);
   series.push({games:now.games,ppg:m.ppg});
   if(!before||now.games<6||now.games-before.games!==2||week<6)continue;
   eligible++;
   if(!nextScores[id]){missingNext++;continue;}
   const valid=xs=>xs.length===3&&xs.every(x=>Number.isFinite(x.snaps)&&Number.isFinite(x.team)&&x.team>0&&x.snaps>=0&&x.snaps<=x.team);
   const share=xs=>xs.reduce((a,x)=>a+x.snaps,0)/xs.reduce((a,x)=>a+x.team,0);
   const e=(recent[id]||[]).slice(-6,-3),l=(recent[id]||[]).slice(-3);
   const deltaRole=valid(e)&&valid(l)?share(l)-share(e):null;
   const role=deltaRole==null?'unverified':deltaRole<=-.10?'declining':deltaRole>=.10?'growing':'maintained';
   samples.push({id,year,week,games:now.games,role,old:before.ppg,updated:m.ppg,delta:m.ppg-before.ppg,outcome:nextScores[id].ppg,targetGames:nextScores[id].games});
  }
 }
 coverage.push({year,nextYear,targetCompletedWeek:nextYear===2026?12:18,priorYears:Object.keys(prior),comparableArchiveRows:candidateIds.length,gamesAndSnapsParity:exact.length,scoringParity:verified.length,eligibleTransitions:eligible,missingNextSeasonEightGames:missingNext,observed:eligible-missingNext});
}
const cohortDefs=[['all',x=>true],['negative1',x=>x.delta<=-1],['negative2',x=>x.delta<=-2],['negative1Maintained',x=>x.delta<=-1&&x.role==='maintained'],['negative1Declining',x=>x.delta<=-1&&x.role==='declining'],['positive1',x=>x.delta>=1],['positive1Maintained',x=>x.delta>=1&&x.role==='maintained']];
const results=Object.fromEntries(['combined',2024,2025].map(y=>[y,Object.fromEntries(cohortDefs.map(([k,filter])=>[k,summarize(samples.filter(x=>(y==='combined'||x.year===y)&&filter(x)))]))]));
assert.ok(samples.length>0,'no validated next-season outcomes');
console.log(JSON.stringify({method:'historical two-game V102 updates versus next-season observed regular-season PPG, fixed present league scoring, no future inputs or price changes',coverage,results,limitations:['2024/2025 lack full three-year prior lookbacks in this archive.','2026 target is partial through Week 12.','Eight-game outcome filter excludes non-returning, injured and low-availability players; missing outcomes explicitly counted.','Historical raw weekly game definitions and present qualified games differ; only exact historical aggregate game/snap/scoring parity admitted.','Current player-position metadata, overlapping updates, exploratory retrospective diagnostic; not proof of dynasty prices.']},null,2));
