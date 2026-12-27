import assert from 'node:assert/strict';
import {test} from 'node:test';
import {auditedDraftEvidence} from '../netlify/functions/lib/trade-history-audited-draft-evidence.mjs';

test('actual league-hub GET drafts endpoint returns verified selections and fails closed on corrupted evidence',async()=>{
 const ids={2026:'1316867686394769408',2025:'1180251688940855296',2024:'1113982138841436160'},routes=new Map();
 for(const year of [2026,2025,2024]){
  const league={season:String(year),league_id:ids[year],previous_league_id:ids[year-1]||null},e=auditedDraftEvidence[year],
   draft={season:String(year),league_id:ids[year],draft_id:e?.draft_id||'1118967740322250752',status:'complete'},
   picks=e?e.selections.map(p=>({round:p.round,pick_no:p.pick_no,draft_slot:p.column,roster_id:p.api_owner,player_id:p.player_id})):
    [{round:1,pick_no:1,draft_slot:1,roster_id:7,player_id:'123'}];
  routes.set('/league/'+league.league_id,league);routes.set('/league/'+league.league_id+'/drafts',[draft]);
  routes.set('/draft/'+draft.draft_id,draft);routes.set('/draft/'+draft.draft_id+'/picks',picks);
 }
 const originalFetch=globalThis.fetch;let unexpected=[];
 globalThis.fetch=async(input,options={})=>{
  const u=new URL(input instanceof Request?input.url:String(input));
  if(u.origin!=='https://api.sleeper.app'||!routes.has(u.pathname.replace(/^\/v1/,''))||(options.method&&options.method!=='GET')){
   unexpected.push(u.toString());throw Error('Unexpected request in read-only fixture');
  }
  return Response.json(routes.get(u.pathname.replace(/^\/v1/,'')));
 };
 try{
  const {default:handler}=await import('../netlify/functions/league-hub.mjs');
  const req=()=>new Request('http://localhost/.netlify/functions/league-hub?drafts=1',{method:'GET'});
  let response=await handler(req());assert.equal(response.status,200);let payload=await response.json();
  assert.equal(payload.draft_picks.length,193);
  const rows=payload.draft_picks.filter(r=>r.season===2025);assert.equal(rows.length,96);
  assert.deepEqual(rows.filter(r=>r.roster_id!==r.source_roster_id).map(r=>[r.pick_no,r.roster_id]),[[9,'13'],[14,'22'],[41,'14'],[46,'26'],[73,'2'],[78,'22']]);
  assert.equal(payload.draft_picks.filter(r=>r.season===2026&&r.roster_id!==r.source_roster_id).length,0);
  assert.deepEqual(payload.draft_picks.find(r=>r.season===2024),{season:2024,round:1,pick_no:1,draft_slot:1,roster_id:'7',player_id:'123',draft_id:'1118967740322250752'});
  const path='/draft/'+auditedDraftEvidence[2025].draft_id+'/picks';routes.set(path,routes.get(path).slice(1));
  response=await handler(req());assert.equal(response.status,503);assert.equal((await response.json()).draft_picks,undefined);
  assert.deepEqual(unexpected,[]);
 }finally{globalThis.fetch=originalFetch;}
});
