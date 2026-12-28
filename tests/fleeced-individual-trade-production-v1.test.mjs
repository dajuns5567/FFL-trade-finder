import test from 'node:test';import assert from 'node:assert/strict';import {summarizeTradeProduction as run} from '../fleeced-individual-trade-production-v1.mjs';
const t={transactionId:'a',season:2024,rosterIds:['1','2']},c={transactionId:'a',season:2025,week:1,playerId:'p',rosterId:'1',points:12};
test('cross season credit retains original trade',()=>assert.equal(run({trades:[t],credits:[c]}).trades[0].sides[0].points,12));
test('two sides net symmetric',()=>assert.deepEqual(run({trades:[t],credits:[c]}).trades[0].sides.map(s=>s.headToHeadNet),[12,-12]));
test('zero credit trades retained',()=>assert.equal(run({trades:[t],credits:[]}).trades.length,1));
test('multi team net not invented',()=>assert.equal(run({trades:[{...t,rosterIds:['1','2','3']}],credits:[c]}).trades[0].sides[0].headToHeadNet,null));
test('duplicate starter credit rejected',()=>assert.throws(()=>run({trades:[t],credits:[c,c]})));
test('unknown side rejected',()=>assert.throws(()=>run({trades:[t],credits:[{...c,rosterId:'3'}]})));
test('negative actual points retained',()=>assert.equal(run({trades:[t],credits:[{...c,points:-2}]}).points,-2));
