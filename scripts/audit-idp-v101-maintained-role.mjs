// Read-only diagnostic; not a replacement valuation or release acceptance test.
// Run: node scripts/audit-idp-v101-maintained-role.mjs
// These intentionally synthetic fixtures isolate V101 threshold sensitivity.
// Candidate H cohort results from the previous chat are not reproduced here.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../valuation-idp-v25-perf.js',import.meta.url),'utf8');
const a=source.indexOf('function breakdownQty25('),b=source.indexOf('function historicalBenchmarkMetrics25(',a);
assert.ok(a>=0&&b>a,'real runtime source must be available');
const ctx={state:{stats:{}},clamp25:(lo,x,hi)=>Math.max(lo,Math.min(hi,x))};
vm.createContext(ctx);
vm.runInContext(source.slice(a,b),ctx);
function run(prior,now,snaps=600,team=800){
  ctx.state.stats={2025:{fixture:{def_snp:300,tm_def_snp:900}},2026:{fixture:{def_snp:snaps,tm_def_snp:team}}};
  const input={confidence:1,seasons:[
    {season:2025,games:12,ppg:prior,assignedWeight:.6647058823529411},
    {season:2026,currentSeason:true,games:10,ppg:now,assignedWeight:.33529411764705885}
  ]};
  const m=ctx.historyMetrics25(input,'fixture');
  return {prior,now,snaps,team,ppg:m.ppg,weight:m.currentSeasonWeight,support:m.verifiedRoleGrowthSupport,guard:m.scoringGuardPpg,legacy:m.legacyPpg};
}
const cases=[run(6,12),run(6,11.99),run(10,15),run(10,14),run(10,13),run(8,15,520,800),run(8,15,519,800)];
const cliffs={absolutePpgGate:cases[0].ppg-cases[1].ppg,teamSnapShareGate:cases[5].ppg-cases[6].ppg};
console.log(JSON.stringify({fixtureType:'synthetic, not player data',cases,cliffs},null,2));
// Expected observations from the pinned V101 baseline, not desired future behavior.
// Do not add these assertions to the release suite as permanent requirements.
assert.ok(Math.abs(cliffs.absolutePpgGate-2.191588235294116)<1e-9);
assert.ok(Math.abs(cliffs.teamSnapShareGate-2.552941176470588)<1e-9);
assert.equal(cases[2].support,1);
assert.equal(cases[3].support,.5);
assert.equal(cases[4].support,0);
