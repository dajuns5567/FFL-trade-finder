// Local workflow execution and evidence rendering. Only trusted, bundled steps.
import {createHash} from 'node:crypto';
const pngSignature=Buffer.from([137,80,78,71,13,10,26,10]);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export async function runWorkflow(steps,cleanup,notify=()=>{}) {
  if(!Array.isArray(steps)||steps.length<1||steps.length>12||steps.some(s=>typeof s?.label!=='string'||!s.label.length||s.label.length>120||typeof s.run!=='function')||typeof cleanup!=='function'||typeof notify!=='function')throw Error('Invalid bundled workflow');
  const state={schema:1,status:'running',events:[]};
  let reportError;
  function publish(){if(!reportError){try{notify(state)}catch(error){reportError=error instanceof Error?error:Error('Report write failed')}}}
  function emit(action,status,extra={}){
    state.events.push({sequence:state.events.length+1,at:new Date().toISOString(),actor:'Workflow runner',action,status,...extra});
    publish();
  }
  async function perform(label,run,isCleanup=false){
    const start=performance.now();
    emit(label,'running');
    if(reportError&&!isCleanup)return false;
    let image;
    try{
      image=await run();
      if(image!==undefined&&(!Buffer.isBuffer(image)||image.length<=8||image.length>1048576||!image.subarray(0,8).equals(pngSignature)))throw Error('Invalid screenshot');
    }catch{
      emit(label,'failed',{durationMs:Math.round(performance.now()-start),detail:'Action failed; subsequent workflow steps stopped.'});
      return false;
    }
    emit(label,'passed',{durationMs:Math.round(performance.now()-start),...(image?{image}:{})});
    return !reportError;
  }
  let passed=true;
  try{
    for(const step of steps){if(!await perform(step.label,step.run)){passed=false;break}}
  }finally{
    if(!await perform('Close browser',cleanup,true))passed=false;
  }
  if(reportError)throw reportError;
  state.status=passed?'passed':'failed';
  publish();
  if(reportError)throw reportError;
  return state;
}

export function publicTimeline(state){
  return {schema:state.schema,status:state.status,events:state.events.map(({image,...event})=>({...event,...(image?{screenshotBytes:image.length,screenshotSHA256:createHash('sha256').update(image).digest('hex')}:{})}))};
}

export function renderReport(state){
  const frames=state.events.filter(e=>e.image);
  const latest=frames.at(-1);
  const frame=e=>`<figure><img alt="Screenshot after ${escape(e.action)}" src="data:image/png;base64,${e.image.toString('base64')}"><figcaption>${escape(e.action)} · ${escape(e.at)}</figcaption></figure>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">${state.status==='running'?'<meta http-equiv="refresh" content="3">':''}<title>Agent Studio — Local workflow</title><style>
  *{box-sizing:border-box}body{margin:0;background:#11151c;color:#e6eaf2;font:15px system-ui,sans-serif}main{max-width:1060px;margin:auto;padding:24px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}h1{font-size:24px;margin:0}h2{font-size:16px;margin:0 0 14px}p,figcaption{color:#aeb8c8;font-size:13px;line-height:1.5}.status{font-weight:700;text-transform:uppercase}.passed{color:#86efac}.failed{color:#fca5a5}.running{color:#fcd34d}.grid{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px}section{background:#1b2330;border:1px solid #303b4c;padding:18px;border-radius:12px;min-width:0}figure{margin:0 0 12px}img{width:100%;height:auto;border:1px solid #344052;border-radius:8px}ol{padding-left:20px;margin:0}li{padding:9px 0;border-bottom:1px solid #303b4c;overflow-wrap:anywhere}small{display:block;color:#aeb8c8;margin-top:5px}details{margin-top:14px}summary{cursor:pointer}@media(max-width:720px){main{padding:12px}.grid{grid-template-columns:1fr}}
  </style></head><body><main><header><h1>Agent Studio</h1><span class="status ${escape(state.status)}">${escape(state.status)}</span></header><p>Local synthetic workflow · Deterministic runner · No AI agent connected</p><p>Last update: ${escape(state.events.at(-1)?.at??'Not started')}. ${state.status==='running'?'Refreshes every three seconds. If updates stop, check the terminal.':'Run ended.'}</p><div class="grid"><section><h2>Browser monitor</h2>${latest?frame(latest):'<p>Awaiting first screenshot.</p>'}${frames.length>1?`<details><summary>Earlier screenshots (${frames.length-1})</summary>${frames.slice(0,-1).map(frame).join('')}</details>`:''}</section><section><h2>Action timeline</h2><ol>${state.events.map(e=>`<li><strong>${escape(e.action)}</strong> · <span class="${escape(e.status)}">${escape(e.status)}</span><small>${escape(e.actor)} · ${escape(e.at)}${e.durationMs===undefined?'':` · ${e.durationMs} ms`}${e.image?' · Screenshot captured':''}</small>${e.detail?`<small>${escape(e.detail)}</small>`:''}</li>`).join('')}</ol></section></div></main></body></html>`;
}
