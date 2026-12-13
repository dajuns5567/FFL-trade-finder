// A01: local-only synthetic browser readiness probe; not a remote runner.
import {availableParallelism,arch,totalmem,homedir} from 'node:os';
import {readFileSync,statfsSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const [mode,...extra]=process.argv.slice(2);
if(extra.length||!['--check','--headless','--headed'].includes(mode)){
  console.error('Usage: node tools/agent-studio/readiness.mjs --check|--headless|--headed');
  process.exit(2);
}
const root=join(homedir(),'FFL-tools','node_modules','playwright');
const version='1.55.0';
let installed=null;
try{installed=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version??null;}catch{}
let freeMiB=null;
try{const s=statfsSync(homedir());freeMiB=Math.floor(s.bavail*s.bsize/1048576);}catch{}
const result={schema:1,mode:mode.slice(2),node:process.version,architecture:arch(),cpus:availableParallelism(),memoryMiB:Math.floor(totalmem()/1048576),freeDiskMiB:freeMiB,playwright:installed,browser:'not-run'};
if(mode!=='--check'){
  let browser;
  try{
    if(installed!==version)throw new Error('installation');
    const {chromium}=createRequire(import.meta.url)(root);
    browser=await chromium.launch({headless:mode==='--headless',chromiumSandbox:true,timeout:15000,slowMo:mode==='--headed'?350:0});
    const context=await browser.newContext({serviceWorkers:'block',acceptDownloads:false,viewport:{width:960,height:640}});
    await context.route('**/*',route=>route.abort());
    const page=await context.newPage();
    page.setDefaultTimeout(5000);
    await page.setContent('<title>Agent Studio</title><body style="background:#121722;color:white;font:24px sans-serif;padding:48px"><h1>Agent Studio</h1><p id="status">Ready for synthetic browser test</p><button id="test">Run local test</button><script>document.getElementById("test").onclick=()=>document.getElementById("status").textContent="Browser interaction verified"</script></body>',{timeout:5000});
    await page.getByRole('button',{name:'Run local test'}).click();
    if(await page.locator('#status').innerText()!=='Browser interaction verified')throw new Error('assertion');
    const image=await page.screenshot({timeout:5000});
    result.screenshotBytes=image.length;
    result.screenshotSHA256=createHash('sha256').update(image).digest('hex');
    if(mode==='--headed')await new Promise(resolve=>setTimeout(resolve,2500));
    await context.close();
    await browser.close();browser=undefined;
    result.browser='passed';
  }catch{
    result.browser='blocked';
    result.reason=installed!==version?'Install the pinned Playwright 1.55.0 package in FFL-tools first.':'Browser launch, synthetic interaction, screenshot or shutdown failed; inspect the local browser installation and sandbox support.';
    process.exitCode=1;
  }finally{
    if(browser){try{await browser.close();}catch{process.exitCode=1;}}
  }
}
console.log(JSON.stringify(result,null,2));
