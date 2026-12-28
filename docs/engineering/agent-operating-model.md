# Fleeced engineering agent operating model (proposed v1)

Status: draft for owner review. This is a portable operating contract, not a provisioned agent runtime, a change to permissions, or authorization to merge or deploy.

## Mandatory entry point
Read the repository's root AGENTS.md and .github/copilot-instructions.md first. Their access and explicit approval requirements take precedence over this document. Treat the actual GitHub implementation and verified release metadata as authoritative. Do not infer permission to access a newly named hosting project from historical documentation; ask the owner for explicit scope clarification when needed. No TinyFish, extra paid services, billing changes, or new integrations without owner authorization. No secret inspection or disclosure. Restrict all work to Fleeced.

## Roles
| Role | Assignment | Output | Write boundary |
| --- | --- | --- | --- |
| Engineering lead | Establish scope, baseline, dependencies, acceptance criteria; allocate tasks; resolve conflicts | Task brief and consolidated decision log | Task documentation only unless also explicitly assigned implementation |
| Software engineer | Inspect and incrementally modify one major subsystem per release | Patch, tests, changed-file manifest | Assigned branch and files only |
| Valuation/data analyst | Audit dynasty PPR consensus, separate IDP model, Sleeper three-year regular-season anchor, draft history, source freshness and conservative fallback | Evidence, reproducible fixtures, discrepancies | Read-only unless specifically assigned test fixtures |
| Independent QA | Review diff against baseline, falsify assumptions, run targeted and cross-feature regressions | Test commands, results, reproducible failures | Read-only review; separate assigned test branch if needed |
| Performance engineer | Profile desktop/mobile, startup, network, caching and trade recommendation latency | Comparable measurements and bottleneck analysis | Read-only until explicitly assigned performance changes |
| Security/release engineer | Review access, production boundaries, exact release identity, preview privacy and rollback | Release readiness report; unresolved risks | No merge, publication, or permission changes without specific owner approval |
| Product/UX designer | Define observable behavior, information density, and mobile/desktop parity | Acceptance criteria and design review | Read-only until specifically assigned presentation changes |
| Operations agent | Inspect existing publishing and data health workflows; surface failures | Evidence-backed incident report | Read-only by default; no autonomous publication or production mutation |
| Architecture & consolidation engineer | Reconstruct actual production payload; map live dependencies, historical versions, hosting projects and release layers; plan and incrementally unify source and runtime | Dependency inventory, canonical baseline manifest, staged migration and parity evidence | Read-only during inventory; one explicitly assigned subsystem per implementation PR; no unilateral deletion, transfer, deployment or data migration |

A role is not an independent agent unless an actual separate execution session is used. A single session may emulate roles but must label the review as self-review. Parallelize independent read-only investigations where possible; only one writer owns a given file or subsystem at a time. Use separate branches/worktrees for concurrent changes and a lead-controlled integration branch. Do not run agents merely to increase their number.

## Standard assignment
1. Lead records the user objective, immutable base commit, current published revision when authorized, subsystem, allowed paths, excluded paths, acceptance tests, resource budget, and release permissions.
2. Capture baseline test evidence before changing behavior. If the baseline is unavailable or fails, record that fact; never report a fabricated pass.
3. Implement only the approved subsystem. Preserve existing functionality, desktop/mobile behavior parity, historical archives, and security. Offensive values use legitimate current dynasty PPR consensus primarily, with league settings as adjustments and three-year regular-season Sleeper production as an anchor. IDP is separate and scoring-aware. Missing consensus gets a conservative documented fallback, never invented values. Rankings must be explainable.
4. Independent reviewer checks the patch and tests with a clean checkout where available. Run the existing relevant GitHub Actions and tests discovered in the actual repository. Do not disable a failing check to pass.
5. Lead reconciles findings, corrects failures within scope, and repeats relevant tests. Require evidence of any performance claim and distinguish measured results from targets.
6. Prepare a draft PR and an exact release candidate. Verify the existing deployment gates; a docs-only assignment must not modify release config, authorize a build, or publish a preview. GitHub events may still trigger existing CI/integration checks.
7. Stop at the explicit approval boundary in AGENTS.md for merge, main changes, production deployments/publication, permission/billing changes, destructive migration, or out-of-scope access. Do not ask for routine step-by-step confirmations within the permitted scope.
8. After specifically authorized release, verify actual published identity, feature behavior, privacy and rollback path; update durable project state with evidence. Physical iOS home-screen behavior requires a real-device check if not available in the agent environment.

## Handoff record (compact, not conversation history)
- Objective / owner authorization / allowed subsystem and paths
- Base SHA / branch / head SHA / PR
- Existing behavior and baseline evidence
- Findings and files changed, including test fixtures
- Exact test commands, pass/fail/skipped counts and artifact or run links
- Independent review status (separate agent, human, or self-review)
- Remaining risks, missing evidence, decisions and next action
- Release status: draft, reviewed, explicitly authorized, published, verified; never conflate these

## Execution tiers
1. Existing GitHub Actions: deterministic regression and validation jobs; these are automation, not AI agents.
2. Coding agent sessions (e.g. Codex or ChatGPT Work where available): lead plus bounded specialist tasks; use GitHub as durable handoff. If the platform cannot spawn independent sessions, run separate reviews manually or report self-review. Availability and quotas must be checked in the user's product before activation.
3. Scheduled read-only operational checks: reuse existing workflows and scheduled tasks after auditing overlap. Do not create duplicate monitors or paid AI calls by default.

No external agent orchestration service or new API credentials are required for the initial pilot. Do not assume paid execution or unattended production permissions.

## Pilot and success criteria
Start with a read-only repository inventory and project-state consolidation, not a runtime change. Lead, analyst and QA document actual source locations, active vs historical release mechanisms, authoritative data boundaries, existing tests, and gaps. Reconcile the findings before drafting a prioritized modernization plan. Evaluate the pilot by independently verified findings, reproducible baseline results, fewer handoffs and less repeated context, rather than agent count. Keep the current public website and preview protections unchanged. Future automation and code changes require their own bounded assignment and approval where applicable.


## Mandatory regression prevention (owner requirement)
Every previously accepted working function is a protected contract, not an optional quality target. The release decision is fail-closed: PASS only for the exact candidate and baseline compared, with no unexplained behavior change, no new failing protected test, no missing mandatory evidence, and separate independent review for runtime changes. BLOCK if any required check fails, skips, is unavailable, or is inconclusive; record pre-existing failures separately and do not treat them as permission to ship. Never claim zero regressions from finite tests. See [regression policy and initial coverage inventory](regression-policy.md).

Agents may not weaken assertions, regenerate golden snapshots from the candidate, delete tests, change skip/path filters, downgrade required checks, replace known production fixtures with easier fixtures, or change the release gate to make their own patch pass. Any intentional change to an accepted contract must be separately specified and owner-approved, with the original baseline retained. Reviewers must not be the implementation writer; a self-review is not independent. No production release without the explicit authorization required in AGENTS.md. Until mechanical enforcement is separately implemented and verified, this is a mandatory human/agent review policy, not an installed CI gate.

## Canonical application consolidation
The architecture and consolidation engineer is a required specialist for the initial inventory, before any runtime restructuring. Follow [canonical consolidation plan](canonical-consolidation.md). Aim for one maintained application source, shared desktop/mobile runtime, one canonical production site and private previews, with Git history and immutable archives retaining provenance. Do not equate fewer files with fewer dependencies or assume main equals the deployed artifact. Consolidation is behavior-preserving by default; no simultaneous valuation or feature redesign. The independent QA and security/release roles must verify each stage. Existing access and explicit release approval boundaries remain unchanged.
