// Isolated candidate acceptance, using the actual canonical browser runtime.
// No publishing and no history writes. All candidate assets are intercepted
// locally; source tree and deployed assets remain untouched.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const original=fs.readFileSync(new URL('./value-history-headless-refresh.mjs',import.meta.url),'utf8');
const one=(s,a,b)=>{assert.equal(s.split(a).length,2,'source mismatch: '+a);return s.replace(a,b)};
const boundary="  if(process.env.IDP_AUDIT_SPOTLIGHT==='1'){";
assert.equal(original.split(boundary).length,2);
let head=original.split(boundary)[0];
head=head.replace("if(req.method!=='POST')return historyReadStub(url);","if(req.method!=='POST')return historyReadStub(url);\n  return json({ok:false,error:'research history writes disabled'},403);");
assert.ok(head.includes('research history writes disabled'));
head=one(head,"  const suffix=url.pathname.replace(/^\\/sleeper-data\\//,'');",`  const suffix=url.pathname.replace(/^\\/sleeper-data\\//,'');
  if(suffix==='offense-history.json')return new Response(readFileSync(process.env.IDP_SMOOTHING_COMPACT),{status:200,headers:{'content-type':'application/json','cache-control':'no-store'}});`);
head=one(head,"  const response=await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:120000});",`  const candidateScorer=readFileSync('scripts/candidates/valuation-idp-v25-perf-yw3.js','utf8');
  const candidateClient=readFileSync('scripts/candidates/sleeper-history-client-v22-yw3.js','utf8');
  const intercepted={scorer:0,client:0};
  await page.route('**/valuation-idp-v25-perf.js*',async route=>{intercepted.scorer++;await route.fulfill({status:200,contentType:'application/javascript',body:candidateScorer});});
  await page.route('**/sleeper-history-client-v22.js*',async route=>{intercepted.client++;await route.fulfill({status:200,contentType:'application/javascript',body:candidateClient});});
  const response=await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:120000});
  if(intercepted.scorer!==1||intercepted.client!==1)throw Error('Unexpected candidate assets '+JSON.stringify(intercepted));`);
const tail=`
  const result=await page.evaluate(()=>{
    const st=window.state,model=window.modeledPlayerValuesV319;
    const ensure=(ok,msg)=>{if(!ok)throw Error(msg)};
    const history=st.sleeperHistory,e=history?.idpProductionEvidence;
    ensure(e?.schema===1&&e.completedWeek===history.completedWeek&&e.generatedAt===history.generatedAt,'compact evidence hydration failed');
    const rebuild=()=>{masterRankCache=null;valueCache.clear();fitCache.clear();stageCache.clear();ensure(model.refresh(true)===true,'canonical rebuild failed')};
    const capture=()=>{
      const m=model.snapshot(),master=window.ensureMaster();
      ensure(m.size===master.length,'canonical map size mismatch');
      return master.map(z=>{const id=String(z.x.id),value=m.get(id),p=z.production||{};
        ensure(Number.isFinite(value)&&value===window.baseValue(z.x),'consumer mismatch '+id);
        return {id,name:window.playerName(id),pos:window.groupPos(z.x),value,modeled:z.value,precision:z.marketPrecisionValueV386??z.value,score:p.value??null,trace:p.idpProductionSmoothing??null,ppg:p.m?.ppg??null,confidence:p.m?.confidence??null,context:z.context??null,consensus:z.consensus??null,samples:p.a?.seasons??null};
      });
    };
    const frozenStats=st.stats,statsJSON=JSON.stringify(st.stats),rankings=JSON.stringify(st.rankings),consensus=JSON.stringify(st.consensusComposite),picks=JSON.stringify(window.valueHistoryV331.currentPickRows());
    const live=capture();
    rebuild();ensure(JSON.stringify(live)===JSON.stringify(capture()),'non-deterministic candidate rebuild');
    st.sleeperHistory={...history,idpProductionEvidence:null};rebuild();const baseline=capture();
    const baseById=new Map(baseline.map(x=>[x.id,x]));
    let applied=0,expectedApplied=0,unavailable=0,rawParityFailures=0,offenseMax=0;
    for(const x of live){
      const b=baseById.get(x.id);ensure(!!b,'rank population changed');
      ensure(JSON.stringify(x.samples)===JSON.stringify(b.samples)&&x.ppg===b.ppg&&x.confidence===b.confidence&&x.context===b.context&&x.consensus===b.consensus,'underlying valuation evidence changed '+x.id);
      if(x.pos!=='IDP'){
        ensure(x.modeled===b.modeled&&x.precision===b.precision,'offensive modeled value changed '+x.id);
        offenseMax=Math.max(offenseMax,Math.abs(x.value-b.value));continue;
      }
      const r=e.records[x.id],shouldApply=!!(r?.prior?.length&&r.games>=2&&Number.isFinite(b.score)&&Math.abs(r.raw-b.score)<=1e-7);
      if(shouldApply)expectedApplied++;
      if(x.trace?.status==='current-production-parity-failed')rawParityFailures++;
      if(x.trace?.status==='applied'){
        applied++;ensure(shouldApply,'unverified smoothing applied '+x.id);
        const v=[b.score,...r.prior.slice(0,2).map(q=>q.score)],w=[.50,.30,.20].slice(0,v.length);
        const expected=v.reduce((a,q,i)=>a+q*w[i],0)/w.reduce((a,q)=>a+q,0);
        ensure(Math.abs(expected-x.score)<=1e-7&&x.trace.used===v.length,'weighted evidence mismatch '+x.id);
      }else{unavailable++;ensure(x.score===b.score,'missing evidence altered production '+x.id)}
    }
    ensure(applied===expectedApplied&&applied>100&&rawParityFailures===0,'candidate evidence parity '+JSON.stringify({applied,expectedApplied,rawParityFailures}));
    const rawBaseline=JSON.stringify(baseline.map(x=>[x.id,x.value,x.score]));
    for(const bad of [{...e,generatedAt:'stale'},{...e,scoringKey:'wrong'},{...e,season:e.season-1},{...e,completedWeek:e.completedWeek-1},{...e,sourceBlob:'wrong'}]){
      st.sleeperHistory={...history,idpProductionEvidence:bad};rebuild();
      ensure(JSON.stringify(capture().map(x=>[x.id,x.value,x.score]))===rawBaseline,'invalid evidence changed price');
    }
    st.sleeperHistory=history;rebuild();
    ensure(JSON.stringify(live)===JSON.stringify(capture()),'restored evidence mismatch');
    ensure(st.stats===frozenStats&&JSON.stringify(st.stats)===statsJSON&&JSON.stringify(st.rankings)===rankings&&JSON.stringify(st.consensusComposite)===consensus&&JSON.stringify(window.valueHistoryV331.currentPickRows())===picks,'frozen input or picks changed');
    const turner=live.find(x=>x.name==='Dallas Turner'),before=baseById.get(turner?.id);
    ensure(turner?.trace?.status==='applied','Turner evidence unavailable');
    return {ranked:live.length,applied,expectedApplied,unavailable,rawParityFailures,offenseMax,invalidEvidenceChecks:5,turner:{before:before.value,after:turner.value,raw:before.score,smoothed:turner.score,weightedPpg:turner.ppg,trace:turner.trace},durableWrites:0};
  });
  console.log('IDP_YW3_RUNTIME_ACCEPTANCE '+JSON.stringify(result));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
`;
fs.writeFileSync(new URL('./.idp-yw3-runtime.generated.mjs',import.meta.url),head+tail);
