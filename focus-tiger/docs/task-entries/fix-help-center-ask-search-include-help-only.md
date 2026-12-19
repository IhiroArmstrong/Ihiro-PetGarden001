---
id: fix-help-center-ask-search-include-help-only
kind: note
status: done
updated: 2026-12-18
---

## Problem

Help Center ask-box keyword retrieval called `scoreProductKnowledgeEntries`, which skips `yinMayRetrieve === false` rows. Nineteen **help-only** articles (`helpCenterVisible: true`, `yinMayRetrieve: false`) never ranked in ask results when embeddings were `not_ready`.

## Solution (A)

- Add `listHelpCenterVisibleProductKnowledgeEntries()` + `scoreHelpCenterVisibleEntries()` in `confideProductKnowledge.js` (Confide paths unchanged).
- Wire Help Center ask search to the new scorer only.
- No changes to `productKnowledgeCatalog.json`, `help-center.json`, or `main.js`.

## Help-only keyword audit

All 19 help-only catalog entries already have non-empty `keywords` arrays (including grandfathered `HELP-*`). No title/alias fallback was required.

## Manual check

Help Center → ask box → `not_ready` / offline-style keyword queries, e.g. “Keep in front”, “记入健康”, “Today card home”, “阿寅的艺术品” — corresponding articles should appear in the result list (max 3 cards). Confide wide bridge: same phrases must **not** retrieve those help-only KB ids.