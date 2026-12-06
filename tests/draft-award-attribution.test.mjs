import test from 'node:test';
import assert from 'node:assert/strict';
import {auditedDraftEvidence} from '../netlify/functions/lib/trade-history-audited-draft-evidence.mjs';
import {awardDraftSelections,assertAuditedAwardDraftCoverage} from '../netlify/functions/lib/draft-award-attribution.mjs';
const leagueIds={2025:'1180251688940855296',2026:'1316867686394769408'};
const fixture=year=>{
 const e=auditedDraftEvidence[year],league={league_id:leagueIds[year],season:String(year)},draft={status:'complete',season:String(year)};
 return {league,draft,draftId:e.draft_id,picks:e.selections.map(p=>({round:p.round,pick_no:p.pick_no,draft_slot:p.column,roster_id:p.api_owner,player_id:p.player_id}))};
};
test('all 192 selections agree with independent transaction evidence; only six raw selecting rosters differ',()=>{
 const changed=[];
 for(const year of [2025,2026]){
  const f=fixture(year),rows=awardDraftSelections(f);
  assert.equal(rows.length,96);
  assertAuditedAwardDraftCoverage(f.league,rows);
  for(const r of rows){
   const evidence=auditedDraftEvidence[year].selections.find(p=>p.pick_no===r.pick_no);
   assert.equal(r.roster_id,String(evidence.owner));
   assert.equal(r.source_roster_id,evidence.api_owner==null?null:String(evidence.api_owner));
   assert.equal(r.player_id,evidence.player_id);
   assert.equal(r.draft_slot,evidence.column);
   assert.equal(r.round,evidence.round);
   if(r.roster_id!==r.source_roster_id)changed.push([year,r.pick_no,r.player_id,r.roster_id]);
  }
 }
 assert.deepEqual(changed,[[2025,9,'12504','13'],[2025,14,'12509','22'],[2025,41,'6911','14'],[2025,46,'12510','26'],[2025,73,'12641','2'],[2025,78,'12544','22']]);
});
test('known historical draft refuses missing, duplicate, contradictory or incomplete selection identities',()=>{
 for(const mutate of [
  f=>f.picks.pop(),f=>f.picks[0].player_id='999999',f=>f.picks[0].draft_slot=2,
  f=>f.picks[0].round=2,f=>f.picks[0].pick_no=2,f=>f.draft.status='drafting'
 ]){
  const f=fixture(2025);mutate(f);assert.throws(()=>awardDraftSelections(f),/DRAFT_AWARD_ATTRIBUTION/);
 }
 const f=fixture(2026);assert.throws(()=>assertAuditedAwardDraftCoverage(f.league,[]),/DRAFT_AWARD_ATTRIBUTION/);
 const rows=awardDraftSelections(f);assert.throws(()=>assertAuditedAwardDraftCoverage(f.league,[...rows,rows[0]]),/DRAFT_AWARD_ATTRIBUTION/);
});
test('2024 and unrelated draft IDs retain existing raw selection behavior',()=>{
 const f={league:{league_id:'1113982138841436160',season:'2024'},draft:{season:'2024'},draftId:'startup',picks:[{round:4,pick_no:107,draft_slot:11,roster_id:27,player_id:'999'}]};
 assert.deepEqual(awardDraftSelections(f),[{season:2024,round:4,pick_no:107,draft_slot:11,roster_id:'27',player_id:'999',draft_id:'startup'}]);
 const g=fixture(2025);g.draftId='unrelated';assert.equal(awardDraftSelections(g)[8].roster_id,'');
});
