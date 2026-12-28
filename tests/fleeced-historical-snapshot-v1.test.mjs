import test from 'node:test';
import assert from 'node:assert/strict';
import {historicalSnapshot as build,historicalQuery as query} from '../fleeced-historical-snapshot-v1.mjs';
function fixture(){return {sourceRevision:'fixture',mode:'expanded-candidate',credits:[],seasons:[[2024,'1113982138841436160'],[2025,'1180251688940855296'],[2026,'1316867686394769408']].map(([season,leagueId])=>({season,leagueId,games:Array.from({length:season===2026?15:17},(_,i)=>Array.from({length:i<13?32:[12,8,4,2][i-13]},(_,j)=>({week:i+1,rosterId:String(j+1),status:'complete',starterPoints:1,officialPoints:1,players:[{playerId:'p'+j,points:1}]}))).flat()}))};}
test('shared totals reconcile',()=>{const s=build(fixture());assert.equal(s.franchises.length,32);assert.equal(s.players.reduce((n,p)=>n+p.points,0),1320);assert.equal(s.productionTotalsVerified,false);});
test('player query returns franchise contributions',()=>{const r=query(build(fixture()),{kind:'player',id:'p0'});assert.equal(r.data.starts,49);assert.equal(r.data.contributions.length,3);});
test('franchise query shares totals',()=>assert.equal(query(build(fixture()),{kind:'franchise',id:'1'}).data.points,49));
test('missing player not zero',()=>assert.equal(query(build(fixture()),{kind:'player',id:'missing'}).data,null));
test('wrong chain rejected',()=>{const f=fixture();f.seasons[0].leagueId='wrong';assert.throws(()=>build(f));});
test('missing game rejected',()=>{const f=fixture();f.seasons[0].games.pop();assert.throws(()=>build(f));});
test('query cannot mutate source',()=>{const s=build(fixture());query(s,{kind:'player',id:'p0'}).data.points=0;assert.equal(query(s,{kind:'player',id:'p0'}).data.points,49);});
test('unknown query rejected',()=>assert.throws(()=>query(build(fixture()),{kind:'unknown',id:'1'})));
