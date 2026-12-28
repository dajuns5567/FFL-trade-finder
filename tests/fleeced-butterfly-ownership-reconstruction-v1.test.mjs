import test from 'node:test';
import assert from 'node:assert/strict';
import {reverseOwnershipCandidate as reverse,excludeDraftAcquisitionCandidates as exclude} from '../fleeced-butterfly-ownership-reconstruction-v1.mjs';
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

const selection={player_id:'rookie',drafted_by_roster_id:'1',draft_completed_at:100};
test('consistent rookie excluded but inherited veteran retained',()=>{
 const events=[event('rookie','1','2',150)];
 const starting=reverse({rosters:roster(['veteran'],['rookie']),events});
 const a=exclude({starting,postDraft:starting,selections:[selection],events});
 assert.deepEqual(a.candidateOwners,{veteran:'1'});assert.deepEqual(a.excludedPlayers,['rookie']);assert.equal(a.boundaryVerified,false);assert.equal(a.launchAllowed,false);
});
test('earlier and simultaneous rookie transactions prevent exclusion',()=>{
 const starting=reverse({rosters:roster(['rookie']),events:[]});
 for(const at of [90,100])assert.deepEqual(exclude({starting,postDraft:starting,selections:[selection],events:[event('rookie',null,'1',at)]}).excludedPlayers,[]);
});
test('contradictory or unresolved ownership prevents rookie exclusion',()=>{
 const starting=reverse({rosters:roster(['rookie']),events:[]});
 for(const postDraft of [{candidateOwners:{rookie:'2'},unresolvedPlayers:[]},{candidateOwners:{rookie:'1'},unresolvedPlayers:['rookie']}])assert.deepEqual(exclude({starting,postDraft,selections:[selection],events:[]}).excludedPlayers,[]);
});
test('duplicate rookie selections rejected',()=>{
 const starting=reverse({rosters:roster(['rookie']),events:[]});
 assert.throws(()=>exclude({starting,postDraft:starting,selections:[selection,selection],events:[]}),/Invalid draft selection/);
});

test('cross-season pick chain matches audited final owner without certifying boundary',async()=>{
 const {draftPickContinuityCandidates:f}=await import('../fleeced-butterfly-ownership-reconstruction-v1.mjs');
 const pickKey='2026|1|1',selections=[{pickKey,rosterId:'3',draftCompletedAt:300}];
 const transfers=[{pickKey,from:'1',to:'2',completedAt:100,transactionId:'a',season:2024},{pickKey,from:'2',to:'3',completedAt:200,transactionId:'b',season:2025}];
 assert.deepEqual(f({transfers,selections}),[{pickKey,chainMatched:true,reason:null,transferCount:2,acquisitionTransactionId:'b',boundaryVerified:false}]);
 assert.equal(f({transfers:transfers.slice(1),selections})[0].chainMatched,false);
 assert.equal(f({transfers:[...transfers,{...transfers[1],completedAt:300}],selections})[0].reason,'simultaneous-draft-transfer');
 assert.equal(f({transfers,selections:[{...selections[0],rosterId:'2'}]})[0].reason,'draft-owner-mismatch');
});

test('later genuine trade retained as candidate suffix despite earlier administrative gap',()=>{
 const a=reverse({rosters:roster([],['p']),events:[event('p',null,'1',10),event('p','1',null,20),event('p','1','2',30)]});
 assert.deepEqual(a.unresolvedPlayers,['p']);
 assert.deepEqual(a.matchedSuffix,[event('p','1','2',30)]);
 assert.deepEqual(a.continuityGaps,[{playerId:'p',transactionId:'20',completedAt:20,expectedOwner:null,observedOwner:'1'}]);
 assert.deepEqual(a.candidateOwners,{});assert.equal(a.boundaryVerified,false);
});
test('missing acquisition does not invent a transfer between consecutive drops',()=>{
 const a=reverse({rosters:roster(),events:[event('p','1',null,10),event('p','2',null,20)]});
 assert.deepEqual(a.matchedSuffix,[event('p','2',null,20)]);
 assert.equal(a.continuityGaps[0].observedOwner,'2');assert.deepEqual(a.unresolvedPlayers,['p']);assert.equal(a.launchAllowed,false);
});
