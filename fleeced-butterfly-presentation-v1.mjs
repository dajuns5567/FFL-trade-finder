// Staged H02a read model. Candidate graph never supplies certified capital or production.
import {butterflyDescendants} from './fleeced-butterfly-graph-v1.mjs';
import {butterflyCapital} from './fleeced-butterfly-capital-v1.mjs';
export function butterflyPresentation({graph,candidateGraph,transactionId,capitalEvidence}){
 const roots=graph.sides.filter(s=>s.transactionId===transactionId);
 if(!roots.length)return null;
 const sides=roots.map(root=>{
  const strict=butterflyDescendants(graph,transactionId,root.rosterId);
  const candidate=candidateGraph?butterflyDescendants(candidateGraph,transactionId,root.rosterId):null;
  const timeline=lineage=>lineage.nodes.map(n=>({nodeId:n.nodeId,asset:n.asset,transactionId:n.transactionId,season:n.season,rosterId:n.roster,at:n.at,closedAt:n.closedAt,generation:n.generation,status:n.status,provisional:n.candidateContinuity===true}));
  const capital=capitalEvidence?butterflyCapital({...capitalEvidence,graph,transactionId,rosterId:root.rosterId}):null;
  return {rosterId:root.rosterId,surrendered:[...root.surrendered],timeline:timeline(strict),links:strict.links,
   provisional:candidate?{timeline:timeline(candidate),links:candidate.links,nonAdditive:true,certified:false}:null,
   capital,production:{gained:null,surrendered:null,net:null,status:'unresolved'},
   outcome:'unknown',coverage:'partial',nonAdditive:true};
 });
 return {schema:1,transactionId,sides,coverage:'partial',productionTotalsVerified:false,launchAllowed:false};
}
