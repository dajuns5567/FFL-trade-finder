# Directional IDP V114 release handoff

The accepted comparison source is PR #715 at a4d77564ca9c99b976b983409e5cdb8a49e35911. The V113 baseline is 322d674a19341f2bd092f656cce72104290e38f3. Netlify retains its existing one-time release restrictions. Production activation requires independent acceptance and owner authorization for the exact tree, site and release operation.

## Evidence and weekly publication

The qualified Sleeper importer reads a single predecessor from the sleeper-data branch and publishes its compact and continuity ledger in one fast-forward commit. At first adoption the previous finalized V108 compact supplies the cutover anchor. A same-week revision recomputes from that week's saved predecessor. A consecutive week uses the latest verified prior-week evidence. Offseason snapshots carry no directional scores. The next season opens with independently qualified Week 1 raw scores. A gap, conflicting import, stale publication or ledger mismatch blocks advancement. Recover a gap by replaying the missing qualified snapshots in chronological order before retrying.

## Readiness checks

Run the existing PR acceptance workflow against the permanent loader and collector. It compares Weeks 14 and 15 with the validated directional checkpoint using the same seven-source fixture, then runs the original three comparative desktop/mobile repetitions against V113. Preserve exact player values, draft picks, the Finder guard and the baseline startup and request limits. Run `node scripts/prepare-v114-release.mjs` with the V113 baseline Git object available for an isolated comparison of the public packages.

## Authorized cutover sequence

1. Verify the accepted release tree, completed browser and regression gates, independent sign-off, existing Netlify site identity and rollback payload. Obtain the one-time release authorization before changing any production gate.
2. Stage and read back the qualified compact and matching ledger on the established importer path before selecting the V114 browser. Make the same `FFL_IDP_RUNTIME_MODEL=idp-v114-directional-production` selection for the authorized public build and its site function. Confirm asset identities, Hub, Inquirer and desktop/mobile readback.
3. The history and awards writers require both `FFL_HISTORY_SCHEDULED_MODEL=idp-v114-directional-production` and `FFL_HISTORY_V114_APPROVED=1` on the existing authorized main workflow. Verify history before awards, then verify the durable index, exact model and contract, source commit, stage identities and canonical fingerprint. Preserve the existing writer lock and archive readbacks.
4. For containment, suspend new writes through the existing approval controls and seek owner authorization for the pinned site rollback. Once a durable V114 observation exists, the archive rejects subsequent older-era valuations. Preserve all previously archived observations and their original model identities.

## Exact production projection rehearsal (inactive)

The read-only PR workflow runs `scripts/prepare-v114-production-projection.mjs` before the browser replay. It reconstructs V113 with its original pinned builder inside a disposable worktree, overlays only the nine reviewed runtime files from the accepted integration commit, and compares generated loader and public bytes against V113. It rehearses a deterministic loader selection that needs no Lambda environment variable, verifies all eight script integrities and reconstructs V113 again to verify exact rollback. This script refuses Netlify execution; it does not authorize or perform a release. An eventual one-time production gate must bind the final authorized tree, site, main parent, commit title and exact verified projection; no existing gate is altered by this rehearsal. A real deployment rollback remains subject to owner authorization and deploy identity readback.
