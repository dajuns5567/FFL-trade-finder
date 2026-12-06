// Read-only Chrome DevTools audit. Run after a fresh Preview 676 load,
// without opening other tabs, clicking Update, or changing view mode.
// Does not fetch, change site state, publish, or store any values.
(async()=>{
 const p=performance,nav=p.getEntriesByType('navigation')[0],round=x=>Number.isFinite(x)?Math.round(x):null;
 const relative=s=>{const t=Date.parse(s||'');return Number.isFinite(t)?round(t-p.timeOrigin):null};
 const rows=p.getEntriesByType('resource').map(e=>{
  const u=new URL(e.name,location.href),q=new URLSearchParams();
  for(const k of ['trades','trades_fresh','market','season','league_id'])if(u.searchParams.has(k))q.set(k,u.searchParams.get(k));
  const name=u.hostname+u.pathname+(q.size?'?'+q:'');
  return {name,type:e.initiatorType,start:round(e.startTime),end:round(e.responseEnd),duration:round(e.duration),
   wait:e.requestStart>0&&e.responseStart>=e.requestStart?round(e.responseStart-e.requestStart):null,
   download:e.responseStart>0?round(e.responseEnd-e.responseStart):null,
   bytes:e.decodedBodySize||null,transferBytes:e.transferSize||null};
 }).sort((a,b)=>a.start-b.start);
 const longTasks=[];
 if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
  const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())longTasks.push({start:round(e.startTime),end:round(e.startTime+e.duration),duration:round(e.duration)})});
  observer.observe({type:'longtask',buffered:true});
  await new Promise(r=>setTimeout(r,100));
  observer.disconnect();
 }
 const refresh=window.__fllValueRefresh||{},consensus=window.__fllConsensusRefresh||{};
 const api=rows.filter(r=>!['script','css','img','link','font'].includes(r.type)&&!(/\.(js|css|png|svg|woff2?)(\?|$)/i.test(r.name)));
 const update=api.filter(r=>/\/(?:\.netlify\/functions\/|api\/)update(?:\?|$)/.test(r.name));
 const start=relative(refresh.startedAt),complete=relative(refresh.completedAt);
 const first=update[0],last=update.at(-1);
 const report={
  version:'ffl-startup-timing-v1',host:location.hostname,viewport:[innerWidth,innerHeight],
  navigation:{type:nav?.type,serverResponse:round(nav?.responseStart),domReady:round(nav?.domContentLoadedEventEnd),load:round(nav?.loadEventEnd)},
  phases:{coreStarted:start,consensusRequestStarted:first?.start??null,consensusResponseEnded:last?.end??null,coreAndPreRequestMs:start!=null&&first?first.start-start:null,consensusRequestsSpanMs:first&&last?last.end-first.start:null,postConsensusProcessingMs:last&&complete!=null?complete-last.end:null,valuationCompleted:complete,totalValuationMs:complete!=null&&start!=null?complete-start:null,phase:refresh.phase||null,run:refresh.run??null,consensusSuccess:consensus.successful??null,consensusTotal:consensus.total??null},
  home:{topPlayers:document.querySelectorAll('#homeTopPlayers .fleeced-home-data-row').length,risers:document.querySelectorAll('#homeValueRisers .fleeced-home-data-row').length},
  resources:{count:rows.length,api,slowestAssets:rows.filter(r=>!api.includes(r)).sort((a,b)=>b.duration-a.duration).slice(0,15)},
  longTasks:{supported:globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')||false,count:longTasks.length,totalMs:longTasks.reduce((s,x)=>s+x.duration,0),tasks:longTasks.slice(0,100)}
 };
 const output=JSON.stringify(report,null,2);console.log('FFL STARTUP AUDIT\n'+output);
 if(typeof copy==='function')copy(output);
 return report;
})();
