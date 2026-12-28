import {franchiseProduction} from './fleeced-franchise-production-v1.mjs';
// Local read-only candidate delivery. No network, storage, or valuation side effects.
export function historicalSnapshot({seasons,credits,sourceRevision,mode}){
 if(typeof sourceRevision!=='string'||!sourceRevision||!['manager-only','expanded-candidate'].includes(mode))throw Error('Missing snapshot identity');
 const chain={2024:'1113982138841436160',2025:'1180251688940855296',2026:'1316867686394769408'};
 const seen=new Set(),coverage=[];
 for(const s of seasons){
  if(chain[s.season]!==s.leagueId||seen.has(s.season)||!s.games.length)throw Error('Invalid season identity');
  seen.add(s.season);
  const weeks=[...new Set(s.games.map(g=>g.week))].sort((a,b)=>a-b);
  if(weeks.some((w,i)=>w!==i+1)||weeks.length!==(s.season===2026?15:17))throw Error('Unexpected scoring coverage');
  for(const w of weeks){const expected=w<=13?32:({14:12,15:8,16:4,17:2})[w];if(s.games.filter(g=>g.week===w).length!==expected)throw Error('Incomplete eligible games');}
  coverage.push({season:s.season,leagueId:s.leagueId,completedThrough:weeks.at(-1),games:s.games.length});
 }
 if(seen.size!==3)throw Error('Incomplete league chain');
 const franchise=franchiseProduction({seasons,credits}),players=new Map();
 if(franchise.rows.length!==32)throw Error('Incomplete franchise rows');
 for(const s of seasons)for(const g of s.games)for(const p of g.players){
  const id=p.playerId,r=String(g.rosterId),row=players.get(id)??{playerId:id,starts:0,points:0,contributions:[]};
  let part=row.contributions.find(x=>x.season===s.season&&x.rosterId===r);
  if(!part){part={season:s.season,rosterId:r,starts:0,points:0};row.contributions.push(part);}
  for(const x of [row,part]){x.starts++;x.points+=p.points;}players.set(id,row);
 }
 const playerRows=[...players.values()].sort((a,b)=>a.playerId.localeCompare(b.playerId));
 const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
 if(sum(playerRows,'starts')!==sum(franchise.rows,'starts')||Math.abs(sum(playerRows,'points')-sum(franchise.rows,'points'))>0.0001)throw Error('Player reconciliation failed');
 return {schema:1,sourceRevision,mode,scope:'completed regular and championship games through fixed audit boundary',coverage:coverage.sort((a,b)=>a.season-b.season),franchiseContinuityVerified:false,productionTotalsVerified:false,ownershipCoverageVerified:false,transactionWeekMappingVerified:false,franchises:franchise.rows,players:playerRows};
}
export function historicalQuery(snapshot,{kind,id}){
 if(snapshot?.schema!==1||snapshot.franchiseContinuityVerified!==false||snapshot.productionTotalsVerified!==false)throw Error('Unsupported candidate snapshot');
 const rows=kind==='franchise'?snapshot.franchises:kind==='player'?snapshot.players:null;
 if(!rows||typeof id!=='string')throw Error('Unsupported historical query');
 const data=rows.find(r=>(kind==='franchise'?r.rosterId:r.playerId)===id);
 return {status:data?'available-candidate':'not-covered',sourceRevision:snapshot.sourceRevision,mode:snapshot.mode,coverage:snapshot.coverage,franchiseContinuityVerified:false,productionTotalsVerified:false,data:data?structuredClone(data):null};
}
