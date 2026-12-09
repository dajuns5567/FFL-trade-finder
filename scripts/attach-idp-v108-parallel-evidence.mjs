// Additive, atomic compact snapshot: old V103 evidence stays unchanged.
// The V108 runtime selects the separately verified field.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const [legacy,extended,dest]=process.argv.slice(2);
assert.ok(legacy&&extended&&dest);
assert.notEqual(path.resolve(legacy),path.resolve(dest),'validate a separate output before replacing active file');
execFileSync(process.execPath,['scripts/verify-idp-five-game-parallel.mjs',legacy,extended],{stdio:'inherit'});
const old=JSON.parse(fs.readFileSync(legacy,'utf8')),next=JSON.parse(fs.readFileSync(extended,'utf8'));
assert.equal(old.idpProductionEvidenceV108,undefined,'unexpected previously attached evidence');
const combined={...old};
if(next.idpProductionEvidence)combined.idpProductionEvidenceV108=next.idpProductionEvidence;
const {idpProductionEvidenceV108:v108,...rest}=combined;
assert.deepEqual(rest,old);
assert.deepEqual(v108,next.idpProductionEvidence);
fs.writeFileSync(dest+'.tmp',JSON.stringify(combined));
fs.renameSync(dest+'.tmp',dest);
console.log('V108_DUAL_COMPACT_PASS '+JSON.stringify({week:old.completedWeek,legacyRecords:Object.keys(old.idpProductionEvidence?.records||{}).length,newRecords:Object.keys(v108?.records||{}).length,oldCompactUnchanged:true}));
