// Read-only IDP production replay using the existing exact V102 scoring harness.
// Compare deployed V103 rolling scores against order-neutral research alternatives.
// No canonical prices are calculated, no runtime or archive is modified.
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
assert.ok(Number.isInteger(manifest.currentSeason)&&manifest.currentSeason>=2023);
assert.equal(compact.currentSeason,manifest.currentSeason);
assert.equal(compact.generatedAt,manifest.generatedAt);
assert.equal(compact.completedWeek,manifest.currentSeasonCompletedWeek);
assert.equal(manifest.currentSeasonQualification.fullWeekValuationGate,true);
// Offline construction of raw production observations from finalized data.
// No consensus or historical trade values are used. This is a research
// build; exact browser parity is required before wiring the importer.
assert.equal(compact.weightPlan.mode,'in-season');
const weekly=read(`${manifest.currentSeason}/qualified-weekly-stats.json`),year=Number(manifest.currentSeason),last=Number(manifest.currentSeasonCompletedWeek);
const take=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x,a);return s.slice(x,y)};
const s21=source('valuation-idp-v21.js'),s25=source('scripts/candidates/valuation-idp-v25-perf-l2.js');
const playerName=id=>players[id]?.full_name||String(id);
const groupPos=x=>{const p=players[String(x?.id)]||{},positions=p.fantasy_positions||[];return ['QB','RB','WR','TE'].find(k=>positions.includes(k))||'IDP';};
// Match the browser's actual default-scoring object, including insertion
// order: activeScoring24 spreads league overrides into these defaults.
// Different summation order can move an exactly tied PPG by one ULP,
// changing the empirical percentile even though all raw stats match.
const defaultDeclaration=source('index.html').match(/\bconst scoring=\{[^\r\n]+\};/g);
assert.equal(defaultDeclaration?.length,1,'canonical default scoring declaration');
const scoring=vm.runInNewContext(defaultDeclaration[0]+'scoring;');
const original=take(s25,'const clamp25=','// Dynasty development belongs');
const replaceOnce=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,b)};
const shareStart=original.indexOf(' const currentShare=(()=>{'),shareEnd=original.indexOf(' const originalLegacyPpg=',shareStart);
assert.ok(shareStart>=0&&shareEnd>shareStart);
const neutral=original.slice(0,shareStart)+` const currentShare=(()=>{
  if(v75CurrentShare===null||currentGames<=4)return v75CurrentShare;
  // Research: scoring-independent maturity and continuous observed role support.
  // Same base for improving and declining season PPG. Retain three-season anchor.
  const baseShare=Math.min(v75CurrentShare,.40);
  const prior=samples.filter(x=>!x.currentSeason&&Number(x.games)>=8).sort((x,y)=>Number(y.season)-Number(x.season))[0];
  if(!prior)return baseShare;
  const raw=year=>{const r=state.stats?.[year]?.[String(id)]||{};return r.stats||r};
  const now=raw(current.season),was=raw(prior.season);
  const snaps=Number(now.def_snp),past=Number(was.def_snp),team=Number(now.tm_def_snp);
  if(![snaps,past,team].every(Number.isFinite)||past<=0||team<=0||team<snaps)return baseShare;
  const growth=(snaps/currentGames)/(past/Number(prior.games))-1;
  const support=Math.min(clamp25(0,(snaps-150)/100,1),clamp25(0,(past-75)/25,1),
   clamp25(0,(snaps/team-.50)/.15,1),clamp25(0,(growth-.15)/.30,1),clamp25(0,(currentGames-5)/3,1));
  verifiedRoleGrowthSupport=support;
  return baseShare+(.70-baseShare)*support;
 })();
`+original.slice(shareEnd);
const smoothPercentile=replaceOnce(neutral,'const pct25=(arr,x)=>{if(!arr.length)return .5;let below=0,equal=0;for(const v of arr){if(v<x)below++;else if(v===x)equal++}return clamp25(.01,(below+.5*equal)/arr.length,.99)};',
 'const pct25=(arr,x)=>{if(!arr.length)return .5;let total=0;for(const v of arr)total+=clamp25(0,(x-v+1)/2,1);return clamp25(.01,total/arr.length,.99)};');
const variants={raw:original,neutral,smoothPercentile};
function makeContext(code){
 const c={state:{stats:{},players,league:{scoring_settings:manifest.currentLeagueScoringSettings},sleeperHistory:{},consensusComposite:{}},scoring,playerName,groupPos};
 vm.createContext(c);vm.runInContext(take(s21,'const clamp24=','function percentile24('),c);
 vm.runInContext(`const priorAudit25=id=>{const rs=realScore24(id,'idp');return{id,qualifyingSeasons:rs.seasons,historicalSeasons:rs.historicalSeasons,confidence:Number(rs.confidence.toFixed(3)),seasons:rs.samples};};`+code,c);return c;
}
const history=Object.fromEntries(Object.entries(compact.stats).filter(([y])=>Number(y)!==year));
const contexts=Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,makeContext(v)]));
function evaluate(c,ordered,week){
 const current=aggregateWeeks(ordered);c.state.stats={...history,[year]:current};c.state.sleeperHistory={currentSeason:year,completedWeek:week,weightPlan:weightPlan(year,week,'in_season')};
 const out={};
 for(const id of Object.keys(current)){
  if(groupPos({id})!=='IDP'||!c.isIndividualIdp25(id))continue;
  const x=c.scoring25(id),games=Number(x.m?.currentSeasonGames)||0;
  if(!games||!Number.isFinite(x.value)||!Number.isFinite(x.m?.ppg)||x.m.ppg<=0||x.noQualifiedSleeperScoring)continue;
  const cs=x.a.seasons.find(s=>s.currentSeason);
  out[id]={games,score:x.value,weightedPpg:x.m.ppg,actualPpg:cs?.ppg,weight:x.m.currentSeasonWeight,confidence:x.m.confidence};
 }
 return out;
}
function replay(weeks){
 const prefix={},byWeek={},byGame={};
 for(let w=1;w<=last;w++){
  prefix[w]=weeks[w];const record=byWeek[w]={};
  for(const [key,c] of Object.entries(contexts))record[key]=evaluate(c,prefix,w);
  record.rolling={};
  for(const [id,r] of Object.entries(record.raw)){
   const prior=byGame[id]??={},scores=[r.score],weights=[.50];
   for(let i=1;i<=2;i++){if(!Number.isFinite(prior[r.games-i]))break;scores.push(prior[r.games-i]);weights.push(i===1?.30:.20)}
   record.rolling[id]={...r,score:scores.reduce((sum,v,i)=>sum+v*weights[i],0)/weights.reduce((a,b)=>a+b,0)};
   if(!Object.hasOwn(prior,r.games))prior[r.games]=r.score;
  }
 }
 return byWeek;
}
for(let w=1;w<=last;w++)assert.equal(manifest.currentSeasonQualification.weekFinalityByWeek[w].complete,true);
const forward=replay(weekly);
const reversed=replay(Object.fromEntries(Array.from({length:last},(_,i)=>[i+1,weekly[last-i]])));
const final=forward[last],reverse=reversed[last],evidence=compact.idpProductionEvidence;
assert.ok(evidence?.records&&evidence.completedWeek===last);
let parity=0;for(const [id,r] of Object.entries(evidence.records)){const row=final.raw[id];assert.ok(row,'missing evidence '+id);assert.equal(row.games,r.games,id);assert.ok(Math.abs(row.score-r.raw)<1e-7,'raw parity '+id+' '+row.score+' '+r.raw);parity++}
assert.ok(parity>400);
const abs=x=>Math.abs(x),mean=a=>a.reduce((s,x)=>s+x,0)/a.length,pct=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
const report={season:year,week:last,rawEvidenceParity:parity,variants:{}};
for(const key of ['rolling','raw','neutral','smoothPercentile']){
 const deltas=[],modest=[],order=[],levels=[];
 for(let w=2;w<=last;w++)for(const [id,r] of Object.entries(forward[w][key])){
  const p=forward[w-1][key][id];if(!p||r.games!==p.games+1||r.games<6)continue;
  const d=abs(r.score-p.score);deltas.push(d);
  if(abs(r.actualPpg-p.actualPpg)<=1)modest.push(d);
 }
 for(const [id,r] of Object.entries(final[key])){
  const q=reverse[key][id];if(!q||q.games!==r.games)continue;
  assert.ok(abs(q.actualPpg-r.actualPpg)<1e-7,'actual PPG order mismatch '+id);
  order.push(abs(q.score-r.score));levels.push(r.score-final.rolling[id].score);
 }
 const stat=x=>({n:x.length,mean:mean(x),p95:pct(x,.95),max:Math.max(...x)});
 report.variants[key]={weekly:stat(deltas),modestPpgChange:stat(modest),orderEffect:stat(order),levelChangeFromDeployed:stat(levels.map(abs)),turner:[12,13].map(w=>forward[w]?.[key]['11667']),turnerReversed:reverse[key]['11667']};
}
console.log('IDP_ORDER_NEUTRAL_REPLAY '+JSON.stringify(report));
assert.ok(report.variants.raw.orderEffect.max<1e-6,'raw full-season score must be order neutral');
assert.ok(report.variants.neutral.orderEffect.max<1e-6,'neutral role weight must be order neutral');
assert.ok(report.variants.smoothPercentile.orderEffect.max<1e-6,'continuous percentile must be order neutral');
console.log('IDP_ORDER_NEUTRAL_REPLAY_PASS read-only production scoring diagnostics; no terminal values or publication authorized');
