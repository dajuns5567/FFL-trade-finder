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
// Offline construction of raw production observations from finalized data.
// No consensus or historical trade values are used. This is a research
// build; exact browser parity is required before wiring the importer.
const weekly=read('2026/qualified-weekly-stats.json'),year=Number(manifest.currentSeason),last=Number(manifest.currentSeasonCompletedWeek);
const take=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x,a);return s.slice(x,y)};
const s21=source('valuation-idp-v21.js'),s25=source('scripts/candidates/valuation-idp-v25-perf-l2.js');
const playerName=id=>players[id]?.full_name||String(id);
const groupPos=x=>{const p=players[String(x?.id)]||{},positions=[...(p.fantasy_positions||[]),p.position].map(v=>String(v||'').toUpperCase());return ['QB','RB','WR','TE'].find(k=>positions.includes(k))||'IDP';};
// Match the browser's actual default-scoring object, including insertion
// order: activeScoring24 spreads league overrides into these defaults.
// Different summation order can move an exactly tied PPG by one ULP,
// changing the empirical percentile even though all raw stats match.
const defaultDeclaration=source('index.html').match(/\bconst scoring=\{[^\r\n]+\};/g);
assert.equal(defaultDeclaration?.length,1,'canonical default scoring declaration');
const scoring=vm.runInNewContext(defaultDeclaration[0]+'scoring;');
const context={state:{stats:{},players,league:{scoring_settings:manifest.currentLeagueScoringSettings},sleeperHistory:{},consensusComposite:{}},scoring,playerName,groupPos};
vm.createContext(context);
vm.runInContext(take(s21,'const clamp24=','function percentile24('),context);
vm.runInContext(`const priorAudit25=id=>{
 const rs=realScore24(id,'idp');
 return {id,qualifyingSeasons:rs.seasons,historicalSeasons:rs.historicalSeasons,
 confidence:Number(rs.confidence.toFixed(3)),seasons:rs.samples};
};`+take(s25,'const clamp25=','// Dynasty development belongs'),context);
const history=Object.fromEntries(Object.entries(compact.stats).filter(([y])=>Number(y)!==year));
const observations={},prefixes={},scoresByWeek={},counts={},diagnostic={};
for(let week=1;week<=last;week++){
 assert.equal(manifest.currentSeasonQualification.weekFinalityByWeek[week].complete,true,'unfinalized prefix');
 prefixes[week]=weekly[week]||{};
 const current=aggregateWeeks(prefixes);
 context.state.stats={...history,[year]:current};
 context.state.sleeperHistory={currentSeason:year,completedWeek:week,weightPlan:weightPlan(year,week,'in_season')};
 const scores={};
 for(const id of Object.keys(current)){
   if(groupPos({id})!=='IDP'||!context.isIndividualIdp25(id))continue;
   const x=context.scoring25(id),games=Number(x.m?.currentSeasonGames)||0;
   if(!games||!Number.isFinite(x.value)||!Number.isFinite(x.m?.ppg)||x.m.ppg<=0||x.noQualifiedSleeperScoring)continue;
   scores[id]={games,score:x.value,ppg:x.m.ppg};
   if(id==='12712'){
     const d=context.distributions25(),near=xs=>xs.filter(v=>Math.abs(v-x.m.ppg)<1e-8);
     diagnostic[week]={score:x,raw:current[id],priorRows:Object.fromEntries(Object.entries(history).map(([y,rs])=>[y,rs[id]])),bench:{n:d.ppg.length,p50:d.p50,p99:d.p99,near:near(d.ppg),roleNear:near(d.rolePpg?.[x.role]||[]),roleN:d.rolePpg?.[x.role]?.length},player:players[id]};
   }
   const series=observations[id]??={};
   if(!Object.hasOwn(series,games))series[games]=x.value;
 }
 scoresByWeek[week]=scores;counts[week]=Object.keys(scores).length;
}
const stored=read('2026/season-stats.json'),rebuilt=aggregateWeeks(prefixes);
for(const id of Object.keys(observations))for(const k of ['gp','def_snp','tm_def_snp'])assert.equal(Number(rebuilt[id]?.[k]||0),Number(stored[id]?.[k]||0),'archive reconciliation '+id+' '+k);
assert.ok(Object.keys(observations).length>100);
const report={schema:1,kind:'verified-idp-production-observations-research',sourceModel:'idp-v102-sample-maturity-v101-role-growth-lineage',generatedAt:manifest.generatedAt,season:year,completedWeek:last,counts,observations,scoresByWeek,diagnostic};
fs.writeFileSync(process.argv[3]||path.join(root,'production-observations.json'),JSON.stringify(report));
console.log('IDP_OBSERVATION_BUILD '+JSON.stringify({season:year,completedWeek:last,players:Object.keys(observations).length,counts}));
