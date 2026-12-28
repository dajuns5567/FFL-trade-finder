import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historicalDeliveryPin,verifyHistoricalDeliveryPackage} from '../scripts/verify-historical-delivery-candidate.mjs';
import {createHash} from 'node:crypto';
test('both actual browser digest verifiers enforce recorded pin',()=>{for(const path of ['value-history-v276.js','assets/idp-v114/value-history-v276.js'])assert.ok(readFileSync(new URL('../'+path,import.meta.url),'utf8').includes("if(digest!=='"+historicalDeliveryPin+"')return false;"));});
test('self-signed replacement cannot satisfy recorded pin',()=>{const body={schema:1,kind:'ffl-historical-delivery-candidate'};assert.throws(()=>verifyHistoricalDeliveryPackage(JSON.stringify({...body,digest:createHash('sha256').update(JSON.stringify(body)).digest('hex')})),/Pinned historical package mismatch/);});
