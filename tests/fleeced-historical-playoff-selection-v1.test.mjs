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

function later(week){
 const f=fixture(), rounds=[[[1,2],[4,6],[17,18],[20,22]],[[1,4],[17,20]],[[1,17]]];
 const bracket=rounds.flatMap((pairs,i)=>pairs.map(([a,b],j)=>({r:i+1,m:i*4+j+1,t1:a,t2:b,w:a,l:b,...(i===1?{t1_from:{w:j*2+1},t2_from:{w:j*2+2}}:i===2?{p:1}:{})})));
 const pairs=rounds[week-15];
 const matchups=pairs.flatMap((pair,i)=>pair.map((id,j)=>({roster_id:id,matchup_id:i+1,points:10-j,starters:['p'+id],players_points:{['p'+id]:10-j}})));
 matchups.push({roster_id:3,matchup_id:99,points:100,starters:['p3'],players_points:{p3:100}},{roster_id:5,matchup_id:99,points:99,starters:['p5'],players_points:{p5:99}});
 return {...f,week,completedThrough:week,wildcardMatchups:f.matchups,matchups,bracket};
}
for(const [week,count] of [[15,8],[16,4],[17,2]])test('verified round '+week+' excludes placement scores',()=>{const r=summarize(later(week));assert.equal(r.games.length,count);assert.equal(r.games.some(g=>['3','5'].includes(g.rosterId)),false);assert.equal(r.fullSeasonVerified,false);});
test('later round rejects contradictory scores and missing official participants',()=>{const f=later(17);f.matchups[0].points=0;assert.throws(()=>summarize(f),/score disagrees/);const g=later(16);g.bracket=g.bracket.filter(n=>n.r!==2);assert.throws(()=>summarize(g),/Incomplete official championship round/);});
