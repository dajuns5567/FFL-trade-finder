// Produce an isolated replay tree from the exact accepted source. No branch,
// workflow, publisher, loader in the checkout, or remote service is modified.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const accepted = '322d674a19341f2bd092f656cce72104290e38f3';
const dir = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = mkdtempSync(join(tmpdir(), 'ffl-directional-replay-'));
const archive = execFileSync('git', ['archive', accepted], {cwd:root,maxBuffer:256*1024*1024});
execFileSync('tar', ['-x','-C',out], {input:archive});
const read = p => readFileSync(join(out,p),'utf8');
const write = (p,s) => writeFileSync(join(out,p),s);
const blob = s => createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
function replace(s, from, to) {
  assert.equal(s.split(from).length,2,'Unexpected baseline at '+from);
  return s.replace(from,()=>to);
}
const oldModel='idp-v108-preserved-five-game-v103-historical-lineage';
const model='idp-directional-readonly-v1';
const hashes={};
for(const name of ['valuation-idp-v25-perf.js','sleeper-history-client-v22.js','modeled-player-values-v319.js']){
  const content=readFileSync(join(dir,name),'utf8');
  write(name,content);
  hashes[name]=blob(content);
}
// V21 produces the same qualified season summaries for several callers
// during a synchronous market build (distribution, row model and V25 audit).
const historyScorer='valuation-idp-v21.js';
let historySource=replace(read(historyScorer),'function realScore24(id,kind){',`let rankScores=null;
window.withDirectionalScoreBatch = function(build) {
  const previous=rankScores;
  rankScores={idp:new Map(),offense:new Map(),weights:Object.entries(activeScoring24())};
  try {return build()} finally {rankScores=previous}
};
function realScore24(id,kind) {
  if(!rankScores)return calculateScore24(id,kind);
  const key=String(id),scores=rankScores[kind];
  if(!scores.has(key))scores.set(key,calculateScore24(id,kind));
  return scores.get(key);
}
function calculateScore24(id,kind){`);
historySource=historySource.replaceAll('of Object.entries(activeScoring24())','of (rankScores?.weights || Object.entries(activeScoring24()))');
write(historyScorer,historySource);
hashes[historyScorer]=blob(historySource);
// Offensive audit consumers and the V31 model ask for the same production
// calculation within a pass. Include position and consensus in the lookup.
const offenseScorer='valuation-offense-v31.js';
const offenseSource=replace(read(offenseScorer),'function production31(id,pos,c){',`let passProduction=null;
const withHistoryBatch=window.withDirectionalScoreBatch;
window.withDirectionalScoreBatch=function(build){
  const previous=passProduction;
  passProduction=new Map();
  try{return withHistoryBatch(build)}finally{passProduction=previous}
};
function production31(id,pos,c){
  if(!passProduction)return calculateProduction31(id,pos,c);
  const key=String(id),prior=passProduction.get(key);
  if(prior && prior.pos===pos && prior.consensus===c)return prior.production;
  const production=calculateProduction31(id,pos,c);
  passProduction.set(key,{pos,consensus:c,production});
  return production;
}
function calculateProduction31(id,pos,c){`);
write(offenseScorer,offenseSource);
hashes[offenseScorer]=blob(offenseSource);
const stages = Object.entries(hashes).filter(([p])=>p!=='valuation-idp-v25-perf.js');
const oldScorer='436b999f31727ec43277603d02e486dcbaeca5c0';
const history='value-history-v276.js';
let h=read(history).replaceAll(oldModel,model).replaceAll(oldScorer,hashes['valuation-idp-v25-perf.js']).replaceAll('research-legacy-five-game-fixed-v1','research-directional-v1');
h=replace(h,'const V108_STAGE_BLOBS=Object.freeze({','const V108_STAGE_BLOBS=Object.freeze({'+stages.map(([p,b])=>JSON.stringify('/'+p)+':'+JSON.stringify(b)+',').join(''));
// Verify the actual stage scripts loaded by this page.
// Bind their Git blob versions to browser-enforced integrity on their original
// requests. A load receipt is issued only after the browser accepts the bytes.
const attested = {...hashes};
for(const name of ['valuation-idp-v36.js','valuation-idp-v43.js'])attested[name]=blob(read(name));
const sri=Object.fromEntries(Object.keys(attested).map(name=>[name,'sha384-'+createHash('sha384').update(read(name)).digest('base64')]));
const verifyStart=h.indexOf("  const paths=['/valuation-idp-v25-perf.js','/valuation-idp-v43.js'];");
const healthStart=h.indexOf('    const h=window.valueHistoryV108EvidenceHealth();',verifyStart);
const endVerify=h.indexOf('  const v94=scorer.includes',healthStart);
const catchVerify=h.indexOf('}catch',endVerify);
assert.ok(verifyStart>0 && healthStart>verifyStart && endVerify>healthStart && catchVerify>endVerify);
h=h.slice(0,verifyStart)+`  const v108Marker=window.fflIdpScoringModelV94==='research-directional-v1';
    window.valueHistoryModelV90=null;
    window.__v108ValuationEraReadOnly=true;
    window.valueHistoryV108StageBlobs=null;
    const scripts=Array.from(document.scripts);
    const exact=Object.entries(V108_STAGE_BLOBS).every(([path,blob])=>{
      const tags=scripts.filter(s=>s.getAttribute('src')===path+'?v='+blob);
      return tags.length===1 && tags[0].integrity===${JSON.stringify(sri)}[path.slice(1)] &&
        tags[0].dataset.directionalVerified==='1';
    });
`+h.slice(healthStart,h.indexOf('  }',h.indexOf('return window.valueHistoryModelV90;',healthStart)))+h.slice(catchVerify);
const start=h.indexOf('window.valueHistoryV108EvidenceHealth=function()');
assert.ok(start>0);
const check='if(Array.isArray(trace.weights)';
h=h.slice(0,start)+replace(h.slice(start),check,`const d=h.idpDirectionalEvidence, row=d?.records?.[String(z.x.id)];
     if(!row || d.generatedAt!==h.generatedAt || d.completedWeek!==completedWeek || d.season!==season ||
        d.scoringKey!==e.scoringKey || trace.method!=='directional-v1' || Math.abs(trace.legacy-expected)>1e-7 ||
        row.games!==games || row.raw!==r.raw || !Number.isFinite(row.value) || row.value!==trace.value || row.value!==p.value){result.invalidPrior++;continue;}
     let projected=expected;
     if(row.previous){
       const previous=row.previous;
       if(![previous.raw,previous.value].every(v=>Number.isFinite(v)&&v>=180&&v<=1500)){result.invalidPrior++;continue;}
       const delta=r.raw-previous.raw, magnitude=Math.abs(delta), sign=Math.sign(delta);
       const limit=Math.min(40,Math.max(magnitude*.5,Math.min(12,4*magnitude)));
       const change=Math.max(Math.min(limit,magnitude*.25), Math.min(limit,sign*(r.raw-previous.value)));
       projected=Math.max(180,Math.min(1500,previous.value+sign*change));
     }
     if(Array.isArray(trace.weights)`).replace('Math.abs(expected-p.value)<=1e-7','Math.abs(projected-p.value)<=1e-7');
write(history,h);
hashes[history]=blob(h);
const contract='scripts/idp-v108-release-contract.mjs';
let c=read(contract).replaceAll(oldModel,model).replaceAll(oldScorer,hashes['valuation-idp-v25-perf.js']);
c=replace(c,'export const V108_STAGE_BLOBS=Object.freeze({','export const V108_STAGE_BLOBS=Object.freeze({'+stages.map(([p,b])=>JSON.stringify(p)+':'+JSON.stringify(b)+',').join(''));
c=replace(c,c.match(/return env\.VALUE_HISTORY_SCHEDULED_MODEL[^\n]+/)[0],'return false;');
write(contract,c);
const runner='scripts/value-history-headless-refresh.mjs';
const guard=`if(candidateModel!==V108_MODEL || process.env.GITHUB_EVENT_NAME!=='pull_request' ||
  !/^refs\\/pull\\/\\d+\\/merge$/.test(process.env.GITHUB_REF||'') ||
  process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE!=='1' ||
  process.env.V100_CONSENSUS_FIXTURE_MODE!=='replay' || !process.env.V100_CONSENSUS_FIXTURE_FILE ||
  !process.env.V108_READ_ONLY_COMPACT_FILE)throw Error('Directional replay requires a read-only PR and frozen inputs');\n`;
write(runner,replace(read(runner).replaceAll(oldModel,model),'if(candidateModel&&(',guard+'if(candidateModel&&(').replace('chromium.launch({headless:true})','chromium.launch({headless:true,chromiumSandbox:true})'));
const site='netlify/functions/site-v29.mjs';
let loader=read(site);
for(const [p,b] of Object.entries(hashes)){
  const entry=loader.match(new RegExp('"'+p.replaceAll('.','\\.')+'": "[0-9a-f]{40}"'));
  if(entry)loader=replace(loader,entry[0],JSON.stringify(p)+': '+JSON.stringify(b));
  else loader=replace(loader,'const versioned={','const versioned={\n  '+JSON.stringify(p)+': '+JSON.stringify(b)+',');
}
const attestedTags=Object.entries(attested).map(([name,b])=>{
  const src='src="/'+name+'?v='+b+'"';
  const verified=src+' integrity="'+sri[name]+'" onload="if(event.isTrusted &amp;&amp; this.integrity)this.dataset.directionalVerified=1"';
  return [src,verified];
});
loader=replace(loader,'  const revision=createHash',`  for(const [src,verified] of ${JSON.stringify(attestedTags)}){
    if(html.split(src).length!==2)throw Error('Unexpected directional stage '+src);
    html=html.replace(src,verified);
  }
  const revision=createHash`);
write(site,loader);
console.log(out);
