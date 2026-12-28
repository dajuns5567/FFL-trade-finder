(()=>{
'use strict';
let installed=false,tradeCache=null,weeklyCache=null,liveLeagueWeekCache=null,spotlightWeeklyCache=null,weeklyAwardsCache=null,draftCache=null,managerCache=null,reporterDirectoryCache=null,reporterArchiveCache={},openReporterArchive='',awardHistory=[],awardHighHistory=[],awardLegacyHighHistory=[],broadcastArchive=[],openBroadcastTeam='',currentView='daily',rankingAwardKey='',awardYearFilters={},awardHighMode={},hallExpanded=false,selectedManagerId='',inquirerPlayerLinkCache=null;
// Unpublished editions are reviewable only on Netlify PR previews, and only
// through the same League Hub rendering path as the published archive.
const onNetlifyDeployPreview=/^deploy-preview-\d+--[^.]+\.netlify\.app$/i.test(location.hostname);
const inquirerPreviewMode=onNetlifyDeployPreview&&new URLSearchParams(location.search).get('inquirer_preview')==='1';
const inquirerPreviewRequestedWeek=Number(new URLSearchParams(location.search).get('preview_week'))||0;
const inquirerPreviewEntryUrl='/?inquirer_preview=1'+(inquirerPreviewRequestedWeek?'&preview_week='+inquirerPreviewRequestedWeek:'');
let inquirerPreviewEdition=null;
let inquirerPreviewRequest=null;
let inquirerPreviewPollAttempts=0;
let inquirerPreviewLaunchAttempted=false;
// A prior preview may be blocked because the NEW Netlify site lacked historic
// editions. Once the exact original locked Weeks 3/4 have been restored, retry
// that *private deploy-only* draft once without resetting approved prose or
// requiring the owner to navigate developer tools.
function isVerifiedHistoricalPreviewEdition(edition,season,week){
 const teams=edition?.teams||[],legacy=season===2026&&(week===3||week===4)&&
  edition?.published_locked==null&&Number(edition?.inquirer_version)===31&&
  (week!==4||Number(edition?.editorial_revision)===14);
 return edition?.available===true&&edition?.published_locked!==false&&
  (edition?.published_locked===true||legacy)&&
  (season!==2026||week!==4||(Number(edition?.inquirer_version)===31&&Number(edition?.editorial_revision)===14))&&
  Number(edition?.season)===season&&Number(edition?.week)===week&&
  Array.isArray(teams)&&teams.length===32&&
  new Set(teams.map(t=>String(t?.roster_id||''))).size===32&&
  teams.every(t=>t?.roster_id!=null&&String(t?.inquirer_article?.headline||'').trim())&&
  !!edition?.league_overview?.headline;
}
async function canRetryArchiveBlockedPreview(season,targetWeek){
 // The 2026 Week 4 reference is mandatory for starting at Week 5, but later
 // weeks also need every sequential locked predecessor, not only Week 3/4.
 if(season<2026||targetWeek<5||targetWeek>17)return false;
 const history=await Promise.all(Array.from({length:targetWeek-3},(_,i)=>i+3).map(week=>
  fetch('/.netlify/functions/league-hub?broadcast_season='+season+'&broadcast_week='+week,{cache:'no-store'})
   .then(async r=>r.ok?await r.json():null).catch(()=>null)));
 if(!history.every((edition,i)=>isVerifiedHistoricalPreviewEdition(edition,season,i+3)))return false;
 const week4=history[1];
 const kinds=['lede','players','management','hot-seat','cool-throne','value','sentiment','outlook'];
 const beats=['lead','standings','players','decisions','league','outlook'];
 const recap=week4.league_overview?.sections||[],blocks=recap[0]?.blocks||[];
 return recap.length>=4&&blocks.length===beats.length&&
  beats.every((kind,i)=>blocks[i]?.kind===kind)&&
  (()=>{
   const counts=week4.teams.reduce((acc,t)=>{
    const reporter=String(t?.inquirer_article?.reporter?.id||'unknown');
    acc[reporter]=(acc[reporter]||0)+1;return acc;
   },{});
   return Object.keys(counts).length===4&&Object.values(counts).every(count=>count===8);
  })()&&
  week4.teams.every(t=>{
   const sections=t?.inquirer_article?.sections||[];
   return sections.length===8&&kinds.every(k=>sections.some(s=>s.kind===k));
  });
}
async function loadInquirerPreview(){
 if(!inquirerPreviewMode)return null;
 if(inquirerPreviewEdition)return inquirerPreviewEdition;
 // Deduplicate simultaneous full-edition fetches; the manuscript is large.
 if(inquirerPreviewRequest)return inquirerPreviewRequest;
 inquirerPreviewRequest=fetchInquirerPreview();
 try{return await inquirerPreviewRequest}finally{inquirerPreviewRequest=null}
}
async function fetchInquirerPreview(){
 const scope=inquirerPreviewRequestedWeek?'&preview_week='+inquirerPreviewRequestedWeek:'';
 const response=await fetch('/.netlify/functions/inquirer-preview-diagnostic?draft=1'+scope,{cache:'no-store'});
 if(!response.ok){
  const statusResponse=await fetch('/.netlify/functions/inquirer-preview-diagnostic'+(scope?'?'+scope.slice(1):''),{cache:'no-store'});
  if(!statusResponse.ok)throw Error('Private preview status unavailable (HTTP '+statusResponse.status+'). Sign in to Netlify to review.');
  const info=await statusResponse.json(),status=info?.status||{state:'not-started'};
  if(inquirerPreviewRequestedWeek&&
     (Number(info?.target?.week)!==inquirerPreviewRequestedWeek||
      (status?.week!=null&&Number(status.week)!==inquirerPreviewRequestedWeek)))
   throw Error('Week '+inquirerPreviewRequestedWeek+' preview returned a different week identity. Refusing to display stale diagnostic text.');
  // The explicit private-preview URL is the owner's generation request.
  // Queue once only on the PR 402 preview; background code is create-only,
  // idempotent, deploy-isolated and cannot publish public archives.
  if(status.state==='not-started'){
   const authorizedOwnerPreview=location.hostname==='deploy-preview-402--transcendent-manatee-2f0123.netlify.app'||
    /^deploy-preview-\d+--gleaming-dodol-8dbc4a\.netlify\.app$/i.test(location.hostname);
   if(!inquirerPreviewLaunchAttempted&&authorizedOwnerPreview){
    inquirerPreviewLaunchAttempted=true;
    const launch=await fetch('/.netlify/functions/inquirer-preview-background?start=1'+scope,{cache:'no-store'});
    if(launch.ok||launch.status===202)throw Error('Private preview generation started.');
    throw Error('Private preview could not start (HTTP '+launch.status+').');
   }
   throw Error('Private preview has not been started; generation request was not accepted.');
  }
  if(status.state==='running')throw Error('Private preview generation in progress.');
  if(status.state==='error')throw Error('Private preview generation failed: '+String(status.error||'Unknown error'));
  throw Error('Unpublished preview not ready (state: '+String(status.state||'unknown')+').');
 }
 const edition=await response.json();
 // An explicit review target must never accept a manuscript from another week.
 // Check the identity before any rendering, regardless of status text.
 if(inquirerPreviewRequestedWeek&&Number(edition?.week)!==inquirerPreviewRequestedWeek)throw Error('Requested Week '+inquirerPreviewRequestedWeek+' but draft endpoint returned Week '+String(edition?.week)+'.');
 if(edition?.preview_only!==true||edition?.published_locked!==false||!edition?.league_overview||!Array.isArray(edition?.teams)||edition.teams.length!==32)throw Error('Invalid unpublished editorial draft');
 if(inquirerPreviewRequestedWeek&&Number(edition.week)!==inquirerPreviewRequestedWeek)throw Error('Private preview generated Week '+edition.week+' instead of requested Week '+inquirerPreviewRequestedWeek+'; refusing to present the wrong manuscript.');
 if(edition.preview_editorial_audit?.ok!==true||edition.preview_generation_quality?.ok!==true)throw Error('Refusing to display a manuscript that failed its independent editorial gates.');
 inquirerPreviewEdition=edition;
 return edition;
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:0});
const fmtHall=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
const date=t=>{try{return new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}catch{return'—'}};
const teamName=id=>{try{return globalThis.teamName?.(id)||('Team '+id)}catch{return'Team '+id}};
const playerName=id=>{try{return globalThis.playerName?.(id)||globalThis.state?.players?.[id]?.full_name||String(id)}catch{return String(id)}};
function activate(id){const b=document.querySelector('.tabs button[data-tab="'+id+'"]');if(!b)return;document.querySelectorAll('.tabs button').forEach(x=>x.classList.remove('active'));b.classList.add('active');document.querySelectorAll('.tab').forEach(x=>x.hidden=x.id!==id)}
function addStyles(){if(document.getElementById('leagueHubStyles'))return;const st=document.createElement('style');st.id='leagueHubStyles';st.textContent=`
#leagueHub>.card{border:0!important;background:color-mix(in srgb,var(--card) 72%,#06080c);box-shadow:none!important}#leagueHub .lh-head{margin-bottom:14px}#leagueHub .lh-head h2{margin:0;color:#e4b53f;font-size:25px}#leagueHub .lh-head p{margin:5px 0 0;color:var(--muted)}
#leagueHub .lh-nav{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 16px;padding:5px;border:1px solid color-mix(in srgb,#e4b53f 26%,var(--line));border-radius:14px;width:max-content;max-width:100%;background:color-mix(in srgb,var(--card) 88%,black)}#leagueHub .lh-nav button{border:0!important;background:transparent!important;color:var(--muted)!important;box-shadow:none!important;padding:9px 15px!important;font-weight:850!important}#leagueHub .lh-nav button.active{color:#e4b53f!important;background:color-mix(in srgb,#e4b53f 14%,var(--card))!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,#e4b53f 42%,transparent)!important}
#leagueHub .lh-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}#leagueHub .lh-wide{grid-column:1/-1}#leagueHub .lh-card{border:1px solid var(--line);border-radius:14px;padding:15px;background:var(--card);min-width:0}#leagueHub .lh-card h3{margin:0 0 5px;color:#e4b53f;font-size:16px;text-transform:uppercase;letter-spacing:.055em}#leagueHub .lh-manager-profile-head{position:relative;border:0!important;background:transparent!important;padding:4px 0 10px!important;text-align:center}#leagueHub .lh-manager-profile-head>[data-lh-all-managers]{position:absolute;left:0;top:50%;transform:translateY(-50%)}#leagueHub .lh-manager-profile-name{font-size:27px!important;text-align:center;margin:0!important}#leagueHub .lh-manager-team-name{font-size:17px!important;font-weight:800;text-align:center;margin:7px 0 2px;color:#e4b53f!important}
#leagueHub .lh-sub{color:var(--muted);font-size:11px;margin-bottom:10px}#leagueHub .lh-story{padding:10px 0;border-top:1px solid var(--line)}#leagueHub .lh-story:first-of-type{border-top:0}#leagueHub .lh-story b{display:block;font-size:14px}#leagueHub .lh-story small{display:block;color:var(--muted);margin-top:3px;line-height:1.45}
#leagueHub .lh-stat{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--line);align-items:center}#leagueHub .lh-stat:first-of-type{border-top:0}#leagueHub .lh-stat strong{color:#e4b53f}#leagueHub .lh-action{margin-top:10px}#leagueHub .lh-action button,#leagueHub .lh-link{font-size:11px!important;padding:7px 10px!important}
#leagueHub .lh-click{cursor:pointer;border-radius:9px;padding-left:8px;padding-right:8px;margin-left:-8px;margin-right:-8px}#leagueHub .lh-click:hover{background:color-mix(in srgb,#e4b53f 8%,transparent)}#leagueHub .lh-click b{text-decoration:underline;text-decoration-color:color-mix(in srgb,#e4b53f 55%,transparent);text-underline-offset:3px}
#leagueHub .lh-year-filter{display:grid;gap:6px;margin:10px 0 12px}.lh-year-filter>b{font-size:12px;letter-spacing:.12em;color:#e4b53f}.lh-year-filter select{min-width:140px;max-width:220px;padding:8px 10px;border-radius:8px}#leagueHub .lh-archive-filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:10px 0}#leagueHub .lh-archive-filter{display:grid;gap:4px}#leagueHub .lh-archive-filter span{font-size:11px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:#e4b53f;text-align:center}#leagueHub .lh-archive-filter select{width:100%;padding:8px 9px;border-radius:8px;background:var(--card);color:inherit;border:1px solid var(--line)}.lh-title-action{display:flex;align-items:center;justify-content:space-between;gap:12px}.lh-manager-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}#leagueHub .lh-manager{border:1px solid #e4b53f!important;border-radius:11px;padding:11px;text-align:center;background:transparent!important;color:#fff!important;box-shadow:none!important;text-shadow:none!important;filter:none!important}#leagueHub .lh-manager:hover,#leagueHub .lh-manager:focus-visible{border-color:#ffd967!important;background:transparent!important;box-shadow:none!important}#leagueHub .lh-manager b{display:block;color:#fff!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#leagueHub .lh-manager small{display:block;color:var(--muted);margin-top:4px}#leagueHub .lh-positive{color:var(--good,#1f9d68)}#leagueHub .lh-negative{color:var(--bad,#c45151)}
#leagueHub .lh-reporter-byline{margin:8px 0 12px;padding:2px 0;border:0;background:transparent}#leagueHub .lh-reporter-byline b{display:block;color:inherit;font-size:14px}#leagueHub .lh-reporter-byline small{display:block;color:var(--muted);margin-top:3px;line-height:1.4}#leagueHub .lh-reporter-desks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:9px}#leagueHub .lh-reporter-desk{border:1px solid color-mix(in srgb,var(--muted) 34%,transparent)!important;border-radius:10px!important;padding:9px!important;text-align:left!important;background:transparent!important;box-shadow:none!important;text-shadow:none!important;filter:none!important}#leagueHub .lh-reporter-desk b{display:block;color:#e4b53f;font-size:11px}#leagueHub .lh-reporter-desk small{display:block;color:var(--muted);font-size:9px;line-height:1.35;margin-top:3px}#leagueHub .lh-reporter-desk.active{border-color:#e4b53f!important;box-shadow:none!important}#leagueHub .lh-reporter-archive{margin-top:10px;padding:10px;border:1px solid color-mix(in srgb,#e4b53f 25%,var(--line));border-radius:10px}#leagueHub .lh-reporter-archive h4{margin:0 0 3px;color:#e4b53f}#leagueHub .lh-reporter-article-link{display:block;width:100%;text-align:left!important;margin-top:6px!important;white-space:normal!important}#leagueHub .lh-reporter-article-link small{display:block;color:var(--muted);margin-top:2px}#leagueHub .lh-article-picker{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:18px 0 8px;padding:2px 0 16px;border:0;border-bottom:1px solid var(--line);background:transparent}#leagueHub .lh-article-picker span{font-size:16px;font-weight:900;letter-spacing:.02em;color:inherit}#leagueHub .lh-article-picker select{width:100%;padding:12px 11px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:inherit;font-size:14px;font-weight:750}#leagueHub .lh-daily-week-filter{border-color:rgba(228,181,63,.48);background:#14171f}#leagueHub .lh-daily-week-filter .lh-article-picker{margin:0;padding:0 0 12px;border-bottom-color:rgba(228,181,63,.24)}#leagueHub .lh-daily-week-filter .lh-article-picker span{color:#e4b53f;font-family:inherit;font-weight:900;text-transform:uppercase;letter-spacing:.035em}#leagueHub .lh-daily-week-filter select[data-lh-daily-week]{background:#0b0f14!important;color:#e4b53f!important;border:1px solid rgba(228,181,63,.64)!important;font-family:inherit!important;font-weight:800!important;accent-color:#e4b53f;color-scheme:dark;box-shadow:none!important}#leagueHub .lh-daily-week-filter select[data-lh-daily-week]:hover{border-color:#e4b53f!important}#leagueHub .lh-daily-week-filter select[data-lh-daily-week]:focus-visible{outline:2px solid #ffd967!important;outline-offset:2px;border-color:#ffd967!important}#leagueHub .lh-daily-week-filter select[data-lh-daily-week] option{background:#0b0f14;color:#e4b53f}#leagueHub .lh-inline-team{display:inline!important;width:auto!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;color:inherit!important;font:inherit!important;font-weight:inherit!important;text-decoration:underline;text-decoration-color:#e4b53f;text-decoration-thickness:1px;text-underline-offset:3px;vertical-align:baseline;cursor:pointer;box-shadow:none!important;text-shadow:none!important;outline:none!important;filter:none!important;-webkit-tap-highlight-color:transparent}
#leagueHub .lh-inline-team:hover,#leagueHub .lh-inline-team:focus,#leagueHub .lh-inline-team:focus-visible,#leagueHub .lh-inline-team:active{background:transparent!important;color:inherit!important;box-shadow:none!important;text-shadow:none!important;outline:none!important;filter:none!important}
#leagueHub .lh-inline-player{display:inline!important;width:auto!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;color:inherit!important;font:inherit!important;font-weight:inherit!important;text-decoration:none!important;vertical-align:baseline;cursor:pointer;box-shadow:none!important;text-shadow:none!important;outline:none!important;filter:none!important;transition:color .14s ease!important}
#leagueHub .lh-inline-player:hover,#leagueHub .lh-inline-player:focus-visible{background:transparent!important;color:#e4b53f!important;text-decoration:none!important;box-shadow:none!important;outline:none!important}
#leagueHub .lh-inline-trade-options{display:inline!important;width:auto!important;margin:0 0 0 5px!important;padding:0!important;border:0!important;background:transparent!important;color:#e4b53f!important;font:inherit!important;font-weight:850!important;text-decoration:underline!important;text-decoration-color:#e4b53f!important;text-underline-offset:3px!important;cursor:pointer!important;box-shadow:none!important}
#leagueHub .lh-inline-trade-options:hover,#leagueHub .lh-inline-trade-options:focus-visible{background:transparent!important;color:#ffd967!important;outline:none!important;box-shadow:none!important}
#leagueHub .lh-inquirer-trade-choice-backdrop{position:fixed;inset:0;z-index:10060;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(3,5,8,.74);backdrop-filter:blur(2px)}
#leagueHub .lh-inquirer-trade-choice{width:min(520px,100%);max-height:min(78vh,680px);overflow:auto;border:1px solid color-mix(in srgb,#e4b53f 48%,var(--line));border-radius:14px;padding:16px;background:#080a0e;box-shadow:0 18px 55px rgba(0,0,0,.5)}
#leagueHub .lh-inquirer-trade-choice h4{margin:0 0 5px;color:#e4b53f}#leagueHub .lh-inquirer-trade-choice p{margin:0 0 12px;color:var(--muted);line-height:1.45}
#leagueHub .lh-inquirer-trade-choice-actions{display:grid;gap:8px}
#leagueHub .lh-inquirer-trade-choice-actions button{width:100%!important;padding:9px 11px!important;border:1px solid #e4b53f!important;border-radius:9px!important;background:transparent!important;color:#e4b53f!important;font-family:inherit!important;font-weight:950!important;letter-spacing:.02em!important;text-align:left!important;box-shadow:none!important;text-shadow:none!important;filter:none!important;cursor:pointer!important}
#leagueHub .lh-inquirer-trade-choice-actions button:hover,#leagueHub .lh-inquirer-trade-choice-actions button:focus-visible{background:transparent!important;color:#ffd967!important;border-color:#ffd967!important;outline:none!important;box-shadow:none!important}
#leagueHub .lh-division-board .lh-division-board-lines{margin-top:8px!important}
#leagueHub .lh-division-board .lh-division-line{display:block;margin-top:12px;line-height:1.7}
#leagueHub .lh-division-board .lh-division-line:first-child{margin-top:0}#leagueHub .lh-inquirer-team-choice-backdrop{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(3,5,8,.72);backdrop-filter:blur(2px)}#leagueHub .lh-inquirer-team-choice{width:min(420px,100%);border:1px solid color-mix(in srgb,#e4b53f 45%,var(--line));border-radius:14px;padding:16px;background:var(--card);box-shadow:0 18px 55px rgba(0,0,0,.45)}#leagueHub .lh-inquirer-team-choice h4{margin:0 0 5px;color:#e4b53f}#leagueHub .lh-inquirer-team-choice p{margin:0 0 14px;color:var(--muted);line-height:1.45}#leagueHub .lh-inquirer-team-choice-actions{display:grid;gap:8px}#leagueHub .lh-inquirer-team-choice-actions button{width:100%;font-weight:900!important;letter-spacing:.015em!important}#leagueHub .lh-inquirer-team-choice-actions [data-lh-inquirer-value]{background:#0b0d11!important;color:#e4b53f!important;border-color:#e4b53f!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,#e4b53f 18%,transparent)!important}#leagueHub .lh-inquirer-team-choice-actions [data-lh-inquirer-value]:hover,#leagueHub .lh-inquirer-team-choice-actions [data-lh-inquirer-value]:focus{background:color-mix(in srgb,#e4b53f 8%,#0b0d11)!important;border-color:#f0c85c!important;color:#f0c85c!important}#leagueHub .lh-inquirer-team-choice-cancel{margin-top:4px!important}
#leagueHub .lh-scoreboard-backdrop{position:fixed;inset:0;z-index:10070;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(3,5,8,.76);backdrop-filter:blur(2px)}
#leagueHub .lh-scoreboard-modal{width:min(760px,100%);max-height:min(84vh,760px);overflow:auto;border:1px solid color-mix(in srgb,#e4b53f 48%,var(--line));border-radius:14px;padding:16px;background:#080a0e;box-shadow:0 18px 55px rgba(0,0,0,.5)}
#leagueHub .lh-scoreboard-modal h4{margin:0 0 5px;color:#e4b53f;font-size:18px}#leagueHub .lh-scoreboard-modal>p{margin:0 0 12px;color:var(--muted);line-height:1.45}
#leagueHub .lh-scoreboard-list{display:grid;gap:0;border-top:1px solid var(--line);margin-top:10px}
#leagueHub .lh-scoreboard-row{display:grid;grid-template-columns:42px minmax(0,1fr) 84px 72px 90px;gap:10px;align-items:center;padding:9px 4px;border-bottom:1px solid color-mix(in srgb,var(--line) 72%,transparent);font-variant-numeric:tabular-nums}
#leagueHub .lh-scoreboard-row.lh-scoreboard-head{color:var(--muted);font-size:10px;font-weight:900;letter-spacing:.055em;text-transform:uppercase}
#leagueHub .lh-scoreboard-row b{color:#f4f4f5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#leagueHub .lh-scoreboard-score{font-weight:950;color:#e4b53f;text-align:right}
#leagueHub .lh-scoreboard-close{width:100%;margin-top:14px}
#leagueHub .lh-grave-history{margin-top:8px;border-top:1px solid color-mix(in srgb,var(--line) 70%,transparent);padding-top:7px}#leagueHub .lh-grave-history summary{cursor:pointer;color:#e4b53f;font-weight:850;font-size:11px}
#leagueHub .lh-grave-score{display:grid;grid-template-columns:70px 70px 1fr;gap:8px;padding:5px 0;border-top:1px dashed color-mix(in srgb,var(--line) 60%,transparent);font-size:11px}#leagueHub .lh-grave-score:first-of-type{margin-top:7px}
@media(max-width:620px){#leagueHub .lh-scoreboard-row{grid-template-columns:34px minmax(0,1fr) 58px 54px 70px;gap:6px;font-size:11px}.lh-scoreboard-modal{padding:12px!important}}#leagueHub .lh-overview-section{margin:18px 0;padding-top:14px;border-top:1px solid var(--line)}#leagueHub .lh-overview-section:first-of-type{border-top:0;padding-top:0}#leagueHub .lh-hot-takes{margin:22px 0 8px;padding:14px 0;border:0;border-top:1px solid var(--line);border-radius:0;background:transparent}#leagueHub .lh-hot-takes h4{margin:0 0 4px;color:#e4b53f}#leagueHub .lh-hot-take{margin-top:12px;padding-top:10px;border-top:1px dashed color-mix(in srgb,#e4b53f 30%,var(--line))}#leagueHub .lh-hot-take:first-of-type{border-top:0}#leagueHub .lh-hot-take b{font-size:12px}#leagueHub .lh-hot-take p{margin:5px 0 0;line-height:1.55}#leagueHub .lh-overview-section{margin:26px 0 32px;padding-top:4px}#leagueHub .lh-overview-section p{margin:0 0 17px;line-height:1.72;color:var(--muted)}#leagueHub .lh-overview-section p:last-child{margin-bottom:0}#leagueHub .lh-overview-story{margin:22px 0 28px;padding-top:4px}#leagueHub .lh-overview-story+ .lh-overview-story{padding-top:20px;border-top:1px solid color-mix(in srgb,var(--line) 72%,transparent)}#leagueHub .lh-overview-story h5{margin:0 0 12px;color:var(--gold);font-size:15px;line-height:1.35;letter-spacing:.01em}#leagueHub .lh-team-story-section{margin:22px 0 26px}#leagueHub .lh-team-story-section h5{margin:0 0 10px;color:var(--gold);font-size:14px;line-height:1.3;letter-spacing:.01em}#leagueHub .lh-team-story-section p{margin:0 0 12px;line-height:1.72}#leagueHub .lh-team-story-section p:last-child{margin-bottom:0}#leagueHub .lh-fan-sentiment{margin:22px 0 26px;padding:16px 18px;border:1px solid color-mix(in srgb,#e4b53f 28%,var(--line));border-radius:12px;background:color-mix(in srgb,#e4b53f 4%,var(--card))}#leagueHub .lh-fan-sentiment p{margin:0 0 12px;line-height:1.7}#leagueHub .lh-fan-sentiment p:last-child{margin-bottom:0}#leagueHub .lh-sentiment-meter{margin:2px 0 16px;padding:12px 12px 10px;border:1px solid color-mix(in srgb,#e4b53f 20%,var(--line));border-radius:10px;background:color-mix(in srgb,var(--card) 92%,black)}#leagueHub .lh-sentiment-meter-head{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:end;gap:14px;margin-bottom:10px}#leagueHub .lh-sentiment-meter-mood,#leagueHub .lh-sentiment-meter-rating{display:flex;flex-direction:column;gap:3px}#leagueHub .lh-sentiment-meter-mood{justify-self:start}#leagueHub .lh-sentiment-meter-rating{justify-self:center;text-align:center}#leagueHub .lh-sentiment-meter-field{color:var(--muted);font-size:8px;font-weight:900;text-transform:uppercase;letter-spacing:.11em}#leagueHub .lh-sentiment-meter-label{color:#e4b53f;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.045em}#leagueHub .lh-sentiment-meter-score{color:#e4b53f;font-size:30px;line-height:1;font-weight:950;letter-spacing:-.03em}#leagueHub .lh-sentiment-meter-head small{color:var(--muted);font-size:10px;text-align:right;align-self:center;justify-self:end}@media(max-width:720px){#leagueHub .lh-sentiment-meter-head{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px}#leagueHub .lh-sentiment-meter-head small{grid-column:auto;justify-self:end;text-align:right;font-size:8px;line-height:1.25}}#leagueHub .lh-sentiment-track{position:relative;height:14px;border-radius:999px;background:linear-gradient(90deg,color-mix(in srgb,#7f1d1d 68%,var(--card)) 0%,color-mix(in srgb,#7f1d1d 28%,var(--card)) 25%,color-mix(in srgb,var(--muted) 26%,var(--card)) 50%,color-mix(in srgb,#e4b53f 30%,var(--card)) 75%,color-mix(in srgb,#e4b53f 72%,var(--card)) 100%);border:1px solid color-mix(in srgb,var(--line) 82%,transparent)}#leagueHub .lh-sentiment-zero{position:absolute;left:50%;top:-3px;bottom:-3px;width:1px;background:color-mix(in srgb,var(--muted) 65%,transparent)}#leagueHub .lh-sentiment-marker{position:absolute;top:50%;width:16px;height:16px;border-radius:50%;transform:translate(-50%,-50%);background:#e4b53f;border:2px solid #111;box-shadow:0 0 0 1px color-mix(in srgb,#e4b53f 72%,white);cursor:pointer;z-index:2;outline:none;transition:transform .14s ease,box-shadow .14s ease,filter .14s ease}#leagueHub .lh-sentiment-marker::after{content:"";position:absolute;inset:-8px;border-radius:50%}#leagueHub .lh-sentiment-marker:hover,#leagueHub .lh-sentiment-marker:focus-visible{transform:translate(-50%,-50%) scale(1.35);box-shadow:0 0 0 2px #111,0 0 0 4px color-mix(in srgb,#e4b53f 78%,white),0 0 14px color-mix(in srgb,#e4b53f 66%,transparent);filter:brightness(1.08);z-index:4}#leagueHub .lh-sentiment-marker.previous{width:12px;height:12px;background:var(--muted);box-shadow:0 0 0 1px color-mix(in srgb,var(--muted) 70%,white)}#leagueHub .lh-sentiment-marker.previous:hover,#leagueHub .lh-sentiment-marker.previous:focus-visible{box-shadow:0 0 0 2px #111,0 0 0 4px color-mix(in srgb,var(--muted) 75%,white),0 0 12px color-mix(in srgb,var(--muted) 62%,transparent)}#leagueHub .lh-sentiment-track.clustered .lh-sentiment-marker.previous{transform:translate(calc(-50% - 7px),-50%);z-index:3}#leagueHub .lh-sentiment-track.clustered .lh-sentiment-marker:not(.previous){transform:translate(calc(-50% + 7px),-50%)}#leagueHub .lh-sentiment-track.clustered .lh-sentiment-marker.previous:hover,#leagueHub .lh-sentiment-track.clustered .lh-sentiment-marker.previous:focus-visible{transform:translate(calc(-50% - 7px),-50%) scale(1.35);z-index:5}#leagueHub .lh-sentiment-track.clustered .lh-sentiment-marker:not(.previous):hover,#leagueHub .lh-sentiment-track.clustered .lh-sentiment-marker:not(.previous):focus-visible{transform:translate(calc(-50% + 7px),-50%) scale(1.35);z-index:5}#leagueHub .lh-sentiment-scale{position:relative;height:34px;margin-top:8px;color:var(--muted);font-size:11px;font-weight:800;line-height:1.25;text-transform:uppercase;letter-spacing:.035em}#leagueHub .lh-sentiment-scale span{position:absolute;top:0;white-space:nowrap;text-align:center;transform:translateX(-50%)}#leagueHub .lh-sentiment-scale span:nth-child(1){left:0;transform:none;text-align:left}#leagueHub .lh-sentiment-scale span:nth-child(2){left:25%}#leagueHub .lh-sentiment-scale span:nth-child(3){left:50%}#leagueHub .lh-sentiment-scale span:nth-child(4){left:75%}#leagueHub .lh-sentiment-scale span:nth-child(5){left:100%;transform:translateX(-100%);text-align:right}#leagueHub .lh-sentiment-legend{display:flex;gap:12px;flex-wrap:wrap;margin-top:8px;color:var(--muted);font-size:10px}#leagueHub .lh-column-kicker{margin-top:24px;padding-top:14px;border-top:1px solid var(--line)}#leagueHub .lh-source-note{margin-top:22px;padding-top:10px;border-top:1px solid var(--line)}#leagueHub .lh-source-note summary{cursor:pointer;color:var(--muted);font-size:10px;font-weight:800}#leagueHub .lh-source-note .lh-sub{margin:7px 0 0}
#leagueHub .lh-spotlight{border-top:1px solid var(--line);background:var(--card)!important}#leagueHub .lh-spot-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:12px}#leagueHub .lh-spot-card{display:flex;flex-direction:column;justify-content:center;align-items:stretch;gap:4px;text-align:center;border:1px solid color-mix(in srgb,#e4b53f 25%,var(--line));border-radius:12px;padding:12px;background:color-mix(in srgb,var(--card) 94%,black)}#leagueHub .lh-spot-icon{display:none}#leagueHub .lh-spot-card small{display:block;color:var(--muted);text-transform:uppercase;font-size:9px;letter-spacing:.08em}#leagueHub .lh-spot-card b{display:block;margin-top:3px;text-align:center}#leagueHub .lh-spot-card>div:nth-child(2){text-align:center}#leagueHub .lh-spot-card strong{display:block;color:#e4b53f;font-size:20px;margin-top:2px;text-align:center}#leagueHub .lh-spot-card button{width:100%;margin-top:6px}#leagueHub .lh-report{border-left:3px solid #e4b53f;padding-left:13px}#leagueHub .lh-broadcast-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer}#leagueHub .lh-broadcast-summary button{white-space:nowrap}#leagueHub .lh-article{padding:15px 0;border-top:1px solid var(--line)}#leagueHub .lh-article h4{margin:10px 0 5px;color:#e4b53f}#leagueHub .lh-article p{margin:0 0 16px;line-height:1.68;color:var(--muted)}#leagueHub .lh-archive{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}#leagueHub .lh-archive-top{margin:12px 0 10px;padding:10px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}#leagueHub .lh-archive-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:7px}#leagueHub .lh-report-title{font-size:18px!important;text-transform:none!important;letter-spacing:0!important}#leagueHub .lh-brand-button{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;width:auto!important;margin:0!important;padding:8px 12px!important;border:1px solid #e4b53f!important;border-radius:9px!important;background:color-mix(in srgb,#e4b53f 8%,#0b0d11)!important;color:#f0c85c!important;font-family:inherit!important;font-size:12px!important;font-weight:950!important;line-height:1.15!important;letter-spacing:.025em!important;text-decoration:none!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,#e4b53f 12%,transparent)!important;cursor:pointer!important;transition:background .14s ease,color .14s ease,border-color .14s ease,transform .14s ease!important}#leagueHub .lh-brand-button:hover,#leagueHub .lh-brand-button:focus-visible{background:color-mix(in srgb,#e4b53f 16%,#0b0d11)!important;color:#ffd967!important;border-color:#ffd967!important;transform:translateY(-1px)!important;outline:none!important}#leagueHub .lh-brand-button-primary{background:#e4b53f!important;color:#0d1016!important;border-color:#e4b53f!important;box-shadow:0 0 0 1px color-mix(in srgb,#e4b53f 24%,transparent),0 4px 12px rgba(0,0,0,.22)!important}#leagueHub .lh-brand-button-primary:hover,#leagueHub .lh-brand-button-primary:focus-visible{background:#f0c85c!important;color:#090b10!important;border-color:#f0c85c!important}#leagueHub .lh-brand-button-outline,#leagueHub .lh-brand-button-outline:hover,#leagueHub .lh-brand-button-outline:focus-visible{background:transparent!important;color:#e4b53f!important;border-color:#e4b53f!important;box-shadow:none!important;text-shadow:none!important;filter:none!important}#leagueHub .lh-brand-button-outline:hover,#leagueHub .lh-brand-button-outline:focus-visible{color:#ffd967!important;border-color:#ffd967!important}#leagueHub .lh-brand-button-compact{padding:6px 9px!important;font-size:10px!important;border-radius:8px!important}#leagueHub .lh-awards-page button,#leagueHub .lh-hall-page button{background:transparent!important;color:#e4b53f!important;border:1px solid #e4b53f!important;border-radius:8px!important;font-family:inherit!important;font-weight:950!important;letter-spacing:.025em!important;box-shadow:none!important;text-shadow:none!important;filter:none!important;cursor:pointer!important}#leagueHub .lh-awards-page button:hover,#leagueHub .lh-awards-page button:focus-visible,#leagueHub .lh-hall-page button:hover,#leagueHub .lh-hall-page button:focus-visible{background:transparent!important;color:#ffd967!important;border-color:#ffd967!important;box-shadow:none!important;outline:none!important}#leagueHub .lh-awards-main button,#leagueHub .lh-awards-main button:hover,#leagueHub .lh-awards-main button:focus-visible{color:#fff!important}#leagueHub .lh-inquirer-section-nav{margin:15px 0 13px;padding:12px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}#leagueHub .lh-inquirer-section-nav>span{display:block;margin-bottom:8px;color:#e4b53f;font-size:10px;font-weight:950;letter-spacing:.08em;text-transform:uppercase}#leagueHub .lh-inquirer-section-nav>div{display:flex;gap:7px;flex-wrap:wrap}#leagueHub .lh-inquirer-section-nav .lh-brand-button{background:transparent!important;border-color:transparent!important;box-shadow:none!important;color:#e4b53f!important}#leagueHub .lh-inquirer-section-nav .lh-brand-button:hover,#leagueHub .lh-inquirer-section-nav .lh-brand-button:focus-visible{background:transparent!important;border-color:transparent!important;box-shadow:none!important;color:#ffd967!important}#leagueHub .lh-badge{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:3px 7px;margin:4px 5px 0 0;color:var(--muted);font-size:10px}#leagueHub .lh-weekly-badges{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}#leagueHub .lh-weekly-badge{display:inline-flex;align-items:center;gap:5px;padding:6px 9px;border:1px solid color-mix(in srgb,#e4b53f 34%,var(--line));border-radius:999px;background:transparent;color:#f4f4f5;font-size:10px;font-weight:900;letter-spacing:.02em}#leagueHub .lh-player-week{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}#leagueHub .lh-player-week-card{border:1px solid var(--line);border-radius:11px;padding:11px;background:transparent}#leagueHub .lh-player-week-card small{display:block;color:var(--muted);font-size:10px;text-transform:uppercase;font-weight:900;letter-spacing:.06em}#leagueHub .lh-player-week-card button{display:inline!important;width:auto!important;padding:0!important;border:0!important;background:transparent!important;color:#f4f4f5!important;font:inherit!important;font-weight:900!important;text-align:left!important;box-shadow:none!important}#leagueHub .lh-player-week-card button:hover{color:#e4b53f!important}
@media(max-width:800px){#leagueHub .lh-archive-filters{grid-template-columns:1fr}#leagueHub .lh-reporter-desks{grid-template-columns:1fr 1fr}#leagueHub .lh-spot-grid{grid-template-columns:1fr 1fr}#leagueHub .lh-grid{grid-template-columns:1fr}#leagueHub .lh-wide{grid-column:auto}#leagueHub .lh-manager-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}`;document.head.appendChild(st)}
const HUB_SHARED_REFRESH_MS=5*60*1000;
const hubSharedCacheAt={trades:0,drafts:0,awards:0},hubSharedPending={trades:null,drafts:null,awards:null};
let hubSharedVisibleRefreshPending=false;
// The canonical UPDATE flow sets state.lastUpdate after rebuilding prices.
// Awards should redraw from that same state when it changes, not continue to
// show prices calculated from the prior player-value refresh.
let lastHubAwardValueToken=null;
function hubSharedSignature(value,which){
 if(which==='trades')return JSON.stringify((value?.trades||[]).map(t=>[String(t?.id||t?.transaction_id||''),t?.created||t?.created_at||'',t?.completed_at||'',t?.status||'',t?.roster_ids||[],t?.sides||[]]));
 if(which==='drafts')return JSON.stringify((value?.draft_picks||[]).map(p=>[p.draft_id,p.player_id,p.pick_no,p.roster_id,p.season]));
 return JSON.stringify((value?.records||[]).map(r=>[r.season,r.week,r.captured_at,r.generated_at,JSON.stringify(r.manager_awards||[]),JSON.stringify(r.players_of_week||{})]));
}
async function hubSharedRead(which,{force=false}={}){
 const previous=which==='trades'?tradeCache:which==='drafts'?draftCache:weeklyAwardsCache;
 if(!force&&previous&&Date.now()-hubSharedCacheAt[which]<HUB_SHARED_REFRESH_MS)return previous;
 if(hubSharedPending[which])return hubSharedPending[which];
 const request=(async()=>{
  try{
   const url=which==='trades'?'/.netlify/functions/value-history?trades=1'+(force?'&trades_fresh=1':''):
    '/.netlify/functions/league-hub?'+(which==='drafts'?'drafts=1':'weekly_awards=1');
   const response=await fetch(url,{cache:'no-store',signal:globalThis.AbortSignal?.timeout?.(25000)});
   if(!response.ok)throw Error('League Hub '+which+' HTTP '+response.status);
   const data=await response.json();
   const key=which==='trades'?'trades':which==='drafts'?'draft_picks':'records';
   if(!Array.isArray(data?.[key]))throw Error('Incomplete League Hub '+which+' response');
   if(which==='trades'){
    tradeCache=data;globalThis.fleecedTradeHistorySharedCacheV515=tradeCache;
    globalThis.primeTradeHistoryCacheV515?.(tradeCache);
   }else if(which==='drafts')draftCache=data;
   else weeklyAwardsCache=data;
   hubSharedCacheAt[which]=Date.now();return data;
  }catch(error){
   console.warn('league-hub-shared-refresh-unavailable',which,String(error?.message||error));
   if(previous)return previous;
   throw error;
  }
 })();
 hubSharedPending[which]=request;
 try{return await request}finally{if(hubSharedPending[which]===request)hubSharedPending[which]=null}
}
async function trades(options){return hubSharedRead('trades',options)}

// The Blob archive index is the publication commit marker. Always check it
// before trusting an in-browser weeklyCache: newspapers update without deploys.
function latestPublishedInquirerRow(rows){return(Array.isArray(rows)?rows:[]).filter(x=>Number(x?.season)>0&&Number(x?.week)>0).sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week))[0]||null}
function inquirerRowIsNewer(a,b){return!!a&&(!b||Number(a.season)>Number(b.season)||Number(a.season)===Number(b.season)&&Number(a.week)>Number(b.week))}
function invalidatePublishedInquirerCaches(){weeklyCache=null;spotlightWeeklyCache=null;weeklyAwardsCache=null;reporterArchiveCache={}}
let publishedArchivePendingV656=null;
async function fetchPublishedInquirerArchive(){
 if(publishedArchivePendingV656)return publishedArchivePendingV656;
 const pending=(async()=>{const response=await fetch('/.netlify/functions/league-hub?broadcast_archive=1',{cache:'no-store'});if(!response.ok)throw Error('published archive unavailable');const data=await response.json();if(!Array.isArray(data?.reports))throw Error('published archive index unavailable');return data.reports})();
 publishedArchivePendingV656=pending;
 try{return await pending}finally{if(publishedArchivePendingV656===pending)publishedArchivePendingV656=null}
}
async function weekly(){if(inquirerPreviewMode)return loadInquirerPreview();const rows=await fetchPublishedInquirerArchive(),latest=latestPublishedInquirerRow(rows);if(!latest)return{available:false,reason:'No published Inquirer edition is available yet.'};if(weeklyCache?.available&&Number(weeklyCache.season)===Number(latest.season)&&Number(weeklyCache.week)===Number(latest.week))return weeklyCache;const r=await fetch('/.netlify/functions/league-hub?broadcast_season='+Number(latest.season)+'&broadcast_week='+Number(latest.week),{cache:'no-store'});if(!r.ok)throw Error('published edition unavailable');const edition=await r.json();if(edition?.available!==true||!Array.isArray(edition.teams)||edition.teams.length!==32||!edition.league_overview?.headline)throw Error('latest indexed newspaper is not fully readable');invalidatePublishedInquirerCaches();weeklyCache=edition;return edition}
let inquirerArchiveRefreshInstalled=false,inquirerArchiveRefreshInFlight=false;
async function refreshPublishedInquirerIfAdvanced(){if(inquirerPreviewMode||dailyWeekSelection!=='latest'||inquirerArchiveRefreshInFlight||document.hidden||currentView!=='daily')return;const section=document.getElementById('leagueHub');if(!section||section.hidden)return;const refreshGeneration=leagueHubRenderGeneration,refreshNavigation=inquirerNavigationGeneration;inquirerArchiveRefreshInFlight=true;try{const rows=await fetchPublishedInquirerArchive();if(section.hidden||currentView!=='daily'||dailyWeekSelection!=='latest'||leagueHubRenderGeneration!==refreshGeneration||inquirerNavigationGeneration!==refreshNavigation)return;const latest=latestPublishedInquirerRow(rows),old=latestPublishedInquirerRow(broadcastArchive);const readerBehind=!openBroadcastTeam&&!!latest&&(!weeklyCache?.available||inquirerRowIsNewer(latest,weeklyCache));if(!inquirerRowIsNewer(latest,old)&&!readerBehind)return;broadcastArchive=rows;if(openBroadcastTeam&&weeklyCache?.available){showWeeklyArticle(weeklyCache);return}invalidatePublishedInquirerCaches();await render('daily')}catch(error){console.warn('inquirer-archive-refresh-unavailable',String(error?.message||error))}finally{inquirerArchiveRefreshInFlight=false}}
function installInquirerArchiveRefresh(){if(inquirerArchiveRefreshInstalled||inquirerPreviewMode)return;inquirerArchiveRefreshInstalled=true;setInterval(refreshPublishedInquirerIfAdvanced,60000);setInterval(refreshLiveLeagueWeekIfAdvanced,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshPublishedInquirerIfAdvanced();refreshLiveLeagueWeekIfAdvanced()}});window.addEventListener('focus',()=>{refreshPublishedInquirerIfAdvanced();refreshLiveLeagueWeekIfAdvanced()})}
// Independent completed-week feed. Newspaper availability never controls this.
function verifiedLiveLeagueWeek(w){
 const n=Number(w?.week),expected=n>=14&&n<=17?({14:12,15:8,16:4,17:2})[n]:32;
 return w?.available===true&&Number.isInteger(n)&&n>=1&&n<=17&&Array.isArray(w.teams)&&w.teams.length===expected&&new Set(w.teams.map(t=>String(t.roster_id))).size===expected&&(n<=13?w.championship_only!==true:w.championship_only===true&&w.verified_roster_count===32&&w.eligible_roster_count===expected);
}
let liveLeagueWeekPendingV656=null;
async function liveLeagueWeek(){
 if(liveLeagueWeekPendingV656)return liveLeagueWeekPendingV656;
 const pending=(async()=>{
 const r=await fetch('/.netlify/functions/league-hub?league_latest=1',{cache:'no-store'});
 if(!r.ok)throw Error('Sleeper league week unavailable');
 const w=await r.json();
 if(verifiedLiveLeagueWeek(w)){liveLeagueWeekCache=w;return w}
 return null;
 })();
 liveLeagueWeekPendingV656=pending;
 try{return await pending}finally{if(liveLeagueWeekPendingV656===pending)liveLeagueWeekPendingV656=null}
}
// A user-selected historical week is local to Daily. It never replaces the
// canonical latest-week cache used by Awards or Managers.
let dailyWeekSelection='latest',dailyWeekContext=null;
const dailyWeekReadCache=new Map();
function dailyWeekChoices(latest){
 const season=Number(latest?.season),week=Number(latest?.week);
 if(latest?.available!==true||!Number.isInteger(season)||!Number.isInteger(week)||week<1||week>17)return[];
 return Array.from({length:week},(_,i)=>({season,week:week-i,key:season+'-'+(week-i)}));
}
function dailyWeekFilterHTML(latest=liveLeagueWeekCache){
 if(inquirerPreviewMode)return '';
 const choices=dailyWeekChoices(latest);
 if(!choices.length)return '';
 const options=choices.map(x=>'<option value="'+esc(x.key)+'"'+(dailyWeekSelection===x.key?' selected':'')+'>'+esc(x.season+' Week '+x.week)+'</option>').join('');
 return '<div class="lh-card lh-wide lh-daily-week-filter"><label class="lh-article-picker"><span>Fleeced Daily • Week</span><select data-lh-daily-week><option value="latest"'+(dailyWeekSelection==='latest'?' selected':'')+'>Latest completed week</option>'+options+'</select></label><div class="lh-sub">Weekly results, Players of the Week, Inquirer and Trade Wire follow the selected week. Career and live league records remain current.</div></div>';
}
async function resolveDailyWeek(latest,selection=dailyWeekSelection){
 if(selection==='latest')return latest;
 const choice=dailyWeekChoices(latest).find(x=>x.key===selection);
 if(!choice)return{available:false,reason:'Selected completed week unavailable'};
 if(choice.week===Number(latest.week))return latest;
 const cached=dailyWeekReadCache.get(choice.key);
 if(cached)return cached;
 try{
  const r=await fetch('/.netlify/functions/league-hub?league_week='+choice.week,{cache:'no-store'});
  const w=r.ok?await r.json():null;
  if(verifiedLiveLeagueWeek(w)&&Number(w.season)===choice.season&&Number(w.week)===choice.week){
   const selected={...w,historical_selection:true};dailyWeekReadCache.set(choice.key,selected);return selected;
  }
 }catch(error){console.warn('daily-week-unavailable',String(error?.message||error))}
 return{available:false,season:choice.season,week:choice.week,historical_selection:true,reason:'Verified matchup results unavailable for this week'};
}
async function dailyEditionForWeek(latestEdition,week,archiveRows,selection=dailyWeekSelection){
 if(selection==='latest')return latestEdition;
 const season=Number(week?.season),number=Number(week?.week);
 if(Number(latestEdition?.season)===season&&Number(latestEdition?.week)===number)return latestEdition;
 if(!archiveRows.some(x=>Number(x.season)===season&&Number(x.week)===number))return{available:false,season,week:number,reason:'No published Inquirer edition for this selected week.'};
 try{
  const r=await fetch('/.netlify/functions/league-hub?broadcast_season='+season+'&broadcast_week='+number,{cache:'no-store'});
  const edition=r.ok?await r.json():null;
  if(edition?.available===true&&Number(edition.season)===season&&Number(edition.week)===number&&edition.teams?.length===32)return edition;
 }catch{}
 return{available:false,season,week:number,reason:'Published edition temporarily unavailable for this selected week.'};
}
function dailyTradesForWeek(all,week,selection=dailyWeekSelection){
 return selection==='latest'?all:all.filter(t=>Number(t.season)===Number(week?.season)&&Number(t.week)===Number(week?.week));
}
let liveLeagueWeekRefreshInFlight=false;
async function refreshLiveLeagueWeekIfAdvanced(){
 if(inquirerPreviewMode||liveLeagueWeekRefreshInFlight||document.hidden||!['daily','managers','awards'].includes(currentView)||openBroadcastTeam)return;
 const panel=document.getElementById('leagueHub');
 if(!panel||panel.hidden)return;
 const refreshGeneration=leagueHubRenderGeneration,refreshView=currentView;
 liveLeagueWeekRefreshInFlight=true;
 try{
  const old=liveLeagueWeekCache,latest=await liveLeagueWeek();
  if(latest&&(!old||Number(latest.season)>Number(old.season)||
   Number(latest.season)===Number(old.season)&&Number(latest.week)>Number(old.week)||
   JSON.stringify(latest.teams.map(t=>[t.roster_id,t.points,t.opponent_points]))!==
   JSON.stringify((old.teams||[]).map(t=>[t.roster_id,t.points,t.opponent_points])))){
   clearManagerHistoryCache(); // verified completed week invalidates stale manager history
   weeklyAwardsCache=null; // completed Sleeper weeks also earn new weekly badges
   spotlightWeeklyCache=null;
   allTimeHighCaptureAt=0;
   if(!panel.hidden&&currentView===refreshView&&leagueHubRenderGeneration===refreshGeneration&&!openBroadcastTeam)await render(refreshView);
  }
 }catch(error){console.warn('league-week-refresh-unavailable',String(error?.message||error))}
 finally{liveLeagueWeekRefreshInFlight=false}
}
async function weeklyAwards(options){return hubSharedRead('awards',options)}
async function spotlightWeek(w,archiveRows=null){if(w?.available&&Array.isArray(w?.teams)&&w.teams.length){spotlightWeeklyCache=w;return w}if(spotlightWeeklyCache?.available&&Array.isArray(spotlightWeeklyCache?.teams)&&spotlightWeeklyCache.teams.length)return spotlightWeeklyCache;let rows=archiveRows;if(!Array.isArray(rows)){const arc=await fetch('/.netlify/functions/league-hub?broadcast_archive=1',{cache:'no-store'}).then(r=>r.ok?r.json():{reports:[]}).catch(()=>({reports:[]}));rows=arc?.reports||[]}const season=Number(w?.season)||0,latest=(rows||[]).filter(x=>!season||Number(x.season)===season).slice().sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week))[0]||(rows||[]).slice().sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week))[0];if(!latest)return null;const x=await fetch('/.netlify/functions/league-hub?broadcast_season='+Number(latest.season)+'&broadcast_week='+Number(latest.week),{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);if(x?.available&&Array.isArray(x?.teams)&&x.teams.length){spotlightWeeklyCache=x;return x}return null}
async function drafts(options){return hubSharedRead('drafts',options)}
const MANAGER_REFRESH_MS=300000;
let managerCacheAt=0,managerRequest=null,managerRequestGeneration=0,managerVisibleRefreshPending=false;
function clearManagerHistoryCache(){managerCache=null;managerCacheAt=0;managerRequestGeneration++;managerRequest=null}
function managerVersionSignature(data){return JSON.stringify([
 data?.cache_version||0,data?.generated_at||'',data?.scoring_history?.through_season||0,
 data?.scoring_history?.through_week||0,(data?.current||[]).length,
 (data?.career||[]).length,(data?.games||[]).length
])}
async function managers({force=false}={}){
 if(inquirerPreviewMode){
  if(managerCache&&!force)return managerCache;
  const edition=weeklyCache||await weekly();
  managerCache=edition?.manager_history_snapshot||{current:[],graveyard:[],career:[],unavailable:true};
  managerCacheAt=Date.now();return managerCache;
 }
 if(!force&&managerCache&&Date.now()-managerCacheAt<MANAGER_REFRESH_MS)return managerCache;
 if(managerRequest)return managerRequest;
 const generation=managerRequestGeneration;
 const request=(async()=>{
  try{
   const response=await fetch('/.netlify/functions/league-hub?managers=1',{cache:'no-store'});
   if(!response.ok)throw Error('Managers history HTTP '+response.status);
   const fresh=await response.json();
   if(!Array.isArray(fresh?.current)||fresh.current.length!==32||!Array.isArray(fresh?.career)||!fresh.career.length)
    throw Error('Managers history is incomplete');
   if(generation===managerRequestGeneration){managerCache=fresh;managerCacheAt=Date.now()}
   return generation===managerRequestGeneration?fresh:(managerCache||fresh);
  }catch(error){
   console.warn('managers-refresh-unavailable',String(error?.message||error));
   // A temporary Sleeper outage must not replace verified manager records
   // with an empty or incomplete response.
   return managerCache||{current:[],graveyard:[],career:[],unavailable:true};
  }
 })();
 managerRequest=request;
 try{return await request}finally{if(managerRequest===request)managerRequest=null}
}
async function refreshManagersIfVisible(){
 if(managerVisibleRefreshPending||inquirerPreviewMode||document.hidden||!['managers','career'].includes(currentView))return;
 const panel=document.getElementById('leagueHub');
 if(!panel||panel.hidden)return;
 const refreshGeneration=leagueHubRenderGeneration,refreshView=currentView,refreshManager=selectedManagerId;
 managerVisibleRefreshPending=true;
 try{
  const previous=managerVersionSignature(managerCache),next=await managers({force:true});
  const managersChanged=!next?.unavailable&&managerVersionSignature(next)!==previous;
  // Manager trade summaries depend on a separate shared completed-Sleeper feed.
  // Revalidate it as well; never erase verified cached trades on fetch failure.
  let tradesChanged=false;
  try{
   const response=await fetch('/.netlify/functions/value-history?trades=1',{cache:'no-store'});
   if(!response.ok)throw Error('completed trades HTTP '+response.status);
   const fresh=await response.json();
   if(!Array.isArray(fresh?.trades))throw Error('completed trade feed is incomplete');
   const tradeSignature=data=>JSON.stringify((data?.trades||[]).map(t=>[
    String(t?.id||t?.transaction_id||''),t?.created_at||'',t?.completed_at||'',t?.status||''
   ]));
   tradesChanged=tradeSignature(fresh)!==tradeSignature(tradeCache);
   tradeCache=fresh;
   globalThis.fleecedTradeHistorySharedCacheV515=tradeCache;
   globalThis.primeTradeHistoryCacheV515?.(tradeCache);
  }catch(error){console.warn('manager-trade-refresh-unavailable',String(error?.message||error))}
  // Manager Spotlight must move when the independent completed-week feed
  // advances, even when the manager-history Blob has not changed yet.
  const previousLeagueWeek=liveLeagueWeekCache;
  let spotlightChanged=false;
  try{
   const latest=await liveLeagueWeek();
   if(latest?.available){
    const sig=x=>JSON.stringify([Number(x?.season)||0,Number(x?.week)||0,
     (x?.teams||[]).map(g=>[g.roster_id,g.points,g.opponent_points,g.projected,g.opponent_projected])]);
    spotlightChanged=sig(latest)!==sig(previousLeagueWeek);
   }
  }catch(error){console.warn('manager-spotlight-week-refresh-unavailable',String(error?.message||error))}
  if(!managersChanged&&!tradesChanged&&!spotlightChanged)return;
  if(managersChanged){weeklyAwardsCache=null;spotlightWeeklyCache=null}
  if(tradesChanged)draftCache=null;
  // Rerender only the still-active manager/card/leaderboard.
  if(!panel.hidden&&currentView===refreshView&&leagueHubRenderGeneration===refreshGeneration&&selectedManagerId===refreshManager)await render(refreshView,refreshManager);
 }catch(error){console.warn('manager-view-refresh-unavailable',String(error?.message||error))}
 finally{managerVisibleRefreshPending=false}
}
function installManagerRefresh(){
 if(inquirerPreviewMode)return;
 setInterval(refreshManagersIfVisible,MANAGER_REFRESH_MS);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshManagersIfVisible()});
 window.addEventListener('focus',refreshManagersIfVisible);
}

async function reporterDirectory(){if(reporterDirectoryCache)return reporterDirectoryCache;const r=await fetch('/.netlify/functions/league-hub?reporters=1',{cache:'no-store'});if(!r.ok)return{reporters:[]};reporterDirectoryCache=await r.json();return reporterDirectoryCache}
async function reporterArchive(id){const k=String(id||'');if(!k)return null;if(reporterArchiveCache[k])return reporterArchiveCache[k];const r=await fetch('/.netlify/functions/league-hub?reporter_archive='+encodeURIComponent(k),{cache:'no-store'});if(!r.ok)return null;const j=await r.json();reporterArchiveCache[k]=j;return j}

function managerNameForRoster(id){const rid=String(id);const cur=(managerCache?.current||[]).find(x=>String(x.roster_id)===rid);if(cur?.sleeper_id)return String(cur.sleeper_id);const assignment=(managerCache?.assignments||[]).filter(x=>String(x.roster_id)===rid).sort((a,b)=>(Number(b.season)||0)-(Number(a.season)||0))[0];if(assignment?.sleeper_id)return String(assignment.sleeper_id);const team=(globalThis.state?.teams||[]).find(x=>String(x.id)===rid);return String(team?.manager||team?.owner_name||team?.name||teamName(rid))}
function tradeKey(t){return String(t?.id||t?.transaction_id||((t?.created||'unknown')+':'+(t?.roster_ids||[]).join('-')))}
function hindsightDelta(trade){try{
 const sides=trade?.sides||[],rosters=sides.map(s=>String(s?.roster_id||''));
 if(sides.length!==2||new Set(rosters).size!==2||rosters.some(x=>!x||x==='0'))return null;
 const fn=globalThis.tradeHistoryAdjustedHindsightV477;
 if(typeof fn!=='function')return null;
 const h=fn(trade);
 if(!h||![h.a,h.b,h.edge].every(v=>Number.isFinite(Number(v)))||
    ![0,1].includes(Number(h.winner))||Number(h.edge)<0||
    Math.abs(Math.abs(Number(h.a)-Number(h.b))-Number(h.edge))>0.001)return null;
 return h;
}catch{return null}}
function originalTradeDelta(trade){try{const fn=globalThis.tradeHistoryAdjustedOriginalV505;if(typeof fn!=='function')return null;const h=fn(trade);if(!h||!Number.isFinite(Number(h.aRaw))||!Number.isFinite(Number(h.bRaw))||!Number.isFinite(Number(h.edge))||!String(h.label||'').trim())return null;return h}catch{return null}}
function inquirerTradeClassificationQuip(label,rid,context={}){
 const key=/^fleeced!?$/i.test(label)?'fleeced':/^fair$/i.test(label)?'fair':/^excellent fit$/i.test(label)?'excellent':/^negotiable$/i.test(label)?'negotiable':'other',
  own=String(context?.teamName||'This team'),other=String(context?.otherName||'the other side'),manager=String(context?.managerName||'management').trim(),
  ownManager=manager?('GM '+manager):'management',teamIsWinner=!!context?.teamIsWinner,loserIsTeam=!!context?.loserIsTeam,
  seed=String(context?.salt||'')+'|'+String(rid||'')+'|'+own+'|'+key,index=[...seed].reduce((n,ch)=>(Math.imul(n,33)+ch.charCodeAt(0))>>>0,5381)%4;
 if(key==='fleeced'){
  const loserBanks={
   'walter-mercer':[
    own+' got fleeced, and the fans have every right to ask what '+ownManager+' saw that the value did not. One bad deal can be survived; if this becomes a habit, the patience around this roster will disappear faster than the excuses.',
    own+' got fleeced. The fan base can live with an aggressive move, but not with repeatedly paying the premium and getting the smaller package back. If this turns into a pattern, '+ownManager+' is going to have a much harder question to answer than this week’s score.',
    own+' got fleeced, which puts '+ownManager+' under a brighter light than before the trade. Do it once and people grumble; do it again and the fans start wondering whether management is solving roster problems or creating new ones.',
    own+' got fleeced. Fans will forgive a swing that misses, but there is a difference between taking a risk and repeatedly donating value. If another deal looks like this, '+ownManager+' should expect the next round of questions to be louder.'
   ],
   'tess-delaney':[
    own+' got fleeced, and suddenly the fan base is less interested in the ambition of the move than in why '+ownManager+' paid so much for it. One expensive misread is survivable; a second starts looking like a management philosophy nobody asked for.',
    own+' got fleeced. Supporters can tolerate boldness, but boldness becomes exhausting when the other side keeps leaving with more value. If this becomes a recurring habit, '+ownManager+' will have to explain why every grand idea seems to come with a surcharge.',
    own+' got fleeced. One transaction can be defended; a pattern of them would turn every future negotiation into a referendum on '+ownManager+'.',
    own+' got fleeced. The fans are not going to revolt over one trade, but they are entitled to wonder why '+ownManager+' came away lighter after spending so heavily. Repeat it and patience becomes a scarcer asset than anything in the deal.'
   ],
   'mack-hollis':[
    own+' got fleeced. Fans are already looking at '+ownManager+' and asking the obvious question: how many times can you lose the value before “aggressive” stops sounding brave?',
    own+' got fleeced, and that puts '+ownManager+' on notice. One ugly deal is a mistake; two starts looking like a hobby, and the fan base will not be gentle about the distinction.',
    own+' got fleeced. The fans can shrug off one bad swing; if '+ownManager+' keeps sending out more value than comes back, the next headline writes itself.',
    own+' got fleeced, and nobody needs a calculator to understand why the fan base is annoyed. If this becomes a pattern, '+ownManager+' will be answering for the roster construction before Sunday even gets a chance to.'
   ],
   'nora-voss':[
    own+' got fleeced. Fans now have a legitimate reason to question '+ownManager+', because the adjusted gap survived every charitable interpretation. If another trade ends the same way, this stops looking isolated.',
    own+' got fleeced, and that moves the scrutiny from the transaction to '+ownManager+'. One bad outcome can happen to anyone; repeated outcomes like this would force a much less comfortable question about how this roster values its own assets.',
    own+' got fleeced. The concern is not that one trade went badly; it is whether '+ownManager+' learns anything from it.',
    own+' got fleeced, which gives the fan base something more substantial than ordinary post-trade complaining. One miss is noise. If '+ownManager+' repeats it, the noise becomes evidence of a decision-making problem.'
   ]
  };
  const winnerBanks={
   'walter-mercer':[
    own+' did the fleecing here, and the fans should be asking '+ownManager+' for more of whatever made this negotiation work. '+other+' is the side left explaining the gap.',
    own+' came out on the good side of a Fleeced! deal. That is the kind of aggression a fan base enjoys because somebody else is stuck defending the bill.',
    own+' did the fleecing, and '+ownManager+' gets the credit for turning an aggressive move into an actual value win instead of a slogan.',
    own+' is the team doing the fleecing here. Fans can enjoy this one without squinting at the math; '+other+' has the uncomfortable part of the postmortem.'
   ],
   'tess-delaney':[
    own+' did the fleecing, which is a much more pleasant management story from this side of the trade. '+ownManager+' can take the applause while '+other+' works on an explanation.',
    own+' came out on the right side of a Fleeced! deal. The fan base gets to enjoy the rare luxury of watching the other front office defend the expensive idea.',
    own+' did the fleecing here, and '+ownManager+' earned the right to look pleased with the negotiation. The value gap belongs to '+other+' now.',
    own+' is holding the better end of a Fleeced! deal. That turns management criticism into management credit, at least until the next transaction gives everyone something new to yell about.'
   ],
   'mack-hollis':[
    own+' did the fleecing. That is a back-page win for '+ownManager+' and a long film session for '+other+'.',
    own+' came out on the good side of a Fleeced! deal. Fans can cheer the aggression this time because the value actually came home with it.',
    own+' did the fleecing here, and '+ownManager+' gets the headline. '+other+' gets the questions.',
    own+' is the team doing the fleecing. That is how an aggressive move is supposed to look when the numbers stop talking and start shouting.'
   ],
   'nora-voss':[
    own+' did the fleecing, and the adjusted gap gives '+ownManager+' a concrete reason to defend the move. '+other+' is the side left with the harder management question.',
    own+' finished on the winning side of a Fleeced! deal. The value difference is large enough that the praise belongs with '+ownManager+', not with hindsight luck.',
    own+' did the fleecing here. From this side of the transaction, the evidence supports the decision-making rather than asking management to explain it away.',
    own+' is the team that came away with the Fleeced! advantage. Fans can credit '+ownManager+' for the value win while '+other+' figures out how it got there.'
   ]
  },bank=(loserIsTeam?loserBanks:winnerBanks)[rid]||(loserIsTeam?loserBanks:winnerBanks)['walter-mercer'];
  return bank[index];
 }
 const banks={
  fair:[
   own+' ended up getting a fair deal—close enough that neither side needs to invent a victory parade.',
   own+' got a fair deal here. There is an edge to argue about, but not enough of one to call the deal a theft.',
   own+' came away with a fair deal. The value stayed close enough that the football case matters more than the bragging rights.',
   own+' ended up with a fair deal: defensible value, no fleece, and very little room for a victory speech.'
  ],
  excellent:[
   'This ended up being an excellent fit for '+own+'. The value holds up and the move makes sense without requiring a heroic explanation.',
   own+' got an excellent fit out of this deal, the sort of transaction management can point to without immediately changing the subject.',
   'This ended up as an excellent fit for '+own+': strong enough value and a clean enough match to justify the move.',
   own+' ended up with an excellent fit and can move on. There is not much here for the critics to grab.'
  ],
  negotiable:[
   own+' ended up in negotiable territory—good enough to defend, not clean enough to stop the argument.',
   own+' got a negotiable deal. It is close enough to make sense and loose enough to keep the group chat employed.',
   own+' ended up with a negotiable deal: no fleece, no obvious steal, and enough value difference to keep both managers talking.',
   own+' got a negotiable deal here. The trade is defensible, but nobody should be engraving the trophy.'
  ],
  other:[
   'From '+own+'’s side, the adjusted numbers leave this at '+label+'.',
   own+' lands at '+label+' once the Value Adjustment is applied.',
   'For '+own+', '+label+' is the adjective supported by the adjusted value.',
   own+' comes out of the evaluation at '+label+'.'
  ]
 };
 return (banks[key]||banks.other)[index];
}
function inquirerTeamTradeCommentary(t,reporter){
 const articleTrades=Array.isArray(t?.trade_history)?t.trade_history:[],canonical=tradeCache?.trades||[],seen=new Set(),rows=[],rid=String(reporter?.id||'walter-mercer');
 for(const archived of articleTrades){
  const key=tradeKey(archived);if(!key||seen.has(key))continue;seen.add(key);
  const trade=canonical.find(x=>tradeKey(x)===key)||archived,h=originalTradeDelta(trade),sides=trade?.sides||[];
  if(!h||sides.length!==2)continue;
  const teamIndex=sides.findIndex(s=>String(s?.roster_id)===String(t?.roster_id));if(teamIndex<0)continue;
  const otherIndex=teamIndex===0?1:0,ownSide=sides[teamIndex],otherSide=sides[otherIndex],
    ownName=String(t?.team_name||trade?.team_names?.[String(ownSide?.roster_id)]||teamName(ownSide?.roster_id)),
    otherName=String(trade?.team_names?.[String(otherSide?.roster_id)]||teamName(otherSide?.roster_id)),
    ownRaw=teamIndex===0?Number(h.aRaw):Number(h.bRaw),otherRaw=teamIndex===0?Number(h.bRaw):Number(h.aRaw),
    total=Number(h.totalRawValueExchanged),edge=Number(h.edge),winnerSide=sides[Number(h.winner)===1?1:0],
    winnerName=String(String(winnerSide?.roster_id)===String(t?.roster_id)?ownName:(trade?.team_names?.[String(winnerSide?.roster_id)]||teamName(winnerSide?.roster_id))),
    loserSide=sides[Number(h.winner)===1?0:1],
    loserName=String(String(loserSide?.roster_id)===String(t?.roster_id)?ownName:(trade?.team_names?.[String(loserSide?.roster_id)]||teamName(loserSide?.roster_id))),
    label=String(h.label||'Trade');
  if(![ownRaw,otherRaw,total,edge].every(Number.isFinite)||total<=0)continue;
  const leads={
    'walter-mercer':ownName+' came out of the deal with '+fmt(ownRaw)+' points of snapshot value; '+otherName+' took '+fmt(otherRaw)+'. Across '+fmt(total)+' points changing hands, that is not a rounding error.',
    'tess-delaney':'The deal moved '+fmt(total)+' points of snapshot value, with '+ownName+' taking '+fmt(ownRaw)+' and '+otherName+' taking '+fmt(otherRaw)+'.',
    'mack-hollis':fmt(total)+' points of snapshot value changed hands: '+ownName+' got '+fmt(ownRaw)+'; '+otherName+' got '+fmt(otherRaw)+'.',
    'nora-voss':'The transaction moved '+fmt(total)+' points of snapshot value—'+ownName+' received '+fmt(ownRaw)+', '+otherName+' received '+fmt(otherRaw)+'.'
   },
   teamIsWinner=String(winnerSide?.roster_id)===String(t?.roster_id),loserIsTeam=String(loserSide?.roster_id)===String(t?.roster_id),
   adjusted=edge===0?'Value Adjustment brings it all the way back to even.':(teamIsWinner?ownName+' still comes out '+fmt(edge)+' points ahead after Value Adjustment.':ownName+' still finishes '+fmt(edge)+' points behind after Value Adjustment.'),
   quip=inquirerTradeClassificationQuip(label,rid,{teamName:ownName,otherName,teamIsWinner,loserIsTeam,managerName:t?.manager_name,salt:key});
  rows.push({text:(leads[rid]||leads['walter-mercer'])+' '+adjusted+' '+quip,tradeKey:key,counterparty:otherName});
 }
 return rows;
}
function inquirerHeadToHeadCommentary(t,reporter){
 const rid=String(t?.roster_id||''),oid=String(t?.next_opponent_roster_id||''),season=Number(t?.week_classification?.season||weeklyCache?.season),week=Number(t?.week_classification?.week||weeklyCache?.week);
 if(!rid||!oid||!Number.isFinite(season)||!Number.isFinite(week))return[];
 const games=(managerCache?.games||[]).filter(g=>{
  const y=Number(g?.season),w=Number(g?.week);
  return y>=2024&&y<=season&&String(g?.roster_id)===rid&&String(g?.opponent_roster_id)===oid&&(y<season||w<=week);
 });
 if(!games.length)return[];
 let wins=0,losses=0,ties=0;
 for(const g of games){const p=Number(g?.points),op=Number(g?.opponent_points);if(!Number.isFinite(p)||!Number.isFinite(op))continue;if(p>op)wins++;else if(p<op)losses++;else ties++}
 const total=wins+losses+ties;if(!total)return[];
 const own=String(t?.team_name||teamName(rid)),opp=String(t?.next_opponent_name||teamName(oid)),
  ownRec=wins+'-'+losses+(ties?'-'+ties:''),oppRec=losses+'-'+wins+(ties?'-'+ties:''),
  lead=wins-losses,leader=lead>0?own:lead<0?opp:'',trailer=lead>0?opp:lead<0?own:'',
  absLead=Math.abs(lead),decided=Math.max(1,wins+losses),dominant=absLead>=2&&Math.max(wins,losses)/decided>=.75,
  close=absLead===1,reporterId=String(reporter?.id||'walter-mercer');
 const first='Since 2024, '+own+' is '+ownRec+' against '+opp+'; '+opp+' is '+oppRec+' going the other way.';
 let second='',third='';
 if(!lead){
  const bank={
   'walter-mercer':'The series is dead even, which is a good reminder that history has declined to do anybody a favor here.',
   'tess-delaney':'The series is even, so neither side gets to arrive carrying ancestral rights to the result.',
   'mack-hollis':'Dead even. Nobody gets to bring the old scores in like a permission slip.',
   'nora-voss':'The history is even. There is no trend to hide behind and no old edge worth pretending is bigger than it is.'
  };second=bank[reporterId]||bank['walter-mercer'];third='Next week gets to break the tie instead of merely adding another footnote to it.';
 }else if(dominant){
  const bank={
   'walter-mercer':leader+' has owned the recent series, and '+trailer+' has spent this stretch doing most of the explaining.',
   'tess-delaney':leader+' has controlled this matchup often enough that calling it coincidence is beginning to sound like wishful thinking.',
   'mack-hollis':leader+' has been running this series. '+trailer+' would probably enjoy changing the headline for once.',
   'nora-voss':leader+' has the clear historical edge, and '+trailer+' has not produced much evidence to soften it.'
  };second=bank[reporterId]||bank['walter-mercer'];third='Another result in the same direction would turn a trend into something the losing side has to carry around all season.';
 }else if(close){
  const bank={
   'walter-mercer':leader+' has the edge by one game, which is a lead, not a dynasty.',
   'tess-delaney':leader+' owns the narrow edge; close enough to argue with, persistent enough to notice.',
   'mack-hollis':leader+' is up one game. That is rivalry material, not a parade route.',
   'nora-voss':leader+' leads by one, a small advantage that is visible without being conclusive.'
  };second=bank[reporterId]||bank['walter-mercer'];third='This one can tighten the history or finally give that edge some real weight.';
 }else{
  const bank={
   'walter-mercer':leader+' has the better of the series, but the margin is still close enough that nobody should frame it as ownership.',
   'tess-delaney':leader+' has the stronger history without quite reaching domination; enough advantage to matter, not enough to swagger.',
   'mack-hollis':leader+' has the edge, but '+trailer+' is still close enough to make one Sunday annoyingly important.',
   'nora-voss':leader+' has the better record in the matchup, though the gap is still smaller than a full-blown pattern.'
  };second=bank[reporterId]||bank['walter-mercer'];third='Next week either narrows that file or gives the leader another line to underline.';
 }
 return[first+' '+second+' '+third];
}
function managementSectionMentionsTrade(section){
 const text=(section?.paragraphs||[]).join(' ');
 return /\btrade(?:d|s)?\b|\bdeal\b|\bswapp?ed\b|\bchanged hands\b|\bsending\b[^.]{0,100}\bother way\b/i.test(text);
}
// Reconcile unique completed transactions before using their adjusted edges.
function awardTradeLedger(all,{strict=false}={}){
 const teams=(globalThis.state?.teams||[]).map(t=>String(t.id)),known=new Set(teams);
 const seen=new Map(),entries=[],issues=[],counts={input:all.length,duplicates:0,multiTeam:0,unavailable:0};
 for(const t of all){
  const id=String(t?.id||t?.transaction_id||'').trim(),season=Number(t?.season)||0;
  const sides=Array.isArray(t?.sides)?t.sides:[],rosters=sides.map(s=>String(s?.roster_id||''));
  if(!id){issues.push('missing transaction ID');continue}
  const key=season+'|'+id;
  const signature=JSON.stringify(sides.map(s=>[String(s.roster_id),[...(s.player_ids||[])].map(String).sort(),(s.picks||[]).map(p=>[p.season,p.round,p.original_roster_id,p.drafted_player_id||''].join(':')).sort()]).sort((a,b)=>a[0].localeCompare(b[0])));
  if(seen.has(key)){
   counts.duplicates++;
   if(seen.get(key)!==signature)issues.push('conflicting duplicate '+key);
   continue;
  }
  seen.set(key,signature);
  if(sides.length>2){counts.multiTeam++;continue}
  if(sides.length!==2||new Set(rosters).size!==2||rosters.some(r=>!known.has(r))){issues.push('invalid participants '+key);continue}
  const declared=(t.roster_ids||[]).map(String);
  if(declared.length!==2||new Set(declared).size!==2||rosters.some(r=>!declared.includes(r))){issues.push('participant mismatch '+key);continue}
  const h=hindsightDelta(t);
  if(!h){counts.unavailable++;continue}
  const edge=Number(h.a)-Number(h.b);
  if(!Number.isFinite(edge)||Math.abs(Math.abs(edge)-Number(h.edge))>0.001||Number(h.winner)!==(edge>=0?0:1)){issues.push('invalid edge '+key);continue}
  entries.push({id,season,rosters,edge});
 }
 if(strict&&(issues.length||!entries.length))throw Error('Award trade reconciliation refused: '+issues.slice(0,8).join('; '));
 return{teams,entries,issues,counts};
}
function teamTradeStats(all,{strict=false}={}){
 const ledger=awardTradeLedger(all,{strict}),m=new Map(ledger.teams.map(id=>[id,{id,trades:0,wins:0,losses:0,net:0,biggestWin:0,biggestLoss:0,biggestWinTrade:'',biggestLossTrade:''}]));
 for(const t of ledger.entries){
  for(const [i,id] of t.rosters.entries()){
   const x=m.get(id),diff=i===0?t.edge:-t.edge;
   x.trades++;x.net+=diff;
   if(diff>0){x.wins++;if(diff>x.biggestWin){x.biggestWin=diff;x.biggestWinTrade=t.id}}
   else if(diff<0){x.losses++;if(diff<x.biggestLoss){x.biggestLoss=diff;x.biggestLossTrade=t.id}}
  }
 }
 const rows=[...m.values()];
 if(strict){
  // Independent per-team reduction of the signed transaction ledger.
  for(const row of rows){
   const mine=ledger.entries.filter(t=>t.rosters.includes(row.id)).map(t=>t.rosters[0]===row.id?t.edge:-t.edge);
   const expected={trades:mine.length,wins:mine.filter(v=>v>0).length,losses:mine.filter(v=>v<0).length,net:mine.reduce((a,b)=>a+b,0),biggestWin:Math.max(0,...mine),biggestLoss:Math.min(0,...mine)};
   for(const [key,value] of Object.entries(expected))if(Math.abs(row[key]-value)>0.001)throw Error('Award trade parity mismatch '+row.id+' '+key);
  }
  if(Math.abs(rows.reduce((n,r)=>n+r.net,0))>0.001||rows.reduce((n,r)=>n+r.trades,0)!==2*ledger.entries.length)throw Error('Award trade ledger fails league conservation');
 }
 return rows;
}
function openTradeHistory(team=''){activate('tradeHistory');const b=document.querySelector('.tabs button[data-tab="tradeHistory"]');b?.click();if(team){let n=0;const timer=setInterval(()=>{if(document.getElementById('tradeHistory')?.hidden){clearInterval(timer);return}n++;if(typeof globalThis.openTradeHistoryTeamV455==='function'){globalThis.openTradeHistoryTeamV455(String(team));clearInterval(timer)}else if(n>20)clearInterval(timer)},50)}}
function openValueHistoryTeam(id,comparison=false){activate('valueHistory');document.querySelector('.tabs button[data-tab="valueHistory"]')?.click();let n=0;const timer=setInterval(()=>{if(document.getElementById('valueHistory')?.hidden){clearInterval(timer);return}n++;if(typeof globalThis.openValueHistoryTeamV458==='function'){globalThis.openValueHistoryTeamV458(String(id),!!comparison);clearInterval(timer)}else if(n>20)clearInterval(timer)},50)}
function openValueHistoryPlayer(id){const pid=String(id||'');if(!pid)return;activate('valueHistory');document.querySelector('.tabs button[data-tab="valueHistory"]')?.click();let n=0;const timer=setInterval(()=>{if(document.getElementById('valueHistory')?.hidden){clearInterval(timer);return}n++;const api=globalThis.valueHistoryV331;if(typeof api?.openPlayer==='function'){clearInterval(timer);api.openPlayer(pid)}else if(n>30)clearInterval(timer)},50)}
function closeScoringLeaderboard(){document.getElementById('lhScoringLeaderboard')?.remove()}
function openScoringLeaderboard(key){
 const labels={year_highest:'Highest Scorer of the Year',year_lowest:'Lowest Scorer of the Year',all_time_highest:'All-Time Highest Scorer',all_time_lowest:'All-Time Lowest Scorer'},rows=managerCache?.scoring_history?.leaderboards?.[String(key)]||[],host=document.getElementById('leagueHub');if(!host)return;
 closeScoringLeaderboard();const root=document.createElement('div');root.id='lhScoringLeaderboard';root.className='lh-scoreboard-backdrop';root.setAttribute('role','presentation');
 root.innerHTML=`<div class="lh-scoreboard-modal" role="dialog" aria-modal="true" aria-label="${esc(labels[key]||'Scoring leaderboard')}"><h4>🏈 ${esc(labels[key]||'Scoring leaderboard')}</h4><p>Top ${Math.min(50,rows.length)} completed fantasy-team scoring weeks${String(key).startsWith('all_time_')?' since 2024':' in '+esc(managerCache?.scoring_history?.through_season||'the current season')}.</p><div class="lh-scoreboard-list"><div class="lh-scoreboard-row lh-scoreboard-head"><span>Rank</span><span>Manager</span><span>Year</span><span>Week / Round</span><span>Score</span></div>${rows.slice(0,50).map((r,i)=>`<div class="lh-scoreboard-row"><span>#${i+1}</span><b>${esc(r.manager_name||r.user_id||'—')}</b><span>${esc(r.season)}</span><span>${esc(r.playoff?(r.round_label||('Week '+r.week+' Playoffs')):('Week '+r.week))}</span><span class="lh-scoreboard-score">${Number(r.score||0).toFixed(1)}</span></div>`).join('')||'<div class="lh-sub" style="padding:12px 4px">No completed scoring rows available yet.</div>'}</div><button type="button" class="secondary lh-scoreboard-close" data-lh-scoreboard-close>Close</button></div>`;
 host.appendChild(root);requestAnimationFrame(()=>root.querySelector('[data-lh-scoreboard-close]')?.focus());
}
function closeInquirerTradeChoice(){document.getElementById('lhInquirerTradeChoice')?.remove()}
function openInquirerTradeChoice(id){
 const key=String(id||''),trade=(tradeCache?.trades||[]).find(t=>tradeKey(t)===key||String(t?.id||t?.transaction_id||'')===key);if(!trade)return;
 closeInquirerTradeChoice();closeInquirerTeamChoice();
 const host=document.getElementById('leagueHub');if(!host)return;
 const sides=(trade.sides||[]).slice(0,2),teamButtons=sides.map(s=>{const rid=String(s?.roster_id||''),name=String(trade?.team_names?.[rid]||teamName(rid));return '<button type="button" data-lh-inquirer-trade-team-value="'+esc(rid)+'">View Team Value History - '+esc(name)+'</button>'}).join(''),
  playerIds=[...new Set(sides.flatMap(s=>(s?.player_ids||[]).map(String)).filter(Boolean))],
  playerButtons=playerIds.map(pid=>'<button type="button" data-lh-inquirer-trade-player-value="'+esc(pid)+'">View '+esc(playerName(pid))+' Player Value History</button>').join('');
 const root=document.createElement('div');root.id='lhInquirerTradeChoice';root.className='lh-inquirer-trade-choice-backdrop';root.setAttribute('role','presentation');
 root.innerHTML='<div class="lh-inquirer-trade-choice" role="dialog" aria-modal="true" aria-label="Trade options"><h4>Trade Options</h4><p>Open the exact trade or follow either team or any traded player into Value History.</p><div class="lh-inquirer-trade-choice-actions"><button type="button" data-lh-inquirer-trade-history="'+esc(key)+'">View in Trade History</button>'+teamButtons+playerButtons+'<button type="button" data-lh-inquirer-trade-close>Close</button></div></div>';
 host.appendChild(root);requestAnimationFrame(()=>root.querySelector('[data-lh-inquirer-trade-history]')?.focus())
}
function closeInquirerTeamChoice(){document.getElementById('lhInquirerTeamChoice')?.remove()}
function openInquirerTeamChoice(id,name){const rid=String(id||'');if(!rid)return;closeInquirerTeamChoice();const host=document.getElementById('leagueHub');if(!host)return;const root=document.createElement('div');root.id='lhInquirerTeamChoice';root.className='lh-inquirer-team-choice-backdrop';root.setAttribute('role','presentation');root.innerHTML='<div class="lh-inquirer-team-choice" role="dialog" aria-modal="true" aria-label="Open '+esc(name||teamName(rid))+'"><h4>'+esc(name||teamName(rid))+'</h4><p>Choose where to go for this team.</p><div class="lh-inquirer-team-choice-actions"><button type="button" data-lh-inquirer-value="'+esc(rid)+'">Team Value History</button><button type="button" class="secondary" data-lh-inquirer-report="'+esc(rid)+'">Weekly Team Report</button><button type="button" class="secondary lh-inquirer-team-choice-cancel" data-lh-inquirer-close>Cancel</button></div></div>';host.appendChild(root);requestAnimationFrame(()=>root.querySelector('[data-lh-inquirer-value]')?.focus())}
function openInquirerWeeklyTeamReport(id){const rid=String(id||'');if(!rid||!(weeklyCache?.teams||[]).some(t=>String(t.roster_id)===rid))return;inquirerNavigationGeneration++;openBroadcastTeam=rid;showWeeklyArticle(weeklyCache,true)}
function openLoadedRoster(){activate('valueHistory');document.querySelector('.tabs button[data-tab="valueHistory"]')?.click();let n=0;const timer=setInterval(()=>{if(document.getElementById('valueHistory')?.hidden){clearInterval(timer);return}n++;if(typeof globalThis.openValueHistoryLeagueNetModalV476==='function'){clearInterval(timer);globalThis.openValueHistoryLeagueNetModalV476()}else if(n>30)clearInterval(timer)},50)}
function openSpecificTrade(id){const key=String(id||'');if(!key)return;if(tradeCache){globalThis.fleecedTradeHistorySharedCacheV515=tradeCache;globalThis.primeTradeHistoryCacheV515?.(tradeCache)}activate('tradeHistory');const b=document.querySelector('.tabs button[data-tab="tradeHistory"]');b?.click();const open=()=>{if(typeof globalThis.openTradeHistoryTradeV452==='function'){globalThis.openTradeHistoryTradeV452(key);return true}return false};if(open())return;let n=0;const timer=setInterval(()=>{if(document.getElementById('tradeHistory')?.hidden){clearInterval(timer);return}n++;if(open()||n>20)clearInterval(timer)},40)}
function awardDraftValueContext(assets){
 const value=id=>Number(globalThis.tradeValueNormalizationV130?.canonicalValue?.({type:'player',id:String(id),owner:0}))||0,expected=p=>Math.max(250,9200-Math.max(0,Number(p)-1)*310),retroPick=(season,pickNo)=>{const round=Math.max(1,Math.ceil(Number(pickNo)/32)),slot=((Number(pickNo)-1)%32)+1,norm=globalThis.tradeValueNormalizationV130,nearest=Number(norm?.nearestSeason?.())||Math.min(...assets.filter(a=>a?.type==='pick').map(a=>Number(a.season)).filter(Number.isFinite)),proxy={type:'pick',season:nearest,round,original_roster_id:slot,owner:0},v=Number(norm?.canonicalValue?.(proxy));if(Number.isFinite(v)&&v>0)return Math.round(v/5)*5;const asset={...proxy,season:Number(season)},fn=globalThis.retroactiveTradeHistoryPickValueV461,fallback=typeof fn==='function'?Number(fn(asset,{season:Number(season)-1,created:`${Number(season)-1}-09-01T00:00:00Z`})):NaN;return Number.isFinite(fallback)&&fallback>0?fallback:expected(pickNo)};
 return{value,retroPick};
}
// Manager careers follow verified season-specific ownership, never today's roster ID.
function managerDraftProfile(userId,draftData,assignments,assets){
 const uid=String(userId||''),picks=draftData?.draft_picks||[],years=[...new Set(picks.map(p=>Number(p.season)).filter(y=>Number.isInteger(y)&&y>=2024))].sort((a,b)=>a-b),owners=new Map();
 for(const a of assignments||[]){
  if(!['primary-owner','verified-audit-owner'].includes(a?.source)||!a.user_id||!a.roster_id||!Number.isInteger(Number(a.season))||Number(a.season)<2024)continue;
  const key=Number(a.season)+'|'+String(a.roster_id),id=String(a.user_id);
  if(!owners.has(key))owners.set(key,id);else if(owners.get(key)!==id)owners.set(key,null);
 }
 const {value,retroPick}=awardDraftValueContext(assets),rows=[];
 for(const p of picks){
  if(!uid||!p.roster_id||!p.player_id||!Number.isInteger(Number(p.pick_no))||Number(p.pick_no)<1||owners.get(Number(p.season)+'|'+String(p.roster_id))!==uid)continue;
  const v=value(p.player_id);if(!Number.isFinite(v)||v<=0)continue;
  rows.push({p,v});
 }
 const totals=xs=>xs.length?{detail:`${fmt(xs.reduce((n,x)=>n+x.v,0))} cumulative current value from ${xs.length} drafted players`}:null;
 let best=null;
 for(const {p,v} of rows){
  const score=Math.round(v-retroPick(p.season,p.pick_no));
  if(Number.isFinite(score)&&(!best||score>best.score))best={p,v,score};
 }
 const bdp=best?{detail:`${playerName(best.p.player_id)} • ${best.p.season} pick #${best.p.pick_no} • current value ${fmt(best.v)} • delta ${best.score>=0?'+':''}${fmt(best.score)}`}:null;
 return{bdp,bd:totals(rows),draftRatingRows:years.map(year=>({year,detail:totals(rows.filter(x=>Number(x.p.season)===year))?.detail||'n/a',delta:null}))};
}
function awardStandings(stats,draftData){
 const teams=globalThis.state?.teams||[],assets=globalThis.state?.allAssets||[],teamIds=teams.map(t=>String(t.id)),byId=new Map(stats.map(x=>[String(x.id),x])),players=globalThis.state?.players||{},draftPicks=draftData?.draft_picks||[];
 const assetPlayers=id=>assets.filter(a=>a?.type==='player'&&String(a.owner)===id&&String(a.id||'').length<12),pickCount=id=>assets.filter(a=>a?.type==='pick'&&String(a.owner)===id).length;
 const age=id=>{const p=players[id]||{},n=Number(p.age);if(Number.isFinite(n))return n;const d=new Date(p.birth_date||p.birthdate||p.dob||'');return Number.isFinite(d.getTime())?(Date.now()-d.getTime())/31557600000:null};
 const {value,retroPick}=awardDraftValueContext(assets);
 const ranks=(key,title,rows,detail,desc,extra={})=>({key,title,desc,...extra,standings:rows.map((x,i)=>({rank:i+1,roster_id:String(x.id),score:Number(x.score)||0,detail:detail(x),trade_id:x.trade_id||''}))});
 const statRows=fn=>teamIds.map(id=>({id,...fn(byId.get(id)||{id,trades:0,wins:0,losses:0,net:0,biggestWin:0,biggestLoss:0,biggestWinTrade:'',biggestLossTrade:''})}));
 const years=[...new Set(draftPicks.map(p=>Number(p.season)).filter(y=>y>=2024))].sort((a,b)=>a-b),bestPickYear=String(awardYearFilters['best-draft-pick']||'all'),draftYear=String(awardYearFilters['best-draft']||'all'),currentPickAssets=assets.filter(a=>a?.type==='pick'&&Number(a.season)>=2027),stackYears=Array.from({length:Math.max(1,Math.max(2027,...currentPickAssets.map(a=>Number(a.season)||2027))-2027+1)},(_,i)=>2027+i),stackYear=String(awardYearFilters['pick-stacker']||'all');
 const bestPickRows=teamIds.map(id=>{let best=null;for(const p of draftPicks){if(String(p.roster_id)!==id||!p.player_id||!p.pick_no||(bestPickYear!=='all'&&String(p.season)!==bestPickYear))continue;const v=value(p.player_id);if(!v)continue;const delta=Math.round(v-retroPick(p.season,p.pick_no));if(!best||delta>best.score)best={id,score:delta,player_id:p.player_id,pick_no:p.pick_no,season:p.season,value:v}}return best||{id,score:-999999}});
 const draftTotals=teamIds.map(id=>{const ps=draftPicks.filter(p=>String(p.roster_id)===id&&(draftYear==='all'||String(p.season)===draftYear)),vals=ps.map(p=>value(p.player_id)).filter(v=>v>0);return{id,score:vals.reduce((n,v)=>n+v,0),picks:vals.length}}).sort((a,b)=>b.score-a.score);
 const stack=teamIds.map(id=>{const counts={};for(const p of currentPickAssets)if(String(p.owner)===id)(counts[p.season]=counts[p.season]||0,counts[p.season]++);if(stackYear!=='all')return{id,score:counts[stackYear]||0,year:stackYear};const best=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]||['—',0];return{id,score:best[1],year:best[0]}}).sort((a,b)=>b.score-a.score);
 const avgAge=id=>{const a=assetPlayers(id).map(x=>age(x.id)).filter(Number.isFinite);return a.length?a.reduce((n,x)=>n+x,0)/a.length:99},rosterValue=id=>assetPlayers(id).reduce((n,x)=>n+value(x.id),0);
 return[
  ranks('fleecer','👑 The Fleecer',statRows(s=>({score:s.net})).sort((a,b)=>b.score-a.score),x=>`${x.score>=0?'+':''}${fmt(x.score)} cumulative trade edge`,'Ranks teams by cumulative trade-adjusted current value gained across all completed trades.',{teamTradeLink:true}),
  ranks('fleeced','💀 The Fleeced',statRows(s=>({score:-s.net,raw:s.net})).sort((a,b)=>b.score-a.score),x=>`${x.raw>=0?'+':''}${fmt(x.raw)} cumulative trade edge`,'Ranks teams by cumulative trade-adjusted current value lost across all completed trades.',{teamTradeLink:true}),
  ranks('day-trader','🎰 Day Trader',statRows(s=>({score:s.trades})).sort((a,b)=>b.score-a.score),x=>`${x.score} completed trades`,'Most completed trades in league history.',{teamTradeLink:true}),
  ranks('pick-hoarder','🐉 Pick Hoarder',teamIds.map(id=>({id,score:pickCount(id)})).sort((a,b)=>b.score-a.score),x=>`${x.score} future picks`,'Most currently owned future draft picks.'),
  ranks('deal-maker','🤝 Deal Maker',statRows(s=>({score:s.wins})).sort((a,b)=>b.score-a.score),x=>`${x.score} hindsight wins`,'Most completed trades currently grading as wins after the Trade History Value Adjustment.',{teamTradeLink:true}),
  ranks('efficiency','🎯 Trade Sniper',statRows(s=>({score:s.trades?s.wins/s.trades:0,trades:s.trades})).sort((a,b)=>b.score-a.score),x=>`${Math.round(x.score*100)}% win rate across ${x.trades} trades`,'Highest current hindsight win percentage after the Trade History Value Adjustment.',{teamTradeLink:true}),
  ranks('big-swing','🚀 Biggest Heist',statRows(s=>({score:s.biggestWin,trade_id:s.biggestWinTrade})).sort((a,b)=>b.score-a.score),x=>`+${fmt(x.score)} largest single trade win`,'Largest single trade-adjusted current-value advantage produced by one trade.',{specificTradeLink:true}),
  ranks('powerhouse','⚡ Powerhouse',teamIds.map(id=>{const ps=assetPlayers(id).map(a=>value(a.id)).sort((a,b)=>b-a).slice(0,5);return{id,score:ps.reduce((n,v)=>n+v,0),count:ps.length}}).sort((a,b)=>b.score-a.score),x=>`${fmt(x.score)} combined value across top ${x.count} players`,'Strongest elite core: ranks teams by the combined current value of their five highest-valued rostered players.'),
  ranks('quiet','🧊 Cold Phone',statRows(s=>({score:-s.trades,trades:s.trades})).sort((a,b)=>b.score-a.score),x=>`${x.trades} completed trades`,'Fewest completed trades in league history.',{teamTradeLink:true}),
  ranks('best-draft-pick','🎓 Best Draft Pick',bestPickRows.filter(x=>x.player_id).sort((a,b)=>b.score-a.score),x=>`${playerName(x.player_id)} • ${x.season} pick #${x.pick_no} • current value ${fmt(x.value)} • delta ${x.score>=0?'+':''}${fmt(x.score)}`,'Best individual rookie selection: greatest delta between the value expected from the pick used and the player’s current value. Historic observations are preserved.',{years,yearFilter:true}),
  ranks('best-draft','🏆 Best Draft',draftTotals,x=>`${fmt(x.score)} cumulative current value from ${x.picks} drafted players`,'Ranks each team by the cumulative current value produced by all of its rookie selections in the selected draft year.',{years,yearFilter:true}),
  ranks('roster-value','💰 Loaded Roster',teamIds.map(id=>({id,score:rosterValue(id)})).sort((a,b)=>b.score-a.score),x=>`${fmt(x.score)} current player value`,'Highest total current value of rostered players.',{leagueNetModal:true}),
  ranks('young-core','🍼 Youth Movement',teamIds.map(id=>({id,score:-avgAge(id),raw:avgAge(id)})).sort((a,b)=>b.score-a.score),x=>`average roster age ${Number.isFinite(x.raw)?x.raw.toFixed(1):'—'}`,'Youngest current roster by average player age.'),
  ranks('veterans','🧓 Retirement Home',teamIds.map(id=>({id,score:avgAge(id),raw:avgAge(id)})).sort((a,b)=>b.score-a.score),x=>`average roster age ${Number.isFinite(x.raw)?x.raw.toFixed(1):'—'}`,'Oldest current roster by average player age.'),
  ranks('trade-average','📊 Quality Over Quantity',statRows(s=>({score:s.trades?s.net/s.trades:-999999,trades:s.trades,net:s.net})).filter(x=>x.trades).sort((a,b)=>b.score-a.score),x=>`${x.score>=0?'+':''}${fmt(x.score)} average value edge per trade across ${x.trades} trades`,'Ranks active managers by average trade-adjusted current outcome value gained per completed trade.',{teamTradeLink:true}),
  ranks('volume-wins','🏦 Trade Bank',statRows(s=>({score:s.wins*100000+s.net,wins:s.wins,net:s.net})).sort((a,b)=>b.score-a.score),x=>`${x.wins} wins • ${x.net>=0?'+':''}${fmt(x.net)} edge`,'Combines adjusted hindsight wins with cumulative trade-adjusted outcome edge.',{teamTradeLink:true}),
  ranks('big-regret','💀 At This Moment He Knew',statRows(s=>({score:Math.abs(Math.min(0,s.biggestLoss)),trade_id:s.biggestLossTrade})).sort((a,b)=>b.score-a.score),x=>`${fmt(x.score)} largest current trade deficit`,'Largest single trade-adjusted current-value deficit created by one trade.',{specificTradeLink:true}),
  ranks('balanced','⚖️ Negotiator',statRows(s=>({score:s.trades?Math.max(0,1-Math.abs(s.net)/Math.max(1,s.trades*3000)):0,trades:s.trades,net:s.net})).sort((a,b)=>b.score-a.score),x=>`${x.trades} trades • ${x.net>=0?'+':''}${fmt(x.net)} net edge`,'Most balanced cumulative trade-adjusted outcomes among active traders.',{teamTradeLink:true}),
  ranks('crown-jewel','💎 Crown Jewel',teamIds.map(id=>{const ps=assetPlayers(id).map(a=>({id:a.id,score:value(a.id)})).filter(p=>p.score>0).sort((a,b)=>b.score-a.score),p=ps[0],q=ps[1];return{id,score:Math.max(0,(p?.score||0)-(q?.score||0)),player_id:p?.id||'',top:p?.score||0,second:q?.score||0}}).sort((a,b)=>b.score-a.score),x=>`${playerName(x.player_id)} • ${fmt(x.top)} vs next asset ${fmt(x.second)} • crown gap +${fmt(x.score)}`,'Ranks teams by how far their highest-valued player stands above their second-highest-valued roster asset.'),
  ranks('pick-stacker','📚 Pick Stacker',stack,x=>`${x.score} draft picks in ${x.year}`,'Ranks current 2027-and-later draft capital by the most picks owned in a single selected year. 2026 is intentionally excluded.',{years:stackYears,yearFilter:true})
 ];}
function currentAwards(stats,draftData){return awardStandings(stats,draftData).map(a=>{const w=a.standings[0];return{...a,roster_id:w?.roster_id||'',detail:w?.detail||'Not enough data yet.'}})}
const tradeAdjustedAwardKeys=new Set(['fleecer','fleeced','deal-maker','efficiency','big-swing','trade-average','volume-wins','big-regret','balanced']);
function awardRecordKey(key){const k=String(key||'');return tradeAdjustedAwardKeys.has(k)?k+':trade-adjusted-v1':k}
function awardPeriod(){const d=new Date(),anchor=new Date('2026-09-14T00:00:00');if(d<anchor)return'Sep 14 2026';const months=(d.getFullYear()-anchor.getFullYear())*12+d.getMonth()-anchor.getMonth(),step=Math.floor(months/6)*6,x=new Date(anchor);x.setMonth(x.getMonth()+step);return x.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}
// Always load saved highs even if this client cannot write (protected
// preview, transient network error, or a stale browser tab). The old code
// discarded a successful GET whenever its next POST failed.
async function refreshAllTimeHighs(rows,{record=false,verifiedInputs=false}={}){
 const endpoint='/.netlify/functions/league-hub?award_highs=1';
 try{
  const response=await fetch(endpoint,{cache:'no-store'});
  if(!response.ok)throw Error('All-Time Highs read returned '+response.status);
  const data=await response.json();
  if(!Array.isArray(data?.records))throw Error('Invalid All-Time Highs archive');
  awardLegacyHighHistory=data.records;
  awardHighHistory=Array.isArray(data.verified_records)?data.verified_records:[];
 }catch(error){
  console.warn('league-award-highs-read-unavailable',String(error?.message||error));
 }
 // Durable observations are collected by fleecedAwardHighsScheduledObservation.
 if(currentView==='awards'&&rankingAwardKey&&awardHighMode[rankingAwardKey]&&
     tradeCache&&draftCache){
  const host=document.getElementById('leagueHubContent');
  if(host)host.innerHTML=rankingsHTML(currentAwards(teamTradeStats(tradeCache.trades||[]),draftCache),rankingAwardKey);
 }
}
async function freshAwardTradeHistory(){
 const response=await fetch('/.netlify/functions/value-history?trades=1&trades_fresh=1',
  {cache:'no-store'});
 if(!response.ok)throw Error('Verified completed trade history unavailable for All-Time Highs');
 const data=await response.json();
 if(!Array.isArray(data?.trades)||!data.trades.length)
  throw Error('No completed Sleeper trades verified for All-Time Highs');
 return data;
}
let allTimeHighCaptureAt=0,allTimeHighCapturePending=null;
async function captureAllTimeHighsOnSiteOpen({force=false}={}){
 if(onNetlifyDeployPreview||inquirerPreviewMode||document.hidden)return false;
 if(allTimeHighCapturePending)return allTimeHighCapturePending;
 if(!force&&Date.now()-allTimeHighCaptureAt<15*60*1000)return true;
 // A site-open or completed-week capture must use real current assets,
 // canonical values and completed trade history. Never write empty placeholders.
 const teams=globalThis.state?.teams||[],assets=globalThis.state?.allAssets||[];
 if(teams.length!==32||assets.length<100||
    globalThis.modeledPlayerValuesV319?.ready!==true||
    typeof globalThis.tradeValueNormalizationV130?.canonicalValue!=='function')return false;
 allTimeHighCapturePending=(async()=>{
  const [tradeData,draftData]=await Promise.all([freshAwardTradeHistory(),drafts()]);
  if(!Array.isArray(tradeData?.trades)||tradeData.trades.length===0||
     !Array.isArray(draftData?.draft_picks))return false;
  const rows=currentAwards(teamTradeStats(tradeData.trades),draftData);
  if(rows.length!==20||rows.some(x=>!x.key||!Array.isArray(x.standings)))return false;
  await refreshAllTimeHighs(rows,{verifiedInputs:true});
  allTimeHighCaptureAt=Date.now();
  return true;
 })();
 try{return await allTimeHighCapturePending}
 catch(error){console.warn('league-award-highs-auto-capture-unavailable',String(error?.message||error));return false}
 finally{allTimeHighCapturePending=null}
}
// Also capture when the site opens outside League Hub. Canonical data may
// arrive after DOM ready, so listen for the explicit values-ready signal and
// make one bounded startup attempt.
window.addEventListener('fll:canonical-values-ready',()=>{
 setTimeout(()=>captureAllTimeHighsOnSiteOpen().catch(()=>{}),1500);
});
setTimeout(()=>captureAllTimeHighsOnSiteOpen().catch(()=>{}),12000);
setInterval(()=>captureAllTimeHighsOnSiteOpen().catch(()=>{}),180000);
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)captureAllTimeHighsOnSiteOpen().catch(()=>{});
});
// Read-only scheduled collector: reuse the ACTUAL Award standings algorithm
// in the same canonical valuation runtime as the website. No browser writes.
window.fleecedAwardHighsScheduledObservation=async function(){
 const teams=globalThis.state?.teams||[],assets=globalThis.state?.allAssets||[];
 if(teams.length!==32||new Set(teams.map(x=>String(x.id))).size!==32||
    assets.length<100||globalThis.modeledPlayerValuesV319?.ready!==true||
    typeof globalThis.tradeValueNormalizationV130?.canonicalValue!=='function')
  throw Error('Award collector refused incomplete canonical league');
 const [tradeData,draftData]=await Promise.all([freshAwardTradeHistory(),drafts()]);
 if(!Array.isArray(tradeData?.trades)||tradeData.trades.length===0||
    !Array.isArray(draftData?.draft_picks)||!draftData.draft_picks.length)
  throw Error('Award collector refused incomplete trade or draft source');
 const awards=currentAwards(teamTradeStats(tradeData.trades,{strict:true}),draftData);
 if(awards.length!==20||awards.some(x=>!x.key||!Array.isArray(x.standings)))
  throw Error('Award collector refused missing category');
 const observations=awards.flatMap(a=>(a.standings||[]).map(x=>({
  award_key:awardRecordKey(a.key),roster_id:String(x.roster_id||''),
  score:x.score,detail:x.detail
 }))).filter(x=>/^[1-9][0-9]*$/.test(x.roster_id)&&
    x.score!=null&&Number.isFinite(Number(x.score))&&
    Number(x.score)!==-999999&&!/not enough data|unavailable/i.test(String(x.detail)));
 if(observations.length<500)throw Error('Award collector refused incomplete ranking coverage '+observations.length);
 const {value,retroPick}=awardDraftValueContext(assets);
 const draftRecords=(draftData.draft_picks||[]).map(p=>{
  const v=value(p.player_id);return v&&p.pick_no?{season:p.season,roster_id:p.roster_id,player_id:p.player_id,pick_no:p.pick_no,captured_value:v,delta:Math.round(v-retroPick(p.season,p.pick_no))}:null;
 }).filter(Boolean);
 return{schema_version:1,season:Number(globalThis.state?.season||2026),
  captured_at:new Date().toISOString(),source:'canonical-live-32-team-awards',
  team_count:32,trade_count:tradeData.trades.length,draft_count:draftData.draft_picks.length,
  categories:awards.length,observations,
  award_period:awardPeriod(),
  award_winners:awards.map(a=>({key:a.key,title:a.title,roster_id:a.roster_id,detail:a.detail})),
  draft_records:draftRecords};
};
async function syncAwards(rows){
 await refreshAllTimeHighs(rows);
 try{
  const response=await fetch('/.netlify/functions/league-hub?awards=1',{cache:'no-store'});
  if(!response.ok)throw Error('Awards history read unavailable');
  const data=await response.json();awardHistory=data.history||[];
 }catch(error){console.warn('league-awards-history-unavailable',String(error?.message||error))}
}
function awardCard(a){const yf=a.yearFilter?`<label class="lh-year-filter"><b>YEAR</b><select data-lh-award-year="${esc(a.key)}"><option value="all">All</option>${(a.years||[]).map(y=>`<option value="${y}" ${String(awardYearFilters[a.key]||'all')===String(y)?'selected':''}>${y}</option>`).join('')}</select></label>`:'';const win=a.standings?.[0],link=a.leagueNetModal?`<button class="secondary small" data-lh-loaded-roster>Open Value History chart</button>`:a.teamTradeLink&&win?`<button class="secondary small" data-lh-manager-trades="${esc(win.roster_id)}">Winner Trade History</button>`:a.specificTradeLink&&win?.trade_id?`<button class="secondary small" data-lh-trade="${esc(win.trade_id)}">View Winning Trade</button>`:'';return`<div class="lh-card"><h3>${esc(a.title)}</h3><div class="lh-sub">${esc(a.desc||'')}</div>${yf}<div class="lh-story"><b>${a.roster_id?esc(teamName(a.roster_id)):'—'}</b><small>${esc(a.detail)}</small></div><div class="lh-action"><button class="secondary small" data-lh-rankings="${esc(a.key)}">View all rankings</button> ${link}</div></div>`}
function awardRecordsHTML(a){
 const key=awardRecordKey(a.key),
  hist=awardHighHistory.filter(x=>x.award_key===key),
  legacy=awardLegacyHighHistory.filter(x=>x.award_key===key),
  rows=hist.slice().sort((x,y)=>Number(y.score)-Number(x.score));
 const stored=rows.map((x,i)=>`<div class="lh-stat"><span><b>#${i+1}</b> ${esc(teamName(x.roster_id))}</span><span><small>${esc(x.detail||fmt(x.score))}</small><small style="display:block;color:var(--muted);margin-top:3px">Recorded ${esc(x.captured_at?new Date(x.captured_at).toLocaleString():'Timestamp unavailable')}</small></span></div>`).join('');
 // Deploy Previews cannot write to the archive. Always show the actual live
 // award rankings if no historical observation has been persisted yet, but
 // NEVER mislabel the current value as a timestamped historical peak.
 const provisional=!rows.length&&Array.isArray(a?.standings)?
  `<div class="lh-sub" data-lh-highs-pending>VERIFIED ALL-TIME HIGH NOT YET ESTABLISHED. ${legacy.length?'Archived baseline observations ('+legacy.length+' teams) are preserved for audit, but were captured without independent source proof and are excluded from certified highs. ':''}These are CURRENT standings, not timestamped historical records. Only a successful canonical headless capture with verified source and archival readback can establish certified highs.</div>`+
  a.standings.map((x,i)=>`<div class="lh-stat" data-lh-current-benchmark><span><b>#${i+1}</b> ${esc(teamName(x.roster_id))}</span><span class="lh-highs-result"><small class="lh-highs-value" style="display:block;text-align:right">${esc(x.detail||fmt(x.score))}</small><small class="lh-highs-status" style="display:block;color:var(--muted);margin-top:4px;text-align:right">Current standing · awaiting verified historical capture</small></span></div>`).join(''):'';
 return`<div class="lh-records"><h3>📈 All-Time Highs</h3><div class="lh-sub">Verified canonical historical peaks only. Legacy single-snapshot baselines are retained separately and are never promoted to all-time records without independent evidence.</div>${stored||provisional||'<div class="lh-sub">No independently verified observations or current standings are available yet.</div>'}</div>`;
}
function rankingsHTML(rows,key){const a=rows.find(x=>x.key===key)||rows[0];if(!a)return'<div class="lh-awards-page"><div class="lh-card">No rankings available.</div></div>';if(a.key==='roster-value')return loadedRosterRankingsHTML(a);const high=!!awardHighMode[a.key],yf=`<div class="lh-action"><button type="button" class="secondary small ${high?'active':''}" data-lh-award-high="${esc(a.key)}">${high?'Turn off All-Time Highs':'📈 All-Time Highs'}</button>${a.yearFilter?` <label class="lh-year-filter"><b>YEAR</b><select data-lh-award-year="${esc(a.key)}"><option value="all">All</option>${(a.years||[]).map(y=>`<option value="${y}" ${String(awardYearFilters[a.key]||'all')===String(y)?'selected':''}>${y}</option>`).join('')}</select></label>`:''}</div>`;return`<div class="lh-awards-page"><div class="lh-card"><div class="lh-action"><button class="secondary small" data-lh-rankings-back>← All Awards</button></div><h3 style="margin-top:12px">${esc(a.title)} — All 32 Teams</h3><div class="lh-sub">${esc(a.desc||'Current standings')}</div>${yf}${high?awardRecordsHTML(a):a.standings.map(x=>`<div class="lh-stat"><span><b>#${x.rank}</b> ${esc(teamName(x.roster_id))}</span><span><small>${esc(x.detail)}</small>${a.teamTradeLink?` <button class="secondary small" data-lh-manager-trades="${esc(x.roster_id)}">Trade History</button>`:''}${a.specificTradeLink&&x.trade_id?` <button class="secondary small" data-lh-trade="${esc(x.trade_id)}">View Trade</button>`:''}</span></div>`).join('')}</div></div>`}
function loadedRosterRankingsHTML(a){const high=!!awardHighMode[a.key];return`<div class="lh-awards-page"><div class="lh-card"><div class="lh-action"><button class="secondary small" data-lh-rankings-back>← All Awards</button></div><h3 style="margin-top:12px">${esc(a.title)} — All 32 Teams</h3><div class="lh-sub">Current loaded-roster net value ranking. Use View chart to open the same league comparison pop-out.</div><div class="lh-action"><button type="button" class="secondary small ${high?'active':''}" data-lh-award-high="${esc(a.key)}">${high?'Turn off All-Time Highs':'📈 All-Time Highs'}</button> <button class="secondary small" data-lh-loaded-roster>View chart</button></div>${high?awardRecordsHTML(a):a.standings.map(x=>`<div class="lh-stat"><span><b>#${x.rank}</b> ${esc(teamName(x.roster_id))}</span><span><small>${esc(x.detail)}</small> <button class="secondary small" data-lh-loaded-roster>View chart</button></span></div>`).join('')}</div></div>`}
function weeklyCopy(t){const margin=Math.abs(t.points-t.opponent_points),projOk=t.projection_coverage>=Math.max(1,Math.ceil(t.starter_count*.65)),proj=t.projected||0;let opener=t.won?`${t.team_name} walked out with a ${t.points.toFixed(1)}–${t.opponent_points.toFixed(1)} win`:`${t.team_name} took a ${t.opponent_points.toFixed(1)}–${t.points.toFixed(1)} loss`;if(margin<8)opener+=', and this one was a fourth-quarter stomach ache.';else if(margin>35)opener+=t.won?', and it was never especially polite.':', and the scoreboard got ugly in a hurry.';else opener+='.';
 let expectation='';if(projOk){const delta=t.points-proj;if(t.won&&delta>10)expectation=` They beat their own projection by ${delta.toFixed(1)}, turning a normal Sunday into a statement.`;else if(t.won&&delta<-5)expectation=' They won without reaching their projected number — survival counts the same in the standings.';else if(!t.won&&delta>8)expectation=' The offense actually cleared projection and still lost. Sometimes the other roster simply has the flamethrower.';else if(!t.won&&delta<-10)expectation=` They finished ${Math.abs(delta).toFixed(1)} below projection, so this one felt more like a missed opportunity than bad luck.`;else expectation=' The final score landed reasonably close to the pregame expectation.'}
 let lineup='';const miss=t.best_lineup_miss;if(miss?.reserve&&miss?.starter&&Number(miss.gap)>8)lineup=` The Monday-morning quarterback department finally has an admissible complaint: ${playerName(miss.reserve.id)} was actually eligible for ${playerName(miss.starter.id)}’s ${esc(miss.slot||miss.starter.lineup_slot||'lineup')} seat and outscored him by ${Number(miss.gap).toFixed(1)}.`;else if(t.starter_details?.length)lineup=' I checked the bench before filing a complaint; no higher scorer had a clean, legal path into the starter seat in question.';
 const moves=t.transactions?.length?` They were active too, logging ${t.transactions.length} transaction${t.transactions.length===1?'':'s'} during the week.`:' The front office kept the phone mostly quiet this week.';
 return opener+expectation+lineup+moves}
function rumorFor(t,w){const a=['has a suspiciously strong opinion about airport carpet','refuses to rank breakfast foods before noon','believes every road trip needs one unnecessary gas-station purchase','keeps a mental ranking of grocery-store parking lots','claims the best game-day snack is whichever one requires the least cleanup','has been researching a hobby they are absolutely not ready to admit is becoming serious','judges restaurants partly by the quality of their ice','would rather reorganize a closet than watch a preseason recap'];let h=0;for(const ch of String(t.manager_name||t.roster_id)+String(w))h=(h*31+ch.charCodeAt(0))>>>0;return a[h%a.length]}
function txReview(t){if(!t.transactions?.length)return 'GM '+t.manager_name+' kept the transaction wire quiet. That is defensible if the roster is healthy, although inactivity gets less charming if the same weak spot survives another Sunday.';const bits=t.transactions.slice(0,5).map(x=>{const a=(x.adds||[]).map(playerName),d=(x.drops||[]).map(playerName);return(a.length?'added '+a.join(', '):'')+(a.length&&d.length?' and ':'')+(d.length?'moved on from '+d.join(', '):'')}).filter(Boolean);return 'GM '+t.manager_name+' logged '+t.transactions.length+' move'+(t.transactions.length===1?'':'s')+(bits.length?': '+bits.join('; '):'.')+'. The useful question is whether those moves attacked the positions that actually cost points.'}
function fanSentimentMeter(t,a){
 const current=Number(a?.fan_sentiment?.score),previous=Number(t?.previous_fan_sentiment?.score),hasCurrent=a?.fan_sentiment?.score!=null&&Number.isFinite(current),hasPrevious=t?.previous_fan_sentiment?.score!=null&&Number.isFinite(previous);
 if(!hasCurrent)return'';
 const week=Math.max(1,Number(a?.week||t?.inquirer_article?.week||t?.week||2)||2),previousWeek=Math.max(1,week-1),clamp=n=>Math.max(-100,Math.min(100,n)),pct=n=>(clamp(n)+100)/2,label=String(a?.fan_sentiment?.title||'Current mood'),delta=hasPrevious?current-previous:null,clustered=hasPrevious&&Math.abs(current-previous)<=6;
 return '<div class="lh-sentiment-meter" role="img" aria-label="Fan sentiment '+esc(String(current))+' on a scale from negative 100 to positive 100">'+
  '<div class="lh-sentiment-meter-head"><div class="lh-sentiment-meter-mood"><span class="lh-sentiment-meter-field">Mood</span><strong class="lh-sentiment-meter-label">'+esc(label)+'</strong></div><div class="lh-sentiment-meter-rating"><span class="lh-sentiment-meter-field">Rating</span><strong class="lh-sentiment-meter-score">'+(current>0?'+':'')+esc(String(current))+'</strong></div><small>Fan sentiment • -100 to +100'+(delta!=null?' • '+(delta>=0?'+':'')+esc(String(delta))+' from Week '+previousWeek:'')+'</small></div>'+
  '<div class="lh-sentiment-track'+(clustered?' clustered':'')+'"><span class="lh-sentiment-zero"></span>'+(hasPrevious?'<span class="lh-sentiment-marker previous" tabindex="0" role="img" aria-label="Week '+previousWeek+' fan sentiment '+esc(String(previous))+'" style="left:'+pct(previous)+'%" title="Week '+previousWeek+': '+esc(String(previous))+'"></span>':'')+'<span class="lh-sentiment-marker" tabindex="0" role="img" aria-label="Week '+week+' fan sentiment '+esc(String(current))+'" style="left:'+pct(current)+'%" title="Week '+week+': '+esc(String(current))+'"></span></div>'+
  '<div class="lh-sentiment-scale"><span>Furious<br>-100</span><span>Restless<br>-50</span><span>Neutral<br>0</span><span>Confident<br>+50</span><span>Euphoric<br>+100</span></div>'+
  '<div class="lh-sentiment-legend"><span>Gold = Week '+week+'</span>'+(hasPrevious?'<span>Gray = Week '+previousWeek+'</span>':'')+'</div></div>'
}
function storedInquirerArticle(t,teams){
 const a=t?.inquirer_article;if(!a)return'';
 const reporter=a.reporter||{},sections=Array.isArray(a.sections)&&a.sections.length?a.sections:null,seenRecords=new Set(),articleTeams=teams||[t],renderScope=seenLinks=>v=>linkedNotebookText(v,articleTeams,seenRecords,seenLinks),headline=renderScope(new Set())(a.headline||t.team_name);
 const body=sections?sections.map(s=>{
   const paragraphs=(s.paragraphs||[]).filter(p=>String(p||'').trim()&&String(p).trim().toLowerCase()!=='n/a'),
    managementEquivalent=s.kind==='management'||/\bmanagement\b|\bfront office\b|\bcost of choices\b/i.test(String(s.heading||'')),
    outlookEquivalent=s.kind==='outlook'||/^\s*Week\s+\d+\s*:/i.test(String(s.heading||''))||/\bnext matchup\b|\bwhat comes next\b/i.test(String(s.heading||'')),
    tradeCommentary=managementEquivalent&&managementSectionMentionsTrade({...s,paragraphs})?inquirerTeamTradeCommentary(t,reporter):[],
    historyCommentary=outlookEquivalent?inquirerHeadToHeadCommentary(t,reporter):[];
   return{...s,paragraphs,tradeCommentary,historyCommentary};
  }).filter(s=>s.paragraphs.length||s.tradeCommentary.length||s.historyCommentary.length).map(s=>{const render=renderScope(new Set()),mentionIndex=s.paragraphs.findIndex(p=>managementSectionMentionsTrade({paragraphs:[p]})),tradeLinks=(s.tradeCommentary||[]).map((x,i)=>'<button type="button" class="lh-inline-trade-options" data-lh-inquirer-trade-options="'+esc(x.tradeKey)+'">'+esc((s.tradeCommentary||[]).length>1?('Trade options - '+(x.counterparty||('Trade '+(i+1)))):'Trade options')+'</button>').join(' '),base=s.paragraphs.map((p,i)=>'<p>'+render(p).replace(/\n/g,'<br>')+(i===mentionIndex&&tradeLinks?' '+tradeLinks:'')+'</p>').join(''),trade=(s.tradeCommentary||[]).map(x=>'<p>'+render(x.text).replace(/\n/g,'<br>')+'</p>').join(''),history=(s.historyCommentary||[]).map(p=>'<p>'+render(p).replace(/\n/g,'<br>')+'</p>').join('');return '<section class="lh-team-story-section '+(s.kind==='sentiment'?'lh-fan-sentiment':'')+'"><h5>'+render(s.heading||'')+'</h5>'+(s.kind==='sentiment'?fanSentimentMeter(t,a):'')+base+trade+history+'</section>'}).join(''):((render)=>(a.paragraphs||[]).filter(p=>String(p||'').trim()&&String(p).trim().toLowerCase()!=='n/a').map(p=>/^(Fan Sentiment|Fan Sentiment Index|FAN SENTIMENT|Public Sentiment File)/.test(String(p))?'<div class="lh-fan-sentiment"><p>'+render(p)+'</p></div>':'<p>'+render(p)+'</p>').join(''))(renderScope(new Set()));
 const aside=a.aside?'<p class="lh-column-kicker"><i>'+renderScope(new Set())(a.aside)+'</i></p>':'';
 return '<div class="lh-article"><div class="lh-reporter-byline"><b>'+esc(a.byline||('By '+(reporter.name||'Fleeced! Inquirer')))+'</b><small>'+esc(a.deck||reporter.desk||'')+'</small></div><h4>'+headline+'</h4>'+body+aside+'<details class="lh-source-note"><summary>Sources</summary><div class="lh-sub">'+esc(a.real_stats_source||'Sleeper weekly stats')+' • fantasy scoring, real-life stat lines, matchup and transaction facts are preserved with this article. Trade-value commentary uses Original Trade Analysis snapshot values and Value Adjustment when a complete historical evaluation is available. Head-to-head records use Sleeper league matchups from 2024 through the article week.'+(a.sources?.mida?' MIDA playoff/championship outlook • source data as of '+esc(a.sources.mida.as_of||'unavailable')+'.':'')+'</div></details></div>'
}
function reporterArchiveHTML(w){
 const reporters=w?.reporters||reporterDirectoryCache?.reporters||[],buttons=reporters.map(r=>'<button type="button" class="lh-reporter-desk '+(openReporterArchive===r.id?'active':'')+'" data-lh-reporter-archive="'+esc(r.id)+'"><b>'+esc(r.name)+'</b><small>'+esc(r.title)+'<br>'+esc(r.desk)+'</small></button>').join('');
 let panel='';
 if(openReporterArchive){const data=reporterArchiveCache[openReporterArchive],r=reporters.find(x=>x.id===openReporterArchive)||data?.reporter;if(data){const rows=data.articles||[];panel='<div class="lh-reporter-archive"><div class="lh-title-action"><h4>'+esc(r?.name||'Reporter')+' — Article Archive</h4><button type="button" class="secondary small" data-lh-reporter-close>Close</button></div><div class="lh-sub">'+esc((r?.desk||'')+(r?.signature?' • '+r.signature:''))+'</div>'+(rows.length?rows.map(x=>'<button type="button" class="secondary small lh-reporter-article-link" data-lh-reporter-article-season="'+x.season+'" data-lh-reporter-article-week="'+x.week+'" data-lh-reporter-article-team="'+esc(x.roster_id)+'"><b>'+esc(x.headline||x.team_name)+'</b><small>'+esc(x.season+' Week '+x.week+' • '+x.team_name+(String(x.roster_id)==='__league__'?' • Co-authored by all four desks':' • GM '+x.manager_name))+'</small></button>').join(''):'<div class="lh-sub">No archived articles yet.</div>')+'</div>'}else panel='<div class="lh-reporter-archive"><div class="lh-title-action"><div class="lh-sub">Loading reporter archive…</div><button type="button" class="secondary small" data-lh-reporter-close>Close</button></div></div>'}
 return '<div class="lh-archive"><b>Reporter Desks</b><div class="lh-sub">Browse the four reporter desks and their archived team coverage.</div><div class="lh-reporter-desks">'+buttons+'</div>'+panel+'</div>'
}
function inquirerPlayerEntities(){
 if(inquirerPlayerLinkCache)return inquirerPlayerLinkCache;
 const players=globalThis.state?.players||{},counts=new Map(),ids=new Map();
 for(const [id,p] of Object.entries(players)){const name=String(p?.full_name||[p?.first_name,p?.last_name].filter(Boolean).join(' ')||'').trim();if(name.length<4)continue;counts.set(name,(counts.get(name)||0)+1);ids.set(name,String(id))}
 const byName=new Map([...counts.entries()].filter(([,n])=>n===1).map(([name])=>[name,ids.get(name)])),names=[...byName.keys()].sort((a,b)=>b.length-a.length);
 inquirerPlayerLinkCache={byName,names};return inquirerPlayerLinkCache
}
function linkedNotebookText(value,teams,seenRecords,seenLinks){
 const text=String(value??''),counts=new Map(),byName=new Map(),teamByName=new Map();
 for(const t of teams||[]){const name=String(t?.team_name||'').trim();if(!name)continue;counts.set(name,(counts.get(name)||0)+1);byName.set(name,String(t.roster_id));teamByName.set(name,t)}
 const teamNames=[...counts.entries()].filter(([,count])=>count===1).map(([name])=>name),players=inquirerPlayerEntities(),names=[...new Set([...teamNames,...players.names])].sort((a,b)=>b.length-a.length);
 if(!names.length)return esc(text);
 const reEsc=v=>String(v).replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'),re=new RegExp(names.map(reEsc).join('|'),'g');let out='',last=0,match;
 while((match=re.exec(text))){
  const start=match.index,end=start+match[0].length,before=text[start-1]||'',after=text[end]||'';if(/[A-Za-z0-9]/.test(before)||/[A-Za-z0-9]/.test(after))continue;
  const matched=match[0],team=teamByName.get(matched);
  out+=esc(text.slice(last,start));
  if(team){
   const id=String(team?.roster_id||byName.get(matched)||'');
   if(seenLinks&&seenLinks.has(id)){out+=esc(matched);last=end;continue}
   const rr=team?.league_context?.record||{},hasRecord=Number.isFinite(Number(rr.wins))&&Number.isFinite(Number(rr.losses)),
    rec=hasRecord?String(Number(rr.wins))+'-'+String(Number(rr.losses))+(Number(rr.ties)?'-'+String(Number(rr.ties)):''):'',
    first=seenRecords&&!seenRecords.has(id),recEsc=rec.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'),
    authoredRecord=!!(first&&rec&&new RegExp('^\\s*\\(\\s*'+recEsc+'(?:\\s*,\\s*(?:No\\.?\\s*#?\\d+|#\\d+))?\\s*\\)','i').test(text.slice(end))),
    label=matched+(first&&rec&&!authoredRecord?' ('+rec+')':'');
   if(first)seenRecords.add(id);if(seenLinks)seenLinks.add(id);
   out+='<button type="button" class="lh-inline-team" data-lh-inquirer-team="'+esc(id)+'" data-lh-inquirer-name="'+esc(matched)+'">'+esc(label)+'</button>';
  }else{
   const pid=String(players.byName.get(matched)||'');
   if(pid)out+='<button type="button" class="lh-inline-player" data-lh-inquirer-player="'+esc(pid)+'" aria-label="View '+esc(matched)+' player value history">'+esc(matched)+'</button>';
   else out+=esc(matched);
  }
  last=end
 }
 return out+esc(text.slice(last));
}
function leagueOverviewArticle(o){
 const teams=arguments[1]||[],seenRecords=new Set(),renderScope=seenLinks=>v=>linkedNotebookText(v,teams,seenRecords,seenLinks);
 if(!o)return '<div class="lh-article"><h4>Weekly Recap unavailable</h4><p>The archived edition does not contain a Weekly Recap.</p></div>';
 const clean=rows=>(rows||[]).filter(p=>String(p||'').trim()&&String(p).trim().toLowerCase()!=='n/a');
 const sectionRows=(o.sections||[]).map(s=>({...s,paragraphs:clean(s.paragraphs),blocks:(s.blocks||[]).map(b=>({...b,paragraphs:clean(b.paragraphs)})).filter(b=>b.paragraphs.length)})).filter(s=>s.paragraphs.length||s.blocks.length);
 const sections=sectionRows.map((s,i)=>{const render=renderScope(new Set()),sectionId='lh-inquirer-section-'+i;
  const storyBody=s.blocks.length?s.blocks.map(b=>'<div class="lh-overview-story"><h5>'+render(b.heading||'Story')+'</h5>'+b.paragraphs.map(p=>'<p>'+render(p).replace(/\n/g,'<br>')+'</p>').join('')+'</div>').join(''):s.paragraphs.map(p=>'<p>'+render(p)+'</p>').join('');
  return '<section id="'+sectionId+'" class="lh-overview-section"><h2 class="lh-inquirer-story-heading">'+esc(s.heading||'Desk Report')+'</h2><div class="lh-reporter-byline"><b>'+esc(s.reporter?.name||'Reporter')+'</b><small>'+esc((s.reporter?.desk||'')+(s.reporter?.signature?' • '+s.reporter.signature:''))+'</small></div>'+storyBody+'</section>'
 }).join('');
 const hotRender=renderScope(new Set()),hot=(o.hot_takes||[]).length?'<section id="lh-inquirer-hot-takes" class="lh-hot-takes"><h4>🔥 Hot Takes</h4><div class="lh-sub">Bold predictions from the desks: title picks, fraud calls, division flags, player awards and upset specials.</div>'+(o.hot_takes||[]).map(x=>{const title=String(x.title||x.reporter?.name||'Hot Take'),isDivision=/division board/i.test(title),body=String(x.take||'');if(isDivision){const lines=body.split(/\n|(?=\b(?:AFC|NFC)\s+(?:EAST|NORTH|SOUTH|WEST):)/g).map(v=>v.trim()).filter(Boolean);return '<div class="lh-hot-take lh-division-board"><b>'+hotRender(title)+'</b><p class="lh-division-board-lines">'+lines.map(line=>'<span class="lh-division-line">'+hotRender(line)+'</span>').join('')+'</p></div>'}return '<div class="lh-hot-take"><b>'+hotRender(title)+'</b><p>'+hotRender(body).replace(/\n/g,'<br>')+'</p></div>'}).join('')+'</section>':'';
 const sectionNav='<nav class="lh-inquirer-section-nav" aria-label="Weekly Recap sections"><span>Jump to a section</span><div>'+sectionRows.map((s,i)=>'<button type="button" class="lh-brand-button lh-brand-button-outline lh-brand-button-compact" data-lh-inquirer-jump="lh-inquirer-section-'+i+'">'+esc(s.heading||s.reporter?.name||('Section '+(i+1)))+'</button>').join('')+((o.hot_takes||[]).length?'<button type="button" class="lh-brand-button lh-brand-button-outline lh-brand-button-compact" data-lh-inquirer-jump="lh-inquirer-hot-takes">Hot Takes</button>':'')+'</div></nav>';
 return '<div class="lh-article lh-league-overview">'+sectionNav+'<div class="lh-reporter-byline"><b>'+esc(o.byline||'By the Fleeced! Inquirer desks')+'</b><small>'+esc((o.deck||'')+(o.week_classification?.label?' • '+o.week_classification.label:''))+'</small></div><h4>'+esc(o.headline||'Fleeced! Weekly Recap')+'</h4>'+sections+hot+'<details class="lh-source-note"><summary>Sources</summary><div class="lh-sub">Sleeper league data, canonical Trade History, canonical Value History, verified NFL schedule and Sleeper player/injury metadata. Draft-position discussion is standings-based unless the league provides a verified draft-order rule.</div></details></div>'
}
function teamArticle(t,w,teams){const stored=storedInquirerArticle(t,teams);if(stored)return stored;const delta=Number(t.points)-Number(t.projected),margin=Number(t.points)-Number(t.opponent_points),top=(t.starter_details||[]).slice(0,3),bottom=(t.starter_details||[]).slice().sort((a,b)=>a.points-b.points).slice(0,2),pos=top.map(p=>p.name+' ('+p.position+', '+p.points.toFixed(1)+')').join(', '),weak=bottom.map(p=>p.name+' ('+p.position+', '+p.points.toFixed(1)+')').join(', '),div=t.division_results||[],divWins=div.filter(x=>x.won).length;const perf='GM '+t.manager_name+"'s "+t.team_name+' '+(t.won?'won ':'lost ')+t.points.toFixed(1)+'–'+t.opponent_points.toFixed(1)+' and finished '+Math.abs(delta).toFixed(1)+' points '+(delta>=0?'above':'below')+' its Sleeper projection. The strongest starting-lineup production came from '+(pos||'a balanced group')+', while the softest positional returns were '+(weak||'not concentrated in one obvious spot')+'.';const concern=margin<0?(delta<-8?'The concern is not mysterious: the lineup missed expectation and left too many positions asking the stars to perform rescue work.':'The loss was competitive, but competitive losses still count exactly the same in the standings—an inconvenient feature of arithmetic.'):(delta>8?'There is plenty to like here; the warning is not to assume an above-projection eruption is the new weekly floor.':'This was a useful win without requiring a miracle, which is the boring kind of competence contenders should happily collect.');const outlook=t.next_opponent_roster_id?'Next week brings '+t.next_opponent_name+'. Based on Week '+w+' form, the priority is to protect the positions that underperformed here rather than chase last week’s box score. Inside the division, '+divWins+' of '+div.length+' other teams won this week, so every clean result has immediate standings leverage.':'The next opponent is not yet available from Sleeper; no matchup will be invented.';return '<div class="lh-article"><h4>'+esc(t.team_name)+' — GM '+esc(t.manager_name)+'</h4><p>'+esc(perf)+'</p><p><b>Position room:</b> '+esc('Top-end production: '+(pos||'no reliable positional leaders available')+'. Watch list: '+(weak||'no specific low scorers available')+'.')+'</p><p><b>Critical review:</b> '+esc(concern)+'</p><p><b>Next Week & Division:</b> '+esc(outlook)+'</p><h4>Transaction Review</h4><p>'+esc(txReview(t))+'</p>'+(/\btrade/i.test(txReview(t))?inquirerTeamTradeCommentary(t,{}):[]).map(x=>'<p>'+linkedNotebookText(x.text,teams||[t],new Set(),new Set())+' <button type="button" class="lh-inline-trade-options" data-lh-inquirer-trade-options="'+esc(x.tradeKey)+'">Trade options</button></p>').join('')+'<p><i>'+esc('Sources are also strangely reporting that GM '+t.manager_name+' '+rumorFor(t,w)+'. Fleeced! has not determined why anyone felt this needed to be reported.')+'</i></p></div>'}
function archiveFiltersHTML(w){
 const rows=(broadcastArchive||[]).slice().sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week));
 const years=[...new Set(rows.map(x=>Number(x.season)).filter(Boolean))].sort((a,b)=>b-a);
 const fallbackYear=years[0]||Number(w?.season)||new Date().getFullYear(),selectedYear=Number(w?.season)||fallbackYear;
 const weeks=rows.filter(x=>Number(x.season)===selectedYear).map(x=>Number(x.week)).filter(Boolean).sort((a,b)=>b-a);
 const requestedWeek=Number(w?.week),selectedWeek=weeks.includes(requestedWeek)?requestedWeek:(weeks[0]||requestedWeek||1),editionForTeams=(Array.isArray(w?.teams)&&w.teams.length&&Number(w?.season)===selectedYear&&Number(w?.week)===selectedWeek)?w:((spotlightWeeklyCache?.available&&Number(spotlightWeeklyCache?.season)===selectedYear&&Number(spotlightWeeklyCache?.week)===selectedWeek)?spotlightWeeklyCache:null),teams=(editionForTeams?.teams||[]).slice().sort((a,b)=>String(a.team_name||'').localeCompare(String(b.team_name||'')));
 const selectedTeam=openBroadcastTeam||'__league__';
 const yearOptions=years.map(y=>'<option value="'+y+'"'+(y===selectedYear?' selected':'')+'>'+y+'</option>').join('');
 const weekOptions=weeks.map(x=>'<option value="'+x+'"'+(x===selectedWeek?' selected':'')+'>Week '+x+'</option>').join('');
 const teamOptions='<option value="__league__"'+(selectedTeam==='__league__'?' selected':'')+'>Weekly Recap</option>'+teams.map(t=>'<option value="'+esc(t.roster_id)+'"'+(String(selectedTeam)===String(t.roster_id)?' selected':'')+'>'+esc(t.team_name)+' — GM '+esc(t.manager_name)+'</option>').join('');
 return '<div class="lh-archive-filters"><label class="lh-archive-filter"><span>Year</span><select data-lh-archive-year>'+yearOptions+'</select></label><label class="lh-archive-filter"><span>Week</span><select data-lh-archive-week>'+weekOptions+'</select></label><label class="lh-archive-filter"><span>Team</span><select data-lh-archive-team>'+teamOptions+'</select></label></div>';
}
let inquirerNavigationGeneration=0;
function resetInquirerNavigation(){inquirerNavigationGeneration++;openBroadcastTeam='';openReporterArchive=''}
function inquirerNavigationCurrent(generation){return generation===inquirerNavigationGeneration&&currentView==='daily'&&!document.getElementById('leagueHub')?.hidden}
async function openInquirerFromShortcut(){
 resetInquirerNavigation();const generation=inquirerNavigationGeneration;openBroadcastTeam='__league__';await render('daily');
 if(!inquirerNavigationCurrent(generation))return;
 if(weeklyCache?.available){scrollToInquirerArticle();return}
 const latest=latestPublishedInquirerRow(broadcastArchive);if(latest)await loadArchivedEdition(latest.season,latest.week,'__league__','top');else openBroadcastTeam='';
}
async function loadArchivedEdition(year,week,team='',scrollMode='article'){
 const y=Number(year),w=Number(week);if(!y||!w)return;
 const generation=++inquirerNavigationGeneration;
 const preview=inquirerPreviewMode?await loadInquirerPreview():null;
 const x=preview&&Number(preview.season)===y&&Number(preview.week)===w?preview:await fetch('/.netlify/functions/league-hub?broadcast_season='+y+'&broadcast_week='+w,{cache:'no-store'}).then(r=>r.json());
 if(!inquirerNavigationCurrent(generation))return;
 weeklyCache=x;
 const desired=String(team||openBroadcastTeam||'__league__'),exists=desired==='__league__'||(x?.teams||[]).some(t=>String(t.roster_id)===desired);
 openBroadcastTeam=exists?desired:(x?.league_overview?'__league__':String(x?.teams?.[0]?.roster_id||''));
 showWeeklyArticle(x,true,scrollMode);
}
function scrollToInquirerTop(){requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'auto'}))}
function scrollToInquirerArticle(){requestAnimationFrame(()=>{const target=document.querySelector('#leagueHub .lh-report .lh-article-picker')||document.querySelector('#leagueHub .lh-report');if(!target)return;const top=Math.max(0,window.scrollY+target.getBoundingClientRect().top-110);window.scrollTo({top,behavior:'auto'})})}
function showWeeklyArticle(w,scroll=false,scrollMode='article'){const host=document.getElementById('leagueHubContent');const c=dailyWeekContext;if(host)host.innerHTML=dailyHTML(c?.all||[],c?.stats||[],w,managerCache,w,c?.week||liveLeagueWeekCache);if(scroll)(scrollMode==='top'?scrollToInquirerTop():scrollToInquirerArticle())}
function returnToLeagueHubHome(){resetInquirerNavigation();weeklyCache=null;const generation=inquirerNavigationGeneration;render('daily').then(()=>{if(inquirerNavigationCurrent(generation))scrollToInquirerTop()})}
function dailyCompletedScoreboardHTML(leagueWeek){
 const weekTeams=leagueWeek?.available?leagueWeek.teams:[],
  pairSet=new Set(),matchups=weekTeams.filter(t=>{const key=[String(t.roster_id),String(t.opponent_roster_id)].sort().join('|');if(pairSet.has(key))return false;pairSet.add(key);return true}),
  gameRows=matchups.map(t=>{
   const opponent=weekTeams.find(x=>String(x.roster_id)===String(t.opponent_roster_id));
   return '<div class="lh-stat"><span>'+esc(t.team_name)+' vs '+esc(opponent?.team_name||'Opponent')+'</span><strong>'+Number(t.points).toFixed(1)+'–'+Number(t.opponent_points).toFixed(1)+'</strong></div>';
  }).join(''),
  liveScoreboard='<div class="lh-card lh-wide"><h3>🏈 Fleeced! Daily — Completed Week Results</h3>'+
   (weekTeams.length?'<div class="lh-sub">'+esc('2026'===String(leagueWeek.season)?'2026 Week '+leagueWeek.week:leagueWeek.season+' Week '+leagueWeek.week)+' • Finalized Sleeper fantasy matchups • Independent of Inquirer publication</div>'+
    '<div class="lh-grid">'+gameRows+'</div>':
    '<div class="lh-sub">Awaiting finalized Sleeper fantasy matchups. The newspaper does not control these results.</div>')+'</div>';
 return liveScoreboard;
}
function dailyHTML(all,stats,w,md,spotlightW=w,leagueWeek=liveLeagueWeekCache){
 const latest=dailyTradesForWeek(all,leagueWeek).slice().sort((a,b)=>new Date(b.created||0)-new Date(a.created||0)).slice(0,3);
 const active=stats.slice().sort((a,b)=>b.trades-a.trades)[0];
 const best=all.map(t=>({t,h:hindsightDelta(t)})).filter(x=>x.h).sort((a,b)=>b.h.edge-a.h.edge)[0];
 const teams=w?.teams||[],first=teams[0],overviewOpen=openBroadcastTeam==='__league__';
 const opened=!overviewOpen&&openBroadcastTeam?teams.find(t=>String(t.roster_id)===String(openBroadcastTeam)):null;
 const articleOpen=overviewOpen||!!opened;
 const archive='<div class="lh-archive"><b>Fleeced! Inquirer Archive</b><div class="lh-sub">Jump straight to a season, week and team. It opens on the current completed week.</div>'+
  (broadcastArchive.length?archiveFiltersHTML(w):'<span class="lh-sub">The first archived report will appear after a completed week is captured.</span>')+
  '</div>'+reporterArchiveHTML(w);
 // The archive section below is the ONLY year/week/team navigation.
 // The retired top picker duplicated the same controls on each edition.
 const topArchive='';

 let report='';
 if(w?.available){
  let body='';
  if(overviewOpen)body=leagueOverviewArticle(w.league_overview,teams);
  else if(opened)body=teamArticle(opened,w.week,teams);
  else if(first&&!w.league_overview)body='<div class="lh-story"><b>'+esc(first.team_name)+'</b><small>'+esc(weeklyCopy(first))+'</small><span class="lh-badge">'+(first.won?'W':'L')+' • '+first.points.toFixed(1)+' pts</span></div>';

  const recapLink=w.league_overview?'<div class="lh-story"><button type="button" class="lh-brand-button lh-brand-button-compact" data-lh-broadcast-team="__league__">'+esc(w.league_overview.headline||'Fleeced! Weekly Recap')+' →</button><small>'+esc(w.league_overview.byline||'All four Fleeced! Inquirer desks')+'</small></div>':'';
  const nav=articleOpen?'<label class="lh-article-picker"><span>Choose an article</span><select data-lh-broadcast-article><option value="__league__"'+(overviewOpen?' selected':'')+'>Weekly Recap • All 4 Reporters</option>'+teams.map(t=>'<option value="'+esc(t.roster_id)+'"'+(opened&&String(opened.roster_id)===String(t.roster_id)?' selected':'')+'>'+esc(t.team_name)+' • GM '+esc(t.manager_name)+' • '+esc(t.inquirer_article?.reporter?.name||'Reporter')+'</option>').join('')+'</select></label>':'';

  report='<div class="lh-card lh-wide lh-report">'+
   (inquirerPreviewMode&&w.preview_only?'<div class="lh-sub" role="status" style="padding:8px 0;color:#f0c85c;font-weight:900">PRIVATE EDITORIAL PREVIEW • UNPUBLISHED WEEK '+esc(w.week)+' • Not live on the site</div>':'')+
   '<div class="lh-broadcast-summary" data-lh-broadcast-toggle="__league__"><div><h3 class="lh-report-title">🎙️ '+esc(w.week_classification?.label||('Week '+w.week))+' Fleeced! Inquirer</h3>'+
   '<div class="lh-sub">'+w.season+' • full team beat columns + Weekly Recap • Week 14 begins the archived Playoffs classification</div></div>'+
   '<button type="button" class="lh-brand-button"'+(articleOpen?' data-lh-inquirer-back':'')+'>'+(articleOpen?'← Back to League Hub':'Open Full Inquirer ▾')+'</button></div>'+
   topArchive+(overviewOpen?'':recapLink)+nav+body+archive+'</div>';
 }else{
  const latestEdition=(broadcastArchive||[]).slice().sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week))[0]||null;
  const heldActions=latestEdition?'<div class="lh-broadcast-summary" style="margin-top:12px"><div><b>'+esc('Latest published edition: '+latestEdition.season+' Week '+latestEdition.week)+'</b><div class="lh-sub">The next report can stay held without hiding the edition that is already published.</div></div><div style="display:flex;gap:9px;flex-wrap:wrap;justify-content:flex-end"><button type="button" class="lh-brand-button" data-lh-archive-season="'+latestEdition.season+'" data-lh-archive-week="'+latestEdition.week+'">Open Full Inquirer ▾</button><button type="button" class="lh-brand-button" data-lh-archive-season="'+latestEdition.season+'" data-lh-archive-week="'+latestEdition.week+'">Weekly Recap →</button></div></div>':'';
  report='<div class="lh-card lh-wide lh-report"><h3 class="lh-report-title">🎙️ Fleeced! Inquirer</h3><div class="lh-sub">'+esc(w?.reason||'The next completed-week report is being held until Sleeper advances the week.')+'</div>'+heldActions+archive+'</div>';
 }

 const liveScoreboard=dailyCompletedScoreboardHTML(leagueWeek);
 const tradeWire='<div class="lh-card lh-wide"><h3>📰 Fleeced! Daily — Trade Wire</h3><div class="lh-sub">'+
  (dailyWeekSelection==='latest'?new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'}):esc(leagueWeek?.season+' Week '+leagueWeek?.week))+
  ' • every trade below opens that exact deal in Trade History</div>'+
  (latest.length?latest.map((t,i)=>'<div class="lh-story lh-click" data-lh-trade="'+esc(tradeKey(t))+'"><b>'+(i===0?'Latest trade: ':'')+
   esc((t.roster_ids||[]).map(teamName).join(' ↔ '))+'</b><small>'+esc(date(t.created))+' • '+
   (t.sides||[]).reduce((n,s)=>n+(s.player_ids||[]).length+(s.picks||[]).length,0)+' assets changed hands. Open the full trade →</small></div>').join(''):
   '<div class="lh-story"><b>No completed trades found for this view.</b></div>')+'</div>';

 const awards='<div class="lh-card"><h3>🏆 League Awards</h3><div class="lh-stat"><span>Current Day Trader</span><strong>'+(active?esc(teamName(active.id)):'—')+
  '</strong></div><div class="lh-stat"><span>Awards tracked</span><b>24</b></div><div class="lh-action"><button class="lh-brand-button lh-brand-button-outline lh-brand-button-compact" data-lh-view="awards">View Awards</button></div></div>';

 const hall='<div class="lh-card"><h3>🏛️ Hall of Fleeced</h3>'+
  (best?'<div class="lh-stat"><span>Largest trade-adjusted outcome gap</span><strong>'+fmtHall(best.h.edge)+'</strong></div><div class="lh-story lh-click" data-lh-trade="'+esc(tradeKey(best.t))+'"><b>'+
   esc((best.t.roster_ids||[]).map(teamName).join(' ↔ '))+'</b><small>'+esc(date(best.t.created))+' • open this trade →</small></div>':
   '<div class="lh-sub">No fully-valued two-team trade is available yet.</div>')+
  '<div class="lh-action"><button class="lh-brand-button lh-brand-button-outline lh-brand-button-compact" data-lh-view="hall">Enter Hall of Fleeced</button></div></div>';

 return '<div class="lh-grid">'+dailyWeekFilterHTML()+liveScoreboard+report+tradeWire+playersOfWeekHTML(leagueWeek||w)+awards+hall+spotlightBlock(md,leagueWeek)+'</div>';
}
function careerRankingsHTML(key,md){const labels={wins:'Most Wins',championships:'Most Championships',division_wins:'Most Division Wins',division_championships:'Most Division Championships',losses:'Most Losses',regular_season_titles:'Regular Season Champions'},rows=(md?.career||[]).slice().sort((a,b)=>(b[key]||0)-(a[key]||0));return`<div class="lh-card lh-wide"><div class="lh-title-action"><h3>🏅 ${esc(labels[key]||'Manager Rankings')}</h3><button class="secondary small" data-lh-view="daily">← Fleeced Daily</button></div><div class="lh-sub">Comprehensive career rankings by Sleeper manager ID.</div>${rows.map((x,i)=>`<div class="lh-stat"><span><b>#${i+1}</b> ${esc(x.sleeper_id||x.user_id||'—')}</span><strong>${Number(x[key])||0}</strong></div>`).join('')||'<div class="lh-sub">No career history available yet.</div>'}</div>`}
function latestWeeklyAwardRecord(data=weeklyAwardsCache){
 const rows=Array.isArray(data?.records)?data.records:[];return rows.slice().sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week))[0]||null;
}
function pendingHotSeatFromCompletedWeek(w){
 const favorites=(w?.available&&Array.isArray(w.teams)?w.teams:[]).filter(g=>
  g?.won===false&&g.points!=null&&g.opponent_points!=null&&
  Number.isFinite(Number(g.points))&&Number.isFinite(Number(g.opponent_points))&&
  Number(g.points)<Number(g.opponent_points)&&
  g.projected!=null&&g.opponent_projected!=null&&
  Number.isFinite(Number(g.projected))&&Number.isFinite(Number(g.opponent_projected))&&
  Number(g.projected)>Number(g.opponent_projected));
 if(!favorites.length)return null;
 const g=favorites.slice().sort((a,b)=>
  (Number(b.projected)-Number(b.opponent_projected))-
  (Number(a.projected)-Number(a.opponent_projected))||
  String(a.roster_id).localeCompare(String(b.roster_id)))[0];
 return{type:'hot-seat',title:'🔥 Hot Seat',roster_id:g.roster_id,
  manager_name:g.manager_name,team_name:g.team_name,
  detail:'Projected to win by '+(Number(g.projected)-Number(g.opponent_projected)).toFixed(1)+
   ' • lost by '+(Number(g.opponent_points)-Number(g.points)).toFixed(1),
  provisional:true};
}
function weeklyAwardCardsHTML(data=weeklyAwardsCache){
 const rec=latestWeeklyAwardRecord(data);
 if(!rec)return'';
 const live=liveLeagueWeekCache?.available?liveLeagueWeekCache:spotlightWeeklyCache;
 const currentWeek=live?.available&&Number(live.season)===Number(rec.season)&&
  Number(live.week)===Number(rec.week);
 const rows=Array.isArray(rec.manager_awards)?rec.manager_awards.slice():[];
 if(currentWeek&&!rows.some(x=>x.type==='hot-seat')){
  const derived=pendingHotSeatFromCompletedWeek(live);
  if(derived)rows.unshift(derived);
 }
 if(!rows.length)return'';
 return '<div class="lh-card lh-wide"><h3>🏅 Weekly Manager Awards — '+esc(rec.season+' Week '+rec.week)+'</h3><div class="lh-sub">Archived badges are locked to their completed week; provisional finalized-score Hot Seat results are labeled until the weekly award archive catches up.</div><div class="lh-grid">'+rows.map(a=>'<div class="lh-card"><h3>'+esc(a.title)+'</h3><div class="lh-story"><b>'+esc(a.manager_name||teamName(a.roster_id))+'</b><small>'+esc(a.team_name||teamName(a.roster_id))+' • '+esc(a.detail||'')+(a.provisional?' • Current verified result, pending archival':'')+'</small></div></div>').join('')+'</div></div>';
}
function managerWeeklyBadgesHTML(id,mgr,data=weeklyAwardsCache){
 const uid=String(mgr?.user_id||''),rid=String(id),badges=(data?.records||[]).flatMap(rec=>(rec.manager_awards||[]).filter(a=>(uid&&a.manager_user_id&&String(a.manager_user_id)===uid)||String(a.roster_id||'')===rid).map(a=>({...a,season:rec.season,week:rec.week,captured_at:rec.captured_at||''}))).sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week));
 if(!badges.length)return'<div class="lh-sub">No weekly manager badges yet.</div>';
 return '<div class="lh-weekly-badges">'+badges.map(a=>'<span class="lh-weekly-badge">'+esc(a.title)+' • '+esc(a.season+' Week '+a.week)+(a.provisional?' • Current completed-week result, pending archival':a.captured_at?' • '+esc(date(a.captured_at)):'')+'</span>').join('')+'</div>';
}
function playersOfWeekHTML(w,data=weeklyAwardsCache){
 const rows=Array.isArray(data?.records)?data.records:[],season=Number(w?.season),week=Number(w?.week),rec=rows.find(r=>Number(r.season)===season&&Number(r.week)===week)||null,p=rec?.players_of_week;if(!p?.offense&&!p?.defense)return'';
 const card=(label,x)=>x?'<div class="lh-player-week-card"><small>'+esc(label)+'</small><button type="button" data-lh-inquirer-player="'+esc(x.player_id)+'">'+esc(x.player_name||playerName(x.player_id))+'</button><div class="lh-sub">'+esc(x.position||'')+' • '+esc(x.nfl_team||'FA')+' • '+Number(x.points||0).toFixed(2)+' pts</div></div>':'';
 return '<div class="lh-card lh-wide"><h3>⭐ Players of the Week</h3><div class="lh-sub">'+esc(rec.season+' Week '+rec.week)+' • highest fantasy scorer by side of the ball under this league’s scoring settings</div><div class="lh-player-week">'+card('Offense',p.offense)+card('Defense',p.defense)+'</div></div>';
}
function awardsHTML(rows){if(rankingAwardKey)return rankingsHTML(rows,rankingAwardKey);return`<div class="lh-awards-page lh-awards-main"><div class="lh-sub">20 live awards are recalculated from current league data, plus four locked weekly manager awards: Hot Seat, Cool Throne, Highest Scorer and Lowest Scorer. Historic live-award snapshots begin Sep 14, 2026; weekly awards are tracked independently by season and week.</div><div class="lh-grid">${weeklyAwardCardsHTML()}${rows.map(awardCard).join('')}</div></div>`}
// Use exactly the same Hindsight calculation and sort; yield between small synchronous slices.
async function collectHallRowsV659(all,isCurrent){
 const rows=[];let i=0;
 while(i<all.length){
  if(!isCurrent())return null;
  const slice=()=>{const start=performance.now();do{const t=all[i++],h=hindsightDelta(t);if(h)rows.push({t,h})}while(i<all.length&&performance.now()-start<12)};
  const scope=globalThis.withTradeHistoryHindsightReadScopeV659;
  if(typeof scope==='function')scope(slice);else slice();
  if(i<all.length)await new Promise(resolve=>setTimeout(resolve,0));
 }
 return isCurrent()?rows:null;
}
function hallHTML(all,preparedRows){const rows=(preparedRows||all.map(t=>({t,h:hindsightDelta(t)})).filter(x=>x.h)).slice().sort((a,b)=>b.h.edge-a.h.edge),fairRows=rows.filter(x=>Number(x.h.playerValueExchanged)>=500).slice().sort((a,b)=>a.h.edge-b.h.edge),shown=hallExpanded?rows:rows.slice(0,10),fairShown=hallExpanded?fairRows:fairRows.slice(0,10),renderFair=(x,i)=>{const loser=x.t.sides?.[x.h.winner?0:1]?.roster_id,detail=x.h.edge===0?'0 behind in trade-adjusted current outcome value':teamName(loser)+' • '+fmtHall(x.h.edge)+' behind in trade-adjusted current outcome value';return`<div class="lh-story lh-click" data-lh-trade="${esc(tradeKey(x.t))}"><b>#${i+1} ${esc((x.t.roster_ids||[]).map(teamName).join(' ↔ '))}</b><small>${esc(date(x.t.created))} • ${esc(detail)} • open exact trade →</small></div>`};
 return`<div class="lh-hall-page"><div class="lh-grid"><div class="lh-card"><div class="lh-title-action"><h3>👑 Hall of Fame</h3>${fairRows.length>10?`<button class="secondary small" data-lh-hall-all>${hallExpanded?'Show Top 10':'View All'}</button>`:''}</div><div class="lh-sub">Closest trades in hindsight (500+ combined player value).</div>${fairShown.map(renderFair).join('')||'<div class="lh-sub">No fully-valued trades available.</div>'}</div><div class="lh-card"><div class="lh-title-action"><h3>💀 Hall of Fleeced</h3>${rows.length>10?`<button class="secondary small" data-lh-hall-all>${hallExpanded?'Show Top 10':'View All'}</button>`:''}</div><div class="lh-sub">Most lopsided trades in hindsight.</div>${shown.map((x,i)=>{const loser=x.t.sides?.[x.h.winner?0:1]?.roster_id;return`<div class="lh-story lh-click" data-lh-trade="${esc(tradeKey(x.t))}"><b>#${i+1} ${esc(teamName(loser))}</b><small>${esc(date(x.t.created))} • ${fmtHall(x.h.edge)} behind in trade-adjusted current outcome value • open exact trade →</small></div>`}).join('')||'<div class="lh-sub">No fully-valued trades available.</div>'}</div></div></div>`}
function spotlightBlock(md,w){const cr=md?.career||[],metric=(key,label,icon)=>{const rows=cr.slice().sort((a,b)=>(b[key]||0)-(a[key]||0)),winner=rows.find(x=>Number(x?.[key])>0)||null;return`<div class="lh-spot-card"><div><small>${label}</small><b>${esc(winner?.sleeper_id||'—')}</b><strong>${winner?.[key]??'n/a'}</strong></div><button class="lh-brand-button lh-brand-button-outline lh-brand-button-compact" data-lh-career-rank="${key}">View all</button></div>`},weekTeams=verifiedLiveLeagueWeek(w)?w.teams:[],wins=weekTeams.filter(g=>g.won),losses=weekTeams.filter(g=>g.won===false),hot=losses.filter(g=>g?.projected!=null&&g?.opponent_projected!=null&&g?.projection_coverage===1&&Number.isFinite(Number(g.projected))&&Number.isFinite(Number(g.opponent_projected))&&Number(g.projected)>Number(g.opponent_projected)&&Number(g.points)<Number(g.opponent_points)).sort((a,b)=>(Number(b.projected)-Number(b.opponent_projected))-(Number(a.projected)-Number(a.opponent_projected)))[0],cool=wins.slice().sort((a,b)=>(Number(b.points)-Number(b.opponent_points))-(Number(a.points)-Number(a.opponent_points)))[0],managerForGame=g=>{if(w?.historical_selection)return g?.team_name||'Roster '+g?.roster_id;const cur=(md?.current||[]).find(x=>String(x.roster_id)===String(g?.roster_id));return cur?.sleeper_id||g?.manager_name||'n/a'},signed=n=>(Number(n)>=0?'+':'')+Number(n).toFixed(1),gameCard=(g,label,icon)=>{if(!g)return`<div class="lh-spot-card"><div><small>${label}</small><b>n/a</b><strong>n/a</strong><small>${weekTeams.length?(label==='Hot Seat'?'No verified projected upset for this completed week.':'No qualifying finalized matchup.'): 'Available after a completed Sleeper week.'}</small></div></div>`;const hasProjection=g.projected!=null&&g.opponent_projected!=null&&Number.isFinite(Number(g.projected))&&Number.isFinite(Number(g.opponent_projected)),projectedMargin=hasProjection?Number(g.projected)-Number(g.opponent_projected):null,resultMargin=Number(g.points)-Number(g.opponent_points);return`<div class="lh-spot-card"><div><small>${label}</small><b>${esc(managerForGame(g))}</b><strong>${signed(resultMargin)}</strong><small>Projected ${hasProjection?signed(projectedMargin):'unavailable'} • ${resultMargin>=0?'won':'lost'} by ${Math.abs(resultMargin).toFixed(1)}</small></div></div>`},scoring=md?.scoring_history||{},season=Number(w?.season)||Number(scoring.through_season)||0,seasonRow=(scoring.season_extremes||[]).find(x=>Number(x.season)===season),managerForScore=g=>String(g?.manager_name||cr.find(x=>String(x.user_id)===String(g?.user_id))?.sleeper_id||managerForGame(g)),scoreCard=(g,label,board)=>g?`<div class="lh-spot-card"><div><small>${label}</small><b>${esc(managerForScore(g))}</b><strong>${Number(g.score).toFixed(1)}</strong><small>Fantasy points • ${esc(g.season)} • ${esc(g.playoff?(g.round_label||('Week '+g.week+' Playoffs')):('Week '+g.week))}</small></div><button class="lh-brand-button lh-brand-button-outline lh-brand-button-compact" data-lh-scoreboard="${esc(board)}">View all</button></div>`:`<div class="lh-spot-card"><div><small>${label}</small><b>n/a</b><strong>n/a</strong><small>Available after completed fantasy matchups.</small></div><button class="lh-brand-button lh-brand-button-outline lh-brand-button-compact" data-lh-scoreboard="${esc(board)}">View all</button></div>`;return`<div class="lh-card lh-wide lh-spotlight"><div class="lh-title-action"><h3>Manager Spotlight${weekTeams.length?' • '+esc(w.season)+' Week '+esc(w.week):''}</h3></div><div class="lh-sub">Regular-season career records are reconstructed from verified Sleeper matchups (ties excluded). Hot Seat requires complete Sleeper starter projections and a projected favorite that lost; Cool Throne uses the displayed independently verified completed week. Historical matchup cards use roster names rather than guessing past manager identities. Scoring records use completed fantasy matchup scores; yearly highs/lows show the current season, and all-time records cover every completed scoring week since 2024.</div><div class="lh-spot-grid">${metric('wins','Most Wins','🏆')}${metric('losses','Most Losses','📉')}${metric('championships','Most Championships','👑')}${metric('division_wins','Most Division Wins','🏅')}${metric('division_championships','Most Division Championships','🏆')}${metric('regular_season_titles','Regular Season Champions','🥇')}${gameCard(hot,'Hot Seat','🔥')}${gameCard(cool,'Cool Throne','🧊')}${scoreCard(seasonRow?.highest,'Highest Scorer of the Year','year_highest')}${scoreCard(seasonRow?.lowest,'Lowest Scorer of the Year','year_lowest')}${scoreCard(scoring?.all_time?.highest,'All-Time Highest Scorer','all_time_highest')}${scoreCard(scoring?.all_time?.lowest,'All-Time Lowest Scorer','all_time_lowest')}</div></div>`}
function graveyardScoringHTML(g){
 const rows=Array.isArray(g?.scoring_games)?g.scoring_games:[],seasons=(g?.seasons||[...new Set(rows.map(x=>Number(x.season)).filter(Boolean))]).slice().sort((a,b)=>a-b),seasonText=seasons.length?seasons.join(', '):'No scoring seasons located';
 return`<div class="lh-story"><b>${esc(g.sleeper_id||g.user_id)}</b><small>${g.career?.wins||0}-${g.career?.losses||0} • ${g.career?.playoff_wins||0} playoff wins • ${g.career?.championships||0} championships</small><small>League seasons: ${esc(seasonText)}${g.played_2025?' • Played in 2025':''} • ${rows.length} completed scoring weeks retained</small>${rows.length?`<details class="lh-grave-history"><summary>View scoring history</summary>${rows.map(r=>`<div class="lh-grave-score"><span>${esc(r.season)}</span><span>${esc(r.playoff?(r.round_label||('Week '+r.week+' Playoffs')):('Week '+r.week))}</span><b>${Number(r.score||0).toFixed(1)} pts</b></div>`).join('')}</details>`:''}</div>`;
}
// Explicit local historical preview only; no network request or production data fallback.
function historicalFranchisePreviewHTML(snapshot){
 if(!snapshot||snapshot.franchiseContinuityVerified!==false||snapshot.productionTotalsVerified!==false||!Array.isArray(snapshot.rows)||snapshot.rows.length!==32)return '';
 const ids=new Set(),valid=r=>r&&/^(?:[1-9]|[12][0-9]|3[012])$/.test(String(r.rosterId))&&['games','starts','points','tradeStarts','tradePoints'].every(k=>typeof r[k]==='number'&&Number.isFinite(r[k]))&&Number.isInteger(r.games)&&r.games>0&&Number.isInteger(r.starts)&&Number.isInteger(r.tradeStarts)&&r.tradeStarts>=0&&r.tradeStarts<=r.starts;
 for(const r of snapshot.rows){if(!valid(r)||ids.has(String(r.rosterId)))return '';ids.add(String(r.rosterId));}
 const rows=snapshot.rows.slice().sort((a,b)=>b.points-a.points);
 const fmt=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 return '<div class="lh-card lh-wide"><h3>Career Franchise Production</h3><div class="lh-sub">Historical preview • provisional franchise continuity and trade attribution • regular season and championship bracket only.</div>'+rows.map((r,i)=>'<div class="lh-stat"><span><b>#'+(i+1)+'</b> '+esc(teamName(r.rosterId))+'<small style="display:block">'+r.games+' games • '+r.tradeStarts+' trade-attributed starts</small></span><span style="text-align:right"><strong>'+fmt(r.points)+'</strong><small style="display:block">'+fmt(r.tradePoints)+' trade-attributed pts</small></span></div>').join('')+'</div>';
}
function managersHTML(stats,md,leagueWeek){const teams=(md?.current||[]).map(t=>{const s=stats.find(x=>x.id===String(t.roster_id))||{trades:0,net:0,wins:0,losses:0};return{id:String(t.roster_id),name:t.sleeper_id,user_id:t.user_id,team:teamName(t.roster_id),...s}}).sort((a,b)=>a.name.localeCompare(b.name)),grave=md?.graveyard||[],grave2025=grave.filter(g=>g?.played_2025),graveEarlier=grave.filter(g=>!g?.played_2025);return`<div class="lh-grid"><div class="lh-card lh-wide"><div class="lh-title-action"><h3>Current Managers</h3><div class="lh-manager-grid">${teams.map(x=>`<button type="button" class="lh-manager" data-lh-manager="${esc(x.id)}"><b>${esc(x.name)}</b><small>${esc(x.team)} • ${x.trades} trades</small></button>`).join('')}</div></div>${spotlightBlock(md,leagueWeek||liveLeagueWeekCache)}<aside class="lh-card lh-wide"><h3>🪦 Graveyard</h3><div class="lh-sub">Sleeper managers found in prior league seasons who are no longer active. Historical ownership is matched by Sleeper user ID across seasons, and playoff scoring only counts winners-bracket participants.</div>${grave.length?`<div class="lh-sub" style="margin-top:12px"><b>Played in 2025</b></div>${grave2025.length?grave2025.map(graveyardScoringHTML).join(''):'<div class="lh-sub">No former managers from the 2025 season.</div>'}<div class="lh-sub" style="margin-top:16px"><b>Earlier seasons only</b></div>${graveEarlier.length?graveEarlier.map(graveyardScoringHTML).join(''):'<div class="lh-sub">No earlier-only former managers.</div>'}`:'<div class="lh-sub">No former managers found in league history.</div>'}</aside></div>`}
function managerScoringRecordBadgesHTML(mgr,data=managerCache){
 const uid=String(mgr?.user_id||''),rows=(data?.scoring_history?.record_history||[]).filter(r=>uid&&String(r.user_id||'')===uid).slice().sort((a,b)=>Number(b.season)-Number(a.season)||Number(b.week)-Number(a.week)||String(a.type).localeCompare(String(b.type)));
 if(!rows.length)return'<div class="lh-sub">No all-time scoring record badge yet.</div>';
 return '<div>'+rows.map(r=>{const held=r.current?'Current record • held for '+Number(r.duration_weeks||1)+' completed scoring week'+(Number(r.duration_weeks||1)===1?'':'s'):'Held through '+esc(r.held_through_season+' Week '+r.held_through_week)+' • '+Number(r.duration_weeks||1)+' completed scoring week'+(Number(r.duration_weeks||1)===1?'':'s'),when=r.playoff?(r.round_label||('Week '+r.week+' Playoffs')):('Week '+r.week);return '<div class="lh-story"><span class="lh-weekly-badge">'+esc(r.title)+' • '+esc(r.season+' '+when)+'</span><small>'+Number(r.score||0).toFixed(1)+' fantasy points • '+held+'</small></div>'}).join('')+'</div>';
}
function managerHTML(id,stats,all){selectedManagerId=String(id);const s=stats.find(x=>x.id===String(id))||{id:String(id),trades:0,wins:0,losses:0,net:0},mgr=(managerCache?.current||[]).find(x=>String(x.roster_id)===String(id)),career=(managerCache?.career||[]).find(x=>String(x.user_id)===String(mgr?.user_id))||{},{bdp,bd,draftRatingRows}=managerDraftProfile(mgr?.user_id,draftCache,managerCache?.assignments,globalThis.state?.allAssets||[]),mine=all.filter(t=>(t.roster_ids||[]).map(String).includes(String(id))).map(t=>({t,h:hindsightDelta(t)})).filter(x=>x.h).sort((a,b)=>b.h.edge-a.h.edge),best=mine.find(x=>String(x.t.sides?.[x.h.winner]?.roster_id)===String(id)),worst=mine.find(x=>String(x.t.sides?.[x.h.winner]?.roster_id)!==String(id)),history=awardHistory.flatMap(c=>(c.awards||[]).filter(a=>String(a.roster_id)===String(id)).map(a=>({...a,period:c.period,captured_at:c.captured_at}))).sort((a,b)=>String(b.captured_at).localeCompare(String(a.captured_at)));
 const managerAssignments=(managerCache?.assignments||[]).filter(a=>String(a.user_id)===String(mgr?.user_id)),managerRosterIds=new Set(managerAssignments.map(a=>String(a.roster_id))),managerTrades=all.filter(t=>(t.roster_ids||[]).some(r=>managerRosterIds.has(String(r))));
 return`<div class="lh-grid"><div class="lh-manager-profile-head lh-wide"><h3 class="lh-manager-profile-name">${esc(managerNameForRoster(id))}</h3><div class="lh-manager-team-name">${esc(teamName(id))}</div><button class="secondary small" data-lh-all-managers>← All Managers</button></div><div class="lh-stat"><span>Completed trades</span><strong>${managerTrades.length}</strong></div><div class="lh-stat"><span>Current hindsight record</span><b>${s.wins}-${s.losses}</b></div><div class="lh-stat"><span>Cumulative trade-adjusted outcome edge</span><b class="${s.net>=0?'lh-positive':'lh-negative'}">${s.net>=0?'+':''}${fmt(s.net)}</b></div><div class="lh-action"><button class="secondary small" data-lh-manager-spotlight>Manager Spotlight</button> <button class="secondary small" data-lh-manager-trades="${esc(id)}">Open this team's Trade History</button> <button class="secondary small" data-lh-value-team="${esc(id)}">Track My Team</button></div></div><div class="lh-card lh-wide"><h3>🏈 Gameday Stats</h3><div class="lh-stat"><span>Overall Record</span><strong>${career.wins||0}-${career.losses||0}</strong></div><div class="lh-stat"><span>Playoff Appearances</span><strong>${career.playoff_appearances||0}</strong></div><div class="lh-stat"><span>Playoff Wins</span><strong>${career.playoff_wins||0}</strong></div><div class="lh-stat"><span>Division Championships</span><strong>${career.division_championships||0}</strong></div><div class="lh-stat"><span>Championships</span><strong>${career.championships||0}</strong></div><div class="lh-stat"><span>Best Draft Pick</span><small>${esc(bdp?.detail||'—')}</small></div><div class="lh-stat"><span>Best Draft</span><small>${esc(bd?.detail||'—')}</small></div>${draftRatingRows.map(x=>`<div class="lh-stat"><span>${x.year} Draft Rating</span><small>${esc(x.detail)}${x.delta!=null?` • Δ ${esc(x.delta)}`:''}</small></div>`).join('')}</div><div class="lh-card"><h3>👑 Best Current Trade</h3>${best?`<div class="lh-story lh-click" data-lh-trade="${esc(tradeKey(best.t))}"><b>${esc(date(best.t.created))}</b><small>Trade-adjusted current outcome advantage: ${fmt(best.h.edge)} • open exact trade →</small></div>`:'<div class="lh-sub">No qualifying current win found.</div>'}</div><div class="lh-card"><h3>💀 Biggest Current Regret</h3>${worst?`<div class="lh-story lh-click" data-lh-trade="${esc(tradeKey(worst.t))}"><b>${esc(date(worst.t.created))}</b><small>Trade-adjusted current outcome deficit: ${fmt(worst.h.edge)} • open exact trade →</small></div>`:'<div class="lh-sub">No qualifying current loss found.</div>'}</div><div class="lh-card lh-wide"><h3>🏅 Weekly Badges</h3><div class="lh-sub">Hot Seat, Cool Throne, Highest Scorer and Lowest Scorer are tracked separately for every completed week.</div>${managerWeeklyBadgesHTML(id,mgr)}</div><div class="lh-card lh-wide"><h3>🏆 Historic Awards</h3><div class="lh-sub">All-time scoring record badges are reconstructed from completed team scores since 2024 and remain on the manager profile after the record is surpassed. Six-month award snapshots remain unchanged.</div>${managerScoringRecordBadgesHTML(mgr)}${history.length?history.map(a=>`<div class="lh-stat"><span>${esc(a.title.replace(/^[^A-Za-z]+/,''))} <b>${esc(a.period)}</b></span><small>${esc(a.detail)}</small></div>`).join(''):'<div class="lh-sub">No six-month award snapshot has been won by this manager yet.</div>'}</div></div>`}
let leagueHubRenderGeneration=0;
async function render(view=currentView,managerId=''){const requestGeneration=++leagueHubRenderGeneration;const previousView=currentView;currentView=view;if(view==='managers'&&managerId)selectedManagerId=String(managerId);else if(view!=='managers')selectedManagerId='';const host=document.getElementById('leagueHubContent');if(!host)return;const preserveY=view==='daily'&&previousView==='daily'?window.scrollY:null,priorMinHeight=host.style.minHeight;if(preserveY!=null)host.style.minHeight=Math.max(host.getBoundingClientRect().height,window.innerHeight)+'px';document.querySelectorAll('#leagueHub .lh-nav button').forEach(b=>b.classList.toggle('active',b.dataset.lhView===view));host.innerHTML='<div class="lh-card"><div class="empty">Loading league intelligence…</div></div>';let fullDailyReady=false;try{
 let all=[],stats=[],md=null,draftData=null,awards=null;
 if(inquirerPreviewMode&&view==='daily'){
  const edition=await loadInquirerPreview();if(requestGeneration!==leagueHubRenderGeneration||currentView!==view)return;weeklyCache=edition;
  inquirerPreviewPollAttempts=0;
  broadcastArchive=[{season:edition.season,week:edition.week,preview_only:true}];
  host.innerHTML=dailyHTML([],[],edition,null,edition);
  return;
 }
 if(view==='managers'||view==='career'){const [data,mgr,weeklyAwardData,leagueWeek]=await Promise.all([trades(),managers(),weeklyAwards().catch(()=>({records:[]})),liveLeagueWeek().catch(()=>liveLeagueWeekCache)]);if(requestGeneration!==leagueHubRenderGeneration||currentView!==view)return;weeklyAwardsCache=weeklyAwardData;all=data?.trades||[];stats=teamTradeStats(all);md=mgr;if(view==='career'){host.innerHTML=careerRankingsHTML(managerId,md);return}if(managerId||selectedManagerId){draftData=await drafts();if(requestGeneration!==leagueHubRenderGeneration||currentView!==view)return;host.innerHTML=managerHTML(managerId||selectedManagerId,stats,all);return}host.innerHTML=managersHTML(stats,md,leagueWeek)+(globalThis.__FFL_LOCAL_HISTORICAL_PREVIEW__?historicalFranchisePreviewHTML(globalThis.__FFL_LOCAL_HISTORICAL_PREVIEW__):'');return}
 if(view==='hall'){const data=await trades();const isCurrent=()=>requestGeneration===leagueHubRenderGeneration&&currentView===view&&!document.getElementById('leagueHub')?.hidden;if(!isCurrent())return;all=data?.trades||[];const rows=await collectHallRowsV659(all,isCurrent);if(rows===null||!isCurrent())return;host.innerHTML=hallHTML(all,rows);return}
 if(view==='awards'){const [data,draftsData,weeklyAwardData]=await Promise.all([trades(),drafts(),weeklyAwards().catch(()=>({records:[]}))]);if(requestGeneration!==leagueHubRenderGeneration||currentView!==view)return;weeklyAwardsCache=weeklyAwardData;all=data?.trades||[];stats=teamTradeStats(all);draftData=draftsData;awards=currentAwards(stats,draftData);host.innerHTML=awardsHTML(awards);syncAwards(awards);return}
 // Keep every verified dependency and the existing final renderer. Paint only
 // independently verified scores first, never placeholder trades/awards or
 // an incorrect historical edition. A partial view must not win a tab race.
 const initialSelection=dailyWeekSelection;
 const leagueWeekRequest=liveLeagueWeek().catch(()=>liveLeagueWeekCache);
 if(view==='daily'&&initialSelection==='latest'&&!openBroadcastTeam&&(previousView!=='daily'||preserveY===0)){
  leagueWeekRequest.then(week=>{
   if(fullDailyReady||requestGeneration!==leagueHubRenderGeneration||currentView!==view||dailyWeekSelection!==initialSelection||openBroadcastTeam||document.getElementById('leagueHub')?.hidden)return;
   if(!verifiedLiveLeagueWeek(week))return;
   host.innerHTML='<div class="lh-grid">'+dailyCompletedScoreboardHTML(week)+'<div class="lh-card lh-wide"><div class="lh-sub" role="status">Loading Inquirer, Trade Wire, awards and manager history…</div></div></div>';
  }).catch(()=>{});
 }
 const [data,mgr,w,arc,reporters,weeklyAwardData,leagueWeek]=await Promise.all([trades(),managers(),weekly().catch(()=>null),fetchPublishedInquirerArchive().then(reports=>({reports})).catch(()=>({reports:[]})),reporterDirectory().catch(()=>({reporters:[]})),weeklyAwards().catch(()=>({records:[]})),leagueWeekRequest]);
 fullDailyReady=true;if(requestGeneration!==leagueHubRenderGeneration||currentView!==view)return;weeklyAwardsCache=weeklyAwardData;all=data?.trades||[];stats=teamTradeStats(all);md=mgr;weeklyCache=w;reporterDirectoryCache=reporters;broadcastArchive=arc?.reports||[];if(inquirerPreviewMode&&w?.preview_only)broadcastArchive=[{season:w.season,week:w.week,headline:w.league_overview?.headline,preview_only:true},...broadcastArchive.filter(x=>Number(x.season)!==Number(w.season)||Number(x.week)!==Number(w.week))];const selection=dailyWeekSelection,selectedWeek=await resolveDailyWeek(leagueWeek,selection);const selectedEdition=await dailyEditionForWeek(w,selectedWeek,broadcastArchive,selection);if(requestGeneration!==leagueHubRenderGeneration||currentView!==view||selection!==dailyWeekSelection)return;weeklyCache=selectedEdition;dailyWeekContext={all,stats,week:selectedWeek};host.innerHTML=dailyHTML(all,stats,selectedEdition,md,selectedEdition,selectedWeek);
 // Site opening and a newly completed Sleeper week both opportunistically
 // capture genuine All-Time Highs, without requiring the Awards tab.
 captureAllTimeHighsOnSiteOpen().catch(()=>{});
 }catch(error){if(requestGeneration!==leagueHubRenderGeneration||currentView!==view)return;fullDailyReady=true;if(inquirerPreviewMode&&view==='daily'){
  const detail=String(error?.message||'Draft not ready'),isRunning=/generation (started|in progress)/i.test(detail);
  host.innerHTML='<div class="lh-card"><h3>'+esc('Private '+(inquirerPreviewRequestedWeek?'Week '+inquirerPreviewRequestedWeek+' ':'Inquirer ')+(isRunning?'preview is generating':'preview is not ready'))+'</h3><p>This is an unpublished, isolated Deploy Preview. Nothing here publishes an edition to the live site.</p><small>'+esc(detail)+'</small></div>';
  if(isRunning&&++inquirerPreviewPollAttempts<=80)setTimeout(()=>{if(currentView==='daily'&&document.getElementById('leagueHubContent')===host)render('daily')},15000);
 }else host.innerHTML='<div class="notice">League Hub intelligence is temporarily unavailable. Trade Finder, Value History, and Trade History are unaffected. <button type="button" class="secondary small" data-lh-view="'+esc(view==='career'?'managers':view)+'">Retry</button></div>'}if(preserveY!=null&&requestGeneration===leagueHubRenderGeneration)requestAnimationFrame(()=>{host.style.minHeight=priorMinHeight;window.scrollTo({top:preserveY,behavior:'auto'})})}
function wireSection(s){if(!s||s.dataset.lhWired==='1')return;s.dataset.lhWired='1';s.addEventListener('fll:open-inquirer',()=>{openInquirerFromShortcut().catch(error=>console.warn('inquirer-shortcut-unavailable',String(error?.message||error)))});s.addEventListener('click',e=>{if(e.target.closest('[data-lh-reporter-close]')){openReporterArchive='';render('daily');return}const ra=e.target.closest('[data-lh-reporter-archive]');if(ra){const id=String(ra.dataset.lhReporterArchive||'');openReporterArchive=openReporterArchive===id?'':id;if(openReporterArchive&&!reporterArchiveCache[id]){render('daily');const generation=inquirerNavigationGeneration;reporterArchive(id).then(()=>{if(inquirerNavigationCurrent(generation)&&openReporterArchive===id)render('daily')});}else render('daily');return}const art=e.target.closest('[data-lh-reporter-article-season]');if(art){loadArchivedEdition(art.dataset.lhReporterArticleSeason,art.dataset.lhReporterArticleWeek,art.dataset.lhReporterArticleTeam||'__league__');return}if(e.target.closest('[data-lh-inquirer-back]')){returnToLeagueHubHome();return}const jump=e.target.closest('[data-lh-inquirer-jump]');if(jump){const target=document.getElementById(jump.dataset.lhInquirerJump);if(target){const top=Math.max(0,window.scrollY+target.getBoundingClientRect().top-110);window.scrollTo({top,behavior:'smooth'})}return}const bt=e.target.closest('[data-lh-broadcast-toggle]');if(bt){const opening=!openBroadcastTeam;resetInquirerNavigation();if(opening)openBroadcastTeam=bt.dataset.lhBroadcastToggle;const generation=inquirerNavigationGeneration;render('daily').then(()=>{if(opening&&inquirerNavigationCurrent(generation))scrollToInquirerTop()});return}const btm=e.target.closest('[data-lh-broadcast-team]');if(btm){inquirerNavigationGeneration++;openBroadcastTeam=btm.dataset.lhBroadcastTeam;showWeeklyArticle(weeklyCache,true);return}const ba=e.target.closest('[data-lh-archive-season]');if(ba){loadArchivedEdition(ba.dataset.lhArchiveSeason,ba.dataset.lhArchiveWeek,'__league__','top');return}const tr=e.target.closest('[data-lh-trade]');if(tr){openSpecificTrade(tr.dataset.lhTrade);return}const ito=e.target.closest('[data-lh-inquirer-trade-options]');if(ito){openInquirerTradeChoice(ito.dataset.lhInquirerTradeOptions);return}const ith=e.target.closest('[data-lh-inquirer-trade-history]');if(ith){const id=ith.dataset.lhInquirerTradeHistory;closeInquirerTradeChoice();openSpecificTrade(id);return}const itv=e.target.closest('[data-lh-inquirer-trade-team-value]');if(itv){const id=itv.dataset.lhInquirerTradeTeamValue;closeInquirerTradeChoice();openValueHistoryTeam(id,false);return}const ipv=e.target.closest('[data-lh-inquirer-trade-player-value]');if(ipv){const id=ipv.dataset.lhInquirerTradePlayerValue;closeInquirerTradeChoice();openValueHistoryPlayer(id);return}const ip=e.target.closest('[data-lh-inquirer-player]');if(ip){openValueHistoryPlayer(ip.dataset.lhInquirerPlayer);return}if(e.target.closest('[data-lh-inquirer-trade-close]')||e.target.id==='lhInquirerTradeChoice'){closeInquirerTradeChoice();return}const it=e.target.closest('[data-lh-inquirer-team]');if(it){openInquirerTeamChoice(it.dataset.lhInquirerTeam,it.dataset.lhInquirerName||it.textContent);return}const iv=e.target.closest('[data-lh-inquirer-value]');if(iv){const id=iv.dataset.lhInquirerValue;closeInquirerTeamChoice();openValueHistoryTeam(id,false);return}const ir=e.target.closest('[data-lh-inquirer-report]');if(ir){const id=ir.dataset.lhInquirerReport;closeInquirerTeamChoice();openInquirerWeeklyTeamReport(id);return}if(e.target.closest('[data-lh-inquirer-close]')||e.target.id==='lhInquirerTeamChoice'){closeInquirerTeamChoice();return}const vt=e.target.closest('[data-lh-value-team]');if(vt){openValueHistoryTeam(vt.dataset.lhValueTeam,vt.dataset.lhValueComparison==='1');return}if(e.target.closest('[data-lh-loaded-roster]')){openLoadedRoster();return}if(e.target.closest('[data-lh-hall-all]')){hallExpanded=!hallExpanded;render('hall');return}const rk=e.target.closest('[data-lh-rankings]');if(rk){rankingAwardKey=rk.dataset.lhRankings;render('awards');return}if(e.target.closest('[data-lh-rankings-back]')){rankingAwardKey='';render('awards');return}if(e.target.closest('[data-lh-all-managers]')){selectedManagerId='';render('managers');return}if(e.target.closest('[data-lh-manager-spotlight]')){selectedManagerId='';render('managers').then(()=>requestAnimationFrame(()=>document.querySelector('#leagueHub .lh-spotlight')?.scrollIntoView({block:'start'})));return}const ah=e.target.closest('[data-lh-award-high]');if(ah){awardHighMode[ah.dataset.lhAwardHigh]=!awardHighMode[ah.dataset.lhAwardHigh];render('awards');return}if(e.target.closest('[data-lh-scoreboard-close]')||e.target.id==='lhScoringLeaderboard'){closeScoringLeaderboard();return}const sb=e.target.closest('[data-lh-scoreboard]');if(sb){openScoringLeaderboard(sb.dataset.lhScoreboard);return}const cr=e.target.closest('[data-lh-career-rank]');if(cr){render('career',cr.dataset.lhCareerRank).then(()=>requestAnimationFrame(()=>{const h=document.getElementById('leagueHubContent');if(h){const top=Math.max(0,window.scrollY+h.getBoundingClientRect().top-110);window.scrollTo({top,behavior:'auto'})}}));return}const v=e.target.closest('[data-lh-view]');if(v){resetInquirerNavigation();render(v.dataset.lhView);return}const mt=e.target.closest('[data-lh-manager-trades]');if(mt){openTradeHistory(mt.dataset.lhManagerTrades);return}const m=e.target.closest('[data-lh-manager]');if(m){render('managers',m.dataset.lhManager);return}if(e.target.closest('[data-lh-trades]'))openTradeHistory()});s.addEventListener('change',e=>{const daily=e.target.closest('[data-lh-daily-week]');if(daily){dailyWeekSelection=daily.value;resetInquirerNavigation();render('daily');return}const article=e.target.closest('[data-lh-broadcast-article]');if(article){inquirerNavigationGeneration++;openBroadcastTeam=article.value||'__league__';showWeeklyArticle(weeklyCache,true);return}const ay=e.target.closest('[data-lh-archive-year]');if(ay){const group=ay.closest('.lh-archive-filters'),y=Number(ay.value),weeks=(broadcastArchive||[]).filter(x=>Number(x.season)===y).map(x=>Number(x.week)).filter(Boolean).sort((a,b)=>b-a),team=group?.querySelector('[data-lh-archive-team]')?.value||openBroadcastTeam||'__league__';loadArchivedEdition(y,weeks[0]||1,team);return}const aw=e.target.closest('[data-lh-archive-week]');if(aw){const group=aw.closest('.lh-archive-filters'),y=Number(group?.querySelector('[data-lh-archive-year]')?.value||weeklyCache?.season),team=group?.querySelector('[data-lh-archive-team]')?.value||'__league__';loadArchivedEdition(y,Number(aw.value),team);return}const at=e.target.closest('[data-lh-archive-team]');if(at){const group=at.closest('.lh-archive-filters'),y=Number(group?.querySelector('[data-lh-archive-year]')?.value||weeklyCache?.season),wk=Number(group?.querySelector('[data-lh-archive-week]')?.value||weeklyCache?.week);loadArchivedEdition(y,wk,at.value||'__league__');return}const yf=e.target.closest('[data-lh-award-year]');if(!yf)return;const y=window.scrollY;awardYearFilters[yf.dataset.lhAwardYear]=yf.value;render('awards').then(()=>requestAnimationFrame(()=>window.scrollTo(0,y)))})}
async function refreshLeagueHubSharedDataIfVisible(){
 if(hubSharedVisibleRefreshPending||inquirerPreviewMode||document.hidden)return;
 const panel=document.getElementById('leagueHub');
 if(!panel||panel.hidden||!['hall','awards','daily'].includes(currentView)||currentView==='daily'&&openBroadcastTeam)return;
 hubSharedVisibleRefreshPending=true;
 const refreshView=currentView,refreshGeneration=leagueHubRenderGeneration;
 const valueToken=String(globalThis.state?.lastUpdate||'');
 const valuesChanged=currentView==='awards'&&!!valueToken&&valueToken!==lastHubAwardValueToken;
 try{
  const parts=currentView==='hall'?['trades']:currentView==='awards'?['trades','drafts','awards']:['trades','awards'];
  let changed=false;
  for(const part of parts){
   const before=part==='trades'?tradeCache:part==='drafts'?draftCache:weeklyAwardsCache;
   const previous=hubSharedSignature(before,part);
   const next=await hubSharedRead(part,{force:true}).catch(()=>null);
   if(next&&hubSharedSignature(next,part)!==previous)changed=true;
  }
  if((changed||valuesChanged)&&currentView===refreshView&&leagueHubRenderGeneration===refreshGeneration&&!panel.hidden){
   await render(refreshView);
   if(valuesChanged)lastHubAwardValueToken=valueToken;
  }
 }catch(error){console.warn('league-hub-visible-refresh-unavailable',String(error?.message||error))}
 finally{hubSharedVisibleRefreshPending=false}
}
function installLeagueHubSharedRefresh(){
 setInterval(refreshLeagueHubSharedDataIfVisible,HUB_SHARED_REFRESH_MS);
 window.addEventListener('focus',refreshLeagueHubSharedDataIfVisible);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshLeagueHubSharedDataIfVisible()});
 // Existing UPDATE writes state.lastUpdate and then the status text.
 // Observing only that status avoids polling or adding new writes to the
 // canonical value calculation; no scheduled high is certified in-browser.
 const status=document.getElementById('updateStatus');
 if(status&&typeof MutationObserver==='function'){
  const observer=new MutationObserver(()=>{
   const token=String(globalThis.state?.lastUpdate||'');
   if(currentView==='awards'&&token&&token!==lastHubAwardValueToken)
    refreshLeagueHubSharedDataIfVisible();
  });
  observer.observe(status,{childList:true,subtree:true,characterData:true});
 }
}
function install(){addStyles();const tabs=document.querySelector('.tabs'),main=document.querySelector('main');if(!tabs||!main){setTimeout(install,100);return}let s=document.getElementById('leagueHub');if(!s){s=document.createElement('section');s.id='leagueHub';s.className='tab';s.hidden=true;main.appendChild(s)}if(!s.querySelector('#leagueHubContent'))s.innerHTML='<div class="card"><div class="lh-head"><h2>Fleeced! League Hub</h2></div><div class="lh-nav"><button type="button" class="active" data-lh-view="daily">Fleeced Daily</button><button type="button" data-lh-view="awards">Awards</button><button type="button" data-lh-view="hall">Hall of Fleeced</button><button type="button" data-lh-view="managers">Managers</button></div><div id="leagueHubContent"><div class="empty">Open League Hub to load league intelligence.</div></div></div>';wireSection(s);let b=document.querySelector('.tabs button[data-tab="leagueHub"]');if(!b){b=document.createElement('button');b.type='button';b.dataset.tab='leagueHub';b.textContent='League Hub';tabs.appendChild(b)}if(b.dataset.lhWired!=='1'){b.dataset.lhWired='1';b.addEventListener('click',()=>{activate('leagueHub');if(currentView==='daily'&&(!inquirerPreviewMode||window.__inquirerPreviewOpened))resetInquirerNavigation();render(currentView)})}installed=true;installInquirerArchiveRefresh();installManagerRefresh();installLeagueHubSharedRefresh();if(inquirerPreviewMode&&!window.__inquirerPreviewOpened){openBroadcastTeam='__league__';b.click();window.__inquirerPreviewOpened=true}else if(b.classList.contains('active')&&!s.hidden)render(currentView)}
// Manager and Hall rankings depend on Hindsight's live evaluator value.
window.addEventListener('fll:valuation-refreshed',()=>{
 const panel=document.getElementById('leagueHub');
 if(!panel||panel.hidden||!['hall','managers','career','awards'].includes(currentView))return;
 render(currentView,selectedManagerId).catch(error=>console.warn('League Hub hindsight refresh failed',error));
});
function warmLeagueHub(){/* Load each section on demand; never trigger expensive background reports on page load. */}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{install();if(document.readyState==='complete')setTimeout(warmLeagueHub,800);else window.addEventListener('load',()=>setTimeout(warmLeagueHub,800),{once:true})},{once:true});else{install();if(document.readyState==='complete')setTimeout(warmLeagueHub,800);else window.addEventListener('load',()=>setTimeout(warmLeagueHub,800),{once:true})}
})();

