// Read-only audit of actual archived canonical prices. Never infer a game caused
// a move from timestamp alone. Missing rows are not zero-valued assets.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2], playersPath=process.argv[3];
assert.ok(root&&playersPath,'usage: node scripts/audit-idp-canonical-tail.mjs <snapshot-directory> <players.json>');
const players=JSON.parse(fs.readFileSync(playersPath,'utf8'));
const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);
const model='idp-v101-verified-role-growth-v100-source-free-lineage',blob='443c8497a95e793665fb78474feaee49bd57e88f';
const snapshots=walk(root).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(f,'utf8'))).sort((a,b)=>Date.parse(a.t)-Date.parse(b.t));
const verified=s=>s.valuation_model===model&&s.valuation_contract==='precision-idp-runtime-v101-20261119'&&s.provenance?.canonical_parity==='exact'&&s.provenance?.model_blob_sha===blob&&s.provenance?.candidate_read_only!==true&&s.provenance?.consensus_sources>=7&&Array.isArray(s.rows);
const name=id=>players[id]?.full_name||[players[id]?.first_name,players[id]?.last_name].filter(Boolean).join(' ')||id;
const rows=s=>new Map(s.rows.filter(x=>x.pos==='IDP'&&Number.isFinite(x.value)&&x.value>0).map(x=>[String(x.id),x]));
const sourceMap=s=>new Map((s.provenance?.source_manifest||[]).map(x=>[x.name,x.hash]));
const sourceDiff=(a,b)=>{const x=sourceMap(a),y=sourceMap(b);return [...new Set([...x.keys(),...y.keys()])].filter(k=>!x.has(k)||!y.has(k)||x.get(k)!==y.get(k))};
const thresholds=[500,1000,1500,2000];
const summarize=m=>({observations:m.length,players:new Set(m.map(x=>x.id)).size,losses:Object.fromEntries(thresholds.map(t=>[t,m.filter(x=>x.delta<=-t).length])),gains:Object.fromEntries(thresholds.map(t=>[t,m.filter(x=>x.delta>=t).length])),loss25Pct:m.filter(x=>x.pct<=-25).length});
const changes=[],pairs=[],turner=[],rousseau=[];
for(let i=0;i<snapshots.length;i++){
 const b=snapshots[i];if(!verified(b))continue;
 const br=rows(b);
 for(const [id,out] of [['11667',turner],['7627',rousseau]])if(br.has(id))out.push({t:b.t,...br.get(id)});
 if(!i||!verified(snapshots[i-1]))continue;
 const a=snapshots[i-1],ar=rows(a),hours=(Date.parse(b.t)-Date.parse(a.t))/3600000;
 assert.ok(hours>0,'duplicate or invalid snapshot timestamp');
 const sources=sourceDiff(a,b),pair={from:a.t,to:b.t,hours,changedSources:sources,universeBefore:a.rows.length,universeAfter:b.rows.length,gitCommitChanged:a.provenance.git_commit!==b.provenance.git_commit};
 pairs.push(pair);
 for(const [id,x] of ar){
  const y=br.get(id);if(!y)continue;
  const delta=y.value-x.value;
  changes.push({id,name:name(id),before:x.value,after:y.value,delta,pct:100*delta/x.value,rankBefore:x.overall,rankAfter:y.overall,...pair});
 }
}
const short=changes.filter(x=>x.hours<=24),largestLosses=short.slice().sort((a,b)=>a.delta-b.delta).slice(0,20),largestGains=short.slice().sort((a,b)=>b.delta-a.delta).slice(0,10);
const report={first:snapshots[0]?.t,last:snapshots.at(-1)?.t,snapshots:snapshots.length,verifiedSnapshots:snapshots.filter(verified).length,pairs:pairs.length,pairsWithin24h:pairs.filter(x=>x.hours<=24).length,all:summarize(changes),within24h:summarize(short),unchangedSourceManifestWithin24h:summarize(short.filter(x=>!x.changedSources.length)),largestLosses,largestGains,turner,rousseau};
console.log(JSON.stringify(report,null,2));
