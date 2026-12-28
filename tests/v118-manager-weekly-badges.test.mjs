import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../league-hub-v451.js',import.meta.url),'utf8');
const a=source.indexOf('function managerWeeklyBadgeOwner('),b=source.indexOf('function playersOfWeekHTML(',a);
assert.ok(a>=0&&b>a);
const context=vm.createContext({esc:String,date:String,weeklyAwardsCache:null,managerCache:null});
vm.runInContext(source.slice(a,b),context);
const render=(id,uid,records,assignments=[])=>context.managerWeeklyBadgesHTML(id,uid?{user_id:uid}:null,{records},assignments);
const badge=(title,roster_id,manager_user_id,extra={})=>({title,roster_id,manager_user_id,...extra});
const rec=(season,week,...manager_awards)=>({season,week,manager_awards,captured_at:'2026-12-24'});
test('explicit predecessor on the same roster never leaks onto successor profile',()=>{
 const data=[rec(2025,3,badge('Predecessor award','1','old')),rec(2026,4,badge('Successor award','1','new'))];
 assert.match(render('1','new',data),/Successor award/);
 assert.doesNotMatch(render('1','new',data),/Predecessor award/);
 assert.match(render('1','old',data),/Predecessor award/);
 assert.doesNotMatch(render('1','old',data),/Successor award/);
});
test('a verified explicit recipient retains awards after changing roster',()=>{
 const data=[rec(2024,4,badge('Former team award','2','new'))];
 assert.match(render('1','new',data),/Former team award/);
});
test('unidentified badge cannot be assigned by reused roster or display name',()=>{
 const data=[rec(2025,4,badge('Unknown award','1','',{manager_name:'Current manager'})),rec(2026,5,badge('No user field','1',undefined)),rec(2026,6,badge('Different user','1','someone'))];
 assert.match(render('1','new',data),/No weekly manager badges yet/);
});
test('missing profile identity cannot receive an award from current roster',()=>{
 assert.match(render('1','',[rec(2026,1,badge('Known award','1','new'))]),/No weekly manager badges yet/);
});
test('numeric identifiers normalize without changing exact identity comparison',()=>{
 const data=[rec(2026,4,badge('Matching badge','5',123)),rec(2026,5,badge('Different badge','1','0123'))];
 const html=render('1','123',data);assert.match(html,/Matching badge/);assert.doesNotMatch(html,/Different badge/);
});
test('verified award ordering, dates and provisional labels preserved; input is immutable',()=>{
 const data=[rec(2025,3,badge('Older','2','new')),rec(2026,5,badge('Newest','1','new',{provisional:true})),rec(2026,2,badge('Middle','1','new'))];
 const before=JSON.stringify(data),html=render('1','new',data);
 assert.ok(html.indexOf('Newest')<html.indexOf('Middle')&&html.indexOf('Middle')<html.indexOf('Older'));
 assert.match(html,/Current completed-week result, pending archival/);
 assert.match(html,/2025 Week 3.*2026-12-24/);
 assert.equal(JSON.stringify(data),before);
});
test('only manager weekly badge rendering uses the new predicate',()=>{
 const awards=source.slice(source.indexOf('function weeklyAwardCardsHTML('),a);
 assert.match(awards,/rec\.manager_awards/);
 assert.doesNotMatch(awards,/manager_user_id/);
 assert.match(source,/managerWeeklyBadgesHTML\(id,mgr\)/);
});

const assign=(season,roster_id,user_id,sleeper_id,source='primary-owner')=>({season,roster_id,user_id,sleeper_id,source});
test('legacy missing IDs retain badges only with exact name and unique verified season roster ownership',()=>{
 const data=[rec(2026,3,badge('Legacy award','16','',{manager_name:'Karp32'})),rec(2026,4,badge('Second legacy award','22','',{manager_name:'TomKatz'}))];
 const owners=[assign(2026,'16','old','Karp32'),assign(2026,'22','new','TomKatz'),assign(2025,'16','predecessor','Karp32'),assign(2026,'16','assistant','Co','co-owner')];
 assert.match(render('16','old',data,owners),/Legacy award/);assert.doesNotMatch(render('16','old',data,owners),/Second legacy award/);
 assert.match(render('22','new',data,owners),/Second legacy award/);assert.doesNotMatch(render('16','new',data,owners),/Legacy award/);
});
test('conflicting roster ownership, ambiguous name, mismatched season or co-owner-only evidence cannot assign',()=>{
 const data=[rec(2026,3,badge('Legacy award','16','',{manager_name:'Karp32'}))];
 const sole=assign(2026,'16','old','Karp32');
 for(const owners of [[sole,assign(2026,'16','new','Other')],[sole,assign(2026,'22','new','Karp32')],[assign(2025,'16','old','Karp32')],[assign(2026,'16','old','Different')],[assign(2026,'16','old','Karp32','co-owner')],[assign(2026,'22','old','Karp32'),assign(2026,'16','old','Different')]])assert.match(render('16','old',data,owners),/No weekly manager badges yet/);
});
test('recorded ID overrides even corroborated legacy fallback and duplicate identical evidence is harmless',()=>{
 const owners=[assign(2026,'16','old','Karp32'),assign(2026,'16','old','Karp32')];
 const data=[rec(2026,3,badge('Explicit award','16','other',{manager_name:'Karp32'})),rec(2026,4,badge('Legacy award','16','',{manager_name:'Karp32'}))];
 const html=render('16','old',data,owners);assert.match(html,/Legacy award/);assert.doesNotMatch(html,/Explicit award/);
 assert.match(render('25','other',data,owners),/Explicit award/);
 assert.equal((html.match(/Legacy award/g)||[]).length,1);
});
