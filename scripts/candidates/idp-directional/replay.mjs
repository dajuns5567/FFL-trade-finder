// Replay production stages offline using immutable compact, manifest, and
// player dictionaries. Inputs are (manifest, players, compact) triples.
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {advance} from './response.mjs';

const root=new URL('../../../',import.meta.url);
const source=p=>readFileSync(new URL(p,root),'utf8');
const json=p=>JSON.parse(readFileSync(p));
function section(source,start,end) {
  const from=source.indexOf(start), to=source.indexOf(end,from);
  assert.ok(from>=0 && to>from,start);
  return source.slice(from,to);
}
function scorer(path, compact, manifest, players, evidence) {
  const defaults=source('index.html').match(/\bconst scoring=\{[^\r\n]+\};/g);
  assert.equal(defaults?.length,1);
  const history={...compact,idpProductionEvidence:compact.idpProductionEvidenceV108,idpDirectionalEvidence:evidence};
  const ctx=vm.createContext({window:{},state:{stats:{...compact.stats,[compact.currentSeason]:compact.qualifiedCurrentStats},players,league:{scoring_settings:manifest.currentLeagueScoringSettings},sleeperHistory:history},
    playerName:id=>players[id]?.full_name||id,
    groupPos:({id})=>['QB','RB','WR','TE'].find(p=>players[id]?.fantasy_positions?.includes(p))||'IDP'});
  vm.runInContext(defaults[0]+section(source('valuation-idp-v21.js'),'const clamp24=','function percentile24(')+
    `const priorAudit25=id=>{const s=realScore24(id,'idp');return {id,qualifyingSeasons:s.seasons,historicalSeasons:s.historicalSeasons,confidence:Number(s.confidence.toFixed(3)),seasons:s.samples}};\n`+
    section(source(path),'const clamp25=','// Dynasty development belongs'),ctx);
  return ctx.scoring25;
}
const args=process.argv.slice(2);
assert.ok(args.length>=6 && args.length%3===0,'Expected consecutive manifest/players/compact triples');
let prior;
const quant=(xs,q)=>xs.toSorted((a,b)=>a-b)[Math.floor(q*(xs.length-1))];
for(let i=0;i<args.length;i+=3){
  const [manifest,players,compact]=args.slice(i,i+3).map(json);
  assert.equal(manifest.generatedAt,compact.generatedAt);
  assert.equal(manifest.currentSeasonCompletedWeek,compact.completedWeek);
  assert.equal(manifest.currentSeasonQualification.fullWeekValuationGate,true);
  const evidence=advance(compact,prior);
  const paths=['valuation-idp-v25-perf.js','scripts/candidates/idp-directional/valuation-idp-v25-perf.js'];
  const ids=Object.keys(evidence.records);
  const times=[], results=paths.map(path=>{
    const calc=scorer(path,compact,manifest,players,evidence),t=performance.now();
    const rows=ids.map(id=>calc(id));
    times.push(Math.round(performance.now()-t));
    return rows;
  });
  const paired=[];
  for(const [n,id] of ids.entries()){
    const a=results[0][n], b=results[1][n], r=evidence.records[id];
    assert.equal(JSON.stringify(a.m),JSON.stringify(b.m),'historical metrics '+id);
    assert.equal(JSON.stringify(a.a),JSON.stringify(b.a),'qualified seasons '+id);
    assert.ok(Math.abs(a.value-r.legacy)<1e-7 && Math.abs(b.value-r.value)<1e-7,'applied production '+JSON.stringify({id,week:compact.completedWeek,baseline:a.value,candidate:b.value,record:r,trace:a.idpProductionSmoothing}));
    if(prior?.records[id])paired.push([r,prior.records[id]]);
  }
  const metrics=key=>{
    const move=paired.map(([a,b])=>Math.abs(a[key]-b[key]));
    return {p90:quant(move,.9),max:Math.max(...move),drift90:quant(paired.map(([a])=>Math.abs(a[key]-a.raw)),.9),
      discordant:paired.filter(([a,b])=>Math.abs(a.raw-b.raw)>.1 && Math.sign(a.raw-b.raw)!==Math.sign(a[key]-b[key])).length};
  };
  console.log(JSON.stringify({week:compact.completedWeek,records:ids.length,paired:paired.length,stageMs:times,
    revisedGameCounts:paired.filter(([a,b])=>a.games<b.games || a.games>b.games+1).length,...(paired.length?{legacy:metrics('legacy'),candidate:metrics('value')}:{})}));
  prior=evidence;
}
