# V102 owner-controlled cutover runbook — hold until approval

## Verified inputs
- Public Netlify project animated-dasik-3de74a, site a516be3b-6c65-4f54-a9fb-23c5361bf3d2.
- Current live deploy 6b085986a734b5f8919212ff, source 279244e00b5050856f64057b69aebb91830dca1e.
- Main 73821571e33ddd5e4df44402c5541cffaa735f81, 49 commits ahead of live.
- Exact isolated V102 public source 79f2fe5fde33778bbb56f1549f5ee70262531205; only 3 runtime files changed from live.
- Historian migration: draft PR #663. Recheck its exact head and base before release.
- Frozen scorer blob 83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974.
- Cross-build proof: 47465656592, 1151 rows, 288 picks, 32 teams, same publishers and exact fingerprint. 119/119 asset inventory retained; only 2 browser assets changed.
- Migration regression: 47467461735, 119/119. Actual approved-path local rehearsal 47467537105 must complete successfully before proceeding.

## Owner preflight (read-only, no settings changes)
1. GitHub Settings > Actions > Variables: confirm the current values of FFL_HISTORY_SCHEDULED_MODEL, FFL_HISTORY_V101_APPROVED and whether FFL_HISTORY_V102_APPROVED exists. Do not alter these yet.
2. GitHub Settings > Branches / Rulesets: identify required status checks for main. The integration cannot read this (403). Do not turn them off. Legacy release-specific PR checks and V101-pinned collectors currently fail on V102; distinguish required checks and resolve them on the appropriate frozen source or a properly scoped successor test.
3. Confirm the deployment route in the current Netlify project. Existing build-ignore policy authorizes only previous named main releases. The isolated V102 source is NOT authorized by it. A separately tested, exact-source one-time gate or other owner-authorized release route that maintains the existing controls is required. Do not deploy all of main, use a public preview, or disable existing gates.

## Coordinated cutover (only after preflight and required checks)
- Reconfirm the live deploy, main, isolated branch and PR head have not changed since verification. Revalidate if any differ.
- Coordinate a short controlled maintenance window for Scheduled Value History Browser Refresh and Independent League All-Time Highs durable capture (shared writer lock). Ensure no running writer before the transition; do not disable unrelated Inquirer or Sleeper automation.
- Approve the exact isolated public-source release through the established production gate. Verify the actual published revision, scorer blob, model identity, security headers, public URL and canonical values. Keep the prior deploy available for pre-history rollback.
- Coordinate PR #663's historian merge and the repository variables in the same window, using FFL_HISTORY_SCHEDULED_MODEL=idp-v102-sample-maturity-v101-role-growth-lineage and FFL_HISTORY_V102_APPROVED=1. Do not change V101 approval or historical records. Never select V102 against the old main workflow or select V101 against the new active V102 runtime.
- Resume the two scheduled writers and manually dispatch Scheduled Value History Browser Refresh on main. First V102 point is immediately due; verify archive index, model/contract, exact scorer blob, canonical parity, source manifest, matching Awards fingerprint/commit, 32 teams, prior V101 highs preserved separately, and existing historical/draft data retained.
- After first durable V102 point, old-model writes are blocked. Any rollback then requires a separately audited model-era transition, not a silent reversion of approval variables. Before first durable V102 point, retain original settings and deploy for controlled recovery.

## Current status
This document is a checklist, not an approval, deployment instruction to bypass a gate, or claim that all PR checks pass. No live settings changed. The original Dallas Turner established-breakout sensitivity remains unresolved by V102. Do not call the release a complete IDP volatility fix.
