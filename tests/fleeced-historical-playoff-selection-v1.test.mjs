import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeVerifiedPlayoffWeek as summarize} from '../fleeced-historical-playoff-selection-v1.mjs';
function fixture(){
 const rosters=Array.from({length:32},(_,i)=>({roster_id:i+1}));
 const conferenceById=Object.fromEntries(rosters.map(r=>[r.roster_id,r.roster_id<=16?'AFC':'NFC']));
 const regular=Object.fromEntries(rosters.map(r=>[r.roster_id,{record:{wins:13,losses:0,ties:0}}]));
 const pairs=[[1,17],[2,3],[4,5],[6,7],[18,19],[20,21],[22,23],[8,9],[10,11],[12,13],[14,15],[16,24],[25,26],[27,28],[29,30],[31,32]];
 const matchups=pairs.flatMap((pair,i)=>pair.map((id,j)=>({roster_id:id,matchup_id:i+1,points:10-j,starters:['p'+id],players_points:{['p'+id]:10-j}})));
 return {leagueId:'fixture',season:2026,sourceRevision:'fixture-v1',week:14,completedThrough:14,rosters,conferenceById,regular,matchups};
}
test('verified wildcard selection excludes bye and placement games without mutating input',()=>{const f=fixture(),before=JSON.stringify(f),r=summarize(f);assert.equal(r.games.length,12);assert.equal(r.teams.length,12);assert.equal(r.games.some(g=>['1','17','8'].includes(g.rosterId)),false);assert.equal(r.fullSeasonVerified,false);assert.equal(JSON.stringify(f),before);});
test('rejects unsupported seasons and incomplete weeks',()=>{assert.throws(()=>summarize({...fixture(),season:2027}),/Unsupported/);assert.throws(()=>summarize({...fixture(),completedThrough:13}),/Unsupported/);assert.throws(()=>summarize({...fixture(),week:15}),/Not a completed/);});
test('rejects incomplete schedule and ambiguous wildcard winner',()=>{const f=fixture();f.matchups.pop();assert.throws(()=>summarize(f),/Incomplete/);const g=fixture();g.matchups[3].points=g.matchups[2].points;assert.throws(()=>summarize(g),/winner not verified/);});
