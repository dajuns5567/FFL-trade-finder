# V102 main-based build projection — verified research checkpoint

Run 47471882875 failed because the clean-status assertion supplied the message as the expected value. Fixed in 56b147cf5456cfd40b2e9b74f395aaece6d1f8f4 (also preserve exact configuration bytes rather than trimming final newline). Corrected Actions run 47471981493 passed.
 
- Exact approved isolated app source: 79f2fe5fde33778bbb56f1549f5ee70262531205.
- Disposable staging source: 56b147cf5456cfd40b2e9b74f395aaece6d1f8f4.
- Projected local Git tree 5480c6351023b99d4d3b6af25f7dbf6697205ef5; only netlify.toml differs from pinned source.
- Published asset directory and full netlify/functions source directory compare byte-for-byte; package.json, headers, robots and Netlify routing/function configuration unchanged.
- Main/HEAD stays unchanged, no Netlify deployment invoked and zero durable writes.
- Historical approved-path rehearsal 47467537105 passed independently: 1151 players, 288 picks, 32 teams, 7 publishers, 639 prior highs retained and 639 new highs, exact canonical parity, zero browser errors/failed requests. V102 approval in ephemeral local process only.
 
The tested projection script is intentionally CI-only and rejects Netlify contexts. Do not treat it as production authorization or simply run the test script in Netlify. A release implementation would need a strictly exact-parent/commit/tree gated one-time command, explicit publication-source provenance (Netlify trigger SHA differs from actual pinned application source), verification of the full build and bundled functions on the actual platform, and a safe coordinated historian cutover. Ordinary future releases must retain normal build behavior, no silent source replacement or automatic publication. The previously prepared branch-switch gate is not needed if this path is implemented; the owner has asked to avoid changing site settings.

User screenshots verify main PR required, status checks not required, force push and deletion disabled, Netlify production branch main, branch deploys production-only, auto publishing on, and untrusted deploys require approval. GitHub variables select V101, V101 approval=1, no V102 variable. No administrative changes necessary now. Owner-controlled approval variables still required at cutover unless an independently validated existing authorized procedure is available. Never circumvent existing protections or imply all broad legacy checks passed.

V102 scoped small-sample repair does not resolve Turner's established-breakout sensitivity. No production change authorized by this read-only checkpoint.
