// Championship-only postseason context. Week 14 conference champions' bye
// matchup is non-eliminating. Never interpret placement games as title games.
const id=v=>v==null||typeof v==='object'||String(v)==='0'?'':String(v);
const pairKey=(a,b)=>[a,b].sort().join('|');
export function championshipContext({week,bracket,rosters,conferenceById,matchups,byePair}){
 if(!Number.isInteger(week)||week<14||week>17)throw Error('Invalid championship week');
 const ids=new Set(rosters.map(r=>id(r.roster_id)));
 if(ids.size!==32||ids.has(''))throw Error('Invalid championship roster identities');
 const conf=x=>conferenceById[x];
 if([...ids].some(x=>!['AFC','NFC'].includes(conf(x))))throw Error('Unverified conference identity');
 const byes=(byePair||[]).map(id);
 if(byes.length!==2||new Set(byes).size!==2||byes.some(x=>!ids.has(x))||conf(byes[0])===conf(byes[1]))throw Error('Unverified Week 14 bye pair');
 const byeKey=pairKey(...byes);
 if(!Array.isArray(bracket)||!bracket.length)throw Error('Championship bracket unavailable');
 const nodes=bracket.filter(n=>Number(n.r)>=1&&Number(n.r)<=week-13&&(!Number(n.p)||Number(n.p)===1));
 const eliminated=new Map(),field=new Set(byes),games=[],advanced=new Set(),currentLosers=new Set();
 let alive=new Set(),champion=null,runner=null;
 for(let round=1;round<=week-13;round++){
  const seen=new Set(),next=new Set(),roundNodes=nodes.filter(n=>Number(n.r)===round);
  if(!roundNodes.length)throw Error('Championship round unavailable');
  for(const n of roundNodes){
   const a=id(n.t1),b=id(n.t2),w=id(n.w),l=id(n.l);
   if(!a||!b||a===b||!ids.has(a)||!ids.has(b))throw Error('Unresolved championship participants');
   if(round===1&&pairKey(a,b)===byeKey)continue;
   if(round===1&&(byes.includes(a)||byes.includes(b)))throw Error('Bye seed in elimination game');
   if((round<4&&conf(a)!==conf(b))||(round===4&&conf(a)===conf(b)))throw Error('Unexpected championship conference pairing');
   if(seen.has(a)||seen.has(b)||round>1&&(!alive.has(a)||!alive.has(b)))throw Error('Invalid championship advancement');
   if(!w||!l||w===l||!([a,b].includes(w)&&[a,b].includes(l)))throw Error('Championship result not finalized');
   seen.add(a);seen.add(b);field.add(a);field.add(b);next.add(w);eliminated.set(l,round+13);
   if(round===week-13){games.push({a,b,winner:w,loser:l});advanced.add(w);currentLosers.add(l)}
  }
  if(round===1){for(const x of byes)next.add(x);if(week===14)for(const x of byes)advanced.add(x)}
  if(round>1&&(seen.size!==alive.size||[...alive].some(x=>!seen.has(x))))throw Error('Incomplete championship round');
  // Two seven-team conferences: six wildcard games, four divisional,
  // two conference finals, one Super Bowl. Do not silently accept a subset.
  const expected=[6,4,2,1][round-1];
  if(seen.size!==expected*2)throw Error('Incomplete championship game count');
  alive=next;
  if(round===4){champion=[...next][0];runner=[...currentLosers][0]}
 }
 const rows=new Map();
 for(const m of matchups||[]){const x=id(m.roster_id);if(!ids.has(x))continue;if(rows.has(x))throw Error('Duplicate playoff matchup row');rows.set(x,m)}
 const verifiedPairs=new Map();
 function addPair(a,b,bye=false){
  const x=rows.get(a),y=rows.get(b);
  if(!x||!y||x.matchup_id==null||String(x.matchup_id)!==String(y.matchup_id)||[x,y].some(m=>m.points==null||!Number.isFinite(Number(m.points))||!m.players_points||!Object.keys(m.players_points).length))throw Error('Championship scoring not finalized');
  verifiedPairs.set(a,b);verifiedPairs.set(b,a);
  if(bye)return;
  const game=games.find(g=>pairKey(g.a,g.b)===pairKey(a,b));
  if(Number(rows.get(game.winner).points)<Number(rows.get(game.loser).points))throw Error('Championship score disagrees with bracket');
 }
 for(const game of games)addPair(game.a,game.b);
 if(week===14)addPair(...byes,true);
 const contexts=Object.fromEntries([...ids].map(x=>[x,{
  made_playoffs:field.has(x),alive:week<17&&alive.has(x),eliminated:eliminated.has(x),eliminated_week:eliminated.get(x)||null,
  eliminated_this_week:currentLosers.has(x),advanced_this_week:week<17&&advanced.has(x),champion:x===champion,runner_up:x===runner,
  bye_week_matchup:week===14&&byes.includes(x),championship_matchup:verifiedPairs.has(x)&&!(week===14&&byes.includes(x)),
  next_round:({14:'Divisional Round',15:'Conference Championship',16:'Super Bowl'})[week]||null
 }]));
 return{contexts,verifiedPairs,champion,runner,byePair:byes};
}
