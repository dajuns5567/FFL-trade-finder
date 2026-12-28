# Extended acquisition production verification

Owner terminal at f5f494b26380eb664e73c27b875d2a522ef30ea4: 14/14 direct and extended tests passed, zero failures, 380.675273 ms. Six new unique tests bring cumulative passing regression count to 273 (not a fresh full suite).

ACQUISITION_PRODUCTION_DIRECT_CANDIDATE_PASS preserved exactly: 1716 direct starts, 20164.84 points, 269 matched trade rows and 12 excluded. ACQUISITION_PRODUCTION_EXTENDED_CANDIDATE_PASS: 2930 of 3160 starter credits matched, 230 unresolved, all reason unmatched-transaction. Direct 1716 starts / 20164.84 points; retained-cross-season 786 / 10184.60; draft-conversion 428 / 4082.04. Total matched points 34431.48; 1214 additional starts / 14266.64 additional points. 1060 matched acquisition assets, 28 priced assets, eight positive-cost pairs, 105 paired points / 33693 paired cost unchanged. Both count and signed point conservation checks passed. No duplicate credits. Remaining unmatched credits not assumed zero and no inference about specific excluded transactions beyond reported reason.

Candidate only, productionTotalsVerified=false. Next: aligned observation-window and franchise aggregation safeguards, then presentation. No deployment, activation or release gate changes. launchAllowed=false.
