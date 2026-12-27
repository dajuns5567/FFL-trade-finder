// Read pinned Git objects and write a local forward/rollback bundle only.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {LEDGER_INDEX,validateLedger,assertLegacyProjectionCovered} from './draft-observation-ledger.mjs';
import {AWARD_RECORDS_PATH,normalizeHistoricalDraftOwner,mergeDraftRecords} from '../netlify/functions/lib/award-records-durable.mjs';

const revision='1fea4cf167a8018338ece3278efe886149bd8ab5';
const [output]=process.argv.slice(2);
assert.ok(output && process.argv.length===3,'Provide a new output directory');
const read=path=>execFileSync('git',['show',revision+':'+path],{encoding:'utf8'});
const encode=value=>JSON.stringify(value)+'\n';
const correctionCount=rows=>rows.filter(row=>normalizeHistoricalDraftOwner(row)!==row).length;
const index=JSON.parse(read(LEDGER_INDEX));
const archive=JSON.parse(read(AWARD_RECORDS_PATH));
const rows=validateLedger(index,read);
assertLegacyProjectionCovered(rows,archive);
assert.equal(rows.length,39149);
assert.equal(correctionCount(rows),243);
assert.equal(archive.records.length,5000);
assert.equal(correctionCount(archive.records),30);
const records=archive.records.map(normalizeHistoricalDraftOwner);
assert.deepEqual(mergeDraftRecords(records,archive.records),records);
const correctedArchive={...archive,records};
const forward=new Map([[AWARD_RECORDS_PATH,encode(correctedArchive)]]);
const obsolete=[];
const shards=index.shards.map(shard=>{
 const original=JSON.parse(read(shard.path));
 if(!correctionCount(original))return shard;
 const content=encode(original.map(normalizeHistoricalDraftOwner));
 const sha256=createHash('sha256').update(content).digest('hex');
 const path=join(dirname(shard.path),sha256+'.json');
 assert.ok(!forward.has(path) && !index.shards.some(item=>item.path===path));
 forward.set(path,content);
 obsolete.push(shard.path);
 return {...shard,path,sha256};
});
const correctedIndex={...index,shards};
forward.set(LEDGER_INDEX,encode(correctedIndex));
const correctedRows=validateLedger(correctedIndex,path=>forward.get(path)??read(path));
assert.deepEqual(correctedRows,rows.map(normalizeHistoricalDraftOwner));
assertLegacyProjectionCovered(correctedRows,correctedArchive);

const rollback=new Map([...obsolete,AWARD_RECORDS_PATH,LEDGER_INDEX].map(path=>[path,read(path)]));
const rollbackRemove=[...forward.keys()].filter(path=>!rollback.has(path));
const manifest={baseCommit:revision,forwardRemove:obsolete,rollbackRemove,forwardFiles:[...forward.keys()],rollbackFiles:[...rollback.keys()]};
mkdirSync(output);
for(const [direction,files] of [['forward',forward],['rollback',rollback]]){
 for(const [path,content] of files){
  const target=join(output,direction,path);
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,content,{flag:'wx'});
 }
}
writeFileSync(join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log('V116_ARCHIVE_PLAN_PASS',JSON.stringify({revision,publicRows:records.length,publicCorrections:30,ledgerRows:correctedRows.length,ledgerCorrections:243,replacedShards:obsolete.length,unassigned:archive.unattributed_draft_records.length,awardPeriods:archive.history.length}));
