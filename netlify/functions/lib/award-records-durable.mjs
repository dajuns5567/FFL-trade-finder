export const AWARD_RECORDS_PATH='value-history/league-awards/period-and-draft-records.json';
// Audited 2025 selecting-roster identities, PR #718 / comment 8112545969.
// Only the exact known stale ownership is corrected. No synthetic observations.
const auditedDraftOwners=new Map([
 ['2025|14|12509',['13','22']],
 ['2025|46|12510',['14','26']],
 ['2025|78|12544',['2','22']]
]);
export function normalizeHistoricalDraftOwner(row){
 if(!row)return row;
 const pair=auditedDraftOwners.get([row.season,row.pick_no,row.player_id].join('|'));
 return pair&&String(row.roster_id)===pair[0]?{...row,roster_id:pair[1]}:row;
}
const draftKey=x=>[x.season,x.roster_id,x.player_id,x.pick_no,x.captured_value].join('|');
// Keep the legacy public response bounded. The durable ledger opts into the full union.
export function mergeDraftRecords(previous=[],incoming=[],{retainAll=false}={}){
 const rows=[],seen=new Set();
 for(const sourceRow of [...previous,...incoming]){
  const row=normalizeHistoricalDraftOwner(sourceRow);
  if(!row||!Number.isFinite(Number(row.season))||!row.roster_id||!row.player_id||!Number(row.pick_no)||!Number.isFinite(Number(row.captured_value))||!Number.isFinite(Number(row.delta)))continue;
  const key=draftKey(row);if(!seen.has(key)){seen.add(key);rows.push(row)}
 }
 rows.sort((a,b)=>String(a.captured_at||'').localeCompare(String(b.captured_at||'')));
 return retainAll?rows:rows.slice(-5000);
}
export function mergeAwardPeriods(previous=[],incoming=[]){
 const byPeriod=new Map();
 for(const row of [...previous,...incoming])if(row&&typeof row.period==='string'&&row.period.length<=80&&Array.isArray(row.awards)&&row.awards.length&&!byPeriod.has(row.period))byPeriod.set(row.period,row);
 return [...byPeriod.values()].sort((a,b)=>String(a.period).localeCompare(String(b.period)));
}
export function nextAwardRecords(previous,observation,{retainAllDraftRecords=false}={}){
 const o=observation;
 if(!o||typeof o.award_period!=='string'||!o.award_period.trim()||o.award_period.length>80||
  !Array.isArray(o.award_winners)||o.award_winners.length!==20||new Set(o.award_winners.map(x=>x.key)).size!==20||
  !Array.isArray(o.draft_records)||!o.draft_records.length||o.draft_records.length>10000||
  !Number.isFinite(Date.parse(o.captured_at)))throw Error('Incomplete scheduled award records');
 const drafts=o.draft_records.map(x=>({season:Number(x.season),roster_id:x.roster_id==null?'':String(x.roster_id),player_id:String(x.player_id||''),
  pick_no:Number(x.pick_no),captured_value:Math.round(Number(x.captured_value)),delta:Math.round(Number(x.delta)),captured_at:o.captured_at}));
 const invalid=[],attributed=[],unattributed=[];
 for(const [index,x] of drafts.entries()){
  const fields=[];
  if(!Number.isInteger(x.season)||x.season<2020||x.season>2100)fields.push('season');
  if(!/^\d+$/.test(x.roster_id)||Number(x.roster_id)<1||Number(x.roster_id)>32)fields.push('roster_id');
  if(!/^\d+$/.test(x.player_id))fields.push('player_id');
  if(!Number.isInteger(x.pick_no)||x.pick_no<1||x.pick_no>512)fields.push('pick_no');
  if(!Number.isFinite(x.captured_value)||x.captured_value<0)fields.push('captured_value');
  if(!Number.isFinite(x.delta))fields.push('delta');
  // Sleeper can retain completed selections without an assigned roster.
  // The live award standings already exclude these picks. Preserve their
  // source identities separately; never infer ownership or credit a team.
  if(x.roster_id===''&&fields.length===1&&fields[0]==='roster_id'){
   unattributed.push({season:x.season,player_id:x.player_id,pick_no:x.pick_no,reason:'source-roster-unassigned'});
   continue;
  }
  if(fields.length)invalid.push({index,fields,season:x.season,roster_id:x.roster_id,player_id:x.player_id,pick_no:x.pick_no});
  else attributed.push(x);
 }
 if(invalid.length)throw Error('Invalid scheduled draft record: '+JSON.stringify({count:invalid.length,examples:invalid.slice(0,12)}));
 if(!attributed.length)throw Error('Incomplete scheduled award records: no attributable draft selections');
 const audit=new Map();
 for(const x of [...(previous?.unattributed_draft_records||[]),...unattributed]){
  const key=[x.season,x.player_id,x.pick_no].join('|');
  if(!audit.has(key))audit.set(key,x);
 }
 const awards=o.award_winners.map(x=>({key:String(x.key||''),title:String(x.title||''),roster_id:String(x.roster_id||''),detail:String(x.detail||'')}));
 return{schema_version:1,league_id:'1316867686394769408',source:'github-canonical-scheduled-award-records',latest_observation_at:o.captured_at,canonical_fingerprint:o.canonical_fingerprint,source_commit:o.source_commit,
  records:mergeDraftRecords(previous?.records||[],attributed,{retainAll:retainAllDraftRecords}),
  unattributed_draft_records:[...audit.values()],
  history:mergeAwardPeriods(previous?.history||[],[{period:o.award_period,captured_at:o.captured_at,awards}])};
}
export function verifiedAwardRecords(value){
 return value?.schema_version===1&&value?.league_id==='1316867686394769408'&&value?.source==='github-canonical-scheduled-award-records'&&Array.isArray(value.records)&&Array.isArray(value.history)?value:null;
}
