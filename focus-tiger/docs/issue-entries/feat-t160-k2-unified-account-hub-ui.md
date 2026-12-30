# feat/t160-k2-unified-account-hub-ui — Unified Account Hub UI (T160-K2)

## Summary
- Upgraded `focus-tiger/src/ui/EmailJourneyRestorePanelUI.js` into the unified **Account Hub** panel organizing three cohesive sections without touching `src/main.js` or any parallel visual polish files:
  1. **Account & Membership**: Preserves all existing email OTP sign-in/sign-out, zero-knowledge passphrase unlock/setup/recovery, encrypted cloud backup controls, Esc stack & `closePanel` lifecycle, and adds a Membership status summary + Manage membership / Restore purchase entry (`accountHubSections.js`).
  2. **Practice Data Safety & Backup (T159 integration)**: Embeds T159 `LocalPracticeDataUI` (one-click local export & integrity-checked restore) and `IcloudAutoBackupCardUI` (Mac Electron iCloud Drive auto-backup IPC + calm Web fallback).
  3. **Focus Circle Identity Binding (T160-K1 frontend client + UI)**:
     - Added `focus-tiger/src/core/focusCircle/accountFocusCircleApi.js` implementing `GET /api/account/focus-circle`, `POST /api/account/focus-circle/bind` (strict 3-field whitelist `{ circleId, memberId, code }`), and `POST /api/account/focus-circle/restore` with Bearer device token resolution and complete gentle error classification (`401`/`403`/`404`/`409`/`429`/`503`/network/undeployed Worker).
     - Added optional `memberCredential` preservation in `focus-tiger/src/core/focusCircleMembership.js` (zero new `localStorage` keys) so restored Focus Circle identities write straight into `FOCUS_CIRCLE_STORAGE_KEY` and notify listeners.
     - Added `focus-tiger/src/ui/AccountFocusCircleBindingCardUI.js` with signed-out / unbound / bound / one-click bind / new-Mac restore states, explicit local-only privacy reassurance for private reflections, warm ochre-gold primary + warm frosted beige secondary buttons (`buttonStyles.js`), `setLocale()`, and `destroy()` stale-fetch protection.
- Added standalone i18n slice `focus-tiger/src/locales/slices/t160-k2-unified-account-hub.json` (EN + JA + ZH).

## Verification
- Dual-Node (`node` v24.24.0 + Node v20.20.2, including `TZ=UTC`) targeted unit & UI tests.
- Default `npm run check:bundle-prepush` (12/12 green) + `npm run test:smoke` + `npm run bundle:pack -- --base origin/develop` + isolated `bundle:verify`.
