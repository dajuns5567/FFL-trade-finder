import test from 'node:test';
import assert from 'node:assert/strict';
import {finishSystemicInquirerCopy,pruneRepeatedFanRhetoric} from '../netlify/functions/lib/inquirer-systemic-final-edit.mjs';
const echo="The Ravens fan club has opened a mock museum for this week's result.";
const facts="Alex Example scored 24.5 fantasy points, while Jordan Example recorded 12.0 points in the verified lineup.";
const filler=Array.from({length:26},(_,i)=>'This fixture preserves reporting detail number '+i+' for the remaining article word floor.').join(' ');
const make=(line=echo)=>({teams:[{roster_id:1,team_name:'Baltimore Ravens',inquirer_article:{headline:'Baltimore Ravens has a decision',sections:[{kind:'management',heading:'Management',paragraphs:['Alex Example scored 24.5 points.','Jordan Example scored 12.0 points.','The recorded difference was 12.5 points.']},{kind:'players',heading:'Players',paragraphs:[filler]},{kind:'sentiment',heading:'Sentiment',paragraphs:[line+' '+facts,'The recorded lineup offers sufficient evidence for an original discussion of the manager and the individual performance. The separate scoring contributions provide enough material to discuss the selection decisions without inventing a result or repeating a historical joke.']}]} }],league_overview:{sections:[{heading:'Baltimore Ravens faces a decision',blocks:[{heading:'Recap',paragraphs:['Baltimore Ravens needs a review. The road after Baltimore Ravens is mixed.']}]}],hot_takes:[{title:'Baltimore Ravens has a decision',take:'Baltimore Ravens keeps its options open.'}]}});
const prior=()=>make();
test('mechanical editing retains unique factual paragraphs and synchronized mirrors',()=>{
 const e=make(),a=e.teams[0].inquirer_article;
 finishSystemicInquirerCopy(e);
 assert.equal(a.headline,'Baltimore Ravens have a decision');
 assert.deepEqual(a.sections[0].paragraphs,['Alex Example scored 24.5 points.','Jordan Example scored 12.0 points. The recorded difference was 12.5 points.']);
 assert.deepEqual(a.paragraphs,a.sections.flatMap(s=>s.paragraphs));
 assert.equal(e.league_overview.sections[0].blocks[0].paragraphs[0],'Baltimore Ravens need a review. The road after Baltimore Ravens is mixed.');
 assert.equal(e.league_overview.hot_takes[0].take,'Baltimore Ravens keep its options open.');
 const saved=structuredClone(e);finishSystemicInquirerCopy(e);assert.deepEqual(e,saved);
});
test('historical contraction normalization removes only exact repeated rhetorical sentence',()=>{
 for(const line of [echo,echo.replace("week's","week’s")]){
  const e=make(line),old=prior(),saved=structuredClone(old);
  pruneRepeatedFanRhetoric(e,[old]);
  const a=e.teams[0].inquirer_article;
  assert.equal(a.sections[2].paragraphs[0],facts);
  assert.deepEqual(a.paragraphs,a.sections.flatMap(s=>s.paragraphs));
  assert.deepEqual(old,saved);
  const once=structuredClone(e);pruneRepeatedFanRhetoric(e,[old]);assert.deepEqual(e,once);
 }
});
test('unseen or wrong-roster prose, factual sentences and thin articles are retained',()=>{
 for(const old of [[],[{teams:[{...prior().teams[0],roster_id:2}]}]]){
  const e=make();pruneRepeatedFanRhetoric(e,old);assert.equal(e.teams[0].inquirer_article.sections[2].paragraphs[0],echo+' '+facts);
 }
 const factual=make(facts);pruneRepeatedFanRhetoric(factual,[make(facts)]);assert.equal(factual.teams[0].inquirer_article.sections[2].paragraphs[0],facts+' '+facts);
 const thin=make();thin.teams[0].inquirer_article.sections[1].paragraphs=['Short article.'];pruneRepeatedFanRhetoric(thin,[prior()]);assert.equal(thin.teams[0].inquirer_article.sections[2].paragraphs[0],echo+' '+facts);
});
