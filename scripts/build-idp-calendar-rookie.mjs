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
for(let w=0;w<=12;w++){
 for(let k=1;k<=w;k++)assert.equal(manifest.currentSeasonQualification.weekFinalityByWeek[k].complete,true);
 aggregates[w]=w===0?{}:aggregateWeeks(Object.fromEntries(Object.entries(weekly).filter(([k])=>Number(k)<=w)));
}
fs.writeFileSync(path.join(root,'prefixes.json'),JSON.stringify({aggregates,plans:Object.fromEntries(Array.from({length:13},(_,w)=>[w,weightPlan(2026,w,'in_season')]))}));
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
  if(variant!=='V101'){
   const maturity=clamp25(0,currentGames/8,1);
   evidenceConfidence=anchor+(Math.max(anchor,evidenceConfidence)-anchor)*maturity;
  }
 }`);
instrumented=one(instrumented,'confidence:clamp25(0,Number(a.confidence||0),1),coverage:1','confidence:evidenceConfidence,coverage:1');
// Current-only evidence is observed scoring, not a prediction. Keep PPG
// untouched; blend only its incremental scoring contribution from the
// existing no-qualified-production floor as games accrue.
instrumented=one(instrumented,'out={value,a,m,ppgPct,relative,raw,strength,role,confidenceApplied,overallValue,roleValue,roleBlend,benchmarkP50:d.p50,benchmarkP99:d.p99,benchmarkN:d.ppg.length}',`const variant=window.__idpSmallSampleResearchVariant;
 const games=Number(m.currentSeasonGames||0);
 if((variant==='P1'||variant==='P2')&&a.historicalSeasons===0&&games>0&&state.sleeperHistory?.weightPlan?.mode==='in-season'){
   const maturity=clamp25(0,games/(variant==='P1'?6:8),1);
   value=180+(value-180)*maturity;
 }
 out={value,a,m,ppgPct,relative,raw,strength,role,confidenceApplied,overallValue,roleValue,roleBlend,benchmarkP50:d.p50,benchmarkP99:d.p99,benchmarkN:d.ppg.length}`);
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
  const result=await page.evaluate(({aggregates:prefixes,plans})=>{
    const st=window.state,model=window.modeledPlayerValuesV319,year=2026;
    const ensure=(ok,msg)=>{if(!ok)throw Error(msg)};
    ensure(st.sleeperHistory?.completedWeek===12,'wrong current scoring week');
    ensure(model?.ready&&typeof window.ensureMaster==='function','canonical runtime unavailable');
    const original=st.stats,history=st.sleeperHistory,originalPlan=JSON.stringify(history.weightPlan);
    ensure(JSON.stringify(plans[12])===originalPlan,'week12 schedule differs from actual import');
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
        const y=prev.get(x.id);return {id:x.id,name:x.name,before:y.value,after:x.value,delta:x.value-y.value,pct:100*(x.value-y.value)/y.value,rankBefore:y.rank,rankAfter:x.rank,ppgBefore:y.weightedPpg,ppgAfter:x.weightedPpg,supportBefore:y.support,supportAfter:x.support,modeledBefore:y.modeled,modeledAfter:x.modeled,consensusBefore:y.consensus,consensusAfter:x.consensus,gamesBefore:y.games,gamesAfter:x.games};
      });
    };
    const initialPicks=JSON.stringify(window.valueHistoryV331.currentPickRows());
    const variants={},levels={},baselineWeeks=[];
    const pair=(before,after,week)=>{
      const a=new Map(before.map(x=>[x.id,x]));
      return after.filter(x=>x.pos==='IDP'&&a.has(x.id)).map(x=>{
        const y=a.get(x.id);return {id:x.id,name:x.name,week,before:y.value,after:x.value,delta:x.value-y.value,pct:100*(x.value-y.value)/y.value,gamesBefore:y.games,gamesAfter:x.games,ppgBefore:y.weightedPpg,ppgAfter:x.weightedPpg,confidenceBefore:y.confidence,confidenceAfter:x.confidence,consensus:x.consensus,modeledBefore:y.modeled,modeledAfter:x.modeled,rankBefore:y.rank,rankAfter:x.rank};
      });
    };
    const summary=ds=>({n:ds.length,losses:Object.fromEntries([500,1000,1500,2000].map(t=>[t,ds.filter(x=>x.delta<=-t).length])),gains:Object.fromEntries([500,1000,1500,2000].map(t=>[t,ds.filter(x=>x.delta>=t).length])),loss25Pct:ds.filter(x=>x.pct<=-25).length,gain25Pct:ds.filter(x=>x.pct>=25).length,worst:ds.slice().sort((a,b)=>a.delta-b.delta).slice(0,12),best:ds.slice().sort((a,b)=>b.delta-a.delta).slice(0,12)});
    for(const variant of ['V101','L2','P1','P2']){
      window.__idpSmallSampleResearchVariant=variant;
      const weeks=[];
      for(let w=0;w<=12;w++){
        const rows=setRows(w);weeks.push(rows);
        if(variant==='V101')baselineWeeks[w]=rows;
        else{
          const prior=new Map(baselineWeeks[w].filter(x=>x.pos!=='IDP').map(x=>[x.id,x]));
          const offense=rows.filter(x=>x.pos!=='IDP');
          ensure(offense.length===prior.size&&offense.every(x=>prior.has(x.id)&&x.modeled===prior.get(x.id).modeled&&x.precision===prior.get(x.id).precision),'same-week offensive modeled values differ '+variant+' W'+w);
        }
      }
      st.sleeperHistory=history;st.stats={...original};rebuild();const restored=capture();
      ensure(stable(weeks[12],restored),'restored week12 mismatch '+variant);
      if(variant==='V101')ensure(stable(baseline,restored),'baseline mismatch');
      ensure(JSON.stringify(window.valueHistoryV331.currentPickRows())===initialPicks,'pick values changed');
      ensure(JSON.stringify(st.consensusComposite)===consensus&&JSON.stringify(st.rankings)===rankings&&JSON.stringify(st.sleeperHistory.weightPlan)===originalPlan,'fixed inputs changed');
      const baseById=new Map(baseline.map(x=>[x.id,x]));
      ensure(!restored.some(x=>x.pos!=='IDP'&&(!baseById.has(x.id)||x.modeled!==baseById.get(x.id).modeled||x.precision!==baseById.get(x.id).precision)),'offense modeled values changed');
      const all=weeks.slice(1).flatMap((w,i)=>pair(weeks[i],w,i+1));
      const noHistoryIds=new Set(weeks[12].filter(x=>x.pos==='IDP'&&x.seasonEvidence.length>0&&x.seasonEvidence.every(s=>s.currentSeason)).map(x=>x.id));
      const game=all.filter(x=>x.gamesAfter===x.gamesBefore+1),first=game.filter(x=>x.gamesBefore===0),absent=all.filter(x=>x.gamesBefore===x.gamesAfter);
      const unmovedProduction=absent.filter(x=>x.ppgBefore===x.ppgAfter&&x.confidenceBefore===x.confidenceAfter);
      const changes=restored.map(x=>({...x,baselineValue:baseById.get(x.id)?.value,delta:x.value-baseById.get(x.id)?.value}));
      const largest=changes.filter(x=>x.pos==='IDP').sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,20);
      levels[variant]=restored;
      variants[variant]={game:summary(game),first:summary(first),currentOnly:summary(game.filter(x=>noHistoryIds.has(x.id))),currentOnlyFirst:summary(first.filter(x=>noHistoryIds.has(x.id))),absent:summary(absent),unchangedProduction:summary(unmovedProduction),byWeek:weeks.slice(1).map((w,i)=>({week:i+1,...summary(game.filter(x=>x.week===i+1))})),largestLevelChanges:largest,offenseCanonical:{changed:changes.filter(x=>x.pos!=='IDP'&&x.delta!==0).length,maxAbsolute:Math.max(0,...changes.filter(x=>x.pos!=='IDP').map(x=>Math.abs(x.delta)))},population:{ranked:restored.length,idps:restored.filter(x=>x.pos==='IDP').length}};
    }
    window.__idpSmallSampleResearchVariant='V101';st.sleeperHistory=history;st.stats={...original};rebuild();
    ensure(stable(baseline,capture()),'final baseline restore failed');
    return {method:'12 finalized all-position weekly prefixes and canonical scheduled weight plans, frozen current consensus and league metadata; same-week offense modeled parity; not historical market reconstruction',ranked:baseline.length,variants};
  },prefixes);
  writeFileSync(process.env.IDP_GAME_REPLAY_REPORT,JSON.stringify(result,null,2));
  const compact=s=>({n:s.n,losses:s.losses,gains:s.gains,loss25Pct:s.loss25Pct,gain25Pct:s.gain25Pct,worst:s.worst.slice(0,5),best:s.best.slice(0,5)});
  console.log('IDP_CALENDAR_ROOKIE_REPLAY '+JSON.stringify({ranked:result.ranked,variants:Object.fromEntries(Object.entries(result.variants).map(([k,v])=>[k,{game:compact(v.game),first:compact(v.first),currentOnly:compact(v.currentOnly),currentOnlyFirst:compact(v.currentOnlyFirst),absent:compact(v.absent),unchangedProduction:compact(v.unchangedProduction),largestLevelChanges:v.largestLevelChanges.slice(0,8),offenseCanonical:v.offenseCanonical,population:v.population}]))}));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
`;
fs.writeFileSync(new URL('./.idp-calendar-rookie.generated.mjs',import.meta.url),head+tail);
