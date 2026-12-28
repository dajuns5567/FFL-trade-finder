// Actual eligible starter credits, not hypothetical lost lineup points.
// Adapter must bind credits to ownership spell IDs using verified dated evidence.
import {butterflyDescendants} from './fleeced-butterfly-graph-v1.mjs';
const key=(...v)=>JSON.stringify(v);
// A verified interval is a bound on the actual observation, not an invented timestamp.
export function matchStarterOwnershipWindow({graph,playerId,season,rosterId,window}){
 if(window?.verified!==true||typeof window.sourceRevision!=='string'||!window.sourceRevision.trim()||!Number.isSafeInteger(window.from)||!Number.isSafeInteger(window.to)||window.from<=0||window.to<window.from||window.season!==season)return null;
 const matches=graph.nodes.filter(n=>n.asset===playerId&&n.candidateContinuity!==true&&Array.isArray(n.ownershipSpells)&&n.ownershipSpells.some(s=>s.season===season&&s.rosterId===rosterId&&s.from<window.from&&(s.to===null||window.to<s.to)));
 return matches.length===1?matches[0].nodeId:null;
}
export function butterflyProduction({graph,transactionId,rosterId,credits,coverage}){
 if(!Array.isArray(credits)||!Array.isArray(coverage)||!coverage.length)throw Error('Missing production evidence');
 const windows=new Map();
 for(const w of coverage){if(!Number.isInteger(w.season)||!Number.isInteger(w.firstWeek)||!Number.isInteger(w.completedThrough)||w.firstWeek<1||w.completedThrough<w.firstWeek||w.completedThrough>18||windows.has(w.season))throw Error('Invalid shared observation window');windows.set(w.season,w);}
 const root=graph.sides.find(s=>s.transactionId===transactionId&&s.rosterId===rosterId);
 if(!root)return null;
 const opponents=graph.sides.filter(s=>s.transactionId===transactionId&&s.rosterId!==rosterId);
 if(opponents.length!==1)return {transactionId,rosterId,pointsGained:null,pointsSurrendered:null,observedNet:null,completeNet:null,reason:'nonbilateral-root'};
 const left=butterflyDescendants(graph,transactionId,rosterId),right=butterflyDescendants(graph,transactionId,opponents[0].rosterId);
 const nodes=new Map(graph.nodes.map(n=>[n.nodeId,n]));
 const leftIds=new Set(left.nodes.map(n=>n.nodeId)),rightIds=new Set(right.nodes.map(n=>n.nodeId));
 const seen=new Set(),gained=[],surrendered=[],shared=[],unresolved=[];
 for(const c of credits){
  const w=windows.get(c.season);
  if(!w||!Number.isInteger(c.week)||c.week<w.firstWeek||c.week>w.completedThrough||!Number.isFinite(c.points)||typeof c.playerId!=='string'||!c.playerId)throw Error('Invalid starter credit');
  const k=key(c.season,c.week,c.playerId);if(seen.has(k))throw Error('Duplicate starter credit');seen.add(k);
  if(c.nodeId===null){unresolved.push(k);continue;}
  const n=nodes.get(c.nodeId);
  const interval=c.observationWindow!=null;
  if(!n||n.asset!==c.playerId||n.candidateContinuity===true||c.ownershipVerified!==true||c.season<n.season||c.season>(n.currentSeason??n.season)||(!interval&&(!Number.isSafeInteger(c.observedAt)||c.observedAt<n.at||(n.closedAt!==null&&c.observedAt>=n.closedAt)))||(interval&&(c.observedAt!=null||matchStarterOwnershipWindow({graph,playerId:c.playerId,season:c.season,rosterId:c.rosterId,window:c.observationWindow})!==c.nodeId)))throw Error('Unverified ownership spell credit');
  if(!interval&&(!Array.isArray(n.ownershipSpells)||n.ownershipSpells.filter(s=>s.season===c.season&&s.rosterId===c.rosterId&&s.from<c.observedAt&&(s.to===null||c.observedAt<s.to)).length!==1))throw Error('Mismatched dated receiving roster');
  if(c.season===n.season&&c.rosterId!==n.roster)throw Error('Mismatched original receiving roster');
  if(c.season===(n.currentSeason??n.season)&&c.rosterId!==(n.currentRoster??n.roster))throw Error('Mismatched final receiving roster');
  const a=leftIds.has(c.nodeId),b=rightIds.has(c.nodeId);
  if(a&&b)shared.push(c);else if(a)gained.push(c);else if(b)surrendered.push(c);
 }
 const sum=rows=>rows.length?rows.reduce((s,c)=>s+c.points,0):null;
 const pointsGained=sum(gained),pointsSurrendered=sum(surrendered);
 return {schema:1,transactionId,rosterId,opposingRosterId:opponents[0].rosterId,observationWindows:coverage,startsGained:gained.length,startsSurrendered:surrendered.length,pointsGained,pointsSurrendered,observedNet:pointsGained!==null&&pointsSurrendered!==null?pointsGained-pointsSurrendered:null,completeNet:null,sharedStarts:shared.length,unresolvedCredits:unresolved.length,sharedAssociation:left.sharedAssociation||right.sharedAssociation,unresolvedLineage:left.unresolved||right.unresolved,creditsGained:gained.map(c=>key(c.season,c.week,c.playerId)),creditsSurrendered:surrendered.map(c=>key(c.season,c.week,c.playerId)),nonAdditive:true,productionTotalsVerified:false,scope:'observed matched-window actual receiving-side starter production; incomplete, non-counterfactual'};
}
