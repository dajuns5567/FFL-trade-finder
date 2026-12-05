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
// Research transformations, not shipped code. Each match must be unique.
const runtime=fs.readFileSync(new URL('./candidates/valuation-idp-v25-perf-l2.js',import.meta.url),'utf8');
const one=(s,a,b)=>{assert.equal(s.split(a).length,2,'runtime source changed: '+a);return s.replace(a,b)};
let instrumented=runtime;
// Research only: change the balance of covered, qualified IDP evidence.
// Fixed, observed Week-10 cohort medians center the alternate compositions;
// do not dynamically recenter after a scoring change. Keep all source-free
// and no-qualified-production cases on exact V102.
instrumented=one(instrumented,'const originalBlend=blend25(c,effectiveScoringValue,ctx.value);',`let originalBlend=blend25(c,effectiveScoringValue,ctx.value);
const variant=window.__idpSmallSampleResearchVariant,ref=window.__idpBalanceReference;
if(!sourceFree&&!noQualifiedScoring&&ref&&(variant==='X1'||variant==='X2')){
 const dc=variant==='X1'?0:.10,ds=-.15,dx=variant==='X1'?.15:.05;
 const raw=originalBlend.raw+dc*(c-ref.consensus)+ds*(effectiveScoringValue-ref.scoring)+dx*(ctx.value-ref.context);
 const centered=clamp25(c*.45,raw,Math.max(c*2.15,c+760));
 originalBlend={...originalBlend,raw,value:Math.max(1,Math.round(centered))};
}`);
fs.writeFileSync(path.join(root,'instrumented-v101.js'),instrumented);
const original=fs.readFileSync(new URL('./value-history-headless-refresh.mjs',import.meta.url),'utf8');
const boundary="  if(process.env.IDP_AUDIT_SPOTLIGHT==='1'){";
assert.equal(original.split(boundary).length,2);
let head=original.split(boundary)[0];
// Local browser only. The existing collector writes only local files for
// history POSTs; this research variant instead refuses them.
head=head.replace("if(req.method!=='POST')return historyReadStub(url);","if(req.method!=='POST')return historyReadStub(url);\n  return json({ok:false,error:'research history writes disabled'},403);");
assert.ok(head.includes('research history writes disabled'));
head=one(head,"  const response=await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:120000});",`  const instrumented=readFileSync(process.env.IDP_INSTRUMENTED_FILE,'utf8');
  let intercepted=0;
  await page.route('**/valuation-idp-v25-perf.js*',async route=>{
    intercepted++;
    await route.fulfill({status:200,contentType:'application/javascript',body:instrumented});
  });
  const response=await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:120000});
  if(intercepted!==1)throw Error('Expected exactly one instrumented IDP source request; got '+intercepted);`);
const tail=`
  const prefixes=JSON.parse(readFileSync(process.env.IDP_PREFIXES_FILE,'utf8'));
    const result=await page.evaluate((prefixes)=>{
    const st=window.state,model=window.modeledPlayerValuesV319,year=2026;
    const ensure=(ok,msg)=>{if(!ok)throw Error(msg)};
    ensure(st.sleeperHistory?.completedWeek===12,'wrong current scoring week');
    ensure(model?.ready&&typeof window.ensureMaster==='function','canonical runtime unavailable');
    const original=st.stats,originalPlan=JSON.stringify(st.sleeperHistory.weightPlan);
    const consensus=JSON.stringify(st.consensusComposite),rankings=JSON.stringify(st.rankings);
    const current=original[year];
    const idp=id=>window.groupPos({type:'player',id})==='IDP'&&
      [st.players?.[id]?.position,...(st.players?.[id]?.fantasy_positions||[])].some(x=>['DL','DE','DT','NT','EDGE','LB','ILB','MLB','OLB','DB','CB','S','SS','FS'].includes(String(x).toUpperCase()));
    const clear=()=>{masterRankCache=null;valueCache.clear();fitCache.clear();stageCache.clear();};
    const rebuild=()=>{clear();ensure(model.refresh(true)===true,'canonical map rebuild failed');};
    const capture=()=>{
      const master=window.ensureMaster(),m=model.snapshot();
      ensure(m.size===master.length,'canonical map mismatch');
      return master.map((z,i)=>{const id=String(z.x.id),value=m.get(id);
        ensure(Number.isFinite(value)&&value===window.baseValue(z.x),'consumer parity failed '+id);
        return {id,name:window.playerName(id),pos:window.groupPos(z.x),rank:i+1,value,
          modeled:z.value,precision:z.marketPrecisionValueV386??z.value,
          consensus:z.consensus??null,context:z.context??null,
          weightedPpg:z.production?.m?.ppg??null,
          support:z.production?.m?.verifiedRoleGrowthSupport??null,
          confidence:z.production?.m?.confidence??null,
          confidenceApplied:z.production?.confidenceApplied??null,
          productionValue:z.production?.value??null,
          legacyPpg:z.production?.m?.legacyPpg??null,
          uncappedPpg:z.production?.m?.uncappedPpg??null,
          sourceFreeBreakout:z.production?.idpV100SourceFreeBreakout?.verified??null,
          games:st.stats[year]?.[id]?.gp??0};
      });
    };
    const stable=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    window.__idpSmallSampleResearchVariant='V102';
    const start=capture();rebuild();const baseline=capture();
    ensure(stable(start,baseline),'baseline not deterministic');
    // Confirm the current finalized archive matches the running input for
    // IDP qualification and snaps before any counterfactual substitution.
    const mismatch=Object.keys(current).filter(id=>idp(id)&&
      ['gp','def_snp','tm_def_snp'].some(k=>Number(current[id]?.[k]||0)!==Number(prefixes[12][id]?.[k]||0)));
    ensure(!mismatch.length,'final archive mismatch '+mismatch.slice(0,10));
    const projectRow=(id,w)=>{
      const row=prefixes[w][id];if(!row)return null;
      // Keep exactly the scoring fields available in the imported runtime.
      const template=current[id]||row;
      return Object.fromEntries(Object.keys(template).filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));
    };
    const setRows=(w,only=null)=>{
      const next={...current};
      for(const id of only||Object.keys(current).filter(idp)){
        const row=projectRow(id,w);if(row)next[id]=row;else delete next[id];
      }
      st.stats={...original,[year]:next};rebuild();
      return capture();
    };
    const diffs=(a,b,oneGameOnly=false)=>{
      const prev=new Map(a.map(x=>[x.id,x]));
      return b.filter(x=>x.pos==='IDP'&&prev.has(x.id)&&(!oneGameOnly||x.games-prev.get(x.id).games===1)).map(x=>{
        const y=prev.get(x.id);return {id:x.id,name:x.name,before:y.value,after:x.value,delta:x.value-y.value,pct:100*(x.value-y.value)/y.value,rankBefore:y.rank,rankAfter:x.rank,ppgBefore:y.weightedPpg,ppgAfter:x.weightedPpg,supportBefore:y.support,supportAfter:x.support,modeledBefore:y.modeled,modeledAfter:x.modeled,consensusBefore:y.consensus,consensusAfter:x.consensus,gamesBefore:y.games,gamesAfter:x.games};
      });
    };
    const initialPicks=JSON.stringify(window.valueHistoryV331.currentPickRows());
    const focus=['11667','7627','12605','10878','7669','8329','5908','7640','8396','6302','3973','8365'];
    const calibration=setRows(10);
    const cohort=calibration.filter(x=>x.pos==='IDP'&&Number(x.consensus)>0&&Number(x.weightedPpg)>0&&Number.isFinite(x.productionValue)&&Number.isFinite(x.context));
    ensure(cohort.length>=50,'insufficient observed covered IDPs for reference');
    const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),i=a.length>>1;return a.length%2?a[i]:(a[i-1]+a[i])/2;};
    const reference=Object.freeze({n:cohort.length,consensus:median(cohort.map(x=>x.consensus)),scoring:median(cohort.map(x=>x.productionValue)),context:median(cohort.map(x=>x.context))});
    window.__idpBalanceReference=reference;
    const variants={};
    for(const variant of ['V102','X1','X2']){
    window.__idpSmallSampleResearchVariant=variant;
    const week10=setRows(10),week11=setRows(11);
    st.stats={...original};rebuild();const week12=capture();
    if(variant==='V102')ensure(stable(baseline,week12),'instrumented baseline mismatch');
    ensure(JSON.stringify(window.valueHistoryV331.currentPickRows())===initialPicks,'pick values changed');
    const baseById=new Map(baseline.map(x=>[x.id,x]));
    const offenseChanges=week12.filter(x=>x.pos!=='IDP'&&(!baseById.has(x.id)||x.modeled!==baseById.get(x.id).modeled||x.precision!==baseById.get(x.id).precision));
    ensure(!offenseChanges.length,'offense modeled values changed');
    ensure(week12.filter(x=>x.pos==='IDP'&&(!(Number(x.consensus)>0)||!(Number(x.weightedPpg)>0))).every(x=>x.modeled===baseById.get(x.id).modeled&&x.precision===baseById.get(x.id).precision),'uncovered or unqualified IDP modeled/precision changed');
    const levelChanges=week12.filter(x=>x.pos==='IDP'&&baseById.has(x.id)).map(x=>({...x,baselineValue:baseById.get(x.id).value,delta:x.value-baseById.get(x.id).value}));
    const d11=diffs(week10,week11,true),d12=diffs(week11,week12,true);
    const summary=ds=>({n:ds.length,losses:Object.fromEntries([500,1000,1500,2000].map(t=>[t,ds.filter(x=>x.delta<=-t).length])),loss25Pct:ds.filter(x=>x.pct<=-25).length,gains:Object.fromEntries([500,1000,1500].map(t=>[t,ds.filter(x=>x.delta>=t).length])),largestLosses:ds.slice().sort((a,b)=>a.delta-b.delta).slice(0,15)});
    const ids=[...new Set([...focus,...d11.slice().sort((a,b)=>a.delta-b.delta).slice(0,5).map(x=>x.id),...d12.slice().sort((a,b)=>a.delta-b.delta).slice(0,5).map(x=>x.id)])];
    const individual=[];
    for(const id of ids){
      if(!baseline.some(x=>x.id===id))continue;
      const x=setRows(10,[id]),y=setRows(11,[id]);
      st.stats={...original};rebuild();const z=capture();
      ensure(stable(week12,z),'restore failed for '+variant+' '+id);
      individual.push(...diffs(x,y,true).filter(r=>r.id===id).map(r=>({...r,week:11})),...diffs(y,z,true).filter(r=>r.id===id).map(r=>({...r,week:12})));
    }
    ensure(JSON.stringify(st.consensusComposite)===consensus&&JSON.stringify(st.rankings)===rankings,'consensus changed during replay');
    ensure(JSON.stringify(st.sleeperHistory.weightPlan)===originalPlan,'season plan changed during replay');
    variants[variant]={week11:summary(d11),week12:summary(d12),individual,
      controlLevels:[week10,week11,week12].map((rows,i)=>({week:10+i,rows:rows.filter(x=>focus.includes(x.id))})),
      changedWeek12:levelChanges.filter(x=>x.delta!==0).length,levelImpact:{meanAbs:levelChanges.reduce((a,x)=>a+Math.abs(x.delta),0)/Math.max(1,levelChanges.length),above250:levelChanges.filter(x=>Math.abs(x.delta)>=250).length,above500:levelChanges.filter(x=>Math.abs(x.delta)>=500).length,offenseMax:Math.max(...week12.filter(x=>x.pos!=='IDP').map(x=>Math.abs(x.value-baseById.get(x.id).value)))},
      biggestLevelChanges:levelChanges.slice().sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,10)};
    }
    window.__idpSmallSampleResearchVariant='V102';st.stats={...original};rebuild();
    ensure(stable(baseline,capture()),'final V102 restore failed');
    return {method:'same-browser exact V102 versus X1/X2 fixed-reference evidence balance; frozen consensus, offense, league settings and plan; no historical consensus reconstruction',ranked:baseline.length,reference,variants};
  },prefixes);
  writeFileSync(process.env.IDP_GAME_REPLAY_REPORT,JSON.stringify(result,null,2));
  console.log('IDP_EVIDENCE_BALANCE_REPLAY '+JSON.stringify({ranked:result.ranked,reference:result.reference,variants:Object.fromEntries(Object.entries(result.variants).map(([k,v])=>[k,{week11:v.week11,week12:v.week12,individual:v.individual.filter(x=>['11667','7669','7640','8396','3973','10878','8329','5908','7627'].includes(x.id)),controlLevels:v.controlLevels.map(w=>({week:w.week,rows:w.rows.filter(x=>['7669','7640','3973','11667','7627','8329','5908'].includes(x.id))})),changedWeek12:v.changedWeek12,levelImpact:v.levelImpact,biggestLevelChanges:v.biggestLevelChanges.slice(0,5)}]))}));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
`;
fs.writeFileSync(new URL('./.idp-evidence-balance.generated.mjs',import.meta.url),head+tail);
