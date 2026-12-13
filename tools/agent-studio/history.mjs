// A03: offline index of local synthetic run reports; no server or browser execution.
import {homedir} from 'node:os';
import {join} from 'node:path';
import {mkdirSync,lstatSync,readdirSync,readFileSync,writeFileSync,renameSync,rmSync,mkdtempSync} from 'node:fs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statuses=['running','passed','failed'];
const labels={running:'Unfinished',passed:'Passed',failed:'Failed'};
const namePattern=/^run-[A-Za-z0-9]{6}$/;
function valid(t){
  if(t?.schema!==1||!statuses.includes(t.status)||!Array.isArray(t.events)||!t.events.length||t.events.length>26)return false;
  const events=t.events;
  if(!events.every((e,i)=>e?.sequence===i+1&&e.actor==='Workflow runner'&&typeof e.action==='string'&&e.action.length>0&&e.action.length<=120&&typeof e.at==='string'&&e.at.length<=32&&Number.isFinite(Date.parse(e.at))&&statuses.includes(e.status)&&(i%2===0?e.status==='running':e.status!=='running'&&e.action===events[i-1].action&&Number.isFinite(e.durationMs)&&e.durationMs>=0)))return false;
  if(t.status!=='running'&&(events.length%2!==0||events.at(-1).action!=='Close browser'))return false;
  if(t.status==='passed'&&events.some(e=>e.status==='failed'))return false;
  if(t.status==='failed'&&!events.some(e=>e.status==='failed'))return false;
  return true;
}
function readRuns(root){
  const entries=readdirSync(root,{withFileTypes:true}).filter(e=>namePattern.test(e.name));
  const runs=[];let invalid=0;
  for(const entry of entries){
    try{
      const dir=join(root,entry.name);if(!entry.isDirectory()||!lstatSync(dir).isDirectory())throw Error('directory');
      const timeline=join(dir,'timeline.json'),report=join(dir,'report.html');
      const stat=lstatSync(timeline),reportStat=lstatSync(report);
      if(!stat.isFile()||stat.size>262144||!reportStat.isFile()||!reportStat.size)throw Error('file');
      const t=JSON.parse(readFileSync(timeline,'utf8'));if(!valid(t))throw Error('timeline');
      runs.push({id:entry.name,status:t.status,events:t.events,last:t.events.at(-1).at});
    }catch{invalid++}
  }
  runs.sort((a,b)=>Date.parse(b.last)-Date.parse(a.last)||a.id.localeCompare(b.id));
  return {runs:runs.slice(0,50),total:runs.length,invalid};
}
function render({runs,total,invalid}){
  const count=status=>runs.filter(r=>r.status===status).length;
  const event=e=>`<li><strong>${esc(e.action)}</strong> <span class="${esc(e.status)}">${esc(e.status)}</span><small>${esc(e.actor)} · ${esc(e.at)}${Number.isFinite(e.durationMs)?` · ${e.durationMs} ms`:''}${Number.isInteger(e.screenshotBytes)&&e.screenshotBytes>0?' · Screenshot captured':''}</small></li>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>Agent Studio — Run history</title><style>
  *{box-sizing:border-box}body{margin:0;background:#11151c;color:#e6eaf2;font:15px system-ui,sans-serif}main{max-width:1050px;margin:auto;padding:28px}header{border-bottom:1px solid #344052;margin-bottom:20px}h1{font-size:28px;margin:0}h2{font-size:19px;margin:0 0 12px}p,small{color:#aeb8c8;line-height:1.5}small{display:block;font-size:12px}a{color:#c7d2fe}a:focus-visible,summary:focus-visible{outline:2px solid #c7d2fe;outline-offset:4px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:20px 0}.stat,article{background:#1b2330;border:1px solid #303b4c;border-radius:12px;padding:16px}.stat strong{font-size:25px;display:block}article{margin:12px 0}.row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.passed{color:#86efac}.failed{color:#fca5a5}.running{color:#fcd34d}.status{font-weight:700}summary{cursor:pointer;margin-top:14px}ol{padding-left:24px}li{padding:8px 0;border-top:1px solid #303b4c;overflow-wrap:anywhere}li span{margin-left:8px}@media(max-width:560px){main{padding:14px}.stats{gap:6px}.stat{padding:10px;font-size:12px}}
  </style></head><body><main><header><h1>Agent Studio</h1><p>Run history · Local reports · No AI agent connected</p></header><h2>Workflow overview</h2><p>Snapshot generated ${esc(new Date().toISOString())}. This is saved history, not live process monitoring. Regenerate the index after another run.</p><div class="stats"><div class="stat"><strong class="passed">${count('passed')}</strong>Passed</div><div class="stat"><strong class="failed">${count('failed')}</strong>Failed</div><div class="stat"><strong class="running">${count('running')}</strong>Unfinished</div></div><p>Showing ${runs.length} of ${total} valid run records · ${invalid} unavailable or invalid · counts describe displayed runs only.</p><h2>Recent executions</h2>${runs.length?runs.map(r=>`<article><div class="row"><strong>${esc(r.id)}</strong><span class="status ${r.status}">${labels[r.status]}</span></div><p>Last recorded action: ${esc(r.last)} · ${r.events.length} events</p><a href="${r.id}/report.html">Open browser screenshots and full report</a><details><summary>Action timeline</summary><ol>${r.events.map(event).join('')}</ol></details></article>`).join(''):'<p>No verified local runs to display.</p>'}</main></body></html>`;
}
if(process.argv.length!==2){console.error('Usage: node tools/agent-studio/history.mjs');process.exit(2)}
try{
  const root=join(homedir(),'Agent-Studio-runs');mkdirSync(root,{recursive:true,mode:0o700});
  if(!lstatSync(root).isDirectory())throw Error('Invalid local run root');
  const state=readRuns(root);const dir=mkdtempSync(join(root,'.index-'));
  try{const temp=join(dir,'index.html');writeFileSync(temp,render(state),{mode:0o600});renameSync(temp,join(root,'index.html'));}finally{rmSync(dir,{recursive:true,force:true})}
  console.log('Local dashboard: '+join(root,'index.html'));console.log(`${state.total} valid run records; ${state.invalid} unavailable or invalid.`);
}catch{console.error('Local dashboard could not be generated. Existing reports are unchanged.');process.exitCode=1;}
