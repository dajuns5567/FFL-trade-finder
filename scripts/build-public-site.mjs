import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,copyFileSync,rmSync,writeFileSync,statSync} from 'node:fs';
import {dirname,extname,posix,resolve} from 'node:path';
import assert from 'node:assert/strict';
import site from '../netlify/functions/site-v29.mjs';
// Build context is trusted here, unlike optional Lambda runtime variables.
 // Always reset the checked-in production default, including cached builds.
 const inquirerPreviewBuild=process.env.SITE_ID==='a516be3b-6c65-4f54-a9fb-23c5361bf3d2'&&process.env.CONTEXT==='deploy-preview'&&String(process.env.REVIEW_ID)==='661';
 writeFileSync(new URL('../netlify/functions/lib/inquirer-preview-build-context.mjs',import.meta.url),'// Generated for this build only.\nexport const inquirerPreviewBuild='+inquirerPreviewBuild+';\n');
 console.log('INQUIRER_BUILD_ARCHIVE '+(inquirerPreviewBuild?'inquirer-preview-661':'inquirer-archive'));
const target=resolve('.public-site');
const tracked=new Set(execFileSync('git',['ls-files','-z'],{maxBuffer:32*1024*1024}).toString('utf8').split('\0').filter(Boolean));
const publicExt=new Set(['.js','.css','.json','.png','.jpg','.jpeg','.webp','.gif','.svg','.ico','.woff','.woff2','.ttf','.webmanifest']);
const denied=/^(?:netlify|scripts|tests|artifacts|node_modules|\.github|\.git|\.tmp)(?:\/|$)/;
const files=new Set(),queue=[],endpoints=new Set();
function assetName(raw,from=''){
 const literal=String(raw||'').trim();
 if(!literal||/^(?:https?:|data:|blob:|mailto:|tel:|#|\/\/)/i.test(literal))return null;
 const clean=literal.split(/[?#]/,1)[0];
 if(!clean||clean.includes('\\')||clean.includes('%')||clean.split('/').includes('..'))return null;
 const file=clean.startsWith('/')?clean.slice(1):posix.normalize(posix.join(dirname(from==='page.html'?'':from),clean));
 if(!file||denied.test(file)||file.split('/').some(p=>p.startsWith('.'))||!publicExt.has(extname(file).toLowerCase()))return null;
 // Root browser assets and explicitly referenced public data/image assets only.
 if(file.includes('/')&&!/^(?:data|assets|images|img|fonts)\//.test(file))return null;
 return file;
}
function include(raw,from='',required=false){
 const file=assetName(raw,from);
 if(!file)return;
 if(!tracked.has(file)){
  if(required&&!file.startsWith('sleeper-data/'))throw Error('Required browser asset missing: '+file);
  return;
 }
 if(files.has(file))return;
 assert(statSync(file).isFile(),'Asset is not a regular file: '+file);
 files.add(file);queue.push(file);
}
const response=await site();if(!response.ok)throw Error('Could not assemble actual public loader');
const html=await response.text();
for(const m of html.matchAll(/<(?:script|link|img|source)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["']/gi))include(m[1],'page.html',true);
// A root-path reference inside actual runtime scripts (source verification,
// image assets, lazy JSON etc.) is part of the public dependency closure.
function inspect(text,from){
 for(const m of text.matchAll(/\/\.netlify\/functions\/([A-Za-z0-9_-]+)/g))endpoints.add(m[1]);
 for(const m of text.matchAll(/["'\x60](\/?[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*\.(?:js|css|json|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|webmanifest)(?:\?[^"'\x60\s]*)?)["'\x60]/gi))include(m[1],from);
 for(const m of text.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/gi))include(m[1],from);
}
inspect(html,'page.html');
while(queue.length){const file=queue.shift();if(/\.(?:js|css)$/i.test(file))inspect(readFileSync(file,'utf8'),file)}
if(tracked.has('favicon.ico'))include('favicon.ico','page.html');
assert(files.size>=70,'Public loader asset inventory unexpectedly incomplete: '+files.size);
assert(![...endpoints].some(n=>n.endsWith('-probe')||/^site-v(?:1[7-9]|2[0-8])$/.test(n)||n==='inquirer-publish-scheduled'),'Public runtime unexpectedly depends on a restricted legacy diagnostic endpoint');
rmSync(target,{recursive:true,force:true});mkdirSync(target,{recursive:true});
for(const file of [...files].sort()){
 const out=resolve(target,file);assert(out.startsWith(target+'/'));
 mkdirSync(dirname(out),{recursive:true});copyFileSync(file,out);
}
copyFileSync('robots.txt',resolve(target,'robots.txt'));
writeFileSync(resolve(target,'_headers'),"/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  X-Robots-Tag: noindex, nofollow, noarchive\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n");
console.log('PUBLIC_ASSET_MANIFEST '+JSON.stringify({count:files.size,paths:[...files].sort(),excludedTrackedFiles:tracked.size-files.size-1,referencedFunctionEndpoints:[...endpoints].sort()}));
