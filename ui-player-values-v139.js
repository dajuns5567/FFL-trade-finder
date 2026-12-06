(()=>{
'use strict';
let mode='ALL',posFilter='ALL';
const normText=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tv=()=>window.tradeValueNormalizationV139||window.tradeValueNormalizationV130||{};
const fmt=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:0});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function ensurePlayerValuesStyles(){if(document.getElementById('pvFleecedStyles'))return;const st=document.createElement('style');st.id='pvFleecedStyles';st.textContent=`
#rankings #playerValueFilter button:not(.secondary),#rankings #playerPositionFilter button:not(.secondary){color:#e4b53f!important;background:color-mix(in srgb,#e4b53f 15%,var(--card))!important;border-color:color-mix(in srgb,#e4b53f 55%,var(--line))!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,#e4b53f 24%,transparent)!important}
#rankings #playerValueFilter button:not(.secondary):hover,#rankings #playerPositionFilter button:not(.secondary):hover{background:color-mix(in srgb,#e4b53f 19%,var(--card))!important;border-color:#e4b53f!important}
#rankings .pv-history-link{appearance:none;border:0;background:transparent;padding:0;margin:0;color:#f4f4f5;font:inherit;font-weight:inherit;cursor:pointer;text-align:left;display:block;width:100%;border-radius:8px}
#rankings .pv-history-link:hover,#rankings .pv-history-link:focus-visible{color:#e4b53f;text-decoration:none;outline:none}
#rankings .pv-history-link:hover .pv-history-name,#rankings .pv-history-link:focus-visible .pv-history-name{text-decoration:underline}
#rankings .pv-history-link:hover .pv-history-meta,#rankings .pv-history-link:focus-visible .pv-history-meta{color:#f2c75d}
#rankings .pv-history-name{display:inline-flex;align-items:center;gap:6px}
#rankings .pv-history-cue{font-size:10px;color:#e4b53f;font-weight:900;letter-spacing:.04em;text-transform:uppercase}
#rankings .pv-history-meta{display:block;margin-top:2px;color:inherit}
`;document.head.appendChild(st)}

function rosterOwner(id){return state.allAssets.find(x=>x.type==='player'&&String(x.id)===String(id))?.owner??null}
function globalPlayerRows(q){const n=normText(q);if(!n)return[];return Object.entries(state.players||{}).filter(([id,p])=>p?.fantasy_positions?.length&&normText(playerName(id)).includes(n)).map(([id])=>({id,owner:rosterOwner(id)})).filter(x=>x.owner!=null).sort((a,b)=>Number(tv().playerValue?.({type:'player',id:b.id})||0)-Number(tv().playerValue?.({type:'player',id:a.id})||0)).slice(0,20)}
function ensureGlobalEvalSearch(side){const sel=document.getElementById('eval'+side);if(!sel||document.getElementById('evalGlobalSearch'+side))return;const wrap=document.createElement('div');wrap.innerHTML=`<label>Search any league player</label><input id="evalGlobalSearch${side}" type="search" placeholder="Search any player before choosing a team…" autocomplete="off"><div id="evalGlobalResults${side}" class="tiny" style="margin:6px 0 10px"></div>`;sel.parentNode.insertBefore(wrap,sel);const input=wrap.querySelector('input'),results=wrap.querySelector(`#evalGlobalResults${side}`);input.addEventListener('input',()=>{results.innerHTML=globalPlayerRows(input.value).map(r=>`<button type="button" class="secondary small" data-pid="${r.id}" data-owner="${r.owner}" style="margin:2px">${esc(playerName(r.id))} • ${esc(teamName(r.owner))}</button>`).join('')});results.addEventListener('click',e=>{const b=e.target.closest('button[data-pid]');if(!b)return;sel.value=String(b.dataset.owner);sel.dispatchEvent(new Event('change',{bubbles:true}));setTimeout(()=>{const asset=state.allAssets.find(x=>x.type==='player'&&String(x.id)===String(b.dataset.pid));if(asset){state['assets'+side]=[{...asset}];renderAssets(side);if(typeof window.renderEvalChooser==='function')window.renderEvalChooser(side)}},0);input.value=playerName(b.dataset.pid);results.innerHTML=''})}
function ensureFinderGlobalSearch(){const sel=document.getElementById('findTeam');if(!sel||document.getElementById('finderGlobalSearch'))return;const wrap=document.createElement('div');wrap.innerHTML='<label>Search any league player</label><input id="finderGlobalSearch" type="search" placeholder="Search any player…" autocomplete="off"><div id="finderGlobalResults" class="tiny" style="margin:6px 0"></div>';sel.parentNode.insertBefore(wrap,sel);const input=wrap.querySelector('input'),results=wrap.querySelector('#finderGlobalResults');input.addEventListener('input',()=>{results.innerHTML=globalPlayerRows(input.value).map(r=>`<button type="button" class="secondary small" data-pid="${r.id}" data-owner="${r.owner}" style="margin:2px">${esc(playerName(r.id))} • ${esc(teamName(r.owner))}</button>`).join('')});results.addEventListener('click',e=>{const b=e.target.closest('button[data-pid]');if(!b)return;sel.value=String(b.dataset.owner);sel.dispatchEvent(new Event('change',{bubbles:true}));setTimeout(()=>{const box=[...document.querySelectorAll('.shopCheck')].find(c=>String(c._asset?.id)===String(b.dataset.pid));if(box){box.checked=true;box.scrollIntoView({block:'center'})}},0);input.value=playerName(b.dataset.pid);results.innerHTML=''})}
function historyLabel(id){
 const isIdp=groupPos({type:'player',id})==='IDP';
 if(isIdp&&typeof window.idpScoringAudit==='function'){
  const a=window.idpScoringAudit(id);
  if(!a||!a.qualifyingSeasons){
    const z=rankedPlayers().find(row=>String(row?.x?.id)===String(id));
    if(z?.production?.idpUnverifiedNoConsensusFallbackV73===true)
      return'No qualifying Sleeper IDP production or confirmed dynasty source • conservative model-scoring floor '+z.production.idpEffectiveFallbackScoringV73+' (no unverified production credit)';
    return'No qualifying imported Sleeper scoring history';
  }
  const current=(a.seasons||[]).find(x=>x.currentSeason&&Number(x.games)>0);
  const recorded=current&&Number.isFinite(Number(current.ppg))?
   Number(current.ppg).toFixed(1)+' league-scored '+current.season+' PPG ('+current.games+' qualifying games) • ':'';
  // Actual three-calendar-season PPG is a games-weighted aggregate of verified
  // Sleeper regular-season points, NOT the valuation model's weighted PPG.
  // Use the three most recent calendar years in the import plan (2024–2026
  // during 2026). Do not count older 2023 evidence in this display.
  const seasons=(a.seasons||[]).filter(x=>Number.isFinite(Number(x.season)));
  const latest=Math.max(Number(state.sleeperHistory?.currentSeason)||0,...seasons.map(x=>Number(x.season)));
  const recent=seasons.filter(x=>Number(x.season)>=latest-2&&Number(x.season)<=latest&&Number(x.games)>0&&Number.isFinite(Number(x.ppg)));
  const totalGames=recent.reduce((sum,x)=>sum+Number(x.games),0);
  const totalPoints=recent.reduce((sum,x)=>sum+(x.points!=null&&Number.isFinite(Number(x.points))?Number(x.points):Number(x.ppg)*Number(x.games)),0);
  const actual3yr=totalGames>0?(totalPoints/totalGames).toFixed(1)+' actual '+(latest-2)+'–'+latest+' PPG ('+totalGames+' games) • ':'';
  // a.ppg is an evidence-weighted model input, not actual observed PPG.
  return recorded+actual3yr+Number(a.ppg||0).toFixed(1)+' valuation-weighted PPG • '+
   a.qualifyingSeasons+' qualifying season'+(a.qualifyingSeasons===1?'':'s')+
   ' • confidence '+(Number(a.confidence||0)*100).toFixed(0)+'% • scoring component '+a.productionValue;
 }
 if(!isIdp&&typeof window.offenseScoringAudit==='function'){
  if(!state.sleeperHistory?.complete)return'Sleeper PPR scoring history unavailable on latest refresh';
  const a=window.offenseScoringAudit(id);
  if(!a||!a.qualifyingSeasons)return'No qualifying imported Sleeper PPR scoring history';
  return `${a.ppg.toFixed(1)} PPR PPG • ${a.qualifyingSeasons} qualifying season${a.qualifyingSeasons===1?'':'s'} • confidence ${(a.confidence*100).toFixed(0)}% • scoring component ${a.productionValue??'n/a'}`;
 }
 const rs=rawScore(id);if(!rs.seasons)return'No qualifying 8+ game season in the production window';
 return `${rs.ppg.toFixed(1)} PPG • ${rs.seasons} qualifying season${rs.seasons===1?'':'s'} • confidence ${(rs.confidence*100).toFixed(0)}%`;
}
const identityName=s=>normText(s);
let identityPlayers=null,identityCounts=null;
function idpIdentityLabel(id){
 const p=state.players?.[String(id)]||{};
 if(groupPos({type:'player',id})!=='IDP')return'';
 if(identityPlayers!==state.players){
  identityPlayers=state.players;
  identityCounts=new Map();
  for(const player of Object.values(state.players||{})){
   const name=identityName(player.full_name||[player.first_name,player.last_name].filter(Boolean).join(' '));
   if(name)identityCounts.set(name,(identityCounts.get(name)||0)+1);
  }
 }
 const name=identityName(playerName(id));
 if((identityCounts?.get(name)||0)<2)return'';
 const role=String(p.position||(p.fantasy_positions||[])[0]||'IDP').toUpperCase();
 return ' • Sleeper ID '+String(id)+' • '+role+(p.active===false?' • Inactive':'');
}
function rankedPlayers(){return ensureMaster?.()||[]}
function positionalRanks(ranked){const counts={};const map=new Map();for(const z of ranked){const p=groupPos(z.x);counts[p]=(counts[p]||0)+1;map.set(String(z.x.id),counts[p])}return map}
function playerRow(z,posRanks){const x=z.x,m=playerRankValue(x),p=state.players?.[x.id]||{},team=p.team||'FA',g=groupPos(x),v=Number(tv().playerValue?.(x)||0),pr=posRanks.get(String(x.id))||0;return `<div class="asset valueRow19" data-player-id="${esc(x.id)}" data-name="${normText(playerName(x.id))}"><div><button type="button" class="pv-history-link" data-pv-history="${esc(String(x.id))}" aria-label="Open ${esc(playerName(x.id))} value history"><span class="pv-history-name"><b>${m.rank}. ${esc(playerName(x.id))}</b><span class="pv-history-cue">View history ↗</span></span><small class="pv-history-meta">${g} • ${esc(team)} • CV ${m.consensus??'fallback'} • TV ${m.value} • Value ${fmt(v)} • overall #${m.rank} • ${g} #${pr}${esc(idpIdentityLabel(x.id))}</small></button><small class="muted">${historyLabel(x.id)}</small></div></div>`}
function pickRows(q){const picks=(state.allAssets||[]).filter(x=>x?.type==='pick').map(a=>({a,source:Number(tv().sourceValue?.(a)||0),value:Number(tv().pickValue?.(a)||0),ctx:tv().pickContext?.(a)||{}})).filter(r=>!q||normText(`${r.a.name||''} ${r.a.season} r${r.a.round} ${r.ctx.originalTeam||''} ${r.ctx.currentOwnerTeam||''}`).includes(q)).sort((x,y)=>y.value-x.value||Number(x.a.season)-Number(y.a.season)||Number(x.a.round)-Number(y.a.round)||Number(x.ctx.projectedSlot||16)-Number(y.ctx.projectedSlot||16));return picks.map((r,i)=>{const a=r.a,c=r.ctx,slot=Math.max(1,Math.min(32,Math.round(Number(c.projectedSlot)||16)));return `<div class="asset"><div><b>${i+1}. ${esc(a.name||`${a.season} R${a.round}`)}</b><br><small>${a.season} R${a.round} • projected ${a.round}.${String(slot).padStart(2,'0')} • Value ${fmt(r.value)}</small><br><small class="muted">Original: ${esc(c.originalTeam||teamName(a.original_owner))} • Current owner: ${esc(c.currentOwnerTeam||teamName(a.owner))}</small></div></div>`}).join('')||'<div class="empty">No matching draft picks.</div>'}
function setMode(next){mode=next;if(mode!=='OFFENSE')posFilter='ALL';renderAllValues()}
function controls(){return `<div id="playerValueFilter" style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px">${[['ALL','All'],['OFFENSE','Offense'],['DEFENSE','Defense'],['ROOKIES','Rookies'],['DRAFT','Draft Picks']].map(([v,l])=>`<button type="button" class="${mode===v?'':'secondary '}small" data-value-filter="${v}">${l}</button>`).join('')}</div><div id="playerPositionFilter" style="${mode==='OFFENSE'?'display:flex':'display:none'};gap:8px;flex-wrap:wrap;margin:-4px 0 12px">${[['ALL','All Offense'],['QB','QB'],['RB','RB'],['WR','WR'],['TE','TE']].map(([v,l])=>`<button type="button" class="${posFilter===v?'':'secondary '}small" data-pos-filter="${v}">${l}</button>`).join('')}</div>`}
function ensureAllValues(){ensurePlayerValuesStyles();const sec=document.getElementById('rankings');if(!sec)return;document.title='FFL Trade Market';const tab=document.querySelector('.tabs button[data-tab="rankings"]');if(tab)tab.textContent='Player Values';if(sec.querySelector('#playerValuesBody')){renderAllValues();return}sec.innerHTML=`<div class="card"><h2>Player Values</h2>${controls()}<input id="allValueSearch" type="search" placeholder="Search player values or draft picks…" style="margin-bottom:10px"><div id="playerValuesBody"></div></div>`;sec.querySelector('#playerValueFilter')?.addEventListener('click',e=>{const b=e.target.closest('button[data-value-filter]');if(b)setMode(b.dataset.valueFilter)});sec.querySelector('#playerPositionFilter')?.addEventListener('click',e=>{const b=e.target.closest('button[data-pos-filter]');if(b){posFilter=b.dataset.posFilter;renderAllValues()}});sec.querySelector('#allValueSearch')?.addEventListener('input',renderAllValues);renderAllValues()}
function renderAllValues(){const section=document.getElementById('rankings'),body=document.getElementById('playerValuesBody');if(!section||section.hidden||!body)return;const q=normText(document.getElementById('allValueSearch')?.value||'');if(mode==='DRAFT'){body.innerHTML=`<div><h3>Draft Picks</h3>${pickRows(q)}</div>`;refreshControls();return}const ranked=rankedPlayers(),posRanks=positionalRanks(ranked);let rows=ranked.filter(z=>{const g=groupPos(z.x),isIdp=g==='IDP',p=state.players?.[String(z.x.id)]||{};if(q&&!normText(playerName(z.x.id)).includes(q))return false;if(mode==='OFFENSE'&&(isIdp||(posFilter!=='ALL'&&g!==posFilter)))return false;if(mode==='DEFENSE'&&!isIdp)return false;if(mode==='ROOKIES'&&Number(p.years_exp)!==0)return false;return true});if(mode==='ALL'){const off=rows.filter(z=>groupPos(z.x)!=='IDP'),def=rows.filter(z=>groupPos(z.x)==='IDP');body.innerHTML=`<div class="grid"><div><h3>Offense</h3>${off.map(z=>playerRow(z,posRanks)).join('')||'<div class="empty">No matching offensive players.</div>'}</div><div><h3>Defense</h3>${def.map(z=>playerRow(z,posRanks)).join('')||'<div class="empty">No matching IDPs.</div>'}</div></div>`}else{const title=mode==='OFFENSE'?(posFilter==='ALL'?'Offense':posFilter):mode==='DEFENSE'?'Defense':'Rookies';body.innerHTML=`<div><h3>${title}</h3>${rows.map(z=>playerRow(z,posRanks)).join('')||'<div class="empty">No matching players.</div>'}</div>`}refreshControls()}
function refreshControls(){const top=document.getElementById('playerValueFilter');top?.querySelectorAll('button[data-value-filter]').forEach(b=>b.classList.toggle('secondary',b.dataset.valueFilter!==mode));const pf=document.getElementById('playerPositionFilter');if(pf){pf.style.display=mode==='OFFENSE'?'flex':'none';pf.querySelectorAll('button[data-pos-filter]').forEach(b=>b.classList.toggle('secondary',b.dataset.posFilter!==posFilter))}}
function patchUI(){ensureGlobalEvalSearch('A');ensureGlobalEvalSearch('B');ensureFinderGlobalSearch();if(document.getElementById('rankings'))ensureAllValues()}
const prevRenderAll=renderAll;renderAll=function(){prevRenderAll();setTimeout(patchUI,0)};
document.addEventListener('click',e=>{const history=e.target.closest('[data-pv-history]');if(history){e.preventDefault();window.valueHistoryV331?.openPlayer?.(history.dataset.pvHistory);return}if(e.target.closest('.tabs button[data-tab="rankings"]'))setTimeout(ensureAllValues,0)});
setTimeout(patchUI,0);
// Player Values is the displayed authority for the same canonical currency
// consumed by Finder/Evaluator, live Market and Trade History hindsight.
// Refresh an already-mounted tab after the shared model commits; never
// overwrite search/filter state or historical records.
window.addEventListener('fll:canonical-values-ready',()=>{
  if(document.getElementById('playerValuesBody'))renderAllValues();
});
window.addEventListener('fll:valuation-refreshed',()=>{
  if(document.getElementById('playerValuesBody'))renderAllValues();
});
function homeTopPlayers(limit=10){
  const ranked=rankedPlayers(),posRanks=positionalRanks(ranked);
  return ranked
    .filter(z=>z?.x?.type==='player')
    .map(z=>{
      const x=z.x,m=playerRankValue(x),p=state.players?.[String(x.id)]||{},g=groupPos(x);
      const v=Number(tv().playerValue?.(x)||0),pr=posRanks.get(String(x.id))||0;
      return{
        id:String(x.id),
        name:playerName(x.id),
        rank:Number(m.rank)||99999,
        pos:g,
        team:String(p.team||'FA').toUpperCase(),
        value:v,
        posRank:pr,
        consensus:m.consensus??'fallback',
        tradeValue:m.value
      };
    })
    .sort((a,b)=>a.rank-b.rank)
    .slice(0,Math.max(1,Number(limit)||10));
}
window.playerValuesV139={ensureAllValues,renderAllValues,homeTopPlayers};
})();
