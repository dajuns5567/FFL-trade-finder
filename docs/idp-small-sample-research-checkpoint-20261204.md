# Small-sample and historical-confidence research checkpoint

No production changes or releases. Continue from actual GitHub sources and immutable Sleeper archive, not inferred historical values.

## K1–K3 canonical acceptance
Actions run 47454081815 completed successfully: 1151 ranked, 690 IDP one-game comparisons in two simultaneous weekly replays. V101 losses >=500: 11, >=1000: 3; K1: 9/3; K2: 7/2; K3: 7/2.
Individual substitutions (V101/K1/K3):
- Parsons W12 +2047/+2046/+57
- Adebo W12 -838/+121/+34
- McFadden W11 -665/-154/+10
- Turner W11 -995/-1009/-988
- Banks W12 -1287/-1271/-1300
K3 current prices: Parsons 4691 ->2708, Garrett 5932 ->4387. These are material level shifts, not proven correct. K1 also raised Brian Burns 3381 ->4577. Retain as research, not approval.

## L1–L3
L1 repeats K1. L2 uses only verified qualifying historical seasons and their original .60/.30/.10 historical allocation to anchor confidence, with evidence ramp across 8 current games. L3 additionally transforms existing breakout support by sqrt(support) solely for current-season share. Guard remains based on original support. No new consensus, role or scoring claims; no individual exceptions. Concavity is an experimental response, not a proven independent role metric.
Initial archive run 47455984143: 4158 game transitions; L3 zero >=2 PPG losses compared with V101 23 and L1 2. Turner W10/W11/W12 16.5292/14.8310/13.7641 vs 16.4818/14.3903/13.3341. Rousseau W12 18.7513 vs17.5783 (+6.67%), verify price shifts. Garrett confidence preserved (1). 
Review found initial L2/L3 condition did not execute before first game because historyMetrics25 historicalWeight is zero when no current sample exists. Corrected both archive and canonical scripts to gate on qualifying historical rows and in-season mode, not historicalWeight. Supersede initial run for confidence assessment. Corrected archive run 47456102544; corrected canonical run 47456106720. Full canonical acceptance pending. 
Next evaluate level changes and true role decline, then separately investigate Banks' V100 source-free breakout cliff (huge jump despite no consensus) and general production sensitivity. No production changes until evidence supports candidate. 
