(()=>{
'use strict';
const API='/.netlify/functions/value-history',SIGNAL_API='/.netlify/functions/player-signals';
// V96: single-source IDP consensus retention changes prices. Preserve V94/V95
// snapshots in their original model eras; new records require verified V94
// scorer, V95 evidence floor, V96 IDP consensus contract and V92 compression.
const HISTORY_VALUATION_MODEL='idp-v96-single-source-continuous-v95-evidence';
// V100 Deploy Preview verification: distinct experimental era, strictly
// read-only against the existing V96 archive until a separately checked
// model-era migration is approved. Production V96 remains unchanged.
const V100_PREVIEW_VALUATION_MODEL='idp-v100-source-free-evidence-10pct-v96-lineage';
const V101_PREVIEW_VALUATION_MODEL='idp-v101-verified-role-growth-v100-source-free-lineage';
const V102_PREVIEW_VALUATION_MODEL='idp-v102-sample-maturity-v101-role-growth-lineage';
const V102_CANDIDATE_BLOB='83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974';
const V103_VALUATION_MODEL='idp-v103-production-smoothing-v102-historical-lineage';
const V103_SCORER_BLOB='2638bdf08bcf6dc13c6e536f5cd4b01f7ff6984e';
async function verifiedV102ScorerBlob(scorer,expected=V102_CANDIDATE_BLOB){
 const source=new TextEncoder().encode(scorer);
 const header=new TextEncoder().encode('blob '+source.length+'\0');
 const bytes=new Uint8Array(header.length+source.length);
 bytes.set(header);bytes.set(source,header.length);
 const hash=await crypto.subtle.digest('SHA-1',bytes);
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===expected;
}
// Report actual running production evidence, not just the existence of a
// smoothing source file. The scheduled collector independently validates this.
window.valueHistoryV103EvidenceHealth=function(){
 const st=window.state||{},h=st.sleeperHistory||{},e=h.idpProductionEvidence;
 const mode=h.weightPlan?.mode,season=Number(h.currentSeason),completedWeek=Number(h.completedWeek);
 const result={schema:1,sourceModel:V102_PREVIEW_VALUATION_MODEL,sourceBlob:V102_CANDIDATE_BLOB,mode,season,completedWeek,generatedAt:h.generatedAt,identityVerified:false,eligible:0,applied:0,noPrior:0,rawParityFailures:0,missingEvidence:0,invalidPrior:0};
 if(h.complete!==true||h.imported!==true||!Number.isFinite(Date.parse(h.generatedAt)))return result;
 if(mode!=='in-season'){
   result.identityVerified=['preseason-offseason','postseason-offseason'].includes(mode)&&!e;
   return result;
 }
 const scoringKey=JSON.stringify(Object.entries({...scoring,...(st.league?.scoring_settings||{})}).filter(([k])=>k.startsWith('idp_')));
 result.identityVerified=e?.schema===1&&e.sourceModel===V102_PREVIEW_VALUATION_MODEL&&e.sourceBlob===V102_CANDIDATE_BLOB&&e.generatedAt===h.generatedAt&&e.season===season&&e.completedWeek===completedWeek&&e.scoringKey===scoringKey;
 const master=window.ensureMaster?.()||[];
 if(master.length<1000){result.identityVerified=false;return result;}
 for(const z of master){
   if(window.groupPos?.(z.x)!=='IDP')continue;
   const p=z.production||{},games=Number(p.m?.currentSeasonGames)||0;
   if(games<2||p.noQualifiedSleeperScoring)continue;
   result.eligible++;
   const trace=p.idpProductionSmoothing,r=e?.records?.[String(z.x.id)];
   if(!result.identityVerified||!r||!trace){result.missingEvidence++;continue;}
   if(r.games!==games||!Number.isFinite(r.raw)||!Number.isFinite(trace.raw)||Math.abs(r.raw-trace.raw)>1e-7||trace.status==='current-production-parity-failed'){result.rawParityFailures++;continue;}
   if(!Array.isArray(r.prior)||r.prior.length>Math.min(2,games-1)||r.prior.some((q,i)=>q?.games!==games-i-1||!Number.isFinite(q.score)||q.score<180||q.score>1500)){result.invalidPrior++;continue;}
   if(r.prior.length===0&&trace.status==='no-contiguous-prior'&&trace.used===1&&p.value===trace.raw){result.noPrior++;continue;}
   if(r.prior.length>0&&trace.status==='applied'&&trace.used===r.prior.length+1){
     const values=[trace.raw,...r.prior.map(q=>q.score)],weights=[.50,.30,.20].slice(0,values.length);
     const expected=values.reduce((a,v,i)=>a+v*weights[i],0)/weights.reduce((a,v)=>a+v,0);
     if(Math.abs(expected-p.value)<=1e-7){result.applied++;continue;}
   }
   result.invalidPrior++;
 }
 return result;
};
const V108_MODEL='idp-v108-preserved-five-game-v103-historical-lineage';
const V108_RAW_MODEL='research-legacy-fixed-raw-v1';
const V108_RAW_BLOB='83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974';
const V108_STAGE_BLOBS=Object.freeze({
 '/valuation-idp-v25-perf.js':'436b999f31727ec43277603d02e486dcbaeca5c0',
 '/valuation-idp-v36.js':'7703d29ca21147cbeb5055df0e739180802d951f',
 '/valuation-idp-v43.js':'d244049534d31df8331587d212b3cbfc8e8b12c8'
});
window.valueHistoryV108EvidenceHealth=function(){
 const st=window.state||{},h=st.sleeperHistory||{},e=h.idpProductionEvidence;
 const mode=h.weightPlan?.mode,season=Number(h.currentSeason),completedWeek=Number(h.completedWeek);
 const result={schema:1,sourceModel:V108_RAW_MODEL,sourceBlob:V108_RAW_BLOB,mode,season,completedWeek,generatedAt:h.generatedAt,identityVerified:false,eligible:0,applied:0,noPrior:0,rawParityFailures:0,missingEvidence:0,invalidPrior:0};
 if(h.complete!==true||h.imported!==true||!Number.isFinite(Date.parse(h.generatedAt)))return result;
 if(mode!=='in-season'){
   result.identityVerified=['preseason-offseason','postseason-offseason'].includes(mode)&&!e;
   return result;
 }
 const scoringKey=JSON.stringify(Object.entries({...scoring,...(st.league?.scoring_settings||{})}).filter(([k])=>k.startsWith('idp_')));
 result.identityVerified=e?.schema===1&&e.sourceModel===V108_RAW_MODEL&&e.sourceBlob===V108_RAW_BLOB&&e.generatedAt===h.generatedAt&&e.season===season&&e.completedWeek===completedWeek&&e.scoringKey===scoringKey;
 const master=window.ensureMaster?.()||[];
 if(master.length<1000){result.identityVerified=false;return result;}
 for(const z of master){
   if(window.groupPos?.(z.x)!=='IDP')continue;
   const p=z.production||{},games=Number(p.m?.currentSeasonGames)||0;
   if(games<2||p.noQualifiedSleeperScoring||p.idpNoQualifiedSleeperScoringV95)continue;
   result.eligible++;
   const trace=p.idpProductionSmoothing,r=e?.records?.[String(z.x.id)];
   if(!result.identityVerified||!r||!trace){result.missingEvidence++;continue;}
   if(r.games!==games||!Number.isFinite(r.raw)||r.raw<180||r.raw>1500||!Number.isFinite(trace.raw)||Math.abs(r.raw-trace.raw)>1e-7||trace.status==='current-production-parity-failed'){result.rawParityFailures++;continue;}
   if(!Array.isArray(r.prior)||r.prior.length>Math.min(4,games-1)||r.prior.some((q,i)=>q?.games!==games-i-1||!Number.isFinite(q.score)||q.score<180||q.score>1500)){result.invalidPrior++;continue;}
   if(r.prior.length===0&&trace.status==='no-contiguous-prior'&&trace.used===1&&p.value===trace.raw){result.noPrior++;continue;}
   if(r.prior.length>0&&trace.status==='applied'&&trace.used===r.prior.length+1){
     const values=[trace.raw,...r.prior.map(q=>q.score)],weights=[.35,.25,.18,.13,.09].slice(0,values.length);
     const expected=values.reduce((a,v,i)=>a+v*weights[i],0)/weights.reduce((a,v)=>a+v,0);
     if(Array.isArray(trace.weights)&&JSON.stringify(trace.weights)===JSON.stringify(weights)&&Math.abs(expected-p.value)<=1e-7){result.applied++;continue;}
   }
   result.invalidPrior++;
 }
 return result;
};
window.valueHistoryModelV90=null;
async function verifyLiveValuationModelV95(){
 try{
  const paths=['/valuation-idp-v25-perf.js','/valuation-idp-v43.js'];
  const responses=await Promise.all(paths.map(path=>fetch(path,{cache:'no-store'})));
  if(responses.some(r=>!r.ok))throw Error('valuation-source-unavailable');
  const [scorer,curve]=await Promise.all(responses.map(r=>r.text()));
  // Recognize the new era only from running source identity plus complete evidence.
  // A partial/corrupt V108 runtime cannot fall through to an older model tag.
  const v108Marker=window.fflIdpScoringModelV94==='research-legacy-five-game-fixed-v1';
  if(v108Marker||scorer.includes('research-legacy-five-game-fixed-v1')){
    window.valueHistoryModelV90=null;
    window.__v108ValuationEraReadOnly=true;
    window.valueHistoryV108StageBlobs=null;
    const y=await fetch('/valuation-idp-v36.js',{cache:'no-store'});
    if(!y.ok)return null;
    const young=await y.text();
    const sources={'/valuation-idp-v25-perf.js':scorer,'/valuation-idp-v36.js':young,'/valuation-idp-v43.js':curve};
    const exact=(await Promise.all(Object.entries(V108_STAGE_BLOBS).map(([path,blob])=>verifiedV102ScorerBlob(sources[path],blob)))).every(Boolean);
    const h=window.valueHistoryV108EvidenceHealth();
    const validHealth=h.identityVerified&&h.applied+h.noPrior===h.eligible&&!h.rawParityFailures&&!h.missingEvidence&&!h.invalidPrior&&(h.mode!=='in-season'||h.eligible>0);
    const consensus=window.__fllConsensusRefresh;
    const v96=Object.values(window.state?.consensusComposite?.detailsById||{}).some(d=>d?.idpSingleSourceEvidence?.retainedPublisherRankShare===.50&&Number.isFinite(Number(d.idpSingleSourceEvidence.observedIdpRank))&&Number.isFinite(Number(d.idpSingleSourceEvidence.effectiveIdpRank)));
    if(exact&&v108Marker&&typeof window.idpV25PropagationAudit==='function'&&window.fflIdpCompressionModelV92==='v92-balanced-retention'&&validHealth&&v96&&consensus?.complete===true&&consensus?.ok===true&&Number(consensus.successful)>=7){
      window.valueHistoryV108StageBlobs=Object.fromEntries(Object.entries(V108_STAGE_BLOBS).map(([p,b])=>[p.slice(1),b]));
      window.valueHistoryModelV90=V108_MODEL;
    }
    return window.valueHistoryModelV90;
  }
  const v94=scorer.includes('v94StableDeclineSupport')&&
    scorer.includes('const support=mean>=10?stability*decline*incomplete:0')&&
    scorer.includes('const sustainedRoleShare=Math.min(.70,v75CurrentShare+.15*support)');
  const v95=scorer.includes('idpNoQualifiedSleeperScoringV95')&&
    scorer.includes('noQualifiedScoring?Math.min(score.value,180):score.value');
  // The consensus aggregate runs in Netlify's server function; checking a
  // static source path would not verify the executable result. Instead require
  // source-specific V96 evidence in the ACTUAL current server-computed model.
  const v96=Object.values(window.state?.consensusComposite?.detailsById||{})
    .some(d=>d?.idpSingleSourceEvidence?.retainedPublisherRankShare===.50&&
      Number.isFinite(Number(d.idpSingleSourceEvidence.observedIdpRank))&&
      Number.isFinite(Number(d.idpSingleSourceEvidence.effectiveIdpRank)));
  const v92=curve.includes('Math.round(compressed*.01*support*evidence)')&&
    curve.includes('servedFactor*1.025');
  // The IDP runtime must also be installed, not merely served as a dormant asset.
  const running=typeof window.idpV25PropagationAudit==='function'&&
    window.fflIdpScoringModelV94==='v94-verified-stable-veteran'&&
    window.fflIdpCompressionModelV92==='v92-balanced-retention';
  window.valueHistoryModelV90=v94&&v95&&v96&&v92&&running?HISTORY_VALUATION_MODEL:null;
  const v100=scorer.includes('idpV100SourceFreeBreakout')&&
    scorer.includes('verified-snaps-per-game')&&
    scorer.includes('Math.round(originalBlend.value*1.10)');
  // Never record candidate values with the V96 history identifier.
  // verifyLiveValuationModelV95() returns a non-V96 tag so the current
  // snapshot writer fails closed; archive GET remains read-only in previews.
  // The V101 preview changes the league-scored IDP current-season maturity
  // gate, not just the source-free consensus fallback: it must never be
  // misidentified as V100 or the archived V96 valuation era.
  const v101=v100&&scorer.includes('V101 offline research:')&&
    scorer.includes('past<100');
  // V102 staging must not be mistaken for the still-approved V101 era.
  // Fail closed on a changed L2 source. No durable writer accepts V102 yet.
  const v102Source=scorer.includes('const originalLegacyPpg=')&&scorer.includes('let evidenceConfidence=');
  if(v102Source&&scorer.includes('idpProductionSmoothing')){
    const healthy=window.valueHistoryV103EvidenceHealth();
    window.valueHistoryModelV90=window.valueHistoryModelV90&&v101&&await verifiedV102ScorerBlob(scorer,V103_SCORER_BLOB)&&healthy.identityVerified&&healthy.applied+healthy.noPrior===healthy.eligible&&!healthy.rawParityFailures&&!healthy.missingEvidence&&!healthy.invalidPrior?V103_VALUATION_MODEL:null;
    window.__v103ValuationEraReadOnly=true;
  }else if(v102Source){
    window.valueHistoryModelV90=window.valueHistoryModelV90&&v101&&await verifiedV102ScorerBlob(scorer)?V102_PREVIEW_VALUATION_MODEL:null;
    window.__v102PreviewValuationEraReadOnly=window.valueHistoryModelV90===V102_PREVIEW_VALUATION_MODEL;
  }else if(window.valueHistoryModelV90&&v101){
    window.valueHistoryModelV90=V101_PREVIEW_VALUATION_MODEL;
    window.__v101PreviewValuationEraReadOnly=true;
  }else if(window.valueHistoryModelV90&&v100){
    window.valueHistoryModelV90=V100_PREVIEW_VALUATION_MODEL;
    window.__v100PreviewValuationEraReadOnly=true;
  }
 }catch(e){
  window.valueHistoryModelV90=null;
 }
 return window.valueHistoryModelV90;
}
window.verifyValueHistoryModelV95=verifyLiveValuationModelV95;
window.addEventListener('load',()=>{void verifyLiveValuationModelV95()});
if(document.readyState==='complete')void verifyLiveValuationModelV95();
// Experimental deploy previews may read archival history but must never
// persist their branch-specific ranks into the canonical shared timeline.
const isValueHistoryDeployPreview=()=>/^(?:deploy-preview-\d+|[a-f0-9]{24})--[a-z0-9-]+\.netlify\.app$/i.test(location.hostname);
let installed=false,uiReady=false,snapshotTimer=null,marketCache=null,marketIntelligenceGeneration=0,marketInsightsCache=null,marketSignalCache=null,marketInsightsPending=null,marketSignalsPending=null,marketIntelPeriod='7D',marketVolatilityPool='ALL',currentPlayerId=null,trackedTeamId=null,playerHistoryTeamId=null,currentView='market',marketSort={key:'value',dir:-1},teamNetSort={key:'value',dir:-1},teamAttributionPeriod='7D',tradeHistoryCache=null,tradeHistoryCacheAt=0,tradeTeamFilter='',tradeYearFilter='',tradeMonthFilter='',marketPeriods={valueRisers:'7D',valueFallers:'7D',rankRisers:'7D',rankFallers:'7D'},teamPeriods={valueRisers:'7D',valueFallers:'7D',rankRisers:'30D',rankFallers:'30D',posRankRisers:'30D',posRankFallers:'30D'},marketPools={valueRisers:'ALL',valueFallers:'ALL',rankRisers:'ALL',rankFallers:'ALL'},teamPools={valueRisers:'ALL',valueFallers:'ALL',rankRisers:'ALL',rankFallers:'ALL',posRankRisers:'ALL',posRankFallers:'ALL'},playerScoringCache=new Map(),playerScoringCompleteAt=new Map(),playerScoringCacheAt=new Map(),playerScoringPending=new Map(),teamNetCache=new Map(),tradeDetailState=new Map();
// Market Intelligence and all Market Movers cards represent one selected
// historical period. Track My Team deliberately keeps independent selectors.
function setMarketDashboardPeriodV116(period){
 const allowed=['1D','7D','30D','90D','1Y','ALL'];
 if(!allowed.includes(String(period)))return false;
 marketIntelPeriod=period;
 for(const key of Object.keys(marketPeriods))marketPeriods[key]=period;
 return true;
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tv=()=>window.tradeValueNormalizationV139||window.tradeValueNormalizationV130||{};
const fmt=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:0});
const signed=n=>{const v=Number(n)||0;return`${v>0?'+':''}${fmt(v)}`};
const signedPct=n=>{const v=Number(n)||0;return`${v>0?'+':''}${v.toFixed(1)}%`};
const dateShort=t=>{try{return new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}catch{return'—'}};
const dateTime=t=>{try{return new Date(t).toLocaleString()}catch{return'—'}};

function addStyles(){
  if(document.getElementById('vhHubStyles'))return;
  const st=document.createElement('style');st.id='vhHubStyles';
  st.textContent=`
  #valueHistory>.card{border:0!important;background:color-mix(in srgb,var(--card) 72%,#06080c);box-shadow:none!important}
  #valueHistory #vhContent{display:grid;gap:16px}
  #valueHistory .vh-grid,#valueHistory .vh-grid-2,#valueHistory .vh-rank-grid{margin:0}
  #valueHistory .vh-shell{display:grid;gap:16px}
  #valueHistory .vh-control-row{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;margin:4px 0 0;padding-bottom:4px}
  #valueHistory .vh-hero{display:block;margin:0 0 4px}
  #valueHistory .vh-hero[hidden]{display:none!important}
  #valueHistory .vh-search-wrap{width:min(440px,100%)}
  #valueHistory .vh-search-wrap label b{display:block;font-size:15px;font-weight:900;letter-spacing:.02em;color:#f4f4f5;margin-bottom:3px}
  #valueHistory .vh-search-wrap input{margin:7px 0 0}
  #valueHistory .vh-search-wrap input:focus,#valueHistory .vh-search-wrap input:focus-visible,#valueHistory input[type="search"]:focus,#valueHistory input[type="search"]:focus-visible{outline:none!important;border-color:#e4b53f!important;box-shadow:0 0 0 2px rgba(228,181,63,.30),0 0 18px rgba(228,181,63,.20)!important}
  #valueHistory .vh-status{font-size:12px;color:var(--muted);text-align:right;line-height:1.45;padding:0 2px;white-space:nowrap}
  #valueHistory .vh-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
  #valueHistory .vh-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:stretch}
  #valueHistory .vh-card-head{display:grid;grid-template-columns:1fr;gap:10px;align-content:start}
  #valueHistory .vh-mover-card{height:100%;border-left:2px solid color-mix(in srgb,#e4b53f 48%,var(--line));background:color-mix(in srgb,var(--card) 72%,#06080c)!important}
  #valueHistory .vh-mover-card .vh-card-head{min-height:102px}
  #valueHistory .vh-mover-card .vh-card-actions{align-self:end}
  #valueHistory .vh-card-periods{display:flex;gap:4px;flex-wrap:wrap}
  #valueHistory .vh-card-periods button{padding:6px 9px;min-width:0;font-size:12px;font-weight:800}
  #valueHistory .vh-card-periods button:not(.secondary){color:#e4b53f!important;background:color-mix(in srgb,#e4b53f 15%,var(--card))!important;border-color:color-mix(in srgb,#e4b53f 52%,var(--line))!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,#e4b53f 28%,transparent),0 3px 10px rgba(0,0,0,.16)!important}
  #valueHistory .vh-pool-filter{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:3px}
  #valueHistory .vh-pool-filter>span{font-size:10px;font-weight:900;letter-spacing:.065em;text-transform:uppercase;color:var(--muted);margin-right:2px}
  #valueHistory .vh-pool-filter button{padding:4px 7px;min-width:0;font-size:10px;font-weight:800}
  #valueHistory .vh-pool-filter button:not(.secondary){color:#e4b53f!important;background:color-mix(in srgb,#e4b53f 15%,var(--card))!important;border-color:color-mix(in srgb,#e4b53f 52%,var(--line))!important}
  #valueHistory .vh-market-table{background:color-mix(in srgb,var(--card) 72%,#06080c)!important}
  #valueHistory .vh-market-table summary{cursor:pointer;color:#e4b53f;font-size:17px;font-weight:900;letter-spacing:.075em;text-transform:uppercase;padding:4px 0 8px;border-bottom:1px solid color-mix(in srgb,#e4b53f 28%,var(--line));list-style-position:inside}
  #valueHistory .vh-market-table summary::marker{color:#e4b53f}
  #valueHistory .vh-market-table summary{display:flex;align-items:center;justify-content:space-between;gap:12px;list-style:none}
  #valueHistory .vh-market-table summary::-webkit-details-marker{display:none}
  #valueHistory .vh-details-state{font-size:11px;font-weight:900;letter-spacing:.06em;color:#e4b53f}
  #valueHistory .vh-state-close{display:none}
  #valueHistory .vh-market-table[open] .vh-state-open{display:none}
  #valueHistory .vh-market-table[open] .vh-state-close{display:inline}
  #valueHistory .vh-selected-divider b{display:block;font-size:14px}
  #valueHistory .vh-selected-divider small{display:block;color:var(--muted);font-size:11px;font-weight:600;letter-spacing:0;margin-top:3px}
  #valueHistory .vh-card{position:relative;border:1px solid var(--line);background:var(--card);border-radius:14px;padding:14px;min-width:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.018)}
  #valueHistory .vh-card:before{content:"";position:absolute;left:18px;right:18px;top:-1px;height:1px;background:linear-gradient(90deg,transparent,rgba(228,181,63,.26),transparent);pointer-events:none}
  #valueHistory .vh-card h3{margin:0 0 5px;font-size:16px;font-weight:850;letter-spacing:.01em;color:#f4f4f5}
  #valueHistory .vh-card-head>div>h3,#valueHistory .vh-section-heading{font-size:17px!important;color:#e4b53f!important;font-weight:900!important;letter-spacing:.075em!important;text-transform:uppercase;margin-bottom:6px!important}
  #valueHistory .vh-similar-title{font-size:20px!important;color:#e4b53f!important;font-weight:900!important;letter-spacing:.075em!important;text-transform:uppercase;margin-bottom:5px!important}
  #valueHistory .vh-filter-card{padding:14px 16px}
  #valueHistory .vh-filter-label{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#e4b53f;margin-bottom:9px}
  #valueHistory .vh-card .vh-sub{font-size:12px;color:var(--muted);margin-bottom:10px}
  #valueHistory .vh-list{display:grid;gap:5px}
  #valueHistory .vh-mover{display:grid;grid-template-columns:26px minmax(0,1fr) auto auto;gap:8px;align-items:center;padding:7px 0;border-top:1px solid color-mix(in srgb,var(--line) 70%,transparent)}
  #valueHistory .vh-mover:first-child{border-top:0}
  #valueHistory .vh-ranknum{font-size:17px;font-weight:950;color:#f0bc28;text-align:center;font-variant-numeric:tabular-nums;line-height:1;-webkit-text-stroke:.7px #05070a;text-shadow:-1px -1px 0 #05070a,1px -1px 0 #05070a,-1px 1px 0 #05070a,1px 1px 0 #05070a}
  #valueHistory .vh-player-link{background:transparent!important;border:0!important;box-shadow:none!important;border-radius:0!important;padding:0!important;color:inherit!important;text-align:left;font:inherit;cursor:pointer;min-width:0;outline:0}
  #valueHistory .vh-player-link:hover,#valueHistory .vh-player-link:focus-visible{text-decoration:none!important;color:#e4b53f!important}
  #valueHistory .vh-player-link:hover b,#valueHistory .vh-player-link:focus-visible b{color:#e4b53f!important;text-decoration:underline}
  #valueHistory .vh-player-link:hover small,#valueHistory .vh-player-link:focus-visible small{color:#f2c75d!important}
  #valueHistory .vh-player-name-line{display:flex;align-items:center;gap:6px;min-width:0}
  #valueHistory .vh-player-name-line b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #valueHistory .vh-player-link b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #valueHistory .vh-player-link small{color:var(--muted)}
  #valueHistory .vh-history-cue{display:inline-flex;align-items:center;white-space:nowrap;font-size:9px;font-weight:900;letter-spacing:.045em;text-transform:uppercase}
  #valueHistory .vh-player-link .vh-history-cue{color:#e4b53f!important}
  #valueHistory .vh-player-link:hover .vh-history-cue,#valueHistory .vh-player-link:focus-visible .vh-history-cue{color:#f2c75d!important}
  #valueHistory .vh-delta{font-weight:700;font-variant-numeric:tabular-nums;text-align:right}
  #valueHistory .vh-up{color:var(--good,#1f9d68)}
  #valueHistory .vh-down{color:var(--bad,#c45151)}
  #valueHistory .vh-neutral{color:var(--muted)}
  #valueHistory .vh-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  #valueHistory .vh-profile-info{display:grid;grid-template-columns:minmax(210px,1.15fr) minmax(560px,3.8fr) minmax(165px,.9fr);gap:0;align-items:stretch}
  #valueHistory .vh-profile-primary{display:grid;grid-template-rows:18px 38px 18px;align-content:center;justify-items:center;text-align:center;min-width:0;padding:10px 16px}
  #valueHistory .vh-profile-primary>small{color:#e4b53f;font-size:12px;font-weight:900;letter-spacing:.075em;text-transform:uppercase;margin:0;line-height:18px}
  /* vh-fit-text-guard: preserve box/header dimensions; shrink overflowing text only */
  #valueHistory .vh-profile-primary,#valueHistory .vh-profile-fact,#valueHistory .vh-current,#valueHistory .vh-metric{overflow:hidden}
  #valueHistory .vh-profile-primary h2{margin:0;font-size:22px;line-height:38px;letter-spacing:-.01em;align-self:center;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #valueHistory .vh-profile-kicker{display:flex;gap:6px;flex-wrap:nowrap;align-items:center;justify-content:center;min-width:0}
  #valueHistory .vh-profile-kicker span{display:inline-flex;align-items:center;padding:2px 6px;border:0;border-radius:0;background:transparent;font-size:12px;color:var(--muted);white-space:nowrap}
  #valueHistory .vh-profile-kicker span+span:before{content:"•";margin-right:6px;color:color-mix(in srgb,#e4b53f 65%,var(--muted))}
  #valueHistory .vh-profile-facts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0}
  #valueHistory .vh-profile-fact{border-left:1px solid var(--line);padding:10px 16px;min-width:0;display:grid;grid-template-rows:18px 38px 18px;align-content:center;justify-items:center;text-align:center}
  #valueHistory .vh-profile-fact small{color:#e4b53f;font-size:12px;font-weight:900;letter-spacing:.075em;text-transform:uppercase;margin:0;line-height:18px}
  #valueHistory .vh-profile-fact b{font-size:15px;line-height:38px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;align-self:center}
  #valueHistory .vh-profile-fact span{font-size:12px;color:var(--muted);margin:0;line-height:18px}
  #valueHistory .vh-current{display:grid;grid-template-rows:18px 38px 18px;align-content:center;justify-items:center;text-align:center;border-left:1px solid var(--line);padding:10px 16px;min-width:0}
  /* Current value is in the card header, NEVER on the archived SVG line. */
  #valueHistory .vh-current-price-summary{display:flex;align-items:baseline;gap:10px 14px;flex-wrap:wrap;padding:8px 12px;margin-bottom:6px;border:1px solid color-mix(in srgb,var(--line) 82%,transparent);border-radius:10px;background:color-mix(in srgb,var(--card) 85%,#0a1018)}
  #valueHistory .vh-current-price-label{font-size:11px;font-weight:800;letter-spacing:.055em;text-transform:uppercase;color:var(--muted)}
  #valueHistory .vh-current-price-number{font-size:21px;line-height:1.25;font-weight:900;color:#f4f4f5;font-variant-numeric:tabular-nums}
  #valueHistory .vh-current-price-recorded{font-size:11px;color:var(--muted);margin-left:auto;white-space:nowrap}
  #valueHistory .vh-current-price-recorded b{color:#e4b53f;font-variant-numeric:tabular-nums}
  @media(max-width:520px){#valueHistory .vh-current-price-recorded{margin-left:0;width:100%}}

  #valueHistory .vh-current small{font-size:12px;font-weight:900;letter-spacing:.075em;text-transform:uppercase;color:#e4b53f!important;margin:0;line-height:18px}
  #valueHistory .vh-current .vh-big{font-size:36px;font-weight:900;line-height:38px}
  /* Dense history: draw a legible trace, keep all snapshots interactive. */
  #valueHistory .vh-hover-guide{stroke:#e4b53f;stroke-width:1;stroke-dasharray:4 4;opacity:.55;pointer-events:none;vector-effect:non-scaling-stroke}
  #valueHistory .vh-hover-dot{fill:#e4b53f;stroke:var(--card);stroke-width:2;pointer-events:none;vector-effect:non-scaling-stroke}
  #valueHistory .vh-plot-hit{cursor:crosshair;touch-action:pan-y}
  #valueHistory .vh-plot-hit:focus-visible{outline:none;stroke:#e4b53f;stroke-width:1;stroke-dasharray:3 5}
  #valueHistory .vh-rank-chart svg{display:block;width:100%;height:auto}
  #valueHistory .vh-rank-chart .vh-axis{stroke:currentColor;opacity:.25}
  #valueHistory .vh-rank-chart .vh-axis-text{fill:currentColor;font-size:10px;opacity:.72}
  #valueHistory .vh-rank-chart .vh-rank-line{fill:none;stroke:#e4b53f;stroke-width:3;vector-effect:non-scaling-stroke}
  #valueHistory .vh-rank-chart .vh-rank-dot{fill:#e4b53f;stroke:var(--card);stroke-width:1.5}
  #valueHistory .vh-periods{display:flex;gap:6px;flex-wrap:wrap}
  #valueHistory .vh-periods button{min-width:58px;padding:8px 12px;font-weight:800}
  #valueHistory .vh-periods button:not(.secondary){color:#e4b53f!important;background:color-mix(in srgb,#e4b53f 15%,var(--card))!important;border-color:color-mix(in srgb,#e4b53f 55%,var(--line))!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,#e4b53f 28%,transparent),0 3px 10px rgba(0,0,0,.16)!important}
  #valueHistory .vh-metrics{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
  #valueHistory .vh-metric{border:1px solid var(--line);border-radius:12px;padding:12px 10px;background:color-mix(in srgb,var(--card) 92%,transparent);display:grid;grid-template-rows:28px 26px 16px;align-content:center;justify-items:center;text-align:center;min-height:82px}
  #valueHistory .vh-metric>small{display:flex;align-items:center;justify-content:center;min-height:28px;color:#e4b53f;font-size:11px;font-weight:900;letter-spacing:.07em;text-transform:uppercase;margin:0;text-align:center;line-height:14px}
  #valueHistory .vh-metric b{font-size:18px;line-height:26px;align-self:center}
  #valueHistory .vh-metric .vh-metric-time{font-size:10px;color:var(--muted);margin:0;line-height:16px;min-height:16px}
  #valueHistory .vh-chart-card{padding:12px}
  #valueHistory .vh-chart-card svg{display:block;width:100%;height:auto;border-radius:10px}
  #valueHistory .vh-value-chart{position:relative;padding-top:0;min-width:0}
  #valueHistory .vh-value-axis{fill:currentColor;font-size:13px;font-weight:700;opacity:.88}
  #valueHistory .vh-refresh-callout{position:relative;inset:auto;z-index:1;width:min(330px,100%);min-width:0;max-width:100%;margin:8px 0 12px auto;padding:10px 12px;border:1px solid color-mix(in srgb,#e4b53f 52%,var(--line));border-radius:12px;background:linear-gradient(180deg,color-mix(in srgb,#e4b53f 8%,var(--card)),color-mix(in srgb,var(--card) 96%,black));box-shadow:0 8px 24px rgba(0,0,0,.24)}
  #valueHistory .vh-refresh-callout .vh-refresh-label{display:block;text-align:center;color:#e4b53f;font-size:11px;text-transform:uppercase;letter-spacing:.08em;font-weight:900;margin-bottom:8px}
  #valueHistory .vh-refresh-metrics{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  #valueHistory .vh-refresh-metric{padding:8px 10px;border:1px solid color-mix(in srgb,var(--line) 82%,transparent);border-radius:9px;background:color-mix(in srgb,var(--card) 90%,transparent)}
  #valueHistory .vh-refresh-metric small{display:block;color:var(--muted);font-size:10px;text-transform:uppercase;letter-spacing:.05em;font-weight:800;margin-bottom:3px}
  #valueHistory .vh-refresh-metric strong{font-size:17px;line-height:1}
  #valueHistory .vh-point-hit{fill:transparent;stroke:transparent;cursor:crosshair;pointer-events:all}
  #valueHistory .vh-point-dot{fill:#e4b53f;stroke:var(--card);stroke-width:2;pointer-events:none}
  #valueHistory .vh-chart-tooltip{position:absolute;z-index:6;display:none;pointer-events:none;min-width:180px;max-width:260px;padding:9px 11px;border:1px solid color-mix(in srgb,#e4b53f 65%,var(--line));border-radius:10px;background:color-mix(in srgb,var(--card) 96%,black);box-shadow:0 8px 24px rgba(0,0,0,.28);font-size:12px;line-height:1.45;transform:translate(10px,-50%)}
  #valueHistory .vh-chart-tooltip b{display:block;color:#e4b53f;font-size:13px;margin-bottom:2px}
  #valueHistory .vh-view-chart{white-space:nowrap;padding:5px 8px!important;font-size:11px!important;min-width:0!important}
  #valueHistory .vh-view-history{white-space:nowrap;padding:4px 0!important;font-size:10px!important;font-weight:900!important;letter-spacing:.035em;text-transform:uppercase;color:#e4b53f!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}
  #valueHistory .vh-view-history:hover,#valueHistory .vh-view-history:focus-visible{color:#f2c75d!important;text-decoration:underline;background:transparent!important;outline:none}
  #valueHistory .vh-chart-col{width:72px;min-width:72px;text-align:center!important}
  #valueHistory .vh-overall-cell{display:inline-flex;align-items:center;justify-content:flex-end;gap:5px}
  #valueHistory .vh-rank-arrow{font-size:12px;font-weight:900;line-height:1}
  #valueHistory .vh-rank-arrow.vh-up{color:var(--good,#1f9d68)}
  #valueHistory .vh-rank-arrow.vh-down{color:var(--bad,#c45151)}
  #valueHistory .vh-subnav{display:inline-flex;gap:4px;align-items:center;flex-wrap:wrap;width:max-content;max-width:100%;padding:5px;border:1px solid color-mix(in srgb,#e4b53f 26%,var(--line));border-radius:14px;background:color-mix(in srgb,var(--card) 88%,black);box-shadow:inset 0 1px 0 rgba(255,255,255,.025)}
  #valueHistory .vh-subnav button{border:0!important;border-radius:9px!important;padding:9px 16px!important;min-height:36px;background:transparent!important;color:var(--muted)!important;box-shadow:none!important;font-size:12px!important;font-weight:800}
  #valueHistory .vh-subnav button:hover{color:inherit!important;background:color-mix(in srgb,var(--card) 72%,white 4%)!important}
  #valueHistory .vh-subnav button.vh-subnav-active{color:#e4b53f!important;background:color-mix(in srgb,#e4b53f 14%,var(--card))!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,#e4b53f 42%,transparent),0 3px 12px rgba(0,0,0,.18)!important}
  #valueHistory .vh-team-toolbar{display:flex;gap:10px;align-items:end;flex-wrap:wrap}
  #valueHistory .vh-team-toolbar label{min-width:280px;flex:1}
  #valueHistory .vh-trade-filter-toolbar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 94px;gap:10px;align-items:end}
  #valueHistory .vh-trade-filter-toolbar label{min-width:0;display:grid;grid-template-rows:18px 44px;align-items:end}
  #valueHistory .vh-trade-filter-toolbar label>b{display:block;text-align:center;line-height:18px}
  #valueHistory .vh-trade-filter-toolbar select{height:44px;padding-right:38px!important;appearance:none;-webkit-appearance:none;background-image:linear-gradient(45deg,transparent 50%,#aeb6c7 50%),linear-gradient(135deg,#aeb6c7 50%,transparent 50%)!important;background-position:calc(100% - 17px) 18px,calc(100% - 12px) 18px!important;background-size:5px 5px,5px 5px!important;background-repeat:no-repeat!important}
  #valueHistory .vh-trade-filter-toolbar .vh-trade-reset-wrap{min-width:0;display:grid;grid-template-rows:18px 44px;align-items:end;margin-bottom:6px}\n  #valueHistory .vh-trade-filter-toolbar .vh-trade-reset-spacer{display:block;height:18px;line-height:18px}\n  #valueHistory .vh-trade-filter-toolbar .vh-trade-reset{height:44px;min-height:44px;margin:0;display:flex;align-items:center;justify-content:center}
  @media(max-width:900px){#valueHistory .vh-trade-filter-toolbar{grid-template-columns:1fr}#valueHistory .vh-trade-filter-toolbar .vh-trade-reset{width:100%}}
  #valueHistory .vh-team-picker{border-color:color-mix(in srgb,#e4b53f 28%,var(--line));background:var(--card)}
  #valueHistory .vh-team-picker h3{color:#e4b53f}
  #valueHistory .vh-player-history-choice{background:transparent!important;border-color:var(--line)!important;box-shadow:none!important}
  #valueHistory .vh-player-history-choice:before{display:none!important}
  #valueHistory .vh-player-history-choice+.vh-player-history-choice{margin-top:0}
  #valueHistory .vh-player-history-choice .vh-search-wrap{width:100%;max-width:620px}
  #valueHistory .vh-market-jump{position:sticky;top:8px;z-index:8;display:flex;gap:5px;align-items:center;overflow-x:auto;padding:7px;border:1px solid color-mix(in srgb,#e4b53f 30%,var(--line));border-radius:14px;background:color-mix(in srgb,var(--card) 95%,#05070a);box-shadow:0 8px 22px rgba(0,0,0,.22)}
  #valueHistory .vh-market-jump button{flex:0 0 auto;border:0!important;border-radius:9px!important;padding:8px 11px!important;background:transparent!important;color:var(--muted)!important;font-size:10px!important;font-weight:900!important;letter-spacing:.045em;text-transform:uppercase;box-shadow:none!important}
  #valueHistory .vh-market-jump button:hover,#valueHistory .vh-market-jump button:focus-visible{color:#e4b53f!important;background:color-mix(in srgb,#e4b53f 10%,var(--card))!important;outline:none}
  #valueHistory .vh-intel-periodbar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px 22px;align-items:center;padding:17px 18px;border:1px solid color-mix(in srgb,#e4b53f 38%,var(--line));border-radius:14px;background:color-mix(in srgb,var(--card) 94%,#080a0e);box-shadow:0 8px 24px rgba(0,0,0,.18)}
  #valueHistory .vh-intel-period-copy{min-width:0}
  #valueHistory .vh-intel-kicker{display:block;color:var(--muted);font-size:9px;font-weight:950;letter-spacing:.12em;text-transform:uppercase;margin-bottom:3px}
  #valueHistory .vh-intel-title{color:#e4b53f;font-size:22px;font-weight:950;letter-spacing:.065em;text-transform:uppercase;line-height:1.05}
  #valueHistory .vh-intel-period-copy small{display:block;color:var(--muted);font-size:10px;line-height:1.45;margin-top:6px;max-width:560px}
  #valueHistory .vh-intel-period-actions{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap}
  #valueHistory .vh-intel-period-actions button{min-width:58px;padding:10px 14px!important;border:1px solid color-mix(in srgb,#e4b53f 58%,var(--line))!important;border-radius:10px!important;background:transparent!important;color:#f4f4f5!important;font-size:11px!important;font-weight:950!important;letter-spacing:.04em;box-shadow:none!important}
  #valueHistory .vh-intel-period-actions button:hover,#valueHistory .vh-intel-period-actions button:focus-visible{border-color:#e4b53f!important;color:#fff!important;background:transparent!important;box-shadow:0 0 0 1px rgba(228,181,63,.18)!important;outline:none!important}
  #valueHistory .vh-intel-period-actions button.vh-active{color:#fff!important;background:transparent!important;border-color:#e4b53f!important;box-shadow:inset 0 -3px 0 #e4b53f,0 0 0 1px rgba(228,181,63,.16)!important}
  #valueHistory .vh-intel-period-note{grid-column:1/-1;padding-top:10px;border-top:1px solid color-mix(in srgb,#e4b53f 18%,var(--line));color:var(--muted);font-size:10px;line-height:1.4}
  #valueHistory #vhMarketIntelligence{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;min-width:0;width:100%;align-items:start}
  #valueHistory .vh-market-section{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;scroll-margin-top:86px;margin-top:0;min-width:0;width:100%}
  #valueHistory .vh-market-section+.vh-market-section{margin-top:0}
  #valueHistory .vh-market-section-title{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;align-items:start;padding:2px 2px 0;min-width:0}
  #valueHistory .vh-market-section-title h3{margin:0;color:#e4b53f;font-size:18px;font-weight:950;letter-spacing:.075em;text-transform:uppercase}
  #valueHistory .vh-market-section-title p{margin:0;color:var(--muted);font-size:11px;text-align:left;max-width:760px;line-height:1.5}
  #valueHistory .vh-index-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
  #valueHistory .vh-index-card{border:1px solid var(--line);border-radius:12px;padding:13px;background:color-mix(in srgb,var(--card) 84%,#090b10);min-width:0}
  #valueHistory .vh-index-card small{display:block;color:var(--muted);font-size:9px;font-weight:900;letter-spacing:.06em;text-transform:uppercase}
  #valueHistory .vh-index-card b{display:block;margin-top:6px;font-size:24px;line-height:1}
  #valueHistory .vh-index-card span{display:block;margin-top:6px;font-size:10px}
  #valueHistory .vh-heat-wrap{overflow-x:auto;min-width:0;width:100%}
  #valueHistory .vh-heat-grid{display:grid;grid-template-columns:minmax(76px,.36fr) repeat(4,minmax(110px,1fr));gap:6px;min-width:590px;width:100%;margin-top:9px}
  #valueHistory .vh-heat-head,#valueHistory .vh-heat-label,#valueHistory .vh-heat-cell{padding:11px 7px;border-radius:9px;border:1px solid var(--line);min-width:0;box-sizing:border-box}
  #valueHistory .vh-heat-head,#valueHistory .vh-heat-label{display:flex;align-items:center;justify-content:center;text-align:center;font-size:11px;font-weight:950;letter-spacing:.055em;text-transform:uppercase;background:color-mix(in srgb,var(--card) 86%,#090b10)}
  #valueHistory button.vh-heat-cell{width:100%;min-height:76px;margin:0!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center;text-align:center!important;font-size:14px!important;line-height:1.1;font-weight:950!important;color:inherit!important;background:color-mix(in srgb,var(--card) 88%,#090b10)!important;box-shadow:none!important;cursor:pointer}
  #valueHistory button.vh-heat-cell small{display:block;margin-top:6px;color:var(--muted);font-size:10px;font-weight:800}
  #valueHistory button.vh-heat-cell.vh-up{background:color-mix(in srgb,var(--good,#1f9d68) 13%,var(--card))!important}
  #valueHistory button.vh-heat-cell.vh-down{background:color-mix(in srgb,var(--bad,#c45151) 13%,var(--card))!important}
  #valueHistory button.vh-heat-cell:hover,#valueHistory button.vh-heat-cell:focus-visible{border-color:#e4b53f!important;outline:none!important}
  #valueHistory .vh-intel-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch}
  #valueHistory .vh-intel-grid>.vh-card{padding:14px 15px;display:flex;flex-direction:column;justify-content:flex-start;height:100%}
  #valueHistory .vh-intel-grid>.vh-card h3{margin:0 0 3px;font-size:15px}
  #valueHistory .vh-intel-card-title{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:22px}
  #valueHistory .vh-intel-card-title h3{margin:0!important}
  #valueHistory .vh-intel-card-title .vh-view-history{flex:0 0 auto}
  #valueHistory .vh-volatility-pools{display:flex;gap:5px;flex-wrap:wrap;margin:9px 0 3px;padding:8px;border:1px solid color-mix(in srgb,#e4b53f 22%,var(--line));border-radius:10px;background:transparent}
  #valueHistory .vh-volatility-pools>span{display:flex;align-items:center;margin-right:3px;color:var(--muted);font-size:9px;font-weight:950;letter-spacing:.07em;text-transform:uppercase}
  #valueHistory .vh-volatility-pools button{min-width:0!important;padding:6px 9px!important;border:1px solid color-mix(in srgb,#e4b53f 38%,var(--line))!important;border-radius:8px!important;background:transparent!important;color:#f4f4f5!important;font-size:10px!important;font-weight:900!important;box-shadow:none!important}
  #valueHistory .vh-volatility-pools button.vh-active{border-color:#e4b53f!important;color:#e4b53f!important;box-shadow:inset 0 -2px 0 #e4b53f!important}
  #valueHistory .vh-intel-grid>.vh-card>.vh-sub{min-height:42px}
  #valueHistory .vh-intel-grid>.vh-card>.vh-intel-list{flex:0 0 auto;align-content:start}
  #valueHistory .vh-intel-row{min-height:58px}
  #valueHistory .vh-intel-list{display:grid;gap:0;margin-top:7px;align-content:start;grid-auto-rows:minmax(58px,auto)}
  #valueHistory .vh-intel-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}
  #valueHistory .vh-intel-row:first-child{border-top:0}
  #valueHistory .vh-intel-row small{display:block;color:var(--muted);font-size:10px;margin-top:2px}
  #valueHistory .vh-intel-metric{text-align:right;white-space:nowrap}
  #valueHistory .vh-intel-metric small{display:block;margin:0 0 3px;color:var(--muted);font-size:10px;font-weight:950;letter-spacing:.045em;text-transform:uppercase}
  #valueHistory .vh-intel-metric b{font-size:17px;line-height:1.05}
  #valueHistory .vh-intel-row .vh-view-history{justify-self:end}
  #valueHistory .vh-category-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
  #valueHistory .vh-category-card{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center!important;border:1px solid var(--line)!important;border-radius:12px!important;padding:13px 12px!important;min-height:88px;background:color-mix(in srgb,var(--card) 84%,#090b10)!important;min-width:0;box-shadow:none!important}
  #valueHistory .vh-category-card small{display:block;color:#e4b53f;font-size:9px;font-weight:950;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px;text-align:center}
  #valueHistory .vh-category-card b{display:block;width:100%;font-size:14px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #valueHistory .vh-category-card span{display:block;color:var(--muted);font-size:10px;margin-top:5px;text-align:center}
  #valueHistory button.vh-category-card:hover,#valueHistory button.vh-category-card:focus-visible{border-color:color-mix(in srgb,#e4b53f 65%,var(--line))!important;outline:none!important}
  #valueHistory .vh-category-card.vh-empty-card{opacity:.72}
  #valueHistory .vh-opportunity-group-heading{padding:10px 0 8px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}
  #valueHistory .vh-opportunity-group-heading h4{margin:0;color:#e4b53f}
  #valueHistory .vh-opportunity-group-heading span{font-size:11px;color:var(--muted)}
  #valueHistory .vh-opportunity-idp-details{margin-top:16px;border:1px solid var(--line);border-radius:9px;padding:12px}
  #valueHistory .vh-opportunity-idp-details summary{cursor:pointer;font-weight:800}
  #valueHistory .vh-opportunity-idp-details summary span{display:block;font-size:11px;color:var(--muted);font-weight:400;margin-top:4px}
  #valueHistory .vh-opportunity-idp-details .vh-intel-list{margin-top:10px}
  #valueHistory .vh-opportunity-toolbar{margin-bottom:12px}
  #valueHistory .vh-opportunity-filters{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 2px}
  #valueHistory .vh-opportunity-filters button.vh-active{border-color:#e4b53f!important;color:#e4b53f!important;box-shadow:inset 0 -2px 0 #e4b53f!important}
  #valueHistory .vh-opportunity-note{margin-top:8px;padding-top:8px;border-top:1px solid var(--line);color:var(--muted);font-size:9px;line-height:1.45}
  #valueHistory .vh-volatility-layout{display:grid;grid-template-columns:minmax(270px,.8fr) minmax(0,1.65fr);gap:12px;align-items:start}
  #valueHistory .vh-volatility-summary{display:grid;gap:12px}
  #valueHistory .vh-volatility-stat{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}
  #valueHistory .vh-volatility-stat:first-child{border-top:0}
  #valueHistory .vh-volatility-stat small{display:block;color:var(--muted);font-size:9px}
  #valueHistory .vh-volatility-stat b{font-size:16px}
  @media(max-width:900px){#valueHistory .vh-volatility-layout{grid-template-columns:1fr}}
  @media(max-width:1000px){#valueHistory .vh-index-grid{grid-template-columns:repeat(3,1fr)}#valueHistory .vh-category-grid{grid-template-columns:repeat(2,1fr)}}
  @media(max-width:720px){#valueHistory .vh-signal-summary{grid-template-columns:1fr}#valueHistory .vh-intel-grid{grid-template-columns:1fr}#valueHistory .vh-index-grid{grid-template-columns:repeat(2,1fr)}#valueHistory .vh-market-section-title{display:block}#valueHistory .vh-market-section-title p{text-align:left;margin-top:4px}#valueHistory .vh-intel-row{grid-template-columns:minmax(0,1fr) auto}#valueHistory .vh-intel-row .vh-view-history{grid-column:1/-1;justify-self:start}#valueHistory .vh-intel-periodbar{grid-template-columns:1fr;padding:15px}#valueHistory .vh-intel-period-actions{justify-content:flex-start}#valueHistory .vh-intel-period-note{grid-column:1}}
  #valueHistory .vh-team-toolbar select[data-vh-player-history-team]{background:color-mix(in srgb,var(--card) 78%,#0a0d12)!important;color:inherit!important;border-color:var(--line)!important;box-shadow:none!important}
  #valueHistory .vh-milestone-award{display:inline-flex;align-items:center;gap:5px;padding:5px 8px;border:1px solid color-mix(in srgb,#e4b53f 34%,var(--line));border-radius:999px;background:transparent;color:#f4f4f5;font-size:10px;font-weight:900;white-space:nowrap}
  #valueHistory .vh-team-toolbar select,#valueHistory #vhMarketSearch{border-color:color-mix(in srgb,#e4b53f 22%,var(--line))!important;box-shadow:none!important}
  #valueHistory .vh-team-toolbar select:focus,#valueHistory .vh-team-toolbar select:focus-visible,#valueHistory #vhMarketSearch:focus,#valueHistory #vhMarketSearch:focus-visible{outline:none!important;border-color:#e4b53f!important;box-shadow:0 0 0 2px rgba(228,181,63,.30),0 0 18px rgba(228,181,63,.18)!important}
  #valueHistory .vh-similar-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  #valueHistory .vh-neighbor-list{display:grid;gap:6px}
  #valueHistory .vh-neighbor-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}
  #valueHistory .vh-neighbor-row:first-child{border-top:0}
  #valueHistory .vh-neighbor-row small{display:block;color:var(--muted)}
  #valueHistory .vh-selected-divider{padding:9px 10px;margin:2px 0;border-top:1px solid color-mix(in srgb,#e4b53f 40%,var(--line));border-bottom:1px solid color-mix(in srgb,#e4b53f 40%,var(--line));color:#e4b53f;font-weight:900;letter-spacing:.035em;text-align:center;background:transparent}
  #valueHistory .vh-rank-hit{fill:transparent;stroke:transparent;cursor:crosshair;pointer-events:all}
  #valueHistory .vh-card-actions{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
  #valueHistory .vh-view-all{white-space:nowrap}
  #valueHistory .vh-modal-backdrop{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:24px}
  #valueHistory .vh-modal{width:min(860px,96vw);max-height:min(82vh,900px);overflow:hidden;border:1px solid var(--line);border-radius:16px;background:var(--card);box-shadow:0 24px 80px rgba(0,0,0,.5);display:grid;grid-template-rows:auto 1fr}
  #valueHistory .vh-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:16px 18px;border-bottom:1px solid var(--line)}
  #valueHistory .vh-modal-head h3{margin:0 0 3px}
  #valueHistory .vh-modal-body{overflow:auto;padding:8px 18px 18px}
  #valueHistory .vh-modal .vh-mover{grid-template-columns:26px minmax(0,1fr) auto auto}
  #valueHistory .vh-rank-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  #valueHistory .vh-rank-stat{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-bottom:8px}
  #valueHistory .vh-rank-stat b{font-size:20px}
  #valueHistory .vh-feed{display:grid;gap:0}
  #valueHistory .vh-feed-row{display:flex;justify-content:space-between;align-items:center;gap:18px;padding:10px 0;border-top:1px solid var(--line);font-size:13px}
  #valueHistory .vh-feed-row:first-child{border-top:0}
  #valueHistory .vh-milestone-label{display:flex;flex-direction:column;gap:4px;min-width:0}
  #valueHistory .vh-milestone-time{display:block;color:var(--muted);font-size:10px;line-height:1.3}
  #valueHistory .vh-feed-row>b{flex:0 0 auto;text-align:right}
  #valueHistory .vh-net-card{padding:16px 18px}
  #valueHistory .vh-net-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;margin-bottom:8px}
  #valueHistory .vh-net-total{text-align:right}
  #valueHistory .vh-net-total small{display:block;color:var(--muted);font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;margin-bottom:3px}
  #valueHistory .vh-net-total b{display:block;font-size:24px;line-height:1;color:#f4f4f5}
  #valueHistory .vh-net-chart svg{display:block;width:100%;height:142px}
  #valueHistory .vh-net-line{fill:none;stroke:#e4b53f;stroke-width:3;vector-effect:non-scaling-stroke}
  #valueHistory .vh-net-dot{fill:#e4b53f;stroke:var(--card);stroke-width:1.5}
  #valueHistory .vh-net-axis{stroke:currentColor;opacity:.22}
  #valueHistory .vh-net-axis-text{fill:currentColor;font-size:10px;opacity:.72}
  #valueHistory .vh-net-note{margin-top:6px;color:var(--muted);font-size:10px;line-height:1.35}
  #valueHistory .vh-net-chart{position:relative}
  #valueHistory .vh-net-hit{fill:transparent;stroke:transparent;pointer-events:all;cursor:crosshair}
  #valueHistory .vh-net-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:10px 0 12px}
  #valueHistory .vh-net-metric{border:1px solid var(--line);border-radius:10px;padding:9px 10px;text-align:center;background:color-mix(in srgb,var(--card) 94%,transparent)}
  #valueHistory .vh-net-metric small{display:block;color:#e4b53f;font-size:10px;font-weight:900;letter-spacing:.065em;text-transform:uppercase;margin-bottom:4px}
  #valueHistory .vh-net-metric b{display:block;font-size:17px}
  #valueHistory .vh-net-metric span{display:block;color:var(--muted);font-size:10px;margin-top:3px}
  #valueHistory .vh-team-neighbors{border-top:1px solid var(--line);padding-top:12px;margin-top:8px}
  #valueHistory .vh-team-neighbors-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px}
  #valueHistory .vh-team-neighbors-head h4{margin:0;color:#e4b53f;font-size:12px;font-weight:900;letter-spacing:.065em;text-transform:uppercase}
  #valueHistory .vh-team-neighbor-list{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;align-items:stretch}
  #valueHistory .vh-team-neighbor{border:1px solid var(--line);border-radius:9px;padding:8px;text-align:center;min-width:0}
  #valueHistory .vh-team-neighbor.current{border-color:color-mix(in srgb,#e4b53f 55%,var(--line));background:color-mix(in srgb,#e4b53f 8%,var(--card))}
  #valueHistory .vh-team-neighbor small{display:block;color:var(--muted);font-size:9px;text-transform:uppercase;letter-spacing:.05em}
  #valueHistory .vh-team-neighbor b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:3px 0}
  #valueHistory .vh-team-neighbor strong{font-size:14px}
  #valueHistory .vh-team-net-table{display:grid;min-width:720px}
  #valueHistory .vh-team-net-row{display:grid;grid-template-columns:50px minmax(190px,1.6fr) 110px 100px 100px 112px;gap:10px;align-items:center;padding:9px 8px;border-top:1px solid color-mix(in srgb,var(--line) 72%,transparent);font-size:12px}
  #valueHistory .vh-team-net-row:first-child{border-top:0}
  #valueHistory .vh-team-net-row.vh-team-net-head{position:sticky;top:0;z-index:2;background:var(--card);font-size:10px;font-weight:900;letter-spacing:.055em;text-transform:uppercase;color:var(--muted)}
  #valueHistory .vh-team-net-row>div:not(:nth-child(2)){text-align:right;font-variant-numeric:tabular-nums}
  #valueHistory .vh-team-net-row>div:first-child{text-align:center;color:#e4b53f;font-weight:900}
  #valueHistory .vh-team-net-row b{font-size:13px}
  #valueHistory .vh-team-net-sort{background:transparent!important;border:0!important;padding:0!important;box-shadow:none!important;color:inherit!important;font:inherit!important;text-transform:inherit;letter-spacing:inherit;cursor:pointer}
  #valueHistory .vh-team-net-sort:hover{color:#e4b53f!important}
  #valueHistory .vh-attribution-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:10px 0 14px}
  #valueHistory .vh-attribution-stat{border:1px solid var(--line);border-radius:10px;padding:10px;text-align:center}
  #valueHistory .vh-attribution-stat small{display:block;color:var(--muted);font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.05em}
  #valueHistory .vh-attribution-stat b{display:block;font-size:18px;margin-top:4px}
  #valueHistory .vh-driver-list{display:grid;gap:5px}
  #valueHistory .vh-driver-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:7px 0;border-top:1px solid color-mix(in srgb,var(--line) 72%,transparent)}
  #valueHistory .vh-driver-row:first-child{border-top:0}
  #valueHistory .vh-driver-main{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0}
  #valueHistory .vh-driver-name{color:#f4f4f5;text-decoration:none;font-weight:900;cursor:pointer}
  #valueHistory .vh-driver-name:hover{color:#e4b53f;text-decoration:underline}
  #valueHistory .vh-driver-chart{white-space:nowrap;padding:0!important;font-size:10px!important;background:transparent!important;border:0!important;box-shadow:none!important;color:#e4b53f!important;font-weight:900!important;letter-spacing:.045em!important;text-transform:uppercase!important}
  #valueHistory .vh-driver-heading{color:#e4b53f!important;font-size:14px!important;text-transform:uppercase;letter-spacing:.055em;font-weight:900!important}
  #valueHistory .vh-driver-row small{display:block;color:var(--muted)}
  #valueHistory .vh-driver-row>div.vh-up>b{color:var(--good,#1f9d68)!important}
  #valueHistory .vh-driver-row>div.vh-down>b{color:var(--bad,#c45151)!important}
  #valueHistory .vh-driver-row>div.vh-neutral>b{color:var(--muted)!important}
  #valueHistory .vh-team-trade-events{margin-top:16px;padding-top:14px;border-top:1px solid color-mix(in srgb,#e4b53f 28%,var(--line))}
  #valueHistory .vh-team-trade-events-head{margin-bottom:7px}
  #valueHistory .vh-team-trade-events-head h3{color:#e4b53f;font-size:14px;text-transform:uppercase;letter-spacing:.055em}
  #valueHistory .vh-team-trade-event{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:12px;align-items:center;padding:9px 0;border-top:1px solid color-mix(in srgb,var(--line) 72%,transparent)}
  #valueHistory .vh-team-trade-event:first-of-type{border-top:0}
  #valueHistory .vh-team-trade-event-main{display:flex;align-items:center;gap:9px;min-width:0}
  #valueHistory .vh-team-trade-event-main b{display:block;font-size:12px}
  #valueHistory .vh-team-trade-event-main small{display:block;color:var(--muted);margin-top:2px;font-size:10px}
  #valueHistory .vh-trade-event-badge{display:inline-flex;align-items:center;justify-content:center;border:1px solid color-mix(in srgb,#e4b53f 65%,var(--line));border-radius:999px;padding:3px 7px;color:#e4b53f;background:color-mix(in srgb,#e4b53f 8%,var(--card));font-size:9px;font-weight:950;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
  #valueHistory .vh-team-trade-event-value{text-align:right;font-variant-numeric:tabular-nums}
  #valueHistory .vh-team-trade-event-value small,#valueHistory .vh-team-trade-event-value span{display:block;font-size:9px;color:var(--muted)}
  #valueHistory .vh-team-trade-event-value b{display:block;font-size:16px;margin:2px 0}
  #valueHistory .vh-team-trade-event-value span.vh-up{color:var(--good,#1f9d68)}
  #valueHistory .vh-team-trade-event-value span.vh-down{color:var(--bad,#c45151)}
  #valueHistory .vh-net-trade-dot{stroke:#e4b53f;stroke-width:2.2;filter:drop-shadow(0 0 3px rgba(228,181,63,.45))}
  #valueHistory .vh-tooltip-trades{margin-top:7px;padding-top:7px;border-top:1px solid color-mix(in srgb,#e4b53f 34%,var(--line))}
  #valueHistory .vh-tooltip-trades>small{display:block;color:var(--muted);font-size:9px;line-height:1.35;margin-top:4px}
  #valueHistory .vh-tooltip-trade{margin-top:4px;font-size:10px}
  @media(max-width:700px){#valueHistory .vh-team-trade-event{grid-template-columns:1fr}#valueHistory .vh-team-trade-event-value{text-align:left}}
  #valueHistory .vh-trade-history-summary{background:transparent!important;border:0!important;box-shadow:none!important}
  #valueHistory .vh-trade-history-summary:before{display:none!important}
  #valueHistory .vh-trade-list{display:grid;gap:16px}
  #valueHistory .vh-trade-card{border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line));border-radius:15px;padding:0 12px 10px;background:color-mix(in srgb,var(--card) 72%,#06080c);box-shadow:0 10px 24px rgba(0,0,0,.22);overflow:hidden}
  #valueHistory .vh-trade-head{display:flex;justify-content:space-between;gap:14px;align-items:flex-start;margin:0 -12px 8px;padding:10px 12px 9px;background:color-mix(in srgb,var(--card) 72%,#06080c);border-bottom:0}
  #valueHistory .vh-trade-head h4{margin:0;color:#e4b53f;font-size:15px}
  #valueHistory .vh-trade-date{display:inline;color:inherit;background:transparent;box-shadow:none;padding:0;border-radius:0}
  #valueHistory .vh-compact-trade{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 8px}
  #valueHistory .vh-compact-side{border:0;border-radius:0;padding:8px 10px;background:transparent;min-width:0;box-shadow:none;text-align:center}
  #valueHistory .vh-compact-header{display:flex;align-items:baseline;justify-content:center;gap:.4rem;width:100%;margin:0 0 5px;white-space:nowrap;text-align:center}
  #valueHistory .vh-compact-header>b{display:inline;font-size:13px;color:#f4f4f5;margin:0}
  #valueHistory .vh-receives-label{display:inline;color:#e4b53f;font-size:9px;font-weight:900;letter-spacing:.07em;text-transform:uppercase;margin:0}
  #valueHistory .vh-trade-reset{align-self:end;white-space:nowrap;background:color-mix(in srgb,var(--card) 72%,#06080c)!important;color:#e5bd55!important;border:1px solid rgba(216,170,53,.72)!important;font-family:inherit!important;font-weight:800!important;letter-spacing:.01em!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.025),0 4px 12px rgba(0,0,0,.22)!important}
  #valueHistory .vh-trade-reset:hover,#valueHistory .vh-trade-reset:focus-visible{background:#11161c!important;color:#f0c85a!important;border-color:#d8aa35!important;outline:none!important}
  #valueHistory .vh-compact-assets{display:flex;gap:6px;flex-wrap:wrap}
  #valueHistory .vh-compact-asset{display:inline-flex;flex-direction:column;align-items:flex-start;justify-content:center;min-height:26px;padding:4px 7px;border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line));border-radius:10px;background:color-mix(in srgb,var(--card) 72%,#06080c);font-size:11px;font-weight:750;color:var(--muted);line-height:1.2;box-shadow:none}
  #valueHistory .vh-compact-asset>b{color:#f4f4f5;font-size:11px}
  #valueHistory .vh-compact-asset>small{display:block;margin-top:2px;color:var(--muted);font-size:9px;font-weight:750;letter-spacing:.02em}
  #valueHistory .vh-trade-toggle-row{display:flex;gap:8px;flex-wrap:wrap;margin:0}
  #valueHistory .vh-trade-toggle{display:inline-flex;align-items:center;justify-content:space-between;gap:10px;min-width:170px;font-weight:900;border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line))!important;background:color-mix(in srgb,var(--card) 72%,#06080c)!important;color:#f4f4f5!important;box-shadow:none!important}
  #valueHistory .vh-trade-toggle:hover,#valueHistory .vh-trade-toggle:focus-visible{border-color:#e4b53f!important;background:color-mix(in srgb,var(--card) 72%,#06080c)!important;color:#f2c75d!important;outline:none}
  #valueHistory .vh-trade-toggle:after{content:"Open";font-size:9px;font-weight:900;letter-spacing:.05em;text-transform:uppercase;color:#e4b53f;opacity:.95}
  #valueHistory .vh-trade-toggle-active:after{content:"Close"}
  #valueHistory .vh-trade-toggle-active{color:#f2c75d!important;background:color-mix(in srgb,var(--card) 72%,#06080c)!important;border-color:color-mix(in srgb,#e4b53f 58%,var(--line))!important;box-shadow:none!important}
  #valueHistory .vh-trade-toggle-active:hover{background:color-mix(in srgb,var(--card) 72%,#06080c)!important;border-color:#e4b53f!important}
  #valueHistory .vh-trade-collapsed{padding-bottom:8px}
  #valueHistory .vh-trade-collapsed .vh-trade-head{margin-bottom:10px}
  #valueHistory .vh-trade-expanded .vh-history-section{margin-top:12px}
  @media(max-width:900px){#valueHistory .vh-compact-trade{grid-template-columns:1fr}}

  #valueHistory .vh-trade-sides{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  #valueHistory .vh-trade-side{border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line));border-radius:10px;padding:10px;min-width:0;background:color-mix(in srgb,var(--card) 72%,#06080c)}
  #valueHistory .vh-assets-title{font-size:11px;font-weight:950;letter-spacing:.075em;text-transform:uppercase;color:#e4b53f;margin:10px 0 6px}
  #valueHistory .vh-trade-assets{display:grid;gap:0;margin:0 0 14px;padding:8px 11px;border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line));border-radius:10px;background:color-mix(in srgb,var(--card) 72%,#06080c)}
  #valueHistory .vh-trade-asset{font-size:14px;font-weight:760;padding:7px 0;border-top:1px solid color-mix(in srgb,var(--line) 72%,transparent);line-height:1.35}
  #valueHistory .vh-trade-asset:first-child{border-top:0}
  #valueHistory .vh-trade-asset b{font-size:14px}
  #valueHistory .vh-trade-values{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
  #valueHistory .vh-trade-values>div{border-top:1px solid var(--line);padding-top:6px;text-align:center}
  #valueHistory .vh-trade-values small{display:block;color:var(--muted);font-size:9px;text-transform:uppercase;letter-spacing:.05em}
  #valueHistory .vh-trade-values b{display:block;margin-top:2px}
  #valueHistory .vh-trade-note{margin-top:10px;color:var(--muted);font-size:10px;line-height:1.4}
  #valueHistory .vh-history-section{border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important}
  #valueHistory .vh-history-section:before{display:none!important}
  #valueHistory .vh-breakdown-sides{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
  #valueHistory .vh-breakdown-side{border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line));border-radius:12px;padding:13px;min-width:0;background:color-mix(in srgb,var(--card) 72%,#06080c)}
  #valueHistory .vh-breakdown-side>h4{display:block;width:100%;margin:0 0 3px;font-size:15px;color:#e4b53f;text-align:center}
  #valueHistory .vh-breakdown-side>.vh-sub{margin-bottom:12px}
  #valueHistory .vh-time-columns{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  #valueHistory .vh-time-column{min-width:0}
  #valueHistory .vh-time-label{font-size:10px;font-weight:900;letter-spacing:.07em;text-transform:uppercase;color:#e4b53f;padding-bottom:6px;border-bottom:1px solid color-mix(in srgb,#e4b53f 30%,var(--line));margin-bottom:3px;text-align:center}
  #valueHistory .vh-trade-asset small{display:block;color:var(--muted);font-size:10px;font-weight:650;margin-top:3px;letter-spacing:.01em}
  #valueHistory .vh-trade-summary3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:12px}
  #valueHistory .vh-trade-summary3>div{border:0;border-radius:0;padding:8px;text-align:center;background:transparent;box-shadow:none}
  #valueHistory .vh-trade-summary3 small{display:block;color:var(--muted);font-size:9px;font-weight:800;letter-spacing:.05em;text-transform:uppercase}
  #valueHistory .vh-trade-summary3 b{display:block;font-size:16px;margin-top:3px}
  #valueHistory .vh-original-title,#valueHistory .vh-hindsight-head h4,#valueHistory .vh-history-compare-title{color:#e4b53f!important;font-size:16px!important;font-weight:950!important;letter-spacing:.055em!important;text-transform:uppercase!important;text-shadow:0 0 12px rgba(228,181,63,.08)!important;line-height:1.2!important}
  #valueHistory .vh-eval-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:12px}
  #valueHistory .vh-eval-score{font-size:28px;font-weight:950;line-height:1;text-align:right;white-space:nowrap}
  #valueHistory .vh-eval-score span{font-size:13px;color:var(--muted);font-weight:800}
  #valueHistory .vh-eval-score small{display:block;font-size:10px;color:#e4b53f;text-transform:uppercase;letter-spacing:.07em;margin-top:5px}
  #valueHistory .vh-eval-scale{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;margin:10px 0 14px}
  #valueHistory .vh-eval-scale>span{font-size:10px;font-weight:900;color:var(--muted);font-variant-numeric:tabular-nums}
  #valueHistory .vh-eval-scorebar{height:12px;border:2px solid color-mix(in srgb,#e4b53f 70%,#f5f5f5);border-radius:999px;padding:2px;background:#090b10;box-shadow:inset 0 0 0 1px rgba(0,0,0,.65),0 0 0 1px rgba(228,181,63,.15);overflow:hidden;margin:0}
  #valueHistory .vh-eval-scorebar>i{display:block;height:100%;border-radius:999px;background:#e4b53f!important;box-shadow:0 0 8px rgba(228,181,63,.42)}
  #valueHistory .vh-eval-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  #valueHistory .vh-eval-side{border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line));border-radius:11px;padding:12px;background:color-mix(in srgb,var(--card) 72%,#06080c);min-width:0}
  #valueHistory .vh-eval-side-title{font-size:11px;font-weight:950;letter-spacing:.06em;text-transform:uppercase;color:#e4b53f;margin-bottom:8px}
  #valueHistory .vh-eval-asset{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:7px 0;border-top:1px solid color-mix(in srgb,var(--line) 72%,transparent)}
  #valueHistory .vh-eval-asset:first-of-type{border-top:0}
  #valueHistory .vh-eval-asset small{display:block;color:var(--muted);margin-top:2px}
  #valueHistory .vh-eval-asset>strong{font-variant-numeric:tabular-nums}
  #valueHistory .vh-eval-totals{display:grid;gap:5px;margin-top:10px;padding-top:9px;border-top:1px solid color-mix(in srgb,#e4b53f 35%,var(--line))}
  #valueHistory .vh-eval-total{display:flex;justify-content:space-between;gap:10px;align-items:center;font-size:11px}
  #valueHistory .vh-eval-total span{color:var(--muted);font-weight:800;letter-spacing:.04em;text-transform:uppercase}
  #valueHistory .vh-eval-total b{font-size:14px;font-variant-numeric:tabular-nums}
  #valueHistory .vh-eval-total.adjust b{color:#e4b53f}
  #valueHistory .vh-eval-total.effective{padding-top:5px;border-top:1px solid var(--line)}
  #valueHistory .vh-eval-total.effective span,#valueHistory .vh-eval-total.effective b{color:#f4f4f5}
  #valueHistory .vh-hindsight{margin-bottom:16px;padding:0;border:0;background:transparent;box-shadow:none}
  #valueHistory .vh-hindsight-head{display:flex;justify-content:space-between;gap:14px;align-items:flex-start;margin:6px 0 14px;padding:0;border:0;background:transparent;box-shadow:none}
  #valueHistory .vh-hindsight-head h4{margin:0;text-align:left}
  #valueHistory .vh-hindsight-head .vh-sub{margin-top:5px;margin-bottom:0}
  #valueHistory .vh-hindsight-score{font-size:23px;font-weight:950;line-height:1;white-space:nowrap;text-align:right}
  #valueHistory .vh-hindsight-score span{font-size:11px;color:var(--muted);font-weight:800}
  #valueHistory .vh-hindsight-score small{display:block;margin-top:4px;color:#e4b53f;font-size:9px;text-transform:uppercase;letter-spacing:.07em}
  #valueHistory .vh-history-compare-title{margin:10px 0 14px;text-align:center}
  #valueHistory .vh-result-board{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:10px;align-items:stretch;margin:10px 0 12px}
  #valueHistory .vh-result-team{border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line));border-radius:11px;padding:11px 13px;background:color-mix(in srgb,var(--card) 72%,#06080c);min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
  #valueHistory .vh-result-team.winner{border-color:#e4b53f;background:color-mix(in srgb,#e4b53f 8%,var(--card));box-shadow:inset 0 0 0 1px color-mix(in srgb,#e4b53f 28%,transparent)}
  #valueHistory .vh-result-team b{display:block;width:100%;margin:0;font-size:12px;font-weight:850;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
  #valueHistory .vh-result-team strong{display:block;width:100%;margin:6px 0;font-size:27px;line-height:1;font-weight:950;color:#f4f4f5;text-align:center}
  #valueHistory .vh-result-team.winner strong{color:#e4b53f}
  #valueHistory .vh-result-team small{display:block;width:100%;margin:0;color:var(--muted);font-size:9px;font-weight:900;letter-spacing:.07em;text-transform:uppercase;text-align:center}
  #valueHistory .vh-result-vs{display:flex;flex-direction:column;justify-content:center;align-items:center;min-width:92px;color:var(--muted);font-size:10px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;text-align:center}
  #valueHistory .vh-result-vs strong{display:block;color:#e4b53f;font-size:18px;line-height:1.05;margin-top:4px;white-space:nowrap}
  #valueHistory .vh-result-vs em{font-style:normal;color:var(--muted);font-size:10px;margin-top:5px;white-space:nowrap}
  #valueHistory .vh-detail-caption{font-size:9px;font-weight:900;letter-spacing:.075em;text-transform:uppercase;color:var(--muted);text-align:center;margin:10px 0 6px}
  @media(max-width:700px){#valueHistory .vh-result-board{grid-template-columns:1fr}.vh-result-vs{min-width:0!important;padding:2px 0}}
  @media(max-width:900px){#valueHistory .vh-attribution-summary{grid-template-columns:1fr}#valueHistory .vh-trade-sides,#valueHistory .vh-breakdown-sides,#valueHistory .vh-eval-grid{grid-template-columns:1fr}}
  @media(max-width:900px){#valueHistory .vh-net-metrics{grid-template-columns:1fr}#valueHistory .vh-team-neighbor-list{grid-template-columns:1fr 1fr}#valueHistory .vh-team-neighbor.current{grid-column:1/-1}}
  #valueHistory .vh-table-wrap{overflow:auto;max-height:520px;border:1px solid var(--line);border-radius:12px;background:color-mix(in srgb,var(--card) 72%,#06080c)!important}
  #valueHistory .vh-table{width:100%;border-collapse:collapse;font-size:12px;background:color-mix(in srgb,var(--card) 72%,#06080c)!important}
  #valueHistory .vh-table th,#valueHistory .vh-table td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
  #valueHistory .vh-table th:first-child,#valueHistory .vh-table td:first-child{text-align:left;position:sticky;left:0;background:color-mix(in srgb,var(--card) 72%,#06080c)!important}
  #valueHistory .vh-table th{position:sticky;top:0;background:color-mix(in srgb,var(--card) 72%,#06080c)!important;z-index:2;cursor:pointer}
  #valueHistory .vh-table th:first-child{z-index:3}
  #valueHistory details.vh-market-table summary{cursor:pointer;font-weight:700}
  #valueHistory .vh-search-results{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0 0}
  #valueHistory .vh-empty{padding:18px;text-align:center;color:var(--muted)}
  #valueHistory .vh-brand-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;flex-wrap:wrap;margin-bottom:2px}
  #valueHistory .vh-brand-title{margin:0!important;color:#f4f4f5;font-size:26px!important;font-weight:850;letter-spacing:-.02em;line-height:1.1}
  #valueHistory .vh-brand-copy{max-width:610px;margin:0 0 2px!important;color:var(--muted);font-size:10px!important;line-height:1.35;text-align:right;opacity:.9}
  @media(max-width:900px){#valueHistory .vh-control-row{align-items:flex-start}#valueHistory .vh-status{text-align:left;white-space:normal;width:100%}#valueHistory .vh-brand-copy{text-align:left;max-width:none;width:100%}#valueHistory .vh-grid,#valueHistory .vh-grid-2,#valueHistory .vh-similar-grid{grid-template-columns:1fr}#valueHistory .vh-metrics{grid-template-columns:repeat(3,1fr)}#valueHistory .vh-profile-info{grid-template-columns:1fr 1fr}#valueHistory .vh-profile-facts{grid-template-columns:repeat(2,1fr)}#valueHistory .vh-current{grid-column:2;grid-row:1;text-align:right}}
  @media(max-width:620px){#valueHistory .vh-metrics{grid-template-columns:repeat(2,1fr)}#valueHistory .vh-rank-grid{grid-template-columns:1fr}#valueHistory .vh-profile-info{grid-template-columns:1fr}#valueHistory .vh-profile-facts{grid-template-columns:repeat(2,1fr)}#valueHistory .vh-current{grid-column:auto;grid-row:auto;text-align:left;border-left:0;border-top:1px solid var(--line);padding:12px 0 0}}
  `;
  st.textContent=st.textContent.replaceAll('#valueHistory',':is(#valueHistory,#tradeHistory)');
  document.head.appendChild(st);
}
function addShell(){
  if(installed)return;installed=true;addStyles();
  const tabs=document.querySelector('.tabs');if(!tabs)return;
  const valueBtn=document.createElement('button');valueBtn.type='button';valueBtn.dataset.tab='valueHistory';valueBtn.textContent='Value History';
  const tradeBtn=document.createElement('button');tradeBtn.type='button';tradeBtn.dataset.tab='tradeHistory';tradeBtn.textContent='Trade History';
  tabs.appendChild(valueBtn);tabs.appendChild(tradeBtn);
  const main=document.querySelector('main');if(!main)return;
  const sec=document.createElement('section');sec.id='valueHistory';sec.className='tab';sec.hidden=true;
  sec.innerHTML='<div class="card"><div class="vh-shell"><div class="vh-brand-head"><h2 class="vh-brand-title">Value History</h2></div><div id="vhLazy"><div class="empty">Open Value History to load the market dashboard.</div></div></div></div>';
  const tradeSec=document.createElement('section');tradeSec.id='tradeHistory';tradeSec.className='tab';tradeSec.hidden=true;
  tradeSec.innerHTML='<div class="card"><div class="vh-shell"><div class="vh-brand-head"><h2 class="vh-brand-title">Trade History</h2></div><div id="tradeHistoryContent"><div class="empty">Open Trade History to load completed trades.</div></div></div></div>';
  main.appendChild(sec);main.appendChild(tradeSec);
  const activate=(button,id)=>{document.querySelectorAll('.tabs button').forEach(x=>x.classList.remove('active'));button.classList.add('active');document.querySelectorAll('.tab').forEach(x=>x.hidden=x.id!==id)};
  valueBtn.addEventListener('click',()=>{activate(valueBtn,'valueHistory');setTimeout(()=>{if(!uiReady){initUI();return}syncSubnav();if(currentView==='fullMarket')loadFullMarketHistory();else if(currentView==='team')renderTrackMyTeam();else if(currentView==='playerHub')renderPlayerHistoryHub()},0)});
  tradeBtn.addEventListener('click',()=>{activate(tradeBtn,'tradeHistory');setTimeout(initTradeHistoryUI,0)});
  tradeSec.addEventListener('change',handleContentChange);
  tradeSec.addEventListener('click',handleContentClick);
}
function ranked(){try{return typeof ensureMaster==='function'?(ensureMaster()||[]):[]}catch{return[]}}
function posRanks(list){const counts={},map=new Map();for(const z of list){const p=groupPos(z.x);counts[p]=(counts[p]||0)+1;map.set(String(z.x.id),counts[p])}return map}

// Market history endpoints intentionally return ARCHIVED observations. Never
// present their last recorded value as the CURRENT Player Values price.
// This overlay is display-only: archived delta/percentage/time-series data
// remains exactly as stored and does not become a fabricated market movement.
let liveMarketIndexV97=null,liveMarketVersionV102=-1;
function liveMarketValuesV97(){
 // Do not use a stale market overlay after Player Values commits a new
 // canonical model, even when the browser missed a refresh event.
 const version=Number(window.modeledPlayerValuesV319?.meta?.version)||0;
 if(!(liveMarketIndexV97 instanceof Map)||!liveMarketIndexV97.size||
    version!==liveMarketVersionV102){
  liveMarketIndexV97=new Map(currentRows().map(r=>[String(r.id),r]));
  liveMarketVersionV102=version;
 }
 return liveMarketIndexV97;
}
function liveMarketRowV97(row){
 if(!row||row.id==null)return null;
 const live=liveMarketValuesV97().get(String(row.id));
 if(!live)return null; // No active Player Values row: never label an old price "current".
 // A previously overlaid row may be rendered again after an Update.
 // Always rebind its live price, preserving original archive provenance.
 return {...row,recordedValue:row.liveCurrentV97===true?row.recordedValue:row.value,
  recordedOverall:row.liveCurrentV97===true?row.recordedOverall:row.overall,
  recordedPosRank:row.liveCurrentV97===true?row.recordedPosRank:row.posRank,
  value:live.value,overall:live.overall,
  pos:live.pos,posRank:live.posRank,liveCurrentV97:true};
}
function liveMarketRowsV97(rows){
 return(rows||[]).map(liveMarketRowV97).filter(Boolean);
}
function invalidateLiveMarketV97(){
 liveMarketIndexV97=null;
 liveMarketVersionV102=-1;
}
function liveFullMarketRowsV97(archived){
 const byId=new Map((archived||[]).map(r=>[String(r.id),r]));
 // Include every currently ranked Player Values asset even if it has never
 // appeared in an archived snapshot. Its history fields remain null, never 0.
 return currentRows().map(live=>{
  const recorded=byId.get(String(live.id))||{id:String(live.id),
   delta1:null,delta7:null,delta30:null,delta90:null,delta365:null,
   deltaAll:null,overallDelta7:null,posRankDelta1:null,posRankDelta7:null,
   posRankDelta30:null,posRankDeltaAll:null};
  return liveMarketRowV97(recorded);
 }).filter(Boolean);
}


function currentRows(){const list=ranked();if(!list.length||!tv().playerValue)return[];const pr=posRanks(list),rows=[];for(let i=0;i<list.length;i++){const x=list[i]?.x;if(!x||x.type!=='player')continue;const pos=groupPos(x);if(!['QB','RB','WR','TE','IDP'].includes(pos))continue;const value=Math.round(Number(tv().playerValue(x)||0));if(!Number.isFinite(value)||value<=0)continue;rows.push({id:String(x.id),value,overall:i+1,pos,posRank:pr.get(String(x.id))||1})}return rows}
function currentPickProjectionSlot(asset){
  try{
    const p=tv().pickContext?.(asset)||{},slot=Math.round(Number(p.projectedSlot));
    const base=window.draftPickContext86,baseReady=base?.slots instanceof Map&&base.slots.size===32,projectionReady=Boolean(p.projectionContextUsed)||p.rankingMethod==='record-pf-50-50';
    return (baseReady||projectionReady)&&slot>=1&&slot<=32?slot:null;
  }catch{return null}
}
function projectedPickSlotText(round,slot,suffix=''){
  const r=Number(round),s=Number(slot);
  return Number.isFinite(r)&&r>=1&&Number.isFinite(s)&&s>=1&&s<=32?`projected ${r}.${String(Math.round(s)).padStart(2,'0')}${suffix?` ${suffix}`:''}`:'';
}
function currentPickRows(){
  const canonical=window.tradeValueNormalizationV130?.canonicalValue;
  if(typeof canonical!=='function')return[];
  const out=[];
  for(const a of state.allAssets||[]){
    if(a?.type!=='pick')continue;
    const season=Number(a.season),round=Number(a.round),original=Number(a.original_owner)||Number(String(a.id||'').match(/^pick-\d+-\d+-(\d+)$/)?.[1])||0,value=Math.round(Number(canonical(a))||0),projectedSlot=currentPickProjectionSlot(a);
    if(!season||!round||!original||!(value>0))continue;
    out.push({id:String(a.id||`pick-${season}-${round}-${original}`),value,season,round,original_owner:original,owner:Number(a.owner)||0,...(projectedSlot?{projected_slot:projectedSlot}:{})});
  }
  out.sort((a,b)=>a.id.localeCompare(b.id));return out;
}
function currentTeamRows(playerRows=currentRows()){
  const valueById=new Map((playerRows||[]).map(r=>[String(r.id),Number(r.value)||0])),totals=new Map();
  for(const t of state.teams||[])totals.set(String(t.id),{id:String(t.id),value:0,player_count:0});
  for(const a of state.allAssets||[]){
    if(a?.type!=='player')continue;
    const owner=String(a.owner||''),bucket=totals.get(owner),value=valueById.get(String(a.id));
    if(!bucket||!Number.isFinite(value))continue;
    bucket.value+=value;bucket.player_count++;
  }
  return[...totals.values()].map(t=>({...t,value:Math.round(t.value)})).sort((a,b)=>a.id.localeCompare(b.id));
}
function hasValidatedKtcSnapshot(){for(const [name,src] of Object.entries(state?.rankings||{})){const label=`${name} ${src?.source||''}`.toLowerCase();if(!/ktc|keeptradecut/.test(label))continue;const count=Number(src?.playerCount)||Object.keys(src?.data||{}).length;if(count>=300)return true}return false}
function snapshotPreconditions(){
  if(!window.state||!state.players||Object.keys(state.players).length<100)return false;
  if(window.__fllValueRefresh?.inFlight)return false;
  // A completed refresh can be a FAILED/partial refresh. The previous
  // check accepted complete=true even when fewer than seven dynasty
  // publishers had successfully refreshed, permanently recording transitory
  // fallback values as if they were reliable market movements.
  const consensus=window.__fllConsensusRefresh;
  if(consensus?.complete!==true||consensus?.ok!==true||Number(consensus?.successful)<7)return false;
  if(window.__fllValueRefresh?.phase!=='complete')return false;
  if(window.modeledPlayerValuesV319&&window.modeledPlayerValuesV319.ready!==true)return false;
  if(state.sleeperHistory&&state.sleeperHistory.complete!==true)return false;
  const text=String(document.getElementById('updateStatus')?.textContent||'').toLowerCase();
  return !/loading|updating|refreshing/.test(text)
}
function sameSnapshotRows(a,b){
  if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
  for(let i=0;i<a.length;i++){
    const x=a[i],y=b[i];
    if(String(x?.id)!==String(y?.id)||Number(x?.value)!==Number(y?.value)||Number(x?.overall)!==Number(y?.overall)||Number(x?.posRank)!==Number(y?.posRank)||String(x?.pos)!==String(y?.pos))return false;
  }
  return true
}
function scheduledRefreshReady(){
  if(snapshotSourceFromUrl()!=='scheduled')return true;
  const gate=window.__vhScheduledRefreshGate;
  return !!(gate?.ready&&gate?.sleeperReady&&gate?.consensusReady);
}
// The existing trusted headless collector binds to loopback. Hosted pages
// still refresh valuations, but never submit durable snapshots.
const localSnapshotCollector=()=>['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&snapshotSourceFromUrl()==='scheduled';
let pendingSnapshotSource='page-load';
function snapshotSourceFromUrl(){
  try{return new URLSearchParams(location.search).get('vh_source')==='scheduled'?'scheduled':'page-load'}catch{return'page-load'}
}
async function recordSnapshot(source=pendingSnapshotSource){
  if(isValueHistoryDeployPreview())return false;
  if(!localSnapshotCollector())return false;
  try{
    if(!snapshotPreconditions()||!scheduledRefreshReady()){
      if(window.__fllConsensusRefresh?.complete===true&&window.__fllConsensusRefresh?.ok!==true){
        window.__vhLastSnapshot={ok:false,reason:'consensus-refresh-incomplete'};
        console.warn('Value History snapshot skipped: consensus sources incomplete; no fallback values archived');
        return false;
      }
      scheduleSnapshot(2000,source);return false
    }
    const firstRows=currentRows();
    if(firstRows.length<100){scheduleSnapshot(2000,source);return false}
    await new Promise(r=>setTimeout(r,1200));
    if(!snapshotPreconditions()||!scheduledRefreshReady()){
      if(window.__fllConsensusRefresh?.complete===true&&window.__fllConsensusRefresh?.ok!==true){
        window.__vhLastSnapshot={ok:false,reason:'consensus-refresh-incomplete'};
        console.warn('Value History snapshot skipped: consensus sources incomplete; no fallback values archived');
        return false;
      }
      scheduleSnapshot(2000,source);return false
    }
    const rows=currentRows();
    if(rows.length<100||!sameSnapshotRows(firstRows,rows)){scheduleSnapshot(2000,source);return false}
    if(await verifyLiveValuationModelV95()!==HISTORY_VALUATION_MODEL){
      window.__vhLastSnapshot={ok:false,reason:'valuation-model-contract-unverified'};
      console.warn('Value History snapshot blocked: V95 production-evidence model identity could not be verified');
      return false;
    }
    let picks=[],teams=[];
    try{picks=currentPickRows()}catch(e){console.warn('value-history-pick-enrichment',e)}
    try{teams=currentTeamRows(rows)}catch(e){console.warn('value-history-team-enrichment',e)}
    const r=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({league:'1316867686394769408',rows,picks,teams,source,valuation_model:HISTORY_VALUATION_MODEL})});
    if(r.ok){
      const stored=await r.json().catch(()=>({ok:true}));
      window.__vhLastSnapshot={ok:true,source,t:stored?.t||null,valuation_model:stored?.valuation_model||null};
      marketCache=null;marketIntelligenceGeneration++;marketInsightsCache=null;marketSignalCache=null;marketInsightsPending=null;marketSignalsPending=null;teamNetCache.clear();
      if(uiReady){
        if(currentView==='market')loadMarket(true);
        else if(currentView==='fullMarket')loadFullMarketHistory(true);
        else if(currentView==='team'&&trackedTeamId)loadTrackedTeam();
        else if(currentView==='player'&&currentPlayerId)loadPlayer(currentPlayerId);
      }
      return true
    }
    scheduleSnapshot(3000,source);return false
  }catch(e){
    console.warn('value-history-player-snapshot',e);
    scheduleSnapshot(3000,source);return false
  }
}
function scheduleSnapshot(delay=60000,source=pendingSnapshotSource){if(isValueHistoryDeployPreview()||!localSnapshotCollector())return;pendingSnapshotSource=source;clearTimeout(snapshotTimer);snapshotTimer=setTimeout(()=>{if('requestIdleCallback'in window)requestIdleCallback(()=>recordSnapshot(source),{timeout:5000});else recordSnapshot(source)},delay)}

function initUI(){
  if(uiReady)return;uiReady=true;
  const root=document.getElementById('vhLazy');if(!root)return;
  root.innerHTML=`<div class="vh-control-row"><div class="vh-subnav"><button type="button" class="secondary small" data-vh-dashboard>Market dashboard</button><button type="button" class="secondary small" data-vh-track-team>Track my team</button><button type="button" class="secondary small" data-vh-player-history>Player Value History</button><button type="button" class="secondary small" data-vh-full-market>Full Market Value History</button></div><div class="vh-status" id="vhStatus">Loading market history…</div></div><div class="vh-hero"><div class="vh-search-wrap"><label for="vhSearch"><b>Search player history</b></label><input id="vhSearch" type="search" placeholder="Search a player…" autocomplete="off"><div id="vhResults" class="vh-search-results"></div></div></div><div id="vhContent"><div class="vh-empty">Loading market dashboard…</div></div>`;
  const input=document.getElementById('vhSearch'),results=document.getElementById('vhResults');
  input.addEventListener('input',()=>renderSearchResults(input.value));
  results.addEventListener('click',e=>{const b=e.target.closest('button[data-vh-id]');if(!b)return;selectPlayer(b.dataset.vhId)});
  root.addEventListener('click',handleContentClick);root.addEventListener('change',handleContentChange);
  const content=document.getElementById('vhContent');content?.addEventListener('pointermove',handleChartPointer);content?.addEventListener('pointerleave',hideChartTooltip);content?.addEventListener('pointerdown',handleChartPointer);content?.addEventListener('keydown',handleChartKey);
  syncSubnav();loadMarket();
}
function syncSubnav(){
  document.querySelectorAll('#valueHistory .vh-subnav button').forEach(b=>b.classList.remove('vh-subnav-active'));
  const selector=currentView==='team'?'#valueHistory [data-vh-track-team]':currentView==='fullMarket'?'#valueHistory [data-vh-full-market]':(currentView==='player'||currentView==='playerHub')?'#valueHistory [data-vh-player-history]':'#valueHistory [data-vh-dashboard]';
  document.querySelector(selector)?.classList.add('vh-subnav-active');
}
function playerSearchResultsMarkup(value){
  const q=norm(value);if(!q)return'';
  const matches=ranked().filter(z=>z?.x?.type==='player'&&norm(playerName(z.x.id)).includes(q)).slice(0,16);
  return matches.map(z=>`<button type="button" class="secondary small" data-vh-id="${esc(z.x.id)}">${esc(playerName(z.x.id))} • ${esc(groupPos(z.x))}</button>`).join('');
}
function renderSearchResults(value,target=document.getElementById('vhResults')){
  if(!target)return;
  target.innerHTML=playerSearchResultsMarkup(value);
}
function setPrimaryPlayerSearchVisible(show=true){
  const hero=document.querySelector('#valueHistory .vh-hero');
  if(hero)hero.hidden=!show;
}
function fitValueHistoryCellText(root=document){
  const targets=root.querySelectorAll('.vh-profile-primary h2,.vh-profile-fact small,.vh-profile-fact b,.vh-profile-fact span,.vh-current small,.vh-current .vh-big,.vh-metric>small,.vh-metric b,.vh-metric .vh-metric-time');
  for(const el of targets){
    const base=Number(el.dataset.vhBaseFont||parseFloat(getComputedStyle(el).fontSize)||12);
    if(!el.dataset.vhBaseFont)el.dataset.vhBaseFont=String(base);
    const min=el.matches('.vh-profile-primary h2')?10:el.matches('.vh-current .vh-big')?20:el.matches('.vh-profile-fact b')?8:el.matches('.vh-metric b')?10:el.matches('.vh-profile-fact small,.vh-current small,.vh-metric>small')?8:7;
    el.style.fontSize=base+'px';
    el.style.textOverflow='clip';
    let size=base,guard=0;
    while(size>min&&el.clientWidth>0&&el.scrollWidth>el.clientWidth+1&&guard++<80){
      size=Math.max(min,size-.5);
      el.style.fontSize=size+'px';
    }
    if(el.scrollWidth>el.clientWidth+1){
      el.style.letterSpacing='-.025em';
      while(size>min&&el.scrollWidth>el.clientWidth+1&&guard++<120){
        size=Math.max(min,size-.5);
        el.style.fontSize=size+'px';
      }
    }
  }
}
function syncPlayerSearchState(){
  const label=document.querySelector('#valueHistory .vh-search-wrap label b');
  if(label)label.textContent='Search player history';
}
function selectPlayer(id){
  currentView='player';syncSubnav();setPrimaryPlayerSearchVisible(true);currentPlayerId=String(id);const input=document.getElementById('vhSearch'),results=document.getElementById('vhResults');
  if(input)input.value=playerName(id);if(results)results.innerHTML='';syncPlayerSearchState();
  loadPlayer(id);
}
function handleContentClick(e){
  const teamNetChoice=e.target.closest('[data-vh-team-net-choice]');
  if(teamNetChoice){useTeamNetChoice(teamNetChoice.dataset.vhTeamNetChoice,teamNetChoice.dataset.vhTeamNetId);return}
  const teamNetMenu=e.target.closest('[data-vh-team-net-menu]');
  if(teamNetMenu){openTeamNetChoice(teamNetMenu.dataset.vhTeamNetMenu,teamNetMenu);return}
  const tradeReset=e.target.closest('[data-vh-trade-reset]');
  if(tradeReset){tradeTeamFilter='';tradeYearFilter='';tradeMonthFilter='';renderTradeHistory();return}
  const tradeToggle=e.target.closest('[data-vh-trade-toggle]');
  if(tradeToggle){
    const id=String(tradeToggle.dataset.vhTradeId||''),section=String(tradeToggle.dataset.vhTradeToggle||'');
    if(id&&section){
      const state=tradeDetailState.get(id)||{hindsight:false,original:false};
      state[section]=!state[section];tradeDetailState.set(id,state);renderTradeHistory();
    }
    return;
  }
  const jump=e.target.closest('[data-vh-market-jump]');if(jump){document.getElementById(jump.dataset.vhMarketJump||'')?.scrollIntoView({behavior:'smooth',block:'start'});return}
  const intelPeriod=e.target.closest('[data-vh-intel-period]');if(intelPeriod){if(setMarketDashboardPeriodV116(intelPeriod.dataset.vhIntelPeriod))renderMarketDashboard();return}
  const heat=e.target.closest('[data-vh-heat-pos]');if(heat){openHeatMapModal(heat.dataset.vhHeatPos,heat.dataset.vhHeatMin,heat.dataset.vhHeatMax);return}
  const intelAll=e.target.closest('[data-vh-intel-view-all]');if(intelAll){openMarketIntelModal(intelAll.dataset.vhIntelViewAll||'');return}
  const volatilityPool=e.target.closest('[data-vh-volatility-pool]');if(volatilityPool){marketVolatilityPool=volatilityPool.dataset.vhVolatilityPool||'ALL';renderMarketIntelligence();return}
  const opp=e.target.closest('[data-vh-opportunity-position]');if(opp){marketOpportunityPosition=opp.dataset.vhOpportunityPosition||'ALL';renderMarketIntelligence();return}
  const player=e.target.closest('[data-vh-player]');if(player){selectPlayer(player.dataset.vhPlayer);return}
  const back=e.target.closest('[data-vh-dashboard]');if(back){currentView='market';syncSubnav();setPrimaryPlayerSearchVisible(false);currentPlayerId=null;trackedTeamId=null;const input=document.getElementById('vhSearch');if(input)input.value='';syncPlayerSearchState();loadMarket(true);return}
  const track=e.target.closest('[data-vh-track-team]');if(track){currentView='team';syncSubnav();setPrimaryPlayerSearchVisible(true);currentPlayerId=null;syncPlayerSearchState();renderTrackMyTeam();return}
  const playerHub=e.target.closest('[data-vh-player-history]');if(playerHub){renderPlayerHistoryHub();return}
  const fullMarket=e.target.closest('[data-vh-full-market]');if(fullMarket){loadFullMarketHistory();return}
  const openTrades=e.target.closest('[data-vh-open-trade-history]');if(openTrades){openTradeHistoryTab(openTrades.dataset.vhTradeTeam||'');return}
  const teamNetSortBtn=e.target.closest('[data-vh-team-net-sort]');if(teamNetSortBtn){const key=teamNetSortBtn.dataset.vhTeamNetSort;if(teamNetSort.key===key)teamNetSort.dir*=-1;else teamNetSort={key,dir:key==='name'?1:-1};openTeamNetModal();return}
  const attr=e.target.closest('[data-vh-team-attribution]');if(attr&&trackedTeamId){teamAttributionPeriod=attr.dataset.vhTeamAttribution;const ids=(state.allAssets||[]).filter(a=>a?.type==='player'&&String(a.owner)===String(trackedTeamId)).map(a=>String(a.id)).sort(),key=teamNetCacheKey(ids,trackedTeamId);renderTrackedTeamTable(teamNetCache.get(key)||{points:[],player_count:ids.length});return}
  const period=e.target.closest('[data-vh-period]');if(period&&currentPlayerId){const box=document.getElementById('vhProfileData');const pts=box?JSON.parse(box.dataset.points||'[]'):[];renderPlayerProfile(currentPlayerId,pts,period.dataset.vhPeriod);return}
  const mp=e.target.closest('[data-vh-market-period]');if(mp&&marketCache){if(setMarketDashboardPeriodV116(mp.dataset.vhMarketPeriod))renderMarketDashboard();return}
  const tp=e.target.closest('[data-vh-team-period]');if(tp&&marketCache){teamPeriods[tp.dataset.vhCategory]=tp.dataset.vhTeamPeriod;loadTrackedTeam();return}
  const mr=e.target.closest('[data-vh-market-pool]');if(mr&&marketCache){marketPools[mr.dataset.vhCategory]=mr.dataset.vhMarketPool;renderMarketDashboard();return}
  const tr=e.target.closest('[data-vh-team-pool]');if(tr&&marketCache){teamPools[tr.dataset.vhCategory]=tr.dataset.vhTeamPool;loadTrackedTeam();return}
  const viewAll=e.target.closest('[data-vh-view-all]');if(viewAll&&marketCache){openMoverModal(viewAll.dataset.vhViewAll,viewAll.dataset.vhCategory,viewAll.dataset.vhPeriod,viewAll.dataset.vhScope||'market');return}
  const allNet=e.target.closest('[data-vh-team-net-all]');if(allNet){openTeamNetModal();return}
  const close=e.target.closest('[data-vh-modal-close]');if(close){closeMoverModal();return}
  const sort=e.target.closest('[data-vh-sort]');if(sort&&marketCache){const key=sort.dataset.vhSort;if(marketSort.key===key)marketSort.dir*=-1;else marketSort={key,dir:key==='name'?1:-1};if(currentView==='team'){const ids=(state.allAssets||[]).filter(a=>a?.type==='player'&&String(a.owner)===String(trackedTeamId)).map(a=>String(a.id)).sort(),key=teamNetCacheKey(ids,trackedTeamId);renderTrackedTeamTable(teamNetCache.get(key)||{points:[],player_count:ids.length})}else if(currentView==='playerHub'&&playerHistoryTeamId)renderPlayerHistoryTeamRoster();else renderMarketTable();return}
}
function handleContentChange(e){
  const playerTeam=e.target.closest?.('[data-vh-player-history-team]');if(playerTeam){playerHistoryTeamId=playerTeam.value;loadPlayerHistoryTeamRoster();return}
  const team=e.target.closest?.('[data-vh-team-select]');if(team){trackedTeamId=team.value;loadTrackedTeam();return}
  const tradeTeam=e.target.closest?.('[data-vh-trade-team]');if(tradeTeam){tradeTeamFilter=tradeTeam.value;renderTradeHistory();return}
  const tradeYear=e.target.closest?.('[data-vh-trade-year]');if(tradeYear){tradeYearFilter=tradeYear.value;renderTradeHistory();return}
  const tradeMonth=e.target.closest?.('[data-vh-trade-month]');if(tradeMonth){tradeMonthFilter=tradeMonth.value;renderTradeHistory();return}
}
const chartHoverCache=new WeakMap();
function chartHoverData(hit){
  let data=chartHoverCache.get(hit);
  if(!data){try{data=JSON.parse(hit.dataset.vhChartSeries||'null')}catch{data=null}chartHoverCache.set(hit,data)}
  return data;
}
function showChartHover(hit,index,tip,wrap,wrapRect,e){
  const data=chartHoverData(hit),p=data?.points?.[index];if(!p)return;
  hit.dataset.vhHoverIndex=String(index);
  const line=hit.parentNode.querySelector('.vh-hover-guide'),
    dot=hit.parentNode.querySelector('.vh-hover-dot');
  if(line){line.setAttribute('x1',p.x);line.setAttribute('x2',p.x);line.setAttribute('visibility','visible')}
  if(dot){dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);dot.setAttribute('visibility','visible')}
  const linked=p.trades||null,trades=Array.isArray(linked?.events)?linked.events:[],
    tradeMarkup=trades.length?`<div class="vh-tooltip-trades"><small>Completed trade${trades.length===1?'':'s'} linked to this team snapshot</small>${trades.map(t=>`<div class="vh-tooltip-trade"><b>${esc(t.date)}</b> • vs. ${esc(t.counterparts)}</div>`).join('')}<div class="${deltaClass(linked.change)}">Observed team net-value change from prior authoritative snapshot: <strong>${signed(linked.change)}</strong></div><small>This is observed movement between snapshots, not an assumption that the trade alone caused the change.</small></div>`:'';
  tip.innerHTML=data.kind==='net'?
    `<b>${esc(p.date)}</b><div>Overall Net Value <strong>${esc(p.value)}</strong></div>${tradeMarkup}`:
    data.kind==='rank'?
    `<b>${esc(p.date)}</b><div>${esc(data.label)} <strong>#${esc(p.rank)}</strong></div>`:
    `<b>${esc(p.date)}</b><div>Value <strong>${esc(p.value)}</strong></div><div>Overall #${esc(p.overall)} • ${esc(p.pos)} #${esc(p.posRank)}</div>`;
  if(p.valuation_model)tip.innerHTML+=`<div class="muted">Valuation model: ${esc(p.valuation_model)}</div>`;
  const svg=hit.ownerSVGElement,matrix=svg?.getScreenCTM?.();
  // The SVG viewBox can be letterboxed inside its CSS rectangle. Use its
  // actual viewport transform so the guide and tooltip agree on every width.
  const screenPoint=svg?.createSVGPoint?.();
  if(screenPoint&&matrix){screenPoint.x=p.x;screenPoint.y=p.y}
  const rendered=screenPoint&&matrix?screenPoint.matrixTransform(matrix):null,
    svgRect=svg.getBoundingClientRect(),
    px=rendered?rendered.x-wrapRect.left:(svgRect.left-wrapRect.left)+(p.x/data.W)*svgRect.width,
    py=rendered?rendered.y-wrapRect.top:(svgRect.top-wrapRect.top)+(p.y/Number(svg.viewBox.baseVal.height||1))*svgRect.height;
  tip.style.left=`${Math.max(8,Math.min(Math.max(8,wrapRect.width-210),px))}px`;
  tip.style.top=`${Math.max(20,Math.min(wrapRect.height-20,py))}px`;
  tip.style.display='block';
}
function handleChartKey(e){
  const hit=e.target?.closest?.('.vh-plot-hit');if(!hit||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  const points=chartHoverData(hit)?.points||[];
  if(!points.length)return;e.preventDefault();
  const current=Number(hit.dataset.vhHoverIndex)||0,
    next=e.key==='Home'?0:e.key==='End'?points.length-1:
      Math.max(0,Math.min(points.length-1,current+(e.key==='ArrowRight'?1:-1)));
  const wrap=hit.closest('.vh-value-chart,.vh-rank-chart,.vh-net-chart'),tip=wrap?.querySelector('.vh-chart-tooltip');
  if(wrap&&tip)showChartHover(hit,next,tip,wrap,wrap.getBoundingClientRect(),e);
}
function hideChartTooltip(){document.querySelectorAll('#valueHistory .vh-chart-tooltip').forEach(tip=>tip.style.display='none');document.querySelectorAll('#valueHistory .vh-hover-layer .vh-hover-guide,#valueHistory .vh-hover-layer .vh-hover-dot').forEach(el=>el.setAttribute('visibility','hidden'))}
function handleChartPointer(e){
  const hit=e.target?.closest?.('.vh-plot-hit,.vh-point-hit,.vh-rank-hit,.vh-net-hit'),
    wrap=hit?.closest?.('.vh-value-chart,.vh-rank-chart,.vh-net-chart'),
    tip=wrap?.querySelector?.('.vh-chart-tooltip');
  if(!hit||!wrap||!tip){if(e.type==='pointermove')hideChartTooltip();return}
  const rect=wrap.getBoundingClientRect(),
    x=Math.max(8,Math.min(Math.max(8,rect.width-210),e.clientX-rect.left)),
    y=Math.max(20,Math.min(rect.height-20,e.clientY-rect.top));
  if(hit.classList.contains('vh-plot-hit')){
    const data=chartHoverData(hit),points=data?.points||[];
    if(!points.length)return;
    const svg=hit.ownerSVGElement,matrix=svg?.getScreenCTM?.(),
      svgPoint=svg?.createSVGPoint?.();
    // getBoundingClientRect includes SVG preserveAspectRatio letterboxing;
    // the inverse screen transform maps the pointer to real viewBox units.
    if(svgPoint){svgPoint.x=e.clientX;svgPoint.y=e.clientY}
    const mapped=svgPoint&&matrix?svgPoint.matrixTransform(matrix.inverse()):null,
      svgRect=svg.getBoundingClientRect(),
      hoverX=mapped?mapped.x:(e.clientX-svgRect.left)*data.W/Math.max(1,svgRect.width);
    // Match the original complete observations, never the simplified line.
    const index=e.vhKeyboardIndex==null?
      Math.max(0,Math.min(points.length-1,Math.round((hoverX-data.L)/Math.max(1,data.W-data.L-data.R)*(points.length-1)))):
      Math.max(0,Math.min(points.length-1,e.vhKeyboardIndex));
    showChartHover(hit,index,tip,wrap,rect,e);
    return;
  }
  if(hit.classList.contains('vh-net-hit')){
    let linked=null;try{linked=hit.dataset.vhTrades?JSON.parse(hit.dataset.vhTrades):null}catch{}
    const trades=Array.isArray(linked?.events)?linked.events:[];
    const tradeMarkup=trades.length?`<div class="vh-tooltip-trades"><small>Completed trade${trades.length===1?'':'s'} linked to this team snapshot</small>${trades.map(t=>`<div class="vh-tooltip-trade"><b>${esc(t.date)}</b> • vs. ${esc(t.counterparts)}</div>`).join('')}<div class="${deltaClass(linked.change)}">Observed team net-value change from prior authoritative snapshot: <strong>${signed(linked.change)}</strong></div><small>This is observed movement between snapshots, not an assumption that the trade alone caused the change.</small></div>`:''; 
    tip.innerHTML=`<b>${esc(hit.dataset.vhDate)}</b><div>Overall Net Value <strong>${esc(hit.dataset.vhNetValue)}</strong></div>${tradeMarkup}`;
  }
  else if(hit.classList.contains('vh-rank-hit'))tip.innerHTML=`<b>${esc(hit.dataset.vhDate)}</b><div>${esc(hit.dataset.vhRankLabel)} <strong>#${esc(hit.dataset.vhRank)}</strong></div>`;
  else tip.innerHTML=`<b>${esc(hit.dataset.vhDate)}</b><div>Value <strong>${esc(hit.dataset.vhValue)}</strong></div><div>Overall #${esc(hit.dataset.vhOverall)} • ${esc(hit.dataset.vhPos)} #${esc(hit.dataset.vhPosRank)}</div>`;
  tip.style.left=`${x}px`;tip.style.top=`${y}px`;tip.style.display='block';
}
const TRADE_HISTORY_REFRESH_MS=5*60*1000;
function primeTradeHistoryCache(data){
  if(!Array.isArray(data?.trades))return false;
  tradeHistoryCache=data;tradeHistoryCacheAt=Date.now();
  return true;
}
let tradeHistoryPending=null;
async function tradeHistoryFetch({force=false}={}){
  // Every site opening forces an actual completed-trade search, even when
  // the tab is hidden or a prior page left a shared browser cache behind.
  if(tradeHistoryPending)return tradeHistoryPending;
  if(!force&&tradeHistoryCache&&Date.now()-tradeHistoryCacheAt<TRADE_HISTORY_REFRESH_MS)
    return tradeHistoryCache;
  if(!force&&!tradeHistoryCache&&primeTradeHistoryCache(globalThis.fleecedTradeHistorySharedCacheV515))
    return tradeHistoryCache;
  tradeHistoryPending=tradeHistoryFetchNetwork(force);
  try{return await tradeHistoryPending}
  finally{tradeHistoryPending=null}
}
async function tradeHistoryFetchNetwork(force){
  let last;
  for(let attempt=0;attempt<3;attempt++){
    try{
      const r=await fetch(API+(force?'?trades=1&trades_fresh=1':'?trades=1'),{cache:'no-store'});
      if(!r.ok)throw Error('trade history unavailable ('+r.status+')');
      const data=await r.json();
      if(!Array.isArray(data?.trades))throw Error('trade history response malformed');
      tradeHistoryCache=data;tradeHistoryCacheAt=Date.now();
      globalThis.fleecedTradeHistorySharedCacheV515=data;
      return tradeHistoryCache;
    }catch(e){
      last=e;
      if(attempt<2)await new Promise(r=>setTimeout(r,300*(attempt+1)));
    }
  }
  if(tradeHistoryCache){
    // Keep previously verified trades, but clearly mark the live update as
    // unavailable instead of presenting a stale cache as current.
    tradeHistoryCache={...tradeHistoryCache,live_trade_feed:{
      ...tradeHistoryCache.live_trade_feed,state:'unavailable'}};
    tradeHistoryCacheAt=Date.now()-TRADE_HISTORY_REFRESH_MS/2;
    return tradeHistoryCache;
  }
  throw last||Error('trade history unavailable');
}
function searchTradesOnSiteOpen(){
  // Fire on every new document load rather than waiting for the user to open
  // Trade History or for an elapsed 5-minute timer.
  tradeHistoryFetch({force:true}).then(()=>{
    const panel=document.getElementById('tradeHistory');
    if(panel&&!panel.hidden)renderTradeHistory();
  }).catch(error=>console.warn('trade-history-site-open-check-unavailable',String(error?.message||error)));
}
function refreshVisibleTradeHistory(){
  const panel=document.getElementById('tradeHistory');
  const visibleHistory=!!panel&&panel.offsetParent!==null&&!document.hidden;
  const visibleTeam=currentView==='team'&&!!trackedTeamId&&!document.hidden&&document.getElementById('vhTrackedTeam')?.offsetParent!==null;
  if((!visibleHistory&&!visibleTeam)||Date.now()-tradeHistoryCacheAt<TRADE_HISTORY_REFRESH_MS)return;
  tradeHistoryFetch().then(()=>{
    if(visibleHistory)renderTradeHistory();
    // The selected team must re-check both the completed-trade feed and
    // newly archived totals, not keep the initial page-load snapshot forever.
    if(visibleTeam){marketCache=null;teamNetCache.clear();loadTrackedTeam().catch(e=>console.warn('team-net-live-refresh-unavailable',String(e?.message||e)))}
  }).catch(error=>console.warn('trade-history-live-refresh-unavailable',String(error?.message||error)));
}
function historicalTradeTeamName(trade,id){const archived=String(trade?.team_names?.[String(id)]||'').trim(),live=String(teamName(id)||'').trim(),generic=/^roster\s+\d+$/i.test(archived)||/^team\s+\d+$/i.test(archived);return generic&&live&&!/^roster\s+\d+$/i.test(live)&&!/^team\s+\d+$/i.test(live)?live:(archived||live)}
function tradePickAsset(p,receiver){
  const original=Number(p?.original_roster_id)||0,season=Number(p?.season)||0,round=Number(p?.round)||0;
  if(!season||!round||!original)return null;
  return{type:'pick',id:`pick-${season}-${round}-${original}`,season,round,owner:Number(receiver)||0,original_owner:original,name:`${season} R${round}`,source:'sleeper-history',historyPick:{drafted_player_id:p?.drafted_player_id||null,draft_slot:p?.draft_slot||null,pick_no:p?.pick_no||null,draft_id:p?.draft_id||null,drafted_by_roster_id:p?.drafted_by_roster_id||null,drafted_by_team_name:p?.drafted_by_team_name||null,received_by_roster_id:p?.received_by_roster_id||null,settlement_status:p?.settlement_status||null}};
}
function tradePlayerAsset(id,receiver){return{type:'player',id:String(id),owner:Number(receiver)||0,name:playerName(id)}}
function currentEvaluatorValue(asset){
  if(!asset)return null;
  try{
    // The transaction asset pool omits some current, valued league players.
    // A historical trade may still reference one of those player IDs; using
    // pool membership alone incorrectly reported 0 in Hindsight/Evaluator.
    const rankedAsset=asset.type==='player'
      ?ranked().find(z=>z?.x?.type==='player'&&String(z.x.id)===String(asset.id))?.x:null;
    if(asset.type==='player'){
      const pool=Array.isArray(state?.allAssets)?state.allAssets:[];
      if(pool.length&&!pool.some(a=>a?.type==='player'&&String(a.id)===String(asset.id))&&!rankedAsset)return 0;
    }
    const canonical=window.tradeValueNormalizationV130?.canonicalValue;
    if(typeof canonical==='function'){
      const n=Number(canonical(asset));
      if(Number.isFinite(n)&&n>0)return Math.round(n);
      if(rankedAsset&&typeof tv().playerValue==='function'){
        const v=Number(tv().playerValue(rankedAsset));if(Number.isFinite(v)&&v>0)return Math.round(v);
      }
      return Number.isFinite(n)?Math.round(n):null;
    }
    if(typeof window.tradeAssetValue93==='function'){const n=Number(window.tradeAssetValue93(asset));return Number.isFinite(n)?Math.round(n):null}
    return null;
  }catch{return null}
}
function tradeHistoryNearestDraftYear(trade){
  const season=Number(trade?.season)||new Date(trade?.created||0).getFullYear();
  return Number.isFinite(season)&&season>2000?season+1:null;
}
function activeNearestDraftYear(){
  const n=Number(window.tradeValueNormalizationV130?.nearestSeason?.());
  if(Number.isFinite(n)&&n>2000)return n;
  const years=(state.allAssets||[]).filter(a=>a?.type==='pick').map(a=>Number(a.season)).filter(Number.isFinite);
  return years.length?Math.min(...years):null;
}
function tradeHistoryPickTimingFactor(year,round,nearestYear){
  const y=Number(year),r=Number(round),base=Number(nearestYear);
  if(!Number.isFinite(y)||!Number.isFinite(base))return 1;
  const discount=Math.pow(.88,Math.max(0,y-base));
  const special2027=(y===2027&&r===1)?1.03:1;
  return discount*special2027;
}
function retroactiveTradeHistoryPickValue(asset,trade){
  if(!asset||asset.type!=='pick')return currentEvaluatorValue(asset);
  const recorded=Number(asset.historyRecordedValue);if(Number.isFinite(recorded)&&recorded>0)return Math.round(recorded);
  const live=currentEvaluatorValue(asset),currentBase=activeNearestDraftYear(),historicalBase=tradeHistoryNearestDraftYear(trade);
  if(live==null||!currentBase||!historicalBase)return live;
  const currentFactor=tradeHistoryPickTimingFactor(asset.season,asset.round,currentBase),historicalFactor=tradeHistoryPickTimingFactor(asset.season,asset.round,historicalBase);
  if(!(currentFactor>0))return live;
  return Math.max(0,Math.round((live*historicalFactor/currentFactor)/5)*5);
}
window.retroactiveTradeHistoryPickValueV461=retroactiveTradeHistoryPickValue;
// Historical 2025 picks predate the retained valuation archive. Use the
// established v92 32-team source curve, normalized to the 7,000 first-pick
// ceiling, without asking today's evaluator to price an expired asset.
// A missing trade-time slot is NOT the eventual selection or a current rank.
// Use the midpoint of the 32-slot curve as an explicitly round-only estimate.
function historical2025PickEstimate(asset){
  const curves={1:[[1,4200],[4,3600],[8,3000],[16,2300],[24,1700],[32,1300]],
    2:[[1,1200],[8,1000],[16,800],[24,640],[32,500]],
    3:[[1,450],[8,380],[16,300],[24,235],[32,175]]};
  if(Number(asset?.season)!==2025||asset?.type!=='pick')return {value:null,source:'unavailable'};
  if(String(asset.historyPick?.settlement_status||'').startsWith('post_draft_'))return {value:null,source:'unavailable'};
  const recorded=Number(asset.historyRecordedValue);
  if(Number.isFinite(recorded)&&recorded>0&&recorded<=7000)return {value:Math.round(recorded),source:'recorded'};
  const points=curves[Number(asset.round)];
  if(!points)return {value:null,source:'unavailable'};
  const n=Number(asset.historyProjectedSlot),verified=['archived-before-trade','verified-completed-week-5050','verified-draft-in-progress-2025'].includes(asset.historyProjectionSource)&&Number.isInteger(n)&&n>=1&&n<=32;
  const slot=verified?n:16.5;
  let raw=points.at(-1)[1];
  for(let i=1;i<points.length;i++){
    if(slot<=points[i][0]){
      const [a,x]=points[i-1],[b,y]=points[i];raw=x+(y-x)*(slot-a)/(b-a);break;
    }
  }
  return {value:Math.min(7000,Math.max(0,Math.round((raw*7000/4200)/5)*5)),
    source:verified?'reconstructed-slot':'reconstructed-round'};
}
function originalHistoricalPickValue(asset,trade){
  return Number(asset?.season)===2025?historical2025PickEstimate(asset).value:retroactiveTradeHistoryPickValue(asset,trade);
}
function historical2025PickNote(asset){
  if(Number(asset?.season)!==2025)return '';
  const e=historical2025PickEstimate(asset);
  return e.source==='recorded'?'Recorded historical value':e.source==='reconstructed-slot'?'Reconstructed from trade-time slot; not recorded':e.source==='reconstructed-round'?'Round-only estimate; trade-time slot unavailable':'Historical pick value unavailable';
}
function tradeHistoryEvaluatorValue(asset,trade){
  if(!asset)return null;
  const side=(trade?.sides||[]).find(s=>Number(s?.roster_id)===Number(asset?.owner));
  if(asset.type==='pick'){
    if(Number(asset.season)===2025)return originalHistoricalPickValue(asset,trade);
    const recorded=Number(asset.historyRecordedValue);
    if(Number.isFinite(recorded)&&recorded>0)return Math.round(recorded);
    return retroactiveTradeHistoryPickValue(asset,trade);
  }
  const historical=side?historicalPlayerValue(side,asset.id):null;
  return historical==null?null:historical;
}
function fairWithValue(give,recv,valueFn){
  const clamp=(a,x,b)=>Math.max(a,Math.min(x,b)),av=x=>Math.max(0,Number(valueFn(x))||0),raw=xs=>(xs||[]).reduce((n,x)=>n+av(x),0),rankOf=x=>x?.type==='player'?Math.max(1,Number(window.playerRankValue?.(x)?.rank)||9999):0;
  const ar=raw(give),br=raw(recv),aTop=(give||[]).slice().sort((x,y)=>av(y)-av(x))[0]||null,bTop=(recv||[]).slice().sort((x,y)=>av(y)-av(x))[0]||null,am=aTop?av(aTop):0,bm=bTop?av(bTop):0;let aa=0,ba=0;
  const amp=asset=>{if(!asset||asset.type!=='player')return 1.10;const r=Math.max(1,rankOf(asset));return 1.10+.44*Math.exp(-(r-1)/35)};
  const eliteWeight=asset=>asset?.type==='player'?Math.exp(-(Math.max(1,rankOf(asset))-1)/28):0;
  const counterElitePressure=xs=>{const strengths=(xs||[]).filter(x=>x?.type==='player'&&(rankOf(x)<=20||av(x)>=8000)).map(x=>{const r=Math.max(1,rankOf(x)),v=av(x),rankStrength=clamp(0,(21-r)/20,1),valueStrength=clamp(0,(v-7800)/2200,1);return .7*rankStrength+.3*valueStrength});return strengths.length?clamp(0,Math.max(...strengths)+.18*Math.max(0,strengths.length-1),1):0};
  const calc=(premium,otherTop,otherRaw,premiumRaw,asset,otherAssets)=>{if(premium<=otherTop||otherTop<=0)return 0;const depth=Math.max(0,otherRaw-otherTop);if(depth<=0)return 0;const rel=clamp(0,otherTop/premium,1),strength=premium/(premium+3500),rate=.075+.18*strength,counter=1-.75*Math.pow(rel,1.4),disp=1+.8*(1-rel),elite=1.3+1.5*clamp(0,(premium-5000)/5000,1),smooth=1+.39*clamp(0,(8800-premium)/1890,1),legacy=premium*rate*counter*disp*elite*smooth*amp(asset),rawGap=Math.max(0,otherRaw-premiumRaw),ew=eliteWeight(asset),depthCap=depth*(.55+(rawGap>0?.35*ew:0)),elitePressure=counterElitePressure(otherAssets),scarcityPremium=legacy*(1-.25*elitePressure),packageGapFloor=rawGap>0?rawGap*(.50+.50*ew)*(1-.70*elitePressure):0;return Math.min(Math.max(scarcityPremium,packageGapFloor),depthCap)};
  if(am>bm)aa=calc(am,bm,br,ar,aTop,recv);else if(bm>am)ba=calc(bm,am,ar,br,bTop,give);
  const a=ar+aa,b=br+ba,hi=Math.max(a,b,1),rel=Math.abs(a-b)/hi,m=145+45*clamp(0,(hi-4000)/7000,1),score=Math.round(clamp(1,100-rel*m,100)),ratio=Math.min(a,b)/hi;
  return{aRaw:ar,bRaw:br,aAdj:aa,bAdj:ba,aEffective:a,bEffective:b,edgeRaw:b?br-ar:0,edgeEffective:b-a,ratio,score,rejected:score<55||ratio<.62,status:score>=94?'Excellent Fit':score>=82?'Fair':'Negotiable'};
}
function tradeHistoryFair(give,recv,trade){return fairWithValue(give,recv,a=>tradeHistoryEvaluatorValue(a,trade))}
function hindsightFair(give,recv,trade){return fairWithValue(give,recv,a=>hindsightValue(a,trade))}
function currentTradePlayerMeta(id){
  const sid=String(id),row=currentRows().find(r=>String(r?.id)===sid),asset=tradePlayerAsset(sid,0),pos=row?.pos||groupPos(asset),team=String(state.players?.[sid]?.team||'FA').toUpperCase(),overall=Number(row?.overall),posRank=Number(row?.posRank);
  return`${pos} • ${team}${Number.isFinite(overall)?` • Overall #${overall}`:''}${Number.isFinite(posRank)?` • ${pos} #${posRank}`:''}`;
}
function historicalPickSnapshotRow(side,p){
  const id=`pick-${Number(p?.season)||0}-${Number(p?.round)||0}-${Number(p?.original_roster_id)||0}`;
  return(side?.then_picks||[]).find(x=>String(x?.id)===id)||null;
}
function historicalPickValue(side,p){
  const row=historicalPickSnapshotRow(side,p),n=Number(row?.value);
  return Number.isFinite(n)?Math.round(n):null;
}
// Draft slots in Original Trade Analysis must come from the historical
// transaction's verified 50/50 completed-week standings, NEVER today's rank.
// A pre-trade archive is displayed as separate, explicitly labelled evidence.
// When neither exists, show unknown rather than inventing a historical slot.
function historicalPickProjectionEvidence(side,p,trade){
 const createdMs=Date.parse(String(trade?.created||''));
 const cutoverMs=Date.parse('2026-09-25T04:00:00.000Z');
 const postCutover=Number.isFinite(createdMs)&&createdMs>=cutoverMs;
 // Sleeper draft metadata independently audited in run 47593302038.
 // Before the board opened we cannot prove when the final order was set.
 const draftStart2025=1750976139501,draftEnd2025=1751416487303;
 const actualSlot=Number(p?.draft_slot);
 if(Number(p?.season)===2025&&Number.isFinite(createdMs)&&createdMs>=draftStart2025&&createdMs<=draftEnd2025&&
   String(p?.draft_id)==='1180251688940855297'&&Number.isInteger(actualSlot)&&actualSlot>=1&&actualSlot<=32&&
   /verified audit 47593302038/.test(String(p?.draft_result_source||''))&&!String(p?.settlement_status||'').startsWith('post_draft_'))
  return{slot:actualSlot,source:'verified-draft-in-progress-2025'};
 const owner=Number(p?.original_roster_id);
 const ranking=trade?.ranking_at_trade;
 const rankCandidate=ranking?.slots?.[String(owner)],rank=Number(rankCandidate);
 const standingsWeek=Number(ranking?.standings_week),tradeWeek=Number(trade?.week);
 const validRanking=postCutover&&rankCandidate!=null&&Number.isInteger(rank)&&rank>=1&&rank<=32&&
   ranking?.method==='50% record rank + 50% points-for rank'&&
   Number(ranking?.season)===Number(trade?.season)&&
   Number.isInteger(standingsWeek)&&standingsWeek>=1&&
   Number.isInteger(tradeWeek)&&standingsWeek<=tradeWeek-1;
 if(validRanking)return{slot:rank,source:'verified-completed-week-5050',standingsWeek};
 const hist=historicalPickSnapshotRow(side,p),candidate=hist?.projected_slot,n=Number(candidate);
 const archivedMs=Date.parse(String(trade?.trade_snapshot_t||''));
 if(candidate!=null&&Number.isInteger(n)&&n>=1&&n<=32&&
    Number.isFinite(createdMs)&&Number.isFinite(archivedMs)&&archivedMs<=createdMs)
  return{slot:n,source:'archived-before-trade',snapshotT:trade.trade_snapshot_t};
 return{slot:null,source:'unavailable'};
}
function historicalPickProjectedSlot(side,p,trade){
 return historicalPickProjectionEvidence(side,p,trade).slot;
}
function originalPickProjectionText(round,slot,source){
 const label=projectedPickSlotText(round,slot);
 if(!label)return'Historical projected slot unavailable';
 if(source==='verified-completed-week-5050')return label+' at trade (verified 50/50)';
 if(source==='archived-before-trade')return label+' • recorded before trade';
 if(source==='verified-draft-in-progress-2025')return label+' • verified draft order at trade';
 return'Historical projected slot unavailable';
}
function historicalPlayerValue(side,id){
  const row=(side?.then_players||[]).find(x=>String(x?.id)===String(id)),n=Number(row?.value);return Number.isFinite(n)?Math.round(n):null
}
function historicalDraftSlotLabel(p){
  const season=Number(p?.season),round=Number(p?.round),slot=Number(p?.draft_slot);
  if(!Number.isFinite(season)||!Number.isFinite(round)||!Number.isFinite(slot)||slot<1)return null;
  return`${season} ${round}.${String(slot).padStart(2,'0')}`
}
function historicalPickOwnershipLabel(p,trade){
  const original=p?.original_roster_id?historicalTradeTeamName(trade,p.original_roster_id):'Unknown original team';
  return `Original pick: ${original}`
}
function historicalPickSelectionLabel(p){
  const roster=String(p?.drafted_by_roster_id||'').trim();
  if(!roster)return 'Drafting team unverified';
  const name=String(p?.drafted_by_team_name||'').trim();
  return `Drafted by ${name||`Roster ${roster}`}`;
}
function historicalPickOutcomeLabel(p){
  const selection=historicalPickSelectionLabel(p),receiver=String(p?.received_by_roster_id||''),drafter=String(p?.drafted_by_roster_id||'');
  const label=receiver&&drafter&&receiver!==drafter?`${selection} • Different from pick recipient`:selection;
  if(p?.settlement_status==='post_draft_no_player_transfer')return `${label} • No player transfer in this trade`;
  if(p?.settlement_status==='post_draft_player_transferred_separately')return `${label} • Player transfer recorded separately`;
  return label;
}
function tradePickLabel(p,trade){
  const original=p.original_roster_id?historicalTradeTeamName(trade,p.original_roster_id):'Unknown original team';
  const slotLabel=historicalDraftSlotLabel(p),used=p.drafted_player_id?` → selected ${esc(playerName(p.drafted_player_id))}${slotLabel?` at ${esc(slotLabel)}`:''} • ${esc(historicalPickOutcomeLabel(p))}`:'';
  return`${esc(p.season)} Round ${esc(p.round)} • original: ${esc(original)}${used}`;
}
function sideValueModel(side,trade){
  const atTradeItems=[],currentItems=[];let atTradeComplete=true,currentComplete=true;
  for(const id of side.player_ids||[]){
    const hist=historicalPlayerValue(side,id),asset=tradePlayerAsset(id,side.roster_id),now=currentEvaluatorValue(asset);
    if(hist==null)atTradeComplete=false;if(now==null)currentComplete=false;
    atTradeItems.push({label:playerName(id),meta:currentTradePlayerMeta(id),kind:'player',value:hist});
    currentItems.push({label:playerName(id),meta:currentTradePlayerMeta(id),kind:'player',value:now});
  }
  for(const p of side.picks||[]){
    const pickAsset=tradePickAsset(p,side.roster_id),recorded=historicalPickValue(side,p),evidence=historicalPickProjectionEvidence(side,p,trade);
    if(pickAsset){if(recorded!=null)pickAsset.historyRecordedValue=recorded;pickAsset.historyProjectedSlot=evidence.slot;pickAsset.historyProjectionSource=evidence.source;}
    const then=Number(p.season)===2025?originalHistoricalPickValue(pickAsset,trade):recorded??retroactiveTradeHistoryPickValue(pickAsset,trade);
    if(then==null)atTradeComplete=false;
    const ownership=historicalPickOwnershipLabel(p,trade),slotLabel=historicalDraftSlotLabel(p),projection=historicalPickProjectionEvidence(side,p,trade),projectedAtTradeText=originalPickProjectionText(p.round,projection.slot,projection.source);
    atTradeItems.push({label:`Draft pick: ${p.season} R${p.round}`,meta:`${projectedAtTradeText} • ${ownership}${Number(p.season)===2025?' • '+historical2025PickNote(pickAsset):''}`,kind:'pick',value:then});
    if(p.drafted_player_id){
      const drafted=tradePlayerAsset(p.drafted_player_id,side.roster_id),now=String(p.settlement_status||'').startsWith('post_draft_')?null:currentEvaluatorValue(drafted);if(now==null)currentComplete=false;
      currentItems.push({label:playerName(p.drafted_player_id),meta:`From ${slotLabel||`${p.season} R${p.round}`} • ${ownership} • ${historicalPickOutcomeLabel(p)}`,kind:'drafted-player',value:now});
    }else{
      const now=currentEvaluatorValue(pickAsset);if(now==null)currentComplete=false;
      currentItems.push({label:`Draft pick: ${p.season} R${p.round}`,meta:ownership,kind:'pick',value:now});
    }
  }
  const sum=items=>items.reduce((n,x)=>n+(Number(x.value)||0),0);
  return{atTradeItems,currentItems,atTradeTotal:atTradeComplete?sum(atTradeItems):null,currentTotal:currentComplete?sum(currentItems):null,atTradeComplete,currentComplete};
}
function tradeOutcomeAssets(side){
  const out=(side.player_ids||[]).map(id=>tradePlayerAsset(id,side.roster_id));
  for(const p of side.picks||[]){if(p.drafted_player_id&&!String(p.settlement_status||'').startsWith('post_draft_'))out.push(tradePlayerAsset(p.drafted_player_id,side.roster_id));else{const pick=tradePickAsset(p,side.roster_id);if(pick)out.push(pick)}}
  return out;
}
function tradeOriginalAssets(side,trade){
  const out=(side?.player_ids||[]).map(id=>tradePlayerAsset(id,side.roster_id));
  for(const p of side?.picks||[]){const pick=tradePickAsset(p,side.roster_id);if(pick){const recorded=historicalPickValue(side,p),projection=historicalPickProjectionEvidence(side,p,trade);if(recorded!=null)pick.historyRecordedValue=recorded;if(projection.slot)pick.historyProjectedSlot=projection.slot;pick.historyProjectionSource=projection.source;out.push(pick)}}
  return out;
}
function tradeEvaluatorAnalysis(trade){
  if((trade.roster_ids||[]).length!==2||!Array.isArray(trade.sides)||trade.sides.length!==2)return{available:false,reason:'The current Trade Evaluator supports two-team trades only; no grade is inferred for a multi-team trade.'};
  if(typeof window.tradeValueNormalizationV130?.canonicalValue!=='function')return{available:false,reason:'Current Trade Evaluator value runtime is not available yet.'};
  try{
    const sideA=trade.sides[0],sideB=trade.sides[1],a=Number(sideA.roster_id),b=Number(sideB.roster_id),aReceived=tradeOriginalAssets(sideA,trade),bReceived=tradeOriginalAssets(sideB,trade);
    if(!a||!b)return{available:false,reason:'Sleeper roster IDs are incomplete for this trade.'};
    const missing=[...aReceived,...bReceived].some(x=>tradeHistoryEvaluatorValue(x,trade)==null);
    const histA=historicalTradeTeamName(trade,a),histB=historicalTradeTeamName(trade,b);
    if(missing)return{available:true,incomplete:true,score:null,label:'Historical value unavailable',teamA:a,teamB:b,teamAName:histA,teamBName:histB,aReceived,bReceived,f:null};
    const f=tradeHistoryFair(bReceived,aReceived,trade),score=Math.max(1,Math.min(100,Number(f?.score)||1)),label=f?.rejected?'Fleeced!':String(f?.status||'Trade');
    return{available:true,incomplete:false,score,label,teamA:a,teamB:b,teamAName:histA,teamBName:histB,aReceived,bReceived,f};
  }catch(e){return{available:false,reason:`Current Trade Evaluator could not analyze this historical package: ${String(e?.message||e)}`}}
}
function tradeHistoryAdjustedOriginalSummary(trade){
  const a=tradeEvaluatorAnalysis(trade);
  if(!a?.available||a?.incomplete||!a?.f)return null;
  const f=a.f,sideA=Number(f.bEffective),sideB=Number(f.aEffective),aRaw=Number(f.bRaw),bRaw=Number(f.aRaw);
  if(![sideA,sideB,aRaw,bRaw].every(Number.isFinite))return null;
  return{
    a:sideA,b:sideB,edge:Math.abs(sideA-sideB),signedEdge:sideA-sideB,winner:sideA>=sideB?0:1,
    aRaw,bRaw,aAdjustment:Number(f.bAdj)||0,bAdjustment:Number(f.aAdj)||0,
    totalRawValueExchanged:aRaw+bRaw,score:Number(a.score)||0,label:String(a.label||'Trade')
  };
}
window.tradeHistoryAdjustedOriginalV505=tradeHistoryAdjustedOriginalSummary;
function tradeItemRows(items){
  return items.map(x=>`<div class="vh-driver-row"><div><b>${esc(x.label)}</b>${x.meta?`<small>${esc(x.meta)}</small>`:''}</div><div>${x.value==null?'—':fmt(x.value)}</div></div>`).join('')||'<div class="vh-empty">No assets.</div>'
}
function tradeHindsightAssets(side){
  const out=(side?.player_ids||[]).map(id=>tradePlayerAsset(id,side.roster_id));
  for(const p of side?.picks||[]){
    if(p?.drafted_player_id){
      const a=tradePlayerAsset(p.drafted_player_id,side.roster_id);
      a.hindsightFromPick={season:Number(p.season)||null,round:Number(p.round)||null,original_roster_id:Number(p.original_roster_id)||null,draft_slot:Number(p.draft_slot)||null,pick_no:Number(p.pick_no)||null,drafted_by_roster_id:p.drafted_by_roster_id||null,drafted_by_team_name:p.drafted_by_team_name||null,received_by_roster_id:p.received_by_roster_id||null,settlement_status:p.settlement_status||null};
      out.push(a);
    }else{
      const a=tradePickAsset(p,side.roster_id);if(a)out.push(a);
    }
  }
  return out;
}
function completedHistoricalPick(asset){
  const nearest=activeNearestDraftYear(),season=Number(asset?.season);
  return asset?.type==='pick'&&Number.isFinite(nearest)&&Number.isFinite(season)&&season<nearest;
}
function hindsightValue(asset,trade){
  if(!asset||String(asset.hindsightFromPick?.settlement_status||'').startsWith('post_draft_')||String(asset.historyPick?.settlement_status||'').startsWith('post_draft_'))return null;
  if(asset.type==='pick'&&completedHistoricalPick(asset))return retroactiveTradeHistoryPickValue(asset,trade);
  return currentEvaluatorValue(asset);
}
function tradeResultScoreboard(teamA,totalA,teamB,totalB,score,label){
  const a=Number(totalA)||0,b=Number(totalB)||0,edge=Math.abs(a-b),aWin=a>b,bWin=b>a;
  return`<div class="vh-result-board"><div class="vh-result-team ${aWin?'winner':''}"><b>${esc(teamA)}</b><strong>${fmt(a)}</strong><small>${aWin?'Winner • trade-adjusted total':'Trade-adjusted total'}</small></div><div class="vh-result-vs"><span>Fairness rating</span><strong>${Math.round(Number(score)||0)}/100 • ${esc(label||'Trade')}</strong><em>Adjusted value difference • ${fmt(edge)}</em></div><div class="vh-result-team ${bWin?'winner':''}"><b>${esc(teamB)}</b><strong>${fmt(b)}</strong><small>${bWin?'Winner • trade-adjusted total':'Trade-adjusted total'}</small></div></div>`;
}
function hindsightAssetRow(asset,trade){
  const value=hindsightValue(asset,trade),label=asset?.type==='pick'?(asset.name||`${asset.season} R${asset.round}`):playerName(asset?.id);
  let meta='';
  if(asset?.hindsightFromPick){
    const p=asset.hindsightFromPick,original=p.original_roster_id?historicalTradeTeamName(trade,p.original_roster_id):'Unknown original team';
    const slotLabel=historicalDraftSlotLabel(p);
    meta=`${currentTradePlayerMeta(asset.id)} • from ${slotLabel||`${p.season} R${p.round}`} • original: ${original} • ${historicalPickOutcomeLabel(p)}`;
  }else if(asset?.type==='pick'){
    const projectedNow=projectedPickSlotText(asset.round,currentPickProjectionSlot(asset),'now');
    meta=`Draft pick${projectedNow?` • ${projectedNow}`:''} • original: ${historicalTradeTeamName(trade,asset.original_owner)}`;
  }else meta=currentTradePlayerMeta(asset?.id);
  return`<div class="vh-eval-asset"><div><b>${esc(label)}</b><small>${esc(meta)}</small></div><strong>${value==null?'N/A':fmt(value)}</strong></div>`;
}
function hindsightSide(title,assets,raw,adj,effective,trade){
  return`<div class="vh-eval-side"><div class="vh-eval-side-title">${esc(title)}</div>${assets.map(a=>hindsightAssetRow(a,trade)).join('')||'<div class="vh-empty">No current outcome assets</div>'}<div class="vh-eval-totals"><div class="vh-eval-total"><span>Raw asset total</span><b>${fmt(raw)}</b></div>${Number(adj)>0?`<div class="vh-eval-total adjust"><span>Value adjustment</span><b>+${fmt(adj)}</b></div><div class="vh-eval-total effective"><span>Trade-adjusted total</span><b>${fmt(effective)}</b></div>`:''}</div></div>`;
}
function hindsightAnalysis(trade){
  if((trade?.roster_ids||[]).length!==2||!Array.isArray(trade?.sides)||trade.sides.length!==2)return{available:false,reason:'Hindsight is available for two-team trades.'};
  if(typeof window.tradeValueNormalizationV130?.canonicalValue!=='function')return{available:false,reason:'Current evaluator runtime is not available yet.'};
  try{
    const sideA=trade.sides[0],sideB=trade.sides[1],aAssets=tradeHindsightAssets(sideA),bAssets=tradeHindsightAssets(sideB);
    const uncertain=[...aAssets,...bAssets].find(x=>String(x.hindsightFromPick?.settlement_status||'').startsWith('post_draft_'));
    if(uncertain){const p=uncertain.hindsightFromPick;return{available:false,reason:`${playerName(uncertain.id)} at ${historicalDraftSlotLabel(p)} • ${historicalPickOutcomeLabel(p)}. The transferred pick had already been used; no current pick outcome value is assigned.`}}
    if([...aAssets,...bAssets].some(x=>hindsightValue(x,trade)==null))return{available:false,reason:'At least one current outcome asset is unavailable to the evaluator.'};
    const f=hindsightFair(bAssets,aAssets,trade),score=Math.max(1,Math.min(100,Number(f?.score)||1)),label=f?.rejected?'Fleeced!':String(f?.status||'Trade');
    return{available:true,score,label,aAssets,bAssets,f,teamAName:historicalTradeTeamName(trade,sideA.roster_id),teamBName:historicalTradeTeamName(trade,sideB.roster_id)};
  }catch(e){return{available:false,reason:'Current outcome could not be evaluated.'}}
}
function tradeHistoryAdjustedHindsightSummary(trade){
  const h=hindsightAnalysis(trade);if(!h?.available||!h?.f)return null;
  const f=h.f,sideA=trade?.sides?.[0],sideB=trade?.sides?.[1],a=Number(f.bEffective),b=Number(f.aEffective);
  if(!Number.isFinite(a)||!Number.isFinite(b))return null;
  let playerValueExchanged=0;
  for(const side of trade.sides||[])for(const id of side?.player_ids||[]){
    const v=currentEvaluatorValue(tradePlayerAsset(id,side.roster_id));
    if(Number.isFinite(Number(v)))playerValueExchanged+=Math.max(0,Number(v));
  }
  return{
    a,b,edge:Math.abs(a-b),signedEdge:a-b,winner:a>=b?0:1,
    aRaw:Number(f.bRaw)||0,bRaw:Number(f.aRaw)||0,
    aAdjustment:Number(f.bAdj)||0,bAdjustment:Number(f.aAdj)||0,
    totalRawValueExchanged:(Number(f.aRaw)||0)+(Number(f.bRaw)||0),
    playerValueExchanged:Math.round(playerValueExchanged),
    score:Number(h.score)||0,label:h.label||'Trade'
  };
}
window.tradeHistoryAdjustedHindsightV477=tradeHistoryAdjustedHindsightSummary;
function hindsightSection(trade){
  const h=hindsightAnalysis(trade);
  if(!h.available)return`<div class="vh-hindsight"><div class="vh-hindsight-head"><div><h4>Hindsight</h4><div class="vh-sub">How the trade's current outcome pieces compare today.</div></div></div><div class="vh-empty">${esc(h.reason)}</div></div>`;
  const f=h.f,edge=Number(f?.edgeEffective)||0;
  return`<div class="vh-hindsight"><div class="vh-hindsight-head"><div><h4>Hindsight</h4><div class="vh-sub">Looking back on trades with today's current value.</div></div></div>${tradeResultScoreboard(h.teamAName,f.bEffective,h.teamBName,f.aEffective,h.score,h.label)}<div class="vh-eval-scale"><span>0</span><div class="vh-eval-scorebar" aria-label="Hindsight score ${Math.round(h.score)} out of 100"><i style="width:${h.score}%"></i></div><span>100</span></div><div class="vh-detail-caption">Current outcome detail</div><div class="vh-eval-grid">${hindsightSide(`${h.teamAName}`,h.aAssets,f.bRaw,f.bAdj,f.bEffective,trade)}${hindsightSide(`${h.teamBName}`,h.bAssets,f.aRaw,f.aAdj,f.aEffective,trade)}</div><div class="vh-trade-summary3"><div><small>Raw difference</small><b>${signed(Number(f.edgeRaw)||0)}</b></div><div><small>Value adjustment</small><b>${Math.max(Number(f.aAdj)||0,Number(f.bAdj)||0)>0?'+'+fmt(Math.max(Number(f.aAdj)||0,Number(f.bAdj)||0)):'0'}</b></div><div><small>Adjusted difference</small><b class="${deltaClass(edge)}">${signed(edge)}</b></div></div></div>`;
}
function tradeValuePresentation(trade){
  return hindsightSection(trade)
}
function historicalValueComparisonSection(trade){
  return`<div class="vh-card vh-history-section"><div class="vh-history-compare-title">Historical value comparison</div><div class="vh-breakdown-sides">${(trade.sides||[]).map(side=>{const m=sideValueModel(side,trade),delta=m.atTradeTotal!=null&&m.currentTotal!=null?m.currentTotal-m.atTradeTotal:null;return`<div class="vh-breakdown-side"><h4>${esc(historicalTradeTeamName(trade,side.roster_id))}</h4><div class="vh-time-columns"><div class="vh-time-column"><div class="vh-time-label">At time of trade</div>${tradeItemRows(m.atTradeItems)}</div><div class="vh-time-column"><div class="vh-time-label">Current outcome</div>${tradeItemRows(m.currentItems)}</div></div><div class="vh-trade-summary3"><div><small>Value at trade</small><b>${m.atTradeTotal==null?'—':fmt(m.atTradeTotal)}</b></div><div><small>Current value</small><b>${m.currentTotal==null?'—':fmt(m.currentTotal)}</b></div><div><small>Change</small><b class="${delta==null?'vh-neutral':deltaClass(delta)}">${delta==null?'—':signed(delta)}</b></div></div>${m.atTradeComplete?'':`<div class="vh-trade-note">Historical player value is unavailable for part of this package because the trade predates reliable stored Value History or a player is missing from that snapshot. No value was guessed.</div>`}</div>`}).join('')}</div></div>`
}

function evaluatorAssetRow(asset,trade){
  const value=tradeHistoryEvaluatorValue(asset,trade),label=asset?.type==='pick'?(asset.name||`${asset.season} R${asset.round}`):playerName(asset?.id);
  let meta='';
  if(asset?.type==='pick'){
    const original=historicalTradeTeamName(trade,asset.original_owner),slotLabel=historicalDraftSlotLabel({season:asset.season,round:asset.round,draft_slot:asset.historyPick?.draft_slot}),used=asset.historyPick?.drafted_player_id?` • selected ${playerName(asset.historyPick.drafted_player_id)}${slotLabel?` at ${slotLabel}`:''} • ${historicalPickOutcomeLabel(asset.historyPick)}`:'',projectedAtTrade=originalPickProjectionText(asset.round,asset.historyProjectedSlot,asset.historyProjectionSource);
    meta=`Draft pick • ${projectedAtTrade} • original: ${original}${used}${Number(asset.season)===2025?' • '+historical2025PickNote(asset):''}`;
  }else meta=currentTradePlayerMeta(asset?.id);
  return`<div class="vh-eval-asset"><div><b>${esc(label)}</b><small>${esc(meta)}</small></div><strong>${value==null?'—':fmt(value)}</strong></div>`
}
function evaluatorSide(title,assets,raw,adj,effective,trade){
  return`<div class="vh-eval-side"><div class="vh-eval-side-title">${esc(title)}</div>${assets.map(a=>evaluatorAssetRow(a,trade)).join('')||'<div class="vh-empty">No assets</div>'}<div class="vh-eval-totals"><div class="vh-eval-total"><span>Raw asset total</span><b>${fmt(raw)}</b></div>${Number(adj)>0?`<div class="vh-eval-total adjust"><span>Value adjustment</span><b>+${fmt(adj)}</b></div><div class="vh-eval-total effective"><span>Trade-adjusted total</span><b>${fmt(effective)}</b></div>`:''}</div></div>`
}
function tradeEvaluatorSection(trade){
  const a=tradeEvaluatorAnalysis(trade);
  if(!a.available)return`<div class="vh-card vh-history-section"><div class="vh-card-head"><div><h3 class="vh-original-title">Original Trade Analysis</h3><div class="vh-sub">Current evaluator calculation, read-only.</div></div></div><div class="vh-empty">${esc(a.reason)}</div></div>`;
  if(a.incomplete){
    return`<div class="vh-card vh-history-section"><div class="vh-eval-head"><div><h3 class="vh-original-title">Original Trade Analysis</h3><div class="vh-sub">The original trade package using the historical values available from when the trade occurred. N/A means this trade occurred before reliable Trade History player values were established, so no historical player value is guessed.</div></div></div><div class="vh-result-board"><div class="vh-result-team"><b>${esc(a.teamAName)}</b><strong>N/A</strong><small>Trade-adjusted total</small></div><div class="vh-result-vs"><span>Original result</span><strong>N/A</strong><em>Historical value unavailable</em></div><div class="vh-result-team"><b>${esc(a.teamBName)}</b><strong>N/A</strong><small>Trade-adjusted total</small></div></div><div class="vh-detail-caption">Original trade detail</div><div class="vh-eval-grid">${evaluatorSide(`${a.teamAName}`,a.aReceived,0,0,0,trade)}${evaluatorSide(`${a.teamBName}`,a.bReceived,0,0,0,trade)}</div><div class="vh-trade-note">N/A indicates that the historical player value is unavailable. These trades occurred before Trade History was established, so no historical player value is guessed or replaced with today's value.</div></div>`;
  }
  const f=a.f,edge=Number(f?.edgeEffective)||0;
  return`<div class="vh-card vh-history-section"><div class="vh-eval-head"><div><h3 class="vh-original-title">Original Trade Analysis</h3><div class="vh-sub">The original trade package evaluated with the Trade History valuation context that applied when the trade occurred. Current/future Trade Evaluator and draft-pick logic are not modified.</div></div></div>${tradeResultScoreboard(a.teamAName,f.bEffective,a.teamBName,f.aEffective,a.score,a.label)}<div class="vh-eval-scale"><span>0</span><div class="vh-eval-scorebar" aria-label="Trade Evaluator score ${Math.round(a.score)} out of 100"><i style="width:${a.score}%"></i></div><span>100</span></div><div class="vh-detail-caption">Original trade detail</div><div class="vh-eval-grid">${evaluatorSide(`${a.teamAName}`,a.aReceived,f.bRaw,f.bAdj,f.bEffective,trade)}${evaluatorSide(`${a.teamBName}`,a.bReceived,f.aRaw,f.aAdj,f.aEffective,trade)}</div><div class="vh-trade-summary3"><div><small>Raw difference</small><b>${signed(Number(f.edgeRaw)||0)}</b></div><div><small>Value adjustment</small><b>${Math.max(Number(f.aAdj)||0,Number(f.bAdj)||0)>0?'+'+fmt(Math.max(Number(f.aAdj)||0,Number(f.bAdj)||0)):'0'}</b></div><div><small>Adjusted difference</small><b class="${deltaClass(edge)}">${signed(edge)}</b></div></div></div>`
}
function tradeStateKey(trade){return String(trade?.id||trade?.transaction_id||`${trade?.created||'unknown'}:${(trade?.roster_ids||[]).join('-')}`)}
function compactTradeAssetLabel(p,trade){
  if(p?.player_id||p?.id)return esc(playerName(p.player_id||p.id));
  if(p?.season&&p?.round)return `${esc(p.season)} R${esc(p.round)}`;
  return 'Asset';
}
function compactTradePlayerMeta(id){
  return currentTradePlayerMeta(id)
}
function compactTradeSide(side,trade){
  const assets=[];
  for(const id of side?.player_ids||[])assets.push(`<span class="vh-compact-asset"><b>${esc(playerName(id))}</b><small>${esc(compactTradePlayerMeta(id))}</small></span>`);
  for(const p of side?.picks||[]){const projection=historicalPickProjectionEvidence(side,p,trade);assets.push(`<span class="vh-compact-asset"><b>${esc(p.season)} R${esc(p.round)}${p?.drafted_player_id?` → ${esc(playerName(p.drafted_player_id))}`:''}</b><small>${esc(originalPickProjectionText(p.round,projection.slot,projection.source))}${p?.drafted_player_id?` • ${esc(historicalDraftSlotLabel(p)||'')} • ${esc(historicalPickOutcomeLabel(p))}`:''}</small></span>`)}
  return`<div class="vh-compact-side"><div class="vh-compact-header"><b>${esc(historicalTradeTeamName(trade,side?.roster_id))}</b><small class="vh-receives-label">Receives</small></div><div class="vh-compact-assets">${assets.join('')||'<span class="vh-compact-asset">No assets</span>'}</div></div>`
}
// H02a: shared responsive, lazy historical lineage panel.
function butterflyPanel(kind,id){
 return /^[0-9]{1,32}$/.test(String(id))?`<details class="vh-card" data-vh-butterfly-kind="${kind}" data-vh-butterfly-id="${esc(id)}"><summary>Butterfly Effect</summary><div data-vh-butterfly-body aria-live="polite"></div></details>`:'';
}
function butterflyAssetLabel(asset){
 const a=String(asset||'');return a.startsWith('pick:')?'Draft pick '+a.slice(5).split('|').join(' / '):playerName(a);
}
function butterflyTradeMarkup(view){
 const timeline=nodes=>nodes.map(n=>`<div class="vh-feed-row" style="display:block;overflow-wrap:anywhere"><b>${esc(butterflyAssetLabel(n.asset))}</b> · Generation ${esc(n.generation)} · ${esc(n.season)} · ${esc(dateShort(n.at))}<div class="tiny muted">Last recorded status: ${esc(n.status)}${n.provisional?' · Provisional':''}</div></div>`).join('')||'<div class="vh-sub">No recorded descendants.</div>';
 return '<div class="vh-sub">Partial historical lineage. Current ownership, net value and starter production are not established.</div>'+view.sides.map(side=>`<section><h4>${esc(teamName(side.rosterId))}</h4><div class="vh-sub">Surrendered: ${esc(side.surrendered.map(butterflyAssetLabel).join(', '))}</div><h4>Recorded lineage</h4>${timeline(side.timeline)}${side.provisional?.timeline.some(n=>n.provisional)?'<h4>Provisional draft lineage (not additional assets)</h4>'+timeline(side.provisional.timeline.filter(n=>n.provisional)):''}<div class="vh-sub">Net starter points: unavailable · Outcome: unresolved</div></section>`).join('');
}
document.addEventListener('toggle',async e=>{
 const panel=e.target;if(!panel.matches?.('details[data-vh-butterfly-kind]')||!panel.open||panel.dataset.loaded)return;
 const body=panel.querySelector('[data-vh-butterfly-body]');if(!body)return;
 panel.dataset.loaded='pending';body.textContent='Loading historical lineage…';
 try{
  const kind=panel.dataset.vhButterflyKind,id=panel.dataset.vhButterflyId;
  const response=await fetch('/.netlify/functions/butterfly-history?'+kind+'='+encodeURIComponent(id),{cache:'no-store'});
  if(response.status===404){body.textContent='Not covered by the pinned historical archive.';panel.dataset.loaded='yes';return;}
  if(!response.ok)throw Error('Unavailable');
  const view=await response.json();
  body.innerHTML=kind==='trade'?butterflyTradeMarkup(view):view.transactions.map(t=>`<div class="vh-sub">${esc(dateShort(t.at))}</div>${butterflyPanel('trade',t.transactionId)}`).join('')||'<div class="vh-sub">No recorded trade lineage in the pinned archive.</div>';
  panel.dataset.loaded='yes';
 }catch{body.textContent='Historical lineage unavailable. Close and reopen to retry.';delete panel.dataset.loaded;}
},true);
function tradeCard(trade){
  const key=tradeStateKey(trade),open=tradeDetailState.get(key)||{hindsight:false,original:false},anyOpen=open.hindsight||open.original;
  const names=(trade.roster_ids||[]).map(id=>esc(historicalTradeTeamName(trade,id))).join(' ↔ ');
  return`<div class="vh-trade-card ${anyOpen?'vh-trade-expanded':'vh-trade-collapsed'}" data-vh-trade-card-id="${esc(key)}"><div class="vh-trade-head"><div><h4><span class="vh-trade-date">${esc(dateTime(trade.created))}</span> • ${esc(String(trade.season||''))} Trade</h4><div class="vh-sub">${names}</div></div>${trade.trade_snapshot_t?`<small>Historical snapshot: ${esc(dateTime(trade.trade_snapshot_t))}</small>`:''}</div><div class="vh-compact-trade">${(trade.sides||[]).map(side=>compactTradeSide(side,trade)).join('')}</div><div class="vh-trade-toggle-row"><button type="button" class="${open.hindsight?'vh-trade-toggle-active':'secondary'} small vh-trade-toggle" data-vh-trade-toggle="hindsight" data-vh-trade-id="${esc(key)}" aria-expanded="${open.hindsight?'true':'false'}">Hindsight</button><button type="button" class="${open.original?'vh-trade-toggle-active':'secondary'} small vh-trade-toggle" data-vh-trade-toggle="original" data-vh-trade-id="${esc(key)}" aria-expanded="${open.original?'true':'false'}">Original Trade Analysis</button></div>${open.hindsight?tradeValuePresentation(trade):''}${open.original?tradeEvaluatorSection(trade):''}${anyOpen?historicalValueComparisonSection(trade):''}${butterflyPanel('trade',trade.transaction_id||trade.id)}</div>`
}
function refreshTradeHistoryCurrentValuesV533(){
  // Hindsight and the historical-comparison 'Current value' column derive
  // from the current evaluator, not from current_players in archived API data.
  // Preserve the trade payload and original trade-time valuation unchanged.
  const panel=document.getElementById('tradeHistory');
  if(!tradeHistoryCache?.trades||!panel||panel.hidden)return false;
  renderTradeHistory();
  return true;
}
window.refreshTradeHistoryCurrentValuesV533=refreshTradeHistoryCurrentValuesV533;
window.addEventListener('fll:valuation-refreshed',refreshTradeHistoryCurrentValuesV533);
function initTradeHistoryUI(){if(!tradeHistoryCache)loadTradeHistory();else renderTradeHistory()}
window.openValueHistoryTeamV458=function(id,showLeagueComparison=false){
 const btn=document.querySelector('.tabs button[data-tab="valueHistory"]');btn?.click();currentView='team';trackedTeamId=String(id||'');syncSubnav();
 const target=trackedTeamId,isCurrent=()=>!document.getElementById('valueHistory')?.hidden&&currentView==='team'&&trackedTeamId===target;
 const go=()=>{if(!isCurrent())return;renderTrackMyTeam();if(trackedTeamId){loadTrackedTeam();if(showLeagueComparison){let n=0,t=setInterval(()=>{if(!isCurrent()){clearInterval(t);return}n++;if(document.querySelector('[data-vh-team-net-all]')){clearInterval(t);openTeamNetModal()}else if(n>40)clearInterval(t)},100)}}};
 setTimeout(go,80);
};
window.primeTradeHistoryCacheV515=primeTradeHistoryCache;
window.openTradeHistoryTeamV455=function(id){
  tradeTeamFilter=String(id||'');tradeYearFilter='';tradeMonthFilter='';
  const show=()=>{if(document.getElementById('tradeHistory')?.hidden)return;renderTradeHistory();requestAnimationFrame(()=>{if(document.getElementById('tradeHistory')?.hidden)return;const sel=document.querySelector('#tradeHistory [data-vh-trade-team]');if(sel)sel.value=tradeTeamFilter;const box=document.getElementById('tradeHistoryContent');if(box){const top=Math.max(0,window.scrollY+box.getBoundingClientRect().top-110);window.scrollTo({top,behavior:'auto'})}})};
  if(!tradeHistoryCache)tradeHistoryFetch().then(show).catch(()=>{});else show();
};
window.openTradeHistoryTradeV452=function(id){
  const key=String(id||'');if(!key)return;
  tradeTeamFilter='';tradeYearFilter='';tradeMonthFilter='';
  const show=()=>{if(document.getElementById('tradeHistory')?.hidden)return;const trade=(tradeHistoryCache?.trades||[]).find(t=>tradeStateKey(t)===key||String(t?.id||t?.transaction_id||'')===key);if(!trade)return;const k=tradeStateKey(trade);tradeDetailState.set(k,{hindsight:true,original:false});renderTradeHistory();requestAnimationFrame(()=>{if(document.getElementById('tradeHistory')?.hidden)return;const el=[...document.querySelectorAll('[data-vh-trade-card-id]')].find(x=>x.dataset.vhTradeCardId===k);if(!el)return;const top=Math.max(0,window.scrollY+el.getBoundingClientRect().top-110);window.scrollTo({top,behavior:'auto'});el.classList.add('vh-trade-focus');setTimeout(()=>el.classList.remove('vh-trade-focus'),2200)})};
  if(!tradeHistoryCache)tradeHistoryFetch().then(show).catch(()=>{});else show();
};
function renderTradeHistory(){
  const box=document.getElementById('tradeHistoryContent');if(!box)return;
  const data=tradeHistoryCache;if(!data?.trades){box.innerHTML='<div class="vh-card"><div class="vh-empty">Loading completed trades…</div></div>';return}
  const ids=leagueTeamIds(),all=data.trades||[];
  const yearOf=t=>{const d=new Date(t?.created||0);return Number.isFinite(d.getTime())?String(d.getFullYear()):String(t?.season||'')};
  const monthOfTrade=t=>{const d=new Date(t?.created||0);return Number.isFinite(d.getTime())?String(d.getMonth()+1).padStart(2,'0'):''};
  const years=[...new Set(all.map(yearOf).filter(Boolean))].sort((a,b)=>Number(b)-Number(a));
  const months=[['01','January'],['02','February'],['03','March'],['04','April'],['05','May'],['06','June'],['07','July'],['08','August'],['09','September'],['10','October'],['11','November'],['12','December']];
  const filtered=all.filter(t=>{
    if(tradeTeamFilter&&!(t.roster_ids||[]).map(String).includes(String(tradeTeamFilter)))return false;
    if(tradeYearFilter&&yearOf(t)!==String(tradeYearFilter))return false;
    if(tradeMonthFilter&&monthOfTrade(t)!==String(tradeMonthFilter))return false;
    return true;
  });
  const feed=data.live_trade_feed||{},feedState=String(feed.state||'');
  const failedWeeks=Array.isArray(feed.failed_weeks)?feed.failed_weeks.filter(Number.isInteger):[];
  const feedWarning=feedState==='partial'?
    'Live Sleeper trades are temporarily incomplete for week'+(failedWeeks.length===1?' ':'s ')+failedWeeks.join(', ')+'. Some recent trades may be missing.':
    feedState==='unavailable'?'Live Sleeper trade updates are unavailable. Showing previously verified trades.':'';
  box.innerHTML=`<div class="vh-card vh-trade-history-summary"><div class="vh-card-head"><div><h3>Completed Trade History</h3></div></div><div class="vh-team-toolbar vh-trade-filter-toolbar"><label><b>Filter by team</b><select data-vh-trade-team><option value="">All teams</option>${ids.map(id=>`<option value="${esc(id)}" ${String(tradeTeamFilter)===String(id)?'selected':''}>${esc(teamName(id))}</option>`).join('')}</select></label><label><b>Year</b><select data-vh-trade-year><option value="">All years</option>${years.map(y=>`<option value="${esc(y)}" ${String(tradeYearFilter)===String(y)?'selected':''}>${esc(y)}</option>`).join('')}</select></label><label><b>Month</b><select data-vh-trade-month><option value="">All months</option>${months.map(([v,l])=>`<option value="${v}" ${String(tradeMonthFilter)===v?'selected':''}>${l}</option>`).join('')}</select></label><div class="vh-trade-reset-wrap"><span class="vh-trade-reset-spacer" aria-hidden="true"></span><button type="button" class="secondary small vh-trade-reset" data-vh-trade-reset>Reset filters</button></div></div>${feedWarning?'<div class=vh-trade-note role=status>'+esc(feedWarning)+'</div>':''}</div><div class="vh-trade-list">${filtered.map(tradeCard).join('')||'<div class="vh-card"><div class="vh-empty">No completed trades match these filters.</div></div>'}</div>`;
}
async function loadTradeHistory(){
  const box=document.getElementById('tradeHistoryContent');if(!box)return;
  box.innerHTML='<div class="vh-card"><div class="vh-empty">Loading completed trades…</div></div>';
  try{await tradeHistoryFetch();renderTradeHistory()}catch{box.innerHTML='<div class="notice">Completed trade history is temporarily unavailable. Current values, Trade Evaluator, and Trade Finder are unaffected.</div>'}
}
function openTradeHistoryTab(teamId=''){
  if(teamId)tradeTeamFilter=String(teamId);
  const btn=document.querySelector('.tabs button[data-tab="tradeHistory"]');if(!btn)return;
  btn.click();
}
function teamTradeImpactCard(teamId){
  const id=String(teamId),data=tradeHistoryCache,trades=(data?.trades||[]).filter(t=>(t.roster_ids||[]).map(String).includes(id));
  if(!data)return`<div class="vh-card"><div class="vh-card-head"><div><h3>Recent Trade Impact</h3><div class="vh-sub">Completed-trade context is available in the dedicated Trade History tab.</div></div></div><button type="button" class="secondary small" data-vh-open-trade-history data-vh-trade-team="${esc(id)}">Open Trade History</button></div>`;
  const t=trades[0];if(!t)return`<div class="vh-card"><div class="vh-card-head"><div><h3>Recent Trade Impact</h3><div class="vh-sub">No completed Sleeper trades found for this team in the imported history.</div></div></div><button type="button" class="secondary small" data-vh-open-trade-history data-vh-trade-team="${esc(id)}">Open Trade History</button></div>`;
  const side=(t.sides||[]).find(x=>String(x.roster_id)===id),m=side?sideValueModel(side,t):null,delta=m?.atTradeTotal!=null&&m?.currentTotal!=null?m.currentTotal-m.atTradeTotal:null;
  return`<div class="vh-card"><div class="vh-card-head"><div><h3>Recent Trade Impact</h3><div class="vh-sub">Latest completed trade involving ${esc(teamName(id))}: ${esc(dateShort(t.created))}</div></div></div><div class="vh-attribution-summary"><div class="vh-attribution-stat"><small>Value at trade</small><b>${m?.atTradeTotal==null?'—':fmt(m.atTradeTotal)}</b></div><div class="vh-attribution-stat"><small>Current outcome</small><b>${m?.currentTotal==null?'—':fmt(m.currentTotal)}</b></div><div class="vh-attribution-stat"><small>Change</small><b class="${delta==null?'vh-neutral':deltaClass(delta)}">${delta==null?'—':signed(delta)}</b></div></div><button type="button" class="secondary small" data-vh-open-trade-history data-vh-trade-team="${esc(id)}">View full Trade History</button></div>`
}
// Short-lived navigation cache prevents duplicate player-history requests when
// moving between tabs. The server remains authoritative; manual or live value
// refresh invalidates every entry, including requests already in flight.
const PLAYER_HISTORY_NAV_TTL_MS=15000;
const playerHistoryNavCache=new Map(),playerHistoryPending=new Map();
let playerHistoryCacheEpoch=0,playerProfileLoadSequence=0;
function invalidatePlayerHistoryNavCache(){
  playerHistoryCacheEpoch++;
  playerHistoryNavCache.clear();
  playerHistoryPending.clear();
}
async function historyFetch(id,{force=false}={}){
  const key=String(id),now=Date.now(),cached=playerHistoryNavCache.get(key);
  if(!force&&cached&&now-cached.at<PLAYER_HISTORY_NAV_TTL_MS)return cached.data;
  if(!force&&playerHistoryPending.has(key))return playerHistoryPending.get(key);
  const epoch=playerHistoryCacheEpoch;
  const pending=(async()=>{
    let last;
    for(let attempt=0;attempt<2;attempt++){
      try{
        const r=await fetch(`${API}?player_id=${encodeURIComponent(key)}`,{cache:'no-store'});
        if(!r.ok)throw Error('history unavailable');
        const data=await r.json();
        if(epoch===playerHistoryCacheEpoch){
          playerHistoryNavCache.delete(key);
          playerHistoryNavCache.set(key,{at:Date.now(),data});
          if(playerHistoryNavCache.size>24)
            playerHistoryNavCache.delete(playerHistoryNavCache.keys().next().value);
        }
        return data;
      }catch(error){
        last=error;
        if(attempt===0)await new Promise(resolve=>setTimeout(resolve,220));
      }
    }
    throw last||Error('history unavailable');
  })();
  playerHistoryPending.set(key,pending);
  try{return await pending}
  finally{if(playerHistoryPending.get(key)===pending)playerHistoryPending.delete(key)}
}
async function scoringFetch(id,{requireCompleteReadback=false}={}){
  // Canonical finalized-week awards can paint before the slower historical
  // scoring endpoint responds. That partial display is not a full scoring
  // readback: never let its fresh cache timestamp suppress historical wins.
  const key=String(id),completeAt=playerScoringCompleteAt.get(key)||0;
  // Only a successful complete scorer readback (never a fast weekly badge
  // paint) can satisfy another full scoring request. Cap reuse at 30 seconds.
  if(playerScoringCache.has(key)&&Date.now()-(playerScoringCacheAt.get(key)||0)<60000&&
    (!requireCompleteReadback||(completeAt>0&&Date.now()-completeAt<30000)))
    return{player_id:key,scoring_milestones:playerScoringCache.get(key)};
  if(playerScoringPending.has(key))return playerScoringPending.get(key);
  const pending=(async()=>{let last;for(let attempt=0;attempt<2;attempt++){try{const r=await fetch(`${API}?player_scoring=1&player_id=${encodeURIComponent(key)}`,{cache:'no-store'});if(!r.ok)throw Error('scoring milestones unavailable');return await r.json()}catch(e){last=e;if(attempt===0)await new Promise(r=>setTimeout(r,220))}}throw last||Error('scoring milestones unavailable')})();
  playerScoringPending.set(key,pending);try{return await pending}finally{playerScoringPending.delete(key)}
}
function signalTone(state){return['breakout','emerging','surging'].includes(String(state))?'vh-up':['declining','cooling','struggling','struggling-star','declining-veteran'].includes(String(state))?'vh-down':'vh-neutral'}
function signalMomentumLabel(v){return({hot:'Heating up',cold:'Cooling down',steady:'Steady',insufficient:'Building sample'})[String(v||'')]||String(v||'—')}
function signalStateDisplayLabel(v){
  const key=String(v||'').trim(),labels={unclassified:'No Active Signal',established:'Established Star',declining:'Declining',stable:'Stable',breakout:'Breakout',emerging:'Emerging',surging:'Surging',cooling:'Cooling',struggling:'Struggling','struggling-star':'Struggling Star','declining-veteran':'Declining Veteran','reliable-veteran':'Reliable Veteran',reliable:'Reliable','star-level':'Star-Level Week',rookie:'Rookie','young-player':'Young Player',veteran:'Veteran'};
  return labels[key]||(key?key.split('-').map(x=>x?x[0].toUpperCase()+x.slice(1):'').join(' '):'No Active Signal');
}
function signalSpecificLabel(sig){return String(sig?.reporter_label||sig?.label||signalStateDisplayLabel(sig?.state))}
function signalPreviousSpecificLabel(sig){return String(sig?.previous_reporter_label||sig?.previous_label||signalStateDisplayLabel(sig?.previous_state))}
function signalEvidenceCue(sig){
  const e=sig?.evidence||{},cues=[];
  if(e.developmental_breakout)cues.push('developmental breakout');else if(e.strong_two_week_rise)cues.push('strong two-week rise');else if(e.two_week_rise)cues.push('two-week rise');
  if(e.role_lift)cues.push('role expanding');
  if(e.two_week_drop)cues.push('production down');
  if(!cues.length&&e.steady)cues.push('steady production');
  if(!cues.length&&e.recent_form==='hot')cues.push('recent form heating');
  if(!cues.length&&e.recent_form==='cold')cues.push('recent form cooling');
  return cues.slice(0,2).join(' • ');
}

async function marketFetch(){let last;for(let attempt=0;attempt<3;attempt++){try{const r=await fetch(`${API}?market=1`,{cache:'no-store'});if(!r.ok)throw Error(`market history unavailable (${r.status})`);return await r.json()}catch(e){last=e;if(attempt<2)await new Promise(r=>setTimeout(r,250*(attempt+1)))}}throw last||Error('market history unavailable')}
async function marketInsightsFetch(force=false){
  if(marketInsightsCache&&!force)return marketInsightsCache;
  if(marketInsightsPending&&!force)return marketInsightsPending;
  const generation=marketIntelligenceGeneration;
  const pending=(async()=>{const r=await fetch(`${API}?market_insights=1`,{cache:'no-store'});if(!r.ok)throw Error('market insights unavailable');return await r.json()})();
  marketInsightsPending=pending;
  try{const data=await pending;if(generation===marketIntelligenceGeneration)marketInsightsCache=data;return data}
  finally{if(marketInsightsPending===pending)marketInsightsPending=null}
}
async function marketSignalsFetch(force=false){
  if(marketSignalCache&&!force)return marketSignalCache;
  if(marketSignalsPending&&!force)return marketSignalsPending;
  const generation=marketIntelligenceGeneration;
  const pending=(async()=>{const r=await fetch(`${SIGNAL_API}?compact=1`,{cache:'no-store'});if(!r.ok)throw Error('market signals unavailable');return await r.json()})();
  marketSignalsPending=pending;
  try{const data=await pending;if(generation===marketIntelligenceGeneration)marketSignalCache=data;return data}
  finally{if(marketSignalsPending===pending)marketSignalsPending=null}
}
async function loadMarketIntelligence(force=false){
  const tasks=[marketInsightsFetch(force).catch(()=>null),marketSignalsFetch(force).catch(()=>null)];
  await Promise.all(tasks);
  if(currentView==='market')renderMarketIntelligence();
}

function teamNetCacheKey(ids,teamId){return`${String(teamId||'')}|${(ids||[]).map(String).sort().join(',')}`}
async function teamNetFetch(ids,teamId){
  const playerKey=(ids||[]).map(String).sort().join(','),key=teamNetCacheKey(ids,teamId),cached=teamNetCache.get(key);
  if(cached)return cached;
  const r=await fetch(`${API}?team_net=1&team_id=${encodeURIComponent(String(teamId||''))}&player_ids=${encodeURIComponent(playerKey)}`,{cache:'no-store'});
  if(!r.ok)throw Error('team net history unavailable');
  const data=await r.json();teamNetCache.set(key,data);return data;
}
let marketHistoryCacheUpdatedAtV112=0;
let marketReadPendingV656=null;
async function ensureMarketCache(force=false){
 if(marketCache&&!force)return marketCache;
 if(marketReadPendingV656?.generation===marketIntelligenceGeneration)return marketReadPendingV656.promise;
 const generation=marketIntelligenceGeneration;
 const pending={generation,promise:null};
 pending.promise=(async()=>{const data=await marketFetch();if(generation===marketIntelligenceGeneration){marketCache=data.market||{};marketHistoryCacheUpdatedAtV112=Date.now()}return marketCache||data.market||{}})();
 marketReadPendingV656=pending;
 try{return await pending.promise}finally{if(marketReadPendingV656===pending)marketReadPendingV656=null}
}
async function loadMarket(force=false){
  const box=document.getElementById('vhContent');if(!box)return;
  currentView='market';syncSubnav();setPrimaryPlayerSearchVisible(false);currentPlayerId=null;
  if(!marketCache||force){
    box.innerHTML='<div class="vh-empty">Loading market dashboard…</div>';
    try{await ensureMarketCache(force)}catch{
      if(currentView==='market')box.innerHTML='<div class="notice">Historical market data is temporarily unavailable. Current values and all trade tools are unaffected.</div>';
      return
    }
  }
  if(currentView!=='market')return;
  renderMarketDashboard();
  loadMarketIntelligence(force);
}
async function loadFullMarketHistory(force=false){
  const box=document.getElementById('vhContent');if(!box)return;
  currentView='fullMarket';syncSubnav();setPrimaryPlayerSearchVisible(false);currentPlayerId=null;
  if(!marketCache||force){
    box.innerHTML='<div class="vh-empty">Loading full market value history…</div>';
    try{await ensureMarketCache(force)}catch{
      if(currentView==='fullMarket')box.innerHTML='<div class="notice">Full Market Value History is temporarily unavailable. Current values and all trade tools are unaffected.</div>';
      return
    }
  }
  if(currentView!=='fullMarket')return;
  renderFullMarketHistory();
}
function deltaClass(n){return Number(n)>0?'vh-up':Number(n)<0?'vh-down':'vh-neutral'}
function moverRows(rows,mode='value',limit=10){
  if(!rows?.length){
    const m=marketCache||{},count=Number(m.comparable_snapshot_count)||0;
    const explanation=count<2&&m.model_change_at
      ?'This valuation model has '+count+' comparable snapshot'+(count===1?'':'s')+'. Verified movers appear after two snapshots under the same model; earlier price history remains in player charts.'
      :'No verified value or rank changes for this selection and window.';
    return '<div class="vh-empty">'+esc(explanation)+'</div>';
  }
  const current=liveMarketRowsV97(rows);
  const shown=Number.isFinite(limit)?current.slice(0,limit):current;
  return`<div class="vh-list">${shown.map((r,i)=>{const delta=mode==='posRank'?r.posRankDelta:mode==='rank'?r.overallDelta:r.delta;const suffix=mode==='posRank'?`${delta>0?'+':''}${delta} pos ranks`:mode==='rank'?`${delta>0?'+':''}${delta} ranks`:signed(delta);return`<div class="vh-mover"><div class="vh-ranknum">${i+1}</div><button class="vh-player-link" data-vh-player="${esc(r.id)}"><span class="vh-player-name-line"><b>${esc(playerName(r.id))}</b></span><small>${esc(r.pos)} #${r.posRank} • ${esc(String(state.players?.[String(r.id)]?.team||'FA').toUpperCase())} • Overall #${r.overall} • Value ${fmt(r.value)}</small></button><div class="vh-delta ${deltaClass(delta)}">${suffix}</div><button type="button" class="small vh-view-history" data-vh-player="${esc(r.id)}">View history ↗</button></div>`}).join('')}</div>`;
}
function marketPeriodButtons(category){
  const selected=marketPeriods[category]||'7D';
  return`<div class="vh-card-periods">${['1D','7D','30D','90D','1Y','ALL'].map(p=>`<button type="button" class="${p===selected?'':'secondary '}small" data-vh-category="${category}" data-vh-market-period="${p}">${p}</button>`).join('')}</div>`;
}
function periodLabel(period,m){
  if(period==='ALL')return'Since Tracking Began';
  if(period==='1D'&&!m.has1)return'Available History';
  if(period==='1Y'&&!m.has365)return'Since Tracking Began';
  if(period==='90D'&&!m.has90)return'Available History';
  if(period==='30D'&&!m.has30)return'Available History';
  if(period==='7D'&&!m.has7)return'Available History';
  return period.replace('1Y','1 Year');
}
function moverPool(scope,category){return scope==='team'?(teamPools[category]||'ALL'):(marketPools[category]||'ALL')}
function applyMoverPool(rows,scope,category){const pool=moverPool(scope,category),max=pool==='ALL'?Infinity:Number(pool);return liveMarketRowsV97(rows).filter(r=>!Number.isFinite(max)||Number(r.overall)<=max)}
function moverTitle(base,period,m){const label=periodLabel(period,m);return label==='Available History'?base:`${base} — ${label}`}
function moverCardActions(scope,category,period){
  const periodAttr=scope==='team'?'data-vh-team-period':'data-vh-market-period',poolAttr=scope==='team'?'data-vh-team-pool':'data-vh-market-pool';
  const selected=scope==='team'?(teamPeriods[category]||period):(marketPeriods[category]||period),pool=moverPool(scope,category);
  return`<div class="vh-card-actions"><div class="vh-card-periods">${['1D','7D','30D','90D','1Y','ALL'].map(p=>`<button type="button" class="${p===selected?'':'secondary '}small" data-vh-category="${category}" ${periodAttr}="${p}">${p}</button>`).join('')}</div><div class="vh-pool-filter"><span>Player pool</span>${['100','200','300','500','ALL'].map(p=>`<button type="button" class="${p===pool?'':'secondary '}small" data-vh-category="${category}" ${poolAttr}="${p}">${p==='ALL'?'All':`Top ${p}`}</button>`).join('')}</div><button type="button" class="secondary small vh-view-all" data-vh-view-all="1" data-vh-scope="${scope}" data-vh-category="${category}" data-vh-period="${selected}">View full list</button></div>`;
}
function closeMoverModal(){document.getElementById('vhMoverModal')?.remove()}
function openMoverModal(_,category,period,scope='market'){
  closeMoverModal();
  const m=marketCache||{},p=m.periods?.[period]||{},owned=scope==='team'?new Set((state.allAssets||[]).filter(a=>a?.type==='player'&&String(a.owner)===String(trackedTeamId)).map(a=>String(a.id))):null;
  const mode=category.startsWith('posRank')?'posRank':category.startsWith('rank')?'rank':'value',rows=applyMoverPool((p?.[category]||[]).filter(r=>!owned||owned.has(String(r.id))),scope,category);
  const titleMap={valueRisers:'Value Risers',valueFallers:'Value Fallers',rankRisers:'Overall Rank Risers',rankFallers:'Overall Rank Fallers',posRankRisers:'Positional Rank Risers',posRankFallers:'Positional Rank Fallers'};
  const wrap=document.createElement('div');wrap.id='vhMoverModal';wrap.className='vh-modal-backdrop';wrap.innerHTML=`<div class="vh-modal" role="dialog" aria-modal="true" aria-label="${esc(titleMap[category]||'Movers')}"><div class="vh-modal-head"><div><h3>${scope==='team'?`${esc(teamName(trackedTeamId))} — `:''}${esc(titleMap[category]||'Movers')} — ${esc(periodLabel(period,m))}</h3><div class="vh-sub">${rows.length} players moved in this period</div></div><button type="button" class="secondary small" data-vh-modal-close>Close</button></div><div class="vh-modal-body">${moverRows(rows,mode,Infinity)}</div></div>`;document.getElementById('vhLazy')?.appendChild(wrap);
}
function marketSignalDirection(stateName){
  const v=String(stateName||'');if(['breakout','emerging','surging'].includes(v))return 1;
  if(['declining','cooling','struggling','struggling-star','declining-veteran'].includes(v))return-1;
  return 0;
}
function finiteMarketNumber(v){return v==null||v===''?null:(Number.isFinite(Number(v))?Number(v):null)}
function marketPctChange(row,key){
  const delta=finiteMarketNumber(row?.[key]),value=finiteMarketNumber(row?.value);
  if(delta==null||value==null)return null;
  const base=value-delta;return Number.isFinite(base)&&base>0?delta/base*100:null;
}
function intelDeltaKey(period=marketIntelPeriod){return({'1D':'delta1','7D':'delta7','30D':'delta30','90D':'delta90','1Y':'delta365','ALL':'deltaAll'})[period]||'delta7'}
function intelOverallDeltaKey(period=marketIntelPeriod){return({'1D':'overallDelta1','7D':'overallDelta7','30D':'overallDelta30','90D':'overallDelta90','1Y':'overallDelta365','ALL':'overallDeltaAll'})[period]||'overallDelta7'}
function intelPeriodLabel(period=marketIntelPeriod){
  const raw=periodLabel(period,marketCache||{});return raw==='Available History'?period+' / available history':raw;
}
function intelRange(period=marketIntelPeriod){return marketInsightsCache?.ranges?.[period]||null}
function verifiedValueMove(id,period=marketIntelPeriod){
  const key=String(id),range=intelRange(period),hit=(range?.player_changes||[]).find(r=>String(r.id)===key);
  if(hit&&finiteMarketNumber(hit.delta)!=null)return{delta:Number(hit.delta),pct:finiteMarketNumber(hit.pct),from_value:finiteMarketNumber(hit.from_value),from_t:hit.from_t||null,through_t:hit.through_t||null,overall_delta:finiteMarketNumber(hit.overall_delta),pos_rank_delta:finiteMarketNumber(hit.pos_rank_delta),source:'verified-window'};
  // Do not silently substitute ALL-history or a secondary summary baseline
  // for an unmeasured player/window. Missing evidence must render N/A.
  return null;
}
function signalPerformanceDelta(signal){
  const e=signal?.evidence||{},recent=finiteMarketNumber(e.recent_form_delta);
  if(recent!=null)return recent;
  const season=finiteMarketNumber(e.season_avg),prior=finiteMarketNumber(e.prior_season_avg);
  return season!=null&&prior!=null?season-prior:null;
}
function intelPlayerRow(id,sub,metricLabel,metricValue,tone=''){
  const meta=livePlayerMeta(id),identity=[meta.pos||'—',meta.nfl||'FA',`Value ${fmt(meta.value)}`].join(' • '),detail=[identity,sub].filter(Boolean).join(' • ');
  return`<div class="vh-intel-row"><button class="vh-player-link" data-vh-player="${esc(id)}"><b>${esc(playerName(id))}</b><small>${esc(detail)}</small></button><div class="vh-intel-metric ${tone}"><small>${esc(metricLabel||'')}</small><b>${esc(metricValue==null?'—':metricValue)}</b></div><button type="button" class="vh-view-history" data-vh-player="${esc(id)}">View history ↗</button></div>`;
}
function intelViewAllButton(kind){return`<button type="button" class="vh-view-history" data-vh-intel-view-all="${esc(kind)}">View all ↗</button>`}
function marketLeaderEligible(id){
  const meta=livePlayerMeta(id),nfl=String(meta?.nfl||'').toUpperCase();
  return !!id&&finiteMarketNumber(meta?.value)>0&&nfl&&nfl!=='FA';
}
function volatilityPoolLimit(pool=marketVolatilityPool){
  const n=Number(pool);return Number.isFinite(n)&&n>0?n:Infinity;
}
function volatilityPoolRows(rows,pool=marketVolatilityPool){
  const limit=volatilityPoolLimit(pool);
  return (rows||[]).filter(r=>{if(!marketLeaderEligible(r.id))return false;const overall=finiteMarketNumber(livePlayerMeta(r.id)?.overall);return limit===Infinity||(overall!=null&&overall<=limit)});
}
function volatilityPoolControls(){
  return`<div class="vh-volatility-pools"><span>Player segment</span>${['10','50','100','200','300','500','ALL'].map(p=>`<button type="button" class="${p===marketVolatilityPool?'vh-active':''}" data-vh-volatility-pool="${p}">${p==='ALL'?'All':'Top '+p}</button>`).join('')}</div>`;
}
function openMarketIntelModal(kind){
  closeMoverModal();
  const range=intelRange(),signals=marketSignalCache?.signals||[],marketRows=marketCache?.marketRows||[],comparePeriod=marketIntelPeriod==='1D'?'7D':marketIntelPeriod;
  let title='Market Intelligence',subtitle=intelPeriodLabel(),rows=[];
  const momentumScore=sig=>{const perf=signalPerformanceDelta(sig),move=verifiedValueMove(sig.player_id)?.delta;return Math.abs(perf||0)*4+Math.abs(move||0)/500+(sig.confidence==='strong'?5:sig.confidence==='established'?2:0)};
  const renderSignal=sig=>{const movement=verifiedValueMove(sig.player_id),move=movement?.delta,perf=signalPerformanceDelta(sig),sub=`${sig.reporter_label||sig.label} • ${signalMomentumLabel(sig.momentum)} • ${sig.confidence}${Number.isFinite(perf)?` • underlying ${perf>=0?'+':''}${perf.toFixed(2)} PPG`:''}`;return intelPlayerRow(sig.player_id,sub,`${intelPeriodLabel()} value change`,move==null?'N/A':signed(move),deltaClass(move))};
  if(kind==='highs'||kind==='lows'){
    const high=kind==='highs';rows=(high?range?.new_highs:range?.new_lows)||[];
    title=high?'All New Player Value Highs':'All New Player Value Lows';
    subtitle=`${rows.length} player-value records inside ${intelPeriodLabel()}`;
    rows=rows.map(r=>intelPlayerRow(r.id,`Hit ${dateTime(r.t)} • prior ${high?'high':'low'} ${fmt(high?r.previous_high:r.previous_low)}`,`${intelPeriodLabel()} new ${high?'high':'low'}`,`${high?'+':''}${fmt(high?r.gain:r.drop)}`,high?'vh-up':'vh-down'));
  }else if(kind==='heating'||kind==='cooling'){
    const positive=kind==='heating';
    const list=signals.filter(sig=>positive?(marketSignalDirection(sig.state)>0||sig.momentum==='hot'):(marketSignalDirection(sig.state)<0||sig.momentum==='cold')).sort((a,b)=>momentumScore(b)-momentumScore(a));
    title=positive?'All Heating Up Players':'All Cooling Down Players';subtitle=`${list.length} completed-week signal leaders`;rows=list.map(renderSignal);
  }else if(kind==='buy'||kind==='sell'){
    const wantBuy=kind==='buy',all=opportunityCandidates()[kind],
      candidates=opportunityFiltered(all,marketOpportunityPosition,Number.MAX_SAFE_INTEGER);
    title=wantBuy?'All Buy Low Watch Players':'All Sell High Watch Players';
    subtitle=`${candidates.length} qualified ${marketOpportunityPosition==='ALL'?'offensive and IDP':marketOpportunityPosition} candidates • evidence ranked within category • ${all.length} across all positions`;
    if(marketOpportunityPosition==='ALL'){
      // View All spotlights offensive position players first. Keep every
      // qualified IDP available in an explicitly labeled expandable group:
      // no candidates are dropped and raw offensive/IDP PPG scores are
      // never compared directly.
      const offense=candidates.filter(x=>x.category==='OFFENSE'),
        defense=candidates.filter(x=>x.category==='IDP');
      rows=[
        `<div class="vh-opportunity-group-heading"><h4>Offensive Position Players (QB · RB · WR · TE)</h4><span>${offense.length} qualified • featured first</span></div>`,
        ...(offense.length?offense.map(opportunityRow):['<div class="vh-empty">No qualifying offensive players currently.</div>']),
        `<details class="vh-opportunity-idp-details"><summary>IDP Candidates — ${defense.length} qualified <span>Expand to view all defensive players</span></summary><div class="vh-intel-list">${defense.length?defense.map(opportunityRow).join(''):'<div class="vh-empty">No qualifying IDP players currently.</div>'}</div></details>`
      ];
      subtitle=`${offense.length} qualified offensive position players featured first • ${defense.length} IDP candidates available below • ${all.length} total`;
    }else{
      rows=candidates.map(opportunityRow);
    }
  }else if(kind==='signal-reversals'){
    const list=signalTransitionRows().slice().sort((a,b)=>Math.abs(marketSignalDirection(b.state)-marketSignalDirection(b.previous_state))-Math.abs(marketSignalDirection(a.state)-marketSignalDirection(a.previous_state))||Number(b.week)-Number(a.week));
    title='All Signal Reversals';subtitle=`${list.length} completed-week directional state changes`;
    rows=list.map(sig=>{const before=signalPreviousSpecificLabel(sig),after=signalSpecificLabel(sig),cue=signalEvidenceCue(sig);return intelPlayerRow(sig.player_id,`${before} → ${after}${cue?` • ${cue}`:''} • ${sig.season} Week ${sig.week}`,'New tag',after,signalTone(sig.state))});
  }else if(kind==='value-reversals'){
    const list=marketRows.map(row=>({row,short:verifiedValueMove(row.id,'1D'),broad:verifiedValueMove(row.id,comparePeriod)})).filter(x=>x.short&&x.broad&&x.short.delta!==0&&x.broad.delta!==0&&Math.sign(x.short.delta)!==Math.sign(x.broad.delta)).sort((a,b)=>Math.abs(b.short.delta)-Math.abs(a.short.delta));
    title='All Value Reversals';subtitle=`${list.length} players with 1D movement opposite the ${comparePeriod} trend`;
    rows=list.map(x=>intelPlayerRow(x.row.id,`1D ${signed(x.short.delta)} vs ${comparePeriod} ${signed(x.broad.delta)}`,'1D reversal',signed(x.short.delta),deltaClass(x.short.delta)));
  }else if(kind==='volatility'){
    const list=volatilityPoolRows((range?.volatility||[]).filter(r=>Number(r.observations)>=2)).slice().sort((a,b)=>Number(b.range_pct||0)-Number(a.range_pct||0)||Number(b.range||0)-Number(a.range||0));
    title=`${marketVolatilityPool==='ALL'?'All':'Top '+marketVolatilityPool} Player Market Volatility`;subtitle=`${list.length} active NFL players in the selected overall-rank segment with verified ranges inside ${intelPeriodLabel()}`;
    rows=list.map(r=>intelPlayerRow(r.id,`low ${fmt(r.low)} • high ${fmt(r.high)} • ${r.observations} observations`,'Tracked range',`${Number(r.range_pct).toFixed(1)}%`,''));
  }
  const wrap=document.createElement('div');wrap.id='vhMoverModal';wrap.className='vh-modal-backdrop';
  wrap.innerHTML=`<div class="vh-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="vh-modal-head"><div><h3>${esc(title)}</h3><div class="vh-sub">${esc(subtitle)}</div></div><button type="button" class="secondary small" data-vh-modal-close>Close</button></div><div class="vh-modal-body"><div class="vh-intel-list">${rows.length?rows.join(''):'<div class="vh-empty">No qualifying players in this window.</div>'}</div></div></div>`;
  document.getElementById('vhLazy')?.appendChild(wrap);
}
function intelligencePeriodBar(){
  return`<div class="vh-intel-periodbar"><div class="vh-intel-period-copy"><span class="vh-intel-kicker">Fleeced analytics</span><div class="vh-intel-title">Market Intelligence</div><small>Choose the value-history window used across indexes, heat, records, opportunities, reversals, and volatility.</small></div><div class="vh-intel-period-actions" role="group" aria-label="Market Intelligence time range">${['1D','7D','30D','90D','1Y','ALL'].map(p=>`<button type="button" class="${p===marketIntelPeriod?'vh-active':''}" data-vh-intel-period="${p}">${p}</button>`).join('')}</div><div class="vh-intel-period-note">Value movement uses verified observations inside the selected window. Fleeced player signals remain based on completed NFL weeks only.</div></div>`;
}
function currentPositionIndexes(){
  // The archive can rank players at its LAST snapshot, but that is not
  // necessarily today's Player Values ranking. Select today's top 24 by
  // CURRENT canonical finished value, then attach archived, same-era price
  // movement by player ID. Never treat missing history as a 0% return.
  const live=currentRows(),movement=new Map(heatMapVerifiedCurrentRows().map(r=>[String(r.id),r]));
  return ['QB','RB','WR','TE','IDP'].map(pos=>{
    const cohort=live.filter(r=>r.pos===pos&&finiteMarketNumber(r.value)>0)
      .slice().sort((a,b)=>Number(b.value)-Number(a.value)||Number(a.overall)-Number(b.overall))
      .slice(0,24);
    const verified=cohort.map(r=>movement.get(String(r.id))).filter(r=>r&&finiteMarketNumber(r.pct)!=null);
    const pct=verified.length?verified.reduce((sum,r)=>sum+Number(r.pct),0)/verified.length:null;
    return {pos,cohort_count:cohort.length,count:verified.length,
      index:pct==null?null:100+pct,change_pct:pct,
      measurement:'current-player-values-top24-same-era-verified-pct'};
  });
}
function positionIndexesMarkup(){
  const rows=currentPositionIndexes();
  if(!rows.some(r=>r.cohort_count))return'<div class="vh-card"><div class="vh-empty">Waiting for current Player Values rankings…</div></div>';
  return`<div class="vh-index-grid">${rows.map(r=>{const idx=finiteMarketNumber(r.index),chg=finiteMarketNumber(r.change_pct);return`<div class="vh-index-card"><small>${esc(r.pos)} Index</small><b>${idx==null?'—':idx.toFixed(1)}</b><span class="${deltaClass(chg)}">${chg==null?'—':signedPct(chg)} over ${esc(intelPeriodLabel())}</span><span class="muted">${r.count} verified of ${r.cohort_count} current ${esc(r.pos)} players • 100 = no recorded movement</span></div>`}).join('')}</div>`;
}
function heatMapVerifiedCurrentRows(){
  // The archive supplies measured within-era percentage changes, while the
  // CURRENT Player Values ranking decides each rank-band membership.
  // Never turn missing/null percentage evidence into artificial zeroes.
  return liveMarketRowsV97(intelRange()?.player_changes||[])
   .filter(r=>finiteMarketNumber(r.pct)!=null&&Number.isFinite(Number(r.overall)));
}
function marketHeatMapMarkup(){
  const changes=heatMapVerifiedCurrentRows(),positions=['QB','RB','WR','TE','IDP'],
    buckets=[['Top 100',1,100],['101–200',101,200],['201–300',201,300],['301+',301,Infinity]],cells=[];
  cells.push('<div class="vh-heat-head">Position</div>',...buckets.map(b=>`<div class="vh-heat-head">${b[0]}</div>`));
  for(const pos of positions){
    cells.push(`<div class="vh-heat-label">${pos}</div>`);
    for(const [label,min,max] of buckets){
      const sample=changes.filter(r=>String(r.pos)===pos&&Number(r.overall)>=min&&Number(r.overall)<=max).map(r=>Number(r.pct)),
        avg=sample.length?sample.reduce((a,b)=>a+b,0)/sample.length:null,
        avgAbs=sample.length?sample.reduce((a,b)=>a+Math.abs(b),0)/sample.length:null,
        rising=sample.filter(v=>v>0).length,breadth=sample.length?Math.round(rising/sample.length*100):null;
      // Avoid misleading -0.0% and +0.0% labels after rounding. Modal
      // retains each player's original, unrounded recorded price movement.
      const shownAvg=avg!=null&&Math.abs(avg)<.05?0:avg;
      cells.push(`<button type="button" class="vh-heat-cell ${deltaClass(shownAvg)}" data-vh-heat-pos="${pos}" data-vh-heat-min="${min}" data-vh-heat-max="${Number.isFinite(max)?max:'INF'}" aria-label="View ${pos} ${label} players">${avg==null?'—':shownAvg===0?'0.0%':signedPct(shownAvg)}<small>${sample.length} players • ${breadth==null?'—':breadth+'%'} rising</small><small>${avgAbs==null?'No measured movement':'Avg absolute '+avgAbs.toFixed(1)+'%'} • view ↗</small></button>`);
    }
  }
  return`<div class="vh-card"><div class="vh-heat-wrap"><div class="vh-heat-grid">${cells.join('')}</div></div></div>`;
}
function openHeatMapModal(pos,min,max){
  closeMoverModal();
  const lo=Number(min)||1,hi=String(max)==='INF'?Infinity:Number(max),rows=heatMapVerifiedCurrentRows()
    .filter(r=>String(r.pos)===String(pos)&&Number(r.overall)>=lo&&Number(r.overall)<=hi)
    .slice().sort((a,b)=>Number(b.pct||0)-Number(a.pct||0)||Number(b.delta||0)-Number(a.delta||0)),
    band=hi===Infinity?`${lo}+`:lo===1&&hi===100?'Top 100':`${lo}–${hi}`,
    body=rows.length?rows.map(r=>intelPlayerRow(r.id,`${r.pos} #${r.posRank} • Overall #${r.overall} • ${r.comparable_segments>1?'movement from '+r.comparable_segments+' model-era segments':'from '+fmt(r.from_value)}`,`${intelPeriodLabel()} value Δ`,signed(r.delta),deltaClass(r.delta))).join(''):'<div class="vh-empty">No verified player movement is available in this heat-map cell for the selected window.</div>',
    wrap=document.createElement('div');
  wrap.id='vhMoverModal';wrap.className='vh-modal-backdrop';wrap.innerHTML=`<div class="vh-modal" role="dialog" aria-modal="true" aria-label="${esc(pos)} ${esc(band)} heat map"><div class="vh-modal-head"><div><h3>${esc(pos)} • ${esc(band)}</h3><div class="vh-sub">${esc(intelPeriodLabel())} verified value movement • ${rows.length} players • sorted hottest to coolest</div></div><button type="button" class="secondary small" data-vh-modal-close>Close</button></div><div class="vh-modal-body"><div class="vh-intel-list">${body}</div></div></div>`;
  document.getElementById('vhLazy')?.appendChild(wrap);
}
function newHighLowMarkup(){
  const data=intelRange();
  if(!data)return'<div class="vh-card"><div class="vh-empty">Checking tracked market records…</div></div>';
  const highs=(data.new_highs||[]).slice(0,8),lows=(data.new_lows||[]).slice(0,8),
    list=(rows,high)=>rows.length?rows.map(r=>intelPlayerRow(r.id,`Hit ${dateTime(r.t)} • prior ${high?'high':'low'} ${fmt(high?r.previous_high:r.previous_low)}`,`${intelPeriodLabel()} new ${high?'high':'low'}`,`${high?'+':''}${fmt(high?r.gain:r.drop)}`,high?'vh-up':'vh-down')).join(''):`<div class="vh-empty">No new ${high?'highs':'lows'} in the selected window.</div>`;
  return`<div class="vh-intel-grid"><div class="vh-card"><div class="vh-intel-card-title"><h3>New Player Value Highs</h3>${intelViewAllButton('highs')}</div><div class="vh-sub">Players reaching verified new tracked-history value highs at any time during ${esc(intelPeriodLabel())}; earlier records may predate the window.</div><div class="vh-intel-list">${list(highs,true)}</div></div><div class="vh-card"><div class="vh-intel-card-title"><h3>New Player Value Lows</h3>${intelViewAllButton('lows')}</div><div class="vh-sub">Players reaching verified new tracked-history value lows at any time during ${esc(intelPeriodLabel())}; earlier records may predate the window.</div><div class="vh-intel-list">${list(lows,false)}</div></div></div>`;
}
function momentumMarkup(){
  const signals=marketSignalCache?.signals||[];
  if(!signals.length)return'<div class="vh-card"><div class="vh-empty">Loading completed-week Fleeced signals…</div></div>';
  const score=s=>{const perf=signalPerformanceDelta(s),move=verifiedValueMove(s.player_id)?.delta;return Math.abs(perf||0)*4+Math.abs(move||0)/500+(s.confidence==='strong'?5:s.confidence==='established'?2:0)},
    up=signals.filter(s=>marketSignalDirection(s.state)>0||s.momentum==='hot').sort((a,b)=>score(b)-score(a)).slice(0,8),
    down=signals.filter(s=>marketSignalDirection(s.state)<0||s.momentum==='cold').sort((a,b)=>score(b)-score(a)).slice(0,8);
  const rows=list=>list.length?list.map(sig=>{const movement=verifiedValueMove(sig.player_id),move=movement?.delta,perf=signalPerformanceDelta(sig),sub=`${sig.reporter_label||sig.label} • ${signalMomentumLabel(sig.momentum)} • ${sig.confidence}${Number.isFinite(perf)?` • underlying ${perf>=0?'+':''}${perf.toFixed(2)} PPG`:''}`;return intelPlayerRow(sig.player_id,sub,`${intelPeriodLabel()} value change`,move==null?'N/A':signed(move),deltaClass(move))}).join(''):'<div class="vh-empty">No qualified completed-week signals in this direction yet.</div>';
  return`<div class="vh-intel-grid"><div class="vh-card"><div class="vh-intel-card-title"><h3>Heating Up</h3>${intelViewAllButton('heating')}</div><div class="vh-sub">Positive Fleeced states and hot recent-form signals. The right-side number is the verified selected-window <b>market value change</b>; underlying PPG evidence is shown beneath the player.</div><div class="vh-intel-list">${rows(up)}</div></div><div class="vh-card"><div class="vh-intel-card-title"><h3>Cooling Down</h3>${intelViewAllButton('cooling')}</div><div class="vh-sub">Negative Fleeced states and cold recent-form signals. A player can cool statistically while value still rises—the two measures are intentionally shown separately.</div><div class="vh-intel-list">${rows(down)}</div></div></div>`;
}
function signalTransitionRows(){
  const all=marketSignalCache?.transitions||[],through=Number(marketSignalCache?.through_week)||0,weeks=({'1D':1,'7D':1,'30D':4,'90D':13,'1Y':99,'ALL':99})[marketIntelPeriod]||1,floor=Math.max(1,through-weeks+1);
  return all.filter(s=>{if(Number(s.week)<floor)return false;const before=marketSignalDirection(s.previous_state),after=marketSignalDirection(s.state);return before!==after&&(before!==0||after!==0)});
}
function reversalsMarkup(){
  const comparePeriod=marketIntelPeriod==='1D'?'7D':marketIntelPeriod,marketRows=marketCache?.marketRows||[],
    signalRows=signalTransitionRows().slice().sort((a,b)=>Math.abs(marketSignalDirection(b.state)-marketSignalDirection(b.previous_state))-Math.abs(marketSignalDirection(a.state)-marketSignalDirection(a.previous_state))||Number(b.week)-Number(a.week)).slice(0,8),
    priceRows=marketRows.map(r=>({row:r,short:verifiedValueMove(r.id,'1D'),broad:verifiedValueMove(r.id,comparePeriod)})).filter(x=>x.short&&x.broad&&x.short.delta!==0&&x.broad.delta!==0&&Math.sign(x.short.delta)!==Math.sign(x.broad.delta)).sort((a,b)=>Math.abs(b.short.delta)-Math.abs(a.short.delta)).slice(0,8),
    signalList=signalRows.length?signalRows.map(sig=>{const before=signalPreviousSpecificLabel(sig),after=signalSpecificLabel(sig),cue=signalEvidenceCue(sig);return intelPlayerRow(sig.player_id,`${before} → ${after}${cue?` • ${cue}`:''} • ${sig.season} Week ${sig.week}`,'New tag',after,signalTone(sig.state))}).join(''):'<div class="vh-empty">No meaningful Fleeced direction changes in this signal window.</div>',
    priceList=priceRows.length?priceRows.map(x=>intelPlayerRow(x.row.id,`1D ${signed(x.short.delta)} vs ${comparePeriod} ${signed(x.broad.delta)}`,'1D reversal',signed(x.short.delta),deltaClass(x.short.delta))).join(''):'<div class="vh-empty">No verified 1-day value reversals against the selected broader trend.</div>';
  return`<div class="vh-intel-grid"><div class="vh-card"><div class="vh-intel-card-title"><h3>Signal Reversals</h3>${intelViewAllButton('signal-reversals')}</div><div class="vh-sub">Completed-week Fleeced directional state changes shown with the most specific verified reporter tags and supporting evidence available.</div><div class="vh-intel-list">${signalList}</div></div><div class="vh-card"><div class="vh-intel-card-title"><h3>Value Reversals</h3>${intelViewAllButton('value-reversals')}</div><div class="vh-sub">Verified 1-day value movement running opposite the ${esc(comparePeriod)} direction.</div><div class="vh-intel-list">${priceList}</div></div></div>`;
}
function volatilityMarkup(){
  const data=intelRange(),allPlayerRows=(data?.volatility||[]).filter(r=>Number(r.observations)>=2),
    rows=volatilityPoolRows(allPlayerRows).slice().sort((a,b)=>Number(b.range_pct||0)-Number(a.range_pct||0)||Number(b.range||0)-Number(a.range||0)).slice(0,12),
    overall=data?.market_volatility||null,posRows=(data?.position_volatility||[]).filter(r=>r?.available);
  if(!marketInsightsCache)return'<div class="vh-card"><div class="vh-empty">Measuring tracked value ranges…</div></div>';
  const recorded= data?.tracking_since&&data?.through?
    ' • observed '+esc(dateShort(data.tracking_since))+'–'+esc(dateShort(data.through)):'';
  const overallCard=overall?.available?`<div class="vh-card"><h3>Overall Market Volatility</h3><div class="vh-sub">Top-300 market basket • ${esc(intelPeriodLabel())}${recorded} • baseline index 100</div><div class="vh-volatility-stat"><span><b>Index range</b><small>${Number(overall.low_index).toFixed(1)} → ${Number(overall.high_index).toFixed(1)}</small></span><b>${Number(overall.range_pct).toFixed(2)}%</b></div><div class="vh-volatility-stat"><span><b>Average snapshot move</b><small>${overall.observations} verified snapshots</small></span><b>${Number(overall.avg_step_pct).toFixed(2)}%</b></div></div>`:'<div class="vh-card"><h3>Overall Market Volatility</h3><div class="vh-empty">Not enough snapshots in this window.</div></div>',
    positionCard=`<div class="vh-card"><h3>Positional Market Volatility</h3><div class="vh-sub">Top-24 positional baskets • high-to-low index range</div><div class="vh-intel-list">${posRows.length?posRows.map(r=>`<div class="vh-volatility-stat"><span><b>${esc(r.pos)}</b><small>Avg snapshot move ${Number(r.avg_step_pct).toFixed(2)}% • ${r.constituents||0} players</small></span><b>${Number(r.range_pct).toFixed(2)}%</b></div>`).join(''):'<div class="vh-empty">Not enough positional snapshots yet.</div>'}</div></div>`,
    segmentLabel=marketVolatilityPool==='ALL'?'All active NFL players':`Current overall Top ${marketVolatilityPool}`,
    playerCard=`<div class="vh-card"><div class="vh-intel-card-title"><h3>Player Market Volatility</h3>${intelViewAllButton('volatility')}</div><div class="vh-sub">Largest verified high-to-low value ranges for ${esc(segmentLabel)} inside ${esc(intelPeriodLabel())}. Segment is based on current overall Fleeced rank.</div>${volatilityPoolControls()}<div class="vh-intel-list">${rows.length?rows.map(r=>intelPlayerRow(r.id,`low ${fmt(r.low)} • high ${fmt(r.high)} • ${r.observations} observations`,'Tracked range',`${Number(r.range_pct).toFixed(1)}%`,'')).join(''):'<div class="vh-empty">Not enough clean player history inside this segment and window.</div>'}</div></div>`;
  return`<div class="vh-volatility-layout"><div class="vh-volatility-summary">${overallCard}${positionCard}</div>${playerCard}</div>`;
}
function positionValuePercentile(rows,row){
  const group=rows.filter(x=>String(x.pos)===String(row?.pos)).slice().sort((a,b)=>Number(b.value)-Number(a.value)),i=group.findIndex(x=>String(x.id)===String(row?.id));
  return i<0||!group.length?null:(i+1)/group.length;
}
// One evidence screen feeds both the cards and the full-list modal; avoid
// duplicated formulas or silent position-specific weighting.
let marketOpportunityPosition='ALL';
const OPPORTUNITY_POSITIONS=['ALL','OFFENSE','QB','RB','WR','TE','IDP'];
function opportunityCandidates(){
  const rows=marketCache?.marketRows||[],byId=new Map(rows.map(r=>[String(r.id),r])),
    signals=marketSignalCache?.signals||[],byPosition=new Map(),buy=[],sell=[];
  for(const row of rows){
    const pos=String(row?.pos||'');
    if(!byPosition.has(pos))byPosition.set(pos,[]);
    byPosition.get(pos).push(row);
  }
  for(const group of byPosition.values())group.sort((a,b)=>Number(b.value)-Number(a.value));
  for(const sig of signals){
    const row=byId.get(String(sig.player_id)),perf=signalPerformanceDelta(sig),
      group=row?byPosition.get(String(row.pos))||[]:[],
      idx=group.findIndex(x=>String(x.id)===String(row?.id)),
      pct=idx>=0&&group.length?(idx+1)/group.length:null,
      movement=verifiedValueMove(sig.player_id),move=movement?.delta,
      direction=marketSignalDirection(sig.state);
    if(!row||!Number.isFinite(perf)||!Number.isFinite(pct))continue;
    const usable=['strong','established'].includes(String(sig.confidence||'')),
      positive=direction>0||sig.momentum==='hot',negative=direction<0||sig.momentum==='cold',
      entry={sig,row,perf,pct,move,category:String(row.pos)==='IDP'?'IDP':'OFFENSE'};
    if(usable&&positive&&perf>0&&pct>=.35)buy.push({...entry,score:perf*5+pct*8-Math.max(0,move||0)/1200});
    if(usable&&negative&&perf<0&&pct<=.40)sell.push({...entry,score:Math.abs(perf)*5+(1-pct)*8+(Number(row.value)||0)/2500});
  }
  const sorter=(a,b)=>b.score-a.score||String(a.row.id).localeCompare(String(b.row.id));
  return{buy:buy.sort(sorter),sell:sell.sort(sorter)};
}
function opportunityFiltered(rows,position=marketOpportunityPosition,limit=8){
  if(position==='ALL'){
    // In the overview, give offense and IDP independent leaderboards.
    // Raw PPG delta units are not comparable across the two populations.
    // Empty buckets are not backfilled with unqualified players.
    return[
      ...rows.filter(x=>x.category==='OFFENSE').slice(0,Math.ceil(limit/2)),
      ...rows.filter(x=>x.category==='IDP').slice(0,Math.floor(limit/2))
    ];
  }
  return rows.filter(x=>position==='OFFENSE'?x.category==='OFFENSE':String(x.row.pos)===position).slice(0,limit);
}
function opportunityFilters(){
  return`<div class="vh-opportunity-filters" role="group" aria-label="Buy Low and Sell High position filter">${OPPORTUNITY_POSITIONS.map(p=>`<button type="button" class="secondary small ${marketOpportunityPosition===p?'vh-active':''}" data-vh-opportunity-position="${p}" aria-pressed="${marketOpportunityPosition===p}">${p==='ALL'?'Balanced':p}</button>`).join('')}</div>`;
}
function opportunityRow(x){
  const evidence=`${x.sig.reporter_label||x.sig.label} • ${x.sig.confidence||'unknown'} confidence • ${x.perf>=0?'+':''}${x.perf.toFixed(2)} recent PPG shift • ${x.row.pos} value rank ${Math.max(1,Math.round(x.pct*100))}th percentile from top`;
  return intelPlayerRow(x.row.id,evidence,`${intelPeriodLabel()} value change`,x.move==null?'N/A':signed(x.move),deltaClass(x.move));
}
function opportunityMarkup(){
  const all=opportunityCandidates(),label=marketOpportunityPosition==='ALL'?'4 offensive + 4 IDP qualified leaders per side':marketOpportunityPosition+' qualified leaders';
  const list=(kind)=>{
    const rows=opportunityFiltered(all[kind]),html=rows.map(opportunityRow).join('');
    return html||`<div class="vh-empty">No players meet the ${kind==='buy'?'Buy Low':'Sell High'} evidence screen for this position.</div>`;
  };
  return`<div class="vh-card vh-opportunity-toolbar"><div class="vh-card-head"><div><h3>Opportunity Research Filters</h3><div class="vh-sub">${label} • ${all.buy.length} total Buy Low and ${all.sell.length} total Sell High candidates. Rankings are compared within offense and IDP, not across unlike raw PPG distributions.</div></div></div>${opportunityFilters()}</div>
  <div class="vh-intel-grid"><div class="vh-card"><div class="vh-intel-card-title"><h3>Buy Low Watch</h3>${intelViewAllButton('buy')}</div><div class="vh-sub">Lower-priced positional assets where positive Fleeced evidence is stronger than the current market tier. Research screen, not a fair-value claim.</div><div class="vh-intel-list">${list('buy')}</div><div class="vh-opportunity-note">Requires positive completed-week signal/hot momentum, improving recent PPG, strong/established confidence, and outside the top 35% of positional market value. No player valuation is changed.</div></div>
  <div class="vh-card"><div class="vh-intel-card-title"><h3>Sell High Watch</h3>${intelViewAllButton('sell')}</div><div class="vh-sub">Higher-priced positional assets where recent Fleeced momentum is weakening. Temporary cold form alone does not establish overvaluation.</div><div class="vh-intel-list">${list('sell')}</div><div class="vh-opportunity-note">Requires negative completed-week signal/cold momentum, falling recent PPG, strong/established confidence, and inside the top 40% of positional market value. No player valuation is changed.</div></div></div>`;
}
function categoryLeadersMarkup(){
  const rows=currentRows(),signals=marketSignalCache?.signals||[],range=intelRange();
  if(!rows.length)return'<div class="vh-card"><div class="vh-empty">Market leaders unavailable.</div></div>';
  const top=rows.slice().sort((a,b)=>Number(b.value)-Number(a.value)),verifiedChanges=(range?.player_changes||[]).slice(),cards=[];
  const add=(label,id,detail)=>{if(!id){cards.push(`<div class="vh-category-card vh-empty-card"><small>${esc(label)}</small><b>No qualified player</b><span>Waiting for enough evidence in this window.</span></div>`);return}
    const meta=livePlayerMeta(id),identity=[meta.pos||'—',meta.nfl||'FA',`Value ${fmt(meta.value)}`,detail].filter(Boolean).join(' • ');
    cards.push(`<button type="button" class="vh-category-card vh-player-link" data-vh-player="${esc(id)}"><small>${esc(label)}</small><b>${esc(playerName(id))}</b><span>${esc(identity)}</span></button>`)};
  add('Most Valuable',top[0]?.id,`Overall #${top[0]?.overall}`);
  for(const pos of ['QB','RB','WR','TE','IDP']){const r=top.find(x=>String(x.pos)===pos);add(`Top ${pos}`,r?.id,r?`${pos} #${r.posRank}`:'')}
  const gain=verifiedChanges.filter(x=>finiteMarketNumber(x.delta)>0).sort((a,b)=>Number(b.delta)-Number(a.delta))[0],
    rank=verifiedChanges.filter(x=>finiteMarketNumber(x.overall_delta)>0).sort((a,b)=>Number(b.overall_delta)-Number(a.overall_delta))[0];
  add(`Biggest ${marketIntelPeriod} Gainer`,gain?.id,gain?`${signed(gain.delta)} value`:'');add(`Biggest ${marketIntelPeriod} Rank Riser`,rank?.id,rank?`+${rank.overall_delta} overall ranks`:'');
  const breakoutScore=sig=>{const e=sig?.evidence||{},perf=signalPerformanceDelta(sig);return (sig.state==='breakout'?100:60)+(e.developmental_breakout?30:0)+(e.strong_two_week_rise?24:0)+(e.role_lift?18:0)+(sig.confidence==='strong'?14:sig.confidence==='established'?7:0)+Math.max(0,perf||0)*6},
    stableSort=(a,b)=>breakoutScore(b)-breakoutScore(a)||String(a.player_id).localeCompare(String(b.player_id)),
    offensive=signals.filter(x=>['QB','RB','WR','TE'].includes(String(x.position))&&['breakout','emerging'].includes(String(x.state))).sort(stableSort)[0],
    defensive=signals.filter(x=>!['QB','RB','WR','TE'].includes(String(x.position))&&['breakout','emerging'].includes(String(x.state))).sort(stableSort)[0];
  add('Offensive Breakout Watch',offensive?.player_id,offensive?`${offensive.reporter_label||offensive.label} • ${offensive.confidence}`:'');
  add('Defensive Breakout Watch',defensive?.player_id,defensive?`${defensive.reporter_label||defensive.label} • ${defensive.confidence}`:'');
  const rebound=(range?.volatility||[]).filter(x=>marketLeaderEligible(x.id)&&finiteMarketNumber(x.low)>0&&finiteMarketNumber(x.value)>finiteMarketNumber(x.low)&&String(x.low_t||'')!==String(range?.through||'')).map(x=>({...x,rebound_pct:(Number(x.value)-Number(x.low))/Number(x.low)*100})).sort((a,b)=>Number(b.rebound_pct)-Number(a.rebound_pct)||Number(b.value)-Number(a.value))[0];
  add('Strongest Rebound',rebound?.id,rebound?`+${Number(rebound.rebound_pct).toFixed(1)}% from selected-window low ${fmt(rebound.low)}`:'');
  const drawdown=(range?.volatility||[]).filter(x=>marketLeaderEligible(x.id)&&finiteMarketNumber(x.drawdown_pct)!=null&&Number(x.drawdown_pct)<0).sort((a,b)=>Number(a.drawdown_pct)-Number(b.drawdown_pct))[0];
  add('Deepest Pullback',drawdown?.id,drawdown?`${Number(drawdown.drawdown_pct).toFixed(1)}% from selected-window high`:'');
  return`<div class="vh-category-grid">${cards.join('')}</div>`;
}
function marketIntelligenceMarkup(){
  return`
  ${intelligencePeriodBar()}
  <section class="vh-market-section" id="vhPositionIndexes"><div class="vh-market-section-title"><h3>Position Indexes</h3><p>Top-24 current position cohorts: equal-weight verified percentage movements within each valuation era, combined across the selected window. Model-change repricing is excluded.</p></div>${positionIndexesMarkup()}</section>
  <section class="vh-market-section" id="vhMarketHeat"><div class="vh-market-section-title"><h3>Market Heat Map</h3><p>Select a cell to inspect every player and value movement behind the aggregate.</p></div>${marketHeatMapMarkup()}</section>
  <section class="vh-market-section" id="vhCategoryLeaders"><div class="vh-market-section-title"><h3>Market Leaders by Category</h3><p>12 quick-read leaders across current value, position, movement, breakouts, rebounds, and pullbacks.</p></div>${categoryLeadersMarkup()}</section>
  <section class="vh-market-section" id="vhMarketHighLow"><div class="vh-market-section-title"><h3>New Player Market Highs / Lows</h3><p>New tracked-history value records reached during the selected window, not just at the latest refresh.</p></div>${newHighLowMarkup()}</section>
  <section class="vh-market-section" id="vhMomentumLeaders"><div class="vh-market-section-title"><h3>Momentum Leaders</h3><p>Underlying completed-week signals shown separately from market value movement.</p></div>${momentumMarkup()}</section>
  <section class="vh-market-section" id="vhOpportunityWatch"><div class="vh-market-section-title"><h3>Buy Low / Sell High Watch</h3><p>Where underlying Fleeced signals and current positional market pricing disagree.</p></div>${opportunityMarkup()}</section>
  <section class="vh-market-section" id="vhMarketReversals"><div class="vh-market-section-title"><h3>Market Reversals</h3><p>Signal-state flips and short-term price movement against the selected broader trend.</p></div>${reversalsMarkup()}</section>
  <section class="vh-market-section" id="vhMarketVolatility"><div class="vh-market-section-title"><h3>Market Volatility</h3><p>Players with the widest verified value ranges inside the selected window.</p></div>${volatilityMarkup()}</section>`;
}
function renderMarketIntelligence(){
  const host=document.getElementById('vhMarketIntelligence');if(host)host.innerHTML=marketIntelligenceMarkup();
}

function archivedEraBoard(m){
  const era=m?.archived_era;
  if(!era?.snapshot_count||!era?.tracking_since||!era?.through)return'';
  const recordedRows=(rows)=>{
    if(!rows?.length)return'<div class="vh-empty">No recorded changes within the sampled previous model era.</div>';
    return`<div class="vh-list">${rows.slice(0,8).map((r,i)=>`<div class="vh-mover"><div class="vh-ranknum">${i+1}</div><button class="vh-player-link" data-vh-player="${esc(r.id)}"><span class="vh-player-name-line"><b>${esc(playerName(r.id))}</b></span><small>Archived ${esc(r.pos)} #${r.posRank} • Overall #${r.overall} • Recorded value ${fmt(r.value)}</small></button><div class="vh-delta ${deltaClass(r.delta)}">${signed(r.delta)}</div><button type="button" class="small vh-view-history" data-vh-player="${esc(r.id)}">View history ↗</button></div>`).join('')}</div>`;
  };
  return`<details class="vh-card vh-history-section"><summary><strong>Earlier Market History (Recorded Values)</strong></summary><div class="vh-sub">Preserved observations from ${esc(dateShort(era.tracking_since))} through ${esc(dateShort(era.through))} under the preceding valuation era. ${fmt(era.snapshot_count)} sampled observations. These are historical values, NOT current Player Values or changes across model versions.</div><div class="vh-grid-2"><div class="vh-card"><h3>Earlier Recorded Risers</h3>${recordedRows(era.valueRisers)}</div><div class="vh-card"><h3>Earlier Recorded Fallers</h3>${recordedRows(era.valueFallers)}</div></div></details>`;
}
function renderMarketDashboard(){
  const box=document.getElementById('vhContent');if(!box||!marketCache)return;
  const m=marketCache,status=document.getElementById('vhStatus');
  if(status)status.textContent=m.latest?`Tracking since ${dateShort(m.tracking_since)} • Latest snapshot ${dateTime(m.latest)} • ${fmt(m.snapshot_count)} snapshots`:'Initializing first historical snapshot…';
  const vr=marketPeriods.valueRisers,vf=marketPeriods.valueFallers,rr=marketPeriods.rankRisers,rf=marketPeriods.rankFallers;
  const vpR=m.periods?.[vr]||{},vpF=m.periods?.[vf]||{},rpR=m.periods?.[rr]||{},rpF=m.periods?.[rf]||{};
  box.innerHTML=`
  <div class="vh-market-jump">
    <button type="button" data-vh-market-jump="vhMarketMovers">Movers</button>
    <button type="button" data-vh-market-jump="vhPositionIndexes">Position Indexes</button>
    <button type="button" data-vh-market-jump="vhMarketHeat">Heat Map</button>
    <button type="button" data-vh-market-jump="vhCategoryLeaders">Category Leaders</button>
    <button type="button" data-vh-market-jump="vhMarketHighLow">Highs / Lows</button>
    <button type="button" data-vh-market-jump="vhMomentumLeaders">Momentum</button>
    <button type="button" data-vh-market-jump="vhOpportunityWatch">Buy / Sell Watch</button>
    <button type="button" data-vh-market-jump="vhMarketReversals">Reversals</button>
    <button type="button" data-vh-market-jump="vhMarketVolatility">Volatility</button>
  </div>
  <section class="vh-market-section" id="vhMarketMovers"><div class="vh-market-section-title"><h3>Market Movers</h3></div>
    <div class="vh-grid-2">
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>${moverTitle('Biggest Value Risers',vr,m)}</h3><div class="vh-sub">Largest increases in finished player value</div></div>${moverCardActions('market','valueRisers',vr)}</div>${moverRows(applyMoverPool(vpR.valueRisers,'market','valueRisers'))}</div>
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>${moverTitle('Biggest Value Fallers',vf,m)}</h3><div class="vh-sub">Largest decreases in finished player value</div></div>${moverCardActions('market','valueFallers',vf)}</div>${moverRows(applyMoverPool(vpF.valueFallers,'market','valueFallers'))}</div>
    </div>
    <div class="vh-grid-2">
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>${moverTitle('Biggest Rank Risers',rr,m)}</h3><div class="vh-sub">Largest improvements in overall rank</div></div>${moverCardActions('market','rankRisers',rr)}</div>${moverRows(applyMoverPool(rpR.rankRisers,'market','rankRisers'),'rank')}</div>
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>${moverTitle('Biggest Rank Fallers',rf,m)}</h3><div class="vh-sub">Largest declines in overall rank</div></div>${moverCardActions('market','rankFallers',rf)}</div>${moverRows(applyMoverPool(rpF.rankFallers,'market','rankFallers'),'rank')}</div>
    </div>
  </section>
  <div id="vhMarketIntelligence">${marketIntelligenceMarkup()}</div>
  ${archivedEraBoard(m)}`;
}
function renderFullMarketHistory(){
  const box=document.getElementById('vhContent');if(!box||!marketCache)return;
  const m=marketCache,status=document.getElementById('vhStatus');
  if(status)status.textContent=m.latest?`Tracking since ${dateShort(m.tracking_since)} • Latest snapshot ${dateTime(m.latest)} • ${fmt(m.snapshot_count)} snapshots`:'Initializing first historical snapshot…';
  box.innerHTML=`<div class="notice">Current value and rank columns match Player Values. Historical change columns reflect comparable archived snapshots only.</div><details class="vh-card vh-market-table" open><summary><span>Full Market Value History</span><span class="vh-details-state"><span class="vh-state-open">Open</span><span class="vh-state-close">Close</span></span></summary><div class="vh-sub" style="margin-top:10px">Full Market History Table — sort the complete current market by value or historical movement. Select any player to open their Player Value History.</div><input id="vhMarketSearch" type="search" placeholder="Filter market table…" style="margin:0 0 10px"><div id="vhMarketTable"></div></details>`;
  document.getElementById('vhMarketSearch')?.addEventListener('input',renderMarketTable);
  renderMarketTable();
}
function marketTableRowsMarkup(rows){
  rows=liveMarketRowsV97(rows);
  const historyHint=(r,key)=>r[key+'From']?('Compared since '+dateShort(r[key+'From'])+(key==='delta365'&&r[key+'Available']?' (available verified history; not a full year)':key==='deltaAll'&&r[key+'Available']?' (first verified player observation)':'')):'No verified historical baseline for this player';
  const arrow=r=>Number(r.overallDelta7)>0?'<span class="vh-rank-arrow vh-up" title="Overall rank improved in the last 7 days">▲</span>':Number(r.overallDelta7)<0?'<span class="vh-rank-arrow vh-down" title="Overall rank fell in the last 7 days">▼</span>':'';
  return`<div class="vh-table-wrap"><table class="vh-table"><thead><tr><th data-vh-sort="name">Player</th><th data-vh-sort="value">Value</th><th data-vh-sort="delta1">Value Δ 1D</th><th data-vh-sort="delta7">Value 7D</th><th data-vh-sort="delta30">Value 30D</th><th data-vh-sort="delta365" title="Shows available verified history where fewer than 365 days have been tracked">Value 1Y</th><th data-vh-sort="deltaAll" title="Historical change since the first verified available observation">Value All</th><th data-vh-sort="overall">Overall</th><th data-vh-sort="overallDelta7">Overall Δ 7D</th><th data-vh-sort="posRank">Pos Rank</th><th data-vh-sort="posRankDelta1">Pos Δ 1D</th><th data-vh-sort="posRankDelta7">Pos Δ 1W</th><th data-vh-sort="posRankDelta30">Pos Δ 30D</th><th data-vh-sort="posRankDeltaAll">Pos Δ All</th></tr></thead><tbody>${rows.map(r=>`<tr><td><button class="vh-player-link" data-vh-player="${esc(r.id)}" aria-label="Open ${esc(playerName(r.id))} value history"><span class="vh-player-name-line"><b>${esc(playerName(r.id))}</b><span class="vh-history-cue">View history ↗</span></span><small>${esc(r.pos)} • ${esc(String(state.players?.[String(r.id)]?.team||'FA').toUpperCase())}</small></button></td><td>${fmt(r.value)}</td><td class="${deltaClass(r.delta1)}">${r.delta1==null?'—':signed(r.delta1)}</td><td class="${deltaClass(r.delta7)}">${r.delta7==null?'—':signed(r.delta7)}</td><td class="${deltaClass(r.delta30)}">${r.delta30==null?'—':signed(r.delta30)}</td><td class="${deltaClass(r.delta365)}" title="${esc(historyHint(r,'delta365'))}">${r.delta365==null?'—':signed(r.delta365)}</td><td class="${deltaClass(r.deltaAll)}" title="${esc(historyHint(r,'deltaAll'))}">${r.deltaAll==null?'—':signed(r.deltaAll)}</td><td><span class="vh-overall-cell">#${r.overall}${arrow(r)}</span></td><td class="${deltaClass(r.overallDelta7)}">${r.overallDelta7==null?'—':signed(r.overallDelta7)}</td><td>${esc(r.pos)} #${r.posRank}</td><td class="${deltaClass(r.posRankDelta1)}">${r.posRankDelta1==null?'—':signed(r.posRankDelta1)}</td><td class="${deltaClass(r.posRankDelta7)}">${r.posRankDelta7==null?'—':signed(r.posRankDelta7)}</td><td class="${deltaClass(r.posRankDelta30)}">${r.posRankDelta30==null?'—':signed(r.posRankDelta30)}</td><td class="${deltaClass(r.posRankDeltaAll)}">${r.posRankDeltaAll==null?'—':signed(r.posRankDeltaAll)}</td></tr>`).join('')}</tbody></table></div>`;
}
function sortedMarketRows(rows,query=''){
  const q=norm(query),out=liveMarketRowsV97(rows).filter(r=>!q||norm(playerName(r.id)).includes(q)),key=marketSort.key,dir=marketSort.dir;
  out.sort((a,b)=>{if(key==='name')return dir*String(playerName(a.id)).localeCompare(String(playerName(b.id)));const av=Number(a[key]),bv=Number(b[key]);if(!Number.isFinite(av)&&!Number.isFinite(bv))return 0;if(!Number.isFinite(av))return 1;if(!Number.isFinite(bv))return-1;return dir*(av-bv)});
  return out;
}
function renderMarketTable(){
  const host=document.getElementById('vhMarketTable');if(!host||!marketCache)return;
  const rows=sortedMarketRows(liveFullMarketRowsV97(marketCache.marketRows||[]),document.getElementById('vhMarketSearch')?.value||'');
  host.innerHTML=marketTableRowsMarkup(rows);
}
// League Hub's independently verified completed-week awards are canonical.
// Read them directly from the same-origin public endpoint: a server-side
// value-history -> league-hub fetch can fail on a protected Deploy Preview even
// when the browser can read both endpoints. Never impose a badge count limit.
let canonicalPlayerAwardRecordsCache=null,canonicalPlayerAwardRecordsAt=0,canonicalPlayerAwardRecordsPending=null;
async function canonicalPlayerAwardRecords(){
 if(canonicalPlayerAwardRecordsCache&&Date.now()-canonicalPlayerAwardRecordsAt<30000)
  return canonicalPlayerAwardRecordsCache;
 if(canonicalPlayerAwardRecordsPending)return canonicalPlayerAwardRecordsPending;
 canonicalPlayerAwardRecordsPending=(async()=>{
  const response=await fetch('/.netlify/functions/league-hub?weekly_awards=1',
   {cache:'no-store',headers:{accept:'application/json'}});
  if(!response.ok)throw Error('Verified weekly award readback unavailable');
  const payload=await response.json();
  if(!Array.isArray(payload?.records))throw Error('Verified weekly award records missing');
  canonicalPlayerAwardRecordsCache=payload.records;
  canonicalPlayerAwardRecordsAt=Date.now();
  return payload.records;
 })();
 try{return await canonicalPlayerAwardRecordsPending}
 finally{canonicalPlayerAwardRecordsPending=null}
}
function mergeCanonicalPlayerAwardMilestones(scoring,records,playerId){
 const existing=scoring&&typeof scoring==='object'?scoring:{};
 const original=Array.isArray(existing.weeklyAwards)?existing.weeklyAwards:[];
 const awards=new Map();
 const awardKey=a=>Number(a?.season)+'|'+Number(a?.week)+'|'+
  (String(a?.type||'').includes('defensive')?'defense':'offense');
 for(const a of original){
  if(Number.isInteger(Number(a?.season))&&Number.isInteger(Number(a?.week)))
   awards.set(awardKey(a),a);
 }
 for(const record of Array.isArray(records)?records:[]){
  const year=Number(record?.season),week=Number(record?.week);
  if(!Number.isInteger(year)||!Number.isInteger(week)||week<1||week>18)continue;
  const sleeperVerified=record?.award_source==='sleeper-finalized-matchups'&&
   Number(record?.verified_roster_count)===32;
  const newsroomVerified=Number(record?.newsroom_editorial_revision)>=39&&
   record?.newsroom_engine==='v31-forward';
  if(!sleeperVerified&&!newsroomVerified)continue;
  for(const [group,type,title] of [
   ['offense','offensive-player-of-week','Top Offensive Scorer'],
   ['defense','defensive-player-of-week','Top Defensive Scorer']
  ]){
   const winner=record?.players_of_week?.[group];
   if(String(winner?.player_id||'')!==String(playerId)||winner?.points==null||
     !Number.isFinite(Number(winner.points)))continue;
   const key=year+'|'+week+'|'+group,previous=awards.get(key);
   awards.set(key,{...previous,type,title,season:year,week,
     points:Number(Number(winner.points).toFixed(2)),
     week_started_at:previous?.week_started_at||record?.week_started_at||null});
  }
 }
 return {...existing,weeklyAwards:[...awards.values()].sort((a,b)=>
  Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week)||
  String(a.type).localeCompare(String(b.type)))};
}
function scoringMilestonesRows(scoring,loading=false){
  if(!scoring){
    const msg=loading?'Loading completed-week scoring in the background…':'Scoring milestones unavailable; historical value and rank records remain available.';
    return '<div class="vh-feed-row"><span class="vh-milestone-label">Scoring milestones<span class="vh-milestone-time">'+esc(msg)+'</span></span><b>'+ (loading?'…':'—') +'</b></div>';
  }
  const weeks=[
    ['Highest points in a week',scoring.highWeek,
      scoring.highWeek?scoring.highWeek.season+' Week '+scoring.highWeek.week:'No recorded NFL week yet'],
    ['Highest points in a season',scoring.highSeason,
      scoring.highSeason?scoring.highSeason.season+' • '+scoring.highSeason.games+' games':'No qualifying 8+ game season yet'],
    ['Highest PPG in qualifying season',scoring.highPpg,
      scoring.highPpg?scoring.highPpg.season+' • '+scoring.highPpg.games+' games':'No qualifying 8+ game season yet']
  ];
  const rows=weeks.map(([title,record,when])=>
    '<div class="vh-feed-row"><span class="vh-milestone-label">'+esc(title)+
    '<span class="vh-milestone-time">'+esc(when)+'</span></span><b>'+
    (record&&Number.isFinite(Number(record.points))?Number(record.points).toFixed(2):'—')+'</b></div>').join('');
  const awards=(Array.isArray(scoring.weeklyAwards)?scoring.weeklyAwards:[]).map(a=>
    '<div class="vh-feed-row"><span class="vh-milestone-label">'+esc(a.title||'Player of the Week')+
    '<span class="vh-milestone-time">'+esc(String(a.season))+' Week '+esc(String(a.week))+
    (a.week_started_at?' • '+esc(dateShort(a.week_started_at)):'')+
    '</span></span><span class="vh-milestone-award">🏅 '+
    (a.points!=null&&Number.isFinite(Number(a.points))?Number(a.points).toFixed(2):'—')+' pts</span></div>').join('');
  return rows+awards+(loading?'<div class="vh-feed-row" role="status">Loading completed-week scoring in the background…</div>':'');
}
async function loadPlayerScoring(id){
  const key=String(id);
  let canonicalRecords=null;
  // Render either verified source as soon as it arrives. A slow, protected,
  // or failed stats request must not hide independently verified League Hub
  // weekly badges. Keep every prior award when a source returns stale data.
  const applyUpdate=(scoring,records)=>{
    const previous=playerScoringCache.get(key);
    const next=mergeCanonicalPlayerAwardMilestones(
      scoring&&typeof scoring==='object'?scoring:previous,records,key);
    const keys=new Set((next.weeklyAwards||[]).map(a=>
      Number(a.season)+'|'+Number(a.week)+'|'+String(a.type)));
    for(const award of previous?.weeklyAwards||[]){
      const awardKey=Number(award.season)+'|'+Number(award.week)+'|'+String(award.type);
      if(!keys.has(awardKey)){next.weeklyAwards.push(award);keys.add(awardKey)}
    }
    // A second stats response may contain a stale cached score; the published
    // canonical weekly winner always overrides that same season/week award.
    if(canonicalRecords)next.weeklyAwards=
      mergeCanonicalPlayerAwardMilestones(next,canonicalRecords,key).weeklyAwards;
    next.weeklyAwards.sort((a,b)=>Number(b.season)-Number(a.season)||
      Number(b.week)-Number(a.week)||String(a.type).localeCompare(String(b.type)));
    playerScoringCache.set(key,next);
    playerScoringCacheAt.set(key,Date.now());
    if(currentView!=='player'||String(currentPlayerId)!==key)return;
    const target=document.getElementById('vhScoringMilestones');
    if(target)target.innerHTML=scoringMilestonesRows(next,!playerScoringCompleteAt.has(key));
  };
  const awardsTask=canonicalPlayerAwardRecords().then(records=>{
    canonicalRecords=records;
    applyUpdate(null,records);
  }).catch(error=>console.warn('Canonical Player-of-the-Week readback unavailable',error));
  const scoringTask=scoringFetch(key,{requireCompleteReadback:true}).then(data=>{
    const value=data?.scoring_milestones;
    if(value&&typeof value==='object'){playerScoringCompleteAt.set(key,Date.now());applyUpdate(value,canonicalRecords)}
    else if(!playerScoringCache.has(key))applyUpdate(null,canonicalRecords);
  }).catch(error=>{
    console.warn('Player scoring milestones unavailable',key,error);
    if(!playerScoringCache.has(key))applyUpdate(null,canonicalRecords);
  });
  await Promise.allSettled([awardsTask,scoringTask]);
}
const PLAYER_WEEKLY_BADGE_REFRESH_MS=60000;
function refreshVisiblePlayerWeeklyBadges(){
 const panel=document.getElementById('valueHistory');
 if(currentView!=='player'||!currentPlayerId||document.hidden||!panel||panel.hidden)return;
 if(Date.now()-(playerScoringCacheAt.get(String(currentPlayerId))||0)<PLAYER_WEEKLY_BADGE_REFRESH_MS)return;
 loadPlayerScoring(String(currentPlayerId)).catch(error=>
  console.warn('player-weekly-badges-visible-refresh-unavailable',String(error?.message||error)));
}
function installPlayerWeeklyBadgeRefresh(){
 setInterval(refreshVisiblePlayerWeeklyBadges,PLAYER_WEEKLY_BADGE_REFRESH_MS);
 window.addEventListener('focus',refreshVisiblePlayerWeeklyBadges);
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)refreshVisiblePlayerWeeklyBadges();
 });
 window.addEventListener('fll:canonical-values-ready',refreshVisiblePlayerWeeklyBadges);
 window.addEventListener('fll:valuation-refreshed',refreshVisiblePlayerWeeklyBadges);
}
function createHistoricalDeliveryLoader({enabled,fetchData,verifyDigest,install,now=()=>Date.now()}){
 let pending=null,loaded=false,retryAt=0;
 return function load(){
  if(!enabled()||loaded||now()<retryAt)return Promise.resolve(false);
  if(pending)return pending;
  pending=Promise.resolve().then(fetchData).then(async data=>{
   if(data?.schema!==1||data.kind!=='ffl-historical-delivery-candidate'||!/^[a-f0-9]{64}$/.test(data.digest)||data.production?.schema!==1||data.production.mode!=='expanded-candidate'||data.production.productionTotalsVerified!==false||data.production.franchiseContinuityVerified!==false||data.production.ownershipCoverageVerified!==false||data.production.transactionWeekMappingVerified!==false||data.acquisition?.schema!==1||data.acquisition.franchiseContinuityVerified!==false||!Array.isArray(data.production.players)||!Array.isArray(data.production.franchises)||data.production.franchises.length!==32||!Array.isArray(data.production.coverage)||!Array.isArray(data.acquisition.assets)||!Array.isArray(data.acquisition.franchises))throw Error('Invalid historical delivery envelope');
   const {digest,...body}=data;if(!await verifyDigest(body,digest))throw Error('Historical digest mismatch');
   install(data);loaded=true;return true;
  }).catch(()=>{retryAt=now()+60000;return false;}).finally(()=>{pending=null;});
  return pending;
 };
}
const loadHistoricalDeliveryCandidate=createHistoricalDeliveryLoader({
 enabled:()=>globalThis.__FFL_ENABLE_HISTORICAL_DELIVERY_CANDIDATE__===true&&!globalThis.__FFL_LOCAL_HISTORICAL_SNAPSHOT__&&!globalThis.__FFL_LOCAL_ACQUISITION_SNAPSHOT__,
 fetchData:async()=>{const r=await fetch('/data/historical-delivery-candidate.json',{cache:'no-cache',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Historical candidate unavailable');const raw=await r.text();if(raw.length>2000000)throw Error('Historical candidate too large');return JSON.parse(raw);},
 verifyDigest:async(body,digest)=>{if(digest!=='1cf712014780b69b7c908cbea4d020c48487dd50fb7def822414aacd7829a5a3')return false;const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(body)));return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')===digest;},
 install:data=>{globalThis.__FFL_LOCAL_HISTORICAL_SNAPSHOT__=data.production;globalThis.__FFL_LOCAL_ACQUISITION_SNAPSHOT__=data.acquisition;}
});
function createAcquisitionProductionExtensionLoader({enabled,fetchData,verifyDigest,install,now=()=>Date.now()}){
 let pending=null,loaded=false,retryAt=0;
 return function load(){
  if(!enabled()||loaded||now()<retryAt)return Promise.resolve(false);
  if(pending)return pending;
  pending=Promise.resolve().then(fetchData).then(async data=>{
   if(data?.schema!==1||data.kind!=='ffl-acquisition-production-extension'||data.baseDigest!=='1cf712014780b69b7c908cbea4d020c48487dd50fb7def822414aacd7829a5a3'||data.productionTotalsVerified!==false||data.franchiseContinuityVerified!==false||data.matchedStarts!==2930||data.unresolvedStarts!==230||!Array.isArray(data.assets)||data.assets.length!==1060||!Array.isArray(data.franchises)||data.franchises.length!==31||!Array.isArray(data.coverage)||JSON.stringify(data.coverage.map(c=>[c.season,c.completedThrough]))!=='[[2024,17],[2025,17],[2026,15]]')throw Error('Invalid acquisition production extension');
   const {digest,...body}=data;if(digest!=='8e9f03ffed4ad60acbb8ab9cdef21cdca6b7b4ba31cf286511cbad77993b38a6'||!await verifyDigest(body,digest))throw Error('Extension digest mismatch');
   install(data);loaded=true;return true;
  }).catch(()=>{retryAt=now()+60000;return false;}).finally(()=>{pending=null;});
  return pending;
 };
}
const loadAcquisitionProductionExtension=createAcquisitionProductionExtensionLoader({
 enabled:()=>globalThis.__FFL_ENABLE_HISTORICAL_DELIVERY_CANDIDATE__===true&&globalThis.__FFL_ENABLE_ACQUISITION_PRODUCTION_EXTENSION__===true&&!globalThis.__FFL_LOCAL_ACQUISITION_PRODUCTION_EXTENSION__,
 fetchData:async()=>{const r=await fetch('/data/acquisition-production-extension.json',{cache:'no-cache',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Extension unavailable');const raw=await r.text();if(raw.length>2000000)throw Error('Extension too large');return JSON.parse(raw);},
 verifyDigest:async(body,digest)=>{const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(body)));return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')===digest;},
 install:data=>{globalThis.__FFL_LOCAL_ACQUISITION_PRODUCTION_EXTENSION__=data;}
});
function loadHistoricalProductionCandidates(){
 return Promise.all([loadHistoricalDeliveryCandidate(),loadAcquisitionProductionExtension()]).then(results=>results.some(Boolean));
}
function acquisitionProductionCandidateMarkup(snapshot,id,kind){
 if(snapshot?.schema!==1||snapshot.productionTotalsVerified!==false||snapshot.franchiseContinuityVerified!==false||!Array.isArray(snapshot.assets)||!Array.isArray(snapshot.franchises))return '';
 const number=n=>n===null?'Unavailable':Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):'Unavailable';
 const sum=(rs,k)=>{const valid=rs.filter(r=>Number.isFinite(r[k]));return valid.length?valid.reduce((n,r)=>n+r[k],0):null;};
 let title,rows,coverage;
 if(kind==='team'){
  const matches=snapshot.franchises.filter(r=>r.currentRosterId===String(id));if(matches.length!==1)return '';
  const r=matches[0];title='Acquisition production — franchise';
  rows=[['Observed points gained',r.pointsGained],['Observed points surrendered',r.pointsSurrendered],['Observed net production',r.observedNet],['Allocated acquisition cost',r.allocatedCost],['Matched acquisition cost',r.pairedCost],['Matched starter points',r.pairedPoints],['Points per 1,000 matched value',r.observedPointsPer1000]];
  coverage=r.observedReceivedAssets+'/'+r.receivedAssets+' received assets with observed production; '+r.observedSurrenderedAssets+'/'+r.surrenderedAssets+' surrendered assets with observed production; '+r.pairedAssets+' positive-cost production pairs.';
 }else{
  const rs=snapshot.assets.filter(a=>a.playerId===String(id));if(!rs.length)return '';
  const paired=rs.filter(a=>Number.isFinite(a.observedPoints)&&a.allocatedCost>0),cost=sum(paired,'allocatedCost'),points=sum(paired,'observedPoints');
  title='Acquisition production — player';
  rows=[['Observed starter appearances',sum(rs,'observedStarts')],['Observed starter points',sum(rs,'observedPoints')],['Allocated acquisition cost',sum(rs,'allocatedCost')],['Matched acquisition cost',cost],['Matched starter points',points],['Points per 1,000 matched value',cost>0?1000*points/cost:null]];
  coverage=rs.filter(a=>a.observedPoints!==null).length+'/'+rs.length+' acquisitions with observed production; '+paired.length+' positive-cost production pairs. Includes final traded-pick conversions where linked.';
 }
 return '<details class="vh-card"><summary><b>'+esc(title)+'</b></summary><div class="vh-sub">Historical candidate · 2024–25 through Week 17; 2026 through Week 15. '+esc(coverage)+' 230 league-wide starter credits unresolved. Observed subsets only; not complete returns or hypothetical lost lineup points. Franchise continuity and production attribution pending certification.</div><div class="vh-table-wrap"><table class="vh-table"><tbody>'+rows.map(([label,value])=>'<tr><th>'+esc(label)+'</th><td>'+esc(number(value))+'</td></tr>').join('')+'</tbody></table></div></details>';
}
async function loadPlayer(id){
  const key=String(id),sequence=++playerProfileLoadSequence;
  const box=document.getElementById('vhContent');if(!box)return;
  // Start the independent full scoring read at navigation time, not after the history network request.
  const historicalRead=loadHistoricalProductionCandidates();
  const scoringRead=currentView==='player'&&String(currentPlayerId)===key?loadPlayerScoring(key):Promise.resolve();
  // Never leave another player's profile visible while changing selection.
  // A valid navigation cache resolves this placeholder in the next microtask.
  box.innerHTML='<div class="vh-empty">Loading player history…</div>';
  try{
    const data=await historyFetch(key),pts=Array.isArray(data.points)?data.points:[];
    // An older fetch cannot repaint a newer player selection or another tab.
    if(sequence!==playerProfileLoadSequence||currentView!=='player'||String(currentPlayerId)!==key)return;
    // Partial history responses must not overwrite awards already painted by either source.
    if(data.scoring_milestones&&!playerScoringCache.has(key))playerScoringCache.set(key,data.scoring_milestones);
    renderPlayerProfile(key,pts,'ALL');
    historicalRead.then(changed=>{if(!changed||sequence!==playerProfileLoadSequence||currentView!=='player'||String(currentPlayerId)!==key)return;const period=document.querySelector('#vhContent .vh-periods button:not(.secondary)')?.dataset.vhPeriod||'ALL';renderPlayerProfile(key,pts,period);});
    await scoringRead;
  }catch{
    if(sequence===playerProfileLoadSequence&&currentView==='player'&&String(currentPlayerId)===key)
      box.innerHTML='<div class="notice">Historical data is temporarily unavailable. Current values and all trade tools are unaffected.</div>';
  }
}

function leagueTeamIds(){
  const ids=new Set();for(const a of state.allAssets||[])if(a?.owner!=null)ids.add(String(a.owner));
  return[...ids].sort((a,b)=>String(teamName(a)).localeCompare(String(teamName(b))));
}
function renderPlayerHistoryHub(){
  currentView='playerHub';syncSubnav();setPrimaryPlayerSearchVisible(false);currentPlayerId=null;
  const box=document.getElementById('vhContent');if(!box)return;
  const ids=leagueTeamIds(),selected=playerHistoryTeamId&&ids.includes(String(playerHistoryTeamId))?String(playerHistoryTeamId):'';
  const input=document.getElementById('vhSearch'),results=document.getElementById('vhResults');
  if(input)input.value='';if(results)results.innerHTML='';
  const status=document.getElementById('vhStatus');if(status)status.textContent='';
  box.innerHTML=`
    <div class="vh-card vh-player-history-choice">
      <div class="vh-card-head"><div><h3>Player Value History</h3><div class="vh-sub">Search for a player to open that player's full Value History.</div></div></div>
      <div class="vh-search-wrap">
        <label for="vhPlayerHistorySearch"><b>Search Player Value History</b></label>
        <input id="vhPlayerHistorySearch" type="search" placeholder="Search a player…" autocomplete="off">
        <div id="vhPlayerHistoryResults" class="vh-search-results"></div>
      </div>
    </div>
    <div class="vh-card vh-player-history-choice">
      <div class="vh-card-head"><div><h3>View your team's value history</h3><div class="vh-sub">Choose a fantasy team to browse its current roster using the exact same Market Value History table as Track My Team.</div></div></div>
      <div class="vh-team-toolbar"><label><b>Fantasy team</b><select data-vh-player-history-team><option value="">Select a team…</option>${ids.map(id=>`<option value="${esc(id)}" ${selected===id?'selected':''}>${esc(teamName(id))}</option>`).join('')}</select></label></div>
    </div>
    <div id="vhPlayerHistoryTeam"></div>`;
  const hubInput=document.getElementById('vhPlayerHistorySearch'),hubResults=document.getElementById('vhPlayerHistoryResults');
  hubInput?.addEventListener('input',()=>renderSearchResults(hubInput.value,hubResults));
  hubResults?.addEventListener('click',e=>{const b=e.target.closest('button[data-vh-id]');if(!b)return;selectPlayer(b.dataset.vhId)});
  if(selected)loadPlayerHistoryTeamRoster();
}
function renderPlayerHistoryTeamRoster(){
  const host=document.getElementById('vhPlayerHistoryTeam');if(!host||!marketCache||!playerHistoryTeamId)return;
  const owned=new Set((state.allAssets||[]).filter(a=>a?.type==='player'&&String(a.owner)===String(playerHistoryTeamId)).map(a=>String(a.id)));
  const rows=sortedMarketRows(liveFullMarketRowsV97(marketCache.marketRows||[]).filter(r=>owned.has(String(r.id))));
  host.innerHTML=`<div class="vh-card"><div class="vh-card-head"><div><h3>${esc(teamName(playerHistoryTeamId))} — Player Value History</h3><div class="vh-sub">${rows.length} current players • exact same columns and Market Value History data used in Track My Team</div></div></div>${marketTableRowsMarkup(rows)}</div>`;
}
async function loadPlayerHistoryTeamRoster(){
  currentView='playerHub';syncSubnav();const host=document.getElementById('vhPlayerHistoryTeam');if(!host)return;
  if(!playerHistoryTeamId){host.innerHTML='';return}
  host.innerHTML='<div class="vh-card"><div class="vh-empty">Loading roster from Market Value History…</div></div>';
  try{await ensureMarketCache(!marketCache)}catch{host.innerHTML='<div class="notice">Player Value History is temporarily unavailable. Current values and all trade tools are unaffected.</div>';return}
  if(currentView==='playerHub')renderPlayerHistoryTeamRoster();
}
function renderTrackMyTeam(){
  currentView='team';syncSubnav();setPrimaryPlayerSearchVisible(true);currentPlayerId=null;
  const box=document.getElementById('vhContent');if(!box)return;
  const ids=leagueTeamIds(),selected=trackedTeamId&&ids.includes(String(trackedTeamId))?String(trackedTeamId):'';
  const status=document.getElementById('vhStatus');if(status)status.textContent='Track a league roster using the same data as Full Market Value History.';
  box.innerHTML=`<div class="vh-card vh-team-picker"><div class="vh-card-head"><div><h3>Track My Team</h3><div class="vh-sub">Select one of the 32 league teams. This table is the Full Market Value History dataset filtered to that team's current players.</div></div></div><div class="vh-team-toolbar"><label><b>Fantasy team</b><select data-vh-team-select><option value="">Select a team…</option>${ids.map(id=>`<option value="${esc(id)}" ${selected===id?'selected':''}>${esc(teamName(id))}</option>`).join('')}</select></label></div></div><div id="vhTrackedTeam"></div>`;
  if(selected)loadTrackedTeam();
}
async function loadTrackedTeam(){
  currentView='team';syncSubnav();const host=document.getElementById('vhTrackedTeam');if(!host)return;
  if(!trackedTeamId){host.innerHTML='';return}
  const historicalTeamId=String(trackedTeamId),historicalRead=loadHistoricalProductionCandidates(),isCurrent=()=>currentView==='team'&&String(trackedTeamId)===historicalTeamId&&document.getElementById('vhTrackedTeam')===host;
  host.innerHTML='<div class="vh-card"><div class="vh-empty">Refreshing team market history…</div></div>';
  const ids=(state.allAssets||[]).filter(a=>a?.type==='player'&&String(a.owner)===String(trackedTeamId)).map(a=>String(a.id));
  let netData={points:[],player_count:ids.length};
  try{const results=await Promise.all([ensureMarketCache(!marketCache),teamNetFetch(ids,trackedTeamId)]);netData=results[1]||netData}catch{try{await ensureMarketCache(!marketCache)}catch{if(isCurrent())host.innerHTML='<div class="notice">Team market history is temporarily unavailable. Current values and all trade tools are unaffected.</div>';return}}
  if(!isCurrent())return;
  renderTrackedTeamTable(netData);
  historicalRead.then(changed=>{if(changed&&isCurrent())renderTrackedTeamTable(netData);});
  if(!tradeHistoryCache){const teamAtLoad=String(trackedTeamId);tradeHistoryFetch().then(()=>{if(isCurrent()&&String(trackedTeamId)===teamAtLoad)renderTrackedTeamTable(netData)}).catch(()=>{})}
}
function teamNetPointTradeMap(teamId,points){
  const id=String(teamId||''),auth=(points||[]).filter(p=>p?.teamSnapshot===true&&p?.t&&Number.isFinite(Number(p.value))).slice().sort((a,b)=>String(a.t).localeCompare(String(b.t))),map=new Map();
  if(auth.length<2||!tradeHistoryCache||!id)return map;
  const trades=(tradeHistoryCache.trades||[]).filter(t=>(t.roster_ids||[]).map(String).includes(id));
  for(let i=1;i<auth.length;i++){
    const prev=auth[i-1],cur=auth[i],a=new Date(prev.t).getTime(),b=new Date(cur.t).getTime();
    if(chartEraChange(prev,cur))continue; // Never attribute a model repricing to a trade.
    if(!Number.isFinite(a)||!Number.isFinite(b))continue;
    const events=trades.filter(t=>{const tm=new Date(t?.created||0).getTime();return Number.isFinite(tm)&&tm>a&&tm<=b}).map(t=>({id:String(t.id||''),date:dateShort(t.created),counterparts:(t.roster_ids||[]).map(String).filter(x=>x!==id).map(x=>historicalTradeTeamName(t,x)).join(' / ')||'another team'}));
    if(events.length)map.set(String(cur.t),{events,change:Math.round(Number(cur.value)-Number(prev.value))});
  }
  return map;
}
function teamNetChart(points){
  const pts=(points||[]).filter(p=>Number.isFinite(Number(p?.value))&&p?.t);
  if(!pts.length)return'<div class="vh-empty">Net-value history will appear after a completed Value History snapshot.</div>';
  const tradeMap=teamNetPointTradeMap(trackedTeamId,pts),vals=pts.map(p=>Number(p.value)),min=Math.min(...vals),max=Math.max(...vals);
  const draw=(mobile=false)=>{const pad=mobile?Math.max(25,(max-min)*.15):Math.max(200,(max-min)*.12),lo=Math.max(0,min-pad),hi=max+pad,W=mobile?420:900,H=mobile?170:142,L=mobile?54:70,R=mobile?10:18,T=mobile?15:12,B=mobile?28:30,n=Math.max(1,pts.length-1),
    x=i=>L+(W-L-R)*(i/n),y=v=>T+(H-T-B)*(1-(Number(v)-lo)/Math.max(1,hi-lo)),first=pts[0],last=pts[pts.length-1],
    path=chartEraPath(pts,'value',160,x,y),
    connectors=chartEraConnectors(pts,'value',x,y,'vh-net-line'),
    hover=chartHoverLayer(pts,'net',{W,H,L,R,T,B,y,field:'value',tradeMap,label:'Overall Net Value'});
    return`<svg class="${mobile?'vh-mobile-chart':'vh-desktop-chart'}" ${mobile?'style="display:none"':''} viewBox="0 0 ${W} ${H}" role="img" aria-label="Overall Net Value history"><line class="vh-net-axis" x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}"/><line class="vh-net-axis" x1="${L}" y1="${T}" x2="${L}" y2="${H-B}"/><text class="vh-net-axis-text" x="${L-8}" y="${T+4}" text-anchor="end">${fmt(Math.round(hi))}</text><text class="vh-net-axis-text" x="${L-8}" y="${H-B}" text-anchor="end">${fmt(Math.round(lo))}</text><text class="vh-net-axis-text" x="${L}" y="${H-8}">${esc(dateShort(first.t))}</text><text class="vh-net-axis-text" x="${W-R}" y="${H-8}" text-anchor="end">${esc(dateShort(last.t))}</text><path class="vh-net-line" d="${path}"/>${connectors}${hover}</svg>`;};
  return`<div class="vh-net-chart">${draw()}${draw(true)}<div class="vh-chart-tooltip" style="display:none"></div></div>`;
}
function currentTeamNetStandings(){
  const rows=currentRows(),marketById=new Map((marketCache?.marketRows||[]).map(r=>[String(r.id),r])),valueById=new Map(rows.map(r=>[String(r.id),Number(r.value)||0])),totals=new Map();
  for(const t of state.teams||[])totals.set(String(t.id),{value:0,delta7:0,delta30:0,count:0,known7:0,known30:0});
  for(const a of state.allAssets||[]){
    if(a?.type!=='player')continue;const owner=String(a.owner||''),bucket=totals.get(owner);if(!bucket)continue;
    const id=String(a.id),value=valueById.get(id)||0,m=marketById.get(id);bucket.value+=value;bucket.count++;
    if(m?.delta7!=null&&Number.isFinite(Number(m.delta7))){bucket.delta7+=Number(m.delta7);bucket.known7++}
    if(m?.delta30!=null&&Number.isFinite(Number(m.delta30))){bucket.delta30+=Number(m.delta30);bucket.known30++}
  }
  const all=[...totals].map(([id,x])=>({id,name:teamName(id),value:Math.round(x.value),delta7:x.known7?Math.round(x.delta7):null,delta30:x.known30?Math.round(x.delta30):null,coverage7:x.count?x.known7/x.count:0,coverage30:x.count?x.known30/x.count:0}));
  all.sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name));all.forEach((x,i)=>x.rank=i+1);
  const rankBaseline=(period)=>{
    const coverageKey=period==='7D'?'coverage7':'coverage30',deltaKey=period==='7D'?'delta7':'delta30';
    if(!all.every(x=>x[coverageKey]===1))return new Map();
    const base=all.map(x=>({id:x.id,value:x.value-x[deltaKey]})).sort((a,b)=>b.value-a.value||String(a.id).localeCompare(String(b.id))),map=new Map();
    base.forEach((x,i)=>map.set(x.id,i+1));return map;
  };
  const r7=rankBaseline('7D'),r30=rankBaseline('30D');
  for(const x of all){x.rankDelta7=r7.has(x.id)?r7.get(x.id)-x.rank:null;x.rankDelta30=r30.has(x.id)?r30.get(x.id)-x.rank:null}
  return all;
}
function teamNetNeighbors(){
  const all=currentTeamNetStandings(),idx=all.findIndex(x=>String(x.id)===String(trackedTeamId));
  if(idx<0)return{all,neighbors:[]};
  return{all,neighbors:[...all.slice(Math.max(0,idx-2),idx),all[idx],...all.slice(idx+1,idx+3)]};
}
function sortedTeamNetRows(){
  const all=currentTeamNetStandings(),key=teamNetSort.key,dir=teamNetSort.dir;
  return all.slice().sort((a,b)=>{
    if(key==='name')return dir*a.name.localeCompare(b.name);
    const av=a[key],bv=b[key];if(av==null&&bv==null)return a.rank-b.rank;if(av==null)return 1;if(bv==null)return-1;
    return dir*(Number(av)-Number(bv))||a.rank-b.rank;
  });
}
function teamNetSortHeader(label,key){const active=teamNetSort.key===key,arrow=active?(teamNetSort.dir>0?' ▲':' ▼'):'';return`<button type="button" class="vh-team-net-sort" data-vh-team-net-sort="${key}">${label}${arrow}</button>`}
function openTeamNetChoice(teamId,trigger=null){
  const modal=document.getElementById('vhMoverModal');
  const id=String(teamId||'');
  const team=currentTeamNetStandings().find(t=>String(t.id)===id);
  if(!modal||!team)return;
  modal.querySelector('.vh-team-net-choice-overlay')?.remove();
  const overlay=document.createElement('div');
  overlay.className='vh-team-net-choice-overlay';
  overlay.returnFocusTo=trigger;
  overlay.innerHTML=`<div class="vh-team-net-choice-panel" role="dialog" aria-modal="true" aria-label="${esc(team.name)} history options">
    <h4>${esc(team.name)}</h4>
    <p>Which history would you like to view?</p>
    <button type="button" data-vh-team-net-choice="values" data-vh-team-net-id="${esc(id)}">Team Value History</button>
    <button type="button" data-vh-team-net-choice="trades" data-vh-team-net-id="${esc(id)}">Trade History</button>
    <button type="button" class="vh-team-net-choice-cancel" data-vh-team-net-choice="cancel">Cancel — back to comparison</button>
  </div>`;
  modal.appendChild(overlay);
  overlay.querySelector('[data-vh-team-net-choice="values"]')?.focus();
}
function useTeamNetChoice(action,teamId){
  if(action==='cancel'){
    const overlay=document.querySelector('#vhMoverModal .vh-team-net-choice-overlay');
    const trigger=overlay?.returnFocusTo;
    overlay?.remove();
    trigger?.focus();
    return;
  }
  const id=String(teamId||'');
  if(!id||!currentTeamNetStandings().some(t=>String(t.id)===id))return;
  if(action==='values'){
    closeMoverModal();
    trackedTeamId=id;
    renderTrackMyTeam();
  }else if(action==='trades'){
    closeMoverModal();
    openTradeHistoryTab(id);
  }
}
function openTeamNetModal(){
  closeMoverModal();const all=sortedTeamNetRows(),wrap=document.createElement('div');wrap.id='vhMoverModal';wrap.className='vh-modal-backdrop';
  const delta=n=>n==null?'—':`<span class="${deltaClass(n)}">${signed(n)}</span>`;
  wrap.innerHTML=`<div class="vh-modal" role="dialog" aria-modal="true" aria-label="All team net values"><div class="vh-modal-head"><div><h3>All 32 Teams — Overall Net Value</h3><div class="vh-sub">Current totals plus current-roster value movement from stored Value History snapshots. Rank change appears only when every current roster asset has baseline coverage.</div></div><button type="button" class="secondary small" data-vh-modal-close>Close</button></div><div class="vh-modal-body"><div class="vh-team-net-table"><div class="vh-team-net-row vh-team-net-head"><div>Rank</div><div>${teamNetSortHeader('Team name','name')}</div><div>${teamNetSortHeader('Total value','value')}</div><div>${teamNetSortHeader('7D Δ','delta7')}</div><div>${teamNetSortHeader('30D Δ','delta30')}</div><div>${teamNetSortHeader('30D Rank Δ','rankDelta30')}</div></div>${all.map(t=>`<div class="vh-team-net-row"><div>#${t.rank}</div><div><button type="button" class="vh-team-net-team-link" data-vh-team-net-menu="${esc(t.id)}" aria-label="Open ${esc(t.name)} team history options">${esc(t.name)}<span aria-hidden="true"> ↗</span></button></div><div>${fmt(t.value)}</div><div>${delta(t.coverage7?t.delta7:null)}</div><div>${delta(t.coverage30?t.delta30:null)}</div><div>${delta(t.rankDelta30)}</div></div>`).join('')}</div></div></div>`;
  (document.getElementById('vhLazy')||document.getElementById('valueHistory')||document.body).appendChild(wrap);
}
window.openValueHistoryLeagueNetModalV476=function(){const go=()=>{if(marketCache){openTeamNetModal();requestAnimationFrame(()=>document.querySelector('#vhMoverModal .vh-modal-body')?.scrollTo({top:0,behavior:'auto'}));return}loadMarket().then(()=>{if(document.getElementById('valueHistory')?.hidden)return;openTeamNetModal();requestAnimationFrame(()=>document.querySelector('#vhMoverModal .vh-modal-body')?.scrollTo({top:0,behavior:'auto'}))}).catch(()=>{})};go()};
function overallNetValueCard(data,teamLabel){
  const pts=Array.isArray(data?.points)?data.points:[],last=pts[pts.length-1],liveTeam=currentTeamNetStandings().find(t=>String(t.id)===String(trackedTeamId)),total=Number(liveTeam?.value)||0,count=Number(liveTeam?.count)||0,
    high=pts.reduce((best,p)=>!best||Number(p.value)>Number(best.value)?p:best,null),low=pts.reduce((best,p)=>!best||Number(p.value)<Number(best.value)?p:best,null),
    {neighbors}=teamNetNeighbors();
  const neighborMarkup=neighbors.map(t=>`<div class="vh-team-neighbor ${String(t.id)===String(trackedTeamId)?'current':''}"><small>${String(t.id)===String(trackedTeamId)?'Selected team':'Nearby team'}</small><b>${esc(t.name)}</b><strong>${fmt(t.value)}</strong></div>`).join('');
  return`<div class="vh-card vh-net-card"><div class="vh-net-head"><div><h3 class="vh-section-heading">Overall Net Value</h3><div class="vh-sub">${esc(teamLabel)} current value uses Player Values; chart preserves recorded team snapshots</div></div><div class="vh-net-total"><small>Current total</small><b>${fmt(total)}</b></div></div><div class="vh-net-metrics"><div class="vh-net-metric"><small>Current net value</small><b>${fmt(total)}</b><span>${count} current players • latest recorded ${last?fmt(last.value):'—'}</span></div><div class="vh-net-metric"><small>All-time high</small><b>${high?fmt(high.value):'—'}</b><span>${high?esc(dateTime(high.t)):'No history yet'}</span></div><div class="vh-net-metric"><small>All-time low</small><b>${low?fmt(low.value):'—'}</b><span>${low?esc(dateTime(low.t)):'No history yet'}</span></div></div>${teamNetChart(pts)}<div class="vh-team-neighbors"><div class="vh-team-neighbors-head"><h4>League Net Value Comparison</h4><button type="button" class="secondary small" data-vh-team-net-all>View all</button></div><div class="vh-team-neighbor-list">${neighborMarkup}</div></div><div class="vh-net-note">Simple addition of the selected team's ${count} current player values. No scarcity, fit, package, Trade Finder, Trade Evaluator, or other adjustments are applied.</div></div>`;
}
function teamTradeNetEvents(teamId,netData,period){
  const id=String(teamId),days=period==='30D'?30:7,pts=(netData?.points||[]).filter(p=>p?.teamSnapshot===true&&p?.t&&Number.isFinite(Number(p.value))).slice().sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  if(pts.length<2||!tradeHistoryCache)return[];
  const latestMs=new Date(pts[pts.length-1].t).getTime(),cutoff=latestMs-days*86400000,trades=(tradeHistoryCache.trades||[]).filter(t=>(t.roster_ids||[]).map(String).includes(id));
  const out=[];
  for(const trade of trades){
    const tm=new Date(trade?.created||0).getTime();if(!Number.isFinite(tm)||tm<cutoff||tm>latestMs)continue;
    let idx=-1;
    for(let i=1;i<pts.length;i++){const prevMs=new Date(pts[i-1].t).getTime(),curMs=new Date(pts[i].t).getTime();if(tm>prevMs&&tm<=curMs){idx=i;break}}
    if(idx<1)continue;
    const point=pts[idx],prev=pts[idx-1];
    if(chartEraChange(prev,point))continue; // Exclude incomparable price transitions.
    const others=(trade.roster_ids||[]).map(String).filter(x=>x!==id).map(x=>historicalTradeTeamName(trade,x));
    out.push({trade,point,prev,change:Math.round(Number(point.value)-Number(prev.value)),counterpart:others.join(' / ')||'another team'});
  }
  return out.sort((a,b)=>String(b.trade.created).localeCompare(String(a.trade.created)));
}
// Always show real completed trades even when archival team totals cannot be
// compared on both sides of the event. Never backfill an invented trade delta.
function teamTradeLinkCoverage(teamId,netData,period,nowMs=Date.now()){
  const id=String(teamId||''),days=period==='30D'?30:7,cutoff=nowMs-days*86400000;
  const points=(netData?.points||[]).filter(p=>p?.teamSnapshot===true&&p?.t&&Number.isFinite(Number(p.value))).slice().sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  const recent=(tradeHistoryCache?.trades||[]).filter(t=>{
    const tm=Date.parse(String(t?.created||''));return Number.isFinite(tm)&&tm>=cutoff&&tm<=nowMs&&(t.roster_ids||[]).map(String).includes(id)
  }).sort((a,b)=>String(b.created).localeCompare(String(a.created)));
  const verified=teamTradeNetEvents(id,netData,period).filter(e=>recent.some(t=>String(t.id)===String(e.trade.id)));
  const linked=new Set(verified.map(e=>String(e.trade.id))),pending=[];
  for(const trade of recent){
    if(linked.has(String(trade.id)))continue;
    const tm=Date.parse(String(trade.created)),before=points.filter(p=>Date.parse(p.t)<tm).at(-1),after=points.find(p=>Date.parse(p.t)>=tm);
    const reason=!before?'No earlier recorded team snapshot':
      !after?'Awaiting a later recorded team snapshot':
      chartEraChange(before,after)?'Valuation-model change between team snapshots':
      'No verified comparable team-snapshot pair';
    const counterparts=(trade.roster_ids||[]).map(String).filter(x=>x!==id).map(x=>historicalTradeTeamName(trade,x)).join(' / ')||'another team';
    pending.push({trade,counterpart:counterparts,reason});
  }
  return{recent,verified,pending,historyReady:!!tradeHistoryCache,
    feedState:String(tradeHistoryCache?.live_trade_feed?.state||'unknown'),
    latestSnapshot:points.at(-1)?.t||null};
}
// Compare the original exchanged player packages, not unrelated roster
// changes. These are raw player values, like team net value; draft picks
// remain in Trade History's separate all-asset comparison.
function teamTradePlayerOutcome(trade,teamId){
 const id=String(teamId),sides=trade?.sides||[],ids=(trade?.roster_ids||[]).map(String);
 if(ids.length!==2||new Set(ids).size!==2||!ids.includes(id)||sides.length!==2||new Set(sides.map(s=>String(s.roster_id))).size!==2||!sides.every(s=>ids.includes(String(s.roster_id))))return null;
 const current=new Map(currentRows().filter(r=>r?.id!=null&&r.value!=null&&Number.isFinite(Number(r.value))).map(r=>[String(r.id),Number(r.value)]));
 const totals=side=>{
  if(!Array.isArray(side.player_ids))return null;
  let then=0,now=0;
  for(const pid of side.player_ids){
   const record=(side.then_players||[]).find(r=>String(r?.id)===String(pid));
   if(record?.value==null||!Number.isFinite(Number(record.value))||!current.has(String(pid)))return null;
   then+=Number(record.value);now+=current.get(String(pid));
  }
  return{then,now,count:side.player_ids.length};
 };
 const received=totals(sides.find(s=>String(s.roster_id)===id)),sent=totals(sides.find(s=>String(s.roster_id)!==id));
 if(!received||!sent||!(received.count+sent.count))return null;
 const atTrade=received.then-sent.then,today=received.now-sent.now;
 return{atTrade:Math.round(atTrade),today:Math.round(today),change:Math.round(today-atTrade)};
}
function teamTradePlayerOutcomeMarkup(trade,teamId){
 const o=teamTradePlayerOutcome(trade,teamId);
 return o?`<div class="vh-team-trade-event-value"><small>Player trade outcome since trade</small><b class="${deltaClass(o.change)}">${signed(o.change)}</b><small>Net at trade: ${signed(o.atTrade)} • Net now: ${signed(o.today)}</small></div>`:'<div class="vh-team-trade-event-value"><small>Player trade outcome since trade</small><b>—</b><small>Complete recorded and current player values required; picks are in Trade History.</small></div>';
}
function teamAttributionCard(owned,netData,teamId){
  const period=teamAttributionPeriod==='30D'?'30D':'7D',key=period==='30D'?'delta30':'delta7',rows=(marketCache?.marketRows||[]).filter(r=>owned.has(String(r.id))&&r?.[key]!=null&&Number.isFinite(Number(r[key]))).map(r=>({...r,move:Number(r[key])}));
  const gains=rows.filter(r=>r.move>0).sort((a,b)=>b.move-a.move).slice(0,5),losses=rows.filter(r=>r.move<0).sort((a,b)=>a.move-b.move).slice(0,5),net=rows.reduce((n,r)=>n+r.move,0),up=gains.reduce((n,r)=>n+r.move,0),down=losses.reduce((n,r)=>n+r.move,0),tradeCoverage=teamTradeLinkCoverage(teamId,netData,period),tradeEvents=tradeCoverage.verified;
  const driver=list=>list.length?list.map(r=>`<div class="vh-driver-row"><div class="vh-driver-main"><div><a href="#" class="vh-driver-name" data-vh-player="${esc(String(r.id))}">${esc(playerName(r.id))}</a><small>${esc(r.pos)} #${r.posRank} • Current value ${fmt(r.value)}</small></div><button type="button" class="vh-player-link vh-driver-chart" data-vh-player="${esc(String(r.id))}"><span class="vh-history-cue">View history ↗</span></button></div><div class="${deltaClass(r.move)}"><b>${signed(r.move)}</b></div></div>`).join(''):'<div class="vh-empty">No qualifying movement in this period.</div>';
  const linkedTradeRows=tradeEvents.map(e=>`<div class="vh-team-trade-event"><div class="vh-team-trade-event-main"><span class="vh-trade-event-badge">Trade</span><div><b>${esc(dateShort(e.trade.created))} • vs. ${esc(e.counterpart)}</b><small>Linked to recorded team net-value point: ${esc(dateTime(e.point.t))}</small></div></div><div class="vh-team-trade-event-value"><small>Team net value</small><b>${fmt(e.point.value)}</b><span class="${deltaClass(e.change)}">${signed(e.change)} from prior team snapshot</span></div>${teamTradePlayerOutcomeMarkup(e.trade,teamId)}<button type="button" class="secondary small" data-vh-open-trade-history data-vh-trade-team="${esc(String(teamId))}">View trade</button></div>`).join('');
  const pendingTradeRows=tradeCoverage.pending.slice(0,8).map(e=>`<div class="vh-team-trade-event vh-team-trade-pending"><div class="vh-team-trade-event-main"><span class="vh-trade-event-badge">Trade</span><div><b>${esc(dateShort(e.trade.created))} • vs. ${esc(e.counterpart)}</b><small>${esc(e.reason)} — no observed net-value change can be assigned to this trade yet</small></div></div><div class="vh-team-trade-event-value"><small>Verified team movement</small><b>—</b></div>${teamTradePlayerOutcomeMarkup(e.trade,teamId)}<button type="button" class="secondary small" data-vh-open-trade-history data-vh-trade-team="${esc(String(teamId))}">View trade</button></div>`).join('');
  const historyHealth=tradeCoverage.feedState==='unavailable'||tradeCoverage.feedState==='partial'
    ?'<div class="vh-empty">Live Sleeper completed-trade check is incomplete; any missing trades are not treated as zero.</div>':'';
  const tradeSummary=tradeCoverage.historyReady
    ?`<div class="vh-sub">${tradeCoverage.recent.length} completed trade${tradeCoverage.recent.length===1?'':'s'} found for this team in the past ${period==='30D'?'30':'7'} days; ${tradeEvents.length} linked to comparable recorded team snapshots. Latest team snapshot: ${tradeCoverage.latestSnapshot?esc(dateTime(tradeCoverage.latestSnapshot)):'none'}.</div>`
    :'<div class="vh-empty">Completed-trade history is loading or unavailable; link coverage cannot yet be determined.</div>';
  const noRecentTrades=tradeCoverage.historyReady&&!tradeCoverage.recent.length&&!historyHealth;
  const tradeRows=noRecentTrades?'<div class="vh-empty">Team did not make trades during the selected window</div>':tradeSummary+linkedTradeRows+pendingTradeRows+historyHealth;
  return`<div class="vh-card"><div class="vh-card-head"><div><h3>What's Happening With My Team</h3><div class="vh-sub">Current-roster value movement plus completed trade events linked to recorded team net-value points. Descriptive only; these observations never change player values or trade calculations.</div></div><div class="vh-card-periods">${['7D','30D'].map(p=>`<button type="button" class="${p===period?'':'secondary '}small" data-vh-team-attribution="${p}">${p}</button>`).join('')}</div></div><div class="vh-attribution-summary"><div class="vh-attribution-stat"><small>Net current-roster change</small><b class="${deltaClass(net)}">${signed(net)}</b></div><div class="vh-attribution-stat"><small>Value gained</small><b class="vh-up">${signed(up)}</b></div><div class="vh-attribution-stat"><small>Value lost</small><b class="vh-down">${signed(down)}</b></div></div><div class="vh-grid-2"><div><h3 class="vh-driver-heading">Biggest positive drivers</h3><div class="vh-driver-list">${driver(gains)}</div></div><div><h3 class="vh-driver-heading">Biggest negative drivers</h3><div class="vh-driver-list">${driver(losses)}</div></div></div><div class="vh-team-trade-events"><div class="vh-team-trade-events-head"><h3>Trade-linked team net-value points</h3>${noRecentTrades?'':'<div class="vh-sub">The snapshot change is observed team net-value movement, not an assumption that the trade alone caused the move. Team-snapshot movement and player trade outcome are separate. Player trade outcome compares the value of received minus sent players at the trade and today, including any valuation-model changes. Draft picks are shown in Trade History.</div>'}</div>${tradeRows}</div></div>`;
}

// Local candidate preview only. No fetch, no new startup dependency.
function franchiseAcquisitionPreviewMarkup(snapshot,id){
 if(snapshot?.schema!==1||snapshot.franchiseContinuityVerified!==false||typeof snapshot.sourceRevision!=='string'||!Array.isArray(snapshot.franchises))return '';
 const matches=snapshot.franchises.filter(r=>Array.isArray(r.seasonRosters)&&r.seasonRosters.some(s=>s.season===2026&&s.rosterId===String(id)));if(matches.length!==1)return '';
 const r=matches[0],count=n=>Number.isSafeInteger(n)&&n>=0,fmtPrice=n=>n===null?'Unavailable':n.toLocaleString('en-US');
 if(![r.transactions,r.pricedTransactions,r.assetAcquisitions,r.pricedAssetAcquisitions].every(count)||!r.transactions||r.pricedTransactions>r.transactions||r.pricedAssetAcquisitions>r.assetAcquisitions)return '';
 const money=['allocatedAcquisitionCost','originalReceivedValue','originalSurrenderedValue'];
 if(r.pricedTransactions?(!money.every(k=>count(r[k]))||r.allocatedAcquisitionCost!==r.originalSurrenderedValue):!money.every(k=>r[k]===null))return '';
 return `<details class="vh-card"><summary><b>Franchise acquisition costs</b> — ${esc(fmtPrice(r.allocatedAcquisitionCost))}</summary><div class="vh-sub">Archived trade candidate · franchise continuity pending certification · ${r.pricedTransactions}/${r.transactions} observed trade sides priced · ${r.pricedAssetAcquisitions}/${r.assetAcquisitions} asset acquisitions priced.</div><div class="vh-table-wrap"><table class="vh-table"><tbody>${[['Allocated acquisition cost',r.allocatedAcquisitionCost],['Original received value',r.originalReceivedValue],['Original surrendered value',r.originalSurrenderedValue]].map(([label,value])=>'<tr><th>'+esc(label)+'</th><td>'+esc(fmtPrice(value))+'</td></tr>').join('')}</tbody></table></div></details>`;
}
function franchiseLegacyPreviewMarkup(snapshot,id){
  if(snapshot?.schema!==1||snapshot.franchiseContinuityVerified!==false||snapshot.productionTotalsVerified!==false||!Array.isArray(snapshot.franchises)||!Array.isArray(snapshot.players)||!Array.isArray(snapshot.coverage))return '';
  const row=snapshot.franchises.find(r=>r.rosterId===String(id));
  if(!row||!row.seasons||!['games','starts','points','tradeStarts','tradePoints'].every(k=>typeof row[k]==='number'&&Number.isFinite(row[k])))return '';
  const f=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const leaders=snapshot.players.flatMap(p=>{
    if(typeof p.playerId!=='string'||!Array.isArray(p.contributions))return [];
    const parts=p.contributions.filter(c=>c.rosterId===String(id));
    if(!parts.length||parts.some(c=>!Number.isFinite(c.points)||!Number.isInteger(c.starts)||c.starts<1))return [];
    return [{id:p.playerId,points:parts.reduce((n,c)=>n+c.points,0),starts:parts.reduce((n,c)=>n+c.starts,0)}];
  }).sort((a,b)=>b.points-a.points||a.id.localeCompare(b.id));
  if(Math.abs(leaders.reduce((n,p)=>n+p.points,0)-row.points)>0.0001||leaders.reduce((n,p)=>n+p.starts,0)!==row.starts)return '';
  const years=Object.entries(row.seasons).sort(([a],[b])=>Number(b)-Number(a));
  if(years.some(([y,r])=>!/^20[0-9]{2}$/.test(y)||!['games','starts','points','tradeStarts','tradePoints'].every(k=>Number.isFinite(r[k]))))return '';
  return `<details class="vh-card"><summary><b>Franchise Legacy</b> — ${esc(f(row.points))} career starter pts</summary><div class="vh-sub">Historical candidate preview · ${esc(snapshot.coverage.map(c=>c.season+' through Week '+c.completedThrough).join(' • '))} · franchise continuity and trade attribution pending certification.</div><div class="vh-sub">${esc(row.games)} eligible games · ${esc(row.starts)} player starts · ${esc(f(row.tradePoints))} trade-attributed points (${esc(row.tradeStarts)} starts)</div><div class="vh-table-wrap"><table class="vh-table"><thead><tr><th>Season</th><th>Games</th><th>Starter points</th><th>Trade-attributed points</th></tr></thead><tbody>${years.map(([y,r])=>`<tr><td>${esc(y)}</td><td>${esc(r.games)}</td><td>${esc(f(r.points))}</td><td>${esc(f(r.tradePoints))}</td></tr>`).join('')}</tbody></table></div><h3>Career starter contributors</h3><div class="vh-sub">Actual recorded starter points, including former players. Not current market value.</div><div class="vh-list">${leaders.slice(0,10).map((p,i)=>`<div class="vh-mover"><div class="vh-ranknum">${i+1}</div><button type="button" class="vh-player-link" data-vh-player="${esc(p.id)}"><b>${esc(playerName(p.id))}</b><small>${p.starts} starts</small></button><b>${esc(f(p.points))}</b></div>`).join('')}</div><details><summary>All career contributors (${leaders.length})</summary><div class="vh-table-wrap"><table class="vh-table"><thead><tr><th>Player</th><th>Starts</th><th>Points</th><th>Pts/start</th></tr></thead><tbody>${leaders.map(p=>`<tr><td><button type="button" class="vh-player-link" data-vh-player="${esc(p.id)}">${esc(playerName(p.id))}</button></td><td>${p.starts}</td><td>${esc(f(p.points))}</td><td>${esc(f(p.points/p.starts))}</td></tr>`).join('')}</tbody></table></div></details></details>`;
}
function renderTrackedTeamTable(netData={points:[]}){
  const host=document.getElementById('vhTrackedTeam');if(!host||!marketCache||!trackedTeamId)return;
  const owned=new Set((state.allAssets||[]).filter(a=>a?.type==='player'&&String(a.owner)===String(trackedTeamId)).map(a=>String(a.id)));
  const rows=sortedMarketRows(liveFullMarketRowsV97(marketCache.marketRows||[]).filter(r=>owned.has(String(r.id))));
  const periodRows=(category,period)=>(marketCache.periods?.[period]?.[category]||[]).filter(r=>owned.has(String(r.id)));
  const vr=teamPeriods.valueRisers,vf=teamPeriods.valueFallers,rr=teamPeriods.rankRisers,rf=teamPeriods.rankFallers,prr=teamPeriods.posRankRisers,prf=teamPeriods.posRankFallers;
  host.innerHTML=`
    ${overallNetValueCard(netData,teamName(trackedTeamId))}
    ${teamAttributionCard(owned,netData,trackedTeamId)}
    ${franchiseLegacyPreviewMarkup(globalThis.__FFL_LOCAL_HISTORICAL_SNAPSHOT__,trackedTeamId)}
    ${franchiseAcquisitionPreviewMarkup(globalThis.__FFL_LOCAL_ACQUISITION_SNAPSHOT__,trackedTeamId)}
    ${acquisitionProductionCandidateMarkup(globalThis.__FFL_LOCAL_ACQUISITION_PRODUCTION_EXTENSION__,trackedTeamId,'team')}
    <div class="vh-grid-2">
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>Top Value Risers — ${periodLabel(vr,marketCache)}</h3><div class="vh-sub">Largest value gains on ${esc(teamName(trackedTeamId))}</div></div>${moverCardActions('team','valueRisers',vr)}</div>${moverRows(applyMoverPool(periodRows('valueRisers',vr),'team','valueRisers'))}</div>
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>Top Value Fallers — ${periodLabel(vf,marketCache)}</h3><div class="vh-sub">Largest value declines on ${esc(teamName(trackedTeamId))}</div></div>${moverCardActions('team','valueFallers',vf)}</div>${moverRows(applyMoverPool(periodRows('valueFallers',vf),'team','valueFallers'))}</div>
    </div>
    <div class="vh-grid-2">
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>Top Rank Risers — ${periodLabel(rr,marketCache)}</h3><div class="vh-sub">Largest overall-rank improvements on ${esc(teamName(trackedTeamId))}</div></div>${moverCardActions('team','rankRisers',rr)}</div>${moverRows(applyMoverPool(periodRows('rankRisers',rr),'team','rankRisers'),'rank')}</div>
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>Top Rank Fallers — ${periodLabel(rf,marketCache)}</h3><div class="vh-sub">Largest overall-rank declines on ${esc(teamName(trackedTeamId))}</div></div>${moverCardActions('team','rankFallers',rf)}</div>${moverRows(applyMoverPool(periodRows('rankFallers',rf),'team','rankFallers'),'rank')}</div>
    </div>
    <div class="vh-grid-2">
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>Top Positional Rank Risers — ${periodLabel(prr,marketCache)}</h3><div class="vh-sub">Largest improvements within each player's position on ${esc(teamName(trackedTeamId))}</div></div>${moverCardActions('team','posRankRisers',prr)}</div>${moverRows(applyMoverPool(periodRows('posRankRisers',prr),'team','posRankRisers'),'posRank')}</div>
      <div class="vh-card vh-mover-card"><div class="vh-card-head"><div><h3>Top Positional Rank Fallers — ${periodLabel(prf,marketCache)}</h3><div class="vh-sub">Largest declines within each player's position on ${esc(teamName(trackedTeamId))}</div></div>${moverCardActions('team','posRankFallers',prf)}</div>${moverRows(applyMoverPool(periodRows('posRankFallers',prf),'team','posRankFallers'),'posRank')}</div>
    </div>
    <div class="vh-card"><div class="vh-card-head"><div><h3>${esc(teamName(trackedTeamId))} — Full Market History</h3><div class="vh-sub">${rows.length} current players • same columns and data as Full Market History</div></div></div>${marketTableRowsMarkup(rows)}</div>`;
}
function currentPlayerRows(){
  const list=ranked(),pr=posRanks(list),rows=[];
  for(let i=0;i<list.length;i++){const x=list[i]?.x;if(!x||x.type!=='player')continue;const value=Math.round(Number(tv().playerValue?.(x)||0));if(!Number.isFinite(value)||value<=0)continue;rows.push({id:String(x.id),value,overall:i+1,pos:groupPos(x),posRank:pr.get(String(x.id))||null})}
  return rows;
}
function similarPlayersSection(id){
  const rows=currentPlayerRows(),target=rows.find(r=>r.id===String(id));if(!target)return'';
  const byValue=rows.slice().sort((a,b)=>b.value-a.value),vi=byValue.findIndex(r=>r.id===target.id),valueAbove=byValue.slice(Math.max(0,vi-5),vi),valueBelow=byValue.slice(vi+1,vi+6);
  const same=rows.filter(r=>r.pos===target.pos).sort((a,b)=>(a.posRank||9999)-(b.posRank||9999)),pi=same.findIndex(r=>r.id===target.id),posAbove=same.slice(Math.max(0,pi-5),pi),posBelow=same.slice(pi+1,pi+6);
  const row=r=>`<div class="vh-neighbor-row"><button class="vh-player-link" data-vh-player="${esc(r.id)}"><b>${esc(playerName(r.id))}</b><small>${esc(String(state.players?.[r.id]?.team||'FA').toUpperCase())} • ${esc(r.pos)} • Overall #${r.overall} • Value ${fmt(r.value)} • ${esc(r.pos)} #${r.posRank||'—'}</small></button><button type="button" class="vh-player-link vh-neighbor-history" data-vh-player="${esc(r.id)}"><span class="vh-history-cue">View history ↗</span></button></div>`;
  const group=(above,below)=>`<div class="vh-neighbor-list">${above.map(row).join('')}<div class="vh-selected-divider"><b>${esc(playerName(id))}</b><small>${esc(String(state.players?.[target.id]?.team||'FA').toUpperCase())} • ${esc(target.pos)} • Overall #${target.overall} • Value ${fmt(target.value)} • ${esc(target.pos)} #${target.posRank||'—'}</small></div>${below.map(row).join('')}</div>`;
  return`<div class="vh-card"><div class="vh-card-head"><div><h3 class="vh-similar-title">Similar Value Players</h3><div class="vh-sub">Current neighbors around ${esc(playerName(id))}; informational only.</div></div></div><div class="vh-similar-grid"><div><h3>Closest in Overall Value</h3><div class="vh-sub">5 players immediately above and below by current value</div>${group(valueAbove,valueBelow)}</div><div><h3>Nearest ${esc(target.pos)} Ranks</h3><div class="vh-sub">5 players immediately above and below in positional rank</div>${group(posAbove,posBelow)}</div></div></div>`;
}
function livePlayerMeta(id){
  const list=ranked(),pr=posRanks(list),idx=list.findIndex(z=>String(z?.x?.id)===String(id)),z=idx>=0?list[idx]:null,x=z?.x||{type:'player',id},p=state.players?.[String(id)]||{},asset=(state.allAssets||[]).find(a=>a?.type==='player'&&String(a.id)===String(id));
  const pos=groupPos(x),owner=asset?.owner,nfl=String(p.team||p.team_abbr||p.nfl_team||p.pro_team||'FA').toUpperCase();
  let age=Number(p.age);if(!Number.isFinite(age)){const bd=p.birth_date||p.birthdate||p.dob;if(bd){const d=new Date(bd),now=new Date();if(Number.isFinite(d.getTime())){age=now.getFullYear()-d.getFullYear();const before=now.getMonth()<d.getMonth()||(now.getMonth()===d.getMonth()&&now.getDate()<d.getDate());if(before)age--}}}
  return{pos,nfl,ownerName:owner==null?'Free Agent':teamName(owner),age:Number.isFinite(age)&&age>0?age:null,overall:idx>=0?idx+1:null,posRank:pr.get(String(id))||null,value:Math.round(Number(tv().playerValue?.(x)||0))};
}
function periodPoints(pts,period){
  if(!pts.length||period==='ALL')return pts.slice();
  const days={ '1D':1,'7D':7,'30D':30,'90D':90,'1Y':365 }[period]||30,latest=new Date(pts[pts.length-1].t).getTime(),cut=latest-days*86400000;
  const inRange=pts.filter(p=>new Date(p.t).getTime()>=cut);
  if(!inRange.length)return[pts[pts.length-1]];
  if(period==='1D')return inRange;
  const firstIndex=pts.indexOf(inRange[0]);if(firstIndex>0)inRange.unshift(pts[firstIndex-1]);
  return inRange;
}
// Plot only a representative line geometry, while preserving EVERY original
// snapshot in the interactive hover layer. Largest-Triangle-Three-Buckets
// retains sharp spikes and first/last observations without changing data.
function chartTraceIndices(rows,field,maxPoints){
  const len=rows.length,limit=Math.max(3,Math.floor(maxPoints));
  if(len<=limit)return rows.map((_,i)=>i);
  const sampled=[0],bucket=(len-2)/(limit-2);
  let anchor=0;
  for(let i=0;i<limit-2;i++){
    const start=Math.floor(i*bucket)+1,end=Math.min(len-1,Math.floor((i+1)*bucket)+1),
      nextStart=Math.floor((i+1)*bucket)+1,nextEnd=Math.min(len,Math.floor((i+2)*bucket)+1);
    let avgX=0,avgY=0,count=0;
    for(let j=nextStart;j<nextEnd;j++){avgX+=j;avgY+=Number(rows[j][field]);count++}
    if(!count){avgX=len-1;avgY=Number(rows[len-1][field]);count=1}
    avgX/=count;avgY/=count;
    let area=-1,chosen=start;
    for(let j=start;j<end;j++){
      const a=Math.abs((anchor-avgX)*(Number(rows[j][field])-Number(rows[anchor][field]))-
        (anchor-j)*(avgY-Number(rows[anchor][field])));
      if(a>area){area=a;chosen=j}
    }
    sampled.push(chosen);anchor=chosen;
  }
  sampled.push(len-1);
  return sampled;
}
// A valuation-model change is a discontinuity, not a player-price move.
// Preserve all original observations for hovering, but never draw a misleading
// continuous stroke between two different (including known/unknown) models.
function chartEraChange(a,b){
 return Boolean((a?.valuation_model||b?.valuation_model)&&a?.valuation_model!==b?.valuation_model);
}
// Display-only median stabilization removes isolated one-snapshot sawtooth
// spikes from dense histories. The stored timeline, exact chart hover rows,
// rank deltas, and cross-model boundaries remain completely unchanged.
function chartVisualSeries(points,field){
 const shown=points.map(p=>Number(p[field]));
 if(points.length<12)return shown;
 for(let i=1;i<points.length-1;i++){
  if(chartEraChange(points[i-1],points[i])||chartEraChange(points[i],points[i+1]))continue;
  const a=Number(points[i-1][field]),b=shown[i],c=Number(points[i+1][field]);
  if(![a,b,c].every(Number.isFinite))continue;
  const neighborSpread=Math.abs(a-c),scale=Math.max(1,Math.abs(a),Math.abs(b),Math.abs(c));
  // Only smooth clearly isolated reversals, never a sustained revaluation.
  if(neighborSpread<=Math.max(2,scale*.015)&&
     Math.abs(b-(a+c)/2)>=Math.max(3,scale*.025))
   shown[i]=(a+c)/2;
 }
 return shown;
}
function chartEraPath(points,field,maxPoints,x,y,omitShortTail=false){
 if(!points.length)return'';
 const shown=chartVisualSeries(points,field),chunks=[],ranges=[];
 let start=0;
 for(let i=1;i<points.length;i++)if(chartEraChange(points[i-1],points[i])){
  ranges.push([start,i]);start=i;
 }
 ranges.push([start,points.length]);
 for(const [from,end]of ranges){
  // A newly started model era with only one/two observations otherwise
  // creates a dangling right-edge dash. Its exact records remain present
  // in the full interactive hover layer and in the dated history cards.
  // Never bridge valuation-model eras or invent a continuous price path.
  if(omitShortTail&&from>0&&end===points.length&&end-from<=2)continue;
  const segment=points.slice(from,end);
  const sample=chartTraceIndices(segment,field,maxPoints);
  for(let j=0;j<sample.length;j++){
   const i=from+sample[j],xx=x(i),yy=y(shown[i]);
   if(j===0){chunks.push(`M ${xx.toFixed(1)} ${yy.toFixed(1)}`);continue}
   const prev=from+sample[j-1],px=x(prev),py=y(shown[prev]);
   // Horizontal control handles preserve each plotted value without
   // overshooting extrema. Curves are purely presentational.
   const dx=Math.max(0,xx-px),control=dx*.30;
   chunks.push(`C ${(px+control).toFixed(1)} ${py.toFixed(1)} ${(xx-control).toFixed(1)} ${yy.toFixed(1)} ${xx.toFixed(1)} ${yy.toFixed(1)}`);
  }
 }
 return chunks.join(' ');
}
// Display-only joins use the SAME line color, width and cubic geometry as
// every other interval. Keep the stored model eras, segmented chartEraPath,
// hover provenance and market-movement calculations completely unchanged.
// A curve joining two recorded prices does not represent a comparable return.
function chartEraConnectors(points,field,x,y,cssClass=''){
 const spans=[];
 for(let i=1;i<points.length;i++)if(chartEraChange(points[i-1],points[i])){
  const a=points[i-1],b=points[i];
  if(![a[field],b[field]].every(v=>Number.isFinite(Number(v))))continue;
  const x0=x(i-1),x1=x(i),y0=y(Number(a[field])),y1=y(Number(b[field]));
  if(![x0,x1,y0,y1].every(Number.isFinite))continue;
  const dx=Math.max(0,x1-x0),control=dx*.30;
  const d=`M ${x0.toFixed(1)} ${y0.toFixed(1)} C ${(x0+control).toFixed(1)} ${y0.toFixed(1)} ${(x1-control).toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  const style=cssClass?`class="${cssClass}"`:'stroke="#e4b53f" stroke-width="3.5"';
  spans.push(`<path ${style} d="${d}" fill="none" vector-effect="non-scaling-stroke" pointer-events="none"><title>Valuation model changed between these archived observations; do not interpret the join as market movement</title></path>`);
 }
 return spans.join('');
}
function chartEraMarkers(points,field,x,y,cssClass,radius){
 const indices=new Set([0,points.length-1]);
 for(let i=1;i<points.length;i++)if(chartEraChange(points[i-1],points[i])){
  indices.add(i-1);indices.add(i);
 }
 return[...indices].filter(i=>points[i]).sort((a,b)=>a-b).map(i=>
  `<circle class="${cssClass}" cx="${x(i).toFixed(1)}" cy="${y(points[i][field]).toFixed(1)}" r="${radius}" pointer-events="none"/>`).join('');
}
function chartHoverLayer(rows,kind,{W,H,L,R,T,B,y,field,tradeMap=null,label=''}){
  const count=rows.length,n=Math.max(1,count-1),width=W-L-R;
  const snapshots=rows.map((p,i)=>({
    x:L+width*i/n,y:y(Number(p[field])),date:dateTime(p.t),value:fmt(p.value),
    overall:p.overall,pos:p.pos,posRank:p.posRank,rank:p[field],valuation_model:p.valuation_model||null,
    trades:tradeMap?.get(String(p.t))||null
  }));
  const overlay=esc(JSON.stringify({kind,label,points:snapshots,L,R,W}));
  return`<g class="vh-hover-layer">
    <line class="vh-hover-guide" x1="${L}" x2="${L}" y1="${T}" y2="${H-B}" visibility="hidden"/>
    <circle class="vh-hover-dot" cx="${L}" cy="${T}" r="5.5" visibility="hidden"/>
    <rect class="vh-plot-hit" x="${L}" y="${T}" width="${width}" height="${H-B-T}"
      fill="transparent" pointer-events="all" tabindex="0"
      aria-label="Interactive ${esc(label||kind)} chart. Hover or use arrow keys to explore each historical observation."
      data-vh-chart-series="${overlay}"/>
  </g>`;
}
function rankSpark(points,field,axisLabel='Rank'){
  if(!points.length)return'<div class="vh-empty">No rank history yet.</div>';
  const clean=points.filter(p=>Number.isFinite(Number(p[field]))),vals=clean.map(p=>Number(p[field]));
  if(!clean.length)return'<div class="vh-empty">No rank history yet.</div>';
  const min=Math.min(...vals),max=Math.max(...vals),W=430,H=150,L=48,R=14,T=14,B=36,n=Math.max(1,clean.length-1),spread=Math.max(1,max-min),
    x=i=>L+(W-L-R)*(i/n),y=v=>T+(H-T-B)*((Number(v)-min)/spread),
    first=clean[0],last=clean[clean.length-1],
    dateLabel=t=>{try{return new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}catch{return''}};
  const path=chartEraPath(clean,field,90,x,y),
    connectors=chartEraConnectors(clean,field,x,y,'vh-rank-line'),
    hover=chartHoverLayer(clean,'rank',{W,H,L,R,T,B,y,field,label:axisLabel});
  return`<div class="vh-rank-chart" style="position:relative"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(axisLabel)} history"><line class="vh-axis" x1="${L}" y1="${T}" x2="${L}" y2="${H-B}"/><line class="vh-axis" x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}"/><text class="vh-axis-text" x="${L-7}" y="${T+4}" text-anchor="end">#${min}</text><text class="vh-axis-text" x="${L-7}" y="${H-B}" text-anchor="end">#${max}</text><text class="vh-axis-text" x="13" y="${(T+H-B)/2}" text-anchor="middle" transform="rotate(-90 13 ${(T+H-B)/2})">${esc(axisLabel)}</text><text class="vh-axis-text" x="${L}" y="${H-14}">${esc(dateLabel(first.t))}</text><text class="vh-axis-text" x="${W-R}" y="${H-14}" text-anchor="end">${esc(dateLabel(last.t))}</text><text class="vh-axis-text" x="${(L+W-R)/2}" y="${H-3}" text-anchor="middle">Date</text><path class="vh-rank-line" d="${path}"/>${connectors}${hover}</svg><div class="vh-chart-tooltip" role="status" aria-live="polite"></div></div>`;
}
function historicalTradeChartMarkers(snapshot,id,pts){
 if(snapshot?.schema!==1||snapshot.franchiseContinuityVerified!==false||!Array.isArray(snapshot.assets)||!Array.isArray(pts)||!pts.length)return [];
 const rows=snapshot.assets.filter(a=>a.kind==='player'&&a.assetId===String(id));if(rows.length!==1||!Array.isArray(rows[0].markers))return [];
 const seen=new Set(),out=[],times=pts.map(p=>Date.parse(p.t));
 if(times.some((t,i)=>!Number.isFinite(t)||(i>0&&t<=times[i-1])))return [];
 for(const m of rows[0].markers){
  if(typeof m.transactionId!=='string'||!m.transactionId||seen.has(m.transactionId))return [];
  seen.add(m.transactionId);
  const at=m.completedAt,st=Date.parse(m.snapshotTime);
  if(!Number.isSafeInteger(at)||!Number.isFinite(st)||st>at||at<times[0]||at>times.at(-1)||!Number.isSafeInteger(m.price)||m.price<0||!Number.isSafeInteger(m.originalValue)||m.originalValue<0||!['exact-package','proportional','comparable-weighted'].includes(m.method)||m.estimated!==(m.method!=='exact-package'))continue;
  const source=pts.find(p=>Date.parse(p.t)===st);
  if(!source||source.valuation_model!==m.valuationEra||source.value!==m.originalValue)continue;
  const next=times.findIndex(t=>t>=at),index=times[next]===at?next:next-1+(at-times[next-1])/(times[next]-times[next-1]);
  out.push({...m,index});
 }
 return out.sort((a,b)=>a.completedAt-b.completedAt||a.transactionId.localeCompare(b.transactionId));
}
function historicalTradeMarkerLayer(markers,x,y){
 return markers.map(m=>{const cx=x(m.index),cy=y(m.price),label=(m.estimated?'Estimated allocated acquisition':'Exact package acquisition')+' '+m.price+'; original market value '+m.originalValue+'; '+new Date(m.completedAt).toISOString()+'; trade '+m.transactionId;
 return '<g pointer-events="none" class="vh-acquisition-marker"><title>'+esc(label)+'</title>'+(m.estimated?'<path d="M '+cx+' '+(cy-5)+' L '+(cx+5)+' '+cy+' L '+cx+' '+(cy+5)+' L '+(cx-5)+' '+cy+' Z" fill="#60a5fa" stroke="currentColor"/>':'<circle cx="'+cx+'" cy="'+cy+'" r="5" fill="#60a5fa" stroke="currentColor"/>')+'</g>';}).join('');
}
function valueChart(id,pts,allPts=pts){
  if(!pts.length)return`<div class="vh-empty">No historical observations recorded yet for ${esc(playerName(id))}. A point will appear after a completed value refresh is recorded.</div>`;
  // The chart plots archived observations only. Today's Player Values price
  // appears in the compact header below, never as a misleading extra point.
  const markers=historicalTradeChartMarkers(globalThis.__FFL_LOCAL_ACQUISITION_SNAPSHOT__,id,pts);
  const live=livePlayerMeta(id),values=pts.map(p=>Number(p.value)).filter(Number.isFinite).concat(markers.map(m=>m.price)),min=Math.min(...values),max=Math.max(...values);
  const draw=(mobile=false)=>{const pad=mobile?Math.max(10,(max-min)*.15):Math.max(100,(max-min)*.15),lo=Math.max(0,min-pad),hi=max+pad,W=mobile?420:900,H=mobile?220:380,L=mobile?60:74,R=mobile?12:24,T=mobile?18:34,B=mobile?45:72,n=Math.max(1,pts.length-1),x=i=>L+(W-L-R)*(i/n),y=v=>T+(H-T-B)*(1-(Number(v)-lo)/Math.max(1,hi-lo));
  // Always plot the last recorded point. Cross-era visual joins use the
  // same gold curve as the surrounding history and do not change metrics.
  const path=chartEraPath(pts,'value',220,x,y),
    connectors=chartEraConnectors(pts,'value',x,y),
    hover=chartHoverLayer(pts,'value',{W,H,L,R,T,B,y,field:'value',label:'Player Value'}),first=pts[0],last=pts[pts.length-1];
    const xLabel=t=>{try{return new Date(t).toLocaleString(undefined,mobile?{month:'short',day:'numeric'}:{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}catch{return''}};
    return`<svg class="${mobile?'vh-mobile-chart':'vh-desktop-chart'}" ${mobile?'style="display:none"':''} viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(playerName(id))} recorded value history"><line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="currentColor" opacity=".25"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H-B}" stroke="currentColor" opacity=".25"/><text class="vh-value-axis" x="${L-10}" y="${T+5}" text-anchor="end">${Math.round(hi).toLocaleString()}</text><text class="vh-value-axis" x="${L-10}" y="${H-B}" text-anchor="end">${Math.round(lo).toLocaleString()}</text><text class="vh-value-axis" x="18" y="${(T+H-B)/2}" text-anchor="middle" transform="rotate(-90 18 ${(T+H-B)/2})">Player value</text><text class="vh-value-axis" x="${L}" y="${H-(mobile?22:34)}">${esc(xLabel(first.t))}</text><text class="vh-value-axis" x="${W-R}" y="${H-(mobile?22:34)}" text-anchor="end">${esc(xLabel(last.t))}</text><text class="vh-value-axis" x="${(L+W-R)/2}" y="${H-(mobile?5:10)}" text-anchor="middle">Date / time</text><path d="${path}" fill="none" stroke="#e4b53f" stroke-width="3.5" vector-effect="non-scaling-stroke"/>${connectors}${historicalTradeMarkerLayer(markers,x,y)}${hover}</svg>`;};
  const     prev=allPts.length>1?allPts[allPts.length-2]:null,latest=allPts[allPts.length-1],refreshBoundary=Boolean(prev&&(latest.valuation_model||prev.valuation_model)&&prev.valuation_model!==latest.valuation_model),
    refreshValue=prev&&!refreshBoundary?Number(latest.value)-Number(prev.value):null,refreshPos=prev&&!refreshBoundary?Number(prev.posRank)-Number(latest.posRank):null,
    refresh=`<div class="vh-refresh-callout"><span class="vh-refresh-label">${refreshBoundary?'Valuation model changed — movement not comparable':'Between recorded snapshots'}</span><div class="vh-refresh-metrics"><div class="vh-refresh-metric"><small>Value change</small><strong class="${deltaClass(refreshValue)}">${refreshValue==null?'—':signed(refreshValue)}</strong></div><div class="vh-refresh-metric"><small>${esc(latest.pos)} rank change</small><strong class="${deltaClass(refreshPos)}">${refreshPos==null?'—':signed(refreshPos)}</strong></div></div></div>`;
  const currentDisplay=live.value>0?fmt(live.value):'—';
  return`<div class="vh-value-chart"><div class="vh-current-price-summary" role="group" aria-label="Current player value and last recorded historical value"><span class="vh-current-price-label">Current Player Value</span><strong class="vh-current-price-number">${currentDisplay}</strong><span class="vh-current-price-recorded">Last recorded <b>${fmt(latest.value)}</b></span></div><div class="vh-sub">The chart shows recorded historical values only. Today's Player Values price is shown above and is not saved as history.</div>${markers.length?'<div class="vh-sub">Blue circle: exact package acquisition · blue diamond: estimated allocation. Gold line: recorded market value.</div>':''}${refresh}${draw()}${draw(true)}<div class="vh-chart-tooltip" role="status" aria-live="polite"></div></div><p class="tiny muted">Chart line is display-smoothed only for isolated one-snapshot spikes; hover or tap for every exact original value, timestamp and rank. Model changes are labelled in archived observations and excluded from market-movement calculations. Use arrow keys when focused.</p>`;
}
function recentChanges(pts){
  const rows=[];for(let i=pts.length-1;i>0&&rows.length<8;i--){const a=pts[i-1],b=pts[i],dv=Number(b.value)-Number(a.value),dr=Number(a.overall)-Number(b.overall),dp=Number(a.posRank)-Number(b.posRank);if(dv||dr||dp)rows.push({t:b.t,dv,dr,dp,value:b.value,overall:b.overall,pos:b.pos,posRank:b.posRank,modelBoundary:Boolean((a.valuation_model||b.valuation_model)&&a.valuation_model!==b.valuation_model)})}
  if(!rows.length)return'<div class="vh-empty">No value or rank changes recorded yet.</div>';
  return`<div class="vh-feed">${rows.map(r=>`<div class="vh-feed-row"><div><b>${esc(dateTime(r.t))}</b><div class="muted">Value ${fmt(r.value)} • Overall #${r.overall} • ${esc(r.pos)} #${r.posRank}</div></div><div style="text-align:right"><b class="${deltaClass(r.modelBoundary?0:r.dv)}">${r.modelBoundary?'Model change':signed(r.dv)}</b><div class="muted">${r.modelBoundary?'Separate valuation baseline':r.dr?`${r.dr>0?'+':''}${r.dr} overall`:''}${r.dr&&r.dp?' • ':''}${r.dp?`${r.dp>0?'+':''}${r.dp} pos`:''}</div></div></div>`).join('')}</div>`;
}
// Opt-in historical starter contribution preview, separate from NFL production and dynasty values.
function playerAcquisitionPreviewMarkup(snapshot,id){
 if(snapshot?.schema!==1||snapshot.franchiseContinuityVerified!==false||!Array.isArray(snapshot.assets)||typeof snapshot.sourceRevision!=='string')return '';
 const matches=snapshot.assets.filter(a=>a.kind==='player'&&a.assetId===String(id));if(matches.length!==1)return '';
 const r=matches[0],count=n=>Number.isSafeInteger(n)&&n>=0,price=n=>count(n),fmtPrice=n=>n===null?'Unavailable':n.toLocaleString('en-US',{maximumFractionDigits:2});
 if(![r.transactions,r.pricedTransactions,r.unpricedTransactions,r.exactCount,r.estimatedCount].every(count)||!r.transactions||r.pricedTransactions+r.unpricedTransactions!==r.transactions||r.exactCount+r.estimatedCount!==r.pricedTransactions)return '';
 const money=[r.allocatedAcquisitionCost,r.originalMarketValueExchanged,r.lowestPrice,r.highestPrice];
 if(r.pricedTransactions?(!money.every(price)||!Number.isFinite(r.averagePrice)||r.averagePrice!==r.allocatedAcquisitionCost/r.pricedTransactions||r.lowestPrice>r.averagePrice||r.highestPrice<r.averagePrice||r.premium!==r.allocatedAcquisitionCost-r.originalMarketValueExchanged):(!money.every(n=>n===null)||r.averagePrice!==null||r.premium!==null))return '';
 return `<details class="vh-card"><summary><b>Lifetime trade prices</b> — ${esc(fmtPrice(r.allocatedAcquisitionCost))}</summary><div class="vh-sub">Archived trade candidate · ${r.pricedTransactions}/${r.transactions} trades priced · ${r.unpricedTransactions} unpriced · ${r.exactCount} exact, ${r.estimatedCount} estimated. Partial historical coverage; no current-price substitution.</div><div class="vh-table-wrap"><table class="vh-table"><tbody>${[['Allocated acquisition cost',r.allocatedAcquisitionCost],['Original market value exchanged',r.originalMarketValueExchanged],['Net premium / discount',r.premium],['Highest acquisition price',r.highestPrice],['Lowest acquisition price',r.lowestPrice],['Average acquisition price',r.averagePrice]].map(([label,value])=>'<tr><th>'+esc(label)+'</th><td>'+esc(fmtPrice(value))+'</td></tr>').join('')}</tbody></table></div></details>`;
}
function playerLegacyPreviewMarkup(snapshot,id){
 if(snapshot?.schema!==1||snapshot.productionTotalsVerified!==false||snapshot.franchiseContinuityVerified!==false||!Array.isArray(snapshot.players)||!Array.isArray(snapshot.coverage))return '';
 const row=snapshot.players.find(p=>p.playerId===String(id));
 if(!row||!Array.isArray(row.contributions)||!Number.isFinite(row.points)||!Number.isInteger(row.starts)||row.starts<1)return '';
 const seen=new Set(),teams=new Map();
 for(const c of row.contributions){
  if(!/^(?:[1-9]|[12][0-9]|3[012])$/.test(c.rosterId)||!snapshot.coverage.some(s=>s.season===c.season)||!Number.isFinite(c.points)||!Number.isInteger(c.starts)||c.starts<1)return '';
  const key=c.season+'|'+c.rosterId;if(seen.has(key))return '';seen.add(key);
  const t=teams.get(c.rosterId)||{rosterId:c.rosterId,points:0,starts:0};t.points+=c.points;t.starts+=c.starts;teams.set(c.rosterId,t);
 }
 const totals=[...teams.values()].sort((a,b)=>b.points-a.points||Number(a.rosterId)-Number(b.rosterId));
 if(totals.reduce((n,t)=>n+t.starts,0)!==row.starts||Math.abs(totals.reduce((n,t)=>n+t.points,0)-row.points)>0.0001)return '';
 const f=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const table=(rows,season)=>`<div class="vh-table-wrap"><table class="vh-table"><thead><tr>${season?'<th>Season</th>':''}<th>Franchise</th><th>Starts</th><th>Starter points</th><th>Pts/start</th></tr></thead><tbody>${rows.map(c=>`<tr>${season?'<td>'+esc(c.season)+'</td>':''}<td>${esc(teamName(c.rosterId))}</td><td>${c.starts}</td><td>${esc(f(c.points))}</td><td>${esc(f(c.points/c.starts))}</td></tr>`).join('')}</tbody></table></div>`;
 return `<details class="vh-card"><summary><b>Player Legacy</b> — ${esc(f(row.points))} career starter pts</summary><div class="vh-sub">Historical candidate preview · ${esc(snapshot.coverage.map(c=>c.season+' through Week '+c.completedThrough).join(' • '))} · franchise continuity pending certification.</div><div class="vh-sub">${row.starts} recorded starts · ${esc(f(row.points/row.starts))} points per start · ${totals.length} franchises with recorded starts. Actual eligible regular-season and championship lineup production, not all NFL scoring or ownership tenure.</div><h3>Franchise contributions</h3>${table(totals,false)}<h3>Season contributions</h3>${table(row.contributions.slice().sort((a,b)=>b.season-a.season||Number(a.rosterId)-Number(b.rosterId)),true)}</details>`;
}
function renderPlayerProfile(id,allPts,period='ALL'){
  const box=document.getElementById('vhContent');if(!box)return;
  if(!allPts.length){const live=livePlayerMeta(id);box.innerHTML=`<div class="vh-profile-back"><button class="secondary small" data-vh-dashboard>← Market dashboard</button></div><div class="vh-card"><h2>${esc(playerName(id))}</h2><div class="vh-current"><small>Current Player Values price</small><div class="vh-big">${live.value>0?fmt(live.value):'—'}</div><span>${live.overall?'Overall #'+live.overall:'Unranked'} • ${esc(live.pos)} #${live.posRank||'—'}</span></div><div class="vh-empty">No historical observations recorded yet. The current value is live and has not been added to the archive; historical movement remains unavailable until a verified snapshot exists.</div></div>${playerLegacyPreviewMarkup(globalThis.__FFL_LOCAL_HISTORICAL_SNAPSHOT__,id)}${playerAcquisitionPreviewMarkup(globalThis.__FFL_LOCAL_ACQUISITION_SNAPSHOT__,id)}${acquisitionProductionCandidateMarkup(globalThis.__FFL_LOCAL_ACQUISITION_PRODUCTION_EXTENSION__,id,'player')}${butterflyPanel('player',id)}`;return}
  const meta=livePlayerMeta(id),pts=periodPoints(allPts,period),first=pts[0],last=pts[pts.length-1],delta=Number(last.value)-Number(first.value),pct=Number(first.value)?delta/Number(first.value)*100:0,vals=pts.map(p=>Number(p.value)),pmin=Math.min(...vals),pmax=Math.max(...vals),allVals=allPts.map(p=>Number(p.value)),allMin=Math.min(...allVals),allMax=Math.max(...allVals),bestOverall=Math.min(...allPts.map(p=>Number(p.overall))),bestPos=Math.min(...allPts.map(p=>Number(p.posRank))),lowestPos=Math.max(...allPts.map(p=>Number(p.posRank))),highPoint=allPts.find(p=>Number(p.value)===allMax),lowPoint=allPts.find(p=>Number(p.value)===allMin),bestOverallPoint=allPts.find(p=>Number(p.overall)===bestOverall),scoring=playerScoringCache.get(String(id))||null,scoringLoading=!playerScoringCompleteAt.has(String(id));
  const periodModelBoundary=pts.some((p,i)=>i>0&&chartEraChange(pts[i-1],p));
  // Keep the all-time archive intact. If ALL or a selected window crosses
  // model versions, show a truthful comparison from the latest contiguous
  // valuation era instead of an unexplained dash that resembles a reset.
  const comparableEraStart=pts.reduce((start,p,i)=>i>0&&chartEraChange(pts[i-1],p)?i:start,0);
  const comparableEra=pts.slice(comparableEraStart);
  const comparableEnough=comparableEra.length>=2;
  const displayFirst=periodModelBoundary?comparableEra[0]:first;
  const displayLast=periodModelBoundary?comparableEra.at(-1):last;
  const comparableDelta=comparableEnough?Number(displayLast.value)-Number(displayFirst.value):null;
  const comparablePct=comparableEnough&&Number(displayFirst.value)
   ?comparableDelta/Number(displayFirst.value)*100:null;
  const rank30ModelBoundary=allPts.some((p,i)=>i>0&&(p.valuation_model||allPts[i-1].valuation_model)&&allPts[i-1].valuation_model!==p.valuation_model&&new Date(p.t).getTime()>=new Date(allPts.at(-1).t).getTime()-30*86400000);
  const archivedLast=allPts[allPts.length-1],previewRankMismatch=isValueHistoryDeployPreview()&&(
    (meta.overall!=null&&Number(meta.overall)!==Number(archivedLast.overall))||
    (meta.posRank!=null&&Number(meta.posRank)!==Number(archivedLast.posRank))||
    (meta.value>0&&Number(meta.value)!==Number(archivedLast.value)));
  const modelBoundaries=allPts.reduce((n,p,i)=>n+(i>0&&(p.valuation_model||allPts[i-1].valuation_model)&&allPts[i-1].valuation_model!==p.valuation_model?1:0),0);
  // Current and historical values are already individually labelled. Avoid
  // intrusive yellow preview/model notices above the player-history card.
  // Cross-model boundaries remain distinguished within the plotted chart.
  const latestMs=new Date(allPts[allPts.length-1].t).getTime(),rank30=allPts.filter(p=>new Date(p.t).getTime()>=latestMs-30*86400000),rankBase=rank30[0]||allPts[0],rankLast=rank30[rank30.length-1]||allPts[allPts.length-1],overallMove=Number(rankBase.overall)-Number(rankLast.overall),posMove=Number(rankBase.posRank)-Number(rankLast.posRank);
  const status=document.getElementById('vhStatus');if(status)status.textContent=`Tracked since ${dateShort(allPts[0].t)} • ${fmt(allPts.length)} player observations`;
  box.innerHTML=`
  <div id="vhProfileData" data-points="${esc(JSON.stringify(allPts))}" hidden></div>
  <div class="vh-profile-back"><button class="secondary small" data-vh-dashboard>← Market dashboard</button></div>
  <div class="vh-card">
    <div class="vh-profile-info">
      <div class="vh-profile-primary"><small>Player</small><h2>${esc(playerName(id))}</h2><div class="vh-profile-kicker"><span>${esc(meta.pos)}</span><span>${esc(meta.nfl)}</span>${meta.age?`<span>Age ${meta.age}</span>`:''}</div></div>
      <div class="vh-profile-facts">
        <div class="vh-profile-fact"><small>Fantasy team</small><b>${esc(meta.ownerName)}</b></div>
        <div class="vh-profile-fact"><small>NFL team</small><b>${esc(meta.nfl)}</b></div>
        <div class="vh-profile-fact"><small>Current rank</small><b>${meta.overall?`Overall #${meta.overall}`:'—'}</b><span>${meta.posRank?`${esc(meta.pos)} #${meta.posRank}`:'—'}</span></div>
        <div class="vh-profile-fact"><small>Tracked since</small><b>${dateShort(allPts[0].t)}</b><span>${fmt(allPts.length)} observations</span></div>
      </div>
      <div class="vh-current"><small class="muted">Current Value</small><div class="vh-big">${fmt(meta.value||last.value)}</div></div>
    </div>
  </div>
  <div class="vh-card vh-filter-card"><div class="vh-filter-label">History range</div><div class="vh-periods">${['1D','7D','30D','90D','1Y','ALL'].map(p=>`<button type="button" class="${p===period?'':'secondary '}small" data-vh-period="${p}">${p}</button>`).join('')}</div></div>
  <div class="vh-metrics">
    <div class="vh-metric"><small>${periodModelBoundary?'Current Era':period} Change</small><b class="${deltaClass(periodModelBoundary?comparableDelta:delta)}">${periodModelBoundary?(comparableEnough?signed(comparableDelta):'—'):signed(delta)}</b><div class="tiny muted">${periodModelBoundary?(comparableEnough?'Latest model • '+signedPct(comparablePct):'New model • awaiting comparison'):signedPct(pct)}</div></div>
    <div class="vh-metric"><small>Value Range</small><b>${fmt(pmin)}–${fmt(pmax)}</b><div class="vh-metric-time">${period==='ALL'?'Full archive':'Selected range'}</div></div>
    <div class="vh-metric"><small>All-Time High</small><b>${fmt(allMax)}</b><div class="vh-metric-time">${highPoint?dateTime(highPoint.t):'—'}</div></div>
    <div class="vh-metric"><small>All-Time Low</small><b>${fmt(allMin)}</b><div class="vh-metric-time">${lowPoint?dateTime(lowPoint.t):'—'}</div></div>
    <div class="vh-metric"><small>Best Overall Rank</small><b>#${bestOverall}</b><div class="vh-metric-time">${bestOverallPoint?dateTime(bestOverallPoint.t):'—'}</div></div>
    <div class="vh-metric"><small>Best ${esc(meta.pos)} Rank</small><b>#${bestPos}</b><div class="vh-metric-time">&nbsp;</div></div>
  </div>
  <div class="vh-card vh-chart-card"><h3 class="vh-section-heading">${period==='ALL'?'All-Time':period} Value History</h3><div class="vh-sub">Historical records remain intact across ${modelBoundaries+1} valuation ${modelBoundaries===0?'era':'eras'} • ${fmt(allPts.length)} observations from ${dateShort(allPts[0].t)} to ${dateShort(allPts.at(-1).t)}.</div>${valueChart(id,pts,allPts)}</div>
  <div class="vh-rank-grid">
    <div class="vh-card"><h3 class="vh-section-heading">Overall Rank — Last 30 Days</h3><div class="vh-rank-stat"><span class="muted">#${rankBase.overall} → #${rankLast.overall}</span><b class="${deltaClass(rank30ModelBoundary?0:overallMove)}">${rank30ModelBoundary?'—':`${overallMove>0?'+':''}${overallMove}`}</b></div>${rankSpark(rank30.length?rank30:[rankBase,rankLast],'overall','Overall rank')}</div>
    <div class="vh-card"><h3 class="vh-section-heading">${esc(meta.pos)} Rank — Last 30 Days</h3><div class="vh-rank-stat"><span class="muted">#${rankBase.posRank} → #${rankLast.posRank}</span><b class="${deltaClass(rank30ModelBoundary?0:posMove)}">${rank30ModelBoundary?'—':`${posMove>0?'+':''}${posMove}`}</b></div>${rankSpark(rank30.length?rank30:[rankBase,rankLast],'posRank',`${meta.pos} rank`)}</div>
  </div>
  <div class="vh-grid">
    <div class="vh-card" style="grid-column:span 2"><h3 class="vh-section-heading">Recent Changes</h3><div class="vh-sub">Latest recorded value or rank changes</div>${recentChanges(allPts)}</div>
    <div class="vh-card"><h3 class="vh-section-heading">All-Time Milestones</h3><div class="vh-feed">
      <div class="vh-feed-row"><span class="vh-milestone-label">High value<span class="vh-milestone-time">${highPoint?dateTime(highPoint.t):'—'}</span></span><b>${fmt(allMax)}</b></div>
      <div class="vh-feed-row"><span class="vh-milestone-label">Low value<span class="vh-milestone-time">${lowPoint?dateTime(lowPoint.t):'—'}</span></span><b>${fmt(allMin)}</b></div>
      <div class="vh-feed-row"><span class="vh-milestone-label">Best overall<span class="vh-milestone-time">${bestOverallPoint?dateTime(bestOverallPoint.t):'—'}</span></span><b>#${bestOverall}</b></div>
      <div class="vh-feed-row"><span class="vh-milestone-label">Best ${esc(meta.pos)}</span><b>#${bestPos}</b></div>
      <div class="vh-feed-row"><span class="vh-milestone-label">Lowest ${esc(meta.pos)} Rank</span><b>#${lowestPos}</b></div>
      <div id="vhScoringMilestones">${scoringMilestonesRows(scoring,scoringLoading)}</div>
      <div class="vh-feed-row"><span class="vh-milestone-label">Observations</span><b>${fmt(allPts.length)}</b></div>
    </div><div class="tiny muted" style="margin-top:10px">Scoring milestones use Sleeper weekly regular-season stats and this league’s scoring settings. Informational only.</div></div>
  </div>
  ${playerLegacyPreviewMarkup(globalThis.__FFL_LOCAL_HISTORICAL_SNAPSHOT__,id)}
  ${playerAcquisitionPreviewMarkup(globalThis.__FFL_LOCAL_ACQUISITION_SNAPSHOT__,id)}${acquisitionProductionCandidateMarkup(globalThis.__FFL_LOCAL_ACQUISITION_PRODUCTION_EXTENSION__,id,'player')}${butterflyPanel('player',id)}
  ${similarPlayersSection(id)}`;
  setTimeout(()=>fitValueHistoryCellText(box),0);
}
// A long-lived Market Dashboard tab must observe new durable Value History
// snapshots on focus and at the existing five-minute read-only refresh cadence.
// Do not manufacture market deltas; API still enforces same-era comparisons.
function refreshVisibleMarketHistoryV112(){
 if(document.hidden||document.getElementById('vhContent')?.offsetParent===null||Date.now()-marketHistoryCacheUpdatedAtV112<TRADE_HISTORY_REFRESH_MS)return;
 if(currentView==='market')loadMarket(true).catch(e=>console.warn('market-history-live-refresh-unavailable',String(e?.message||e)));
 else if(currentView==='fullMarket')loadFullMarketHistory(true).catch(e=>console.warn('full-market-history-live-refresh-unavailable',String(e?.message||e)));
}
// Both valuation events use this same live-only refresh path. The original
// startup trade search remains outside these handlers and always runs.
function updateLiveConsumersV102(){
 invalidatePlayerHistoryNavCache();playerScoringCompleteAt.clear();
 invalidateLiveMarketV97();
 if(currentView==='market'&&marketCache)renderMarketDashboard();
 else if(currentView==='fullMarket'&&marketCache)renderMarketTable();
 else if(currentView==='team'&&trackedTeamId)loadTrackedTeam().catch(()=>{});
 else if(currentView==='playerHub'&&playerHistoryTeamId&&marketCache)renderPlayerHistoryTeamRoster();
 else if(currentView==='player'&&currentPlayerId)loadPlayer(currentPlayerId).catch(()=>{});
}
function boot(){addShell();searchTradesOnSiteOpen();installPlayerWeeklyBadgeRefresh();window.addEventListener('fll:valuation-refreshed',()=>{
 updateLiveConsumersV102()
});
 window.addEventListener('fll:canonical-values-ready',()=>{
   updateLiveConsumersV102();
 });
 setInterval(refreshVisibleTradeHistory,TRADE_HISTORY_REFRESH_MS);setInterval(refreshVisibleMarketHistoryV112,TRADE_HISTORY_REFRESH_MS);window.addEventListener('focus',refreshVisibleTradeHistory);window.addEventListener('focus',refreshVisibleMarketHistoryV112);document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshVisibleTradeHistory();refreshVisibleMarketHistoryV112()}});scheduleSnapshot(0,snapshotSourceFromUrl());document.getElementById('updateBtn')?.addEventListener('click',()=>{invalidatePlayerHistoryNavCache();playerScoringCompleteAt.clear();invalidateLiveMarketV97();marketCache=null;marketIntelligenceGeneration++;marketInsightsCache=null;marketSignalCache=null;marketInsightsPending=null;marketSignalsPending=null;teamNetCache.clear();scheduleSnapshot(1000,'manual-update');if(currentPlayerId)setTimeout(()=>loadPlayer(currentPlayerId),1800)},{passive:true})}
// NAVIGATION_READ_SCOPE_V656: cache only during one synchronous display operation.
let historyReadScopeV656=false;
function withHistoryReadScopeV656(fn){
 if(historyReadScopeV656)return fn();
 const original={ranked,posRanks,currentRows,livePlayerMeta,verifiedValueMove};
 const ranks=new WeakMap(),meta=new Map(),moves=new Map();
 let list,rows,hasList=false,hasRows=false;
 historyReadScopeV656=true;
 ranked=()=>{if(!hasList){list=original.ranked();hasList=true}return list};
 posRanks=items=>{if(!ranks.has(items))ranks.set(items,original.posRanks(items));return ranks.get(items)};
 currentRows=()=>{if(!hasRows){rows=original.currentRows();hasRows=true}return rows};
 livePlayerMeta=id=>{const key=String(id);if(!meta.has(key))meta.set(key,original.livePlayerMeta(id));return meta.get(key)};
 verifiedValueMove=(id,period=marketIntelPeriod)=>{const key=String(id)+'|'+period;if(!moves.has(key))moves.set(key,original.verifiedValueMove(id,period));return moves.get(key)};
 try{return fn()}finally{
  ({ranked,posRanks,currentRows,livePlayerMeta,verifiedValueMove}=original);
  historyReadScopeV656=false;
 }
}
window.withTradeHistoryHindsightReadScopeV659=withHistoryReadScopeV656;
function historyScopedRenderV656(fn){return function(...args){return withHistoryReadScopeV656(()=>fn.apply(this,args))}}
renderMarketDashboard=historyScopedRenderV656(renderMarketDashboard);
renderMarketIntelligence=historyScopedRenderV656(renderMarketIntelligence);
renderFullMarketHistory=historyScopedRenderV656(renderFullMarketHistory);
renderMarketTable=historyScopedRenderV656(renderMarketTable);
renderTrackedTeamTable=historyScopedRenderV656(renderTrackedTeamTable);
renderPlayerHistoryTeamRoster=historyScopedRenderV656(renderPlayerHistoryTeamRoster);
renderPlayerProfile=historyScopedRenderV656(renderPlayerProfile);
renderTradeHistory=historyScopedRenderV656(renderTradeHistory);
openMarketIntelModal=historyScopedRenderV656(openMarketIntelModal);
openHeatMapModal=historyScopedRenderV656(openHeatMapModal);
openMoverModal=historyScopedRenderV656(openMoverModal);
openTeamNetModal=historyScopedRenderV656(openTeamNetModal);
// END_NAVIGATION_READ_SCOPE_V656
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
window.valueHistoryV331={liveMarketRowV97,liveMarketRowsV97,liveFullMarketRowsV97,invalidateLiveMarketV97,currentRows,currentPickRows,currentTeamRows,currentEvaluatorValue,hindsightValue,recordSnapshot,historyFetch,marketFetch,marketData:(force=false)=>ensureMarketCache(!!force),livePlayerMeta,periodPoints,openPlayer:(id)=>{const btn=document.querySelector('.tabs button[data-tab="valueHistory"]');if(btn)btn.click();setTimeout(()=>{if(!document.getElementById('valueHistory')?.hidden)selectPlayer(String(id))},0)},openPlayerHistory:()=>{const btn=document.querySelector('.tabs button[data-tab="valueHistory"]');if(btn)btn.click();setTimeout(()=>{if(!document.getElementById('valueHistory')?.hidden)renderPlayerHistoryHub()},0)},openFullMarket:()=>{const btn=document.querySelector('.tabs button[data-tab="valueHistory"]');if(btn)btn.click();setTimeout(()=>{if(!document.getElementById('valueHistory')?.hidden)loadFullMarketHistory()},0)}};
})();
