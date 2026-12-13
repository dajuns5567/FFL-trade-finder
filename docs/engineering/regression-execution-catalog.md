# W01/W02 — regression execution catalog (initial verified source inventory)
Status: partial inventory, not test results, release approval, or a CI gate.
Source inspection ref: fa32d6fdbf6d4aa9bacd0d5048496ee8d4abde48. Owner's local A03 controller branch must not be reset or overwritten. Preserve all MASTER_BACKLOG IDs. AGENTS.md and regression-policy.md remain controlling.

## First local fixture batch
These existing test entry points were inspected; run in the ordinary Linux terminal on the current committed engineering checkout, sequentially (two available CPUs), without installing dependencies or changing runtime code.
| Existing test | Inspected blob | Scope and prerequisites |
| --- | --- | --- |
| tests/engineering-inventory.test.mjs | c9119db5e7e26099c48a14c5fa18ba4f5969dee2 | Two tests in disposable local Git repositories; deterministic committed-tree inventory and refusal of invalid inputs. |
| tests/finder-natural-filter-matrix.test.mjs | 0eb8e72969c0ba099bce132692f199edee1e8bf5 | Five tests using local runtime files and VM fixtures; 96 targeted combinations, representative triple packages, bounded candidate generation and 36 untargeted combinations. This is not the actual live browser or all filters. |
| tests/finder-scoped-performance-parity.test.mjs | d9ed74d64840d47642409e0ea4ea787e6358823d | One test comparing ordered recommendations and fairness calls with historical commit ebdd98fe874f83a0d41cfa4fb4a6fef02a57488f; reads local Git object and local scripts. Requires historical object available locally. Rank/value read reduction is not a measured real-device latency improvement. |

Run with GIT_NO_LAZY_FETCH=1 node --test --test-concurrency=1 tests/engineering-inventory.test.mjs tests/finder-natural-filter-matrix.test.mjs tests/finder-scoped-performance-parity.test.mjs. Record full output and exit status; do not change expectations or skip failures. These fixtures test the checkout, NOT the independently reconstructed V111 served payload. No claim of release readiness. Capture HEAD, git status and the existing engineering-inventory.mjs output at the same revision. Do not rerun the full W01 Codex investigation merely to recover its report.

## Additional candidate entries — review prerequisites before automated execution
- tests/finder-verified-653-regression.test.mjs (42927a302587c3c8b9b636f9a15d1b74967260c9): calls git ls-remote origin, pins the accepted archive and runtime graph, and contains historical successor logic. Not a purely offline test.
- tests/ktc-dynasty-superflex-recovery.test.mjs (05602cc0e1f0d74e06e379931591f7614502880b): provider parser/refresh fixtures, source failure behavior, syntax check; inspect imported modules and complete fixture setup before classification as offline. Preserve dynasty-only consensus rules.
- tests/mobile-valuation-resume.test.mjs (2850c430e90ccd3b0405cfaeb9a57e9594a41ebd): exact runtime blob identity checks plus VM behavior; may be version-specific, not an evergreen full device test.
- tests/league-all-time-highs-durable.test.mjs (ed011ba73069c2a4c17688aa995ca033401a6894): imports scheduled archive module; inspect top-level behavior and dependencies before execution.
- tests/public-release-write-boundary.test.mjs (493ee53e8c6500b28cadd2afc1e4e5e7cb7d620a): fixture authorization, request bounds, coalescing and actual function handlers; review transitive imports and environment prerequisites before running.
- .github/workflows/finder-live-browser-audit.yml (ce9c1c81410315bf6a30c3e9751c83ba47a35833): pull_request paths filter, 25-minute timeout, installs Playwright and dependencies, release-specific reconstruction, real league browser execution. Do not run as a generic local test or assume it is the only workflow.
- netlify.toml (a3648a2bda31db101c23bf605850b6d356949f70): inspected repository ignore expression restricts builds to specific production release gates and listed previews. No ordinary branch-deploy allowance identified in that expression. Actual Netlify project settings, complete GitHub trigger inventory and credit impact remain unverified. No push, PR, CI dispatch, configuration change or deployment requested by this inspection.

## Next gate
Confirm local A03 commit identity and clean status; obtain actual inventory and first fixture results. Recover W01 existing report when available. Complete test/dependency and workflow trigger inventory; distinguish test definitions from actual production projection, and local vs external/one-time checks. Then build W02 reusable manifest/runner with immutable baseline/candidate identity, required evidence, negative tests and fail-closed behavior; do not weaken existing checks. Agent Studio can eventually display these reviewed fixed workflows and their actual logs; current synthetic browser-only controller must not be represented as executing Fleeced regressions or AI-agent assignments. No paid tools, new installs or deployment. Full W02, independent review and CI enforcement remain outstanding.
