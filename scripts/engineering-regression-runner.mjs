// W02a: fixed local diagnostic batch, NOT a production release gate.
// Run only trusted Fleeced commits, without concurrent checkout edits.
import {execFileSync,spawnSync} from 'node:child_process';
import {lstatSync,realpathSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

export const manifest=Object.freeze({
  id:'ffl-local-finder-v1',
  suites:Object.freeze([
    Object.freeze({path:'tests/engineering-inventory.test.mjs',blob:'c9119db5e7e26099c48a14c5fa18ba4f5969dee2',names:Object.freeze(['reports immutable tracked tree, exact duplicate candidates and version families without touching local changes','rejects unknown revisions and unexpected arguments without reporting success'])}),
    Object.freeze({path:'tests/finder-natural-filter-matrix.test.mjs',blob:'0eb8e72969c0ba099bce132692f199edee1e8bf5',names:Object.freeze(['all targeted filter families, intents, manual/alias modes and position choices terminate without a stuck searching state','all singles and two-asset pairs remain eligible with a bounded representative 3-asset family','balanced/need ordinary targeted mode uses indexed max-value neighborhood and retains a safe fallback','regular non-targeted searches still cap blank-package generation and yield between partners','ordinary Finder handles 36 realistic untargeted permutations including full Select All and manual additions'])}),
    Object.freeze({path:'tests/finder-scoped-performance-parity.test.mjs',blob:'d9ed74d64840d47642409e0ea4ea787e6358823d',names:Object.freeze(['scoped max value tier add preserves every fairness call and complete ordered results while reducing rank reads'])})
  ]),
  pinned:Object.freeze({'scripts/engineering-inventory.mjs':'b9bc18b706ae40ca297dd177935f32fde56c43d9'}),
  runtime:Object.freeze(['trade-specific-max-value-v279.js','trade-specific-player-v232.js','trade-specific-blank-router-v325.js','trade-finder-v256-compiled.js','trade-specific-max-tier-add-v300.js','trade-add-assets-complement-v1.js','scripts/engineering-regression-runner.mjs']),
  historical:'ebdd98fe874f83a0d41cfa4fb4a6fef02a57488f:trade-specific-max-tier-add-v300.js'
});
const shaPattern=/^[0-9a-f]{40}$/;
export function localEnv(home){
  return {PATH:process.env.PATH||'/usr/bin:/bin',HOME:home,TMPDIR:home,LANG:'C',LC_ALL:'C',TZ:'UTC',GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'',GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'};
}
export function verifyCheckout(cwd,expected,env,m=manifest){
  const git=(...args)=>execFileSync('git',args,{cwd,env,encoding:'utf8',timeout:15000,maxBuffer:8*1024*1024,stdio:['ignore','pipe','pipe']});
  if(!shaPattern.test(expected))throw Error('Expected a full immutable commit SHA');
  if(realpathSync(git('rev-parse','--show-toplevel').trim())!==realpathSync(cwd))throw Error('Run from repository root');
  if(git('rev-parse','HEAD').trim()!==expected)throw Error('HEAD does not match requested commit');
  if(git('status','--porcelain=v1','--untracked-files=all','--ignore-submodules=none').length)throw Error('Checkout is not clean');
  const pinned={...m.pinned,...Object.fromEntries(m.suites.map(s=>[s.path,s.blob]))};
  const blobs={};
  for(const path of [...new Set([...Object.keys(pinned),...m.runtime])]){
    const row=git('ls-tree',expected,'--',path).trim();
    const entry=/^100(?:644|755) blob ([0-9a-f]{40})\t(.+)$/.exec(row);
    if(!entry||entry[2]!==path)throw Error('Missing tracked regular file: '+path);
    const full=join(realpathSync(cwd),path);
    if(!lstatSync(full).isFile()||realpathSync(full)!==full)throw Error('Not a regular checkout file: '+path);
    const actual=git('hash-object','--no-filters','--',path).trim();
    if(actual!==entry[1])throw Error('Checkout bytes differ: '+path);
    if(pinned[path]&&actual!==pinned[path])throw Error('Protected source changed: '+path);
    blobs[path]=actual;
  }
  git('cat-file','-e',m.historical);
  return blobs;
}
export function assess(result,names){
  const count=names.length;
  if(result.error||result.signal||result.status!==0)return 'Process failure, timeout or unavailable execution';
  const out=result.stdout;
  if(typeof out!=='string'||!/^TAP version 13\r?$/m.test(out))return 'Missing TAP evidence';
  for(const [key,value] of Object.entries({tests:count,pass:count,fail:0,cancelled:0,skipped:0,todo:0})){
    const matches=[...out.matchAll(new RegExp('^# '+key+' (\\d+)\\r?$','gm'))];
    if(matches.length!==1||Number(matches[0][1])!==value)return 'Missing or unexpected TAP count: '+key;
  }
  const subtests=[...out.matchAll(/^# Subtest: (.+)\r?$/gm)].map(m=>m[1].trimEnd());
  const passed=[...out.matchAll(/^ok (\d+) - (.+)\r?$/gm)].map(m=>[Number(m[1]),m[2].trimEnd()]);
  const plan=[...out.matchAll(/^1\.\.(\d+)\r?$/gm)];
  if(JSON.stringify(subtests)!==JSON.stringify(names)||JSON.stringify(passed)!==JSON.stringify(names.map((name,i)=>[i+1,name]))||plan.length!==1||Number(plan[0][1])!==count)return 'Expected named tests not observed';
  return null;
}
export function runSuite(cwd,env,suite){
  const start=performance.now();
  const result=spawnSync(process.execPath,['--test','--test-reporter=tap','--test-concurrency=1',suite.path],{cwd,env,encoding:'utf8',timeout:180000,killSignal:'SIGKILL',maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe']});
  const reason=assess(result,suite.names);
  return {path:suite.path,expectedTests:suite.names.length,status:reason?'blocked':'passed',reason,exitStatus:result.status,signal:result.signal,durationMs:Math.round(performance.now()-start),stdout:result.stdout??'',stderr:result.stderr??''};
}
export function diagnostic(cwd,expected){
  const report={schema:1,manifest:manifest.id,commit:expected,node:process.version,platform:process.platform,arch:process.arch,diagnosticStatus:'blocked',releaseReady:false,suites:manifest.suites.map(s=>({path:s.path,status:'not_run'}))};
  let home;
  try{
    if(process.versions.node.split('.')[0]!=='22')throw Error('Node 22 required for this batch');
    home=mkdtempSync(join(tmpdir(),'ffl-regression-'));
    const env=localEnv(home);
    report.blobs=verifyCheckout(cwd,expected,env);
    for(const [i,suite] of manifest.suites.entries()){
      report.suites[i]=runSuite(cwd,env,suite);
      if(report.suites[i].status!=='passed')throw Error('Required diagnostic suite blocked: '+suite.path);
    }
    const after=verifyCheckout(cwd,expected,env);
    if(JSON.stringify(after)!==JSON.stringify(report.blobs))throw Error('Checkout identity changed during execution');
    report.diagnosticStatus='passed';
  }catch(error){report.reason=error instanceof Error?error.message:'Diagnostic unavailable'}
  finally{if(home)try{rmSync(home,{recursive:true,force:true})}catch{report.diagnosticStatus='blocked';report.reason='Temporary directory cleanup unverified'}}
  return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  if(args.length!==1||!shaPattern.test(args[0])){
    console.error('Usage: node scripts/engineering-regression-runner.mjs <full HEAD commit SHA>');
    process.exitCode=2;
  }else{
    const report=diagnostic(process.cwd(),args[0]);
    console.log(JSON.stringify(report,null,2));
    if(report.diagnosticStatus!=='passed')process.exitCode=1;
  }
}
