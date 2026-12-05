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
fs.writeFileSync(path.join(root,'instrumented-v101.js'),runtime);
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
    // Diagnostics only: compare exact live currency to legacy rank-only pricing,
    // and to a monotone piecewise score-space mapping fitted on broad rank anchors.
    // No candidate is installed or substituted into any consumer.
    const norm=window.tradeValueNormalizationV139;
    ensure(typeof norm?.playerValueForRank==='function','rank curve unavailable');
    const legacy=(z,rows)=>norm.playerValueForRank(z.rank,Math.max(907,rows.length));
    const anchors=(rows,exclude=null)=>{
      const candidates=rows.filter(x=>x.id!==exclude);
      const ranks=[1,12,24,48,80,120,180,260,325,400,550,700,900,candidates.length].filter(r=>r<=candidates.length);
      const points=[...new Set(ranks)].map(r=>{const z=candidates[r-1];return {score:z.precision,price:z.value,rank:z.rank};});
      // Identical scores get the same diagnostic price; combine duplicate
      // anchor scores without relying on insertion order.
      const groups=[];
      for(const p of points){const g=groups.at(-1);if(g&&g.score===p.score){g.total+=p.price;g.n++;g.price=g.total/g.n;}else groups.push({...p,total:p.price,n:1});}
      ensure(groups.length>=2&&groups.every((x,i)=>Number.isFinite(x.score)&&Number.isFinite(x.price)&&(!i||(x.score<groups[i-1].score&&x.price<=groups[i-1].price))),'nonmonotone diagnostic anchors');
      return groups.map(({score,price,rank})=>({score,price,rank}));
    };
    const priceAt=(x,ps)=>{
      if(x>=ps[0].score)return ps[0].price;
      if(x<=ps.at(-1).score)return ps.at(-1).price;
      const i=ps.findIndex(p=>p.score<=x),a=ps[i-1],b=ps[i];
      return Math.round(b.price+(a.price-b.price)*(x-b.score)/(a.score-b.score));
    };
    const describe=(z,rows,ps)=>({...z,rankOnly:legacy(z,rows),scoreSpace:priceAt(z.precision,ps)});
    const measure=(x,y)=>({id:x.id,name:x.name,pos:x.pos,from:x.value,to:y.value,
      priceDelta:y.value-x.value,rankDelta:y.rank-x.rank,precisionDelta:y.precision-x.precision,
      productionDelta:y.productionValue-x.productionValue,ppgDelta:y.weightedPpg-x.weightedPpg,
      rankOnlyDelta:y.rankOnly-x.rankOnly,scoreSpaceDelta:y.scoreSpace-x.scoreSpace,
      gapRedistributionDelta:(y.value-x.value)-(y.rankOnly-x.rankOnly),
      pricePct:100*(y.value-x.value)/x.value,precisionPct:100*(y.precision-x.precision)/Math.max(1,x.precision),
      gamesBefore:x.games,gamesAfter:y.games});
    const summary=ds=>({n:ds.length,losses:Object.fromEntries(['priceDelta','rankOnlyDelta','scoreSpaceDelta'].map(k=>[k,Object.fromEntries([500,1000,1500].map(t=>[t,ds.filter(x=>x[k]<=-t).length]))])),gains:Object.fromEntries(['priceDelta','rankOnlyDelta','scoreSpaceDelta'].map(k=>[k,Object.fromEntries([500,1000,1500].map(t=>[t,ds.filter(x=>x[k]>=t).length]))])),worst:ds.slice().sort((a,b)=>a.priceDelta-b.priceDelta).slice(0,12)});
    const initialPicks=JSON.stringify(window.valueHistoryV331.currentPickRows());
    const focus=['11667','7627','12605','10878','7669','8329','5908','7640','8396','6302','3973','8365','10892'];
    const weeks=[setRows(10),setRows(11),setRows(12)];
    ensure(stable(baseline,weeks[2]),'exact V102 restoration failed');
    const fixed=anchors(weeks[0]);
    const decorated=weeks.map(rows=>rows.map(z=>describe(z,rows,fixed)));
    const changes=decorated.slice(1).flatMap((rows,i)=>{const prev=new Map(decorated[i].map(x=>[x.id,x]));return rows.filter(z=>prev.has(z.id)&&z.pos==='IDP'&&z.games===prev.get(z.id).games+1).map(z=>({...measure(prev.get(z.id),z),week:i+11}));});
    const levels=decorated[2].map(x=>({id:x.id,name:x.name,pos:x.pos,value:x.value,scoreSpace:x.scoreSpace,delta:x.scoreSpace-x.value}));
    const groups=Object.fromEntries(['IDP','QB','RB','WR','TE'].map(pos=>{const xs=levels.filter(x=>x.pos===pos);return [pos,{n:xs.length,meanAbsoluteChange:xs.reduce((a,b)=>a+Math.abs(b.delta),0)/Math.max(1,xs.length),above250:xs.filter(x=>Math.abs(x.delta)>=250).length,above500:xs.filter(x=>Math.abs(x.delta)>=500).length,largest:xs.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,5)}]}));
    const ids=[...new Set([...focus,...changes.slice().sort((a,b)=>a.priceDelta-b.priceDelta).slice(0,10).map(x=>x.id)])];
    const individual=[];
    for(const id of ids){
      if(!baseline.some(x=>x.id===id))continue;
      const rows=[setRows(10,[id]),setRows(11,[id]),setRows(12,[id])];
      ensure(stable(baseline,rows[2]),'individual restore failed '+id);
      // Same other-player Week12 inputs for all three observations; exclude
      // target from calibration to avoid mechanically fitting its own price.
      const ps=anchors(rows[0],id);
      const series=rows.map((rs,i)=>({...describe(rs.find(z=>z.id===id),rs,ps),week:i+10}));
      individual.push({id,name:series[0].name,series,changes:[measure(series[0],series[1]),measure(series[1],series[2])]});
    }
    st.stats={...original};rebuild();
    ensure(stable(baseline,capture()),'final exact V102 restore failed');
    ensure(JSON.stringify(window.valueHistoryV331.currentPickRows())===initialPicks,'pick values changed');
    ensure(JSON.stringify(st.consensusComposite)===consensus&&JSON.stringify(st.rankings)===rankings&&JSON.stringify(st.sleeperHistory.weightPlan)===originalPlan,'fixed inputs changed');
    return {method:'exact V102 isolated and full-population replay, diagnostic rank-only and broad fixed score-space conversion; no candidate price installed; frozen consensus and scoring plan',ranked:baseline.length,anchors:fixed,summary:summary(changes),levelChanges:groups,individual,changes};
  },prefixes);
  writeFileSync(process.env.IDP_GAME_REPLAY_REPORT,JSON.stringify(result,null,2));
  console.log('IDP_PRICE_ELASTICITY '+JSON.stringify({ranked:result.ranked,anchors:result.anchors,summary:result.summary,levelChanges:result.levelChanges,individual:result.individual.map(x=>({name:x.name,series:x.series.map(z=>({week:z.week,price:z.value,rank:z.rank,precision:z.precision,modeled:z.modeled,ppg:z.weightedPpg,production:z.productionValue,consensus:z.consensus,context:z.context,rankOnly:z.rankOnly,scoreSpace:z.scoreSpace})),changes:x.changes}))}));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
`;
fs.writeFileSync(new URL('./.idp-price-elasticity.generated.mjs',import.meta.url),head+tail);
