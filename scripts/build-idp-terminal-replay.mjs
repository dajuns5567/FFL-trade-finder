// Local read-only instrumentation of exact deployed browser runtime.
// Research variants are NEVER committed to served assets or scheduled history.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const read=p=>fs.readFileSync(p,'utf8');
const replaceOnce=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,120));return s.replace(a,b)};
assert.equal(process.env.GITHUB_EVENT_NAME,'pull_request');
assert.notEqual(process.env.GITHUB_REF,'refs/heads/main');
assert.equal(process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE,'1');
// Reconstruct actual finalized weekly prefixes from the immutable W13 archive.
// Reuse the production evidence generator, not a new approximation. These
// are retrospective scoring counterfactuals, not archived market snapshots.
const fixtureRoot='/tmp/idp-terminal/prefix-source';
const archiveSha='9f47ad9d215ab629b67f1bcfe4786966738a4a98';
const productionSha='698179e8e191e4c92174d6f94195f22f65d1ffd9';
const gitShow=(sha,p)=>execFileSync('git',['show',sha+':'+p],{maxBuffer:128*1024*1024});
fs.mkdirSync(fixtureRoot+'/2026',{recursive:true});
for(const p of ['manifest.json','offense-history.json','players.json','2026/qualified-weekly-stats.json','2026/season-stats.json'])fs.writeFileSync(fixtureRoot+'/'+p,gitShow(archiveSha,'data/sleeper/'+p));
fs.mkdirSync('scripts/candidates',{recursive:true});
const evidenceScorer=gitShow(productionSha,'scripts/candidates/valuation-idp-v25-perf-l2.js');
assert.equal(createHash('sha1').update('blob '+evidenceScorer.length+'\0').update(evidenceScorer).digest('hex'),'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974');
fs.writeFileSync('scripts/candidates/valuation-idp-v25-perf-l2.js',evidenceScorer);
let evidenceBuilder=gitShow(productionSha,'scripts/build-idp-smoothing-compact.mjs').toString('utf8');
const prefixExport=String.raw`
const archived=read('offense-history.json').idpProductionEvidence;
assert.equal(archived.sourceBlob,compact.idpProductionEvidence.sourceBlob);
assert.equal(archived.scoringKey,compact.idpProductionEvidence.scoringKey);
assert.equal(Object.keys(archived.records).length,Object.keys(records).length);
for(const [id,stored] of Object.entries(archived.records)){
 const built=records[id];assert.ok(built,id);assert.equal(built.games,stored.games,id);
 assert.ok(Math.abs(built.raw-stored.raw)<1e-7,id+' final raw parity');
 assert.equal(built.prior.length,stored.prior.length,id);
 for(let i=0;i<stored.prior.length;i++){assert.equal(built.prior[i].games,stored.prior[i].games,id);assert.ok(Math.abs(built.prior[i].score-stored.prior[i].score)<1e-7,id+' prior parity');}
}
for(let w=6;w<=12;w++){
 const qualifiedCurrentStats=aggregateWeeks(Object.fromEntries(Object.entries(prefixes).filter(([week])=>Number(week)<=w)));
 const weekRecords={};
 for(const [id,now] of Object.entries(scoresByWeek[w])){
  const prior=[];for(let g=now.games-1;g>=Math.max(1,now.games-2);g--){const v=observations[id]?.[g];if(!Number.isFinite(v))break;prior.push({games:g,score:v});}
  weekRecords[id]={games:now.games,raw:now.score,prior};
 }
 const fixture={completedWeek:w,generatedAt:compact.generatedAt,weightPlan:weightPlan(year,w,'in_season'),qualifiedCurrentStats,idpProductionEvidence:{...compact.idpProductionEvidence,completedWeek:w,records:weekRecords}};
 fs.writeFileSync('/tmp/idp-terminal/prefix-'+w+'.json',JSON.stringify(fixture));
}
console.log('IDP_PREFIX_FIXTURES_PASS '+Object.keys(records).length+' exact archived final raw and prior observations');
`;
evidenceBuilder=replaceOnce(evidenceBuilder,"const target=process.argv[3]||path.join(root,'offense-history.json');",prefixExport+"\nconst target=process.argv[3]||path.join(root,'offense-history.json');");
fs.writeFileSync('scripts/.idp-prefix-fixtures.generated.mjs',evidenceBuilder);
execFileSync(process.execPath,['scripts/.idp-prefix-fixtures.generated.mjs',fixtureRoot,'/tmp/idp-terminal/rebuilt-w13.json'],{stdio:'inherit'});
const idp=read('valuation-idp-v25-perf.js');
const blob=source=>createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex');
assert.equal(blob(idp),'2638bdf08bcf6dc13c6e536f5cd4b01f7ff6984e');
const original=idp;
const shareStart=original.indexOf(' const currentShare=(()=>{'),shareEnd=original.indexOf(' const originalLegacyPpg=',shareStart);
assert.ok(shareStart>=0&&shareEnd>shareStart);
const neutral=original.slice(0,shareStart)+` const currentShare=(()=>{
  if(v75CurrentShare===null||currentGames<=4)return v75CurrentShare;
  // Research: scoring-independent maturity and continuous observed role support.
  // Same base for improving and declining season PPG. Retain three-season anchor.
  const researchVariant=globalThis.__idpResearchVariant;
  const anchored=String(researchVariant).startsWith('anchor');
  const baseShare=Math.min(v75CurrentShare,anchored?(researchVariant.includes('55')?.55:.45):researchVariant==='mature55'?.55:researchVariant==='neutral45'?.45:(['neutral35','neutralRoll35','neutralRollLong'].includes(researchVariant)||String(researchVariant).startsWith('hybrid'))?.35:.40);
  const prior=samples.filter(x=>!x.currentSeason&&Number(x.games)>=8).sort((x,y)=>Number(y.season)-Number(x.season))[0];
  if(!prior)return baseShare;
  const raw=year=>{const r=state.stats?.[year]?.[String(id)]||{};return r.stats||r};
  const now=raw(current.season),was=raw(prior.season);
  const snaps=Number(now.def_snp),past=Number(was.def_snp),team=Number(now.tm_def_snp);
  if(![snaps,past,team].every(Number.isFinite)||past<=0||team<=0||team<snaps)return baseShare;
  const growth=(snaps/currentGames)/(past/Number(prior.games))-1;
  const stronger=anchored&&String(researchVariant).startsWith('anchorRole');
  const support=Math.min(clamp25(0,(snaps-150)/100,1),clamp25(0,(past-75)/25,1),
   clamp25(0,(snaps/team-.50)/.15,1),clamp25(0,(growth-.15)/(stronger?.15:.30),1),clamp25(0,(currentGames-5)/3,1));
  verifiedRoleGrowthSupport=support;
  const maxShare=researchVariant==='mature55'?.70:researchVariant==='role55'?.55:['role60','neutral60'].includes(researchVariant)?.60:.70;
  return baseShare+(maxShare-baseShare)*support;
 })();
`+original.slice(shareEnd);
const smoothPercentile=replaceOnce(neutral,'const pct25=(arr,x)=>{if(!arr.length)return .5;let below=0,equal=0;for(const v of arr){if(v<x)below++;else if(v===x)equal++}return clamp25(.01,(below+.5*equal)/arr.length,.99)};',
 'const pct25=(arr,x)=>{if(!arr.length)return .5;let total=0;for(const v of arr)total+=clamp25(0,(x-v+1)/2,1);return clamp25(.01,total/arr.length,.99)};');

const originalShare=original.slice(shareStart,shareEnd);
const neutralShare=neutral.slice(shareStart,neutral.indexOf(' const originalLegacyPpg=',shareStart));
const neutralBody=neutralShare.slice(neutralShare.indexOf('(()=>{'),neutralShare.lastIndexOf('})();')+4);
const originalBody=originalShare.slice(originalShare.indexOf('(()=>{'),originalShare.lastIndexOf('})();')+4);
let model=replaceOnce(idp,originalShare,' const currentShare=["deployed","taper","wideTaper","rawTaper","legacyLong","legacyLongLate"].includes(globalThis.__idpResearchVariant)||!globalThis.__idpResearchVariant?'+originalBody+':'+neutralBody+';\n');
const rollingVariants=["neutralRoll35","neutralRoll40","neutralRollLong","anchorRoll45","anchorRoll55","anchorRole45","anchorRole55","legacyLong","legacyLongLate","anchorRole45Late","anchorRole55Late"];
const percentileOriginal=original.match(/const pct25=\(arr,x\)=>[^\n]+;/)?.[0];
assert.ok(percentileOriginal);
model=replaceOnce(model,percentileOriginal,percentileOriginal.replace('if(!arr.length)return .5;','if(!arr.length)return .5;const bandwidth=["kernel2","neutralKernel2"].includes(globalThis.__idpResearchVariant)?2:["kernel1","mature55","role55","role60","neutralTaper","neutral45","neutral35","neutral60","neutralWide","hybridQuarter","hybridHalf","hybridRamp","hybridLate","neutralRoll35","neutralRoll40","neutralRollLong","anchorRoll45","anchorRoll55","anchorRole45","anchorRole55","anchorRole45Late","anchorRole55Late"].includes(globalThis.__idpResearchVariant)?1:0;if(bandwidth){let total=0;for(const v of arr)total+=clamp25(0,(x-v+bandwidth)/(2*bandwidth),1);return clamp25(.01,total/arr.length,.99)}'));
model=replaceOnce(model,' const key=JSON.stringify(state.sleeperHistory?.weightPlan||{});',' const key=JSON.stringify(state.sleeperHistory?.weightPlan||{})+"|"+String(globalThis.__idpResearchVariant||"deployed");');
// Rebuild the rolling evidence using the actual candidate raw scoring rules.
// W13 archive is immutable; all weekly comparisons in this experiment use
// that same vintage, including W12, so evidence and raw stats match exactly.
const candidateSource=evidenceScorer.toString('utf8');
const candidateStart=candidateSource.indexOf(' const currentShare=(()=>{'),candidateEnd=candidateSource.indexOf(' const originalLegacyPpg=',candidateStart);
assert.ok(candidateStart>=0&&candidateEnd>candidateStart);
assert.equal(candidateSource.slice(candidateStart,candidateEnd),originalShare);
let candidateScorer=replaceOnce(candidateSource,originalShare,' const currentShare=String(globalThis.__idpResearchVariant).startsWith("legacyLong")?'+originalBody+':'+neutralBody+';\n');
candidateScorer=replaceOnce(candidateScorer,percentileOriginal,percentileOriginal.replace('if(!arr.length)return .5;','if(!arr.length)return .5;if(!String(globalThis.__idpResearchVariant).startsWith("legacyLong")){let total=0;for(const v of arr)total+=clamp25(0,(x-v+1)/2,1);return clamp25(.01,total/arr.length,.99);}'));
const candidateBlob=blob(candidateScorer);
fs.writeFileSync('scripts/candidates/.idp-neutral-research.generated.js',candidateScorer);
let candidateBuilder=gitShow(productionSha,'scripts/build-idp-smoothing-compact.mjs').toString('utf8');
candidateBuilder=replaceOnce(candidateBuilder,"scripts/candidates/valuation-idp-v25-perf-l2.js","scripts/candidates/.idp-neutral-research.generated.js");
candidateBuilder=replaceOnce(candidateBuilder,'vm.createContext(context);','context.__idpResearchVariant=process.env.IDP_RESEARCH_VARIANT;vm.createContext(context);');
const neutralExport=String.raw`
const variant=process.env.IDP_RESEARCH_VARIANT,sourceBlob=process.env.IDP_RESEARCH_BLOB;
for(let w=6;w<=last;w++){
 const weekRecords={};
 for(const [id,now] of Object.entries(scoresByWeek[w])){
  const prior=[];for(let g=now.games-1;g>=Math.max(1,now.games-4);g--){const v=observations[id]?.[g];if(!Number.isFinite(v))break;prior.push({games:g,score:v});}
  weekRecords[id]={games:now.games,raw:now.score,prior};
 }
 const evidence={...compact.idpProductionEvidence,sourceModel:'research-neutral-raw-v1',sourceBlob,completedWeek:w,records:weekRecords};
 fs.writeFileSync('/tmp/idp-terminal/'+variant+'-'+w+'.json',JSON.stringify(evidence));
}
console.log('IDP_NEUTRAL_EVIDENCE_BUILT '+variant+' '+Object.keys(records).length);
`;
candidateBuilder=replaceOnce(candidateBuilder,"const target=process.argv[3]||path.join(root,'offense-history.json');",neutralExport+"\nconst target=process.argv[3]||path.join(root,'offense-history.json');");
fs.writeFileSync('scripts/.idp-neutral-evidence.generated.mjs',candidateBuilder);
for(const variant of rollingVariants.filter(v=>v!=='neutralRollLong'))execFileSync(process.execPath,['scripts/.idp-neutral-evidence.generated.mjs',fixtureRoot,'/tmp/idp-terminal/'+variant+'-rebuilt.json'],{stdio:'inherit',env:{...process.env,IDP_RESEARCH_VARIANT:variant,IDP_RESEARCH_BLOB:candidateBlob}});
model=replaceOnce(model,' const evidence=state.sleeperHistory?.idpProductionEvidence;',' const researchRolling='+JSON.stringify(rollingVariants)+'.includes(globalThis.__idpResearchVariant);\n const evidence=researchRolling?globalThis.__idpResearchRollingEvidence:state.sleeperHistory?.idpProductionEvidence;');
model=replaceOnce(model,' if(eligibility){',' if(eligibility&&(researchRolling||!globalThis.__idpResearchVariant||["deployed","taper","wideTaper"].includes(globalThis.__idpResearchVariant))){');
model=replaceOnce(model,"evidence.sourceModel==='idp-v102-sample-maturity-v101-role-growth-lineage'&&evidence.sourceBlob==='83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974'","(researchRolling?evidence.sourceModel==='research-neutral-raw-v1'&&evidence.sourceBlob==="+JSON.stringify(candidateBlob)+":evidence.sourceModel==='idp-v102-sample-maturity-v101-role-growth-lineage'&&evidence.sourceBlob==='83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974')");
model=replaceOnce(model,'record.prior.slice(0,2)','record.prior.slice(0,researchRolling&&(globalThis.__idpResearchVariant==="neutralRollLong"||String(globalThis.__idpResearchVariant).startsWith("anchor")||String(globalThis.__idpResearchVariant).startsWith("legacyLong"))?4:2)');
model=replaceOnce(model,'const weights=[.50,.30,.20].slice(0,values.length);','const weights=(researchRolling&&(globalThis.__idpResearchVariant==="neutralRollLong"||String(globalThis.__idpResearchVariant).startsWith("anchor")||String(globalThis.__idpResearchVariant).startsWith("legacyLong"))?[.35,.25,.18,.13,.09]:[.50,.30,.20]).slice(0,values.length);');
model=replaceOnce(model,'weights:[.50,.30,.20].slice(0,values.length),value:out.value','weights:(researchRolling&&(globalThis.__idpResearchVariant==="neutralRollLong"||String(globalThis.__idpResearchVariant).startsWith("anchor")||String(globalThis.__idpResearchVariant).startsWith("legacyLong"))?[.35,.25,.18,.13,.09]:[.50,.30,.20]).slice(0,values.length),value:out.value');
model=replaceOnce(model,'masterRankCache=null;valueCache.clear();fitCache.clear();stageCache.clear();','window.__idpResearchReset=()=>{masterRankCache=null;valueCache.clear();fitCache.clear();stageCache.clear();};\nmasterRankCache=null;valueCache.clear();fitCache.clear();stageCache.clear();');
// Compare partial, maturity-dependent neutral-score adoption against verified
// V103 production. Capture the exact deployed score in each frozen scenario;
// never use yesterday's market prices or invented production.
model=replaceOnce(model,' scoreCache25.set(id,out);return out;',String.raw`
 const researchVariant=String(globalThis.__idpResearchVariant||'deployed');
 if(researchVariant==='deployed')globalThis.__idpResearchBaselineScores?.set(id,out.value);
 if(researchVariant.startsWith('hybrid')&&eligibility){
   const previous=globalThis.__idpResearchBaselineScores?.get(id);
   if(!Number.isFinite(previous))throw Error('Missing frozen deployed production '+id);
   const share=researchVariant==='hybridQuarter'?.25:researchVariant==='hybridHalf'?.50*clamp25(0,(games-6)/6,1):researchVariant==='hybridLate'?clamp25(0,(games-8)/5,1):clamp25(0,(games-6)/6,1);
   const neutral=out.value;
   out={...out,value:previous+(neutral-previous)*share,idpResearchHybrid:{deployed:previous,neutral,share}};
 }
 scoreCache25.set(id,out);return out;`);
fs.writeFileSync('valuation-idp-v25-perf.js',model);

// Diagnose the coupled V65 confidence cutoff and V72 binary shield without
// altering the live scorer, its historical evidence, or the canonical currency.
const taperEnabled='["taper","wideTaper","neutralTaper","rawTaper","neutral45","neutral35","neutral60","neutralWide","neutralKernel2","hybridQuarter","hybridHalf","hybridRamp","hybridLate","neutralRoll35","neutralRoll40","neutralRollLong","anchorRoll45","anchorRoll55","anchorRole45","anchorRole55","legacyLong","legacyLongLate","anchorRole45Late","anchorRole55Late"].includes(globalThis.__idpResearchVariant)';
const youngPath='valuation-idp-v36.js',shieldPath='valuation-idp-v43.js';
let young=read(youngPath),shield=read(shieldPath);
young=replaceOnce(young,'ev>=.90||baseline>=700','(ev>=.90&&!('+taperEnabled+'))||baseline>=700');
young=replaceOnce(young,'const taper=clamp(0,(700-baseline)/150,1),appliedBonus=bonus*taper;', 'const taper=clamp(0,(700-baseline)/150,1),confidenceTaper=('+taperEnabled+')?(String(globalThis.__idpResearchVariant).endsWith("Late")?clamp(0,(1-ev)/.10,1):clamp(0,(.95-ev)/(["wideTaper","neutralWide"].includes(globalThis.__idpResearchVariant)?.15:.10),1)):1,appliedBonus=bonus*taper*confidenceTaper;');
young=replaceOnce(young,'idpYoungProjectionBaselineTaperV85:Number(taper.toFixed(4)),','idpYoungProjectionBaselineTaperV85:Number(taper.toFixed(4)),idpResearchConfidenceTaper:confidenceTaper,idpResearchYoungSupport:confidenceTaper*taper,');
shield=replaceOnce(shield,'||Boolean(prod.idpYoungProjectionV65)||','||(!('+taperEnabled+')&&Boolean(prod.idpYoungProjectionV65))||');
shield=replaceOnce(shield,"if(emerging&&role==='EDGE')","if(("+taperEnabled+")&&prod.idpYoungProjectionV65){const support=clamp(0,Number(prod.idpResearchYoungSupport)||0,1);if(role==='EDGE')s=Math.max(s,(ev<.10?.40:.50)*ageWeight*support);if(role==='LB')s=Math.max(s,(ev<.10?.25:.35)*ageWeight*support);}if(emerging&&role==='EDGE')");
// Freeze the winning model as release-shaped source in a NON-SERVED directory.
// This is a candidate export, not a new runtime/archive identity approval.
const staged='/tmp/idp-terminal/fixed-candidate';
fs.mkdirSync(staged,{recursive:true});
let fixedShare=replaceOnce(neutralShare,'  const researchVariant=globalThis.__idpResearchVariant;\n','');
fixedShare=replaceOnce(fixedShare,"  const anchored=String(researchVariant).startsWith('anchor');\n",'');
fixedShare=replaceOnce(fixedShare,"  const stronger=anchored&&String(researchVariant).startsWith('anchorRole');\n",'');
fixedShare=replaceOnce(fixedShare,'(stronger?.15:.30)','.30');
fixedShare=replaceOnce(fixedShare,neutralShare.split('\n').find(l=>l.includes('const baseShare=')),'  const baseShare=Math.min(v75CurrentShare,.35);');
fixedShare=replaceOnce(fixedShare,neutralShare.split('\n').find(l=>l.includes('const maxShare=')),'  const maxShare=.70;');
let fixedRaw=replaceOnce(candidateSource,originalShare,fixedShare);
const fixedPct=percentileOriginal.replace('if(!arr.length)return .5;','if(!arr.length)return .5;let total=0;for(const v of arr)total+=clamp25(0,(x-v+1)/2,1);return clamp25(.01,total/arr.length,.99);');
fixedRaw=replaceOnce(fixedRaw,percentileOriginal,fixedPct);
const fixedRawBlob=blob(fixedRaw);
let fixedModel=replaceOnce(original,originalShare,fixedShare);
fixedModel=replaceOnce(fixedModel,percentileOriginal,fixedPct);
fixedModel=replaceOnce(fixedModel,"evidence.sourceModel==='idp-v102-sample-maturity-v101-role-growth-lineage'&&evidence.sourceBlob==='83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974'","evidence.sourceModel==='research-neutral-fixed-raw-v1'&&evidence.sourceBlob==="+JSON.stringify(fixedRawBlob));
fixedModel=replaceOnce(fixedModel,'record.prior.slice(0,2)','record.prior.slice(0,4)');
fixedModel=replaceOnce(fixedModel,'const weights=[.50,.30,.20].slice(0,values.length);','const weights=[.35,.25,.18,.13,.09].slice(0,values.length);');
fixedModel=replaceOnce(fixedModel,'weights:[.50,.30,.20].slice(0,values.length),value:out.value','weights:[.35,.25,.18,.13,.09].slice(0,values.length),value:out.value');
fixedModel=replaceOnce(fixedModel,'window.fflIdpScoringModelV94=\'v94-verified-stable-veteran\';','window.fflIdpScoringModelV94=\'research-neutral-five-game-fixed-v1\';');
let fixedYoung=replaceOnce(read(youngPath),'ev>=.90||baseline>=700','ev>=.95||baseline>=700');
fixedYoung=replaceOnce(fixedYoung,'const taper=clamp(0,(700-baseline)/150,1),appliedBonus=bonus*taper;','const taper=clamp(0,(700-baseline)/150,1),confidenceTaper=clamp(0,(.95-ev)/.10,1),appliedBonus=bonus*taper*confidenceTaper;');
fixedYoung=replaceOnce(fixedYoung,'idpYoungProjectionBaselineTaperV85:Number(taper.toFixed(4)),','idpYoungProjectionBaselineTaperV85:Number(taper.toFixed(4)),idpConfidenceTaper:Number(confidenceTaper),idpYoungContinuousSupport:confidenceTaper*taper,');
let fixedShield=replaceOnce(read(shieldPath),'||Boolean(prod.idpYoungProjectionV65)||','||');
fixedShield=replaceOnce(fixedShield,"if(emerging&&role==='EDGE')","if(prod.idpYoungProjectionV65){const support=clamp(0,Number(prod.idpYoungContinuousSupport)||0,1);if(role==='EDGE')s=Math.max(s,(ev<.10?.40:.50)*ageWeight*support);if(role==='LB')s=Math.max(s,(ev<.10?.25:.35)*ageWeight*support);}if(emerging&&role==='EDGE')");
const fixedFiles={'valuation-idp-v25-perf.js':fixedModel,'valuation-idp-v36.js':fixedYoung,'valuation-idp-v43.js':fixedShield,'raw-scorer.js':fixedRaw};
for(const [name,source] of Object.entries(fixedFiles)){
 assert.ok(!source.includes('__idpResearchVariant'),'experimental switch in '+name);
 fs.writeFileSync(staged+'/'+name,source);
 execFileSync(process.execPath,['--check',staged+'/'+name],{stdio:'inherit'});
}
fs.writeFileSync('scripts/candidates/.idp-fixed-raw.generated.js',fixedRaw);
const fixedBuilder=replaceOnce(candidateBuilder,'scripts/candidates/.idp-neutral-research.generated.js','scripts/candidates/.idp-fixed-raw.generated.js');
fs.writeFileSync('scripts/.idp-fixed-evidence.generated.mjs',fixedBuilder);
execFileSync(process.execPath,['scripts/.idp-fixed-evidence.generated.mjs',fixtureRoot,'/tmp/idp-terminal/fixed-rebuilt.json'],{stdio:'inherit',env:{...process.env,IDP_RESEARCH_VARIANT:'fixed',IDP_RESEARCH_BLOB:fixedRawBlob}});
let exact=0;
for(let w=6;w<=13;w++){
 const a=JSON.parse(read('/tmp/idp-terminal/neutralRoll35-'+w+'.json')),b=JSON.parse(read('/tmp/idp-terminal/fixed-'+w+'.json'));
 assert.deepEqual(b.records,a.records,'fixed vs research evidence W'+w);
 exact+=Object.keys(a.records).length;
 b.sourceModel='research-neutral-fixed-raw-v1';
 fs.writeFileSync(staged+'/evidence-'+w+'.json',JSON.stringify(b));
}
const manifest={status:'READ_ONLY_RESEARCH_NOT_RELEASE_APPROVAL',rawEvidenceRecords:exact,sourceBlobs:Object.fromEntries(Object.entries(fixedFiles).map(([k,v])=>[k,blob(v)])),priorProduction:archiveSha,baselineApplication:productionSha,weights:[.35,.25,.18,.13,.09],model:'neutralRollLong'};
fs.writeFileSync(staged+'/manifest.json',JSON.stringify(manifest,null,2));
console.log('IDP_FIXED_SOURCE_PARITY '+JSON.stringify(manifest));
fs.writeFileSync(youngPath,young);fs.writeFileSync(shieldPath,shield);
let code=read('scripts/value-history-headless-refresh.mjs');
code=replaceOnce(code,"const candidateModel=String(process.env.VALUE_HISTORY_CANDIDATE_MODEL||'').trim();","const candidateModel='';\nif(process.env.VALUE_HISTORY_READ_ONLY_CANDIDATE!=='1'||process.env.GITHUB_EVENT_NAME!=='pull_request')throw Error('research only');");
code=replaceOnce(code,"  if(req.method!=='POST')return historyReadStub(url);","  if(req.method!=='POST')return historyReadStub(url);\n  return json({ok:false,error:'Research: no history writes'},403);");
code=replaceOnce(code,"  const suffix=url.pathname.replace(/^\\/sleeper-data\\//,'');","  const suffix=url.pathname.replace(/^\\/sleeper-data\\//,'');\n  if(suffix==='offense-history.json')return new Response(readFileSync('/tmp/idp-terminal/w13.json'),{headers:{'content-type':'application/json'}});");
const mark="  if(process.env.IDP_AUDIT_SPOTLIGHT==='1'){",i=code.indexOf(mark),j=code.lastIndexOf('}finally{');assert.ok(i>0&&j>i);
const research=String.raw`
  const input12=JSON.parse(readFileSync('/tmp/idp-terminal/prefix-12.json','utf8')),input13=JSON.parse(readFileSync('/tmp/idp-terminal/w13.json','utf8'));
  const prefixInputs=Array.from({length:7},(_,i)=>JSON.parse(readFileSync('/tmp/idp-terminal/prefix-'+(i+6)+'.json','utf8')));
  const rollingEvidence=Object.fromEntries(['neutralRoll35','neutralRoll40',"anchorRoll45","anchorRoll55","anchorRole45","anchorRole55","legacyLong","legacyLongLate","anchorRole45Late","anchorRole55Late"].map(v=>[v,Object.fromEntries(Array.from({length:8},(_,i)=>[i+6,JSON.parse(readFileSync('/tmp/idp-terminal/'+v+'-'+(i+6)+'.json','utf8'))]))]));
  const report=await page.evaluate(({input12,input13,prefixInputs,rollingEvidence})=>{
   const st=window.state,baseStats=st.stats,baseHistory=st.sleeperHistory,baseConsensus=st.consensusComposite,baseRankings=st.rankings,baseAssets=st.allAssets,basePlayers=st.players;
   if(baseHistory.completedWeek!==13)throw Error('Expected finalized week 13');
   const IDP=new Set(['DL','DE','DT','EDGE','NT','LB','ILB','MLB','OLB','DB','CB','S','SS','FS']);
   const isIDP=id=>{const p=basePlayers[id]||{};return window.groupPos({type:'player',id})==='IDP'&&[p.position,...(p.fantasy_positions||[])].some(x=>IDP.has(String(x).toUpperCase()))};
   const rows=()=>{if(globalThis.__idpResearchVariant==='deployed')globalThis.__idpResearchBaselineScores=new Map();window.__idpResearchReset();if(!window.modeledPlayerValuesV319.refresh(true))throw Error('Canonical rebuild failed');const ranked=window.ensureMaster(),cv=window.tradeValueNormalizationV139,history=window.valueHistoryV331;
    return ranked.map((z,i)=>{const id=String(z.x.id),p=z.production||{},a=isIDP(id)?window.idpScoringAudit(id):null,v=cv.canonicalValue(z.x);if(!Number.isFinite(v)||v<120||v>9999)throw Error('canonical range '+id);if(history.currentEvaluatorValue(z.x)!==v||history.hindsightValue(z.x,null)!==v||window.baseValue(z.x)!==v||window.packageValue([z.x])!==v)throw Error('consumer parity '+id);for(const engine of ['tradeEngine96','tradeEngine98','tradeEngine99'])if(typeof window[engine]?.assetValue==='function'&&window[engine].assetValue(z.x)!==v)throw Error('engine parity '+engine+' '+id);return{id,name:basePlayers[id]?.full_name||basePlayers[id]?.name||id,age:Number.isFinite(Number(basePlayers[id]?.age))&&Number(basePlayers[id]?.age)>0?Number(basePlayers[id].age):null,nflPosition:basePlayers[id]?.position||null,fantasyPositions:basePlayers[id]?.fantasy_positions||[],seasons:(a?.seasons||[]).map(x=>({season:x.season,games:x.games,ppg:x.ppg,assignedWeight:x.assignedWeight,currentSeason:!!x.currentSeason})),position:window.groupPos(z.x),value:v,rank:i+1,consensus:z.consensus??null,terminal:z.marketPrecisionValueV386??z.value,production:a?.productionValue??null,ppg:a?.seasons?.find(s=>s.currentSeason)?.ppg??null,weight:p.m?.currentSeasonWeight??null,smooth:p.idpProductionSmoothing??null,games:a?.seasons?.find(s=>s.currentSeason)?.games??null,weightedPpg:a?.v25RuntimeTrace?.weightedPpg??null,confidence:a?.v25RuntimeTrace?.confidence??null,context:a?.otherContextValue??null,modelBlend:a?.finalValue??null,roleSupport:p.m?.verifiedRoleGrowthSupport??null,evidence:p.idpEvidenceV53??null,youngSupport:p.idpResearchYoungSupport??null,hybrid:p.idpResearchHybrid??null,legacyPpg:p.m?.legacyPpg??null,stageFactors:Object.fromEntries(Object.entries(p).filter(([k,v])=>/^idp.*(?:Factor|Shield|Baseline)V\d+$/.test(k)&&typeof v==='number'))};});};
   globalThis.__idpResearchVariant='deployed';const baseline=rows();
   const baseById=new Map(baseline.map(x=>[x.id,x]));
   if(baseById.size!==baseline.length)throw Error('Duplicate player IDs in baseline');
   const populationDiff=(a,b)=>{const left=new Set(a.map(r=>r.id)),right=new Set(b.map(r=>r.id));return{from:a.length,to:b.length,removed:[...left].filter(id=>!right.has(id)),added:[...right].filter(id=>!left.has(id))};};
   const population={};
   const variantRows={};
   const variants=['deployed','wideTaper','neutral35','neutralRoll35','neutralRoll40','neutralRollLong',"anchorRoll45","anchorRoll55","anchorRole45","anchorRole55","legacyLong","legacyLongLate","anchorRole45Late","anchorRole55Late"];
   const setVariant=(v,w)=>{globalThis.__idpResearchVariant=v;globalThis.__idpResearchRollingEvidence=rollingEvidence[v==='neutralRollLong'?'neutralRoll35':v]?.[w]||null;};
   const checkEvidence=(rs,v,w)=>{if(!v.startsWith('neutralRoll')&&!v.startsWith('anchor')&&!v.startsWith('legacyLong'))return;for(const row of rs){if(row.smooth?.status==='current-production-parity-failed'||row.smooth?.status==='no-verified-production-evidence')throw Error('Neutral evidence missing or mismatched '+v+' '+w+' '+row.id);}};
   for(const [label,compact] of [['w12',input12],['w13',input13]]){
    const current={...baseStats[2026]};for(const id of Object.keys(current))if(isIDP(id))delete current[id];for(const [id,r] of Object.entries(compact.qualifiedCurrentStats||{}))if(isIDP(id))current[id]={...r};
    // W13 is the exact loaded canonical baseline; only W12 needs a counterfactual fixture.
    st.stats=label==='w13'?baseStats:{...baseStats,[2026]:current};st.sleeperHistory=label==='w13'?baseHistory:{...baseHistory,generatedAt:compact.generatedAt,completedWeek:compact.completedWeek,weightPlan:compact.weightPlan,idpProductionEvidence:compact.idpProductionEvidence};
    for(const variant of variants){
      setVariant(variant,compact.completedWeek);const rs=rows();checkEvidence(rs,variant,compact.completedWeek);
      if(new Set(rs.map(r=>r.id)).size!==rs.length)throw Error('Duplicate player IDs '+label+' '+variant);
      const reference=variant==='deployed'?baseline:variantRows[label+'-deployed'];
      const diff=populationDiff(reference,rs);population[label+'-'+variant]=diff;
      if((variant!=='deployed'||label==='w13')&&(diff.added.length||diff.removed.length))throw Error('Candidate or W13 baseline changed eligibility '+label+' '+variant+' '+JSON.stringify(diff));
      if(st.consensusComposite!==baseConsensus||st.rankings!==baseRankings||st.allAssets!==baseAssets||st.players!==basePlayers)throw Error('frozen sources changed');
      if(variant!=='deployed'){const expected=new Map(reference.map(x=>[x.id,x]));for(const row of rs){const b=expected.get(row.id);if(row.ppg!==b.ppg||row.games!==b.games||row.consensus!==b.consensus)throw Error('Candidate altered actual scoring or consensus '+label+' '+variant+' '+row.id);if(row.position!=='IDP'&&row.terminal!==b.terminal)throw Error('Candidate changed offensive terminal score '+row.id);}}
      variantRows[label+'-'+variant]=rs;
    }
   }
   const repeat=variantRows['w13-deployed'];for(const r of repeat){const b=baseById.get(r.id);if(r.value!==b.value||r.rank!==b.rank||r.terminal!==b.terminal)throw Error('baseline replay mismatch '+r.id)}
   const summary={};
   const controlIds=['11667','11669','8329','3973','10898','5908','11752','8343'];
   const traces=Object.fromEntries(variants.map(v=>[v,controlIds.map(id=>({id,name:basePlayers[id]?.full_name||id,week12:variantRows['w12-'+v].find(x=>x.id===id)||null,week13:variantRows['w13-'+v].find(x=>x.id===id)||null}))]));
   const stats=xs=>{const a=xs.map(Math.abs).sort((a,b)=>a-b);return{n:a.length,mean:a.reduce((s,v)=>s+v,0)/a.length,p95:a[Math.floor((a.length-1)*.95)],max:a.at(-1),atLeast500:a.filter(x=>x>=500).length,atLeast1000:a.filter(x=>x>=1000).length}};
   for(const variant of variants){
    const prior=new Map(variantRows['w12-'+variant].map(x=>[x.id,x])),next=variantRows['w13-'+variant],common=next.filter(r=>prior.has(r.id)),idp=common.filter(r=>r.position==='IDP'),off=common.filter(r=>r.position!=='IDP');
    const sameWeek=variantRows['w13-deployed'],sameWeekById=new Map(sameWeek.map(r=>[r.id,r])),priorDeployedById=new Map(variantRows['w12-deployed'].map(r=>[r.id,r]));
    const changes=idp.map(r=>({id:r.id,delta:r.value-prior.get(r.id).value,ppg:r.ppg==null||prior.get(r.id).ppg==null?null:r.ppg-prior.get(r.id).ppg,from:prior.get(r.id),to:r}));
    summary[variant]={commonPopulation:common.length,week12Population:prior.size,week13Population:next.length,offenseWeek12CandidateImpact:stats(variantRows['w12-'+variant].filter(r=>r.position!=='IDP').map(r=>r.value-priorDeployedById.get(r.id).value)),offenseWeek12CandidateTerminalChanges:variantRows['w12-'+variant].filter(r=>r.position!=='IDP'&&r.terminal!==priorDeployedById.get(r.id).terminal).length,idpWeekly:stats(changes.map(x=>x.delta)),unchangedGames:stats(changes.filter(x=>x.from.games===x.to.games&&x.ppg===0).map(x=>x.delta)),playedGames:stats(changes.filter(x=>x.from.games!=null&&x.to.games>x.from.games).map(x=>x.delta)),modestPpg:stats(changes.filter(x=>x.ppg!=null&&Math.abs(x.ppg)<=1).map(x=>x.delta)),offenseWeekly:stats(off.map(r=>r.value-prior.get(r.id).value)),offenseTerminalChanges:off.filter(r=>r.terminal!==prior.get(r.id).terminal).length,offenseCandidateImpact:stats(next.filter(r=>r.position!=='IDP').map(r=>r.value-sameWeekById.get(r.id).value)),offenseCandidateTerminalChanges:next.filter(r=>r.position!=='IDP'&&r.terminal!==sameWeekById.get(r.id).terminal).length,idpCandidateImpact:stats(next.filter(r=>r.position==='IDP').map(r=>r.value-sameWeekById.get(r.id).value)),turner:changes.find(x=>x.id==='11667'),latu:changes.find(x=>x.id==='11669'),week12IdpCandidateImpact:stats(variantRows['w12-'+variant].filter(r=>r.position==='IDP').map(r=>r.value-priorDeployedById.get(r.id).value)),largest:changes.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,8).map(x=>({id:x.id,delta:x.delta,ppg:x.ppg}))};
   }
   // Additional validation: seven consecutive transitions over a single immutable
   // data vintage, avoiding selection based solely on the W12-W13 incident.
   const historicalVariants=variants;
   const historic={};
   for(const compact of [...prefixInputs,input13]){
    const w=compact.completedWeek,current={...baseStats[2026]};
    for(const id of Object.keys(current))if(isIDP(id))delete current[id];
    for(const [id,r] of Object.entries(compact.qualifiedCurrentStats||{}))if(isIDP(id))current[id]={...r};
    st.stats=w===13?baseStats:{...baseStats,[2026]:current};
    st.sleeperHistory=w===13?baseHistory:{...baseHistory,generatedAt:compact.generatedAt,completedWeek:w,weightPlan:compact.weightPlan,idpProductionEvidence:compact.idpProductionEvidence};
    const week=historic[w]={};
    for(const variant of historicalVariants){
     setVariant(variant,w);const rs=rows();checkEvidence(rs,variant,w);
     if(new Set(rs.map(x=>x.id)).size!==rs.length)throw Error('Duplicate prefix IDs '+w);
     if(variant!=='deployed'){
      const diff=populationDiff(week.deployed,rs);if(diff.added.length||diff.removed.length)throw Error('Prefix eligibility changed '+w+' '+variant+' '+JSON.stringify(diff));
      const expected=new Map(week.deployed.map(x=>[x.id,x]));
      for(const row of rs){const b=expected.get(row.id);if(row.ppg!==b.ppg||row.games!==b.games||row.consensus!==b.consensus)throw Error('Prefix scoring or consensus changed '+w+' '+variant+' '+row.id);if((variant.startsWith('anchor')||variant.startsWith('legacyLong')||variant.startsWith('neutralRoll'))&&b.smooth&&!['applied','no-contiguous-prior'].includes(row.smooth?.status))throw Error('Eligible rolling evidence missing '+w+' '+variant+' '+row.id);if(row.position!=='IDP'&&row.terminal!==b.terminal)throw Error('Prefix offensive terminal changed '+row.id);}
     }else{
      for(const row of rs){if(row.smooth?.status==='current-production-parity-failed')throw Error('Prefix evidence parity failed '+w+' '+row.id);}
     }
     if(st.consensusComposite!==baseConsensus||st.rankings!==baseRankings||st.allAssets!==baseAssets||st.players!==basePlayers)throw Error('Prefix frozen inputs changed');
     week[variant]=rs;
    }
   }
   const multiweek={};
   for(const variant of historicalVariants){
    const all=[],modest=[],unchanged=[],actualGames=[],weekly=[],level=[],topLevel=[],topRank=[],trajectory=[];
    for(let w=7;w<=13;w++){
     const previous=new Map(historic[w-1][variant].map(r=>[r.id,r])),changes=[];
     for(const row of historic[w][variant]){if(row.position!=='IDP'||!previous.has(row.id))continue;const p=previous.get(row.id),d=row.value-p.value;changes.push(d);all.push(d);
      if(row.ppg!=null&&p.ppg!=null&&Math.abs(row.ppg-p.ppg)<=1)modest.push(d);
      if(row.games!=null&&row.games===p.games&&row.ppg===p.ppg)unchanged.push(d);
      if(row.games!=null&&p.games!=null&&row.games>p.games)actualGames.push(d);
     }
     weekly.push({week:w,...stats(changes)});
     const deployed=new Map(historic[w].deployed.map(r=>[r.id,r])),idps=historic[w][variant].filter(r=>r.position==='IDP'),baseIdps=historic[w].deployed.filter(r=>r.position==='IDP'),baseRanks=new Map(baseIdps.map((r,i)=>[r.id,i+1]));
     for(const [i,row] of idps.entries()){const b=deployed.get(row.id),d=row.value-b.value;level.push(d);if(baseRanks.get(row.id)<=40){topLevel.push(d);topRank.push(i+1-baseRanks.get(row.id));}}
     const t=idps.find(r=>r.id==='11667');trajectory.push({week:w,value:t?.value,rank:idps.findIndex(r=>r.id==='11667')+1,deployedValue:deployed.get('11667')?.value,deployedRank:baseRanks.get('11667')});

    }
    multiweek[variant]={weekly,all:stats(all),modest:stats(modest),unchanged:stats(unchanged),actualGames:stats(actualGames),levelShift:stats(level),establishedTop40LevelShift:stats(topLevel),establishedTop40RankShift:stats(topRank),top40MeanSigned:topLevel.reduce((n,x)=>n+x,0)/topLevel.length,turnerTrajectory:trajectory};
   }
   const base=summary.deployed;
   const screening=Object.fromEntries(variants.filter(v=>v!=='deployed').map(v=>{const a=summary[v];return[v,{modestPpgMax:a.modestPpg.max,modestPpgMeanChange:a.modestPpg.mean-base.modestPpg.mean,unchangedGamesMax:a.unchangedGames.max,overallMeanChange:a.idpWeekly.mean-base.idpWeekly.mean,week13LevelShift:a.idpCandidateImpact,turnerDelta:a.turner?.delta,latuDelta:a.latu?.delta}]}));
   st.stats=baseStats;st.sleeperHistory=baseHistory;globalThis.__idpResearchVariant='deployed';rows();
   return{fixedExpected:Object.fromEntries(Object.entries(historic).map(([w,variants])=>[w,variants.neutralRollLong.map(({id,value,rank,terminal,production,ppg,games,consensus,smooth})=>({id,value,rank,terminal,production,ppg,games,consensus,smooth}))])),frozenState:JSON.parse(JSON.stringify({stats:baseStats,sleeperHistory:baseHistory,consensusComposite:baseConsensus,rankings:baseRankings,allAssets:baseAssets,players:basePlayers,league:st.league,rosters:st.rosters,users:st.users})),population:baseline.length,populationDiffs:population,traces,screening,multiweek,sourceCount:window.__fllConsensusRefresh.successful,summary,variants:variantRows,limitation:'All weekly scoring prefixes use the same finalized W13 vintage; W12 historical weight plan changes for all positions; offense season stats frozen to W13. Consensus and roster metadata held constant; candidates must preserve deployed eligibility within each week. Week-to-week movement is measured on common players only; entry/exit IDs are reported separately. Not historic live prices.'};
  },{input12,input13,prefixInputs,rollingEvidence});
  writeFileSync('/tmp/idp-terminal/fixed-inputs.json',JSON.stringify({expected:report.fixedExpected,state:report.frozenState}));
  delete report.fixedExpected;delete report.frozenState;
  writeFileSync('/tmp/idp-terminal/replay.json',JSON.stringify(report));
  console.log('IDP_TERMINAL_REPLAY '+JSON.stringify({population:report.population,populationDiffs:report.populationDiffs,sourceCount:report.sourceCount,screening:report.screening,summary:report.summary,limitation:report.limitation}));
    console.log('IDP_STAGE_TRACE '+JSON.stringify(Object.fromEntries(Object.entries(report.traces).map(([k,rs])=>[k,rs.filter(r=>['11667','11669'].includes(r.id))]))));
  console.log('IDP_MULTI_WEEK_REPLAY '+JSON.stringify(report.multiweek));
  console.log('IDP_TERMINAL_REPLAY_PASS read-only research, not release acceptance');
`;
// Run fixed, switch-free sources in a fresh browser process, with exactly
// the same serialized scoring, roster and consensus inputs from research.
const fixedReplay=String.raw`
  const fixture=JSON.parse(readFileSync('/tmp/idp-terminal/fixed-inputs.json','utf8'));
  const weeks=Array.from({length:8},(_,i)=>{const w=i+6;return{w,compact:JSON.parse(readFileSync('/tmp/idp-terminal/'+(w===13?'w13':'prefix-'+w)+'.json','utf8')),evidence:JSON.parse(readFileSync('/tmp/idp-terminal/fixed-candidate/evidence-'+w+'.json','utf8'))}});
  const parity=await page.evaluate(({fixture,weeks})=>{
    const st=window.state, frozen=fixture.state;
    if(window.fflIdpScoringModelV94!=='research-neutral-five-game-fixed-v1')throw Error('Fixed browser source not loaded');
    if(globalThis.__idpResearchVariant!==undefined)throw Error('Research variant leaked into fixed browser');
    const IDP=new Set(['DL','DE','DT','EDGE','NT','LB','ILB','MLB','OLB','DB','CB','S','SS','FS']);
    const isIDP=id=>{const p=frozen.players[id]||{};return window.groupPos({type:'player',id})==='IDP'&&[p.position,...(p.fantasy_positions||[])].some(x=>IDP.has(String(x).toUpperCase()))};
    Object.assign(st,frozen);
    const byWeek=[];
    const verifySurfaces=(w,ranked,cv,history)=>{
      const current=history.currentRows(),truth=new Map(current.map(r=>[String(r.id),r]));
      if(truth.size!==ranked.length||current.length!==truth.size)throw Error('History population mismatch '+w);
      const modeled=window.modeledPlayerValuesV319.snapshot();
      const engines=['tradeEngine96','tradeEngine98','tradeEngine99'].filter(n=>typeof window[n]?.assetValue==='function');
      if(!engines.length||typeof window.section1V130?.fair!=='function'||typeof window.playerValuesV139?.homeTopPlayers!=='function')throw Error('Finder/Evaluator/Player Values consumer unavailable');
      const equal=(where,id,actual,expected)=>{if(actual!==expected)throw Error('Site-wide '+where+' mismatch W'+w+' '+id+' actual '+actual+' expected '+expected);};
      const archived=current.map(r=>({...r,value:r.value+17,overall:r.overall+1,posRank:r.posRank+1,delta7:23}));
      const archiveBefore=JSON.stringify(archived);
      const market=history.liveMarketRowsV97(archived),full=history.liveFullMarketRowsV97(archived);
      if(market.length!==truth.size||full.length!==truth.size)throw Error('Market coverage mismatch '+w);
      for(const rows of [market,full])for(const row of rows){
       const e=truth.get(String(row.id));
       for(const key of ['value','overall','pos','posRank'])equal('Market live '+key,row.id,row[key],e[key]);
       equal('Market historical value',row.id,row.recordedValue,e.value+17);equal('Market historical rank',row.id,row.recordedOverall,e.overall+1);equal('Market historic delta',row.id,row.delta7,23);
      }
      equal('Archive immutability','all',JSON.stringify(archived),archiveBefore);
      for(const [i,z] of ranked.entries()){
        const id=String(z.x.id),e=truth.get(id),v=cv.canonicalValue(z.x);
        equal('Value History',id,e.value,v);equal('Value History rank',id,e.overall,i+1);
        equal('Player normalization',id,cv.playerValue(z.x),v);equal('Model map',id,modeled.get(id),v);
        for(const name of engines)equal(name,id,window[name].assetValue(z.x),v);
        // Current hindsight must also use canonical values for an actual trade context.
        equal('Trade History current hindsight',id,history.hindsightValue(z.x,{season:2025,created:Date.UTC(2025,9,1)}),v);
        // Individual player history uses the same current metadata.
        if(w===13){const meta=history.livePlayerMeta(id);equal('Player history current value',id,meta.value,v);equal('Player history current rank',id,meta.overall,e.overall);equal('Player history position rank',id,meta.posRank,e.posRank);}
      }
      const top=window.playerValuesV139.homeTopPlayers(10);
      if(!top.length)throw Error('Empty Home player list');
      for(const row of top){const e=truth.get(String(row.id));equal('Home value',row.id,row.value,e.value);equal('Home rank',row.id,row.rank,e.overall);equal('Home position rank',row.id,row.posRank,e.posRank);}
      const teams=history.currentTeamRows(current),totals=new Map((st.teams||[]).map(t=>[String(t.id),{value:0,count:0}]));
      for(const a of st.allAssets||[]){if(a.type!=='player')continue;const t=totals.get(String(a.owner||'')),r=truth.get(String(a.id));if(t&&r){t.value+=r.value;t.count++;}}
      if(teams.length!==32||totals.size!==32)throw Error('Team coverage mismatch '+w);
      for(const t of teams){const e=totals.get(String(t.id));equal('Track My Team total',t.id,t.value,e.value);equal('Track My Team player count',t.id,t.player_count,e.count);}
      const pool=(st.allAssets||[]).filter(a=>a.type==='player'&&truth.has(String(a.id))),sample=pool.slice(0,10);
      if(sample.length!==10)throw Error('Insufficient trade package assets');
      const sum=sample.reduce((n,a)=>n+truth.get(String(a.id)).value,0);
      equal('Finder/Evaluator package','sample',cv.canonicalPackageValue(sample),sum);equal('Global package','sample',window.packageValue(sample),sum);
      const picks=history.currentPickRows(),pickMap=new Map((st.allAssets||[]).filter(a=>a.type==='pick').map(a=>[String(a.id),a]));
      if(picks.length<96)throw Error('Pick snapshot coverage');
      for(const p of picks){const a=pickMap.get(String(p.id));if(!a)throw Error('Missing pick '+p.id);equal('Pick snapshot',p.id,p.value,cv.canonicalValue(a));}
      return{players:truth.size,market:market.length,fullMarket:full.length,teams:teams.length,picks:picks.length,engines,home:top.length,archiveUnchanged:true};
    };
    for(const {w,compact,evidence} of weeks){
      const current={...frozen.stats[2026]};
      for(const id of Object.keys(current))if(isIDP(id))delete current[id];
      for(const [id,r] of Object.entries(compact.qualifiedCurrentStats||{}))if(isIDP(id))current[id]={...r};
      st.stats=w===13?frozen.stats:{...frozen.stats,[2026]:current};
      st.sleeperHistory={...frozen.sleeperHistory,generatedAt:compact.generatedAt,completedWeek:w,weightPlan:compact.weightPlan,idpProductionEvidence:evidence};
      masterRankCache=null;valueCache.clear();fitCache.clear();stageCache.clear();
      if(!window.modeledPlayerValuesV319.refresh(true))throw Error('Fixed canonical rebuild failed '+w);
      const ranked=window.ensureMaster(),cv=window.tradeValueNormalizationV139,history=window.valueHistoryV331;
      const expected=new Map(fixture.expected[w].map(r=>[r.id,r]));
      if(ranked.length!==expected.size)throw Error('Fixed population mismatch '+w+' '+ranked.length+' '+expected.size);
      let checked=0,applied=0,eligible=0,noPrior=0;
      for(const [i,z] of ranked.entries()){
        const id=String(z.x.id),p=z.production||{},a=isIDP(id)?window.idpScoringAudit(id):null,v=cv.canonicalValue(z.x),e=expected.get(id);
        const actual={id,value:v,rank:i+1,terminal:z.marketPrecisionValueV386??z.value,production:a?.productionValue??null,ppg:a?.seasons?.find(s=>s.currentSeason)?.ppg??null,games:a?.seasons?.find(s=>s.currentSeason)?.games??null,consensus:z.consensus??null,smooth:p.idpProductionSmoothing??null};
        if(!e)throw Error('Fixed unexpected player '+w+' '+id);
        for(const key of Object.keys(actual)){
          if(key==='smooth'){if(JSON.stringify(actual.smooth)!==JSON.stringify(e.smooth))throw Error('Fixed smoothing parity '+w+' '+id+' '+JSON.stringify({actual:actual.smooth,expected:e.smooth}));}
          else if(actual[key]!==e[key])throw Error('Fixed '+key+' parity '+w+' '+id+' '+JSON.stringify({actual:actual[key],expected:e[key]}));
        }
        if(history.currentEvaluatorValue(z.x)!==v||history.hindsightValue(z.x,null)!==v||window.baseValue(z.x)!==v||window.packageValue([z.x])!==v)throw Error('Fixed consumer parity '+id);
        const auditedSmoothing=a?.v25RuntimeTrace?.productionSmoothing??null;
        if(actual.smooth&&JSON.stringify(auditedSmoothing)!==JSON.stringify(actual.smooth))throw Error('Fixed audit smoothing disagrees with production '+w+' '+id);
        if(auditedSmoothing){eligible++;if(auditedSmoothing.status==='applied')applied++;else if(auditedSmoothing.status==='no-contiguous-prior')noPrior++;else throw Error('Fixed evidence not verified '+w+' '+id+' '+auditedSmoothing.status);}
        if(a?.seasons?.some(s=>s.currentSeason&&Number(s.games)>=2)&&a?.qualifyingSeasons>0&&!auditedSmoothing)throw Error('Fixed eligible scorer has no evidence status '+w+' '+id);
        checked++;
      }
      if(!eligible||eligible!==applied+noPrior)throw Error('Fixed incomplete verified evidence coverage '+w);
      const surfaces=verifySurfaces(w,ranked,cv,history);
      byWeek.push({week:w,checked,eligible,applied,noPrior,surfaces});
    }
    return{byWeek,total:byWeek.reduce((n,r)=>n+r.checked,0),eligible:byWeek.reduce((n,r)=>n+r.eligible,0),applied:byWeek.reduce((n,r)=>n+r.applied,0),noPrior:byWeek.reduce((n,r)=>n+r.noPrior,0)};
  },{fixture,weeks});
  writeFileSync('/tmp/idp-terminal/fixed-parity.json',JSON.stringify(parity));
  console.log('IDP_FIXED_BROWSER_PARITY_PASS '+JSON.stringify(parity));
`;
let fixedCollector=code.slice(0,i)+fixedReplay+code.slice(j);
fixedCollector=replaceOnce(fixedCollector,"if(suffix==='offense-history.json')return new Response(readFileSync('/tmp/idp-terminal/w13.json'),{headers:{'content-type':'application/json'}});","if(suffix==='offense-history.json'){const compact=JSON.parse(readFileSync('/tmp/idp-terminal/w13.json','utf8'));compact.idpProductionEvidence=JSON.parse(readFileSync('/tmp/idp-terminal/fixed-candidate/evidence-13.json','utf8'));return new Response(JSON.stringify(compact),{headers:{'content-type':'application/json'}});}");
fs.writeFileSync('scripts/.idp-fixed-browser.generated.mjs',fixedCollector);
code=code.slice(0,i)+research+code.slice(j);
fs.writeFileSync('scripts/.idp-terminal-replay.generated.mjs',code);
