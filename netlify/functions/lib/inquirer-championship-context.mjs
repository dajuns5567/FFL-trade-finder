// Historical 2024/2025 schedules: manually arranged Week 14, then
// Sleeper winners bracket rounds 1–3. Placement games never advance a team.
const id=v=>v==null||typeof v==='object'||String(v)==='0'?'':String(v);
// Schedule-only verification, valid before kickoff. Scoring is checked separately
// by championshipContext after completion. Do not infer a seed from points-for.
export function scheduledWildcardByePair({rosters,conferenceById,wildcardMatchups,regular}){
 const ids=new Set((rosters||[]).map(r=>id(r.roster_id)));
 if(ids.size!==32||ids.has('')||[...ids].some(x=>!['AFC','NFC'].includes(conferenceById[x])))throw Error('Invalid Week 14 roster identities');
 const seen=new Set(),groups=new Map();
 for(const m of wildcardMatchups||[]){
  const x=id(m.roster_id);
  if(!ids.has(x)||seen.has(x))throw Error('Invalid Week 14 schedule identity');
  seen.add(x);
  if(m.matchup_id==null)continue;
  const k=String(m.matchup_id);
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push(x);
 }
 if(seen.size!==32)throw Error('Incomplete Week 14 schedule coverage');
 // The seven championship slots precede placement games. Historical seasons
 // placed the bye first; 2026 places it seventh. Placement matchups may also
 // cross conferences, so inspect only the championship slots.
 const titleGroups=Array.from({length:7},(_,i)=>groups.get(String(i+1))||[]);
 if(titleGroups.some(pair=>pair.length!==2))throw Error('Incomplete Week 14 championship schedule');
 const cross=titleGroups.filter(pair=>conferenceById[pair[0]]!==conferenceById[pair[1]]);
 if(cross.length!==1)throw Error('Unverified Week 14 cross-conference bye pairing');
 const bye=cross[0],participants=new Set(bye),counts={AFC:0,NFC:0};
 for(const pair of titleGroups.filter(p=>p!==bye)){
  const conf=conferenceById[pair[0]];
  if(pair.some(x=>participants.has(x)||conferenceById[x]!==conf))throw Error('Invalid Week 14 championship wildcard schedule');
  counts[conf]++;pair.forEach(x=>participants.add(x));
 }
 if(counts.AFC!==3||counts.NFC!==3)throw Error('Invalid Week 14 conference wildcard count');
 const record=x=>regular?.[x]?.record;
 const valid=r=>r&&['wins','losses','ties'].every(k=>Number.isInteger(r[k])&&r[k]>=0)&&r.wins+r.losses+r.ties===13;
 if([...ids].some(x=>!valid(record(x))))throw Error('Incomplete regular-season record evidence for bye validation');
 const compare=(a,b)=>a.wins-b.wins||b.losses-a.losses||a.ties-b.ties;
 for(const x of bye)if([...ids].some(y=>conferenceById[y]===conferenceById[x]&&compare(record(y),record(x))>0))
  throw Error('Week 14 bye conflicts with conference-leading regular-season record');
 return ['AFC','NFC'].map(conf=>bye.find(x=>conferenceById[x]===conf));
}
export function championshipContext({week,bracket,rosters,conferenceById,matchups,wildcardMatchups=matchups,byePair,completedRoundMatchups={}}){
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
 const titleGroups=Array.from({length:7},(_,i)=>checked(wild.get(String(i+1))));
 const cross=titleGroups.filter(pair=>conf(id(pair[0].roster_id))!==conf(id(pair[1].roster_id)));
 if(cross.length!==1||!byes.every(x=>cross[0].some(m=>id(m.roster_id)===x)))throw Error('Unverified manual bye matchup');
 let alive=new Set(byes),champion=null,runner=null;
 if(week===14){for(const x of byes)advanced.add(x);add(...byes)}
 const counts={AFC:0,NFC:0};
 for(const [a,b] of titleGroups.filter(p=>p!==cross[0])){
  const x=id(a.roster_id),y=id(b.roster_id);
  if(field.has(x)||field.has(y)||conf(x)!==conf(y))throw Error('Invalid manual wildcard pairing');
  counts[conf(x)]++;
  field.add(x);field.add(y);
  if(week===14&&Number(a.points)===Number(b.points))throw Error('Wildcard winner not verified');
  const [w,l]=Number(a.points)>Number(b.points)?[x,y]:[y,x];
  alive.add(w);eliminated.set(l,14);
  if(week===14){add(x,y);advanced.add(w);currentLosers.add(l)}
 }
 if(counts.AFC!==3||counts.NFC!==3)throw Error('Invalid manual wildcard conference count');
 // Once the commissioner establishes the official eight-team bracket, its
 // first-round participants certify wildcard advancement, not mutable scores.
 if(week>=15){
  const first=(bracket||[]).filter(n=>Number(n.r)===1);
  const official=first.flatMap(n=>[id(n.t1),id(n.t2)]);
  if(first.length!==4||new Set(official).size!==8||
    official.some(x=>!field.has(x))||byes.some(x=>!official.includes(x))||
    first.some(n=>conf(id(n.t1))!==conf(id(n.t2)))||
    ['AFC','NFC'].some(c=>official.filter(x=>conf(x)===c).length!==4))
   throw Error('Unverified official championship field');
  const officialSet=new Set(official);
  for(const pair of titleGroups.filter(p=>p!==cross[0])){
   const participants=pair.map(m=>id(m.roster_id));
   if(participants.filter(x=>officialSet.has(x)).length!==1)
    throw Error('Official bracket conflicts with wildcard pairing');
  }
  alive=officialSet;
  eliminated.clear();
  for(const x of field)if(!alive.has(x))eliminated.set(x,14);
 }
 for(let round=1;round<=week-14;round++){
  const nodes=(bracket||[]).filter(n=>Number(n.r)===round&&(round===1||round===2&&n.t1_from?.w!=null&&n.t2_from?.w!=null||round===3&&Number(n.p)===1));
  if(nodes.length!==[4,2,1][round-1])throw Error('Incomplete official championship round');
  const next=new Set(),seen=new Set();
  for(const n of nodes){
   const a=id(n.t1),b=id(n.t2);
   let w=id(n.w),l=id(n.l);
   // Sleeper may omit w/l even after the official participants' scores finalize.
   // Use the verified completed pair, never a consolation game or ambiguous tie.
   const evidence=round===week-14?current:completedRoundMatchups[round+14]?grouped(completedRoundMatchups[round+14]):null;
   const scorePair=evidence&&[...evidence.values()].find(p=>p.length===2&&p.some(m=>id(m.roster_id)===a)&&p.some(m=>id(m.roster_id)===b));
   if(!w&&!l){
    const pair=checked(scorePair);
    const pa=Number(pair.find(m=>id(m.roster_id)===a).points),pb=Number(pair.find(m=>id(m.roster_id)===b).points);
    if(pa===pb)throw Error('Official championship winner not verified');
    [w,l]=pa>pb?[a,b]:[b,a];
   }
   if(a===b||!alive.has(a)||!alive.has(b)||seen.has(a)||seen.has(b)||!([a,b].includes(w)&&[a,b].includes(l))||w===l||(round<3?conf(a)!==conf(b):conf(a)===conf(b)))throw Error('Invalid official championship advancement: '+JSON.stringify({week,round,node:{match:n.m??null,a,b,w,l,t1_from:n.t1_from??null,t2_from:n.t2_from??null},conferences:[conf(a),conf(b)],alive:[...alive],seen:[...seen],actualMatchup:[...current.values()].find(p=>p.some(m=>id(m.roster_id)===a)&&p.some(m=>id(m.roster_id)===b))?.map(m=>({roster_id:id(m.roster_id),points:m.points}))??null}));
   seen.add(a);seen.add(b);next.add(w);eliminated.set(l,round+14);
   if(evidence){
    const pair=checked(scorePair);
    if(Number(pair.find(m=>id(m.roster_id)===w).points)<Number(pair.find(m=>id(m.roster_id)===l).points))throw Error('Championship score disagrees with bracket');
   }
   if(round===week-14){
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
