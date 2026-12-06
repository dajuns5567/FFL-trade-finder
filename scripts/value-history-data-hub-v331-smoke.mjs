import fs from 'node:fs';
import vm from 'node:vm';
import { extractKtcSuperflexRankings } from '../netlify/functions/ktc-adapter.mjs';
import { emptyMonthBundle, parseMonthBundleText } from './value-history-archive-utils.mjs';
import { auditedDraftResultsForLeague, resolveHistoricalTradePick } from '../netlify/functions/lib/trade-history-draft-lineage.mjs';

const backendSource=fs.readFileSync('netlify/functions/value-history.mjs','utf8');
const pureSource=backendSource.replace(/^import .*$/gm,'').replace(/export \{[^}]+\};/,'').split('export default async')[0];
const context={console,Response,URL,setTimeout,clearTimeout,resolveHistoricalTradePick};context.globalThis=context;vm.createContext(context);
vm.runInContext(pureSource+`;globalThis.__vh={marketFromSnapshots,monthKey,baselineFor,leagueScore,weeklyPlayerRow,normalizeCompletedTrade};`,context,{filename:'value-history-pure.mjs'});
const {marketFromSnapshots,monthKey,baselineFor,leagueScore,weeklyPlayerRow,normalizeCompletedTrade}=context.__vh;

function assert(x,m){if(!x)throw new Error(m)}
const day=86400000;
const t0=Date.parse('2026-09-01T12:00:00Z');
const P=(id,value,overall,pos='RB',posRank=1)=>({id,value,overall,pos,posRank});
const snap=(days,rows)=>({t:new Date(t0+days*day).toISOString(),rows});
const snaps=[
  snap(0,[P('a',4000,100,'RB',20),P('b',7000,40,'WR',10),P('c',5000,80,'QB',15)]),
  snap(7,[P('a',4300,92,'RB',17),P('b',6800,44,'WR',11),P('c',5200,74,'QB',13)]),
  snap(30,[P('a',4700,82,'RB',14),P('b',6500,50,'WR',13),P('c',5500,65,'QB',10),P('rook',3600,130,'WR',35)]),
  // The 30D check needs a genuinely recorded comparison INSIDE its window.
  // Do not manufacture 30-day rank movement by comparing to the 335-day-old
  // snapshot; a legitimate previous observation is 21 days before day 365.
  snap(344,[P('a',6000,58,'RB',9),P('b',6100,66,'WR',17),P('c',6300,50,'QB',8)]),
  snap(365,[P('a',6100,55,'RB',8),P('b',5900,70,'WR',18),P('c',6400,48,'QB',7),P('rook',5200,88,'WR',22)])
];

assert(monthKey('2026-09-07T21:07:00Z')==='2026-09','month partition key incorrect');
assert(parseMonthBundleText('', '2026-09')===null,'blank monthly archive must be treated as recoverable corruption');
assert(parseMonthBundleText('{broken', '2026-09')===null,'invalid monthly archive JSON must be treated as recoverable corruption');
const validMonth=parseMonthBundleText(JSON.stringify({schema_version:1,league_id:'1316867686394769408',month:'2026-09',snapshots:[{t:'x'}]}),'2026-09');
assert(validMonth?.snapshots?.length===1,'valid monthly archive JSON must remain readable');
assert(emptyMonthBundle('2026-09').month==='2026-09','empty monthly archive recovery bundle must preserve month identity');
assert(baselineFor(snaps,Date.parse(snaps.at(-1).t),365)===snaps[0],'365-day baseline selection incorrect');

const m=marketFromSnapshots(snaps);
assert(m.has7&&m.has30&&m.has365,'period availability flags incorrect');
assert(m.periods['1D'],'1D market period missing');
assert(m.tracking_since===snaps[0].t,'tracking start incorrect');
assert(m.latest===snaps.at(-1).t,'latest snapshot incorrect');
assert(m.periods['1Y'].valueRisers[0].id==='a'&&m.periods['1Y'].valueRisers[0].delta===2100,'1Y value riser calculation incorrect');
assert(m.periods['1Y'].valueFallers[0].id==='b'&&m.periods['1Y'].valueFallers[0].delta===-1100,'1Y value faller calculation incorrect');
assert(m.periods['30D'].rankRisers.some(x=>x.id==='a'&&x.overallDelta>0),'30D rank risers missing');
assert(m.periods['30D'].rankFallers.some(x=>x.id==='b'&&x.overallDelta<0),'30D rank fallers missing');
assert(Array.isArray(m.periods['1D'].valueRisers)&&Array.isArray(m.periods['1D'].valueFallers),'1D mover lists missing');
assert(Array.isArray(m.periods['30D'].posRankRisers)&&Array.isArray(m.periods['30D'].posRankFallers),'positional-rank mover lists missing');
assert(Object.prototype.hasOwnProperty.call(m.marketRows[0],'posRankDelta7'),'market rows missing 7D positional-rank delta');
assert(Object.prototype.hasOwnProperty.call(m.marketRows[0],'posRankDelta30'),'market rows missing 30D positional-rank delta');
assert(Object.prototype.hasOwnProperty.call(m.marketRows[0],'posRankDelta365'),'market rows missing 1Y positional-rank delta');
assert(Object.prototype.hasOwnProperty.call(m.marketRows[0],'deltaAll'),'market rows missing all-time value delta');
assert(Object.prototype.hasOwnProperty.call(m.marketRows[0],'posRankDeltaAll'),'market rows missing all-time positional-rank delta');
assert(Object.prototype.hasOwnProperty.call(m.marketRows[0],'overallDelta7'),'market rows missing 7D overall-rank delta');
assert(Object.prototype.hasOwnProperty.call(m.marketRows[0],'delta1'),'market rows missing 1D value delta');
assert(Object.prototype.hasOwnProperty.call(m.marketRows[0],'posRankDelta1'),'market rows missing 1D positional-rank delta');
assert(leagueScore({sack:1,tkl_loss:1,qb_hit:1},{sack:4.5,tkl_loss:2.5,qb_hit:2.5})===9.5,'league scoring must preserve stacked IDP categories');
assert(weeklyPlayerRow({'p1':{stats:{sack:1}}},'p1').sack===1,'weekly player row extraction failed');
const exactDraftResults=new Map([['2028|1|2',{player_id:'rookie1',draft_slot:7,pick_no:7,draft_id:'d1',source:'Sleeper draft result + slot_to_roster_id'}]]);
const tradeSample=normalizeCompletedTrade({type:'trade',status:'complete',transaction_id:'t1',status_updated:Date.parse('2026-09-08T12:00:00Z'),roster_ids:[1,2],adds:{p1:1,p2:2},draft_picks:[{season:'2028',round:1,roster_id:2,owner_id:1}]},1,2026,{'1':'Alpha','2':'Beta'},exactDraftResults);
assert(tradeSample?.sides?.length===2,'completed trade normalization failed');
assert(tradeSample.sides.find(x=>x.roster_id==='1')?.player_ids?.[0]==='p1','trade player receiver mapping failed');
assert(tradeSample.sides.find(x=>x.roster_id==='1')?.picks?.[0]?.season==='2028','trade pick receiver mapping failed');
assert(tradeSample.sides.find(x=>x.roster_id==='1')?.picks?.[0]?.drafted_player_id==='rookie1','exact Sleeper draft-result mapping failed');
assert(tradeSample.team_names?.['1']==='Alpha','historical Sleeper team name mapping failed');
// Exercise actual normalized trade output, not just the isolated resolver.
const auditedDraftResults=auditedDraftResultsForLeague({league_id:'1180251688940855296',season:'2025'});
const evansTrade=normalizeCompletedTrade({type:'trade',status:'complete',transaction_id:'1244091805729824768',status_updated:Date.parse('2025-06-01T12:00:00Z'),roster_ids:[13,14],adds:{2216:14},draft_picks:[{season:'2025',round:1,roster_id:14,owner_id:13,previous_owner_id:14}]},1,2025,{'13':'Denver Doncos'},auditedDraftResults);
const evansPick=evansTrade.sides.find(x=>x.roster_id==='13')?.picks?.[0];
assert(evansPick?.original_roster_id==='14'&&evansPick.drafted_player_id==='12504'&&evansPick.draft_slot===9&&evansPick.pick_no===9,'actual normalized Evans trade must preserve original roster and resolve Kaleb Johnson at 1.09');
assert(evansPick.drafted_by_roster_id==='13'&&evansPick.received_by_roster_id==='13'&&evansPick.drafted_by_team_name==='Denver Doncos','Evans trade must identify the selecting roster and transaction recipient independently');
const laneTrade=normalizeCompletedTrade({type:'trade',status:'complete',transaction_id:'1245775460558708736',status_updated:Date.parse('2025-06-06T12:00:00Z'),roster_ids:[2,14],adds:{5086:14},draft_picks:[{season:'2025',round:3,roster_id:14,owner_id:2,previous_owner_id:14}]},1,2025,{'2':'Miami Dolphins'},auditedDraftResults);
const lanePick=laneTrade.sides.find(x=>x.roster_id==='2')?.picks?.[0];
const crossSeasonTrade=normalizeCompletedTrade({type:'trade',status:'complete',transaction_id:'synthetic-cross-season',status_updated:Date.parse('2024-12-01T12:00:00Z'),roster_ids:[2,14],draft_picks:[{season:'2025',round:3,roster_id:14,owner_id:2,previous_owner_id:14}]},12,2024,{'2':'Previous team label'},auditedDraftResults,{'2025':{'2':'Miami Dolphins'}});
assert(crossSeasonTrade.team_names['2']==='Previous team label'&&crossSeasonTrade.sides.find(x=>x.roster_id==='2').picks[0].drafted_by_team_name==='Miami Dolphins','cross-season trade must preserve trade-time names and use draft-season team for the actual selection');
assert(lanePick?.original_roster_id==='14'&&lanePick.drafted_player_id==='12641'&&lanePick.draft_slot===9&&lanePick.drafted_by_roster_id==='2'&&lanePick.drafted_by_team_name==='Miami Dolphins','Jaylin Lane must never be described as drafted by roster 14');
const lateTrade=normalizeCompletedTrade({type:'trade',status:'complete',transaction_id:'1384371029907890176',status_updated:1784423674496,roster_ids:[7,9],draft_picks:[{season:'2026',round:3,roster_id:6,owner_id:7,previous_owner_id:9}]},1,2026,{'7':'Cleveland Browns','9':'Houston Texans'},auditedDraftResultsForLeague({league_id:'1316867686394769408',season:'2026'}));
const latePick=lateTrade.sides.find(x=>x.roster_id==='7')?.picks?.[0];
assert(latePick?.received_by_roster_id==='7'&&latePick.drafted_by_roster_id==='9'&&latePick.drafted_by_team_name==='Houston Texans'&&latePick.settlement_status==='post_draft_no_player_transfer'&&latePick.draft_completed_at===1784423622788,'late trade must not attribute the selection or nonexistent player transfer to the pick recipient');
assert(!evansPick.settlement_status&&!lanePick.settlement_status,'pre-draft trades must retain their existing outcome treatment');
const ktcPlayers=Array.from({length:320},(_,i)=>({playerName:`Player ${i+1}`,position:['QB','RB','WR','TE'][i%4],superflexValues:{value:10000-i,rank:i+1}}));
const ktcParsed=extractKtcSuperflexRankings(`<script type="application/json" id="ktc-players">${JSON.stringify(ktcPlayers)}</script><script>var playersArray = JSON.parse(document.getElementById('ktc-players').textContent);</script>`);
assert(ktcParsed.rows.length===320,'KTC embedded JSON parser must recover the complete player universe');
assert(ktcParsed.rows[0].rank===1&&ktcParsed.rows.at(-1).rank===320,'KTC embedded JSON ranks are not preserved');
const rookieMarket=m.marketRows.find(x=>x.id==='rook');
assert(rookieMarket?.delta365===1600&&rookieMarket?.delta365Available===true&&
  rookieMarket?.delta365From===snaps[2].t,
  'new player must show only genuine first-observation-to-present movement, labelled available history, never pre-entry 365D coverage');

const ui=fs.readFileSync('value-history-v276.js','utf8');
const labelContext={};vm.createContext(labelContext);
const labelStart=ui.indexOf('function historicalPickSelectionLabel(p){'),labelEnd=ui.indexOf('function tradePickLabel(p,trade){');
assert(labelStart>=0&&labelEnd>labelStart,'historical pick selection labels missing');
vm.runInContext(ui.slice(labelStart,labelEnd)+';globalThis.label=historicalPickOutcomeLabel;',labelContext);
assert(labelContext.label(lanePick)==='Drafted by Miami Dolphins','Lane display must identify Miami as the drafting team');
assert(labelContext.label(latePick)==='Drafted by Houston Texans • Different from pick recipient • No player transfer in this trade','display must distinguish the drafting team from an onward recipient');
assert(labelContext.label({})==='Drafting team unverified','legacy missing evidence must not guess a drafting team');
for(const needle of [
  "['1D','7D','30D','90D','1Y','ALL']",
  'Biggest Value Risers',
  'Biggest Value Fallers',
  'Biggest Rank Risers',
  'Biggest Rank Fallers',
  'data-vh-market-period',
  'Full Market History Table',
  'Overall Rank — Last 30 Days',
  'Recent Changes',
  'All-Time Milestones',
  'Lowest ${esc(meta.pos)} Rank',
  'Overall #${r.overall}',
  "state.players?.[String(r.id)]?.team",
  'posRankDelta7',
  'posRankDelta30',
  'View history ↗',
  'vh-point-hit',
  'vh-chart-tooltip',
  'stroke="#e4b53f"',
  'vh-rank-line',
  'stroke:#e4b53f',
  'Overall rank',
  'Date',
  'vh-profile-info',
  'Fantasy team',
  'Current rank',
  'dateTime(r.t)',
  'Track my team',
  "root.addEventListener('click',handleContentClick)",
  "root.addEventListener('change',handleContentChange)",
  'vh-subnav-active',
  'Overall #${r.overall}',
  'same columns and data as Full Market History',
  'marketTableRowsMarkup(rows)',
  'currentView===\'team\'',
  'Similar Value Players',
  'Closest in Overall Value',
  'Nearest ${esc(target.pos)} Ranks',
  'slice(Math.max(0,vi-5),vi)',
  'slice(vi+1,vi+6)',
  'slice(Math.max(0,pi-5),pi)',
  'slice(pi+1,pi+6)',
  'vh-plot-hit',
  'data-vh-chart-series=',
  "hover=chartHoverLayer(clean,'rank'",
  "data.kind==='rank'?",
  'esc(data.label)',
  'esc(p.rank)',
  'Tracked since',
  "'1D','7D','30D','90D','1Y','ALL'",
  "period==='1D'",
  "if(period==='1D')return inRange",
  'View full list',
  'data-vh-view-all',
  'vh-modal-backdrop',
  'Top Value Risers',
  'Top Value Fallers',
  'Top Rank Risers',
  'Top Rank Fallers',
  "marketCache.periods?.[period]?.[category]",
  "filter(r=>owned.has(String(r.id)))",
  'Top Positional Rank Risers',
  'Top Positional Rank Fallers',
  'posRankRisers',
  'posRankFallers',
  'Value 1Y',
  'Value All',
  'Overall Δ 7D',
  'Pos Δ 1W',
  'Pos Δ All',
  'deltaAll',
  'posRankDeltaAll',
  'Between recorded snapshots',
  'refreshValue',
  'refreshPos',
  'Player value',
  'Date / time',
  'vh-filter-label',
  'History range',
  'vh-overall-cell',
  'vh-rank-arrow',
  'title="Overall rank improved in the last 7 days"',
  'title="Overall rank fell in the last 7 days"',
  'View history ↗',
  'vh-history-cue',
  'vh-refresh-metrics',
  'Value change',
  'rank change',
  '#valueHistory .vh-card-periods button:not(.secondary)',
  '#valueHistory .vh-search-wrap input:focus',
  'vh-control-row',
  'vh-mover-card',
  'vh-team-picker',
  '#valueHistory input[type="search"]:focus',
  '#valueHistory .vh-team-toolbar select:focus',
  'border-left:2px solid color-mix(in srgb,#e4b53f',
  'rgba(228,181,63,.30)',
  'vh-brand-title',
  'vh-similar-title',
  'vh-selected-divider',
  '-webkit-text-stroke:.7px #05070a',
  'background:transparent!important;border:0!important;box-shadow:none!important;border-radius:0!important',
  '#valueHistory .vh-value-axis{fill:currentColor;font-size:13px;font-weight:700',
  'text-transform:uppercase;color:#e4b53f!important',
  'Closest in Overall Value',
  'Nearest ${esc(target.pos)} Ranks',
  '${esc(playerName(id))}',  'vh-brand-copy',
  '#valueHistory #vhContent{display:grid;gap:16px}',
  '#valueHistory .vh-periods button:not(.secondary)',
  'background:var(--card)',
  'Value Δ 1D',
  'Pos Δ 1D',
  'Player pool',
  'Top ${p}',
  'marketPools',
  'teamPools',
  'applyMoverPool',
  'Full Market History Table',
  'vh-state-open',
  'vh-state-close',
  'scoring_milestones',
  'Highest points in a week',
  'Highest points in a season',
  'Highest PPG in qualifying season',
  'Sleeper weekly regular-season stats',
  'vh-metric-time',
  'dateTime(highPoint.t)',
  'dateTime(lowPoint.t)',
  'dateTime(bestOverallPoint.t)',
  'playerScoringCache',
  'target.overall',
  'target.value',
  '#valueHistory>.card{border:0!important;background:color-mix(in srgb,var(--card) 72%,#06080c)',
  '#valueHistory .vh-market-table summary',
  'align-content:center;justify-items:center;text-align:center;min-height:82px',
  'Overall Net Value',
  'teamNetFetch',
  'teamNetChart',
  'Simple addition of the selected team',
  'View full list',
  'vh-milestone-time',
  'No qualifying 8+ game season yet',
  'text-align:center;color:#e4b53f',
  'top:4px',
  'Search player history',
  'hasValidatedKtcSnapshot',
  'currentTeamNetStandings',
  'League Net Value Comparison',
  'data-vh-team-net-all',
  'All-time high',
  'All-time low',
  'vh-net-hit',
  'market history unavailable (',
  'Value Range',
  '.vh-value-chart{position:relative;padding-top:0;min-width:0}',
  'padding:10px 16px;min-width:0',
  "tradeBtn.textContent='Trade History'",
  'Completed Trade History',
  'Original Trade Analysis',
  'Raw asset total',
  'Value adjustment',
  'Trade-adjusted total',
  'vh-eval-scorebar',
  'background:#e4b53f!important',
  'data-vh-open-trade-history',
  "What's Happening With My Team",
  'data-vh-team-attribution',
  'data-vh-team-net-sort',
  '30D Rank Δ',
  'data-vh-trade-team',
  'Trade-linked team net-value points'
])assert(ui.includes(needle),'missing Value History UI feature: '+needle);

// Verify the actual manual Update callback, not adjacency of two cache
// assignments. Newer refresh consumers must also invalidate in-flight data.
const manualUpdate=ui.match(/document\.getElementById\('updateBtn'\)\?\.addEventListener\('click',\(\)=>\{([^\n]+?)\},\{passive:true\}\)/)?.[1];
assert(manualUpdate,'manual Update listener missing');
for(const operation of ['invalidatePlayerHistoryNavCache()','playerScoringCompleteAt.clear()','invalidateLiveMarketV97()','marketCache=null','marketIntelligenceGeneration++','marketInsightsCache=null','marketSignalCache=null','marketInsightsPending=null','marketSignalsPending=null','teamNetCache.clear()', "scheduleSnapshot(1000,'manual-update')"])
  assert(manualUpdate.includes(operation),'manual Update missing '+operation);
const scheduledAt=manualUpdate.indexOf("scheduleSnapshot(1000,'manual-update')");
assert(manualUpdate.indexOf('marketCache=null')<scheduledAt&&manualUpdate.indexOf('teamNetCache.clear()')<scheduledAt,'market and team caches must be cleared before scheduling a new observation');


// Rank tooltips now derive their label and historical rank from the same
// accessible, keyboard-navigable chart-series payload. Never require the
// obsolete per-point data-vh-rank-label attribute or silently drop hover data.
assert(ui.includes('function chartHoverLayer(rows,kind,')&&
  ui.includes('data-vh-chart-series="${overlay}"')&&
  ui.includes("hover=chartHoverLayer(clean,'rank'")&&
  ui.includes("rank:p[field]")&&
  ui.includes("data.kind==='rank'?")&&
  ui.includes('esc(data.label)')&&ui.includes('esc(p.rank)')&&
  ui.includes("['ArrowLeft','ArrowRight','Home','End']")&&
  ui.includes('showChartHover(hit,next,tip,wrap,wrap.getBoundingClientRect(),e)'),
  'rank history must preserve labeled, timestamped hover and keyboard navigation');

for(const forbidden of [
  'modeledPlayerValuesV319.build(',
  'section1V130.install(',
  'tradeFinderV168.generate',
  'tradeEvaluatorAnyTeam',
  'Value Adjustment='
])assert(!ui.includes(forbidden),'Value History must remain read-only relative to trade/value systems: '+forbidden);
assert(ui.includes('function tradeHistoryFair(give,recv,trade)'), 'Trade History must use an isolated historical evaluator adapter');
assert(ui.includes('scarcityPremium=legacy*(1-.25*elitePressure)'),'Trade History value adjustment must preserve the shared centerpiece-scarcity premium');
assert(ui.includes('packageGapFloor=rawGap>0?rawGap*(.50+.50*ew)*(1-.70*elitePressure):0'),'Trade History value adjustment must preserve the shared package-gap floor');
assert(ui.includes('Math.min(Math.max(scarcityPremium,packageGapFloor),depthCap)'),'Trade History value adjustment must stay aligned with the shared evaluator depth cap');
assert(!ui.includes('centerpieceProximityCap'),'Trade History must not reintroduce the stale solve-for-gap centerpiece proximity cap');
assert(ui.includes('retroactiveTradeHistoryPickValue(asset,trade)'), 'Trade History retroactive pick timing adapter missing');
assert(ui.includes("window.tradeValueNormalizationV130?.canonicalValue"),'Trade History current player and pick display must use the exact active evaluator canonical value function');
assert(ui.includes('function currentPickRows()'),'Value History must capture live canonical draft-pick values for future exact trade history');
assert(ui.includes('function currentTeamRows(playerRows=currentRows())'),'Value History must capture authoritative per-team net totals at snapshot time');
assert(ui.includes('function teamTradeNetEvents(teamId,netData,period)'),'Track My Team must identify completed trades against authoritative net-value points');
assert(ui.includes('function teamNetPointTradeMap(teamId,points)'),'Overall Net Value chart must map completed trades to authoritative team data points');
assert(ui.includes("hover=chartHoverLayer(pts,'net'")&&
  ui.includes('trades:tradeMap?.get(String(p.t))||null')&&
  ui.includes('const linked=p.trades||null')&&
  ui.includes("data.kind==='net'?"),
  'trade-linked Overall Net Value points must retain their trade context in the shared chart hover series');
assert(ui.includes('Observed team net-value change from prior authoritative snapshot'),'Overall Net Value tooltip must display observed net-value movement tied to the point');
assert(ui.includes('not an assumption that the trade alone caused the change'),'Overall Net Value tooltip must preserve non-causal attribution language');
assert(ui.includes("p?.teamSnapshot===true"),'trade-linked team events must never use legacy reconstructed net points');
assert(ui.includes("tm>prevMs&&tm<=curMs"),'completed trades must be bracketed by the actual before/after team snapshots they are linked to');
assert(ui.includes("What's Happening With My Team"),'approved Track My Team attribution heading missing');
assert(!ui.includes('What Moved My Team'),'legacy team attribution heading must be removed');
assert(!ui.includes('${teamTradeImpactCard(trackedTeamId)}'),'standalone Recent Trade Impact card must not duplicate trade events');
assert(ui.includes('The snapshot change is observed team net-value movement, not an assumption that the trade alone caused the move.'),'trade-linked net movement must include non-causal attribution language');
assert(ui.includes("body:JSON.stringify({league:'1316867686394769408',rows,picks,teams,source,valuation_model:HISTORY_VALUATION_MODEL})"),'Value History snapshot POST must include separate player, pick, and team ownership totals');
assert(ui.includes('const recorded=Number(asset.historyRecordedValue)'),'Trade History must prefer recorded historical pick values before retroactive fallback');
assert(ui.includes('vh-assets-title'),'Trade History must visually emphasize Assets received');
assert(ui.includes('function tradeOriginalAssets(side,trade)')&&
  ui.includes('tradeOriginalAssets(sideA,trade)')&&ui.includes('tradeOriginalAssets(sideB,trade)'),
  'Trade Evaluator analysis must evaluate both original traded packages with the correct historical trade context');
assert(ui.includes('return Number.isFinite(season)&&season>2000?season+1:null'),'retroactive Trade History nearest draft year must roll from the trade season');
assert(ui.includes('function tradeHistoryPickTimingFactor(year,round,nearestYear)'),'Trade History distance-based pick timing helper missing');
assert(ui.includes('Math.max(0,y-base)'),'Trade History pick distance must be measured from trade-season nearest draft year');
const vhSandbox={window:{},state:{allAssets:[]}};
const vhTradeHelpers=ui.match(/function tradeHistoryNearestDraftYear\(trade\)[\s\S]*?function historicalPlayerValue/);
assert(vhTradeHelpers,'Trade History historical draft timing helpers could not be isolated for regression testing');
vm.runInNewContext(vhTradeHelpers[0].replace(/function historicalPlayerValue[\s\S]*/,''),vhSandbox);
assert(vhSandbox.tradeHistoryNearestDraftYear({season:2024})===2025,'2024 Trade History nearest draft year must be 2025');
assert(vhSandbox.tradeHistoryNearestDraftYear({season:2025})===2026,'2025 Trade History nearest draft year must be 2026');
assert(vhSandbox.tradeHistoryNearestDraftYear({season:2026})===2027,'2026 Trade History nearest draft year must be 2027');
assert(Math.abs(vhSandbox.tradeHistoryPickTimingFactor(2025,1,2025)-1)<1e-9,'2025 pick in a 2024 trade must receive nearest-year timing');
assert(Math.abs(vhSandbox.tradeHistoryPickTimingFactor(2026,1,2025)-0.88)<1e-9,'2026 pick in a 2024 trade must be one year farther away');
assert(Math.abs(vhSandbox.tradeHistoryPickTimingFactor(2027,2,2025)-Math.pow(.88,2))<1e-9,'2027 non-R1 pick in a 2024 trade must be two years farther away');
assert(ui.includes('Math.pow(.88,Math.max(0,y-base))'),'retroactive Trade History must preserve the existing 12% per-year discount cadence');
assert(ui.includes('(y===2027&&r===1)?1.03:1'),'retroactive Trade History must preserve the existing 2027 R1 premium without giving it to 2026');
assert(ui.includes("const historical=side?historicalPlayerValue(side,asset.id):null"),'Original Trade Analysis players must use stored at-time-of-trade values');
assert(ui.includes("return historical==null?null:historical"),'Original Trade Analysis must not substitute current player values when history is missing');
assert(ui.includes("if(asset.type==='pick'&&completedHistoricalPick(asset))return retroactiveTradeHistoryPickValue(asset,trade);"),'Hindsight historical unresolved picks must retain isolated historical pick handling');
assert(ui.includes("return currentEvaluatorValue(asset);"),'Hindsight must continue using today current values for current outcome assets');
assert(ui.includes('text-align:center'),'Trade History time headers must be centered');
assert(ui.includes('function hindsightAnalysis(trade)'),'Trade History Hindsight evaluator missing');
assert(ui.includes("Looking back on trades with today's current value."),'Hindsight description must use the approved current-value wording');
assert(ui.includes("Historical value unavailable"),'Original Trade Analysis must report unavailable historical results rather than fabricate a score');
assert(ui.includes("value==null?'N/A':fmt(value)"),'Original Trade Analysis missing asset values must display N/A');
assert(ui.includes("These trades occurred before Trade History was established"),'pre-history Original Trade Analysis disclaimer missing');
assert(ui.includes("N/A means this trade occurred before reliable Trade History player values were established, so no historical player value is guessed."),'incomplete Original Trade Analysis description must contain the pre-history N/A disclaimer');
assert(ui.includes('function fairWithValue(give,recv,valueFn)'),'Trade History must expose one shared parameterized fairness adapter');
assert(ui.includes('const depth=Math.max(0,otherRaw-otherTop)'),'Trade History fairness adapter must mirror the active evaluator depth-cap logic');
assert(ui.includes('counterElitePressure(otherAssets)'),'Trade History fairness adapter must mirror the active evaluator elite-counter pressure');
assert(ui.includes('function tradeHistoryFair(give,recv,trade){return fairWithValue'), 'original Trade Evaluator Analysis must use the shared current fairness algorithm with historical values');
assert(ui.includes('function hindsightFair(give,recv,trade){return fairWithValue'), 'Hindsight must use the same fairness algorithm as original Trade Evaluator Analysis');
assert(ui.includes('const f=tradeHistoryFair(bReceived,aReceived,trade)'), 'historical Trade Evaluator must use the shared Trade History fairness adapter');
assert(ui.includes('<h4>Hindsight</h4>'),'Trade History Hindsight detail must remain available');
assert(!ui.includes('<h3>Fleeced Trade Breakdown</h3>'),'redundant Fleeced Trade Breakdown wrapper heading must be removed');
assert(ui.includes('return hindsightSection(trade)'),'Hindsight must render directly without the redundant outer breakdown card');
assert(ui.includes('vh-trade-toggle-active'),'selected Trade History detail controls must use the dedicated gold active state');
assert(ui.includes('function compactTradePlayerMeta(id)'),'compact Trade History player rows must include position and NFL team metadata');
assert(ui.includes('function historicalValueComparisonSection(trade)'),'Historical Value Comparison must be a distinct final Trade History section');
assert(ui.includes('function historicalDraftSlotLabel(p)'),'Trade History must format completed rookie selections from Sleeper round and draft slot');
assert(ui.includes("String(slot).padStart(2,'0')")&&ui.includes("historicalDraftSlotLabel(p)"),'completed rookie pick labels must use Sleeper round + draft_slot notation');
assert(ui.includes('function historicalPickOwnershipLabel(p,trade)'),'Historical Value Comparison must expose draft-pick ownership/origin context');
assert(ui.includes("meta:\`From ${slotLabel||\`${p.season} R${p.round}\`} • ${ownership} • ${historicalPickOutcomeLabel(p)}\`"),'converted picks in Historical Value Comparison must show exact rookie slot, original ownership and verified drafting team');
assert(!ui.includes("${p.season}.${String(p.pick_no).padStart(2,'0')}"),'Trade History must not display Sleeper overall pick_no as year.slot');

assert(ui.includes("${open.hindsight?tradeValuePresentation(trade):''}${open.original?tradeEvaluatorSection(trade):''}${anyOpen?historicalValueComparisonSection(trade):''}"),'Trade History expanded order must remain Hindsight, Original Analysis, then Historical Value Comparison');
assert(!ui.includes('Historical player snapshot unavailable'),'redundant unavailable snapshot header label must not be shown');
assert(!ui.includes('historical pick fallback'),'internal retroactive pick fallback wording must remain hidden');
assert(!ui.includes('Historical value change compared with what each side ultimately holds from the deal today.'),'Fleeced Trade Breakdown description must be removed');
assert(ui.includes('function completedHistoricalPick(asset)'),'Hindsight must detect already-historical draft picks');
assert(ui.includes('if(asset.type===\'pick\'&&completedHistoricalPick(asset))return retroactiveTradeHistoryPickValue(asset,trade);'),'historical Hindsight picks must not fall through to live current/future pick valuation');
assert(ui.includes('function tradeResultScoreboard(teamA,totalA,teamB,totalB,score,label)'),'Trade History must render prominent adjusted-total scoreboards');
assert(ui.includes('Winner • trade-adjusted total'),'winner/loser hierarchy must emphasize final adjusted totals');
assert(ui.includes('Current outcome detail'),'Hindsight must present current outcome package detail beneath the scoreboard');
assert(ui.includes('.vh-trade-list{display:grid;gap:16px}')&&ui.includes('.vh-trade-card{border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line))'),'completed trades must keep clear separation while using compact spacing and the current thin gold border');
assert(ui.includes('.vh-trade-card{border:1px solid color-mix(in srgb,#e4b53f 42%,var(--line))'),'completed trade cards need distinct thin gold outer borders');
assert(!ui.includes('nearest-year retroactive frame'),'retroactive pick-frame mechanics must remain hidden from user-facing text');
assert(ui.includes('vh-driver-heading')&&ui.includes('Biggest positive drivers')&&ui.includes('Biggest negative drivers'),'Track My Team driver headings must use Fleeced themed headers');
assert(ui.includes('vh-driver-chart')&&ui.includes('View history ↗')&&ui.includes('data-vh-player'),'Track My Team drivers must link to player Value History with the on-brand View history action');
assert(ui.includes('vh-history-cue')&&ui.includes('View history ↗'),'Full Market History must show inline View history cues');
assert(!ui.includes('<th class="vh-chart-col">Chart</th>'),'Full Market History must not render a separate Chart column');
assert(ui.includes('.vh-player-link:hover')&&ui.includes('color:#e4b53f'),'Value History player links must turn Fleeced gold on hover/focus');
assert(ui.includes('vh-trade-toggle:after')&&ui.includes('content:"Open"')&&ui.includes('content:"Close"'),'Trade History analysis toggles must look clearly selectable and expose Open/Close state');
assert(ui.includes('vh-original-title')&&ui.includes('Original Trade Analysis'),'Original Trade Analysis heading must use Fleeced gold themed text');
assert(ui.includes('vh-player-name-line')&&ui.includes('View history ↗'),'Value History links must place View history directly beside player names');
assert(ui.includes('background:color-mix(in srgb,var(--card) 72%,#06080c)'),'Trade History heading background must match the Value History panel background');
assert(ui.includes('content:"Open"')&&ui.includes('content:"Close"'),'Trade History toggles must show Open/Close state labels');
assert(!ui.includes("open.hindsight?'▴':'▾'")&&!ui.includes("open.original?'▴':'▾'"),'Trade History toggles must not show arrow glyphs');
assert(ui.includes('vh-history-compare-title')&&ui.includes('Historical value comparison'),'Historical Value Comparison must use Fleeced themed heading text');
assert(ui.includes('vh-view-history')&&ui.includes('View history ↗'),'Mover lists must replace View chart with on-brand View history action');
assert(ui.includes('<details class="vh-card vh-market-table" open>'),'Full Market History Table must default open');
assert(ui.includes('.vh-trade-date{display:inline;color:inherit;background:transparent;box-shadow:none'),'Trade History date/time must not use a yellow highlight background');
assert(ui.includes('fitValueHistoryCellText')&&ui.includes('vh-fit-text-guard'),'Overflowing player-profile text must shrink within fixed cells');
assert(ui.includes('vh-trade-filter-toolbar')&&ui.includes('text-align:center'),'Trade History filter labels must center over their select bars');
assert(ui.includes('background-position:calc(100% - 17px)')&&ui.includes('appearance:none'),'Trade History select arrows must be inset from the right edge');
assert(ui.includes('.vh-trade-filter-toolbar .vh-trade-reset{height:44px'),'Trade History reset button must align with filter bars');
assert(ui.includes('.vh-view-history{white-space:nowrap;padding:4px 0')&&ui.includes('border:0!important')&&ui.includes('background:transparent!important'),'Value History View history actions must not use pill/oval styling');
assert(ui.includes('.vh-player-link .vh-history-cue{color:#e4b53f!important}'),'Full Market History View history cue must use Fleeced gold');
assert(ui.includes("root.querySelectorAll('.vh-profile-primary h2,.vh-profile-fact small,.vh-profile-fact b"),'Player and fantasy-team text fitting must use local profile-cell selectors');
assert(ui.includes('el.scrollWidth>el.clientWidth'),'Text fitting must react only to actual overflow');
assert(ui.includes('overflow:hidden'),'Value History profile cells must preserve their dimensions while fitting text');
assert(ui.includes('data-vh-trade-year')&&ui.includes('data-vh-trade-month'),'Trade History must provide year and month filters');
assert(ui.includes('data-vh-trade-reset')&&ui.includes('Reset filters'),'Trade History must provide a reset-filters control');
assert(ui.includes('vh-receives-label')&&ui.includes('Receives'),'Trade History compact team sides must label received assets clearly');
assert(ui.includes("tradeYearFilter=''")&&ui.includes("tradeMonthFilter=''"),'Trade History month/year filters must remain client-side UI state');
assert(ui.includes('openPlayer:(id)=>'),'Value History must expose a navigation-only player opener for Player Values');
assert(!ui.includes('<div class="vh-assets-title">Assets received</div>'),'redundant Fleeced Trade Breakdown Assets Received block must be removed');
assert(ui.includes("${open.hindsight?tradeValuePresentation(trade):''}${open.original?tradeEvaluatorSection(trade):''}${anyOpen?historicalValueComparisonSection(trade):''}"),'Trade History expanded sections must render Hindsight first, Original Trade Analysis second, and Historical Value Comparison last');
assert(ui.includes('Overall #'),'Trade History received-player metadata must show current overall rank');
assert(ui.includes('posRank'),'Trade History received-player metadata must show current positional rank');
assert(!ui.includes('Current evaluator rationale'),'Trade History evaluator section must not render the written rationale block');
assert(!ui.includes('state.assetsA='),'Trade History must not overwrite Trade Evaluator Team A selections');
assert(!ui.includes('state.assetsB='),'Trade History must not overwrite Trade Evaluator Team B selections');
assert(!ui.includes('pickValue=function'),'Trade History must not replace draft-pick valuation logic');
assert(!ui.includes('window.pickValue='),'Trade History must never overwrite shared current/future pickValue');
assert(!ui.includes('tradeValueNormalizationV130.canonicalValue='),'Trade History must never overwrite canonical current/future valuation');
assert(!ui.includes('draftPickProjection92='),'Trade History must never overwrite shared draft-pick projection logic');
assert(!ui.includes('YEAR_DISCOUNT92='),'Trade History must not modify the shared current/future draft-pick year discount');
assert(ui.includes("tradeBtn.dataset.tab='tradeHistory'"),'Trade History must be a separate top-level tab');
assert(ui.includes("tradeDetailState=new Map()"),'Trade History expansion state must be maintained independently per trade');
assert(ui.includes('data-vh-trade-toggle="hindsight"'),'Trade History must expose an independent Hindsight toggle');
assert(ui.includes('data-vh-trade-toggle="original"'),'Trade History must expose an independent Original Trade Analysis toggle');
assert(ui.includes("open.hindsight?tradeValuePresentation(trade):''"),'Hindsight detail must render only when selected');
assert(ui.includes("open.original?tradeEvaluatorSection(trade):''"),'Original Trade Analysis must render only when selected');
assert(ui.includes("anyOpen?historicalValueComparisonSection(trade):''"),'Historical Value Comparison must stay hidden until either detail section is opened');
assert(ui.includes('vh-compact-trade'),'Trade History collapsed cards must retain a compact asset summary');



const backend=fs.readFileSync('netlify/functions/value-history.mjs','utf8');
assert(!backend.includes('rows.push({id,value,season,round'),'stored picks must remain outside player rows so player history/rank calculations stay isolated');
assert(backend.includes("MONTH_INDEX_PREFIX='indexes/'"),'partitioned all-time index missing');
assert(!backend.includes('CANONICAL_HISTORY_ORIGIN'),'Value History must not depend on a cross-site Netlify proxy');
assert(backend.includes("ARCHIVE_RAW='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/value-history-data/value-history'"),'durable GitHub Value History archive source missing');
assert(backend.includes("url.searchParams.get('archive_export')==='1'"),'Value History archive export endpoint missing');
assert(backend.includes('archiveAllSnapshots()'),'archived snapshots are not merged into player/team history');
assert(backend.includes('archiveSnapshot(item)'),'market history does not read durable archived snapshots');
assert(backend.includes("function archiveRelativePath(path)"),'archive snapshot paths must normalize branch-root prefixes');
assert(backend.includes("p.startsWith('value-history/')?p.slice('value-history/'.length):p"),'archive-only startup must not double-prefix value-history paths after a Netlify account switch');
assert(backend.includes("archiveJson(archiveRelativePath(item.path))"),'market archive reads must use normalized GitHub paths');

assert(backend.includes("'github-archive+netlify-live'"),'history source does not expose archive/live merge state');
assert(backend.includes("function safeStore(){try{return store()}catch"),'Value History reads must survive Netlify Blob store initialization failure');
assert(backend.includes("'github-archive'"),'Value History must support archive-only history when the live Blob layer is unavailable');
assert(backend.includes("components:{"),'Value History health response must expose independent component diagnostics');
assert(backend.includes("githubArchive:{reachable:"),'Value History health must report GitHub archive reachability separately');
assert(backend.includes("netlifyLive:{reachable:"),'Value History health must report Netlify live-buffer reachability separately');
assert(backend.includes("const archiveSnaps=await archiveAllSnapshots();"),'Value History read paths must load the durable GitHub archive independently of Netlify Blobs');
assert(backend.includes("history_source:historySource"),'Trade History must expose its historical-value source separately from raw Sleeper trade audits');
assert(backend.includes('const {trades,live_trade_feed}=await importedCompletedTrades({forceLive});')&&
  backend.includes('async function importedCompletedTrades({forceLive=false}={})'),
  'Trade History must load immutable historical trades plus optional fresh Sleeper completed transactions');

assert(backend.includes("url.searchParams.get('market')==='1'"),'market summary endpoint missing');
assert(backend.includes('LEGACY_INDEX_KEY'), 'legacy V330 history compatibility missing');
assert(backend.includes("url.searchParams.get('team_net')==='1'"),'Track My Team net-value history endpoint missing');
assert(!backend.includes("reason:'unchanged'"),'Value History must not suppress completed calculations just because the fingerprint matches the prior snapshot');
assert(!backend.includes("latest?.fingerprint===fp"),'Value History must record each completed player-value calculation as its own timestamped observation');
assert(backend.includes("const fp=fingerprint(rows,picks,teams);"),'Value History may retain fingerprints for snapshot integrity without using them for deduplication');
assert(backend.includes("url.searchParams.get('trades')==='1'"),'completed trade history endpoint missing');
assert(backend.includes('function cleanPicks(picks)'),'Value History backend must sanitize stored pick snapshots separately from player rows');
assert(backend.includes('function cleanTeams(teams)'),'Value History backend must sanitize team totals separately from player rows');
assert(/const snapshot=\{version:5,league:LEAGUE,t,fingerprint:fp,source,\s*valuation_contract:source==='scheduled'\?SCHEDULED_VALUATION_CONTRACT:null,\s*valuation_model:valuationModel,rows,picks,teams\}/.test(backend),'Value History must persist canonical player/pick/team rows, scheduled contract and independently verified exact valuation-model identity');
assert(backend.includes('await appendIndex(s,key,t);'),'Value History write must persist the snapshot index before reporting success');
assert(!backend.includes("try{await appendIndex(s,key,t)}catch"),'Value History must not silently report success for an unindexed snapshot');
assert(backend.includes('histPickMap=pickMap'),'completed trade history must read pick values from the exact historical snapshot');
assert(backend.includes('then_picks:thenPicks.values'),'completed trade history must expose recorded pick values to Trade History');
assert(backend.includes('async function completedTradeHistory(s,{forceLive=false}={})')&&
  backend.includes("completedTradeHistory(s,{forceLive:url.searchParams.get('trades_fresh')==='1'})"),
  'completed Trade History must support a safe explicit fresh-fetch mode without losing the historical archive');
assert(backend.includes('TRADE_AUDIT_SEASONS'),'Sleeper imported multi-season trade audit source missing');
assert(backend.includes('exactDraftResultMap'),'exact Sleeper draft-result mapping missing');
assert(backend.includes('const combinedDraftResults=new Map(),ambiguous=new Set()'),'historical Sleeper draft results must be combined across imported league seasons');
assert(backend.includes('normalizeCompletedTrade(tx,week,bundle.season,tx.__live_trade?')&&
  backend.includes('{...bundle.teamNames,...liveTeamNames}:bundle.teamNames,combinedDraftResults,draftSeasonTeamNames)')&&
  backend.includes('const draftSeasonTeamNames=Object.fromEntries(seasonBundles.map(b=>[String(b.season),b.teamNames]))'),
  'historical and live trades must retain cross-season draft results and correct trade-time team identities');
assert(!backend.includes('bundle.teamNames,bundle.draftResults'),'historical trade resolution must not be limited to the transaction season draft list');
const lineageSource=fs.readFileSync('netlify/functions/lib/trade-history-draft-lineage.mjs','utf8');
assert(backend.includes('auditedDraftResultsForLeague(league)')&&backend.includes('resolveCompletedDraftResults({draft,draftId,picks,tradedPicks})')&&lineageSource.includes('draft?.slot_to_roster_id')&&lineageSource.includes('if(actualOwner!==expected)continue')&&lineageSource.includes('p.archive.owner!==owner||p.live.owner!==owner'),'draft-result mapping must use verified original pick ownership, never roster numbers as positions or uncorroborated board metadata');
assert(backend.includes("TRADE_AUDIT_SEASONS=[2024,2025,2026]"),'2024–2026 linked trade audit coverage missing');
assert(backend.includes('closestSnapshotItem'),'trade history must use stored Value History snapshots rather than fabricated historical values');
assert(backend.includes("async function getTeamNetHistory(s,playerIds,teamId='')"),'team net-value history must accept a team-specific authoritative snapshot key');
assert(backend.includes('snap?.teams||[]'),'team net-value history must prefer stored team ownership totals when available');
assert(backend.includes('teamSnapshot:true'),'authoritative team net points must be identified explicitly');
assert(backend.includes('teamSnapshot:false'),'legacy current-roster reconstructions must remain distinguishable from authoritative team snapshots');
assert(backend.includes('scoringMilestones(playerId)'),'Sleeper scoring milestones endpoint integration missing');
assert(backend.includes("qualifyingSeasonMinimumGames:8"),'8-game qualifying season rule missing');
assert(backend.includes("league?.scoring_settings"),'league scoring settings are not used for milestones');
assert(backend.includes("V346_KTC_CUTOFF_MS=Date.parse('2026-09-08T05:23:00.000Z')"),'V346 KTC cutoff missing');
assert(backend.includes('scrubV346KtcContamination(s)'),'V346 history scrub missing');
assert(backend.includes('writeFilteredIndexes(s,keep)'),'V346 history reindex missing');
assert(backend.includes("V499_BAD_TIMES=new Set(['2026-09-19T23:38:30.077Z','2026-09-20T06:20:50.829Z','2026-09-20T06:23:39.657Z','2026-09-20T12:25:37.233Z','2026-09-20T16:31:11.607Z','2026-09-20T19:29:04.241Z','2026-09-20T22:29:01.016Z'])"),'V499 requested Value History timestamps missing');
assert(backend.includes('scrubV499UserRequestedSnapshots(s)'),'V499 Netlify live-buffer cleanup missing');
assert(backend.includes('!isKnownBadHistoryTime(snap.t)'),'known-bad timestamps must be filtered defensively from Netlify live reads');
const archiveValueHistorySource=fs.readFileSync('scripts/archive-value-history.mjs','utf8');
assert(archiveValueHistorySource.includes('V499_BAD_TIMES.has(t)'),'durable archive must refuse re-archiving V499-deleted timestamps');

assert(ui.includes('scheduleSnapshot(0,snapshotSourceFromUrl())'),'first snapshot is not attempted immediately on site load with source tagging');
assert(ui.includes('function snapshotPreconditions()')&&ui.includes('Object.keys(state.players).length<100'),'Value History capture must wait for usable site player state without depending on a specific ranking source');
assert(!ui.includes("Object.keys(state.players).length<100||!hasValidatedKtcSnapshot()"),'Value History player snapshots must not be blocked by the KTC-specific validation gate');
assert(ui.includes("const rows=currentRows();"),'Value History must copy the site already-calculated player values into each snapshot');
assert(!ui.includes("keepalive:true"),'Value History POST must not use browser keepalive because the expanded snapshot payload can exceed keepalive body limits');
assert(ui.includes("body:JSON.stringify({league:'1316867686394769408',rows,picks,teams,source,valuation_model:HISTORY_VALUATION_MODEL})"),'Value History POST must send the completed player snapshot payload');
assert(ui.includes("else if(currentView==='player'&&currentPlayerId)loadPlayer(currentPlayerId);"),'successful Value History writes must refresh the currently viewed player chart immediately');
assert(ui.includes("try{picks=currentPickRows()}catch"),'draft-pick snapshot enrichment must never block the core player snapshot');
assert(ui.includes("try{teams=currentTeamRows(rows)}catch"),'team snapshot enrichment must never block the core player snapshot');
assert(ui.includes("if(firstRows.length<100){scheduleSnapshot(2000,source);return false}")&&ui.includes("if(rows.length<100||!sameSnapshotRows(firstRows,rows)){scheduleSnapshot(2000,source);return false}"),'player rows must be the only required snapshot payload and must be stable before optional enrichment');
assert(ui.indexOf("const rows=currentRows();")<ui.indexOf("try{picks=currentPickRows()}catch"),'stable core player snapshot must be built before optional pick enrichment');
assert(ui.indexOf("const rows=currentRows();")<ui.indexOf("try{teams=currentTeamRows(rows)}catch"),'stable core player snapshot must be built before optional team enrichment');
assert(ui.includes("scheduleSnapshot(1000,'manual-update')"),'Update-triggered value recalculation must schedule a new historical observation');
assert(ui.includes("scheduleSnapshot(1000,'manual-update')"),'post-update snapshot is not scheduled promptly');
const updateSource=fs.readFileSync('netlify/functions/update.mjs','utf8');
assert(updateSource.includes("failedSources=diagnostics.filter(result=>!result.ok)"),'consensus refresh is not checking all source failures');
assert(updateSource.includes("integrityReady=results.length>=7&&failedSources.length===0"),'consensus replacement is not gated on all required sources');
assert(updateSource.includes("sources:integrityReady?sources:{}"),'partial consensus refresh can replace the prior validated source set');
assert(backend.includes("V348_BAD_WINDOWS"),'V348 exact contaminated timestamp windows missing');
assert(backend.includes("scrubV348ConsensusContamination(s)"),'V348 contaminated timestamp scrub missing');
assert(backend.includes("V380_BAD_WINDOW"),'V380 requested 9/9 11:30 PM Eastern scrub window missing');
assert(backend.includes("scrubV380PartialWeekSnapshot(s)"),'V380 requested partial-week Value History scrub missing');
assert(backend.includes("scrubV381PartialWeekHistory(s)"),'V381 complete partial-week contamination scrub missing');
assert(backend.includes("V391_BAD_WINDOW"),'V391 requested timestamp scrub window missing');
assert(backend.includes("scrubV391RequestedTimestamp(s)"),'V391 requested timestamp scrub missing');
assert(backend.includes("source=['scheduled','page-load','manual-update']"),'Value History snapshot source audit tag missing');
const fanRankedSource=fs.readFileSync('netlify/functions/fanranked-adapter.mjs','utf8');
assert(fanRankedSource.includes("sort((a,b)=>b.value-a.value"),'FanRanked current ranking is not rebuilt from current market values');
assert(fanRankedSource.includes(".map((row,index)=>({rank:index+1"),'FanRanked current ranking is not reassigned contiguously');
const teamContextOwner368=fs.readFileSync('team-context-owner-map-v368.js','utf8');
assert(teamContextOwner368.includes("'detroit lions':'729929924969865216'"),'Detroit Lions projection identity must resolve through its stable Sleeper user ID');
assert(teamContextOwner368.includes("const byOwner=new Map((state.teams||[]).map(t=>[String(t.owner||''),t]))"),'owner adapter must resolve current rosters by Sleeper owner ID rather than mutable team names');
assert(teamContextOwner368.includes("Projection owner mapping incomplete"),'owner-ID projection mapping must fail closed if a stable owner cannot be resolved');
assert(teamContextOwner368.includes("mapped 32/32 by Sleeper owner ID"),'owner adapter must expose successful 32/32 owner mapping health');
const siteV17=fs.readFileSync('netlify/functions/site-v17.mjs','utf8');
assert(siteV17.includes('/team-context-v90.js?v=90'), 'frozen team-context runtime cache key must remain unchanged');
assert(siteV17.includes('/team-context-owner-map-v368.js?v=368'), 'owner-ID identity adapter must load immediately after frozen team context');
const siteV29=fs.readFileSync('netlify/functions/site-v29.mjs','utf8');
const indexHtml=fs.readFileSync('index.html','utf8');
assert(/\/value-history-v276\.js\?v=[^"'<>\s]+/.test(siteV29),'production shell must load Value History with an explicit cache-bust key');
assert(/\/fleeced-theme-v274\.css\?v=[^"'<>\s]+/.test(siteV29),'production shell must load the Fleeced theme with an explicit cache-bust key');
assert(/\/fleeced-presentation-v413\.js\?v=[^"'<>\s]+/.test(siteV29),'production shell must load the presentation runtime with an explicit cache-bust key');
assert(/\/fleeced-home-v424\.js\?v=[^"'<>\s]+/.test(siteV29),'production shell must load the Home runtime with an explicit cache-bust key');
assert(indexHtml.includes('data-tab="home"')&&indexHtml.includes('id="home" class="tab"'),'Home must be a first-class default tab');
assert(indexHtml.includes('<h2>Trade Evaluator</h2>'),'Trade Evaluator title must use final capitalization');
assert(indexHtml.includes('Select assets to trade and review up to 250 recommended trades'),'Home Trade Finder description must match');
assert(indexHtml.includes('Evaluate fairness of specific trade packages'),'Home Trade Evaluator description must match');
assert(indexHtml.includes('Review real trades, analysis at the time of trade, and see how that trade looks in hindsight'),'Home Trade History description must match');
assert(indexHtml.includes('Historical value hub, risers, fallers, team value analysis, and more'),'Home Value History description must match');
assert(indexHtml.includes('id="homeTopPlayers"')&&indexHtml.includes('id="homeValueRisers"'),'Home must expose current top players and 7D riser summary slots');
assert(/\/trade-select-all-v165\.js\?v=[^"'<>\s]+/.test(siteV29),'production shell must load Select All with an explicit cache-bust key');
const playerUiAssets=[...siteV29.matchAll(/\/ui-player-values-v139\.js\?v=(\d+)/g)];
assert(playerUiAssets.length===1&&Number(playerUiAssets[0][1])>=541,'production shell must load exactly one Player Values UI revision 541 or newer');
assert(/\/nonblocking-consensus-v277\.js\?v=[^"'<>\s]+/.test(siteV29),'production shell must load consensus completion runtime with an explicit cache-bust key');
const archiveWriter=fs.readFileSync('scripts/archive-value-history.mjs','utf8');
assert(archiveWriter.includes("dataBranch='value-history-data'"),'archive writer must target the durable data branch');
assert(archiveWriter.includes('Archive Value History snapshot'),'archive writer snapshot commit path missing');
assert(archiveWriter.includes('months/'),'archive writer monthly bundle persistence missing');
assert(archiveWriter.includes("getStore({name:'fll-value-history-v2',siteID:netlifySiteId,token"),'archive writer must read the production Blob store directly instead of depending on anonymous access to an SSO-protected site');
assert(archiveWriter.includes("source:'netlify-blobs-direct'"),'archive writer direct Blob source marker missing');
assert(archiveWriter.includes('Durable Value History archive verification failed after write'),'archive writer must verify the durable index after persistence');
assert(archiveWriter.includes('verification missing snapshot'),'archive writer must verify the exact newly written snapshot exists in the durable index');
assert(archiveWriter.includes('verification unreadable snapshot'),'archive writer must read back the exact newly written snapshot before reporting success');
assert(archiveWriter.includes('configure NETLIFY_BLOBS_TOKEN repository secret'),'archive writer must provide an actionable SSO-authentication failure');
assert(archiveWriter.includes("isKnownBadSnapshot"),'V380/V381 scrubbed partial-week points must be blocked from durable archive ingestion');
assert(archiveWriter.includes("V494_BAD_WINDOW")&&archiveWriter.includes("2026-09-16T04:57:00.000Z"),'requested 2026-09-16 00:57 EDT through 2026-09-19 15:37 EDT points must be blocked from re-archive');
assert(archiveWriter.includes("V495_BAD_TIMES")&&archiveWriter.includes("2026-09-19T21:47:21.051Z"),'known unstable 2026-09-19 17:47:21 EDT scheduled point must be blocked from re-archive');
assert(backend.includes("V495_BAD_TIMES")&&backend.includes("2026-09-19T21:47:21.051Z"),'known unstable scheduled point must be filtered from history reads');
assert(archiveWriter.includes("V496_BASELINE_T='2026-09-19T22:01:38.323Z'"),'durable Value History archive must reject every snapshot before the verified 2026-09-19 18:01:38 EDT baseline');
assert(archiveWriter.includes("V498_BAD_TIMES=new Set(['2026-09-19T23:09:48.738Z'])"),'durable archive must permanently reject the invalid 2026-09-19 19:09:48 EDT scheduled snapshot');
assert(backend.includes("V498_BAD_TIMES=new Set(['2026-09-19T23:09:48.738Z'])"),'active Value History reads/live storage must permanently filter the invalid 2026-09-19 19:09:48 EDT scheduled snapshot');
assert(backend.includes('scrubV498InvalidScheduledSnapshot(s)'),'live Value History storage must physically scrub the invalid 19:09:48 EDT scheduled snapshot');
assert(archiveWriter.includes("SCHEDULED_VALUATION_CONTRACT='precision-idp-runtime-20260919'"),'scheduled durable snapshots must require the current valuation contract');
assert(archiveWriter.includes("String(s.valuation_contract||'')===SCHEDULED_VALUATION_CONTRACT"),'scheduled archive validation must reject snapshots produced by stale valuation runtimes');
assert(backend.includes("V496_BASELINE_T='2026-09-19T22:01:38.323Z'"),'active Value History reads must begin at the verified 2026-09-19 18:01:38 EDT baseline');
assert(/getAllTeamWeekMovement\s*\(s(?:\s*,|\s*\))/.test(backend),'Value History must expose canonical all-team weekly movement for Inquirer reuse');
assert(backend.includes("url.searchParams.get('team_net_all')==='1'"),'Value History must retain the all-team movement endpoint');
assert(backend.includes("period:exactSeven?'7D':'AVAILABLE'"),'Team weekly movement must label partial tracking as AVAILABLE instead of falsely claiming seven days');
assert(backend.includes("scrubV496BaselineReset(s)"),'live Value History buffer must scrub every pre-baseline snapshot');
assert(backend.includes("isV496PreBaseline"),'pre-baseline Value History points must be filtered from all active history reads');
assert(backend.includes("V494_TRADE_REFERENCE_MINUTE='2026-09-19T22:01'"),'in-window Trade History must use the verified 2026-09-19 18:01 EDT reference minute');

assert(archiveWriter.includes("V391_BAD_WINDOW"),'V391 removed timestamp must be blocked from durable archive re-ingestion');
assert(archiveWriter.includes('rebuildMonthBundleFromSnapshots(month)'),'monthly archive writer must recover from blank/corrupt/incomplete month files using authoritative indexed snapshots');
assert(archiveWriter.includes('rebuildMonthBundleFromSnapshots(month)'),'monthly archive writer must rebuild corrupt bundles from indexed snapshots rather than discard history');
assert(archiveWriter.includes('Rebuild append-only Value History monthly archive'),'monthly archive writes must rebuild from append-only indexed snapshot files');
assert(archiveWriter.includes('archive must never shrink'),'durable archive verification must reject any history shrink');
assert(archiveWriter.includes('indexedMonthTimes'),'monthly bundle verification must include every indexed timestamp');
assert(backend.includes('always backfill any indexed timestamp missing from a bundle'),'history reads must recover indexed points even if a monthly bundle is incomplete');
const headlessRefresh=fs.readFileSync('scripts/value-history-headless-refresh.mjs','utf8');
const valueHistoryUi=fs.readFileSync('value-history-v276.js','utf8');
assert(headlessRefresh.includes("sleeper?.complete===true"),'scheduled headless refresh must wait for verified Sleeper history completion');
assert(headlessRefresh.includes("consensus?.complete===true")&&headlessRefresh.includes("consensus?.ok===true")&&headlessRefresh.includes("successful)>=7"),'scheduled headless refresh must require an authoritative successful 7/7 consensus refresh');
assert(headlessRefresh.includes("window.valueHistoryV331")&&headlessRefresh.includes("vh.currentRows()"),'scheduled headless refresh must capture the same exported site-calculated currentRows used by Value History');
assert(valueHistoryUi.includes("window.__fllValueRefresh?.inFlight"),'interactive Value History snapshots must wait until the full valuation refresh is complete');
assert(valueHistoryUi.includes("sameSnapshotRows(firstRows,rows)"),'interactive Value History snapshots must verify stable canonical rows before persistence');
assert(headlessRefresh.includes("sameRows(first.rows,second.rows)"),'scheduled headless snapshots must verify stable canonical rows before persistence');
assert(headlessRefresh.includes("page.waitForTimeout(1500)"),'scheduled headless snapshots must observe a stability interval before persistence');
assert(headlessRefresh.includes("window.__fllValueRefresh"),'scheduled headless readiness must honor the full valuation refresh in-flight marker');
assert(headlessRefresh.includes("refresh?.phase==='complete'"),'scheduled headless readiness must require the canonical valuation refresh to reach the completed phase');
assert(headlessRefresh.includes("canonical.playerValue?.(asset),expected"),'scheduled snapshots must verify every captured player against the live canonical Player Values API');
assert(headlessRefresh.includes("valueParityMismatches"),'scheduled snapshots must fail closed when captured values diverge from the canonical Player Values scale');
assert(headlessRefresh.includes("first.modeledVersion===second.modeledVersion"),'scheduled snapshots must keep the modeled-value runtime version stable across the capture interval');
const consensusRuntime=fs.readFileSync('nonblocking-consensus-v277.js','utf8');
assert(consensusRuntime.includes("setValueRefresh277({inFlight:true,phase:'core'"),'valuation refresh must expose core-load in-flight state before async work begins');
assert(consensusRuntime.includes("setValueRefresh277({inFlight:false,phase:'complete'"),'valuation refresh must expose completed state only after consensus-derived values are rebuilt');
assert(valueHistoryUi.includes("currentPickRows,currentTeamRows"),'Value History must expose read-only pick/team capture helpers for the scheduled runner');
assert(headlessRefresh.includes("Buffer.from(await r.arrayBuffer())"),'scheduled Sleeper proxy must buffer decoded upstream bytes before serving them');
assert(!headlessRefresh.includes("new Response(r.body,{status:r.status,headers:r.headers})"),'scheduled Sleeper proxy must not forward stale content-encoding headers with an already-decoded body');
assert(headlessRefresh.includes("page.setDefaultTimeout(240000)"),'scheduled browser must use an actual four-minute readiness timeout');
assert(headlessRefresh.includes("offense-history.json")&&headlessRefresh.includes("failed local proxy preflight"),'scheduled browser must preflight required Sleeper artifacts before valuation');
assert(valueHistoryUi.includes("!scheduledRefreshReady()"),'scheduled Value History recorder must retain its pre-consensus/pre-Sleeper protection');

const archiveWorkflow=fs.readFileSync('.github/workflows/value-history-archive.yml','utf8');
assert(archiveWorkflow.includes("cron: '17 * * * *'"),'hourly durable archive schedule missing');
assert(archiveWorkflow.includes('contents: write'),'archive workflow needs contents write permission');
assert(archiveWorkflow.includes('NETLIFY_BLOBS_TOKEN:'),'archive workflow must inject an authenticated Blob token instead of relying on public site access');
assert(archiveWorkflow.includes("VALUE_HISTORY_PRODUCTION_SITE_ID: '2e556797-6f35-4037-aa5a-1338724eb71d'"),'hourly archive must pin the current verified Netlify production site');
assert(archiveWorkflow.includes('NETLIFY_SANDBOX_DEPLOY_TOKEN'),'hourly archive must use the current-team Blob credential');
assert(archiveWorkflow.includes('Resolve latest production Netlify site for main'),'interactive archive workflow may resolve the currently accessible Netlify live buffer without being required by scheduled history');
assert(archiveWorkflow.includes("if: steps.active_site.outputs.matched_target_sha == 'true'"),'interactive archive must not ingest live Blob history from a retired Netlify production site');
assert(archiveWorkflow.includes('Skipping live Netlify Blob ingestion; scheduled GitHub-native history remains unaffected.'),'interactive archive must report unavailable current-site access instead of silently archiving a retired site');
assert(archiveWorkflow.includes('npm install --ignore-scripts --no-audit --no-fund'),'archive workflow must install the Netlify Blobs client before direct access');

const headlessWorkflow=fs.readFileSync('.github/workflows/value-history-headless-refresh.yml','utf8');
const scheduledDue=fs.readFileSync('scripts/value-history-scheduled-due.mjs','utf8');
assert(headlessWorkflow.includes("cron: '17 * * * *'")&&headlessWorkflow.includes("cron: '47 * * * *'"),'scheduled headless watchdog must have two hourly trigger opportunities');
assert(headlessWorkflow.includes('workflow_run:'),'scheduled headless watchdog must also wake from successful GitHub workflow completions');
for(const name of ['Archive Value History','Import Sleeper League History','Sync MIDA team context'])assert(headlessWorkflow.includes(`- ${name}`),`workflow_run wake source missing: ${name}`);
assert(headlessWorkflow.includes("github.event.workflow_run.conclusion == 'success'"),'workflow_run wakeups must fail closed to successful upstream completions only');
assert(headlessWorkflow.includes('branches:')&&headlessWorkflow.includes('- main'),'workflow_run wakeups must be restricted to main');
assert(!headlessWorkflow.includes('workflow_run:\n    workflows:\n      - Scheduled Value History Browser Refresh'),'headless workflow must never recursively wake itself');
assert(headlessWorkflow.includes("VALUE_HISTORY_DUE_MINUTES: '165'"),'scheduled headless watchdog must use the 2h45 durable-history due threshold');
assert(headlessWorkflow.includes("steps.due.outputs.due == 'true'"),'browser work must run only when durable scheduled history is due');
assert(scheduledDue.includes("String(x?.source||'')==='scheduled'"),'due check must use scheduled observations only, not page-load/manual observations');
assert(scheduledDue.includes("ageMinutes>=thresholdMinutes"),'due check must self-heal when scheduled history is stale');
assert(!headlessWorkflow.includes('git push'),'headless Value History refresh must never create a deployment by pushing code');
assert(headlessWorkflow.includes('scripts/value-history-headless-refresh.mjs'),'headless workflow must run the dedicated browser script');
assert(!headlessWorkflow.includes('resolve-active-netlify-site.mjs'),'scheduled Value History must not depend on discovering or authenticating to any Netlify site');
assert(!headlessWorkflow.includes('NETLIFY_SITE_ID'),'scheduled Value History must not depend on a Netlify site ID');
assert(headlessWorkflow.includes('VALUE_HISTORY_SNAPSHOT_FILE: .tmp/value-history-scheduled.json'),'scheduled workflow must hand the local browser snapshot directly to the durable archive writer');
const headlessScript=fs.readFileSync('scripts/value-history-headless-refresh.mjs','utf8');
assert(headlessScript.includes("vh_source','scheduled"),'scheduled browser load must identify itself without pressing Update');
assert(headlessScript.includes("runtime:'github-main-local'"),'scheduled browser must execute the current GitHub main application locally');
assert(headlessScript.includes('writeFileSync(snapshotFile'),'scheduled browser must capture the completed site snapshot without Netlify storage');
assert(!headlessScript.includes("@netlify/blobs"),'scheduled browser must remain independent of Netlify Blob credentials');
assert(archiveWriter.includes("source:'scheduled-local-browser'"),'durable archive writer must accept the locally captured scheduled snapshot directly');
assert(headlessScript.includes("writeFileSync(snapshotFile"),'scheduled browser must persist the completed site-calculated snapshot file before closing');

console.log('V396 append-only Value History preservation + audited headless pipeline regression passed');


assert(indexHtml.includes('fleeced-home-card-toggle'),'Home expandable cards must expose an explicit dropdown arrow');
assert(!indexHtml.includes('Choose where you want to go'),'Home subsection dropdown must remain optional without a mandatory-choice prompt');
assert(indexHtml.includes('class="fleeced-home-card-main" data-home-tab="rankings"'),'Player Values Home card must navigate to the main tab when its heading is selected');
assert(indexHtml.includes('class="fleeced-home-card-main" data-home-tab="valueHistory"'),'Value History Home card must navigate to the main tab when its heading is selected');

const homeRuntime=fs.readFileSync('fleeced-home-v424.js','utf8');
const playerValuesUi=fs.readFileSync('ui-player-values-v139.js','utf8');
assert(playerValuesUi.includes("function rankedPlayers(){return ensureMaster?.()||[]}")&&playerValuesUi.includes("function homeTopPlayers(limit=10)")&&playerValuesUi.includes(".filter(z=>z?.x?.type==='player')")&&playerValuesUi.includes(".sort((a,b)=>a.rank-b.rank)"),'Home Player Values preview must be position agnostic and follow the canonical master player ordering');
assert(homeRuntime.includes('Top 10 Value Risers • 7D • Top 300'),'Home Value History preview must show ten 7D Top-300 risers');
assert(homeRuntime.includes("rows.slice(0,5)")&&homeRuntime.includes("rows.slice(5,10)"),'Home previews must present 1–5 and 6–10 in two columns');

const homePreviewRuntime=fs.readFileSync('fleeced-home-v424.js','utf8');
const playerValuesPreview=fs.readFileSync('ui-player-values-v139.js','utf8');
assert(homePreviewRuntime.includes('consensusRefreshComplete()'),'Home previews must wait for consensus refresh completion');
assert(homePreviewRuntime.includes("match=text.match(/consensus sources:"),'Home refresh gating must read the same visible consensus refresh status');
assert(playerValuesPreview.includes('const ranked=rankedPlayers(),posRanks=positionalRanks(ranked)'),'Home Player Values must use the same canonical rankedPlayers source as the Player Values tab');

const homeOnlyRuntime=fs.readFileSync('fleeced-home-v424.js','utf8');
assert(homeOnlyRuntime.includes("playerValuesV139?.homeTopPlayers?.(10)"),'Home Player Values preview must reuse the Player Values canonical data API instead of scraping hidden-tab DOM');
assert(homeOnlyRuntime.includes("valueHistoryV331?.marketData?.(force)"),'Home Value History preview must reuse the Value History cached market-data API instead of issuing a parallel request');
assert(!homeOnlyRuntime.includes("#playerValuesBody .valueRow19"),'Home Player Values preview must not depend on hidden-tab DOM rendering');
assert(!homeOnlyRuntime.includes("fetch('/.netlify/functions/value-history?market=1'"),'Home Value History preview must not maintain a separate market endpoint loader');
assert(homeOnlyRuntime.includes("const marker=globalThis.__fllConsensusRefresh"),'Home consensus readiness must use the authoritative refresh marker rather than diagnostic text alone');
assert(valueHistoryUi.includes("marketData:(force=false)=>ensureMarketCache(!!force)"),'Value History must expose its existing cached market data to Home');
assert(homeOnlyRuntime.includes('Waiting for consensus refresh…'),'Home previews must visibly wait for consensus refresh before rendering');
assert(homeOnlyRuntime.includes('refreshHomePreviewsAfterConsensus'),'Home Value History preview must not fetch/render before consensus refresh completion');
