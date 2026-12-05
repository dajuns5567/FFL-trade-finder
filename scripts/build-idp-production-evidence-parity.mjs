// Generate a disposable local-browser research runner from the actual existing
// headless collector; never invoke its snapshot/awards publication section.
// Usage: node scripts/build-idp-canonical-game-replay.mjs /tmp/ffl-replay
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {aggregateWeeks} from '../netlify/functions/ppr-scoring.mjs';
import {weightPlan} from '../netlify/functions/history-weights.mjs';
const root=process.argv[2];
assert.ok(root);
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const manifest=read('manifest.json'),weekly=read('2026/qualified-weekly-stats.json');
assert.equal(manifest.currentSeasonCompletedWeek,12);
const aggregates={};
for(const w of Array.from({length:13},(_,i)=>i)){
 for(let k=1;k<=w;k++)assert.equal(manifest.currentSeasonQualification.weekFinalityByWeek[k].complete,true);
 aggregates[w]=w===0?{}:aggregateWeeks(Object.fromEntries(Object.entries(weekly).filter(([k])=>Number(k)<=w)));
}
fs.writeFileSync(path.join(root,'prefixes.json'),JSON.stringify({aggregates,plans:Object.fromEntries(Array.from({length:13},(_,w)=>[w,weightPlan(2026,w,'in_season')]))}));
// Research transformations, not shipped code. Each match must be unique.
const runtime=fs.readFileSync(new URL('./candidates/valuation-idp-v25-perf-l2.js',import.meta.url),'utf8');
const one=(s,a,b)=>{assert.equal(s.split(a).length,2,'runtime source changed: '+a);return s.replace(a,b)};
let instrumented=runtime;
// A finite, causal average of actual observed production scores. This is
// not a price limiter, forecast, or change to the 20/45/35 composition.
// Previous scores are regenerated from finalized regular-season scoring
// prefixes, never from stored canonical prices or a future game.
instrumented=one(instrumented,' scoreCache25.set(id,out);return out;',` const variant=window.__idpSmallSampleResearchVariant;
 const count=variant==='Y3'||variant==='YW3'?3:1;
 const games=Number(out.m?.currentSeasonGames)||0;
 const prior=window.__idpProductionObservations?.[id]||{};
 if(count>1&&games>0&&!out.noQualifiedSleeperScoring&&Number.isFinite(out.value)){
  const observations=[out.value];
  for(let g=games-1;g>=Math.max(1,games-count+1);g--){
   const v=prior[g];if(!Number.isFinite(v))break;
   observations.push(v);
  }
  if(observations.length>1){
   const weights=variant==='YW3'?[.50,.30,.20].slice(0,observations.length):observations.map(()=>1);
   const den=weights.reduce((a,b)=>a+b,0);
   out={...out,rawProductionValueResearch:out.value,value:observations.reduce((a,b,i)=>a+b*weights[i],0)/den,productionWindowResearch:observations.length};
  }
 }
 if(id==='12712'&&games===8&&variant==='V102'){
   const near=xs=>xs.filter(v=>Math.abs(v-out.m.ppg)<1e-8);
   window.__idpProductionDiagnostic={score:out,raw:state.stats?.[state.sleeperHistory?.currentSeason]?.[id],priorRows:Object.fromEntries(Object.entries(state.stats).filter(([y])=>Number(y)!==state.sleeperHistory.currentSeason).map(([y,rs])=>[y,rs[id]])),bench:{n:d.ppg.length,p50:d.p50,p99:d.p99,near:near(d.ppg),roleNear:near(d.rolePpg?.[role]||[]),roleN:d.rolePpg?.[role]?.length},player:state.players[id]};
 }
 scoreCache25.set(id,out);return out;`);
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
  prefixes.productionEvidence=JSON.parse(readFileSync(process.env.IDP_PRODUCTION_EVIDENCE,'utf8'));
    const result=await page.evaluate(({aggregates:prefixes,plans,productionEvidence})=>{
    const st=window.state,model=window.modeledPlayerValuesV319,year=2026;
    const ensure=(ok,msg)=>{if(!ok)throw Error(msg)};
    ensure(st.sleeperHistory?.completedWeek===12,'wrong current scoring week');
    ensure(model?.ready&&typeof window.ensureMaster==='function','canonical runtime unavailable');
    const original=st.stats,history=st.sleeperHistory,originalPlan=JSON.stringify(history.weightPlan);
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
          actualPpg:z.production?.a?.seasons?.find(q=>q.currentSeason)?.ppg??null,
          support:z.production?.m?.verifiedRoleGrowthSupport??null,
          confidence:z.production?.m?.confidence??null,
          confidenceApplied:z.production?.confidenceApplied??null,
          productionValue:z.production?.value??null,
          rawProduction:z.production?.rawProductionValueResearch??z.production?.value??null,
          productionWindow:z.production?.productionWindowResearch??1,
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
      for(const id of only||Object.keys(current)){
        const row=projectRow(id,w);if(row)next[id]=row;else delete next[id];
      }
      st.sleeperHistory={...history,weightPlan:plans[w],completedWeek:w};
      st.stats={...original,[year]:next};rebuild();
      return capture();
    };
    const diffs=(a,b,oneGameOnly=false)=>{
      const prev=new Map(a.map(x=>[x.id,x]));
      return b.filter(x=>x.pos==='IDP'&&prev.has(x.id)&&(!oneGameOnly||x.games-prev.get(x.id).games===1)).map(x=>{
        const y=prev.get(x.id);return {id:x.id,name:x.name,before:y.value,after:x.value,delta:x.value-y.value,pct:100*(x.value-y.value)/y.value,rankBefore:y.rank,rankAfter:x.rank,ppgBefore:y.weightedPpg,ppgAfter:x.weightedPpg,actualBefore:y.actualPpg,actualAfter:x.actualPpg,supportBefore:y.support,supportAfter:x.support,modeledBefore:y.modeled,modeledAfter:x.modeled,consensusBefore:y.consensus,consensusAfter:x.consensus,gamesBefore:y.games,gamesAfter:x.games};
      });
    };
    const initialPicks=JSON.stringify(window.valueHistoryV331.currentPickRows());
    const focus=['11667','7627','12605','10878','7669','8329','5908','7640','8396','6302','3973','8365'];
    // Freeze consensus; replay all positions' scoring aggregates and actual calendar weighting. Construct the
    // reference production observations in a baseline-only pass; no candidate
    // outcome is recursively averaged. First observed score for each qualified
    // game count is retained, not repeated calendar/bye-week observations.
    const observations={},baselineWeeks=[],diagnostic={};
    for(let w=0;w<=12;w++){
      window.__idpProductionDiagnostic=null;
      const rs=setRows(w);baselineWeeks.push(rs);
      if(window.__idpProductionDiagnostic)diagnostic[w]=window.__idpProductionDiagnostic;
      for(const x of rs){
        if(x.pos!=='IDP'||x.games<=0||!Number.isFinite(x.productionValue)||!Number.isFinite(x.weightedPpg)||x.weightedPpg<=0)continue;
        const series=observations[x.id]??={};
        if(!Object.hasOwn(series,x.games))series[x.games]=x.productionValue;
      }
    }
    ensure(stable(baseline,baselineWeeks.at(-1)),'exact baseline mismatch after prefix pass');
    ensure(productionEvidence.schema===1&&productionEvidence.season===year&&productionEvidence.completedWeek===12,'wrong evidence identity');
    let checked=0,missing=0,deltaMax=0,deltaCount=0;const mismatches=[];
    for(const [id,series] of Object.entries(observations)){
      for(const [g,v] of Object.entries(series)){
        const q=productionEvidence.observations?.[id]?.[g];
        if(!Number.isFinite(q)){missing++;if(mismatches.length<20)mismatches.push({id,g,expected:v,actual:q});continue;}
        const delta=Math.abs(v-q);checked++;deltaMax=Math.max(deltaMax,delta);
        if(delta>1e-7){deltaCount++;if(mismatches.length<20)mismatches.push({id,g,expected:v,actual:q,delta});}
      }
    }
    const detail=Object.entries(diagnostic).map(([w,x])=>{
      const y=productionEvidence.diagnostic?.[w];
      const simplify=z=>z?{ppg:z.score.m.ppg,confidence:z.score.m.confidence,ppgPct:z.score.ppgPct,relative:z.score.relative,value:z.score.value,overall:z.score.overallValue,role:z.score.role,roleValue:z.score.roleValue,bench:z.bench,seasons:z.score.a.seasons.map(q=>({season:q.season,games:q.games,ppg:q.ppg,assignedWeight:q.assignedWeight})),raw:z.raw}:null;
      return {week:w,browser:simplify(x),offline:simplify(y)};
    });
    const evidenceParity={checked,missing,deltaMax,deltaCount,mismatches,detail};
    console.log('IDP_PRODUCTION_EVIDENCE_PARITY '+JSON.stringify(evidenceParity));
    // Report mismatches rather than silently using approximate assessments.
    // The original replay is not an acceptance test for this new producer.
    if(missing||deltaCount)return {ranked:baseline.length,evidenceParity,variants:{}};
    window.__idpProductionObservations=productionEvidence.observations;
    const variants={};
    const summarize=ds=>({n:ds.length,losses:Object.fromEntries([250,500,1000,1500,2000].map(t=>[t,ds.filter(x=>x.delta<=-t).length])),gains:Object.fromEntries([250,500,1000,1500,2000].map(t=>[t,ds.filter(x=>x.delta>=t).length])),meanAbs:ds.reduce((a,x)=>a+Math.abs(x.delta),0)/Math.max(1,ds.length),over25Pct:ds.filter(x=>Math.abs(x.pct)>=25).length,worst:ds.slice().sort((a,b)=>a.delta-b.delta).slice(0,8),largestGains:ds.slice().sort((a,b)=>b.delta-a.delta).slice(0,8)});
    const baseById=new Map(baseline.map(x=>[x.id,x]));
    for(const variant of ['V102','YW3']){
      window.__idpSmallSampleResearchVariant=variant;
      const weeks=variant==='V102'?baselineWeeks:Array.from({length:13},(_,i)=>setRows(i));
      const week12=weeks.at(-1);
      for(let w=0;w<=12;w++){const base=new Map(baselineWeeks[w].filter(x=>x.pos!=='IDP').map(x=>[x.id,x]));ensure(weeks[w].filter(x=>x.pos!=='IDP').every(x=>base.has(x.id)&&x.modeled===base.get(x.id).modeled&&x.precision===base.get(x.id).precision),'same-week offense modeled mismatch '+variant+' W'+w);}
      ensure(JSON.stringify(window.valueHistoryV331.currentPickRows())===initialPicks,'pick values changed');
      ensure(week12.filter(x=>x.pos!=='IDP').every(x=>baseById.has(x.id)&&x.modeled===baseById.get(x.id).modeled&&x.precision===baseById.get(x.id).precision),'offense modeled values changed');
      const transitions=weeks.slice(1).flatMap((rs,i)=>diffs(weeks[i],rs,true).map(x=>({...x,week:i+1})));
      const small=transitions.filter(x=>Number.isFinite(x.ppgBefore)&&Number.isFinite(x.ppgAfter)&&Math.abs(x.ppgAfter-x.ppgBefore)<=1);
      const actualSmall=transitions.filter(x=>Number.isFinite(x.actualBefore)&&Number.isFinite(x.actualAfter)&&Math.abs(x.actualAfter-x.actualBefore)<=1);
      const absent=weeks.slice(1).flatMap((rs,i)=>diffs(weeks[i],rs).filter(x=>x.gamesAfter===x.gamesBefore).map(x=>({...x,week:i+1})));
      const mature=transitions.filter(x=>x.gamesBefore>=8);
      const matureSmall=small.filter(x=>x.gamesBefore>=8);
      const levelChanges=week12.filter(x=>x.pos==='IDP').map(x=>({...x,baselineValue:baseById.get(x.id).value,delta:x.value-baseById.get(x.id).value}));
      const offenseMax=Math.max(...week12.filter(x=>x.pos!=='IDP').map(x=>Math.abs(x.value-baseById.get(x.id).value)));
      variants[variant]={all:summarize(transitions),small:summarize(small),actualSmall:summarize(actualSmall),absent:summarize(absent),mature:summarize(mature),matureSmall:summarize(matureSmall),week11:summarize(transitions.filter(x=>x.week===11)),week12:summarize(transitions.filter(x=>x.week===12)),controlLevels:weeks.slice(7).map((rs,i)=>({week:i+7,rows:rs.filter(x=>focus.includes(x.id))})),levelImpact:{meanAbs:levelChanges.reduce((a,x)=>a+Math.abs(x.delta),0)/Math.max(1,levelChanges.length),above250:levelChanges.filter(x=>Math.abs(x.delta)>=250).length,above500:levelChanges.filter(x=>Math.abs(x.delta)>=500).length,offenseMax},biggestLevelChanges:levelChanges.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,10)};
    }
    ensure(JSON.stringify(st.consensusComposite)===consensus&&JSON.stringify(st.rankings)===rankings&&JSON.stringify(st.sleeperHistory.weightPlan)===originalPlan,'fixed inputs changed');
    window.__idpSmallSampleResearchVariant='V102';st.sleeperHistory=history;st.stats={...original};rebuild();
    ensure(stable(baseline,capture()),'final V102 restore failed');
    return {method:'same-browser exact V102 versus causal equal and recent-weighted three-game production-score averaging, actual calendar weight plans and frozen consensus; full population prefixes; no historical price reconstruction',ranked:baseline.length,evidenceParity,variants};
  },prefixes);
  writeFileSync(process.env.IDP_GAME_REPLAY_REPORT,JSON.stringify(result,null,2));
  console.log('IDP_PRODUCTION_EVIDENCE_REPLAY '+JSON.stringify({ranked:result.ranked,evidenceParity:result.evidenceParity,variants:Object.fromEntries(Object.entries(result.variants).map(([k,v])=>[k,{all:v.all,small:v.small,actualSmall:v.actualSmall,absent:v.absent,mature:v.mature,matureSmall:v.matureSmall,week11:v.week11,week12:v.week12,controlLevels:v.controlLevels.map(w=>({week:w.week,rows:w.rows.map(x=>({name:x.name,value:x.value,rank:x.rank,ppg:x.weightedPpg,score:x.productionValue,raw:x.rawProduction,window:x.productionWindow,games:x.games}))})),levelImpact:v.levelImpact,biggestLevelChanges:v.biggestLevelChanges.slice(0,5)}]))}));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
`;
fs.writeFileSync(new URL('./.idp-production-evidence.generated.mjs',import.meta.url),head+tail);
