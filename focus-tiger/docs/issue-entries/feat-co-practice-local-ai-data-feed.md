# feat: feed on-device co-practice records into local AI companion replies

- **Branch**: `feat/co-practice-local-ai-data-feed`
- **Base**: `39190f77ae400342bcfdb4ae2f739be63b6ba942` (`origin/develop`)
- **Date**: 2026-12-25 (Asia/Shanghai)
- **Scope**: Co-practice closed loop, pack 2/3. Armstrong 2026-12-25 17:16 decision.

## Summary

1. Lifted legacy "must not enter generation" flags so on-device records may feed the local AI companion reply:
   - `GROWTH_JOURNAL_MAY_ENTER_GENERATION`: `false` → `true` (`src/core/growthJournal/growthJournalStore.js`)
   - `INNER_MIRROR_MAY_ENTER_GENERATION`: `false` → `true` (`src/core/innerMirror/innerMirrorStore.js`)
   - `INNER_MIRROR_WEEKLY_MAY_ENTER_GENERATION`: `false` → `true` (`src/core/innerMirror/innerMirrorWeeklyReview.js`; weekly review itself stays template-only)
   - `growthJournalStore.test.js` contract "generation and backup consumers must not import the journal store" narrowed to backup export only; local AI context may read the journal.
2. New `src/core/confide/localCompanionContext.js` builds a bounded, null-safe summary read fresh from local storage:
   - T106 journal notes (non-diary rows, newest 3)
   - T110 Daily noticing (newest 3)
   - T109 Inner Mirror (newest 2 kept notes, newest 2 marked changes, up to 3 active themes)
   - Active authorized goals "What you want to practice" (up to 3)
   - Your Focus stage
   - Caps: 12 lines, 160 chars per line, 1200 chars total; control characters stripped; empty / corrupt / throwing storage → empty list. Deleted records drop out on the next generate.
3. Wiring: `ConfideToYinUI._runL3Generate` adds `localCompanionContext` to the `desktop:companion-generate` payload → `l1Runtime.generate` sanitizes it → `buildCompanionL2Prompt` adds a gentle "noted or chosen on this device" block. Omitted when empty. Reflection companion prompt unchanged.
4. No consent dialog added. Existing paid entitlement gate, crisis / safety routing, medication boundary and output gates unchanged. Gemma model profile untouched. Cloud backup still excludes journal keys.

## Tests

- `src/core/confide/localCompanionContext.test.js` (new)
- Updated `growthJournalStore.test.js`, `innerMirrorStore.test.js`, `innerMirrorWeeklyReview.test.js`
