import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileOwnershipObservations as reconcile} from '../fleeced-ownership-observations-v1.mjs';
function f(){return {seasons:[{season:2025,rows:{1:[{roster_id:1,players:['p','unknown']},{roster_id:2,players:[]}],2:[{roster_id:1,players:['p']},{roster_id:2,players:[]}],3:[{roster_id:1,players:[]},{roster_id:2,players:['p']}]}}],timeline:{ownershipCoverageVerified:false,sourceRevision:'fixture',players:[{playerId:'p',draftSelections:[{season:2025,rosterId:'1'}],events:[{season:2025,candidateWeek:2,eventId:'t',fromRosterId:'1',toRosterId:'2'}]}]}};}
test('draft anchor and same-week uncertainty preserved',()=>{const r=reconcile(f());assert.equal(r.matched,3);assert.equal(r.unanchored,1);assert.equal(r.ownershipCoverageVerified,false);});
test('later conflicting roster retained',()=>{const x=f();x.seasons[0].rows[3]=[{roster_id:1,players:['p']}];assert.equal(reconcile(x).mismatched,1);});
test('duplicate ownership observation not resolved arbitrarily',()=>{const x=f();x.seasons[0].rows[1][1].players=['p'];assert.equal(reconcile(x).ambiguous,1);});
test('missing roster data not free agency',()=>{const x=f();delete x.seasons[0].rows[1][1].players;assert.equal(reconcile(x).missingRosterRows,1);});
test('excluded event cannot create ownership anchor',()=>{const x=f();x.timeline.players[0].events[0].candidateWeek=null;assert.equal(reconcile(x).mismatched,1);});
test('duplicate roster rejected',()=>{const x=f();x.seasons[0].rows[1].push({roster_id:1,players:[]});assert.throws(()=>reconcile(x));});
