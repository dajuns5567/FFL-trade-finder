import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {V114_ASSETS,directionalHtml} from '../netlify/functions/lib/idp-v114-assets.mjs';
import site from '../netlify/functions/site-v29.mjs';
const root=mkdtempSync(join(tmpdir(),'ffl-butterfly-'));
try{
 const response=await site();assert.ok(response.ok);
 const html=await response.text();
 const asset=V114_ASSETS['value-history-v276.js'];
 const bytes=readFileSync(asset.path);
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 const integrity='sha384-'+createHash('sha384').update(bytes).digest('base64');
 const old='/'+asset.path+'?v='+asset.blob;
 assert.ok(html.includes(old),'Directional asset absent from actual loader');
 assert.ok(html.includes(asset.integrity));
 const candidate=html.replace(old,'/'+asset.path+'?v='+blob).replace(asset.integrity,integrity);
 assert.notEqual(candidate,html);
 assert.equal(candidate.replace('/'+asset.path+'?v='+blob,old).replace(integrity,asset.integrity),html);
 mkdirSync(join(root,'assets/idp-v114'),{recursive:true});
 writeFileSync(join(root,asset.path),bytes);
 writeFileSync(join(root,'index.html'),candidate);
 assert.equal(createHash('sha384').update(readFileSync(join(root,asset.path))).digest('base64'),integrity.slice(7));
 assert.ok(bytes.toString().includes('data-vh-butterfly-kind'));
 assert.ok(bytes.toString().includes('/.netlify/functions/butterfly-history?'));
 console.log(JSON.stringify({result:'BUTTERFLY_LOCAL_PROJECTION_PASS',blob,integrity,releasePinsUnchanged:true,launchAllowed:false}));
}finally{rmSync(root,{recursive:true,force:true})}
