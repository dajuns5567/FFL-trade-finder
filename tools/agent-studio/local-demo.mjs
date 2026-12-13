// Fixed synthetic demonstration: no network destinations or external inputs.
import {homedir} from 'node:os';
import {join} from 'node:path';
import {readFileSync,mkdirSync,mkdtempSync,writeFileSync,renameSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runWorkflow,publicTimeline,renderReport} from './workflow.mjs';

if(process.argv.length!==2){console.error('Usage: node tools/agent-studio/local-demo.mjs');process.exit(2)}
const root=join(homedir(),'Agent-Studio-runs');
mkdirSync(root,{recursive:true,mode:0o700});
const dir=mkdtempSync(join(root,'run-'));
const packageRoot=join(homedir(),'FFL-tools','node_modules','playwright');
let browser,context,page,lastSequence=0;
function save(name,content){
  const temp=join(dir,name+'.tmp');
  writeFileSync(temp,content,{mode:0o600});
  renameSync(temp,join(dir,name));
}
function record(state){
  const timeline=publicTimeline(state);
  save('report.html',renderReport(state));
  save('timeline.json',JSON.stringify(timeline,null,2)+'\n');
  const event=timeline.events.at(-1);
  if(event&&event.sequence>lastSequence){console.log(JSON.stringify(event));lastSequence=event.sequence}
}
console.log('Local visual report: '+join(dir,'report.html'));
try{
  const result=await runWorkflow([
    {label:'Open isolated Chromium',run:async()=>{
      if(JSON.parse(readFileSync(join(packageRoot,'package.json'),'utf8')).version!=='1.55.0')throw Error('Pinned Playwright required');
      const {chromium}=createRequire(import.meta.url)(packageRoot);
      browser=await chromium.launch({headless:true,chromiumSandbox:true,timeout:15000});
      context=await browser.newContext({serviceWorkers:'block',acceptDownloads:false,viewport:{width:960,height:640}});
      await context.route('**/*',route=>route.abort());
      page=await context.newPage();
      page.setDefaultTimeout(5000);
    }},
    {label:'Load local synthetic fixture',run:async()=>{
      await page.setContent('<!doctype html><title>Agent Studio</title><body style="background:#121722;color:white;font:24px sans-serif;padding:48px"><h1>Agent Studio</h1><p id="status">Ready for synthetic browser test</p><button id="test">Run local test</button><script>document.getElementById("test").onclick=()=>{document.getElementById("status").textContent="Browser interaction verified";document.getElementById("test").disabled=true}</script></body>',{timeout:5000});
      return page.screenshot({timeout:5000});
    }},
    {label:'Click Run local test',run:async()=>{
      await page.getByRole('button',{name:'Run local test'}).click();
      return page.screenshot({timeout:5000});
    }},
    {label:'Verify expected text',run:async()=>{
      if(await page.locator('#status').innerText()!=='Browser interaction verified')throw Error('Assertion failed');
    }}
  ],async()=>{try{if(context)await context.close()}finally{if(browser)await browser.close()}},record);
  console.log('Workflow result: '+result.status);
  if(result.status!=='passed')process.exitCode=1;
}catch{
  console.error('Workflow report could not be completed; no successful result established.');
  process.exitCode=1;
}
