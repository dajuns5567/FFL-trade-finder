(()=>{
'use strict';
const MIN=120,MAX=9999;
const BAND_ENDS=[12,24,48,80,120,180,260];
const BLEND=.28,MIN_RATIO=.45,MAX_RATIO=2.25;
const clamp=(a,x,b)=>Math.max(a,Math.min(x,b));
const source=()=>window.tradeValueNormalizationV130||window.tradeValueNormalizationV139||null;
const key=a=>String(a?.id??'');
let map=new Map(),meta={ready:false,count:0,version:0},lastMaster=null;
let installed=false,priorCanonical=null,priorPlayer=null,observer=null;

function modeled(z){const p=Number(z?.marketPrecisionValueV386),v=Number(z?.value);return Number.isFinite(p)&&p>0?p:(Number.isFinite(v)&&v>0?v:0)}
function median(xs){
  const a=(xs||[]).filter(x=>Number.isFinite(x)&&x>0).slice().sort((a,b)=>a-b);
  if(!a.length)return 1;
  const m=a.length>>1;
  return a.length%2?a[m]:(a[m-1]+a[m])/2;
}
function legacyValue(rank,maxRank){
  const s=source();
  const v=Number(s?.playerValueForRank?.(rank,maxRank));
  if(Number.isFinite(v)&&v>0)return v;
  if(rank===1)return MAX;
  const t=(rank-1)/Math.max(1,maxRank-1);
  return Math.round(MAX-(MAX-MIN)*t);
}
function completeRoster(next){
  const roster=(window.state?.allAssets||[]).filter(a=>a?.type==='player');
  if(!roster.length)return false;
  for(const a of roster){
    const v=Number(next.get(key(a)));
    if(!Number.isFinite(v)||v<MIN||v>MAX)return false;
  }
  return true;
}
// Sleeper rosters are available before the /players/nfl metadata dictionary.
// Do not launch the global ranked valuation pipeline with unresolved player IDs:
// groupPos() otherwise silently treats unknown offensive positions as IDP.
function rosterMetadataReady(){
  const st=window.state,roster=(st?.allAssets||[]).filter(a=>a?.type==='player');
  if(!roster.length||!st?.players)return false;
  let inspected=0,matched=0,skilled=false;
  for(const asset of roster){
    if(inspected>=24)break;
    inspected++;
    const meta=st.players[String(asset.id)];
    if(!Array.isArray(meta?.fantasy_positions)||!meta.fantasy_positions.length)continue;
    matched++;
    if(meta.fantasy_positions.some(p=>['QB','RB','WR','TE'].includes(p)))skilled=true;
  }
  return matched>=Math.min(inspected,8)&&skilled;
}
// This loader follows the complete valuation stack, including market precision.
if(typeof masterRankings==='function' && window.idpDirectionalPairRanker)
  masterRankings=window.idpDirectionalPairRanker(masterRankings);
function build(force=false){
  if(!rosterMetadataReady())return false;
  let arr=[];
  try{arr=window.ensureMaster?.()||[]}catch(_){arr=[]}
  if(!Array.isArray(arr)||!arr.length)return false;
  if(!force&&arr===lastMaster&&meta.ready)return true;

  const reference = window.idpDirectionalReferenceRanking(arr);
  const maxRank = Math.max(907,arr.length);
  const curve = Array.from({length:arr.length},(_,i)=>legacyValue(i+1,maxRank));
  const revised = normalized(arr,curve);
  if(!revised)return false;
  let next = revised;
  if(reference!==arr){
    if(reference.length!==arr.length)return false;
    const fixed = normalized(reference,curve);
    if(!fixed)return false;
    next = compose(arr,revised,fixed,row=>groupPos(row.x)==='IDP');
  }
  // A successful rebuild is the sole commit point for live prices. Failed
  // roster/source validation above must never publish a partial currency.
  const changed=next.size!==map.size||[...next].some(([id,v])=>map.get(id)!==v);
  map=next;
  lastMaster=arr;
  meta={ready:true,count:next.size,version:meta.version+1,maxRank,blend:BLEND,minRatio:MIN_RATIO,maxRatio:MAX_RATIO};
  if(changed)queueCanonicalReady();
  return true;
}
// Publish the committed, shared Player Values currency after the current
// event turn. Market/History can then invalidate their display-only caches
// without consuming or rewriting any historical observations.
let canonicalReadyTimer=null;
function queueCanonicalReady(){
  if(canonicalReadyTimer!=null)return;
  canonicalReadyTimer=setTimeout(()=>{
    canonicalReadyTimer=null;
    if(!installed||!meta.ready)return;
    try{window.dispatchEvent(new CustomEvent('fll:canonical-values-ready',{
      detail:{version:meta.version,players:meta.count,source:'Player Values V319'}
    }))}catch(e){console.warn('Canonical player value notification failed',e)}
  },0);
}
function normalized(arr,legacy){
  const n=arr.length,maxRank=Math.max(907,n),vals=arr.map(modeled);
  const ends=[...BAND_ENDS.filter(x=>x<n),n],next=new Map();
  let start=1;
  for(const end of ends){
    const s=start,e=end,startVal=legacy[s-1],endVal=legacy[e-1];
    if(s===e){
      const id=String(arr[s-1]?.x?.id??'');
      if(!id)return false;
      next.set(id,Math.round(clamp(MIN,startVal,MAX)));
      start=e+1;continue;
    }
    const modeledGaps=[],baseGaps=[];
    for(let r=s;r<e;r++){
      modeledGaps.push(Math.max(0,vals[r-1]-vals[r]));
      baseGaps.push(Math.max(.0001,legacy[r-1]-legacy[r]));
    }
    const localMedian=median(modeledGaps);
    const weights=baseGaps.map((g,i)=>{
      const ratio=clamp(MIN_RATIO,modeledGaps[i]/Math.max(localMedian,.0001),MAX_RATIO);
      return g*((1-BLEND)+BLEND*ratio);
    });
    const total=weights.reduce((a,b)=>a+b,0)||1,span=Math.max(0,startVal-endVal);
    let cur=startVal;
    const firstId=String(arr[s-1]?.x?.id??'');
    if(!firstId)return false;
    next.set(firstId,Math.round(clamp(MIN,cur,MAX)));
    for(let i=0;i<weights.length;i++){
      cur-=span*(weights[i]/total);
      const rank=s+i+1,id=String(arr[rank-1]?.x?.id??'');
      if(!id)return false;
      let out=Math.round(clamp(MIN,cur,MAX));
      if(rank===e)out=Math.round(clamp(MIN,endVal,MAX));
      next.set(id,out);
    }
    // Exact calculated ties should not receive different canonical values solely
    // from stable array order. Keep intentional V319 band boundaries intact.
    for(let r=s;r<=e;){
      let j=r;
      while(j<e&&vals[j]===vals[r-1])j++;
      if(j>r){
        let sum=0,count=0;
        for(let k=r;k<=j;k++){const id=String(arr[k-1]?.x?.id??''),v=Number(next.get(id));if(Number.isFinite(v)){sum+=v;count++}}
        if(count){const tied=Math.round(sum/count);for(let k=r;k<=j;k++){const id=String(arr[k-1]?.x?.id??'');next.set(id,tied)}}
      }
      r=j+1;
    }
    start=e+1;
  }
  const topId=String(arr[0]?.x?.id??'');
  if(!topId)return false;
  next.set(topId,MAX);
  if(next.size!==arr.length||!completeRoster(next))return false;

  let prev=Infinity;
  for(const z of arr){
    const v=Number(next.get(String(z?.x?.id??'')));
    if(!Number.isFinite(v)||v>prev)return false;
    prev=v;
  }

  return next;
}
// Use the accepted combined ranking for offensive prices. Revised IDPs can
// move within the candidate order, bounded by the unchanged offensive prices.
function compose(ranked, revised, reference, defensive) {
  if (revised.size !== ranked.length || reference.size !== revised.size) throw Error('Incomplete price maps');
  const result = new Map();
  let floor = 120;
  for (let i = ranked.length - 1; i >= 0; i--) {
    const id = String(ranked[i].x.id);
    if (!reference.has(id) || !revised.has(id) || result.has(id)) throw Error('Price identity mismatch');
    const anchor = reference.get(id);
    const candidate = revised.get(id);
    if (![anchor, candidate].every(v => Number.isInteger(v) && v >= 120 && v <= 9999)) throw Error('Invalid price');
    if (!defensive(ranked[i])) {
      if (anchor < floor) throw Error('Offensive order mismatch');
      floor = anchor;
    }
    result.set(id, defensive(ranked[i]) ? Math.max(floor, candidate) : anchor);
  }
  let ceiling = 9999;
  for (const row of ranked) {
    const id = String(row.x.id);
    ceiling = Math.min(ceiling, result.get(id));
    result.set(id, ceiling);
  }
  return result;
}
function playerValue(a){
  if(!a||a.type!=='player')return 0;
  const v=Number(map.get(key(a)));
  if(Number.isFinite(v)&&v>0)return v;
  return priorPlayer?priorPlayer(a):(priorCanonical?priorCanonical(a):0);
}
function canonicalValue(a){
  if(a?.type==='player')return playerValue(a);
  return priorCanonical?priorCanonical(a):0;
}
function canonicalPackageValue(items){return(items||[]).reduce((s,a)=>s+canonicalValue(a),0)}
function install(){
  const s=source();
  if(!s||typeof s.canonicalValue!=='function')return false;
  if(!installed){
    priorCanonical=s.canonicalValue.bind(s);
    priorPlayer=typeof s.playerValue==='function'?s.playerValue.bind(s):null;
  }
  if(!build(false))return false;
  if(installed)return true;

  s.playerValue=playerValue;
  s.canonicalValue=canonicalValue;
  s.canonicalPackageValue=canonicalPackageValue;
  window.tradeValueNormalizationV130=s;
  window.tradeValueNormalizationV139=s;
  window.baseValue=canonicalValue;
  window.packageValue=canonicalPackageValue;
  for(const e of [window.tradeEngine96,window.tradeEngine98,window.tradeEngine99].filter(Boolean)){
    try{Object.defineProperty(e,'assetValue',{configurable:true,enumerable:true,writable:true,value:canonicalValue})}catch(_){e.assetValue=canonicalValue}
  }
  installed=true;
  window.__modeledPlayerValuesV319='v319-v311-logic-current-modeled-player-values';
  return true;
}
function refresh(force=true){
  if(!installed){
    if(force){lastMaster=null;meta={...meta,ready:false}}
    return install();
  }
  if(!build(force))return false;
  return true;
}
// Schedule at most one full forced rebuild per event-loop turn. A microtask
// refresh can starve the browser during Sleeper load and status mutations.
let queuedForcedRefresh=false;
function queueForcedRefresh(){
  if(queuedForcedRefresh)return;
  queuedForcedRefresh=true;
  setTimeout(()=>{
    queuedForcedRefresh=false;
    if(rosterMetadataReady())refresh(true);
  },0);
}
function schedule(){
  for(const ms of [0,100,300,700,1500,3000,6000])setTimeout(()=>refresh(false),ms);
  // A completed scoring/consensus refresh can retain an identical status
  // string; never depend solely on MutationObserver for canonical rebuild.
  window.addEventListener?.('fll:valuation-refreshed',queueForcedRefresh);
  const status=document.getElementById('updateStatus');
  if(status&&typeof MutationObserver==='function'){
    observer=new MutationObserver(queueForcedRefresh);
    observer.observe(status,{subtree:true,childList:true,characterData:true,attributes:true});
  }
  document.addEventListener('click',e=>{
    if(!e.target?.closest?.('#updateBtn'))return;
    for(const ms of [250,800,1800,4000,7000])setTimeout(()=>refresh(true),ms);
  },true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule,{once:true});else schedule();
window.modeledPlayerValuesV319={
  MIN,MAX,BAND_ENDS,BLEND,MIN_RATIO,MAX_RATIO,
  build,install,refresh,rosterMetadataReady,playerValue,canonicalValue,
  snapshot(){return new Map(map)},
  get meta(){return{...meta}},
  get ready(){return installed&&meta.ready},
  get priorCanonical(){return priorCanonical}
};
})();