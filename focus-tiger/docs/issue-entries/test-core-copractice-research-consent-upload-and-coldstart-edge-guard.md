# Wave F — Core Co-Practice Research Consent/Upload/Receive/Ledgers & Cold-Start Goal Gate Edge Guard

- **Branch**: `test/core-copractice-research-consent-upload-and-coldstart-edge-guard`
- **Base**: `origin/develop` (`7d81d0aeb`)
- **Scope**: 6 `focus-tiger/src/core/` modules audited for corrupt storage, quota failure, prototype-key safety, non-finite numbers/timestamps, concurrent re-entry, and duplicate trigger guards.

## Audit Findings & Minimal Production Fixes

1. **`focus-tiger/src/core/coPracticeResearchConsent.js`**
   - **P2 Fix**: `normalizeCoPracticeResearchConsent` accepted `Infinity` as a valid `consentVersion` (`typeof Infinity === 'number' && Infinity >= 1`). Added `Number.isFinite(o.consentVersion)` guard.
2. **`focus-tiger/src/core/coPracticeResearchUpload.js`**
   - **P2 Fix (concurrent re-entry)**: `flushCoPracticeResearchIngest` lacked an in-flight guard; concurrent calls before the first `postJson` settled bypassed the `LAST_POST_KEY` deduplication check and fired duplicate POSTs. Added per-storage `WeakMap` in-flight lock returning `{ ok: false, skipped: true, reason: 'in_flight' }`, always released in `finally` so retries work after failures.
   - **P2 Fix (revoke-during-inflight race)**: If consent was revoked while a POST was in-flight, the resolving POST unconditionally wrote `LAST_POST_KEY` back to storage. Guarded with `hasCoPracticeResearchConsent(store)` before writing.
   - **Defensive**: Added `resolveUploadStorage` try/catch around `globalThis.localStorage` and defaulted `deleteCoPracticeResearchIngest` argument to `= {}`.
3. **`focus-tiger/src/core/coPracticeResearchReceive.js`**
   - **P2 Fix**: `canUploadCoPracticeResearchPayload(null)` threw `TypeError` on destructuring. Guarded non-object/null inputs to safely return `false`.
4. **`focus-tiger/src/core/coPracticeResearchWeekLedger.js`**
   - **P2 Fix**: `normalizeCoPracticeResearchWeekLedger` accepted arbitrary invalid week keys (e.g. `""`, `"NaN-WNaN"`, `"2026-W00"`, `"2026-W54"`, `"toString"`) and array `route` payloads; `noteCoPracticeResearch*` wrote `"NaN-WNaN"` if `now()` returned an invalid `Date`. Enforced strict ISO week regex `/^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/`, `!Array.isArray(b.route)`, and valid-Date guard.
5. **`focus-tiger/src/core/coPracticeSessionJoinLedger.js`**
   - **P2 Fix (non-finite timestamps)**: `normalizeSessionDurationOfferRows` accepted `NaN`/`Infinity` for `completedAt`; `mintCoPracticeSessionId` and `completeCoPracticeTimedSession` did not sanitize non-finite timestamps. Added `Number.isFinite` guards.
   - **P2 Fix (corrupt rows & fake `NaN-NaN-NaN` days)**: `countCoPracticeBJoinDaySketches` could throw on null rows or pass `NaN`/`Infinity` timestamps into `dayKeyFromTs`. Added array/row/finite-timestamp guards.
   - **P2 Fix (`slice(-0)` full-array bug)**: `evaluateCoPracticeRhythmStableProxy` with `sampleSize <= 0` or `NaN` executed `.slice(-0)` and returned all rows instead of 0. Sanitized `sampleSize` and row finiteness.
6. **`focus-tiger/src/core/coldStartGoalGate.js`**
   - **P2 Fix (prototype-key crash)**: `getColdStartGoalSecondaryMenu('toString' | 'constructor' | 'valueOf' | '__proto__')` resolved `Object.prototype` methods and threw `TypeError: Cannot read properties of undefined (reading 'filter')`. Added `Object.prototype.hasOwnProperty.call` check.
   - **P2 Fix (quota-full duplicate toast)**: `consumeColdStartDirectSitHint` could return `true` repeatedly in the same session when `storage.setItem` failed (quota/private mode) or `sessionStorage.removeItem` was a silent no-op. Added `unsavedDirectSitHintShown` `WeakSet` tracking.
   - **P2 Fix (corrupt version write)**: `markColdStartGoalOptionsVersionSeen` wrote `"NaN"`/`"-1"` to storage before validating finiteness. Validated `Number.isFinite(parsedVersion) && parsedVersion >= 0` before persisting.

## Verification
- New edge-guard test suite: `focus-tiger/src/core/coPracticeResearchColdStartEdgeGuard.test.js` (no `.skip`, no unregistered storage-key literals).
- Verified under both Node 20 (`/tmp/node20`) and Node 24 alongside existing module tests and `localStateKeyLiteralScan.test.js`.
- Verified `npm run check:bundle-prepush` (8/8 pass) and 0-overlap / 0-conflict against `origin/develop` and all existing bundles.
