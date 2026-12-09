// Research only: causal weekly replay of exact V102 scoring and two experimental
// support rules. No runtime imports, publishing, consensus guesses or state writes.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {aggregateWeeks,rows} from '../netlify/functions/ppr-scoring.mjs';
import {weightPlan} from '../netlify/functions/history-weights.mjs';
// Side-by-side evidence only. Existing V103 readers must keep the original
// compact file and its two-prior-record contract throughout a cutover.
const root=process.argv[2]||'data/sleeper';
const target=process.argv[3]||path.join(root,'offense-history-five-game.json');
assert.equal(path.basename(target),'offense-history-five-game.json','separate five-game artifact required');
assert.notEqual(path.resolve(target),path.resolve(root,'offense-history.json'));
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const source=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const manifest=read('manifest.json'),compact=read('offense-history.json'),players=read('players.json');
assert.ok(Number.isInteger(manifest.currentSeason)&&manifest.currentSeason>=2023);
assert.equal(compact.currentSeason,manifest.currentSeason);
assert.equal(compact.generatedAt,manifest.generatedAt);
assert.equal(compact.completedWeek,manifest.currentSeasonCompletedWeek);
assert.equal(manifest.currentSeasonQualification.fullWeekValuationGate,true);
// Offline construction of raw production observations from finalized data.
// No consensus or historical trade values are used. This is a research
// build; exact browser parity is required before wiring the importer.
if(compact.weightPlan.mode!=='in-season'){
  delete compact.idpProductionEvidence;
  fs.writeFileSync(target+'.tmp',JSON.stringify(compact));
  fs.renameSync(target+'.tmp',target);
  console.log('IDP_SMOOTHING_EVIDENCE_OFFSEASON');
  process.exit(0);
}
const weekly=read(`${manifest.currentSeason}/qualified-weekly-stats.json`),year=Number(manifest.currentSeason),last=Number(manifest.currentSeasonCompletedWeek);
const take=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x,a);return s.slice(x,y)};
const s21=source('valuation-idp-v21.js'),s25=source('scripts/candidates/valuation-idp-v25-perf-l2.js');
const bytes=Buffer.from(s25);assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974','raw scorer must be exactly the legacy model');
const playerName=id=>players[id]?.full_name||String(id);
const groupPos=x=>{const p=players[String(x?.id)]||{},positions=p.fantasy_positions||[];return ['QB','RB','WR','TE'].find(k=>positions.includes(k))||'IDP';};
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
const observations={},prefixes={},scoresByWeek={},counts={};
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
   const series=observations[id]??={};
   if(!Object.hasOwn(series,games))series[games]=x.value;
 }
 scoresByWeek[week]=scores;counts[week]=Object.keys(scores).length;
}
const stored=read(`${year}/season-stats.json`),rebuilt=aggregateWeeks(prefixes);
for(const id of Object.keys(observations))for(const k of ['gp','def_snp','tm_def_snp'])assert.equal(Number(rebuilt[id]?.[k]||0),Number(stored[id]?.[k]||0),'archive reconciliation '+id+' '+k);
assert.ok(Object.keys(observations).length>100);
// Attach evidence to the same compact snapshot, atomically. Prior observations
// are raw, never smoothed, and recomputed from the pinned V102 scorer.
const records={};
for(const [id,now] of Object.entries(scoresByWeek[last]||{})){
 const prior=[];
 for(let g=now.games-1;g>=Math.max(1,now.games-4);g--){
   const v=observations[id]?.[g];if(!Number.isFinite(v))break;
   prior.push({games:g,score:v});
 }
 records[id]={games:now.games,raw:now.score,prior};
}
const scoringKey=JSON.stringify(Object.entries({...scoring,...manifest.currentLeagueScoringSettings}).filter(([k])=>k.startsWith('idp_')));
compact.idpProductionEvidence={schema:1,sourceModel:'research-legacy-fixed-raw-v1',sourceBlob:'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974',generatedAt:compact.generatedAt,season:year,completedWeek:last,scoringKey,records};
fs.writeFileSync(target+'.tmp',JSON.stringify(compact));
fs.renameSync(target+'.tmp',target);
console.log('IDP_SMOOTHING_EVIDENCE_BUILD '+JSON.stringify({season:year,completedWeek:last,records:Object.keys(records).length,withPrior:Object.values(records).filter(x=>x.prior.length>0).length}));
