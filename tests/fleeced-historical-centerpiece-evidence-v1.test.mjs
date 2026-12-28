import test from 'node:test';
import assert from 'node:assert/strict';
import {allocateHistoricalTrade as allocate} from '../fleeced-historical-acquisition-cost-v1.mjs';
const asset=(id,originalValue)=>({kind:'player',id,originalValue,priceSource:'recorded-trade-time'});
const trade=()=>({transactionId:'target',completedAt:2000000000000,valuationEra:'era',sides:[{rosterId:'1',assets:[asset('star',9000),asset('other',1000)]},{rosterId:'2',assets:[asset('return',12000)]}]});
test('dominant market value alone does not justify centerpiece premium',()=>{const r=allocate(trade());assert.deepEqual(r.allocations.slice(0,2).map(a=>a.allocatedCost),[10800,1200]);assert.equal(r.allocations[0].method,'proportional');});
test('unverified centerpiece claims do not override actual package allocation',()=>{const f=trade();f.centerpiece={assetId:'star',premium:5000};f.sides[0].assets[0].centerpiece=true;assert.deepEqual(allocate(f),allocate(trade()));});
test('unsupported centerpiece claims cannot change comparable-weighted result',()=>{const f=trade();f.comparables=[1,2,3].map(i=>({transactionId:'prior'+i,completedAt:f.completedAt-i*86400000,valuationEra:'era',kind:'player',assetId:'star',method:'exact-package',priceSource:'recorded-trade-time',paid:12000,originalValue:9000}));const expected=allocate(f);assert.equal(expected.allocations[0].method,'comparable-weighted');f.centerpiece={assetId:'star',premium:5000};assert.deepEqual(allocate(f),expected);});
