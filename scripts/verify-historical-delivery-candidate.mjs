import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
export const historicalDeliveryPin='1cf712014780b69b7c908cbea4d020c48487dd50fb7def822414aacd7829a5a3';
export function verifyHistoricalDeliveryPackage(raw,{expectedDigest=historicalDeliveryPin}={}){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>2000000)throw Error('Invalid package size');
 const data=JSON.parse(raw),{digest,...body}=data;
 if(digest!==expectedDigest||createHash('sha256').update(JSON.stringify(body)).digest('hex')!==expectedDigest)throw Error('Pinned historical package mismatch');
 if(data.schema!==1||data.kind!=='ffl-historical-delivery-candidate'||data.production?.productionTotalsVerified!==false||data.production.franchiseContinuityVerified!==false||data.acquisition?.franchiseContinuityVerified!==false)throw Error('Invalid candidate flags');
 const p=data.production,a=data.acquisition;
 const sum=(rs,k)=>rs.reduce((n,r)=>n+(r[k]??0),0);
 const count={players:p.players.length,productionFranchises:p.franchises.length,starts:sum(p.players,'starts'),points:sum(p.players,'points'),assets:a.assets.length,acquisitionFranchises:a.franchises.length,allocatedCost:sum(a.franchises,'allocatedAcquisitionCost')};
 if(count.players!==770||count.productionFranchises!==32||count.starts!==9226||Math.abs(count.points-104440.22)>0.0001||count.assets!==513||count.acquisitionFranchises!==31||count.allocatedCost!==56356||sum(a.assets,'pricedTransactions')!==28||sum(a.assets,'allocatedAcquisitionCost')!==count.allocatedCost)throw Error('Historical package readback reconciliation mismatch: '+JSON.stringify(count));
 return {digest,bytes:Buffer.byteLength(raw),...count};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [path,stage]=process.argv.slice(2);if(!path)throw Error('Package path required');
 const raw=readFileSync(path,'utf8'),receipt=verifyHistoricalDeliveryPackage(raw);
 if(stage){
  const target=resolve(stage),prefix=resolve(tmpdir())+'/';
  if(!target.startsWith(prefix)||target===resolve(tmpdir()))throw Error('Stage must be a new temporary directory');
  mkdirSync(target,{recursive:false});mkdirSync(join(target,'data'));writeFileSync(join(target,'data','historical-delivery-candidate.json'),raw,{flag:'wx'});
 }
 console.log(JSON.stringify({verdict:'HISTORICAL_DELIVERY_PINNED_READBACK_PASS',...receipt,staged:!!stage}));
}
