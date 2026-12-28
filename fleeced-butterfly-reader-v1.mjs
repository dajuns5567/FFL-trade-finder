import {butterflyArchive} from './fleeced-butterfly-archive-v1.mjs';
import {butterflyGraph} from './fleeced-butterfly-graph-v1.mjs';
import {draftPickContinuityCandidates} from './fleeced-butterfly-ownership-reconstruction-v1.mjs';
import {butterflyPresentation} from './fleeced-butterfly-presentation-v1.mjs';
// No network, startup side effects, or production certification.
export function butterflyReader(input){
 const archive=butterflyArchive(input);
 const candidatePickChains=draftPickContinuityCandidates({transfers:archive.pickTransfers,selections:archive.draftOrigins});
 const candidateGraph=butterflyGraph({trades:archive.trades,ownershipEvents:archive.ownershipEvents,draftOrigins:archive.draftOrigins,seasonBoundaries:archive.seasonBoundaries,candidatePickChains});
 const readTrade=transactionId=>{
  const view=butterflyPresentation({graph:archive.graph,candidateGraph,transactionId});
  return view?{...view,sourceRevision:archive.sourceRevision,archiveCoverageVerified:false}:null;
 };
 const readPlayer=playerId=>{
  if(typeof playerId!=='string'||!playerId||playerId.startsWith('pick:'))return [];
  const ids=new Set([...archive.graph.nodes,...candidateGraph.nodes].filter(n=>n.asset===playerId).map(n=>n.transactionId));
  return archive.trades.filter(t=>ids.has(t.transactionId)).map(t=>({transactionId:t.transactionId,season:t.season,at:t.completedAt})).sort((a,b)=>b.at-a.at||a.transactionId.localeCompare(b.transactionId));
 };
 return {readTrade,readPlayer,sourceRevision:archive.sourceRevision,launchAllowed:false};
}
