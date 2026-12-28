import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const acquisitionProductionExtensionPin='8e9f03ffed4ad60acbb8ab9cdef21cdca6b7b4ba31cf286511cbad77993b38a6';
export function verifyAcquisitionProductionExtension(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>2000000)throw Error('Invalid extension size');
 const data=JSON.parse(raw),{digest,...body}=data;
 if(digest!==acquisitionProductionExtensionPin||createHash('sha256').update(JSON.stringify(body)).digest('hex')!==digest)throw Error('Pinned extension mismatch');
 if(data.schema!==1||data.kind!=='ffl-acquisition-production-extension'||data.baseDigest!=='1cf712014780b69b7c908cbea4d020c48487dd50fb7def822414aacd7829a5a3'||data.productionTotalsVerified!==false||data.franchiseContinuityVerified!==false||data.assets.length!==1060||data.franchises.length!==31||data.matchedStarts!==2930||data.unresolvedStarts!==230)throw Error('Invalid extension evidence');
 return {digest,bytes:Buffer.byteLength(raw),assets:data.assets.length,franchises:data.franchises.length,matchedStarts:data.matchedStarts,unresolvedStarts:data.unresolvedStarts};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify({verdict:'ACQUISITION_PRODUCTION_EXTENSION_PINNED_PASS',...verifyAcquisitionProductionExtension(readFileSync(process.argv[2],'utf8'))}));
