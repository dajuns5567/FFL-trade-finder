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
const runtime=fs.readFileSync(new URL('../valuation-idp-v25-perf.js',import.meta.url),'utf8');
const one=(s,a,b)=>{assert.equal(s.split(a).length,2,'runtime source changed: '+a);return s.replace(a,b)};
let instrumented=one(runtime,'const legacyPpg=samples.reduce((total,row)=>total+Number(row.ppg||0)*Number(row.assignedWeight||0),0)/coverage;',`const originalLegacyPpg=samples.reduce((total,row)=>total+Number(row.ppg||0)*Number(row.assignedWeight||0),0)/coverage;
 const variant=window.__idpSmallSampleResearchVariant||'V101';
 const small=!!current&&historicalWeight>0&&currentGames<8;
 const fade=small?clamp25(0,(8-currentGames)/4,1):0;
 let legacyPpg=originalLegacyPpg;
 if(small&&variant!=='V101'){
  const assignedShare=Number(current.assignedWeight||0)/coverage;
  const boundedShare=Math.min(assignedShare,v75CurrentShare);
  const adjustedShare=assignedShare+(boundedShare-assignedShare)*fade;
  const historicalPpg=samples.filter(s=>s!==current).reduce((sum,s)=>sum+Number(s.ppg||0)*Number(s.assignedWeight||0),0)/historicalWeight;
  legacyPpg=adjustedShare*Number(current.ppg||0)+(1-adjustedShare)*historicalPpg;
 }
 let evidenceConfidence=clamp25(0,Number(a.confidence||0),1);
 // No-game veteran confidence uses the original preseason historical
 // weights for actual qualifying historical years, not the shrunken in-season bucket.
 if(variant!=='V101'&&state.sleeperHistory?.weightPlan?.mode==='in-season'&&samples.some(s=>!s.currentSeason&&Number(s.games)>=8)){
  const historical=samples.filter(s=>!s.currentSeason&&Number(s.games)>=8);
  const y=Number(state.sleeperHistory?.currentSeason);
  const histCoverage=historical.reduce((sum,s)=>sum+({1:.60,2:.30,3:.10}[y-Number(s.season)]||0),0);
  const n=historical.length,hc=n>=3?1:n===2?.74:n===1?.42:.20;
  const anchor=clamp25(.08,clamp25(.20,histCoverage,1)*(.66+.34*hc),1);
  if(variant==='L2'||variant==='M1'||variant==='M2'){
   const maturity=clamp25(0,currentGames/8,1);
   evidenceConfidence=anchor+(Math.max(anchor,evidenceConfidence)-anchor)*maturity;
  }
 }`);
instrumented=one(instrumented,'confidence:clamp25(0,Number(a.confidence||0),1),coverage:1','confidence:evidenceConfidence,coverage:1');
// Research M variants use the same L2 confidence and anchor. Test a
// linear role-support response against the original quadratic response.
// M2 uses a lower maximum current share; no role evidence is manufactured.
instrumented=one(instrumented,'return baseShare+(sustainedRoleShare-baseShare)*support;',`const variant=window.__idpSmallSampleResearchVariant;
  if(variant==='M1'||variant==='M2'){
   const ceiling=variant==='M1'?.70:.65;
   return baseShare+(Math.min(ceiling,v75CurrentShare+.15)-baseShare)*support;
  }
  return baseShare+(sustainedRoleShare-baseShare)*support;`);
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
          seasonEvidence:(z.production?.a?.seasons||[]).map(s=>({season:s.season,games:s.games,ppg:s.ppg,assignedWeight:s.assignedWeight,currentSeason:s.currentSeason})),
          currentSeasonWeight:z.production?.m?.currentSeasonWeight??null,
          priorLegacyPpg:z.production?.m?.legacyPpg??null,
          games:st.stats[year]?.[id]?.gp??0};
      });
    };
    const stable=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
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
    const focus=['11667','7627','12605','10878','7669','8329','5908','7640','8396','6302','3973','8365','5862','12604'];
    const variants={};
    for(const variant of ['V101','L2','M1','M2']){
    window.__idpSmallSampleResearchVariant=variant;
    const week10=setRows(10),week11=setRows(11);
    st.stats={...original};rebuild();const week12=capture();
    if(variant==='V101')ensure(stable(baseline,week12),'instrumented baseline mismatch');
    ensure(JSON.stringify(window.valueHistoryV331.currentPickRows())===initialPicks,'pick values changed');
    const baseById=new Map(baseline.map(x=>[x.id,x]));
    const offenseChanges=week12.filter(x=>x.pos!=='IDP'&&(!baseById.has(x.id)||x.modeled!==baseById.get(x.id).modeled||x.precision!==baseById.get(x.id).precision));
    ensure(!offenseChanges.length,'offense modeled values changed');
    const levelChanges=week12.filter(x=>x.pos==='IDP'&&baseById.has(x.id)).map(x=>({...x,baselineValue:baseById.get(x.id).value,delta:x.value-baseById.get(x.id).value}));
    const d11=diffs(week10,week11,true),d12=diffs(week11,week12,true);
    const summary=ds=>({n:ds.length,losses:Object.fromEntries([500,1000,1500,2000].map(t=>[t,ds.filter(x=>x.delta<=-t).length])),loss25Pct:ds.filter(x=>x.pct<=-25).length,largestLosses:ds.slice().sort((a,b)=>a.delta-b.delta).slice(0,15)});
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
      changedWeek12:levelChanges.filter(x=>x.delta!==0).length,
      biggestLevelChanges:levelChanges.slice().sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,10)};
    }
    window.__idpSmallSampleResearchVariant='V101';st.stats={...original};rebuild();
    ensure(stable(baseline,capture()),'final V101 restore failed');
    return {method:'same-browser V101, L2 and linear role-support candidates; frozen consensus, offense, league settings and plan; no historical consensus reconstruction',ranked:baseline.length,variants};
  },prefixes);
  writeFileSync(process.env.IDP_GAME_REPLAY_REPORT,JSON.stringify(result,null,2));
  console.log('IDP_LINEAR_ROLE_REPLAY '+JSON.stringify({ranked:result.ranked,variants:Object.fromEntries(Object.entries(result.variants).map(([k,v])=>[k,{week11:v.week11,week12:v.week12,individual:v.individual.filter(x=>['11667','7669','7640','8396','3973','10878','8329','5908','7627'].includes(x.id)),controlLevels:v.controlLevels.map(w=>({week:w.week,rows:w.rows.filter(x=>['7669','7640','3973','11667','7627','8329','5908','5862','12604'].includes(x.id))})),changedWeek12:v.changedWeek12,biggestLevelChanges:v.biggestLevelChanges.slice(0,5)}]))}));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
`;
fs.writeFileSync(new URL('./.idp-linear-role-replay.generated.mjs',import.meta.url),head+tail);
