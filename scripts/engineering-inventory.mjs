// Offline inventory of a committed Git tree. Candidates are not deletion decisions.
import {execFileSync} from 'node:child_process';
const env = {...process.env, GIT_NO_LAZY_FETCH:'1', GIT_OPTIONAL_LOCKS:'0'};
const git = (...args) => execFileSync('git',args,{env,maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']});
function group(map,key,path) {
  if (!map.has(key)) map.set(key,[]);
  map.get(key).push(path);
}
try {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !args[0] || args[0].startsWith('-')) throw Error('Usage: node scripts/engineering-inventory.mjs <commit-or-ref>');
  const commit = git('rev-parse','--verify','--end-of-options',args[0]+'^{commit}').toString('ascii').trim();
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(commit)) throw Error('Invalid commit identity');
  const tree = new TextDecoder('utf-8',{fatal:true}).decode(git('ls-tree','-r','-z','--full-tree',commit));
  const entries = tree.split('\0').filter(Boolean).map(row => {
    const tab = row.indexOf('\t');
    if (tab < 0) throw Error('Invalid tree entry');
    const [mode,type,blob] = row.slice(0,tab).split(' ');
    return {mode,type,blob,path:row.slice(tab+1)};
  });
  const paths = entries.map(e=>e.path).sort();
  const browser = entries.filter(e=>e.type==='blob' && /^100(?:644|755)$/.test(e.mode) && /^[^/]+\.(?:js|css)$/.test(e.path)).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
  const duplicates = new Map(), families = new Map();
  for (const e of browser) {
    group(duplicates,e.mode+':'+e.blob,e.path);
    const match = /^(.*)-v\d+(?:-.*)?\.(js|css)$/.exec(e.path);
    if (match) group(families,match[1]+'.'+match[2],e.path);
  }
  const report = {
    schema:1, commit, trackedEntries:entries.length,
    browserCandidates:browser.map(e=>e.path),
    duplicateBrowserCandidates:[...duplicates.values()].filter(g=>g.length>1),
    versionFamilies:Object.fromEntries([...families].filter(([,g])=>g.length>1)),
    tests:paths.filter(p=>p.startsWith('tests/')),
    workflows:paths.filter(p=>/^\.github\/workflows\/[^/]+\.ya?ml$/.test(p)),
    functions:paths.filter(p=>p.startsWith('netlify/functions/')),
    limitations:'Committed tree metadata only. Root JS/CSS candidates are not proven live, unused or interchangeable. No runtime reachability, deployment identity or regression verdict.'
  };
  console.log(JSON.stringify(report,null,2));
} catch (error) {
  console.error('Inventory blocked: '+(error instanceof Error?error.message:String(error)));
  process.exitCode=1;
}
