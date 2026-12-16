// Proposed standalone regression fixture; place under tests/ only in reviewed candidate.
// No execution authorized by this draft.
import test from 'node:test';
import assert from 'node:assert/strict';
import {composePostseasonRosterColumn} from '../netlify/functions/lib/inquirer-postseason-roster-column.mjs';
import {INQUIRER_TEAM_DESKS,inspectInquirerFormatContract} from '../netlify/functions/inquirer-format-contract.mjs';
function input(week,id,kinds=INQUIRER_TEAM_DESKS){
 return {roster_id:String(id),team_name:'Fantasy Team '+id,manager_name:'Manager '+id,
 points:0,opponent_points:99,opponent_name:'Forbidden Opponent',opponent_roster_id:'99',
 playoff_context:{championship_matchup:false,bye_week_matchup:week===14&&id===1,eliminated:id%2===0,eliminated_week:14},
 league_context:{record:{wins:7,losses:6,ties:0}},
 postseason_roster_facts:[{id:'p'+id,name:'Example Player '+id,season_avg:11,season_games:week,recent_form:{series:[{week,points:12.4}]}}],
 value_history_week:{baseline_value:15000,value:15200,delta:200},
 inquirer_article:{headline:'Incorrect loss',sections:kinds.map(kind=>({kind,heading:'Desk '+kind,paragraphs:['Incorrect loss to Forbidden Opponent.']}))}};
}
function formatIssues(week,out){
 return inspectInquirerFormatContract({week,teams:[out]}).filter(i=>i.id.startsWith('week4-team-')||i.id==='week4-missing-section-heading'||i.id==='week4-overstuffed-outlook');
}
test('restore every omitted mandatory postseason desk without changing surviving content',()=>{
 for(const week of [14,15,16,17])for(let id=1;id<=32;id++){
  const full=composePostseasonRosterColumn(input(week,id),{week,salt:id});
  for(const missing of [[],...INQUIRER_TEAM_DESKS.map(k=>[k]),['players','value'],['lede','outlook'],INQUIRER_TEAM_DESKS]){
   const original=input(week,id,INQUIRER_TEAM_DESKS.filter(k=>!missing.includes(k)));
   const saved=structuredClone(original),out=composePostseasonRosterColumn(original,{week,salt:id});
   assert.deepEqual(original,saved);
   assert.deepEqual(formatIssues(week,out),[]);
   assert.deepEqual(out.inquirer_article.sections.filter(s=>!missing.includes(s.kind)).map(s=>[s.kind,s.heading]),
    original.inquirer_article.sections.map(s=>[s.kind,s.heading]));
   if(!missing.length)assert.deepEqual(out,full);
   for(const desk of full.inquirer_article.sections){
    const actual=out.inquirer_article.sections.find(s=>s.kind===desk.kind);
    assert.deepEqual(actual.paragraphs,desk.paragraphs);
    if(!missing.includes(desk.kind))assert.deepEqual(actual,desk);
   }
   assert.match(out.inquirer_article.sections.find(s=>s.kind==='players').paragraphs.join(' '),/12\.4 fantasy points/);
   assert.doesNotMatch(out.inquirer_article.paragraphs.join(' '),/Forbidden Opponent|Incorrect loss/);
   if(!original.playoff_context.bye_week_matchup)assert.equal(out.opponent_roster_id,null);
  }
 }
});
test('duplicate and unknown desks remain rejectable',()=>{
 for(const kinds of [[...INQUIRER_TEAM_DESKS,'players'],[...INQUIRER_TEAM_DESKS,'unknown']]){
  const out=composePostseasonRosterColumn(input(15,2,kinds),{week:15});
  assert(formatIssues(15,out).some(i=>i.id==='week4-team-eight-desk-count'));
 }
});
test('regular season and championship game inputs unchanged by roster-only repair',()=>{
 const regular=input(13,1,['lede']);
 assert.equal(composePostseasonRosterColumn(regular,{week:13}),regular);
 const active=input(15,2,['lede']);active.playoff_context.championship_matchup=true;
 assert.equal(composePostseasonRosterColumn(active,{week:15}),active);
});
