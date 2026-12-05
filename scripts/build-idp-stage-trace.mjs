// Generate a disposable local-browser research runner from the actual existing
// headless collector; never invoke its snapshot/awards publication section.
// Usage: node scripts/build-idp-canonical-game-replay.mjs /tmp/ffl-replay
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {aggregateWeeks} from '../netlify/functions/ppr-scoring.mjs';
const root=process.argv[2];
assert.ok(root);
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const manifest=read('manifest.json'),weekly=read('2026/qualified-weekly-stats.json');
assert.equal(manifest.currentSeasonCompletedWeek,12);
const aggregates={};
for(const w of [10,11,12]){
 for(let k=1;k<=w;k++)assert.equal(manifest.currentSeasonQualification.weekFinalityByWeek[k].complete,true);
 aggregates[w]=aggregateWeeks(Object.fromEntries(Object.entries(weekly).filter(([k])=>Number(k)<=w)));
}
fs.writeFileSync(path.join(root,'prefixes.json'),JSON.stringify(aggregates));
const original=fs.readFileSync(new URL('./value-history-headless-refresh.mjs',import.meta.url),'utf8');
const boundary="  if(process.env.IDP_AUDIT_SPOTLIGHT==='1'){";
assert.equal(original.split(boundary).length,2);
let head=original.split(boundary)[0];
// Local browser only. The existing collector writes only local files for
// history POSTs; this research variant instead refuses them.
head=head.replace("if(req.method!=='POST')return historyReadStub(url);","if(req.method!=='POST')return historyReadStub(url);\n  return json({ok:false,error:'research history writes disabled'},403);");
assert.ok(head.includes('research history writes disabled'));
// Trace each actually loaded valuation layer without modifying its result.
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,b)};
head=replace(head,"  const response=await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:120000});",`  const traced=new Set();
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url()),file=u.pathname.split('/').pop();
    if(u.origin!==url.origin||!/^valuation-idp-v[0-9]+(?:-perf)?\\.js$|^combined-market-precision-v386\\.js$/.test(file))return route.continue();
    const response=await route.fetch();
    if(!response.ok())throw Error('valuation source unavailable '+file);
    const source=await response.text();
    traced.add(file);
    const suffix=';(()=>{const fn=masterRankings;const file='+JSON.stringify(file)+';masterRankings=function(){const rows=fn.apply(this,arguments);if(window.__idpTraceCapture){window.__idpTraceCapture[file]=rows.filter(z=>window.__idpTraceIds.includes(String(z.x.id))).map(z=>{const p=z.production||{};return {id:String(z.x.id),value:z.value,consensus:z.consensus??null,context:z.context??null,precision:z.marketPrecisionValueV386??null,productionValue:p.value??null,ppg:p.m?.ppg??null,confidence:p.m?.confidence??null,confidenceApplied:p.confidenceApplied??null,breakout:p.idpV100SourceFreeBreakout??null,preFallback:p.idpV100PreFallbackValue??null,postFallback:p.idpV100CandidateFallbackValue??null,compression:p.idpOverallTradeCurveFactorV72??null,rawCompressionInput:p.idpOverallTradeCurveBaselineV72??null};});}return rows;};})();';
    await route.fulfill({response,body:source+suffix});
  });
  const response=await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:120000});
  if(!traced.has('valuation-idp-v25-perf.js')||!traced.has('combined-market-precision-v386.js'))throw Error('Missing key source trace');`);
const tail=`
  const prefixes=JSON.parse(readFileSync(process.env.IDP_PREFIXES_FILE,'utf8'));
  const result=await page.evaluate(prefixes=>{
    const st=window.state,model=window.modeledPlayerValuesV319,year=2026;
    const ensure=(ok,msg)=>{if(!ok)throw Error(msg)};
    ensure(st.sleeperHistory?.completedWeek===12,'wrong scoring week');
    ensure(model?.ready,'no canonical runtime');
    const original=st.stats,originalPlan=JSON.stringify(st.sleeperHistory.weightPlan),consensus=JSON.stringify(st.consensusComposite),rankings=JSON.stringify(st.rankings);
    const focus=['10878','11667','8329','5908','7640','7669','8396','3973','7627','12605'];
    const clear=()=>{masterRankCache=null;valueCache.clear();fitCache.clear();stageCache.clear();};
    const snapshot=()=>Object.fromEntries(model.snapshot());
    const initial=snapshot();
    const results=[];
    for(const id of focus){
      ensure(Object.hasOwn(initial,id),'missing control '+id);
      window.__idpTraceIds=[id];
      for(const w of [10,11,12]){
        const cur=original[year][id],row=prefixes[w][id],next={...original[year]};
        if(row){next[id]=Object.fromEntries(Object.keys(cur||row).filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));}else delete next[id];
        st.stats={...original,[year]:next};
        window.__idpTraceCapture={};clear();
        ensure(model.refresh(true)===true,'canonical refresh failed');
        const rows=window.ensureMaster(),price=snapshot()[id];
        ensure(Number.isFinite(price)&&price===window.baseValue({id,type:'player'}),'canonical parity');
        ensure(window.__idpTraceCapture['valuation-idp-v25-perf.js']?.length===1,'V25 trace missing');
        results.push({id,name:window.playerName(id),week:w,games:next[id]?.gp||0,price,rank:rows.findIndex(z=>String(z.x.id)===id)+1,stages:Object.entries(window.__idpTraceCapture).map(([stage,rs])=>({stage,...rs[0]}))});
        window.__idpTraceCapture=null;
      }
    }
    st.stats={...original};clear();ensure(model.refresh(true),'restore failed');
    ensure(JSON.stringify(initial)===JSON.stringify(snapshot()),'baseline restoration mismatch');
    ensure(JSON.stringify(st.consensusComposite)===consensus&&JSON.stringify(st.rankings)===rankings&&JSON.stringify(st.sleeperHistory.weightPlan)===originalPlan,'fixed inputs changed');
    return {method:'read-only actual stage-by-stage masterRankings trace; one player scoring prefix varied; frozen current consensus and plan',ranked:Object.keys(initial).length,results};
  },prefixes);
  writeFileSync(process.env.IDP_GAME_REPLAY_REPORT,JSON.stringify(result,null,2));
  const brief=result.results.map(r=>({id:r.id,name:r.name,week:r.week,games:r.games,price:r.price,rank:r.rank,stages:r.stages.map(s=>({stage:s.stage,value:s.value})),v25:r.stages.find(s=>s.stage==='valuation-idp-v25-perf.js'),final:r.stages.at(-1)}));
  console.log('IDP_STAGE_TRACE '+JSON.stringify({ranked:result.ranked,results:brief}));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
`;
fs.writeFileSync(new URL('./.idp-stage-trace.generated.mjs',import.meta.url),head+tail);
