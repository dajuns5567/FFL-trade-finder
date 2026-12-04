// Historical 2024/2025 schedules: manually arranged Week 14, then
// Sleeper winners bracket rounds 1–3. Placement games never advance a team.
const id=v=>v==null||typeof v==='object'||String(v)==='0'?'':String(v);
export function championshipContext({week,bracket,rosters,conferenceById,matchups,wildcardMatchups=matchups,byePair}){
 if(!Number.isInteger(week)||week<14||week>17)throw Error('Invalid championship week');
 const ids=new Set(rosters.map(r=>id(r.roster_id)));
 if(ids.size!==32||ids.has('')||[...ids].some(x=>!['AFC','NFC'].includes(conferenceById[x])))throw Error('Invalid championship roster identities');
 const conf=x=>conferenceById[x],byes=(byePair||[]).map(id);
 if(byes.length!==2||new Set(byes).size!==2||byes.some(x=>!ids.has(x))||conf(byes[0])===conf(byes[1]))throw Error('Unverified Week 14 bye pair');
 const grouped=rows=>{
  const groups=new Map(),seen=new Set();
  for(const m of rows||[]){const x=id(m.roster_id);if(!ids.has(x)||seen.has(x))throw Error('Invalid postseason matchup identity');seen.add(x);
   if(m.matchup_id==null)continue;const k=String(m.matchup_id);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}
  return groups;
 };
 const wild=grouped(wildcardMatchups),current=grouped(matchups),field=new Set(byes),eliminated=new Map(),advanced=new Set(),currentLosers=new Set(),verifiedPairs=new Map();
 const checked=(pair)=>{if(pair?.length!==2||pair.some(m=>m.points==null||!Number.isFinite(Number(m.points))||!Object.keys(m.players_points||{}).length))throw Error('Championship scoring not finalized');return pair};
 const add=(a,b)=>{verifiedPairs.set(a,b);verifiedPairs.set(b,a)};
 const bye=checked(wild.get('1')).map(m=>id(m.roster_id));
 if(!byes.every(x=>bye.includes(x)))throw Error('Unverified manual bye matchup');
 let alive=new Set(byes),champion=null,runner=null;
 if(week===14){for(const x of byes)advanced.add(x);add(...byes)}
 for(let k=2;k<=7;k++){
  const [a,b]=checked(wild.get(String(k))),x=id(a.roster_id),y=id(b.roster_id);
  if(field.has(x)||field.has(y)||conf(x)!==conf(y)||conf(x)!==(k<=4?'AFC':'NFC'))throw Error('Invalid manual wildcard pairing');
  field.add(x);field.add(y);
  if(Number(a.points)===Number(b.points))throw Error('Wildcard winner not verified');
  const [w,l]=Number(a.points)>Number(b.points)?[x,y]:[y,x];
  alive.add(w);eliminated.set(l,14);
  if(week===14){add(x,y);advanced.add(w);currentLosers.add(l)}
 }
 for(let round=1;round<=week-14;round++){
  const nodes=(bracket||[]).filter(n=>Number(n.r)===round&&(round===1||round===2&&n.t1_from?.w!=null&&n.t2_from?.w!=null||round===3&&Number(n.p)===1));
  if(nodes.length!==[4,2,1][round-1])throw Error('Incomplete official championship round');
  const next=new Set(),seen=new Set();
  for(const n of nodes){
   const a=id(n.t1),b=id(n.t2),w=id(n.w),l=id(n.l);
   if(a===b||!alive.has(a)||!alive.has(b)||seen.has(a)||seen.has(b)||!([a,b].includes(w)&&[a,b].includes(l))||w===l||(round<3?conf(a)!==conf(b):conf(a)===conf(b)))throw Error('Invalid official championship advancement');
   seen.add(a);seen.add(b);next.add(w);eliminated.set(l,round+14);
   if(round===week-14){
    const pair=checked([...current.values()].find(p=>p.length===2&&p.some(m=>id(m.roster_id)===a)&&p.some(m=>id(m.roster_id)===b)));
    if(Number(pair.find(m=>id(m.roster_id)===w).points)<Number(pair.find(m=>id(m.roster_id)===l).points))throw Error('Championship score disagrees with bracket');
    add(a,b);advanced.add(w);currentLosers.add(l);
   }
   if(round===3){champion=w;runner=l}
  }
  if(seen.size!==alive.size)throw Error('Incomplete official championship participants');
  alive=next;
 }
 const contexts=Object.fromEntries([...ids].map(x=>[x,{made_playoffs:field.has(x),alive:week<17&&alive.has(x),eliminated:eliminated.has(x),eliminated_week:eliminated.get(x)||null,eliminated_this_week:currentLosers.has(x),advanced_this_week:week<17&&advanced.has(x),champion:x===champion,runner_up:x===runner,bye_week_matchup:week===14&&byes.includes(x),championship_matchup:verifiedPairs.has(x)&&!(week===14&&byes.includes(x)),next_round:({14:'Divisional Round',15:'Conference Championship',16:'Super Bowl'})[week]||null}]));
 return{contexts,verifiedPairs,champion,runner,byePair:byes};
}
