import test from 'node:test';
import assert from 'node:assert/strict';
import {butterflyGraph} from '../fleeced-butterfly-graph-v1.mjs';
import {butterflyPresentation} from '../fleeced-butterfly-presentation-v1.mjs';
const t=(transactionId,completedAt,moves,season=2026)=>({transactionId,completedAt,season,rosterIds:['1','2'],moves});
const m=(asset,from='1',to='2')=>({asset,from,to});
const graph=butterflyGraph({trades:[t('a',10,[m('x'),m('y','2','1')]),t('b',20,[m('x','2','1'),m('z')])]});
test('both sides and chronological descendants retained',()=>{
 const p=butterflyPresentation({graph,transactionId:'a'});
 assert.equal(p.sides.length,2);
 const s=p.sides.find(s=>s.rosterId==='2');
 assert.deepEqual(s.timeline.map(n=>[n.asset,n.generation]),[['x',0],['z',1]]);
 assert.deepEqual(s.surrendered,['y']);
});
test('missing production never becomes zero or a verdict',()=>{
 const p=butterflyPresentation({graph,transactionId:'a'});
 for(const s of p.sides){assert.deepEqual(s.production,{gained:null,surrendered:null,net:null,status:'unresolved'});assert.equal(s.outcome,'unknown');assert.equal(s.capital,null);}
 assert.equal(p.launchAllowed,false);
});
test('unknown transaction returns null',()=>assert.equal(butterflyPresentation({graph,transactionId:'missing'}),null));
test('candidate draft stays outside strict timeline and capital',()=>{
 const pickKey='2026|1|1',f={trades:[t('a',10,[m('pick:'+pickKey)],2025)],draftOrigins:[{transactionId:'a',pickKey,playerId:'x',rosterId:'2',draftCompletedAt:30}]};
 const strict=butterflyGraph(f),candidateGraph=butterflyGraph({...f,candidatePickChains:[{pickKey,acquisitionTransactionId:'a',chainMatched:true,boundaryVerified:false}]});
 const p=butterflyPresentation({graph:strict,candidateGraph,transactionId:'a',capitalEvidence:{asOf:40,basis:'test'}});
 const s=p.sides.find(s=>s.rosterId==='2');
 assert.equal(s.timeline.length,1);assert.equal(s.provisional.timeline.length,2);
 assert.equal(s.provisional.links[0].kind,'candidate-draft');assert.equal(s.provisional.certified,false);
 assert.equal(s.capital.net,null);assert.equal(s.production.net,null);
});
