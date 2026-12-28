import test from 'node:test';
import assert from 'node:assert/strict';
import {reverseOwnershipCandidate as reverse} from '../fleeced-butterfly-ownership-reconstruction-v1.mjs';
const event=(playerId,fromRosterId,toRosterId,completedAt,transactionId=String(completedAt))=>({playerId,fromRosterId,toRosterId,completedAt,transactionId});
const roster=(a=[],b=[])=>[{roster_id:1,players:a},{roster_id:2,players:b}];
test('reverse transfer, acquisition and departure in chronological order',()=>{
 const a=reverse({rosters:roster([],['p','q']),events:[event('p','1','2',20),event('q',null,'2',30),event('r','1',null,40),event('p',null,'1',10)]});
 assert.deepEqual(a.candidateOwners,{r:'1'});assert.deepEqual(a.unresolvedPlayers,[]);assert.equal(a.boundaryVerified,false);assert.equal(a.launchAllowed,false);
});
test('reverse owner contradiction stays unresolved through earlier events',()=>{
 const a=reverse({rosters:roster(['p']),events:[event('p','1','2',20),event('p',null,'1',10)]});
 assert.deepEqual(a.candidateOwners,{});assert.deepEqual(a.unresolvedPlayers,['p']);assert.equal(a.issues[0].reason,'reverse-owner-mismatch');
});
test('duplicate snapshot owner excluded',()=>{
 const a=reverse({rosters:roster(['p'],['p']),events:[]});assert.deepEqual(a.candidateOwners,{});assert.deepEqual(a.unresolvedPlayers,['p']);
});
test('simultaneous events for one player remain unresolved',()=>{
 const a=reverse({rosters:roster([],['p']),events:[event('p','1','2',20,'a'),event('p',null,'1',20,'b')]});assert.deepEqual(a.unresolvedPlayers,['p']);
});
test('simultaneous independent players reverse safely',()=>{
 const a=reverse({rosters:roster([],['p','q']),events:[event('p','1','2',20,'a'),event('q',null,'2',20,'a')]});assert.deepEqual(a.candidateOwners,{p:'1'});
});
test('duplicate and malformed events rejected',()=>{
 const e=event('p','1','2',20);assert.throws(()=>reverse({rosters:roster([],['p']),events:[e,e]}),/Duplicate/);assert.throws(()=>reverse({rosters:roster([],['p']),events:[event('p','3','2',20)]}),/Invalid/);
});

test('postdraft reverse replay recovers selecting roster after later trade',()=>{
 const end=100;
 const events=[event('rookie','1','2',150),event('rookie',null,'1',90)];
 const a=reverse({rosters:roster([],['rookie']),events:events.filter(e=>e.completedAt>end)});
 assert.equal(a.candidateOwners.rookie,'1');assert.equal(a.boundaryVerified,false);
});
test('postdraft reverse replay does not conceal contradictory selecting ownership',()=>{
 const a=reverse({rosters:roster(['rookie']),events:[event('rookie','1','2',150)]});
 assert.equal(a.candidateOwners.rookie,undefined);assert.deepEqual(a.unresolvedPlayers,['rookie']);
});
