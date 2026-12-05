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

## Completed full-season stress test and N-series decision
Run 47457856900 completed successfully. 1151 ranked at final week, 569 IDPs, 2918 paired one-game changes, 260 first-game changes, 1558 equal-game-count changes. All prefixes deliberately used the same Week12 calendar weighting and consensus: early-season effects are stress cases, not observed historical prices. The roster/ranked universe can change as new production enters; the test varies all IDP rows simultaneously, not isolated individual causation.
V101 -> L2:
- Loss >=500: 132 -> 102; >=1000: 49 ->15; >=1500: 22 ->0; >=2000:12 ->0.
- Gain >=500:171 ->121; >=1000:86 ->44; >=1500:52 ->20; >=2000:36 ->7.
- Loss >=25%:186 ->122. Max observed loss -4310 -> -1453 (different players).
- First-game losses >=500:10 ->20 (worsened count); >=1000:7 ->4; >=1500:2 ->0. First-game gains >=2000:27 ->3.
- No >=500 changes in equal-game-count paired transitions in either model. Offensive modeled values and picks unchanged; 401 offensive canonical prices incidentally change by at most 27 due to combined ranks. Do not describe canonical offense prices as unchanged.
- Remaining L2 tail includes Jeremiah Trotter Jr -1453, Hines-Allen -1284, Roquan Smith -1279, Hooker -1255, Banks -1241. Large rookie gains remain (Josiah Trotter +3517). Not ready for release without realistic calendar-plan and rookie sample checks.
Run 47457993191 passed N1/N2 offline role replay, 4034 transitions; Turner unchanged throughout W10–12; N1 changed 1 Week12 PPG, N2 changed 2 (Lloyd +.393, Dorian Williams +.124). Reject N1/N2 for failure to improve target case. Do not add weekly runtime payload for these variants.
Next: realistic calendar plan validation rather than interpreting stress replay as historical. Isolate IDP plan changes from offense, check rookie-only no-history handling (V25 normalizes sole current-season sample even at one game), then reconsider L2 as limited defect repair with explicit scope. Avoid arbitrary caps and do not imply a complete established-breakout fix.
