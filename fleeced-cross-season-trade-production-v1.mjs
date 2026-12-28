// Candidate cross-season carryover; never infer franchise identity from roster number.
export function carryTradeOrigins({priorOrigins,priorFinalOwners,nextInitialOwners,verifiedLinks}){
 const out=[],unresolved=[];
 for(const origin of priorOrigins){
  const p=origin.playerId,old=priorFinalOwners[p],links=verifiedLinks.filter(l=>l.fromRosterId===old);
  if(old!==origin.rosterId||old==null)continue;
  if(links.length!==1||!Object.hasOwn(nextInitialOwners,p)){unresolved.push(p);continue;}
  const next=nextInitialOwners[p];
  if(next!==links[0].toRosterId)continue;
  out.push({...origin,rosterId:next});
 }
 return {origins:out,unresolved};
}
export function carriedStarterCredits({origins,games,events}){
 const credits=[],seen=new Set();
 for(const g of games)for(const p of g.players){
  const key=g.week+'|'+p.playerId;if(seen.has(key))throw Error('Duplicate starter');seen.add(key);
  const matches=origins.filter(o=>o.playerId===p.playerId&&o.rosterId===g.rosterId);
  if(matches.length!==1||g.status!=='complete'||!Number.isFinite(p.points))continue;
  // Any ownership change in or before this week terminates carryover conservatively.
  if(events.some(e=>e.playerId===p.playerId&&e.week<=g.week))continue;
  credits.push({...matches[0],week:g.week,points:p.points});
 }
 return credits;
}
