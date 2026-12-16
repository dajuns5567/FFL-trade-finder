import test from 'node:test';
import assert from 'node:assert/strict';
import {verifiedLeaguePlayoffWeek} from '../netlify/functions/lib/league-hub-verified-playoff-week.mjs';
import {completedLeagueWeekView} from '../netlify/functions/lib/league-completed-week.mjs';
import {completeHotSeatCoverage,selectHotSeat} from '../netlify/functions/lib/league-hot-seat.mjs';
const rosters=Array.from({length:32},(_,i)=>({roster_id:i+1,owner_id:'u'+(i+1)}));
const users=rosters.map(r=>({user_id:r.owner_id,display_name:r.owner_id}));
const conferenceById=Object.fromEntries(rosters.map(r=>[r.roster_id,r.roster_id<=16?'AFC':'NFC']));
const regular=Object.fromEntries(rosters.map(r=>[r.roster_id,{record:{wins:[1,17].includes(r.roster_id)?13:6,losses:[1,17].includes(r.roster_id)?0:7,ties:0}}]));
function rows(pairs){
 const out=pairs.flatMap(([a,b],i)=>[a,b].map((id,j)=>({roster_id:id,matchup_id:i+1,points:120-j*30,players_points:{['p'+id]:120-j*30},starters:['p'+id]})));
 return [...out,...rosters.filter(r=>!out.some(m=>m.roster_id===r.roster_id)).map(r=>({roster_id:r.roster_id,matchup_id:null,points:999,players_points:{['p'+r.roster_id]:999},starters:['p'+r.roster_id]}))];
}
const wild=rows([[2,3],[4,5],[6,7],[18,19],[20,21],[22,23],[1,17],[8,9]]);
const div=rows([[1,2],[4,6],[17,18],[20,22],[3,5]]);
const conf=rows([[1,4],[17,20],[2,6]]);
const final=rows([[1,17],[4,20]]);
const node=(r,t1,t2,extra={})=>({r,t1,t2,w:t1,l:t2,...extra});
const bracket=[node(1,1,2),node(1,4,6),node(1,17,18),node(1,20,22),node(2,1,4,{t1_from:{w:1},t2_from:{w:2}}),node(2,17,20,{t1_from:{w:3},t2_from:{w:4}}),node(2,2,6,{t1_from:{l:1},t2_from:{l:2}}),node(3,1,17,{p:1}),node(3,4,20,{p:3})];
const input=(week,matchups)=>({week,completedThrough:week,rosters,conferenceById,regular,matchups,wildcardMatchups:wild,bracket});
for(const [week,matchups,count] of [[14,wild,12],[15,div,8],[16,conf,4],[17,final,2]])test('verified championship field week '+week,()=>{
 const championship=verifiedLeaguePlayoffWeek(input(week,matchups));
 const view=completedLeagueWeekView({season:2026,week,matchups,rosters,users,championship,playerProjections:Object.fromEntries(rosters.map(r=>['p'+r.roster_id,100]))});
 assert.equal(view.teams.length,count);
 assert.equal(view.teams.filter(t=>t.won).length,count/2);
 assert.equal(view.teams.filter(t=>!t.won).length,count/2);
 assert.ok(view.teams.every(t=>t.points!==999));
 assert.equal(completeHotSeatCoverage(view),true);
 if(week===14)assert.ok(view.teams.every(t=>!['1','17','8','9'].includes(t.roster_id)));
 if(week===17)assert.equal(championship.champion,'1');
});
test('incomplete clock, tied wildcard, bad bracket and regular season cannot become playoffs',()=>{
 assert.throws(()=>verifiedLeaguePlayoffWeek({...input(14,wild),completedThrough:13}));
 assert.throws(()=>verifiedLeaguePlayoffWeek({...input(14,wild),week:1}));
 const tied=wild.map(m=>({...m,points:0}));
 assert.throws(()=>verifiedLeaguePlayoffWeek({...input(14,tied),wildcardMatchups:tied}));
 assert.throws(()=>verifiedLeaguePlayoffWeek({...input(17,final),bracket:bracket.filter(n=>n.p!==1)}));
});
test('2027 regular season returns to full field and rejects playoff metadata',()=>{
 const games=rows(Array.from({length:16},(_,i)=>[i*2+1,i*2+2]));
 const args={season:2027,week:1,matchups:games,rosters,users};
 assert.equal(completedLeagueWeekView(args).teams.length,32);
 assert.equal(completedLeagueWeekView({...args,championship:verifiedLeaguePlayoffWeek(input(17,final))}),null);
});
