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
    const week10=setRows(10),week11=setRows(11);
    st.stats=original;rebuild();const week12=capture();
    ensure(stable(baseline,week12),'restored baseline mismatch');
    const d11=diffs(week10,week11,true),d12=diffs(week11,week12,true);
    const summary=ds=>({n:ds.length,losses:Object.fromEntries([500,1000,1500,2000].map(t=>[t,ds.filter(x=>x.delta<=-t).length])),loss25Pct:ds.filter(x=>x.pct<=-25).length,largestLosses:ds.slice().sort((a,b)=>a.delta-b.delta).slice(0,15)});
    const ids=[...new Set(['11667','7627','12605','10878','7669','8329','5908','7640',...d11.slice().sort((a,b)=>a.delta-b.delta).slice(0,5).map(x=>x.id),...d12.slice().sort((a,b)=>a.delta-b.delta).slice(0,5).map(x=>x.id)])];
    const individual=[];
    for(const id of ids){
      if(!baseline.some(x=>x.id===id))continue;
      const x=setRows(10,[id]),y=setRows(11,[id]);
      st.stats=original;rebuild();const z=capture();
      ensure(stable(baseline,z),'restore failed for '+id);
      individual.push(...diffs(x,y,true).filter(r=>r.id===id).map(r=>({...r,week:11})),...diffs(y,z,true).filter(r=>r.id===id).map(r=>({...r,week:12})));
    }
    ensure(JSON.stringify(st.consensusComposite)===consensus&&JSON.stringify(st.rankings)===rankings,'consensus changed during replay');
    ensure(JSON.stringify(st.sleeperHistory.weightPlan)===originalPlan,'season plan changed during replay');
    return {method:'actual V101 plus V319 canonical browser; fixed current consensus, offense, roster, league scoring, week-12 plan; not historical market reconstruction',ranked:baseline.length,week11:summary(d11),week12:summary(d12),individual,controls:[...d11.map(r=>({...r,week:11})),...d12.map(r=>({...r,week:12}))].filter(r=>ids.includes(r.id))};
  },prefixes);
  writeFileSync(process.env.IDP_GAME_REPLAY_REPORT,JSON.stringify(result,null,2));
  console.log('IDP_GAME_REPLAY '+JSON.stringify(result));
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
`;
fs.writeFileSync(new URL('./.idp-canonical-game-replay.generated.mjs',import.meta.url),head+tail);
