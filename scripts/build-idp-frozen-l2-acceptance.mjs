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
// Load the frozen candidate exactly, without research flags in the runtime.
const runtime=fs.readFileSync(new URL('../valuation-idp-v25-perf.js',import.meta.url),'utf8');
const candidate=fs.readFileSync(new URL('./candidates/valuation-idp-v25-perf-l2.js',import.meta.url),'utf8');
const one=(s,a,b)=>{assert.equal(s.split(a).length,2,'runtime source changed: '+a);return s.replace(a,b)};
const start='function historyMetrics25(',end='function historicalBenchmarkMetrics25(';
const body=s=>s.slice(s.indexOf(start),s.indexOf(end));
const i=runtime.indexOf(start),j=runtime.indexOf(end);
assert.ok(i>=0&&j>i);
assert.equal(runtime.slice(0,i)+body(candidate)+runtime.slice(j),candidate);
assert.notEqual(body(runtime),body(candidate));
assert.ok(!candidate.includes('__idpSmallSampleResearchVariant'));
fs.writeFileSync(path.join(root,'inactive-l2.js'),candidate);
const original=fs.readFileSync(new URL('./value-history-headless-refresh.mjs',import.meta.url),'utf8');
const boundary="  if(process.env.IDP_AUDIT_SPOTLIGHT==='1'){";
assert.equal(original.split(boundary).length,2);
let head=original.split(boundary)[0];
// Local browser only. The existing collector writes only local files for
// history POSTs; this research variant instead refuses them.
head=head.replace("if(req.method!=='POST')return historyReadStub(url);","if(req.method!=='POST')return historyReadStub(url);\n  return json({ok:false,error:'research history writes disabled'},403);");
assert.ok(head.includes('research history writes disabled'));
head=one(head,"  const response=await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:120000});",`  const candidate=readFileSync(process.env.IDP_INSTRUMENTED_FILE,'utf8');
  const source=readFileSync(join(process.cwd(),'valuation-idp-v25-perf.js'),'utf8');
  const i=source.indexOf('function historyMetrics25('),j=source.indexOf('function historicalBenchmarkMetrics25(');
  const ci=candidate.indexOf('function historyMetrics25('),cj=candidate.indexOf('function historicalBenchmarkMetrics25(');
  if(i<0||j<i||ci<0||cj<ci)throw Error('candidate boundary mismatch');
  const instrumented=source.slice(0,i)+source.slice(i,j).replace('function historyMetrics25(', 'function baselineHistoryMetrics25(')+candidate.slice(ci,cj).replace('function historyMetrics25(', 'function candidateHistoryMetrics25(')+'\\nfunction historyMetrics25(a,id){return window.__idpSmallSampleResearchVariant==="L2"?candidateHistoryMetrics25(a,id):baselineHistoryMetrics25(a,id)}\\n'+source.slice(j);
  let intercepted=0;
  await page.route('**/valuation-idp-v25-perf.js*',async route=>{
    intercepted++;
    await route.fulfill({status:200,contentType:'application/javascript',body:instrumented});
  });
  const response=await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:120000});
  if(intercepted!==1)throw Error('Expected exactly one inactive candidate comparison source request');`);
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
    for(const variant of ['V101','L2']){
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
      // Exercise the canonical consumers on the final candidate and baseline.
      const vh=window.valueHistoryV331,canonical=window.tradeValueNormalizationV139||window.tradeValueNormalizationV130;
      const rows=vh.currentRows(),historyMap=new Map(rows.map(r=>[String(r.id),r]));
      const engineNames=['tradeEngine96','tradeEngine98','tradeEngine99'];
      ensure(engineNames.every(n=>typeof window[n]?.assetValue==='function'),'missing trade engine');
      const topRows=window.playerValuesV139?.homeTopPlayers?.(10)||[];
      ensure(topRows.length>0&&typeof window.section1V130?.fair==='function','missing Player Values or Finder');
      const check=(name,n,expected)=>ensure(Number.isFinite(Number(n))&&Math.round(Number(n))===expected,'consumer mismatch '+variant+' '+name);
      for(const x of restored){
        const a={type:'player',id:x.id},v=x.value;
        check('history '+x.id,historyMap.get(x.id)?.value,v);
        check('normalization '+x.id,canonical.playerValue(a),v);
        check('canonical '+x.id,canonical.canonicalValue(a),v);
        check('base '+x.id,window.baseValue(a),v);
        check('package '+x.id,window.packageValue([a]),v);
        check('hindsight '+x.id,vh.hindsightValue(a,null),v);
        check('evaluator '+x.id,vh.currentEvaluatorValue(a),v);
        for(const n of engineNames)check(n+' '+x.id,window[n].assetValue(a),v);
      }
      for(const x of topRows){const h=historyMap.get(String(x.id));ensure(!!h,'home row absent');check('home value',x.value,Number(h.value));check('home overall rank',x.rank,Number(h.overall));check('home position rank',x.posRank,Number(h.posRank));}
      const all=weeks.slice(1).flatMap((w,i)=>pair(weeks[i],w,i+1));
      const noHistoryIds=new Set(weeks[12].filter(x=>x.pos==='IDP'&&x.seasonEvidence.length>0&&x.seasonEvidence.every(s=>s.currentSeason)).map(x=>x.id));
      const game=all.filter(x=>x.gamesAfter===x.gamesBefore+1),first=game.filter(x=>x.gamesBefore===0),absent=all.filter(x=>x.gamesBefore===x.gamesAfter);
      const unmovedProduction=absent.filter(x=>x.ppgBefore===x.ppgAfter&&x.confidenceBefore===x.confidenceAfter);
      const changes=restored.map(x=>({...x,baselineValue:baseById.get(x.id)?.value,delta:x.value-baseById.get(x.id)?.value}));
      const largest=changes.filter(x=>x.pos==='IDP').sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,20);
      levels[variant]=restored;
      variants[variant]={consumerParity:'exact',game:summary(game),first:summary(first),currentOnly:summary(game.filter(x=>noHistoryIds.has(x.id))),currentOnlyFirst:summary(first.filter(x=>noHistoryIds.has(x.id))),absent:summary(absent),unchangedProduction:summary(unmovedProduction),byWeek:weeks.slice(1).map((w,i)=>({week:i+1,...summary(game.filter(x=>x.week===i+1))})),largestLevelChanges:largest,offenseCanonical:{changed:changes.filter(x=>x.pos!=='IDP'&&x.delta!==0).length,maxAbsolute:Math.max(0,...changes.filter(x=>x.pos!=='IDP').map(x=>Math.abs(x.delta)))},population:{ranked:restored.length,idps:restored.filter(x=>x.pos==='IDP').length}};
    }
    window.__idpSmallSampleResearchVariant='V101';st.sleeperHistory=history;st.stats={...original};rebuild();
    ensure(stable(baseline,capture()),'final baseline restore failed');
    return {method:'12 finalized all-position weekly prefixes and canonical scheduled weight plans, frozen current consensus and league metadata; same-week offense modeled parity; not historical market reconstruction',ranked:baseline.length,variants};
  },prefixes);
  writeFileSync(process.env.IDP_GAME_REPLAY_REPORT,JSON.stringify(result,null,2));
  const compact=s=>({n:s.n,losses:s.losses,gains:s.gains,loss25Pct:s.loss25Pct,gain25Pct:s.gain25Pct,worst:s.worst.slice(0,5),best:s.best.slice(0,5)});
  console.log('IDP_FROZEN_L2_ACCEPTANCE '+JSON.stringify({ranked:result.ranked,variants:Object.fromEntries(Object.entries(result.variants).map(([k,v])=>[k,{consumerParity:v.consumerParity,game:compact(v.game),first:compact(v.first),currentOnly:compact(v.currentOnly),currentOnlyFirst:compact(v.currentOnlyFirst),absent:compact(v.absent),unchangedProduction:compact(v.unchangedProduction),largestLevelChanges:v.largestLevelChanges.slice(0,8),offenseCanonical:v.offenseCanonical,population:v.population}]))}));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
`;
fs.writeFileSync(new URL('./.idp-frozen-l2.generated.mjs',import.meta.url),head+tail);
