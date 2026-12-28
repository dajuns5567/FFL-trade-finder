import test from 'node:test';
import assert from 'node:assert/strict';
import {historicalTimeline as build,playerTimeline as query} from '../fleeced-historical-timeline-v1.mjs';
function fixture(){const seasons=[[2024,'1113982138841436160'],[2025,'1180251688940855296'],[2026,'1316867686394769408']].map(([season,leagueId])=>({season,leagueId,rawEvents:[],events:[]}));const s=seasons[0],e={season:s.season,leagueId:s.leagueId,eventId:'t1',playerId:'p',completedAt:100,week:1,kind:'trade',fromRosterId:'1',toRosterId:'2'};s.rawEvents=[e,{...e,eventId:'t2',completedAt:200,kind:'commissioner',fromRosterId:'2',toRosterId:null}];s.events=[{...e,week:0}];return {seasons,sourceRevision:'fixture'};}
test('raw correction and exclusion retained',()=>{const s=build(fixture());assert.equal(s.rawCount,2);assert.equal(s.correctedCount,1);assert.equal(s.excludedCount,1);assert.deepEqual(s.players[0].events.map(e=>[e.sourceWeek,e.candidateWeek]),[[1,0],[1,null]]);});
test('unknown player not covered',()=>assert.equal(query(build(fixture()),'missing').data,null));
test('query copy isolated',()=>{const s=build(fixture());query(s,'p').data.events.length=0;assert.equal(query(s,'p').data.events.length,2);});
test('duplicate raw rejected',()=>{const f=fixture();f.seasons[0].rawEvents.push(f.seasons[0].rawEvents[0]);assert.throws(()=>build(f));});
test('untraceable corrected event rejected',()=>{const f=fixture();f.seasons[0].events[0].toRosterId='3';assert.throws(()=>build(f));});
test('incomplete chain rejected',()=>{const f=fixture();f.seasons.pop();assert.throws(()=>build(f));});
test('invalid timestamp rejected',()=>{const f=fixture();f.seasons[0].rawEvents[0].completedAt=0;assert.throws(()=>build(f));});
