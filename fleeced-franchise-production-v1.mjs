// Candidate franchise totals; roster continuity is corroborated, not certified.
export function franchiseProduction({seasons,credits}){
 const rows=new Map(),starts=new Map(),seen=new Set();
 for(const {season,games} of seasons)for(const g of games){
  const r=String(g.rosterId),k=season+'|'+g.week+'|'+r;
  if(!/^(?:[1-9]|[12][0-9]|3[012])$/.test(r)||seen.has(k)||g.status!=='complete'||!Number.isFinite(g.starterPoints)||!Number.isFinite(g.officialPoints)||Math.abs(g.starterPoints-g.officialPoints)>0.0001)throw Error('Invalid franchise game');
  seen.add(k);
  const row=rows.get(r)??{rosterId:r,games:0,starts:0,points:0,tradeStarts:0,tradePoints:0,seasons:{}};
  const y=row.seasons[season]??{games:0,starts:0,points:0,tradeStarts:0,tradePoints:0};
  for(const p of g.players){const pk=season+'|'+g.week+'|'+p.playerId;if(starts.has(pk)||!Number.isFinite(p.points))throw Error('Invalid starter');starts.set(pk,{r,points:p.points});}
  if(Math.abs(g.players.reduce((n,p)=>n+p.points,0)-g.starterPoints)>0.0001)throw Error('Starter sum mismatch');
  for(const x of [row,y]){x.games++;x.starts+=g.players.length;x.points+=g.starterPoints;}
  row.seasons[season]=y;rows.set(r,row);
 }
 const credited=new Set();
 for(const c of credits){const k=c.season+'|'+c.week+'|'+c.playerId,p=starts.get(k),r=String(c.rosterId);if(credited.has(k)||!p||p.r!==r||Math.abs(p.points-c.points)>0.0001||!Number.isFinite(c.points))throw Error('Invalid trade credit');credited.add(k);const row=rows.get(r);for(const x of [row,row.seasons[c.season]]){x.tradeStarts++;x.tradePoints+=c.points;}}
 return {rows:[...rows.values()].sort((a,b)=>b.points-a.points),franchiseContinuityVerified:false,productionTotalsVerified:false};
}
