import test from 'node:test';
import assert from 'node:assert/strict';
import {butterflyArchive} from '../fleeced-butterfly-archive-v1.mjs';
const league={league_id:'1113982138841436160',season:'2024'};
const trade={type:'trade',status:'complete',transaction_id:'t',status_updated:100,roster_ids:[1,2],adds:{p:2},drops:{p:1},draft_picks:[{season:'2027',round:1,roster_id:2,previous_owner_id:2,owner_id:1}]};
const input=(transactions=[trade],extra={})=>({sourceRevision:'fixture',seasons:[{season:2024,league,weeks:[{week:1,transactions}],coverage:{firstWeek:1,completedThrough:1}}],...extra});
test('preserves player and future pick transfers without certification',()=>{const a=butterflyArchive(input());assert.equal(a.trades[0].moves.length,2);assert.equal(a.pickTransfers[0].pickKey,'2027|1|2');assert.equal(a.launchAllowed,false);});
test('identical archive duplicates collapse',()=>assert.equal(butterflyArchive(input([trade,trade])).trades.length,1));
test('conflicting duplicates rejected',()=>assert.throws(()=>butterflyArchive(input([trade,{...trade,status_updated:101}])),/Conflicting/));
test('nontrade exit retained and closes spell',()=>{const a=butterflyArchive(input([trade,{type:'waiver',status:'complete',transaction_id:'w',status_updated:200,drops:{p:2}}]));assert.equal(a.ownershipEvents.length,1);assert.equal(a.graph.nodes.find(n=>n.asset==='p').status,'nontrade-exit');});
test('missing completion time rejected',()=>assert.throws(()=>butterflyArchive(input([{...trade,status_updated:null}]))));
const game={week:1,phase:'regular',rosterId:'2',players:[{playerId:'p',points:-2}]};
test('actual signed points preserved but undated attribution unresolved',()=>{const a=butterflyArchive(input([trade],{starterObservations:[{season:2024,game}]}));assert.equal(a.credits[0].points,-2);assert.equal(a.credits[0].nodeId,null);});
test('explicit dated same-season evidence binds unique spell',()=>{const a=butterflyArchive(input([trade],{starterObservations:[{season:2024,game,observedAtByPlayer:{p:150},ownershipVerifiedByPlayer:{p:true}}]}));assert.equal(a.credits[0].ownershipVerified,true);});
test('duplicate starter credits rejected',()=>assert.throws(()=>butterflyArchive(input([trade],{starterObservations:[{season:2024,game},{season:2024,game}]})),/Duplicate/));
test('undated boundary rejected',()=>assert.throws(()=>butterflyArchive(input([trade],{seasonBoundaries:[{fromSeason:2024,toSeason:2025}]})),/boundary/));

test('starter at exact acquisition time remains unresolved',()=>{const a=butterflyArchive(input([trade],{starterObservations:[{season:2024,game,observedAtByPlayer:{p:100},ownershipVerifiedByPlayer:{p:true}}]}));assert.equal(a.credits[0].nodeId,null);});
test('dated starter without independent verification remains unresolved',()=>{const a=butterflyArchive(input([trade],{starterObservations:[{season:2024,game,observedAtByPlayer:{p:150}}]}));assert.equal(a.credits[0].nodeId,null);});
test('dated starter after nontrade exit remains unresolved',()=>{const a=butterflyArchive(input([trade,{type:'waiver',status:'complete',transaction_id:'w',status_updated:200,drops:{p:2}}],{starterObservations:[{season:2024,game,observedAtByPlayer:{p:201},ownershipVerifiedByPlayer:{p:true}}]}));assert.equal(a.credits[0].nodeId,null);});

test('audited draft candidate requires dated cross-season continuity before conversion',async()=>{
 const {auditedDraftResultsForLeague}=await import('../netlify/functions/lib/trade-history-draft-lineage.mjs');
 const nextLeague={league_id:'1180251688940855296',previous_league_id:league.league_id,season:'2025'};
 const [pickKey,result]=[...auditedDraftResultsForLeague(nextLeague)].find(([k,v])=>k.split('|')[2]!==v.drafted_by_roster_id);
 const [,round,original]=pickKey.split('|'),to=Number(result.drafted_by_roster_id),from=Number(original);
 const tx={type:'trade',status:'complete',transaction_id:'draft-test',status_updated:100,roster_ids:[from,to],adds:{},drops:{},draft_picks:[{season:'2025',round:Number(round),roster_id:from,previous_owner_id:from,owner_id:to}]};
 const seasons=[{season:2024,league,weeks:[{week:1,transactions:[tx]}]},{season:2025,league:nextLeague,weeks:[{week:1,transactions:[]}]}];
 const args={sourceRevision:'fixture',seasons};
 const a=butterflyArchive(args);
 assert.equal(a.draftReconciliation.length,1);
 assert.equal(a.draftReconciliation[0].graphConverted,false);
 assert.equal(a.draftReconciliation[0].reason,'unresolved-draft');
 const b=butterflyArchive({...args,seasonBoundaries:[{fromSeason:2024,toSeason:2025,completedAt:200,links:[{fromRosterId:String(to),toRosterId:String(to)}],priorFinalOwners:{},nextInitialOwners:{},priorFinalPickOwners:{[pickKey]:String(to)},nextInitialPickOwners:{[pickKey]:String(to)}}]});
 assert.equal(b.draftReconciliation[0].graphConverted,true);
 assert.equal(b.graph.edges.filter(e=>e.kind==='exact-draft').length,1);
 assert.equal(b.launchAllowed,false);
});

const boundaryFixture=completedAt=>{
 const nextLeague={league_id:'1180251688940855296',previous_league_id:league.league_id,season:'2025'};
 const nextTrade={...trade,transaction_id:'next',status_updated:300,adds:{q:2},drops:{q:1},draft_picks:[]};
 return {sourceRevision:'fixture',seasons:[{season:2024,league,weeks:[{week:1,transactions:[trade]}]},{season:2025,league:nextLeague,weeks:[{week:1,transactions:[nextTrade]}]}],seasonBoundaries:[{fromSeason:2024,toSeason:2025,completedAt,links:[{fromRosterId:'2',toRosterId:'2'}],priorFinalOwners:{p:'2'},nextInitialOwners:{p:'2'}}]};
};
test('boundary before or simultaneous with prior-season transaction is rejected',()=>{
 for(const at of [99,100])assert.throws(()=>butterflyArchive(boundaryFixture(at)),/Boundary contradicts archived ownership chronology/);
});
test('boundary after or simultaneous with next-season transaction is rejected',()=>{
 for(const at of [300,301])assert.throws(()=>butterflyArchive(boundaryFixture(at)),/Boundary contradicts archived ownership chronology/);
});
test('boundary strictly between adjacent season transactions preserves documented spell',()=>{
 const a=butterflyArchive(boundaryFixture(200));
 const p=a.graph.nodes.find(n=>n.asset==='p');
 assert.deepEqual(p.ownershipSpells,[{season:2024,rosterId:'2',from:100,to:200},{season:2025,rosterId:'2',from:200,to:null}]);
 assert.equal(a.launchAllowed,false);
});
test('boundary chronology includes nontrade ownership changes',()=>{
 const args=boundaryFixture(200);
 args.seasons[0].weeks[0].transactions.push({type:'waiver',status:'complete',transaction_id:'late-waiver',status_updated:201,drops:{p:2}});
 assert.throws(()=>butterflyArchive(args),/Boundary contradicts archived ownership chronology/);
});

const observedWindow=(patch={})=>({from:120,to:180,season:2024,verified:true,sourceRevision:'fixture-window',...patch});
const windowObservation=(patch={},extra={})=>({season:2024,game,ownershipVerifiedByPlayer:{p:true},observationWindowByPlayer:{p:observedWindow(patch)},...extra});
test('archive binds a sourced interval to a unique spell without inventing observedAt',()=>{
 const a=butterflyArchive(input([trade],{starterObservations:[windowObservation()]})),c=a.credits[0];
 assert.equal(c.nodeId,a.graph.nodes.find(n=>n.asset==='p').nodeId);assert.equal(c.observedAt,null);assert.equal(c.ownershipVerified,true);assert.equal(c.points,-2);assert.deepEqual(c.observationWindow,observedWindow());assert.equal(a.productionTotalsVerified,false);
});
test('archive preserves unresolved interval credits at acquisition and departure endpoints',()=>{
 for(const patch of [{from:100},{to:200}]){
  const a=butterflyArchive(input([trade,{type:'waiver',status:'complete',transaction_id:'exit',status_updated:200,drops:{p:2}}],{starterObservations:[windowObservation(patch)]}));
  assert.equal(a.credits[0].nodeId,null);assert.equal(a.credits[0].points,-2);
 }
});
test('archive rejects unverified ownership, unverified interval, and mixed point/interval evidence',()=>{
 for(const o of [windowObservation({},{ownershipVerifiedByPlayer:{}}),windowObservation({verified:false}),windowObservation({},{observedAtByPlayer:{p:150}})]){
  const a=butterflyArchive(input([trade],{starterObservations:[o]}));assert.equal(a.credits[0].nodeId,null);assert.equal(a.credits[0].ownershipVerified,false);
 }
});
