import test from 'node:test';
import assert from 'node:assert/strict';
import {auditHistoricalTradePrices as audit} from '../fleeced-historical-trade-price-audit-v1.mjs';
const entry=()=>({trade:{id:'t',created:'2026-12-01T12:00:00Z',season:2026,sides:[{roster_id:'1',player_ids:['a']},{roster_id:'2',player_ids:['b']}]},snapshot:{t:'2026-12-01T11:00:00Z',valuation_model:'era-1',rows:[{id:'a',value:100},{id:'b',value:200}]}});
test('FAAB flag excludes otherwise fully priced package and preserves asset occurrences',()=>{const f=entry();f.trade.hasWaiverBudget=true;const r=audit([f]);assert.equal(r.counts.assets,2);assert.equal(r.counts.allocated,0);assert.equal(r.counts.reasons['unsupported-waiver-budget'],1);assert.deepEqual(r.results[0].allocations,[]);});
test('ordinary package unchanged',()=>{assert.equal(audit([entry()]).counts.allocated,1);});
