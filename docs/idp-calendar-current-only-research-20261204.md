# Calendar-week and current-only maturity validation

Research only. No production code, data publication or deployment.

## Scope
Use the existing canonical browser replay and actual immutable finalized weekly Sleeper archive (7ebfacc7ee09249d869c95b368b7d9c5eea524a6). Unlike the previous stress test, replay weeks 0 through 12 with the exact canonical weightPlan(2026,week,'in_season') function and all-position finalized scoring prefixes. Freeze current verified consensus and league metadata; this is still not a reconstruction of historical prices. Compare modeled offensive values at each identical week across candidates, not across calendar weeks. Check final pick and modeled parity and exact baseline restoration.

## Current-only evidence defect
V21 realScore24 preserves the scheduled in-season denominator even without historical samples, but V25 historyMetrics25 normalizes the sole current sample by its assigned weight, giving full observed PPG to its strength calculation even after one game. V25 uses confidence to temper strength; very large rookie game effects nevertheless persisted in the fixed-plan stress test. Do not alter observed scoring or manufacture an NFL history or consensus. 
P1/P2 retain L2 and apply value=180+(value-180)*min(1,games/6 or games/8) only to current-only qualifying IDP scoring in-season. Existing 180 no-qualified-production floor, confidence, context, observed PPG and positive consensus unchanged; the current-only gate applies to any IDP without qualifying history, not only rookies. Full endpoint restored after six/eight games. These are discretionary experimental thresholds, not approved production settings. 
Synthetic actual scoring25 extraction with fixture 30 PPG and confidence .32, no historical sample, one game: V101/L2 production component 558.44; P1 243.07; P2 227.30. At zero games all 180; at eight games all 558.44. Historical sample present: P1/P2 leave scoring component unchanged relative to the identical fixture. This is a formula check, not a trade-value prediction.

## Run
Builder scripts/build-idp-calendar-rookie.mjs commit 689d6882bb60762816dcb794982e9149ee8941a2; workflow .github/workflows/idp-calendar-rookie-research.yml commit 736480c9ddbe06d1b66255d68e799038c8c68b89. Run 47459762295, finalized data preparation passed; full canonical results pending as of checkpoint.
Compare all-game, first-game, current-only and current-only first-game tails, gains and losses, absent players, mature controls, incidentally shifted offensive canonical prices. Do not infer a cure for Turner: P candidates have no new established-breakout mechanism. Validate actual results before deciding whether L2 alone should proceed as a scoped repair, or current-only maturity is justified. Do not choose solely by minimizing tail counts; verify justified breakouts and no-history fallbacks. Full consumer and release-version acceptance remain outstanding.
