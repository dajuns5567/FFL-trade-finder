import test from 'node:test';
import assert from 'node:assert/strict';
import {historicalRosterAssignments as resolve} from '../fleeced-historical-roster-assignments-v1.mjs';
const rows=()=>Array.from({length:32},(_,i)=>({roster_id:i+1,owner_id:null}));
test('three existing 2025 audit corrections are reused',()=>{assert.deepEqual(resolve(2025,rows()).map(r=>r.roster_id),['8','14','26']);});
test('primary owner takes precedence over audit fallback',()=>{const r=rows();r[7].owner_id='primary';assert.equal(resolve(2025,r)[0].user_id,'primary');assert.equal(resolve(2025,r)[0].source,'primary-owner');});
test('no cross-season fallback',()=>{assert.deepEqual(resolve(2024,rows()),[]);assert.deepEqual(resolve(2026,rows()),[]);});
test('co-owner does not substitute for primary',()=>{const r=rows();r[0].co_owners=['x'];assert.deepEqual(resolve(2024,r),[]);});
test('incomplete and duplicate roster evidence rejected',()=>{assert.throws(()=>resolve(2025,rows().slice(1)));const r=rows();r[0].roster_id=2;assert.throws(()=>resolve(2025,r));});
