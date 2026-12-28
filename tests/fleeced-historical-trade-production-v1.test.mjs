import test from 'node:test';import assert from 'node:assert/strict';
import {attributeDirectTradeStarts as run} from '../fleeced-historical-trade-production-v1.mjs';
const t={leagueId:'123',season:2025,transactionId:'t',playerId:'p',completedAt:100,fromRosterId:'1',toRosterId:'2'};
const e={...t,eventId:'t',kind:'trade'};
const g={status:'complete',week:2,rosterId:'2',players:[{playerId:'p',points:12,lockAt:200}]};
const input=()=>({leagueId:'123',season:2025,transfers:[t],ownershipEvents:[e],games:[g],coverageVerified:true});
test('actual receiving roster starter credit',()=>assert.equal(run(input()).recordedPoints,12));
test('before trade and exact lock excluded',()=>{for(const lockAt of [90,100])assert.equal(run({...input(),games:[{...g,players:[{...g.players[0],lockAt}]}]}).credits.length,0);});
test('later waiver acquisition terminates trade credit',()=>assert.equal(run({...input(),ownershipEvents:[e,{...e,eventId:'w',kind:'waiver',completedAt:150}]}).credits.length,0));
test('wrong roster excluded',()=>assert.equal(run({...input(),games:[{...g,rosterId:'1'}]}).credits.length,0));
test('duplicate starter rejected',()=>assert.throws(()=>run({...input(),games:[g,g]})));
test('missing timing or coverage rejected',()=>{assert.throws(()=>run({...input(),coverageVerified:false}));assert.throws(()=>run({...input(),games:[{...g,players:[{playerId:'p',points:12}]}]}));});
test('ambiguous simultaneous events excluded',()=>assert.equal(run({...input(),ownershipEvents:[e,{...e,eventId:'x'}]}).credits.length,0));
test('trade without matching event rejected',()=>assert.throws(()=>run({...input(),ownershipEvents:[]})));

import {attributeRecordedTradeStarts as recorded} from '../fleeced-historical-trade-production-v1.mjs';
const event={...e,week:2};
const observed=()=>({leagueId:'123',season:2025,ownershipEvents:[event],initialOwners:{p:'1'},games:[g],coverageVerified:true});
test('receiving roster proves same-week trade production',()=>assert.equal(recorded(observed()).recordedPoints,12));
test('sending roster same-week start is not credited to trade',()=>assert.equal(recorded({...observed(),games:[{...g,rosterId:'1'}]}).credits.length,0));
test('later free-agent reacquisition ends original trade credit',()=>{const x=observed();x.ownershipEvents.push({...event,eventId:'drop',kind:'commissioner',completedAt:150,week:3,fromRosterId:'2',toRosterId:null},{...event,eventId:'add',kind:'free_agent',completedAt:160,week:3,fromRosterId:null,toRosterId:'2'});x.games=[{...g,week:4}];assert.equal(recorded(x).credits.length,0);});
test('same-week return to same roster is ambiguous',()=>{const x=observed();x.ownershipEvents.push({...event,eventId:'back',completedAt:150,fromRosterId:'2',toRosterId:'1'},{...event,eventId:'again',completedAt:160});assert.equal(recorded(x).exceptions.length,1);assert.equal(recorded(x).credits.length,0);});
test('missing initial owner or broken chain isolated',()=>{for(const initialOwners of [{},{p:'3'}])assert.equal(recorded({...observed(),initialOwners}).exceptions.length,1);});
test('duplicate starter and uncertified coverage rejected',()=>{assert.throws(()=>recorded({...observed(),games:[g,g]}));assert.throws(()=>recorded({...observed(),coverageVerified:false}));});

test('multiple nontrade spells do not create trade attribution ambiguity',()=>{const x=observed();x.initialOwners={p:null};x.ownershipEvents=[{...event,kind:'free_agent',fromRosterId:null},{...event,eventId:'drop',kind:'free_agent',completedAt:150,fromRosterId:'2',toRosterId:null},{...event,eventId:'add',kind:'waiver',completedAt:160,fromRosterId:null}];const r=recorded(x);assert.equal(r.exceptions.length,0);assert.equal(r.credits.length,0);});
test('mixed trade and nontrade spells remain ambiguous',()=>{const x=observed();x.ownershipEvents.push({...event,eventId:'drop',kind:'free_agent',completedAt:150,fromRosterId:'2',toRosterId:null},{...event,eventId:'add',kind:'waiver',completedAt:160,fromRosterId:null});assert.equal(recorded(x).exceptions.length,1);});
