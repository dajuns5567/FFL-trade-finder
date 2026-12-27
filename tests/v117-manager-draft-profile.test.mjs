import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../league-hub-v451.js',import.meta.url),'utf8');
const extract=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a+1);assert.ok(a>=0&&b>a);return source.slice(a,b)};
const code=extract('function awardDraftValueContext(', 'function awardStandings(');
const profile=extract('function managerHTML(', '\nlet leagueHubRenderGeneration');
const pick=(season,roster_id,player_id,pick_no=1)=>({season,roster_id,player_id,pick_no});
const owner=(season,roster_id,user_id,source='primary-owner')=>({season,roster_id,user_id,source});
const picks=[pick(2024,'1','old'),pick(2024,'2','moved'),pick(2025,'1','verified'),pick(2025,'3','unknown'),pick(2026,'1','new'),pick(2026,'4','missing')];
const assignments=[owner(2024,'1','former'),owner(2024,'2','current'),owner(2025,'1','current','verified-audit-owner'),owner(2025,'3','current','co-owner'),owner(2026,'1','current'),owner(2026,'4','current')];
const fmt=n=>n.toLocaleString('en-US');
function fixture(){
 const values={old:10000,moved:8000,verified:5000,unknown:9000,new:4000,missing:0};
 const ctx=vm.createContext({fmt,playerName:s=>s,esc:String,tradeValueNormalizationV130:{canonicalValue:a=>a.type==='pick'?1000:values[a.id],nearestSeason:()=>2027},awardYearFilters:{'best-draft':'2024','best-draft-pick':'2026'},managerCache:{current:[{roster_id:'1',user_id:'current'}],assignments,career:[]},draftCache:{draft_picks:picks},state:{allAssets:[]},managerNameForRoster:()=> 'Current',teamName:()=> 'Team',managerWeeklyBadgesHTML:()=>'',managerScoringRecordBadgesHTML:()=>'',awardHistory:[],selectedManagerId:''});
 vm.runInContext(code+'\n'+profile,ctx);
 return ctx;
}
test('career draft credit follows manager across rosters and excludes predecessor',()=>{
 const ctx=fixture(),r=ctx.managerDraftProfile('current',{draft_picks:picks},assignments,[]);
 assert.match(r.bdp.detail,/moved.*2024.*8,000.*\+7,000/);
 assert.equal(r.bd.detail,'17,000 cumulative current value from 3 drafted players');
 assert.deepEqual(Array.from(r.draftRatingRows,x=>x.detail),['8,000 cumulative current value from 1 drafted players','5,000 cumulative current value from 1 drafted players','4,000 cumulative current value from 1 drafted players']);
 assert.match(ctx.managerDraftProfile('former',{draft_picks:picks},assignments,[]).bdp.detail,/old/);
});
test('missing, conflicting and co-owner-only evidence never supplies draft credit',()=>{
 const ctx=fixture(),data={draft_picks:[pick(2025,'1','old'),pick(2025,'3','unknown'),pick(2025,'9','new')]};
 const r=ctx.managerDraftProfile('current',data,[...assignments,owner(2025,'1','other'),owner(2025,'1','current')],[]);
 assert.equal(r.bdp,null);assert.equal(r.bd,null);assert.equal(r.draftRatingRows[0].detail,'n/a');
 assert.equal(ctx.managerDraftProfile('current',data,[],[]).bd,null);
 assert.equal(ctx.managerDraftProfile('',data,assignments,[]).bd,null);
});
test('duplicate evidence does not duplicate values and absent canonical values are not guessed',()=>{
 const ctx=fixture(),data={draft_picks:[pick(2025,'1','verified'),pick(2026,'4','missing'),pick(2026,'1','new',0)]};
 const r=ctx.managerDraftProfile('current',data,[...assignments,assignments[2],owner(2025,'1','different','co-owner')],[]);
 assert.equal(r.bd.detail,'5,000 cumulative current value from 1 drafted players');assert.equal(r.draftRatingRows[1].detail,'n/a');
});
test('real profile renders career stats without mutating team award year filters',()=>{
 const ctx=fixture(),before=JSON.stringify(ctx.awardYearFilters),html=ctx.managerHTML('1',[],[]);
 assert.match(html,/Best Draft Pick.*moved/);assert.match(html,/Best Draft.*17,000 cumulative current value from 3 drafted players/);
 assert.match(html,/2024 Draft Rating.*8,000/);assert.doesNotMatch(html,/old •/);
 assert.equal(JSON.stringify(ctx.awardYearFilters),before);
 assert.doesNotMatch(profile,/currentAwards\(stats,draftCache\)/);
});
test('team awards still use roster attribution and their own filters',()=>{
 const team=extract('function awardStandings(', 'function currentAwards(');
 assert.match(team,/String\(p\.roster_id\)!==id/);
 assert.match(team,/String\(p\.roster_id\)===id/);
 assert.match(team,/awardYearFilters\['best-draft'\]/);
 assert.doesNotMatch(team,/managerDraftProfile/);
});
