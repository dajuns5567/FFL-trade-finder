(()=>{
const priorLoadCore90=loadCore;
const priorTradeScore90=tradeScore;
const priorExplainTrade90=explainTrade;
const CACHE_KEY='ffl_team_projection_v90';
const ctx={status:'uninitialized',sourceDate:null,fetchedAt:null,hash:null,changed:null,selectedWeek:null,teams:new Map(),error:null,usingFallback:false};
function norm90(s){return String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function parsePct90(v){const n=parseFloat(String(v??'').replace('%','').replace(',',''));return Number.isFinite(n)?n/100:null}
function parseNum90(v){const n=parseFloat(String(v??'').replace(/,/g,''));return Number.isFinite(n)?n:null}
function csvRows90(text){const rows=[];let row=[],cell='',q=false;for(let i=0;i<text.length;i++){const c=text[i],n=text[i+1];if(q){if(c==='"'&&n==='"'){cell+='"';i++}else if(c==='"')q=false;else cell+=c}else if(c==='"')q=true;else if(c===','){row.push(cell);cell=''}else if(c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell=''}else cell+=c}if(cell.length||row.length){row.push(cell.replace(/\r$/,''));rows.push(row)}return rows}
function hash90(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')}
function phase90(z){if(!z)return'Unknown';if(z.playoff>=.70||z.title>=.05||z.rank<=6)return'Contender';if(z.playoff>=.45||z.rank<=16)return'Competitive';if(z.playoff>=.25||z.rank<=24)return'Retooling';if(z.playoff>=.12||z.rank<=28)return'Purgatory';return'Rebuilding'}
function parseProjection90(text){const rows=csvRows90(text);const flat=rows.flat().join(' | '),dm=flat.match(/Data as of\s+([^|]+)/i),wm=flat.match(/Selected week\s*\|?\s*(\d{1,2})/i);let header=-1;
 for(let i=0;i<rows.length;i++){const r=rows[i].map(x=>String(x).trim());if(r[0]==='Team'&&r[1]==='Rank'&&r[2]==='Conf'&&r[3]==='Division'&&r[4]==='Exp Points'&&r[5]==='Exp Wins'&&r[6]==='Playoff %'&&r[7]==='Title %'){header=i;break}}
 if(header<0)throw Error('Projection schema changed: expected Power Rankings headers were not found. User review required.');
 const teams=[];for(let i=header+1;i<rows.length&&teams.length<32;i++){const r=rows[i];if(!String(r[0]||'').trim())break;const rank=parseNum90(r[1]),pts=parseNum90(r[4]),wins=parseNum90(r[5]),playoff=parsePct90(r[6]),title=parsePct90(r[7]);if(!rank||rank<1||rank>32||pts==null||wins==null||playoff==null||title==null)throw Error(`Projection schema/data invalid at row for ${String(r[0]||'unknown team')}. User review required.`);teams.push({name:String(r[0]).trim(),rank,conf:String(r[2]||'').trim(),division:String(r[3]||'').trim(),expPoints:pts,expWins:wins,playoff,title})}
 if(teams.length!==32)throw Error(`Projection source returned ${teams.length}/32 teams. User review required.`);
 if(!dm)throw Error('Projection source is missing the Data as of marker. User review required.');
 return{sourceDate:String(dm[1]).trim(),selectedWeek:wm?Number(wm[1]):null,teams};
}
function mapTeams90(parsed){const site=new Map((state.teams||[]).map(t=>[norm90(t.name),Number(t.id)])),out=new Map(),missing=[];for(const z of parsed.teams){const id=site.get(norm90(z.name));if(!id)missing.push(z.name);else out.set(id,{...z,phase:phase90(z)})}if(out.size!==32)throw Error(`Projection team mapping incomplete (${out.size}/32). Missing: ${missing.join(', ')}. User review required.`);return out}
function cacheSave90(raw){try{localStorage.setItem(CACHE_KEY,JSON.stringify(raw))}catch(_){}}
function cacheRead90(){try{return JSON.parse(localStorage.getItem(CACHE_KEY)||'null')}catch(_){return null}}
function ensureHealth90(){let el=document.getElementById('teamProjectionHealth90');if(el)return el;const status=document.getElementById('updateStatus');if(!status)return null;el=document.createElement('div');el.id='teamProjectionHealth90';el.className='tiny muted';el.style.marginTop='6px';status.insertAdjacentElement('afterend',el);return el}
function renderHealth90(){const el=ensureHealth90();if(!el)return;if(ctx.status==='ready'){const src=ctx.sourceDate?`source data ${ctx.sourceDate}`:'source date unavailable',chg=ctx.changed===true?' • changed since prior snapshot':ctx.changed===false?' • unchanged since prior snapshot':'';el.innerHTML=`Team projection feed: <b>ready</b> • ${esc(src)} • fetched ${esc(new Date(ctx.fetchedAt).toLocaleString())}${esc(chg)}`;el.style.color=''}else{el.innerHTML=`Team projection feed: <b>${esc(ctx.status)}</b>${ctx.error?` • ${esc(ctx.error)}`:''}${ctx.usingFallback?' • last valid snapshot retained':''}`;el.style.color=ctx.status==='error'?'#b91c1c':''}}
// One shared download per core load; each mapper retains its own validation.
async function downloadProjection90(){
 const r=await fetch('/.netlify/functions/team-context-v90',{cache:'no-store'});
 if(!r.ok)throw Error(`projection snapshot request ${r.status}`);
 return {text:await r.text(),fetchedAt:r.headers.get('x-ffl-fetched-at')||new Date().toISOString()};
}
window.downloadTeamProjection90=downloadProjection90;
async function refreshTeamContext90(prefetched=null){ctx.status='loading';ctx.error=null;ctx.usingFallback=false;renderHealth90();const prior=cacheRead90();try{const {text,fetchedAt}=prefetched?await prefetched:await downloadProjection90(),parsed=parseProjection90(text),mapped=mapTeams90(parsed),hash=hash90(text);ctx.status='ready';ctx.sourceDate=parsed.sourceDate;ctx.selectedWeek=parsed.selectedWeek;ctx.fetchedAt=fetchedAt;ctx.hash=hash;ctx.changed=prior?.hash?prior.hash!==hash:null;ctx.teams=mapped;ctx.error=null;cacheSave90({hash,sourceDate:ctx.sourceDate,fetchedAt,selectedWeek:ctx.selectedWeek,teams:[...mapped.entries()]});}
 catch(e){ctx.status='error';ctx.error=String(e?.message||e);if(prior?.teams?.length===32){ctx.teams=new Map(prior.teams);ctx.sourceDate=prior.sourceDate||null;ctx.fetchedAt=prior.fetchedAt||null;ctx.hash=prior.hash||null;ctx.selectedWeek=prior.selectedWeek||null;ctx.usingFallback=true}else ctx.teams=new Map();}
 window.teamContext90=ctx;renderHealth90();return ctx}
function teamOutlook90(teamId){return ctx.teams.get(Number(teamId))||null}
function stageDisplay90(teamId){const z=teamOutlook90(teamId);return z?{label:`${z.phase} • proj #${z.rank} • ${(z.playoff*100).toFixed(0)}% playoff`,score:100-z.rank}:teamStage(teamId)}
function isYoung90(x){if(!x||x.type!=='player')return false;const age=Number(state.players?.[x.id]?.age);return Number.isFinite(age)&&age<=24}
function isVet90(x){if(!x||x.type!=='player')return false;const age=Number(state.players?.[x.id]?.age);return Number.isFinite(age)&&age>=27}
function packageTraits90(xs){const a=Array.isArray(xs)?xs:[];return{picks:a.filter(x=>x.type==='pick').length,young:a.filter(isYoung90).length,vets:a.filter(isVet90).length}}
function tradeFit90(me,other,mode,give,recv){const z=teamOutlook90(other);if(!z)return 0;const g=packageTraits90(give),r=packageTraits90(recv);let adj=0;
 if(mode==='rebuild'){if(z.phase==='Contender')adj+=4;else if(z.phase==='Competitive')adj+=2;else if(z.phase==='Rebuilding')adj-=1.5;adj+=Math.min(2,g.vets*.8)+Math.min(2.5,r.picks*1.1+r.young*.7)}
 else if(mode==='contend'){if(z.phase==='Rebuilding')adj+=3.5;else if(z.phase==='Retooling'||z.phase==='Purgatory')adj+=2;else if(z.phase==='Contender')adj+=.5;adj+=Math.min(2,r.vets*.8)+Math.min(2,g.picks*.9+g.young*.5)}
 else{if(z.phase==='Contender')adj+=Math.min(1.5,g.vets*.6);if(z.phase==='Rebuilding')adj+=Math.min(1.5,g.picks*.7+g.young*.45);if(mode==='need')adj+=.5}
 return Math.max(-4,Math.min(8,adj))}
tradeScore=function(give,receive,a,b,mode='balanced'){const r=priorTradeScore90(give,receive,a,b,mode);if(arguments.length>=5){const adj=tradeFit90(a,b,mode,give,receive);r.finderScore=Math.max(1,Math.min(99,r.finderScore+adj));r.teamContextFit=adj;r.teamContextMode=mode}return r};
explainTrade=function(r,me,them,receive,give){const lines=priorExplainTrade90(r,me,them,receive,give),a=teamOutlook90(me),b=teamOutlook90(them);if(a||b){if(a)lines.push(`${teamName(me)} projection context: ${a.phase}, projected #${a.rank}, ${a.expWins.toFixed(1)} expected wins, ${(a.playoff*100).toFixed(1)}% playoff odds, ${(a.title*100).toFixed(1)}% title odds.`);if(b)lines.push(`${teamName(them)} projection context: ${b.phase}, projected #${b.rank}, ${b.expWins.toFixed(1)} expected wins, ${(b.playoff*100).toFixed(1)}% playoff odds, ${(b.title*100).toFixed(1)}% title odds.`);if(r?.teamContextMode==='rebuild')lines.push(`Because you selected Future-oriented, partner phase and package direction modestly favor teams more likely to value established production for youth or picks; this is a fit signal, not a requirement.`);if(r?.teamContextMode==='contend')lines.push(`Because you selected Win-now, partner phase and package direction modestly favor teams more likely to exchange current production for future assets; this is a fit signal, not a requirement.`);lines.push(`Projection context affects trade fit/rationale only and does not change any player value.`)}return lines};
window.teamContextOutlook90=teamOutlook90;window.teamContextStage90=stageDisplay90;window.teamContextTradeFit90=tradeFit90;window.refreshTeamContext90=refreshTeamContext90;
loadCore=async function(prefetched=null){const pending=prefetched||downloadProjection90().then(value=>({value}),error=>({error}));await priorLoadCore90();const result=await pending;await refreshTeamContext90(result.error?Promise.reject(result.error):Promise.resolve(result.value));if(typeof renderAll==='function')renderAll()};
setTimeout(renderHealth90,0);
})();
