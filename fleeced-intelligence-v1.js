// Additive, opt-in read-only assistant for the loaded Fleeced V319 currency.
// Never calls a valuation rebuild, network, storage, or a trade mutation.
(()=>{
'use strict';
const root=globalThis, version=1, mounted=new WeakMap();
const text=(v,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
const norm=v=>text(v,240).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const id=v=>(typeof v==='string'||typeof v==='number')&&/^[A-Za-z0-9_-]{1,80}$/.test(String(v))?String(v):null;
const ownerId=v=>Number.isSafeInteger(v)&&v>0?v:null;
const date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))?v:null;
function source(w){
 const m=w.modeledPlayerValuesV319, refresh=w.__fllValueRefresh, c=w.__fllConsensusRefresh, meta=m?.meta;
 const knownCounts=c?.complete===true&&c.total===7&&Number.isSafeInteger(c.successful)&&c.successful>=0&&c.successful<=7;
 const phase=['core','consensus','complete','complete-with-lkg','failed'].includes(refresh?.phase)?refresh.phase:'unknown';
 const complete=knownCounts&&phase==='complete'&&c.successful===7&&c.ok===true;
 const ready=m?.ready===true&&meta?.ready===true&&Number.isSafeInteger(meta.version)&&meta.version>0&&Number.isSafeInteger(meta.count)&&meta.count>0&&meta.count<=4096;
 const usable=ready&&refresh?.inFlight===false&&knownCounts&&(phase==='complete'||phase==='complete-with-lkg');
 return {model:'Player Values V319',version:ready?meta.version:null,count:ready?meta.count:null,phase,usable,
   refresh:complete&&usable?'all-sources-reported-refreshed':usable?'partial-or-retained':'unavailable',
   successful:knownCounts?c.successful:null,total:knownCounts?7:null,consensusCompletedAt:date(c?.completedAt),leagueUpdatedAt:date(w.state?.lastUpdate)};
}
function capture(w){
 const provenance=source(w), st=w.state;
 if(!provenance.usable)return {provenance,rows:null};
 const values=w.modeledPlayerValuesV319.snapshot();
 if(!(values instanceof Map)||values.size!==provenance.count||!st?.players||!Array.isArray(st.allAssets)||st.allAssets.length>8192||!Array.isArray(st.teams)||!st.teams.length||st.teams.length>64)return {provenance:{...provenance,usable:false},rows:null};
 const teams=new Map(), owners=new Map(), names=new Map();
 for(const t of st.teams){const k=ownerId(t?.id);if(k)teams.set(k,teams.has(k)?null:text(t.name)||null);}
 for(const a of st.allAssets){if(a?.type!=='player')continue;const k=id(a.id);if(!k)continue;
   const set=owners.get(k)||new Set();set.add(ownerId(a.owner));owners.set(k,set);if(text(a.name))names.set(k,text(a.name));}
 const rows=[];
 for(const k of new Set([...values.keys(),...owners.keys()])){
   if(id(k)!==k)continue;
   const p=Object.hasOwn(st.players,k)?st.players[k]:null;
   const name=text(p?.full_name)||text([text(p?.first_name),text(p?.last_name)].filter(Boolean).join(' '))||names.get(k);
   if(!name||name===k)continue;
   const v=values.get(k), set=owners.get(k), own=set?.size===1?[...set][0]:null;
   const team=teams.get(own), owner=own&&team?{id:own,name:team}:null;
   rows.push({id:k,name,positions:Array.isArray(p?.fantasy_positions)?[...new Set(p.fantasy_positions.filter(x=>typeof x==='string'&&/^[A-Z]{1,5}$/.test(x)))].slice(0,8):[],
     value:Number.isInteger(v)&&v>=120&&v<=9999?v:null,owner,
     ownership:owner?'rostered':set?'unverified':'no-match-in-loaded-assets'});
 }
 const after=source(w);
 if(JSON.stringify(after)!==JSON.stringify(provenance)||w.state!==st)return {provenance:{...after,usable:false},rows:null};
 return {provenance,rows};
}
function resolve(rows,term){
 const q=norm(term), explicit=/^id:([A-Za-z0-9_-]{1,80})$/i.exec(term);
 let matches=explicit?rows.filter(r=>r.id===explicit[1]):q?rows.filter(r=>norm(r.name)===q):[];
 if(!explicit&&!matches.length&&q.length>=3)matches=rows.filter(r=>norm(r.name).includes(q));
 if(matches.length===1)return {row:matches[0]};
 return {status:matches.length?'ambiguous':'not-found',query:term,choices:matches.slice(0,8).map(({id,name,positions,owner})=>({id,name,positions,owner})),matchCount:matches.length};
}
function parse(q){
 if(typeof q!=='string'||q.length>240)return null;
 const s=q.trim().replace(/[?!]+$/,'').trim();
 if(/^(?:status|source status|consensus status|are (?:player )?values up to date|are rankings ready)$/i.test(s))return {kind:'status',terms:[]};
 const compare=/^compare\s+(.+?)\s+(?:and|vs\.?|versus)\s+(.+)$/i.exec(s);
 if(compare)return {kind:'compare',terms:compare.slice(1)};
 const owner=/^who owns\s+(.+)$/i.exec(s);
 if(owner)return {kind:'owner',terms:[owner[1]]};
 const lookup=/^(?:value of|lookup|player)\s+(.+)$/i.exec(s)||/^what is\s+(.+?)(?:\s+worth|'s value)$/i.exec(s);
 return lookup?{kind:'player',terms:[lookup[1]]}:null;
}
function ask(question,w=root){
 const q=parse(question);
 if(!q)return {schema:version,kind:'help',status:'unsupported',message:'Try “Compare player A and player B”, “Who owns player”, “Value of player”, or “Source status”.'};
 try{
 const snapshot=capture(w), provenance=snapshot.provenance;
 const base={schema:version,kind:q.kind,provenance};
 if(q.kind==='status')return {...base,status:snapshot.rows?'ok':'unavailable',...(snapshot.rows?{}:{message:'The committed valuation snapshot is unavailable for comparisons.'})};
 if(!snapshot.rows)return {...base,status:'unavailable',message:'A complete committed valuation snapshot is not available for this question. Try again after the site update.'};
 const resolved=q.terms.map(t=>resolve(snapshot.rows,t));
 const missing=resolved.find(r=>!r.row);
 if(missing)return {...base,...missing};
 const players=resolved.map(r=>r.row);
 if(q.kind==='compare'&&players[0].id===players[1].id)return {...base,status:'same-player',message:'Choose two different players.'};
 const known=q.kind==='owner'?players[0].owner!==null:players.every(r=>r.value!==null);
 return {...base,status:known?'ok':'missing-data',players,...(q.kind==='compare'&&known?{difference:players[0].value-players[1].value}:{})};
 }catch{return {schema:version,kind:q.kind,status:'unavailable',message:'The loaded application data could not be verified.'};}
}
function describe(r){
 const lines=[];
 if(r.message)lines.push(r.message);
 if(r.status==='ambiguous'||r.status==='not-found'){
   lines.push(r.status==='ambiguous'?`Multiple players match “${r.query}”. Use the full name or ID.`:`No match for “${r.query}” in the loaded ranked/rostered players.`);
   for(const p of r.choices||[])lines.push(`${p.name} (${p.positions.join('/')||'position unavailable'}) — ${p.owner?.name||'owner unavailable'} — id:${p.id}`);
 }
 for(const p of r.players||[])lines.push(`${p.name} (${p.positions.join('/')||'position unavailable'}) — ${p.value===null?'Value unavailable':p.value.toLocaleString('en-US')+' dynasty value'} · ${p.owner?.name||(p.ownership==='no-match-in-loaded-assets'?'No owner in loaded assets':'Ownership unverified')}`);
 if(Number.isInteger(r.difference))lines.push(r.difference===0?'Equal canonical values.':`${r.players[r.difference>0?0:1].name} has ${Math.abs(r.difference).toLocaleString('en-US')} more canonical value. This is not a trade fairness score.`);
 const p=r.provenance;
 if(p){lines.push(`${p.model}${p.version===null?' unavailable':' snapshot '+p.version}. ${p.refresh==='all-sources-reported-refreshed'?'All 7 sources reported refreshed':p.refresh==='partial-or-retained'?'Partial refresh or retained consensus data':'Current refresh not verified'}.`);
   if(p.successful!==null)lines.push(`Reported sources: ${p.successful}/${p.total}.`);
   if(p.consensusCompletedAt)lines.push(`Consensus attempt completed: ${p.consensusCompletedAt}.`);
   if(p.leagueUpdatedAt)lines.push(`Loaded league update: ${p.leagueUpdatedAt}.`);
   lines.push('Read-only answer from loaded data when asked; not a live freshness guarantee.');}
 return lines.join('\n');
}
function mount(host){
 if(!host||typeof host.append!=='function'||!host.ownerDocument)throw new TypeError('Explicit local host required');
 if(mounted.has(host))return mounted.get(host);
 const doc=host.ownerDocument, panel=doc.createElement('details'), title=doc.createElement('summary'), form=doc.createElement('form'), label=doc.createElement('label'), input=doc.createElement('input'), button=doc.createElement('button'), output=doc.createElement('p');
 title.textContent='Ask Fleeced';panel.className='card';label.textContent='Ask about player values or ownership';input.type='search';input.maxLength=240;input.placeholder='Compare Dallas Turner and Brian Branch';input.autocomplete='off';button.type='submit';button.textContent='Ask';output.setAttribute('role','status');output.style.whiteSpace='pre-line';output.textContent='Try “Source status” or “Value of Dallas Turner”.';
 label.append(input);form.append(label,button);panel.append(title,form,output);host.append(panel);
 form.addEventListener('submit',e=>{e.preventDefault();output.textContent=describe(ask(input.value));});
 mounted.set(host,panel);return panel;
}
root.fleecedIntelligenceV1=Object.freeze({version,ask,describe,mount});
})();
