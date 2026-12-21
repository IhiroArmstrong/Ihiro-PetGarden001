# feat-t70-user-set-desk-start-anchor

- **Date**: 2026-12-21
- **Task / Feature**: F-166 · T70 用户自设开桌锚点（User-set desk start anchor）
- **Branch**: `feat/t70-user-set-desk-start-anchor` (based on `origin/develop` `16e75567f`)

## Summary

Implemented T70 (user-set start-of-day desk anchor with gentle breakfast kindness) per Armstrong's finalized §2 specification, mirroring T61 (`workEndPreference`) with complete storage isolation:

- **Core store & evaluator**: `focus-tiger/src/core/deskStartPreference.js` (`focus-tiger.desk-start-preference.v1` & `focus-tiger.desk-start-invite-day.v1`, target-time evaluation, once-per-day dedupe, auto-yield during focusing/busy/reflection, T58 pause support via `INVITE_OUTCOME_KINDS.DESK_START`).
- **UI & runtime wire**: `DeskStartPreferenceUI.js` (independent glass-card panel with required DOM IDs), `DeskStartInviteUI.js` (non-modal invite bar with required `data-testid`s), and `deskStartAnchorWire.js` (dedicated wire helper keeping `main.js` within the B1 7654-line cap).
- **Trilingual copy**: `focus-tiger/src/locales/slices/desk-start.json` (`en` / `zh` / `ja`).
- **Preferences Center & registries**: Added `desk-start` row immediately after `work-end` in `preferencesCenterCatalog.js` (`01 · Your Experience`), trailing status in `preferencesCenterStatus.js`, sheet embed in `preferenceSheetEmbed.js`, chrome orchestration & reachability contracts, overlay slot registry/arbitration, outside-dismiss guard, `localStateKeys.js`, `localBackupStorageRegistry.js`, `docs/SHARED_RESOURCES.md`, and `e2e/helpers/product-shell.js`.
- **Brief & tests**: Updated `focus-tiger/docs/task-briefs/task-user-set-desk-start-anchor.md` with finalized §2 decisions and added targeted unit tests (`deskStartPreference.test.js`, `DeskStartPreferenceUI.test.js`, `DeskStartInviteUI.test.js`).
