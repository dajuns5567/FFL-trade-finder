import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,rmSync,writeFileSync,readdirSync} from 'node:fs';
const git=(...a)=>execFileSync('git',a,{encoding:'utf8'}).trim();
const [tree,parent,mode]=process.argv.slice(2);
const e=process.env;
function check(){
 assert.equal(e.SITE_ID,'a516be3b-6c65-4f54-a9fb-23c5361bf3d2');
 assert.equal(e.CONTEXT,'production');assert.equal(e.BRANCH,'main');assert.equal(e.NETLIFY,'true');
 assert.equal(e.COMMIT_REF,git('rev-parse','HEAD'));
 assert.equal(git('log','-1','--format=%s'),'Forward legacy Fleeced production to current site once 2026-12-12');
 assert.equal(parent,'5c40bc2b855a76f37e98c67fe6fe75a44fcc7c9a');
 assert.match(tree||'',/^[a-f0-9]{40}$/);
 const parents=git('rev-list','--parents','-n','1','HEAD').split(' ');
 assert.equal(parents.length,3);assert.equal(parents[1],parent);
 const entries=execFileSync('git',['ls-tree','HEAD'],{encoding:'utf8'}).split('\n').filter(l=>l&&!l.endsWith('\tnetlify.toml')).join('\n')+'\n';
 assert.equal(execFileSync('git',['mktree','--missing'],{input:entries,encoding:'utf8'}).trim(),tree);
 assert.deepEqual(git('diff','--name-only',parent,'HEAD').split('\n').sort(),[".github/workflows/legacy-site-forwarding.yml",".github/workflows/netlify-v101-one-time-release-gate-ci.yml","netlify.toml","scripts/build-legacy-site-forwarding.mjs"]);
}
if(mode==='--check-only'){
 try{check();console.log('LEGACY_FORWARD_GATE_ACCEPTED')}catch(err){console.error('LEGACY_FORWARD_GATE_DENIED '+err.message);process.exitCode=1}
}else{
 check();
 // No application or API payload is published on the legacy site.
 rmSync('.public-site',{recursive:true,force:true});mkdirSync('.public-site',{recursive:true});
 writeFileSync('.public-site/_redirects','/* https://ffl-trade-finder.netlify.app/:splat 302!\n');
 writeFileSync('.public-site/_headers','/*\n  X-Robots-Tag: noindex, nofollow, noarchive\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Cache-Control: no-store\n');
 writeFileSync('.public-site/index.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Fleeced has moved</title><p>Fleeced has moved to <a href="https://ffl-trade-finder.netlify.app/">the current website</a>.</p></html>');
 // Remove old API sources from this disposable build checkout only.
 rmSync('netlify/functions',{recursive:true,force:true});mkdirSync('netlify/functions',{recursive:true});
 assert.deepEqual(readdirSync('.public-site').sort(),['_headers','_redirects','index.html']);
 assert.deepEqual(readdirSync('netlify/functions'),[]);
 console.log('LEGACY_FORWARD_ONLY_BUILD_PASS');
}
