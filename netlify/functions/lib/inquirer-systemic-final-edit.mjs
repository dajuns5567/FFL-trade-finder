// Final mechanical editing for new editions only. No admission override.
// Merge excessive management paragraph breaks without dropping unique claims.
// Apply the same explicit plural-name context exclusions as the validator.
export function finishSystemicInquirerCopy(edition){
 const teams=edition?.teams||[];
 const verbs={does:'do',gets:'get',has:'have',is:'are',needs:'need',sits:'sit',keeps:'keep',projects:'project',faces:'face'};
 const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const names=[...new Set(teams.map(t=>String(t.team_name||'').trim()).filter(n=>/s$/i.test(n.split(/\s+/).at(-1)||'')))].sort((a,b)=>b.length-a.length);
 const pattern=names.length?new RegExp('\\b('+names.map(escape).join('|')+') ('+Object.keys(verbs).join('|')+')\\b','gi'):null;
 const repair=raw=>{
  const s=String(raw??'');
  if(!pattern)return s;
  return s.replace(pattern,(whole,name,verb,offset)=>{
   const prefix=s.slice(0,offset);
   if(/\b(?:against|around|covering|for|from|of|to|with|before|after)\s$/i.test(prefix))return whole;
   // Do not change possessive or ambiguous embedded singular subjects.
   if(!/(?:^|[.!?;:\n]\s*)(?:The\s+)?$/i.test(prefix))return whole;
   const v=verbs[verb.toLowerCase()];
   return name+' '+(verb[0]===verb[0].toUpperCase()?v[0].toUpperCase()+v.slice(1):v);
  });
 };
 for(const t of teams){
  const a=t.inquirer_article;if(!a?.sections?.length)continue;
  a.headline=repair(a.headline);
  for(const desk of a.sections){
   desk.heading=repair(desk.heading);
   const rows=(desk.paragraphs||[]).map(repair);
   if(desk.kind==='management'&&rows.length>2){
    // Preserve every distinct paragraph in original order; do not conceal
    // repeated lineup claims (the independent narrative checks still run).
    const unique=[...new Set(rows)];
    desk.paragraphs=unique.length>2?[unique[0],unique.slice(1).join(' ')]:unique;
   }else desk.paragraphs=rows;
  }
  a.paragraphs=a.sections.flatMap(d=>d.paragraphs||[]);
 }
 const recap=edition.league_overview;
 for(const section of recap?.sections||[]){
  section.heading=repair(section.heading);
  if(section.blocks?.length){
   for(const b of section.blocks){b.heading=repair(b.heading);b.paragraphs=(b.paragraphs||[]).map(repair)}
   section.paragraphs=section.blocks.flatMap(b=>b.paragraphs||[]);
  }else section.paragraphs=(section.paragraphs||[]).map(repair);
 }
 if(recap?.sections)recap.paragraphs=recap.sections.flatMap(s=>s.paragraphs||[]);
 for(const h of recap?.hot_takes||[]){h.title=repair(h.title);h.take=repair(h.take)}
 return edition;
}

// Remove exact recycled rhetorical sentences only from a sentiment desk,
// using actual prior articles, not truncated diagnostic excerpts.
export function pruneRepeatedFanRhetoric(edition,priorEditions=[]){
 const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
 const parts=s=>String(s).replace(/\b(?:Jr|Sr|St|Dr|No)\./g,m=>m.replace('.','§')).split(/(?<=[.!?])\s+/).map(s=>s.replaceAll('§','.').trim()).filter(Boolean);
 const words=s=>String(s).trim().split(/\s+/).filter(Boolean).length;
 for(const t of edition.teams||[]){
  const a=t.inquirer_article,d=a?.sections?.find(s=>s.kind==='sentiment');
  if(!d||d.paragraphs?.length<2)continue;
  const old=new Set(priorEditions.flatMap(e=>(e?.teams||[]).filter(q=>String(q.roster_id)===String(t.roster_id)).flatMap(q=>(q.inquirer_article?.sections||[]).flatMap(s=>(s.paragraphs||[]).flatMap(parts)))).map(norm));
  for(let i=0;i<d.paragraphs.length;i++){
   const lines=parts(d.paragraphs[i]);
   for(let j=0;j<lines.length;j++){
    const line=lines[j],n=words(norm(line));
    // Explicit theatrical scaffolds only; no scores, player claims, or results.
    if(n<14||n>28||!old.has(norm(line))||/\d/.test(line)||!/^The [A-Za-z ]{2,45} fan club has opened a mock museum for this week['’]s result[.!?]$/i.test(line))continue;
    const remaining=lines.filter((_,k)=>k!==j).join(' ');
    if(remaining.length<50||words(d.paragraphs.map((p,k)=>k===i?remaining:p).join(' '))<45||words(a.sections.flatMap(s=>s===d?d.paragraphs.map((p,k)=>k===i?remaining:p):s.paragraphs||[]).join(' '))<300)continue;
    d.paragraphs[i]=remaining;break;
   }
  }
  a.paragraphs=a.sections.flatMap(s=>s.paragraphs||[]);
 }
 return edition;
}
