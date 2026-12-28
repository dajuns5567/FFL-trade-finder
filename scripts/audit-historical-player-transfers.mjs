import {historicalPlayerTransfers} from '../fleeced-historical-player-transfers-v1.mjs';
import {auditedDraftResultsForLeague,resolveHistoricalTradePick} from '../netlify/functions/lib/trade-history-draft-lineage.mjs';
const ids=['1113982138841436160','1180251688940855296','1316867686394769408'];
async function get(path){const r=await fetch('https://api.sleeper.app/v1'+path,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();}
const nfl=await get('/state/nfl');
let blocked=0;
for(const [i,leagueId] of ids.entries()){
 const season=2024+i,league=await get('/league/'+leagueId);
 if(String(league.league_id)!==leagueId||Number(league.season)!==season||(league.previous_league_id??null)!==(ids[i-1]??null))throw Error('League identity mismatch');
 const limit=season===Number(nfl.season)?Math.min(18,Number(nfl.week)):18;
 if(!Number.isInteger(limit)||limit<1)throw Error('Invalid week limit');
 const weeks=[];
 for(let w=1;w<=limit;w+=4)weeks.push(...await Promise.all(Array.from({length:Math.min(4,limit-w+1)},async(_,j)=>({week:w+j,transactions:await get('/league/'+leagueId+'/transactions/'+(w+j))}))));
 const result=historicalPlayerTransfers({leagueId,season,weeks});
 const drafts=auditedDraftResultsForLeague(league),seen=new Set();
 let pickTransfers=0,resolvedPicks=0,unresolvedPicks=0,postDraftNoPlayer=0,postDraftSeparatePlayer=0;
 for(const {transactions} of weeks)for(const tx of transactions){
  if(tx?.type!=='trade'||tx.status!=='complete'||seen.has(tx.transaction_id))continue;
  seen.add(tx.transaction_id);
  if(tx.draft_picks!=null&&!Array.isArray(tx.draft_picks))throw Error('Invalid draft picks');
  for(const pick of tx.draft_picks??[]){
   pickTransfers++;
   const d=drafts?resolveHistoricalTradePick(tx,pick,drafts):null;
   if(!d){unresolvedPicks++;continue;}
   resolvedPicks++;
   if(d.settlement_status==='post_draft_no_player_transfer')postDraftNoPlayer++;
   if(d.settlement_status==='post_draft_player_transferred_separately')postDraftSeparatePlayer++;
  }
 }
 blocked+=unresolvedPicks;
 console.log(JSON.stringify({season,weeksFetched:weeks.length,completedTrades:result.completedTrades,playerTransfers:result.transfers.length,pickTransfers,resolvedPicks,unresolvedPicks,postDraftNoPlayer,postDraftSeparatePlayer,franchiseContinuityVerified:false}));
}
console.log(JSON.stringify({verdict:'PLAYER_TRANSFER_SOURCE_AUDIT_PASS',unresolvedPickTransfers:blocked,completeHistoricalLedgerVerified:false}));
