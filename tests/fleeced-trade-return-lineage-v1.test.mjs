import test from 'node:test';import assert from 'node:assert/strict';import {traceTradeReturns as run} from '../fleeced-trade-return-lineage-v1.mjs';
const a={transactionId:'a',season:2024,completedAt:1,rosterIds:['1','2'],moves:[{asset:'p',from:'2',to:'1'},{asset:'x',from:'1',to:'2'}]},b={transactionId:'b',season:2024,completedAt:2,rosterIds:['1','3'],moves:[{asset:'p',from:'1',to:'3'},{asset:'q',from:'3',to:'1'}]},c={transactionId:'b',rosterId:'1',playerId:'q',points:10};
test('one for one return traces original side',()=>assert.equal(run({trades:[a,b],credits:[c]}).returns[0].descendantPoints,10));
test('package ambiguity excluded',()=>assert.equal(run({trades:[a,{...b,hasPicks:true}],credits:[c]}).returns.length,0));
test('cross season not assumed',()=>assert.equal(run({trades:[a,{...b,season:2025}],credits:[c]}).returns.length,0));
test('same timestamp not chained',()=>assert.equal(run({trades:[a,{...b,completedAt:1}],credits:[c]}).returns.length,0));
test('chain output non additive',()=>assert.equal(run({trades:[a,b],credits:[c]}).nonAdditive,true));

test('intervening free agent departure breaks lineage',()=>assert.equal(run({trades:[a,{...b,completedAt:4}],credits:[c],ownershipEvents:[{playerId:'p',season:2024,completedAt:2,kind:'free_agent',fromRosterId:'1',toRosterId:null}]}).returns.length,0));
test('unrelated free agent event preserves lineage',()=>assert.equal(run({trades:[a,{...b,completedAt:4}],credits:[c],ownershipEvents:[{playerId:'z',season:2024,completedAt:2,kind:'free_agent',fromRosterId:'1',toRosterId:null}]}).returns.length,1));
