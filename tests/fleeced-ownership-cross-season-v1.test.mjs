import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileCrossSeasonAnchors as reconcile} from '../fleeced-ownership-cross-season-v1.mjs';
function f(){const rows=()=>Array.from({length:32},(_,i)=>({roster_id:i+1,players:i===0?['p']:[]}));return {seasons:[{season:2024,rows:{17:rows()}},{season:2025,rows:{1:rows(),2:rows()}}],boundaries:[{fromSeason:2024,toSeason:2025,links:[{fromRosterId:'1',toRosterId:'1'}]}],timeline:{sourceRevision:'f',ownershipCoverageVerified:false,players:[{playerId:'p',events:[],draftSelections:[]}]},observations:{sourceRevision:'f',ownershipCoverageVerified:false,observed:2,matched:0,mismatched:0,unanchored:2,players:[{playerId:'p',observations:[1,2].map(week=>({season:2025,week,rosterIds:['1'],status:'no-event-anchor'}))}]}};}
test('retained roster evidence adds separate candidate anchors',()=>{const r=reconcile(f());assert.equal(r.candidateRetained,2);assert.equal(r.remainingUnanchored,0);assert.equal(r.ownershipCoverageVerified,false);});
test('same roster without corroborated link not enough',()=>{const x=f();x.boundaries[0].links=[];assert.equal(reconcile(x).remainingUnanchored,2);});
test('missing roster boundary never inferred',()=>{const x=f();x.seasons[0].rows[17].pop();assert.equal(reconcile(x).remainingUnanchored,2);});
test('intervening event prevents retained anchor',()=>{const x=f();x.timeline.players[0].events=[{season:2025,candidateWeek:2}];assert.equal(reconcile(x).candidateRetained,1);});
test('draft reset prevents retained anchor',()=>{const x=f();x.timeline.players[0].draftSelections=[{season:2025}];assert.equal(reconcile(x).remainingUnanchored,2);});
test('intermediate missing roster observation prevents anchor',()=>{const x=f();x.seasons[1].rows[2][0].players=[];assert.equal(reconcile(x).candidateRetained,1);});
test('original evidence unchanged',()=>{const x=f(),before=JSON.stringify(x.observations);reconcile(x);assert.equal(JSON.stringify(x.observations),before);});
