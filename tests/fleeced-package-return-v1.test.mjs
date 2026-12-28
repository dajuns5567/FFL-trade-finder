import test from 'node:test';import assert from 'node:assert/strict';import {packageReturns as run} from '../fleeced-package-return-v1.mjs';
const a={transactionId:'a',season:2024,completedAt:1,rosterIds:['1','2'],moves:[{asset:'p',from:'2',to:'1'},{asset:'x',from:'2',to:'1'}]},b={transactionId:'b',season:2024,completedAt:2,rosterIds:['1','3'],moves:[{asset:'p',from:'1',to:'3'},{asset:'x',from:'1',to:'3'},{asset:'q',from:'3',to:'1'}]},c={transactionId:'b',rosterId:'1',playerId:'q',season:2024,week:2,points:10};
test('package ancestry deduplicates shared origin',()=>assert.equal(run({trades:[a,b],credits:[c]}).rows[0].associatedPoints,10));
test('duplicate credit not inflated',()=>assert.equal(run({trades:[a,b],credits:[c,c]}).rows[0].associatedStarts,1));
test('cross season excluded',()=>assert.equal(run({trades:[a,{...b,season:2025}],credits:[c]}).rows.length,0));
test('non additive explicit',()=>assert.equal(run({trades:[a,b],credits:[c]}).nonAdditive,true));
test('no arbitrary allocation',()=>assert.equal(run({trades:[a,b],credits:[c]}).allocationVerified,false));

test('player exchanged for pick then drafted player retains ancestor',()=>{const pick='2024|1|1',trade={...b,moves:[{asset:'p',from:'1',to:'3'},{asset:'pick:'+pick,from:'3',to:'1'}]};const d={pickKey:pick,playerId:'q',rosterId:'1',transactionId:'b',draftCompletedAt:3};assert.equal(run({trades:[a,trade],credits:[c],draftOrigins:[d]}).rows[0].associatedPoints,10);});
test('draft selection without acquired pick creates no association',()=>assert.equal(run({trades:[],credits:[c],draftOrigins:[{pickKey:'2024|1|1',playerId:'q',rosterId:'1',transactionId:'b',draftCompletedAt:3}]}).rows.length,0));

test('corroborated season boundary carries package ancestry',()=>{const boundary={fromSeason:2024,toSeason:2025,completedAt:2,links:[{fromRosterId:'1',toRosterId:'1'}],priorFinalOwners:{p:'1',x:'1'},nextInitialOwners:{p:'1',x:'1'}};assert.equal(run({trades:[a,{...b,season:2025,completedAt:3}],credits:[{...c,season:2025}],seasonBoundaries:[boundary]}).rows[0].associatedPoints,10);});
test('boundary with changed ownership excludes ancestry',()=>{const boundary={fromSeason:2024,toSeason:2025,completedAt:2,links:[],priorFinalOwners:{p:'1',x:'1'},nextInitialOwners:{p:'1',x:'1'}};assert.equal(run({trades:[a,{...b,season:2025,completedAt:3}],credits:[{...c,season:2025}],seasonBoundaries:[boundary]}).rows.length,0);});
