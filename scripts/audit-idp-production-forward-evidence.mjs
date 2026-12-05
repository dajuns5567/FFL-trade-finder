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
vm.runInContext('const clamp25=(lo,x,hi)=>Math.max(lo,Math.min(hi,x));'+baseline,context);
const history=Object.fromEntries([2023,2024,2025].map(y=>[y,compact.stats[y]]));
assert.ok(Object.values(history).every(Boolean));
const qualify=(id,rs)=>({seasons:rs.samples,confidence:rs.confidence,qualifyingSeasons:rs.seasons});
const recent={},previousSupports={},prefix={},track={},names=id=>players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ');
const variants=['V102'];
const all=[],levelChanges={V102:[]};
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
   if(week===last)for(const variant of variants)levelChanges[variant].push({id,name:names(id),delta:metrics[variant].ppg-metrics.V102.ppg,base:metrics.V102.ppg,candidate:metrics[variant].ppg});

 }
}
const rebuilt=aggregateWeeks(prefix);let discrepancies=[];
for(const id of ids){
 const a=rebuilt[id],b=stored[id];
 if(!a||!b||a.gp!==b.gp||Number(a.def_snp||0)!==Number(b.def_snp||0)||Number(a.tm_def_snp||0)!==Number(b.tm_def_snp||0))discrepancies.push(id);
}
assert.equal(discrepancies.length,0,'archive reconstruction mismatch');
// A retrospective, strictly causal forecast diagnostic. No price model is
// modified. Compare pre-update and post-update valuation-weighted PPG against
// later actual qualified game scoring. Future outcomes never enter the inputs.
// Qualified-game horizon is not calendar time and omits missed/unqualified games.
const samples=[];
for(const [id,observations] of Object.entries(track)){
 const games=observations.filter((x,i)=>i===0||x.games>observations[i-1].games);
 for(let i=2;i<games.length;i++){
   const now=games[i],before=games[i-2];
   if(now.games<6||now.games-before.games!==2)continue;
   const old=before.metrics.V102.ppg,updated=now.metrics.V102.ppg;
   const recentRows=recent[id]||[];
   // Exact game-count parity required for indexing the qualified weekly rows.
   if(recentRows.length!==games.at(-1).games)continue;
   const validRole=xs=>xs.length===3&&xs.every(x=>Number.isFinite(x.snaps)&&Number.isFinite(x.team)&&x.team>0&&x.snaps>=0&&x.snaps<=x.team);
   const share=xs=>xs.reduce((a,x)=>a+x.snaps,0)/xs.reduce((a,x)=>a+x.team,0);
   const earlier=recentRows.slice(now.games-6,now.games-3),later=recentRows.slice(now.games-3,now.games);
   const roleDelta=validRole(earlier)&&validRole(later)?share(later)-share(earlier):null;
   const role=roleDelta==null?'unverified':roleDelta<=-.10?'declining':roleDelta>=.10?'growing':'maintained';
   for(const horizon of [1,2,3]){
     const future=recentRows.slice(now.games,now.games+horizon);
     if(future.length!==horizon||!future.every(x=>Number.isFinite(x.ppg)))continue;
     const outcome=future.reduce((a,x)=>a+x.ppg,0)/horizon;
     samples.push({id,week:now.week,games:now.games,horizon,role,roleDelta,old,updated,outcome,delta:updated-old});
   }
 }
}
const candidates={preUpdate:x=>x.old,fullUpdate:x=>x.updated,halfUpdate:x=>(x.old+x.updated)/2,quarterUpdate:x=>x.old+.25*(x.updated-x.old)};
const stats=rs=>({n:rs.length,players:new Set(rs.map(x=>x.id)).size,metrics:Object.fromEntries(Object.entries(candidates).map(([k,predict])=>[k,rs.length?{mae:rs.reduce((a,x)=>a+Math.abs(predict(x)-x.outcome),0)/rs.length,rmse:Math.sqrt(rs.reduce((a,x)=>a+(predict(x)-x.outcome)**2,0)/rs.length),bias:rs.reduce((a,x)=>a+predict(x)-x.outcome,0)/rs.length}:null]))});
const report={method:'causal two-qualified-game update, held-out subsequent actual qualified scoring; exploratory diagnostic, overlapping samples, no price changes',snapshot:manifest.generatedAt,transitions:all.length,cohorts:Object.fromEntries([1,2,3].map(h=>[h,Object.fromEntries([['all',x=>true],['negative1',x=>x.delta<=-1],['negative2',x=>x.delta<=-2],['negative1Maintained',x=>x.delta<=-1&&x.role==='maintained'],['negative1Declining',x=>x.delta<=-1&&x.role==='declining'],['positive1',x=>x.delta>=1],['positive1Maintained',x=>x.delta>=1&&x.role==='maintained']].map(([k,filter])=>[k,stats(samples.filter(x=>x.horizon===h&&filter(x)))]))])),limitations:['Only available qualified games, not future role availability or dynasty market prices.','Within-season overlapping holdouts are exploratory, not independent proof.','No Week 13+ outcome exists in this pinned archive; no inference about Turner after Week 12.']};
assert.ok(samples.length>0);
console.log(JSON.stringify(report,null,2));
