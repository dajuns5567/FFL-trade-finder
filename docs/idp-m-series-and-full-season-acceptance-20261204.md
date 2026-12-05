# M-series decision and full-season L2 acceptance checkpoint

Research only; V101 remains production. No merge or deployment.

## Verified canonical M-series results
Actions run 47457218133 passed: 1151 ranked, 690 single-game comparisons across weekly full-population replays. V101/L2/M1/M2 counts of losses >=500 were 11/8/9/8 and >=1000 were 3/3/3/3. Isolated Turner W11 -997/-1004/-964/-732. Hooker W11 -1298/-1283/-1364/-1450. Banks W12 -1287/-1275/-1277/-1068. M2 current Chop Robinson 1035->795, Boye Mafe 3299->2807. Reject M1/M2 as release candidates; improved tail PPG is not enough.

L2 retains candidate status. Verified Burns current 3 games, 3 PPG vs 2025 16 games 21.321875, 2024 17 games 14.8794118, 2023 16 games 12.1625. Week12 V101 weighted PPG 13.4437 -> L2 15.1379; sample share remains .217647. Pearce current 2 games, 1.5 PPG vs 2025 17 games 11.2294. V101 weighted PPG 7.418 -> L2 10.2565; share remains .10. Both changes are explained by the legacy guard and qualifying historical confidence. The inputs alone do not prove future availability or precise final prices.

## Full-season acceptance
Run 47457856900 initiated. Same current frozen consensus and Week12 weight plan, weeks 0–12 finalized archive prefixes. Count own-game, first-game, absent and unchanged-production transitions separately; compare gains and losses, level changes and incidental offensive canonical rank shifts. Weekly population changes may affect prices even with unchanged individual input. No claim of historical market reconstruction. Exact restore and modeled offense/pick parity required. 
Current client sleeper-history-client-v22.js receives compact season aggregates, not weekly snap records; don't assume weekly evidence is available in production.

## Causal short-window N research
N1/N2 offline experiment compares original baseline and softened gates with retention of at most 90% of mean of two PRIOR qualifying-game V101 support values. No recursive retention or all-season peak. Both require three verified recent game rows, aggregate and recent snap participation, current season scoring improvement and existing sample/role evidence. N1 additionally requires recent PPG evidence. N2 uses recent snaps independently; seasonal improvement is still required. These are experimental constants. No live data changes. Validate role loss, sustained decline, major level shifts and source-free fallbacks before considering a browser or importer change. New workflow idp-causal-role-retention-n-research.yml.
