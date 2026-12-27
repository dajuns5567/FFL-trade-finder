import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';
import {auditedDraftEvidence} from '../netlify/functions/lib/trade-history-audited-draft-evidence.mjs';
import {draftAwardAttribution,draftAwardRows} from '../netlify/functions/lib/draft-award-attribution.mjs';

const leagueIds={2025:'1180251688940855296',2026:'1316867686394769408'};
function fixture(season){
 const e=auditedDraftEvidence[season],league={season,league_id:leagueIds[season]},
  draft={season,status:'complete',league_id:league.league_id,draft_id:e.draft_id},
  picks=e.selections.map(p=>({round:p.round,pick_no:p.pick_no,draft_slot:p.column,roster_id:p.api_owner,player_id:p.player_id}));
 return {league,season,draft,draftId:e.draft_id,picks,attribution:draftAwardAttribution(league,[draft])};
}
const corrections=[[9,'12504','','13','14'],[14,'12509','13','22','26'],[41,'6911','','14','14'],[46,'12510','14','26','26'],[73,'12641','','2','14'],[78,'12544','2','22','26']];
const changed=rows=>rows.filter(r=>r.roster_id!==r.source_roster_id).map(r=>[r.pick_no,r.player_id,r.source_roster_id,r.roster_id,r.original_roster_id]);

test('192 audited picks: exactly six corrected selecting rosters; selection and raw evidence preserved',()=>{
 for(const season of [2025,2026]){
  const f=fixture(season),before=JSON.stringify(f.picks),rows=draftAwardRows(f);
  assert.equal(rows.length,96);assert.equal(JSON.stringify(f.picks),before);
  assert.deepEqual(changed(rows),season===2025?corrections:[]);
  for(const [i,r] of rows.entries()){
   const p=f.picks[i],e=auditedDraftEvidence[season].selections[i];
   assert.deepEqual([r.season,r.round,r.pick_no,r.draft_slot,r.player_id,r.draft_id],[season,p.round,p.pick_no,p.draft_slot,p.player_id,f.draftId]);
   assert.equal(r.roster_id,String(e.owner));assert.equal(r.source_roster_id,String(p.roster_id||''));
   assert.match(r.original_roster_id,/^(?:[1-9]|[12][0-9]|3[012])$/);assert.match(r.draft_result_source,/verified audit/);
  }
 }
});
test('2024, other leagues and unaudited draft IDs retain exactly the legacy shape',()=>{
 const f=fixture(2025),draft={...f.draft,season:2024,draft_id:'legacy',league_id:'other'},league={season:2024,league_id:'other'},picks=[{round:1,pick_no:1,draft_slot:1,roster_id:null,player_id:'123'}];
 assert.equal(draftAwardAttribution(league,[draft]),null);
 assert.deepEqual(draftAwardRows({league,season:2024,draft,draftId:'legacy',picks,attribution:null}),[{season:2024,round:1,pick_no:1,draft_slot:1,roster_id:'',player_id:'123',draft_id:'legacy'}]);
 assert.equal(draftAwardAttribution({season:2025,league_id:'other'},[f.draft]),null);
 assert.equal(draftAwardRows({...f,draftId:'other'}).find(r=>r.pick_no===9).roster_id,'');
});
test('audited league fails closed on missing, duplicate or changed selection identities',()=>{
 const f=fixture(2025);
 assert.throws(()=>draftAwardAttribution(f.league,[]),/missing or ambiguous/);
 assert.throws(()=>draftAwardAttribution(f.league,[f.draft,f.draft]),/missing or ambiguous/);
 assert.throws(()=>draftAwardAttribution({...f.league,season:2026},[f.draft]),/season mismatch/);
 assert.throws(()=>draftAwardRows({...f,draft:{...f.draft,status:'drafting'}}),/incomplete or mismatched/);
 assert.throws(()=>draftAwardRows({...f,picks:f.picks.slice(1)}),/incomplete or mismatched/);
 for(const props of [{player_id:'99999'},{draft_slot:2},{round:2},{pick_no:2}]){
  const picks=f.picks.map((p,i)=>i===0?{...p,...props}:p);
  assert.throws(()=>draftAwardRows({...f,picks}),/selection identity mismatch/);
 }
 assert.throws(()=>draftAwardRows({...f,draft:{...f.draft,league_id:'other'}}),/incomplete or mismatched/);
});

// Execute the existing actual UI functions (not a duplicated ranking algorithm).
// Static fixture values test the transfer of award credit only; no valuation changes.
function uiContext(rows,values){
 const ui=readFileSync(new URL('../league-hub-v451.js',import.meta.url),'utf8');
 const region=(a,b)=>{const start=ui.indexOf(a),end=ui.indexOf(b,start+1);assert.ok(start>=0&&end>start);return ui.slice(start,end);};
 const fmt=n=>String(n),draftCache={draft_picks:rows};
 const context=vm.createContext({state:{teams:Array.from({length:32},(_,i)=>({id:i+1})),allAssets:[],players:{}},tradeValueNormalizationV130:{canonicalValue:a=>a.type==='player'?(values.get(a.id)||0):1000,nearestSeason:()=>2027},fmt,playerName:id=>id,awardYearFilters:{},draftCache,managerCache:{current:[],career:[],assignments:[]},awardHistory:[],selectedManagerId:'',esc:String,managerNameForRoster:String,teamName:String,managerWeeklyBadgesHTML:()=>'',managerScoringRecordBadgesHTML:()=>''});
 vm.runInContext(region('function awardDraftValueContext(','const tradeAdjustedAwardKeys=')+'\n'+region('function managerHTML(','let leagueHubRenderGeneration='),context);
 return context;
}
test('existing awards standings and manager profile render the same corrected team credit',()=>{
 const rows=[...draftAwardRows(fixture(2025)),...draftAwardRows(fixture(2026))],legacy=rows.map(r=>({...r,roster_id:r.source_roster_id})),values=new Map(rows.map(r=>[r.player_id,100+r.pick_no]));
 // Distinct fixture scores guarantee the six affected picks are visible.
 corrections.forEach((r,i)=>values.set(r[1],4000+i*100));
 const before=uiContext(legacy,values),after=uiContext(rows,values);
 for(const season of ['2025','2026','all']){
  for(const c of [before,after]){c.awardYearFilters['best-draft']=season;c.awardYearFilters['best-draft-pick']=season;}
  const old=before.currentAwards([],before.draftCache),now=after.currentAwards([],after.draftCache);
  const pick=key=>now.find(a=>a.key===key),prior=key=>old.find(a=>a.key===key);
  const serialized=x=>JSON.stringify(x);
  for(const a of now.filter(x=>!['best-draft','best-draft-pick'].includes(x.key)))assert.equal(serialized(a),serialized(prior(a.key)));
  if(season==='2026'){for(const key of ['best-draft','best-draft-pick'])assert.equal(serialized(pick(key)),serialized(prior(key)));continue;}
  assert.equal(pick('best-draft-pick').standings[0].roster_id,'22');
  for(const team of ['2','13','14','22','26']){
   const total=rows.filter(r=>r.roster_id===team&&(season==='all'||String(r.season)===season)).reduce((n,r)=>n+values.get(r.player_id),0);
   const standing=pick('best-draft').standings.find(r=>r.roster_id===team);
   assert.equal(standing.score,total);const html=after.managerHTML(team,[],[]);
   assert.ok(html.includes(standing.detail));const best=pick('best-draft-pick').standings.find(r=>r.roster_id===team);if(best)assert.ok(html.includes(best.detail));
  }
 }
});
test('league-hub read path uses shared audited attribution without modifying archives',()=>{
 const source=readFileSync(new URL('../netlify/functions/league-hub.mjs',import.meta.url),'utf8');
 const draft=source.slice(source.indexOf('async function draftAwards(){'),source.indexOf('async function githubDurableAwardRecords(){'));
 assert.match(draft,/draftAwardAttribution\(seasonLeague,drafts\)/);assert.match(draft,/draftAwardRows\(\{league:seasonLeague,season,draft,draftId:did,picks,attribution\}\)/);
 assert.doesNotMatch(draft,/\.setJSON\(|\.set\(|method:\s*['"]POST/);
});
