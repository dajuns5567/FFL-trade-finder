import {V114_MODEL,directionalHtml} from './lib/idp-v114-assets.mjs';
import siteV17 from './site-v17.mjs';
import {createHash} from 'node:crypto';

export default async () => {
  const base = await siteV17();
  if (!base.ok) return base;
  let raw = await base.text();
  raw = raw.replace('</head>', '<link rel="stylesheet" href="/fleeced-theme-v274.css?v=516"><link rel="stylesheet" href="/trade-asset-selection-v534.css?v=535"><link rel="stylesheet" href="/header-scrollbar-v538.css?v=538"><link rel="stylesheet" href="/team-net-choice-v540.css?v=540"></head>');

  // Frozen V141 valuation path remains unchanged. V259 adds a live Sleeper-scoring adapter after normalization;
  // with no TE-specific reception bonus it returns the V258 value exactly.
  const value = '<script src="/state-bridge-v141.js?v=141"></script><script src="/trade-value-normalization-v139.js?v=142"></script><script src="/draft-pick-rankings-v527.js?v=527"></script><script src="/trade-te-scoring-adjustment-v259.js?v=259"></script><script src="/modeled-player-values-v319.js?v=319"></script><script src="/ui-player-values-v139.js?v=541"></script><script src="/ui-runtime-values-v140.js?v=141"></script><script src="/nonblocking-consensus-v277.js?v=496"></script>';
  const deferredBoot = '<script>if(typeof window.__fllDeferredBoot==="function")window.__fllDeferredBoot();</script>';
  if (raw.includes(deferredBoot)) raw = raw.replace(deferredBoot, value + deferredBoot);
  else raw = raw.replace('</body>', value + '</body>');

  const runtime = '<script>window.__section1Release="v263";</script><script src="/trade-select-all-v165.js?v=439"></script><script src="/trade-selection-sync-v534.js?v=534"></script><script src="/trade-blank-cache-v167.js?v=169"></script><script src="/trade-partner-fit-v184.js?v=186"></script><script src="/trade-style-preferences-v221.js?v=221"></script><script src="/trade-win-now-preferences-v226.js?v=226"></script><script src="/pick-display-sync-v279.js?v=279"></script><script src="/trade-specific-blank-router-v325.js?v=439"></script><script src="/trade-add-assets-complement-v1.js?v=2"></script><script src="/trade-specific-max-tier-add-v300.js?v=303"></script><script src="/trade-specific-tier-up-v282.js?v=283"></script><script src="/trade-specific-add-assets-v282.js?v=310"></script><script src="/trade-specific-max-value-v279.js?v=445"></script><script src="/trade-specific-player-v232.js?v=441"></script><script src="/trade-finder-v256-compiled.js?v=450"></script><script src="/trade-evaluator-any-team-v184.js?v=285"></script><script src="/trade-runtime-v256-compiled.js?v=532"></script><script>window.section1V130?.install?.();</script><script src="/trade-selected-positions-only-v262.js?v=262"></script><script src="/trade-finder-candidate-guard-v223.js?v=263"></script><script src="/trade-ui-canonical-v136.js?v=141"></script><script src="/trade-presentation-v169.js?v=197"></script><script src="/finder-pagination-read-batch-v662.js?v=662"></script><script src="/trade-recommended-pick-ownership-v662.js?v=662"></script><script src="/methodology-v264.js?v=264"></script><script src="/value-history-v276.js?v=659" defer></script><script src="/value-history-ui-defaults-v386.js?v=386" defer></script><script src="/fleeced-presentation-v413.js?v=660" defer></script><script src="/fleeced-home-v424.js?v=482" defer></script><script src="/league-hub-v451.js?v=659" defer></script><script src="/fleeced-header-v512.js?v=659" defer></script>';
  // Presentation only: keep the audited script graph and server/data paths intact.
  const viewport = '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">';
  if (!raw.includes(viewport)) throw new Error('Original viewport missing');
  raw = raw.replace(viewport, viewport + '<script src="/fleeced-view-mode-v631.js?v=660"></script>');
  raw = raw.replace('</head>', '<link rel="stylesheet" href="/fleeced-mobile-v631.css?v=631"><link rel="stylesheet" href="/fleeced-mobile-density-v645.css?v=645"><link rel="stylesheet" href="/fleeced-mobile-pairs-v646.css?v=646"><link rel="stylesheet" href="/fleeced-mobile-compact-v647.css?v=647"><link rel="stylesheet" href="/fleeced-mobile-clean-v648.css?v=648"><link rel="stylesheet" href="/fleeced-mobile-align-v649.css?v=649"><script defer src="/fleeced-mobile-align-v649.js?v=661"></script><link rel="stylesheet" href="/fleeced-mobile-home-v650.css?v=659"><script defer src="/fleeced-mobile-home-v650.js?v=650"></script><link rel="stylesheet" href="/fleeced-mobile-uniform-v655.css?v=655"><script defer src="/fleeced-presentation-copy-v655.js?v=655"></script></head>');
  const runtimeV21 = runtime;
  // Cache identity follows verified released asset bytes; unchanged scripts retain their URLs.
  const versioned={
  "valuation-idp-v25-perf.js": "436b999f31727ec43277603d02e486dcbaeca5c0",
  "valuation-idp-v36.js": "7703d29ca21147cbeb5055df0e739180802d951f",
  "valuation-idp-v43.js": "d244049534d31df8331587d212b3cbfc8e8b12c8",
  "sleeper-history-client-v22.js": "06677015c0f3285eaaf816e69f8555cd3d6971c3",
  "value-history-v276.js": "28c636d43b54832628774ca27469d1d342afd148",
  "nonblocking-consensus-v277.js": "1bb2abe15584c17ad1866758675d0e4cd0cf70dd",
  "ui-player-values-v139.js": "9b3dbf6078ecf21f475e396473647997d5099165",
  "draft-pick-rankings-v527.js": "5de742bd7888808431e195747a9c71d82019b083",
  "ui-v18.js": "58cfb5fd2b29c1459e6e4b6770a0435540da9403",
  "league-hub-v451.js": "492a452c43e26077441f51d79c96945697ea247d"
};
  let html=raw.replace('</body>',runtimeV21+'</body>');
  for(const [file,blob] of Object.entries(versioned)){
    const refs=[...html.matchAll(/\bsrc="([^"]+)"/g)].filter(m=>m[1].split('?')[0]==='/'+file);
    if(refs.length!==1)throw Error('Unexpected valuation loader reference: '+file);
    html=html.replace(refs[0][0],'src="/'+file+'?v='+blob+'"');
  }
  const lifecycle="(()=>{'use strict';\nif(window.__fllForegroundRefreshV111)return;\nwindow.__fllForegroundRefreshV111=true;\nconst STALE=5*60*1000,DEBOUNCE=60*1000;\nlet lastAttempt=0,pending=false,lastRevisionCheck=0,revisionInFlight=false;\nconst revision=document.querySelector('meta[name=\"fll-client-revision\"]')?.content||'';\nfunction tradeWork(){const s=window.state;return !!(s?.assetsA?.length||s?.assetsB?.length||document.querySelector('#findShop .shopCheck:checked,#finderResults .result,#evalResults .result'));}\nasync function checkRevision(){\n if(!revision||document.hidden||!safeView()||revisionInFlight||Date.now()-lastRevisionCheck<DEBOUNCE||typeof fetch!=='function')return;\n revisionInFlight=true;lastRevisionCheck=Date.now();\n try{\n  const r=await fetch(location.pathname||'/',{method:'HEAD',cache:'no-store',credentials:'same-origin'});\n  const next=r.ok&&r.headers.get('x-fll-client-revision');\n  if(!next||next===revision||document.hidden||!safeView()||tradeWork())return;\n  const key='fll_client_upgrade_target';\n  try{if(sessionStorage.getItem(key)===next)return;sessionStorage.setItem(key,next)}catch{return}\n  location.reload();\n }catch(e){console.warn('Site version check unavailable',e)}finally{revisionInFlight=false}\n}\nfunction safeView(){\n const active=document.querySelector('.tab:not([hidden])');\n return active&&['home','rankings','settings'].includes(active.id);\n}\nfunction check(){\n if(document.hidden||!safeView()||window.__fllValueRefresh?.inFlight!==false||\n    typeof window.updateData!=='function')return;\n void checkRevision();\n const now=Date.now(),completed=Date.parse(window.__fllValueRefresh.completedAt||'');\n if(!Number.isFinite(completed)||now-completed<STALE||now-lastAttempt<DEBOUNCE){pending=false;return;}\n pending=false;lastAttempt=now;\n Promise.resolve(window.updateData()).catch(e=>console.warn('Foreground valuation refresh failed',e));\n}\nfunction resume(){pending=true;check();}\ndocument.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()});\nwindow.addEventListener('pageshow',e=>{if(e.persisted)resume()});\nwindow.addEventListener('focus',resume);\n// If a foreground return occurred during Finder/Evaluator work, wait until\n// a safe read-only section is selected. No forced reload or discarded inputs.\ndocument.addEventListener('click',e=>{if(pending&&e.target.closest('.tabs button,#fleecedHeaderDropdown [data-fleeced-header-action]'))setTimeout(check,0)});\n})();";
  if(process.env.FFL_IDP_RUNTIME_MODEL===V114_MODEL ||
     process.env.VALUE_HISTORY_CANDIDATE_MODEL===V114_MODEL ||
     (process.env.VALUE_HISTORY_SCHEDULED_MODEL===V114_MODEL && process.env.VALUE_HISTORY_V114_APPROVED==='1'))html=directionalHtml(html);
  const revision=createHash('sha256').update(html).update(lifecycle).digest('hex');
  html=html.replace('</head>','<meta name="fll-client-revision" content="'+revision+'"></head>');
  html=html.replace('</body>','<script id="fll-foreground-refresh-v111">'+lifecycle+'</script></body>');

  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-fll-client-revision':revision,
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'content-security-policy': "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      'x-robots-tag': 'noindex, nofollow, noarchive',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=(), microphone=(), geolocation=()',
      'x-fll-release': 'section1-v263-selected-positions-add-assets-performance-methodology-v264-value-history-ktc-embedded-parser-ui-alignment-v347-theme-v274-nonblocking-consensus-v277-evaluator-roster-v285-specific-max-value-pick-display-v279-specific-tier-up-v282-specific-add-assets-v309-broad-acquire-specific-diversity-specific-max-tier-add-v300-recommended-pick-ownership-v301-specific-player-v309-value-adjustment-v322-test-only-draft-order-v527-market-intelligence-r1-modeled-player-values-v319-specific-blank-router-v325-value-history-market-defaults-v386-headless-observability-v387-scheduled-full-refresh-v390-headless-pipeline-v395'
    }
  });
};

// Netlify edge admission limit: cap costly calls across warm instances.
// A minute of normal concurrent league use fits within this budget.
export const config={rateLimit:{action:'rate_limit',aggregateBy:'domain',windowSize:60,windowLimit:300}};
