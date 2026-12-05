# Corrected L-series canonical acceptance and stage attribution

Status: research only; V101 remains production. All figures below are fixed-consensus counterfactuals from actual browser runtime, not reconstructed historical prices.

## Verified runs
- Corrected archive replay 47456102544: success, 4158 individual qualified-game transitions, including 124 first-game transitions.
- Corrected canonical replay 47456106720: success, 1151 ranked players, 690 one-game comparisons across two full IDP weekly substitutions, plus isolated player tests. Offensive modeled values and picks unchanged; canonical map restored and parity passed.
- Stage attribution run 47456676343: initiated, results not yet verified.

## Findings
V101/L1/L2/L3 full-week losses >=500: 11/9/8/8; >=1000: 3/3/3/3. Loss >=25%: 10/7/7/8. Aggregate movement is not acceptance metric.
L2 fixes the artificial first-game confidence jump by preserving original verified .60/.30/.10 preseason historical confidence before current-season games, not suppressing confidence after first game.
Isolated Parsons W12: V101 2644 ->4690 (+2046), L2 4838 ->4689 (-149). Garrett W12 V101 and L2 6400 ->5932 (-468). Adebo W12 V101 -839, L2 +132; McFadden W11 V101 -665, L2 -11.
L2 nevertheless increases current Brian Burns by 1195 (3381 ->4576), James Pearce Jr. by 540 (745 ->1285). Review underlying sample evidence before approving any level shifts.

L3 changes Turner W10/W11/W12 from 4949/3952/3464 to 4985/4141/3756. Two-game decline decreases 1485 ->1229 (17.24%); W11 decline 997 ->844. Lloyd W11 improves -1168 ->-873, but W12 worsens -614 ->-911. Hooker W12 worsens -642 ->-1195; Rousseau W12 price +463 vs baseline, isolated two-game decline -550 ->-87. These identify delayed or suppressed sustained decline risks. Do not promote L3 simply because PPG tails improved.
Banks remains unresolved: V101 W11 +3058, W12 -1287; L3 +2877/-1258. V100's early-career source-free breakout bonus can add at most 10% to modeled fallback before downstream layers. It cannot be assumed to be the sole cause; trace actual scoring and downstream values.

## Next
Retain L2 as strongest tested small-sample/confidence research candidate, not production approval. Do not promote L3 as written. Stage trace (actual loaded valuation scripts, frozen current consensus/plan, single-player prefix) will quantify each layer and V100 eligibility, then test only identified discontinuities. Confirm injury/availability impact, low-sample controls, and real role change before release. No price cap, player exceptions, offense retune or archive writes.
