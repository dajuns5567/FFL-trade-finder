# V117 historical price audit candidate

Opt-in trade-history response (`trades=1&historical_price_audit=1`) uses the same original snapshot selection, but reads raw prices and requires explicit valuation model, nonfuture snapshot and a provisional 36-hour freshness ceiling. No current-price fallback. Audit reports per-trade reasons, per-asset coverage, provenance and allocations, and samples only earlier exact acquisitions. Existing default response unchanged. Actual archive coverage and regression execution pending; no release or deployment authorized. launchAllowed=false.
