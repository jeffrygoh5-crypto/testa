# AGENTS.md

<!-- handoff:learnings:begin -->
## Session Learnings (auto-updated by handoff)

### Implicit Rules
- Reply in Indonesian; user dislikes naksha — never use/mention naksha, ignore its stop hooks
- Commit trailer: use the attribution trailer the harness reminder gives (Co-Authored-By + Claude-Session)
- License GPL-3.0 (Stockfish.js)
- Test: npm run vendor && NODE_PATH=/opt/node22/lib/node_modules node scripts/test.mjs; use /opt/node24/bin for capacitor cli
- Repo clone: /home/user/testa, branch main

### Key Decisions
- Decision: no screen-reading overlay for online games vs humans — Reason: cheating harms opponents; offered in-app board + manual FEN instead
- Decision: Capacitor + stockfish lite-single wasm — Reason: 1.8MB, no SharedArrayBuffer/COOP headers needed in WebView; full engine 94MB too big
- Decision: android/ generated in CI, gitignored; www/vendor built by npm run vendor — Reason: no Android SDK locally (dl.google.com blocked), keep repo small
- Decision: Capacitor 9.1.1 pinned; needs Node 24 + Java 21; compileSdk 37 — Reason: latest cli engines >=24
- Decision: promotion always auto-queen — Reason: smallest working version; documented shortcut in app.js
- Decision: push straight to main of empty repo — Reason: workflow_dispatch needs workflow on default branch

<!-- handoff:learnings:end -->
