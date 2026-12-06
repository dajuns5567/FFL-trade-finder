(()=>{
'use strict';
const MIN=120,MAX=9999,PLAYER_BREAK=325,PLAYER_BREAK_VALUE=1825,ELITE_FIRST=7000;
const clamp=(a,x,b)=>Math.max(a,Math.min(x,b));
const round5=n=>Math.round(Number(n||0)/5)*5;
const originalBaseValue=typeof window.baseValue==='function'?window.baseValue.bind(window):null;
const originalPackageValue=typeof window.packageValue==='function'?window.packageValue.bind(window):null;
const originalPickValue=typeof window.pickValue==='function'?window.pickValue.bind(window):null;
let installed=false;
const stateRef=()=>{try{return typeof state!=='undefined'&&state?state:(window.state||{})}catch(_){return window.state||{}}};
const assets=()=>Array.from(stateRef().allAssets||[]);
const rankOf=a=>{try{return Math.max(1,Number(window.playerRankValue?.(a)?.rank)||0)}catch(_){return 0}};
function sourceProjectionFn(){return window.draftPickProjection92||window.draftPickProjection90||window.draftPickProjection86||null}
function currentMaxRank(){const rs=assets().filter(x=>x?.type==='player').map(rankOf).filter(Boolean);return Math.max(907,...rs)}
function playerValueForRank(rank,maxRank=currentMaxRank()){
 const r=clamp(1,Number(rank)||1,maxRank);
 if(r===1)return MAX;
 if(r<=PLAYER_BREAK){const t=(r-1)/(PLAYER_BREAK-1);return round5(PLAYER_BREAK_VALUE+(MAX-PLAYER_BREAK_VALUE)*Math.pow(Math.max(0,1-Math.pow(t,.56)),1.4));}
 const span=Math.max(1,maxRank-PLAYER_BREAK),t=(r-PLAYER_BREAK)/span;
 return round5(clamp(MIN,MIN+(PLAYER_BREAK_VALUE-MIN)*Math.pow(Math.max(0,1-Math.pow(t,.7)),1.5),PLAYER_BREAK_VALUE));
}
function playerValue(a){const r=rankOf(a);if(r)return playerValueForRank(r);try{const v=Number(originalBaseValue?.(a));return Number.isFinite(v)&&v>0?v:0}catch(_){return 0}}
function originalRoster(a){const n=Number(a?.original_owner);if(n)return n;const m=String(a?.id||'').match(/^pick-\d+-\d+-(\d+)$/);return m?Number(m[1]):0}
function teamName(id){return window.teamName?.(id)||`Roster ${id}`}
function nearestSeason(){const ys=assets().filter(x=>x?.type==='pick').map(x=>Number(x.season)).filter(Number.isFinite);return ys.length?Math.min(...ys):null}
function sourceValue(a){
 if(!a||a.type!=='pick')return 0;
 try{const p=sourceProjectionFn();const v=Number(p?.(a)?.value);if(Number.isFinite(v)&&v>0)return v}catch(_){}
 try{const v=Number(originalPickValue?.(a));if(Number.isFinite(v)&&v>0)return v}catch(_){}
 return 0;
}
function sourceAnchor(){const y=nearestSeason();if(!y)return 0;const vals=assets().filter(x=>x?.type==='pick'&&Number(x.season)===y&&Number(x.round)===1).map(sourceValue).filter(v=>v>0);return vals.length?Math.max(...vals):0}
function pickScale(){const a=sourceAnchor();return a>0?ELITE_FIRST/a:1}
// Dynasty pick values cannot flatline in consecutive future drafts. The existing
// v92 source provides a .88 annual horizon; enforce it as an upper bound
// against the SAME round and original team's nearest-draft source value.
// This avoids double-discounting an already-conservative source while keeping
// the verified 50/50 projected slot and original pick ownership intact.
const FUTURE_PICK_YEAR_MULTIPLIER=.88;
// Reuse only within one synchronous calculation. Never keep a normalized
// scale across calls: a fresh standings/projection/ownership update must take
// effect immediately, including same-week corrections and source fallback.
function pickValue(a){return normalizedPickValue(a,{})}
function normalizedPickValue(a,context){
 const raw=sourceValue(a);if(!(raw>0))return MIN;
 const scale=context.scale??(context.scale=pickScale()),year=Number(a?.season),near=nearestSeason();
 let value=raw*scale;
 if(Number.isInteger(year)&&Number.isInteger(near)&&year>near){
  const distance=year-near,roster=originalRoster(a),round=Number(a?.round);
  const comparable=assets().find(x=>x?.type==='pick'&&Number(x.season)===near&&
    Number(x.round)===round&&originalRoster(x)===roster);
  const reference=comparable?sourceValue(comparable):0;
  const cap=(reference>0?reference:raw)*scale*
    Math.pow(FUTURE_PICK_YEAR_MULTIPLIER,distance);
  value=Math.min(value,cap);
  // The nearest-year anchor limits the entire horizon, while the immediately
  // preceding available season also constrains each successive year. This
  // prevents an underpriced 2028 pick from being exceeded by its 2029 peer.
  const previous=assets().find(x=>x?.type==='pick'&&Number(x.season)===year-1&&
    Number(x.round)===round&&originalRoster(x)===roster);
  if(previous&&sourceValue(previous)>0)
   value=Math.min(value,normalizedPickValue(previous,context)*FUTURE_PICK_YEAR_MULTIPLIER);
 }
 return round5(Math.max(MIN,value));
}
function canonicalValue(a){if(a?.type==='player')return playerValue(a);if(a?.type==='pick')return pickValue(a);try{const v=Number(originalBaseValue?.(a));return Number.isFinite(v)&&v>0?v:0}catch(_){return 0}}
function canonicalPackageValue(items){return (items||[]).reduce((s,a)=>s+canonicalValue(a),0)}
function pickContext(a){let p={};try{p=sourceProjectionFn()?.(a)||{}}catch(_){}const rid=originalRoster(a),context={};return{...p,originalRoster:rid,originalTeam:p.originalTeam||teamName(rid),currentOwner:Number(a?.owner)||0,currentOwnerTeam:p.currentOwnerTeam||teamName(Number(a?.owner)),projectedSlot:Number(p.projectedSlot)||16,value:normalizedPickValue(a,context),sourceValue:sourceValue(a),displayScale:context.scale??pickScale(),source:p.source||'existing draft-pick valuation source'}}
function install(){
 if(installed)return true;installed=true;
 window.baseValue=a=>canonicalValue(a);
 window.packageValue=items=>canonicalPackageValue(items);
 for(const e of [window.tradeEngine96,window.tradeEngine98,window.tradeEngine99].filter(Boolean)){
   try{Object.defineProperty(e,'assetValue',{configurable:true,enumerable:true,writable:true,value:canonicalValue})}catch(_){e.assetValue=canonicalValue}
 }
 window.__tradeValueNormalization='v141-state-aware-player-9999-pick-7000';
 return true;
}
const api={MIN,MAX,ELITE_FIRST,stateRef,assets,rankOf,currentMaxRank,playerValueForRank,playerValue,nearestSeason,sourceValue,sourceAnchor,pickScale,pickValue,pickContext,canonicalValue,canonicalPackageValue,install,originalBaseValue,originalPackageValue,originalPickValue};
window.tradeValueNormalizationV139=api;
window.tradeValueNormalizationV130=api;
install();
})();
