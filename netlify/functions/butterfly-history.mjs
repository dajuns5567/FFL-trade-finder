import {butterflyReader} from '../../fleeced-butterfly-reader-v1.mjs';
const revision='f209bf08bec85fe9e2c61b090b4248c7673c2e88';
const base='https://raw.githubusercontent.com/dajuns5567/FFL-trade-finder/'+revision+'/data/sleeper/league-audit/';
let pending;
async function load(){
 const seasons=await Promise.all([2024,2025,2026].map(async season=>{
  const get=async name=>{const r=await fetch(base+season+'/'+name+'.json',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Archive unavailable');return r.json();};
  const [league,transactions]=await Promise.all([get('league'),get('transactions')]);
  return {season,league,weeks:Object.entries(transactions).map(([week,transactions])=>({week:Number(week),transactions})),coverage:{firstWeek:1,completedThrough:season===2026?15:17}};
 }));
 return butterflyReader({seasons,sourceRevision:revision});
}
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
export default async function(req){
 if(req.method!=='GET')return json({error:'Method not allowed'},405);
 const q=new URL(req.url).searchParams,trade=q.get('trade'),player=q.get('player');
 if(Boolean(trade)===Boolean(player)||!/^[0-9]{1,32}$/.test(trade||player||''))return json({error:'Specify one valid trade or player ID'},400);
 try{
  pending??=load().catch(e=>{pending=undefined;throw e;});
  const reader=await pending;
  const result=trade?reader.readTrade(trade):{transactions:reader.readPlayer(player),sourceRevision:reader.sourceRevision,launchAllowed:false};
  return result?json(result):json({error:'Trade not found in pinned archive'},404);
 }catch{return json({error:'Historical lineage temporarily unavailable',launchAllowed:false},503);}
}
