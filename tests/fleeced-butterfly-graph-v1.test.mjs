import test from 'node:test';
import assert from 'node:assert/strict';
import {butterflyGraph as graph,butterflyDescendants as descendants} from '../fleeced-butterfly-graph-v1.mjs';
const t=(transactionId,completedAt,moves,season=2026)=>({transactionId,completedAt,season,rosterIds:['1','2'],moves});
const m=(asset,from='1',to='2')=>({asset,from,to});
test('chronological exact exchange excludes recycled intermediate from terminals',()=>{const g=graph({trades:[t('a',10,[m('x'),m('y','2','1')]),t('b',20,[m('x','2','1'),m('z')])]});const r=descendants(g,'a','2');assert.deepEqual(r.nodes.map(n=>n.asset),['x','z']);assert.deepEqual(r.terminal.map(n=>n.asset),['z']);assert.equal(r.links[0].kind,'exact-exchange');assert.equal(r.completeOutcome,null);});
test('package splits retain shared nonadditive association',()=>{const g=graph({trades:[t('a',10,[m('x')]),t('b',20,[m('x','2','1'),m('y','2','1'),m('z'),m('w')])]});const r=descendants(g,'a','2');assert.equal(r.sharedAssociation,true);assert.equal(r.terminal.length,2);assert.deepEqual(g.sides.find(s=>s.transactionId==='b'&&s.rosterId==='2').additionalUntrackedAssets,['y']);});
test('nontrade exit stops descendant tracing',()=>{const g=graph({trades:[t('a',10,[m('x')]),t('b',30,[m('x','2','1'),m('z')])],ownershipEvents:[{kind:'waiver',completedAt:20,playerId:'x',fromRosterId:'2'}]});assert.equal(descendants(g,'a','2').terminal[0].status,'nontrade-exit');});
test('final draft converts pick into player node',()=>{const g=graph({trades:[t('a',10,[m('pick:2026|1|1')])],draftOrigins:[{transactionId:'a',pickKey:'2026|1|1',playerId:'x',rosterId:'2',draftCompletedAt:20}]});const r=descendants(g,'a','2');assert.equal(r.links[0].kind,'exact-draft');assert.equal(r.terminal[0].asset,'x');});
test('unverified boundary does not assume continuity',()=>{const g=graph({trades:[t('a',10,[m('x')],2025),t('b',30,[m('x','2','1'),m('z')])],seasonBoundaries:[{fromSeason:2025,toSeason:2026,completedAt:20,links:[],priorFinalOwners:{x:'2'},nextInitialOwners:{x:'2'}}]});assert.equal(descendants(g,'a','2').unresolved,true);});
test('simultaneous conflicting transfers fail closed',()=>{const g=graph({trades:[t('a',10,[m('x')]),t('b',10,[m('x','2','1')])]});assert.equal(g.edges.length,0);assert.equal(g.exceptions.length,2);});

const boundary=(extra={})=>({fromSeason:2025,toSeason:2026,completedAt:20,links:[{fromRosterId:'2',toRosterId:'1'}],priorFinalOwners:{x:'2'},nextInitialOwners:{x:'1'},...extra});
test('dated boundary records both roster spells',()=>{const g=graph({trades:[t('a',10,[m('x')],2025)],seasonBoundaries:[boundary()]});const n=g.nodes[0];assert.deepEqual(n.ownershipSpells,[{season:2025,rosterId:'2',from:10,to:20},{season:2026,rosterId:'1',from:20,to:null}]);});
test('future pick continues only with both boundary owner records',()=>{const k='2026|1|1';const g=graph({trades:[t('a',10,[m('pick:'+k)],2025)],seasonBoundaries:[boundary({priorFinalPickOwners:{[k]:'2'},nextInitialPickOwners:{[k]:'1'}})],draftOrigins:[{transactionId:'a',pickKey:k,playerId:'x',rosterId:'1',draftCompletedAt:30}]});assert.equal(descendants(g,'a','2').terminal[0].asset,'x');});
test('missing next pick owner closes continuity',()=>{const k='2026|1|1';const g=graph({trades:[t('a',10,[m('pick:'+k)],2025)],seasonBoundaries:[boundary({priorFinalPickOwners:{[k]:'2'}})]});assert.equal(g.nodes[0].status,'unresolved-boundary');});
test('expired pick cannot cross boundary',()=>{const k='2025|1|1';const g=graph({trades:[t('a',10,[m('pick:'+k)],2025)],seasonBoundaries:[boundary({priorFinalPickOwners:{[k]:'2'},nextInitialPickOwners:{[k]:'1'}})]});assert.equal(g.nodes[0].status,'unresolved-boundary');});
test('boundary simultaneous with trade fails closed',()=>assert.throws(()=>graph({trades:[t('a',20,[m('x')],2025)],seasonBoundaries:[boundary()]}),/simultaneous season boundary/));

test('contradictory sender closes old spell instead of creating concurrent open owners',()=>{const g=graph({trades:[t('a',10,[m('x')]),t('b',20,[m('x')])]});assert.equal(g.nodes.filter(n=>n.status==='open'&&n.asset==='x').length,0);assert.equal(g.nodes[0].status,'unresolved-overlap');});
test('duplicate season boundaries rejected',()=>assert.throws(()=>graph({trades:[],seasonBoundaries:[boundary(),boundary({completedAt:30})]}),/Duplicate season boundary/));
test('corrupted edge chronology rejected',()=>{const g=graph({trades:[t('a',10,[m('x')]),t('b',20,[m('x','2','1'),m('z')])]});g.edges[0].at=19;assert.throws(()=>descendants(g,'a','2'),/Invalid graph edge/);});
test('duplicate graph edge rejected',()=>{const g=graph({trades:[t('a',10,[m('x')]),t('b',20,[m('x','2','1'),m('z')])]});g.edges.push({...g.edges[0]});assert.throws(()=>descendants(g,'a','2'),/Invalid graph edge/);});

const candidateFixture=()=>{const pickKey='2026|1|1';return {trades:[t('a',10,[m('pick:'+pickKey)],2025)],draftOrigins:[{transactionId:'a',pickKey,playerId:'x',rosterId:'2',draftCompletedAt:30}],candidatePickChains:[{pickKey,acquisitionTransactionId:'a',chainMatched:true,boundaryVerified:false}]};};
test('candidate draft conversion remains provisional and creates no synthetic renewal spell',()=>{
 const g=graph(candidateFixture()),d=descendants(g,'a','2');
 assert.equal(d.links[0].kind,'candidate-draft');assert.equal(d.unresolved,true);
 assert.deepEqual(g.nodes[0].ownershipSpells,[{season:2025,rosterId:'2',from:10,to:30}]);
 assert.equal(g.nodes[1].candidateContinuity,true);assert.equal(g.franchiseContinuityVerified,false);
});
test('candidate conversion requires matching transaction and reconciled chain',()=>{
 for(const patch of [{acquisitionTransactionId:'wrong'},{chainMatched:false}]){
  const f=candidateFixture();Object.assign(f.candidatePickChains[0],patch);assert.equal(graph(f).edges.length,0);
 }
});
test('candidate chain never bypasses a contradictory dated boundary',()=>{
 const f=candidateFixture();f.seasonBoundaries=[boundary()];assert.equal(graph(f).edges.length,0);
});
test('draft conversion rejects an already held player at another roster',()=>{
 const f=candidateFixture();f.trades.push(t('b',15,[m('x','2','1')],2025));assert.equal(graph(f).edges.length,0);
});
