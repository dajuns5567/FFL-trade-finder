# Franchise acquisition production verification

Owner terminal at 5fcf83d0d22ad097d297e16569c9b9ed83e83605: 21/21 direct, extended and franchise regressions passed, zero failures, 550.397919 ms. Seven new unique passing tests bring cumulative count to 280 (not a fresh full suite).

All three receipts passed: ACQUISITION_PRODUCTION_DIRECT_CANDIDATE_PASS, ACQUISITION_PRODUCTION_EXTENDED_CANDIDATE_PASS, ACQUISITION_PRODUCTION_FRANCHISE_CANDIDATE_PASS. Direct baseline 1716 starts preserved; extended 2930 matched and 230 unresolved credits. Franchise result: 31 observed franchises, 2930 starts gained and surrendered, 34431.48 points gained and surrendered (floating-point difference within tolerance), 1060 received assets, 28 priced assets, allocated cost 56356, eight positive-cost paired assets, paired points 105, paired cost 33693, six franchises with paired efficiency, 29 with observed net. Complete net remains null; productionTotalsVerified=false and franchiseContinuityVerified=false. Signed conservation, duplicate rejection and paired cost conservation passed.

Next: integrate candidate acquisition-production panels into existing historical interfaces and deterministic local delivery, maintaining current production exclusions and release gates. Keep 230 unresolved credits explicit, no full coverage or counterfactual claims. No deployment or activation. launchAllowed=false.
