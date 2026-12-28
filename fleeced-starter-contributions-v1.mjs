// Read-only historical metric kernel. Input uses Sleeper matchup records.
// The caller must independently certify completed championship/regular games.
// This module neither fetches history nor infers franchise continuity.
const own=(o,k)=>Object.hasOwn(o,k);
const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
const rid=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0?String(v):typeof v==='string'&&/^[1-9][0-9]{0,7}$/.test(v)?v:null;
const weekOk=w=>Number.isInteger(w)&&w>=1&&w<=18;
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e6;
const key=(w,r)=>`${w}:${r}`;
const add=(a,b)=>a+b;
function fail(reason){throw new TypeError(reason)}
export function summarizeStarterContributions(input){
 const {leagueId,season,sourceRevision,eligibleGames,weeks}=input||{};
 if(!token(leagueId)||!Number.isInteger(season)||season<2000||season>2100||!token(sourceRevision))fail('invalid source identity');
 if(!Array.isArray(eligibleGames)||eligibleGames.length>1152||!Array.isArray(weeks)||weeks.length>18)fail('invalid bounded inputs');
 const expected=new Map(),raw=new Map(),seenWeeks=new Set();
 for(const g of eligibleGames){
  const rosterId=rid(g?.roster_id);
  if(!rosterId||!weekOk(g.week)||g.completed!==true||!['regular','championship'].includes(g.phase))fail('eligible games require verified completion and classification');
  const k=key(g.week,rosterId);if(expected.has(k))fail('duplicate eligible game');
  expected.set(k,{week:g.week,rosterId,phase:g.phase});
 }
 for(const w of weeks){
  if(!weekOk(w?.week)||seenWeeks.has(w.week)||!Array.isArray(w.matchups)||w.matchups.length>64)fail('invalid or duplicate matchup week');
  seenWeeks.add(w.week);
  for(const m of w.matchups){
   const rosterId=rid(m?.roster_id);if(!rosterId)fail('invalid matchup roster');
   const k=key(w.week,rosterId);if(!expected.has(k))continue;
   if(raw.has(k))fail('duplicate eligible matchup');raw.set(k,m);
  }
 }
 const teams=new Map(),games=[],playerWeekOwners=new Map();
 for(const [k,g] of expected){
  const m=raw.get(k),t=teams.get(g.rosterId)||{rosterId:g.rosterId,expectedGames:0,knownLineups:0,completePointGames:0,officialPointsGames:0,officialPoints:0,players:new Map()};
  teams.set(g.rosterId,t);t.expectedGames++;
  const official=finite(m?.points)?m.points:null;
  if(official!==null){t.officialPointsGames++;t.officialPoints+=official;}
  const base={...g,officialPoints:official,starterPoints:null,officialMinusStarter:null,starts:null,missingScores:null,emptySlots:null,players:[]};
  if(!m){games.push({...base,status:'missing-matchup'});continue;}
  if(!Array.isArray(m.starters)||!m.starters.length||m.starters.length>64){games.push({...base,status:'missing-lineup'});continue;}
  const slots=m.starters,ids=slots.filter(p=>p!=='0');
  if(ids.some(p=>!token(p))||new Set(ids).size!==ids.length){games.push({...base,status:'invalid-lineup'});continue;}
  for(const playerId of ids){const pk=key(g.week,playerId);if(playerWeekOwners.has(pk))fail('same player started for multiple eligible rosters in one week');playerWeekOwners.set(pk,g.rosterId);}
  t.knownLineups++;
  const scores=m.players_points&&typeof m.players_points==='object'&&!Array.isArray(m.players_points)?m.players_points:null;
  const players=ids.map(playerId=>({playerId,points:scores&&own(scores,playerId)&&finite(scores[playerId])?scores[playerId]:null}));
  for(const p of players){
   const x=t.players.get(p.playerId)||{playerId:p.playerId,starts:0,scoredStarts:0,total:0};
   x.starts++;if(p.points!==null){x.scoredStarts++;x.total+=p.points;}t.players.set(p.playerId,x);
  }
  const known=players.filter(p=>p.points!==null),missingScores=players.length-known.length;
  const starterPoints=missingScores===0?known.map(p=>p.points).reduce(add,0):null;
  if(starterPoints!==null)t.completePointGames++;
  games.push({...base,status:missingScores?'missing-player-scores':'complete',starterPoints,officialMinusStarter:official!==null&&starterPoints!==null?official-starterPoints:null,starts:ids.length,emptySlots:slots.length-ids.length,missingScores,players});
 }
 const summaries=[...teams.values()].map(t=>{
  const players=[...t.players.values()].map(p=>({playerId:p.playerId,starts:p.starts,scoredStarts:p.scoredStarts,missingScores:p.starts-p.scoredStarts,recordedPoints:p.scoredStarts?p.total:null,pointsPerScoredStart:p.scoredStarts?p.total/p.scoredStarts:null})).sort((a,b)=>(b.recordedPoints??-Infinity)-(a.recordedPoints??-Infinity)||a.playerId.localeCompare(b.playerId));
  const {players:unused,officialPoints,...rest}=t;
  return {...rest,officialPoints:t.officialPointsGames?officialPoints:null,completeWithinSelection:t.completePointGames===t.expectedGames,players};
 }).sort((a,b)=>Number(a.rosterId)-Number(b.rosterId));
 return {schema:1,leagueId,season,sourceRevision,scope:'caller-certified eligible games only',fullSeasonVerified:false,teams:summaries,games:games.sort((a,b)=>a.week-b.week||Number(a.rosterId)-Number(b.rosterId))};
}
