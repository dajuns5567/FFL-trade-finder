(()=>{
const priorLoadCore22=typeof loadCore==='function'?loadCore:null;
const SNAPSHOT_URL='/sleeper-data/offense-history.json';
const OFFENSE_POS22=new Set(['QB','RB','WR','TE']);
const IDP_POS22=new Set(['DL','DE','DT','NT','EDGE','LB','ILB','MLB','OLB','DB','CB','S','SS','FS','IDP']);

const num22=v=>{const n=Number(v);return Number.isFinite(n)?n:null};
function games22(row){for(const k of ['gp','gms_active','games_played','games','gms']){const n=num22(row?.[k]);if(n!=null&&n>=0)return n}return 0}
function usableSeason22(data){
  let players=0,withGames=0,withPpr=0;
  for(const [id,row] of Object.entries(data||{})){
    const ps=state.players?.[id]?.fantasy_positions||[];
    if(!ps.some(p=>OFFENSE_POS22.has(String(p).toUpperCase())))continue;
    players++;
    if(games22(row)>0)withGames++;
    if(num22(row?.pts_ppr)!=null)withPpr++;
  }
  return players>75&&withGames>50&&withPpr>50;
}
function usableCurrentSeason22(data){
  const rows=Object.values(data||{});
  return rows.length>0&&rows.some(row=>games22(row)>0);
}
function clearValueCaches22(){
  try{masterRankCache=null}catch(e){}
  try{valueCache.clear()}catch(e){}
  try{fitCache.clear()}catch(e){}
  try{stageCache.clear()}catch(e){}
}
function scoringPlayer22(id){
  const ps=state.players?.[id]?.fantasy_positions||[],isOffense=ps.some(p=>OFFENSE_POS22.has(String(p).toUpperCase())),isIdp=ps.some(p=>IDP_POS22.has(String(p).toUpperCase()))||groupPos({type:'player',id})==='IDP';
  return isOffense||isIdp;
}
function authoritativeSeason22(rows){
  const yr={};
  for(const [id,row] of Object.entries(rows||{})){if(scoringPlayer22(id))yr[id]={...row};}
  return yr;
}
function mergeScoringHistory22(stats,currentSeason,qualifiedCurrentStats){
  const merged={...(state.stats||{})},current=String(currentSeason||'');
  if(current){
    // Current-season valuation data is authoritative: rebuild it only from
    // the importer's qualified sample so stale Week-1 rows cannot survive.
    merged[current]=authoritativeSeason22(qualifiedCurrentStats||{});
  }
  for(const [year,rows] of Object.entries(stats||{})){
    if(String(year)===current)continue;
    // The qualified importer snapshot is authoritative. Rebuilding prevents excluded
    // seasons, extra games, or stale stat keys from surviving the qualification gate.
    merged[year]=authoritativeSeason22(rows||{});
  }
  state.stats=merged;
}
async function fetchImportedHistory22(){
  const r=await fetch(`${SNAPSHOT_URL}?ts=${Date.now()}`,{cache:'no-store',headers:{accept:'application/json'}});
  if(!r.ok)throw Error(`Sleeper importer snapshot ${r.status}`);
  return r.json();
}
async function hydrateImportedOffense22(prefetched=null){
  const j=prefetched?await prefetched:await fetchImportedHistory22();
  if(!j?.ok||j?.source!=='Sleeper importer snapshot'||!j?.complete||!j?.weightPlan?.yearWeights||!j?.stats)throw Error('Sleeper importer compact artifact failed validation');
  const years=Object.keys(j.weightPlan.yearWeights).map(Number).filter(Number.isFinite),available=(j.availableYears||[]).map(Number),currentSeason=Number(j.currentSeason),inSeason=j.weightPlan?.mode==='in-season';
  if(years.length<3||available.length!==years.length||!years.every(y=>y===currentSeason&&inSeason?usableCurrentSeason22(j.qualifiedCurrentStats):usableSeason22(j.stats?.[y])))throw Error('Sleeper importer compact artifact is incomplete for scoring history');
  if(inSeason&&(j.currentSeasonQualification?.finalGamesOnly!==true||j.currentSeasonQualification?.fullWeekValuationGate!==true))throw Error('Current-season scoring artifact is missing the final-game/full-week valuation gate');
  mergeScoringHistory22(j.stats,currentSeason,j.qualifiedCurrentStats||{});
  state.sleeperHistory={
    generatedAt:j.generatedAt,
    currentSeason:Number(j.currentSeason),
    completedWeek:Number(j.completedWeek)||0,
    weightPlan:j.weightPlan,
    chain:[],
    requiredYears:years,
    availableYears:available,
    pprDiagnostics:j.seasonDiagnostics||null,
    seasonFetchSource:Object.fromEntries(available.map(y=>[y,'verified-importer-compact-snapshot'])),
    seasonErrors:{},
    complete:true,
    partial:false,
    fallback:false,
    direct:false,
    imported:true,
    source:'Sleeper importer compact snapshot',
    qualifyingHistoricalSeasonMinimumGames:Number(j.qualifyingHistoricalSeasonMinimumGames)||8,
    currentSeasonQualification:j.currentSeasonQualification||null,
    idpProductionEvidence:j.idpProductionEvidence||null,
    pprMethod:j.pprMethod||null
  };
  clearValueCaches22();
  return j;
}
window.refreshImportedOffenseHistory=hydrateImportedOffense22;

if(priorLoadCore22){
  loadCore=async function(){
    // Download in parallel with core; apply only after player metadata and
    // qualified production are ready. A failed download retains the old fallback.
    const pending=fetchImportedHistory22().then(value=>({value}),error=>({error}));
    await priorLoadCore22();
    try{
      const result=await pending;
      if(result.error)throw result.error;
      await hydrateImportedOffense22(Promise.resolve(result.value));
      if(typeof renderAll==='function')renderAll();
    }catch(e){
      console.error('Verified Sleeper offensive importer snapshot could not be applied.',e);
      state.sleeperHistory={...(state.sleeperHistory||{}),complete:false,partial:false,imported:false,error:String(e?.message||e)};
    }
  };
}
})();
