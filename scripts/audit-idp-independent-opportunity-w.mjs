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

// W candidates retain the actual seasonal scoring and all confidence/legacy
// safeguards, changing only the evidence that justifies extra current share.
// The scoring outcome is counted in the weighted production itself rather
// than being required to certify opportunity twice. No price targets.
let candidate=replace(baseline,'function historyMetrics25(a,id)','function candidateMetrics25(a,id)');
candidate=replace(candidate,'if(!prior||currentGames<6||Number(current.ppg)<12)return baseShare;','if(!prior||currentGames<6)return baseShare;');
candidate=replace(candidate,'if(snaps/team<.65||snapGain<.15||ppgGain<3||Number(current.ppg)<1.20*Number(prior.ppg))','if(snaps/team<.65||snapGain<.15||ppgGain<=0)');
candidate=replace(candidate,'const support=Math.min(snapEvidence,scoringEvidence,gamesEvidence);',`const opportunity=Math.min(snapEvidence,gamesEvidence);
  const observed=clamp25(0,ppgGain/Math.max(2,.20*Number(prior.ppg)),1);
  const role=clamp25(0,(snaps/team-.65)/.10,1);
  const independence=opportunity*observed*role;
  const baselineSupport=Number(current.ppg)>=12&&ppgGain>=3&&Number(current.ppg)>=1.20*Number(prior.ppg)?
    Math.min(snapEvidence,scoringEvidence,gamesEvidence):0;
  const alpha=Number(state.researchAlpha)||0;
  const support=(1-alpha)*baselineSupport+alpha*independence;`);
candidate=replace(candidate,'function breakdownQty25(','function candidateBreakdownQty25(').replaceAll('breakdownQty25(s,','candidateBreakdownQty25(s,');
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline+candidate,context);
const alphas=[.25,.50,.75,1];


// Historical archive may not contain the full three-season lookback for
// earlier years; do not manufacture absent years or infer team snaps.
// Current league scoring is held fixed throughout. The target is the
// next season's actual observed qualifying PPG, not a dynasty price.
const histories=compact.stats;
const samples=[],coverage=[];
const variants={V102:x=>x.updated,...Object.fromEntries(alphas.map(a=>['W'+a,x=>x.candidates['W'+a]]))};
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
   const input={seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons};
   const m=context.historyMetrics25(input,id);
   context.state.researchAlpha=0;
   assert.ok(Math.abs(context.candidateMetrics25(input,id).ppg-m.ppg)<1e-8,'zero-alpha baseline parity failed');
   const candidates={};
   for(const alpha of alphas){
     context.state.researchAlpha=alpha;
     candidates['W'+alpha]=context.candidateMetrics25(input,id).ppg;
   }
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
   samples.push({id,year,week,games:now.games,role,old:before.ppg,updated:m.ppg,delta:m.ppg-before.ppg,outcome:nextScores[id].ppg,targetGames:nextScores[id].games,candidates,affected:Object.values(candidates).some(x=>Math.abs(x-m.ppg)>1e-8)});
  }
 }
 coverage.push({year,nextYear,targetCompletedWeek:nextYear===2026?12:18,priorYears:Object.keys(prior),comparableArchiveRows:candidateIds.length,gamesAndSnapsParity:exact.length,scoringParity:verified.length,eligibleTransitions:eligible,missingNextSeasonEightGames:missingNext,observed:eligible-missingNext});
}
// Use one observation per player, at the latest available cutoff in the
// historical Weeks 6-12 window. This avoids treating repeated observations
// of the same next-season outcome as independent calibration targets.
const unique=(year)=>Array.from(new Map(samples.filter(x=>x.year===year).map(x=>[x.id,x])).values());
const train=unique(2024),test=unique(2025);
const impacted=xs=>xs.filter(x=>x.affected);
const trainAffected=impacted(train),testAffected=impacted(test);
const training=summarize(trainAffected),holdout=summarize(testAffected);
const eligible=trainAffected.length>=20&&testAffected.length>=10;
const selected=eligible?Object.keys(variants).sort((a,b)=>training.metrics[a].mae-training.metrics[b].mae)[0]:null;
const report={method:'W independent opportunity evidence; exact V102 alpha=0 parity, latest observation per player, 2024 calibration and separate 2025 season holdout; no price changes',coverage,trainAll:summarize(train),trainAffected:training,holdoutAll:summarize(test),holdoutAffected:holdout,eligible,selected,selectedHoldout:selected?holdout.metrics[selected]:null,baselineHoldout:holdout.metrics.V102,limits:['Calibration uses only 2024 outcomes; 2025 holdout outcomes end at 2026 Week 12.','Affected subset requires verified role inputs, exact games/snaps/scoring reconciliation and eight outcome games.','Same players can occur in both seasons; separate-year holdout is not independent career sampling.','Thresholds and blend fractions are experimental, no market price fit.','Missing future availability and incomplete historical lookbacks limit inference.','Do not select a model from the holdout or publish on this evidence alone.']};
assert.ok(train.length>0&&test.length>0);
console.log(JSON.stringify(report,null,2));
