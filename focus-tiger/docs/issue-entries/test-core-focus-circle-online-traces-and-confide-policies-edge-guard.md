# Focus Circle Online/Traces & Confide Policies Edge Guard Audit

- **Branch**: `test/core-focus-circle-online-traces-and-confide-policies-edge-guard`
- **Base**: `origin/develop` (`7d81d0aeb`)
- **Date**: 2026-12-22
- **Scope**: 6 `focus-tiger/src/core/` modules (`focusCircleOnline.js`, `focusCirclePassiveShare.js`, `focusCirclePeerTraces.js`, `confideDockPlacement.js`, `confideListeningIdlePolicy.js`, `confideReplyAckGesture.js`)

## Audit Findings & Minimal Production Fixes

1. **`focus-tiger/src/core/focusCircleOnline.js` (3 P2 fixes)**
   - **Concurrent `online_heartbeat` re-entry**: Added an `inFlightHeartbeat` guard (reset in `finally`) so slow/overlapping heartbeats cannot pile up or overwrite newer `memberCount` out of order, while `online_leave` on `pagehide` still fires immediately.
   - **Invalid timer intervals**: Sanitized non-finite / `<= 0` `intervalMs` and non-finite / `< 0` `startDelayMs` back to safe defaults (`FOCUS_CIRCLE_ONLINE_INTERVAL_MS` / `FOCUS_CIRCLE_ONLINE_START_DELAY_MS`) to prevent tight-loop polling while preserving `startDelayMs: 0`.
   - **Null opts & falsy timer id cleanup**: Guarded `null`/non-object `opts`, tracked timer ids against `null` (so falsy id `0` is still cleared), supported optional `clearTimer`/`clearIntervalTimer`, and made `stop()` idempotent.

2. **`focus-tiger/src/core/focusCirclePassiveShare.js` (2 P2 fixes)**
   - **Inherited prototype opt-out guard**: Checked `Object.prototype.hasOwnProperty.call(o, 'sharePassiveMarks')` in `normalizeFocusCirclePassiveSharePreference` so inherited properties cannot silently flip passive sharing off.
   - **Null opts & throwing dispatch guard**: Guarded `null`/non-object `opts` in `setFocusCirclePassiveShareEnabled` and wrapped `dispatch` in `try/catch` so listener exceptions never mask a persisted write.

3. **`focus-tiger/src/core/focusCirclePeerTraces.js` (2 P2 fixes)**
   - **Non-array & missing-arg crash guards**: Guarded `sortFocusCirclePeerTracesForPanel` against non-array inputs (previously threw `TypeError` on `[...traces]`), filtered array rows / whitespace-only ids in `normalizeFocusCirclePeerTraces`, and guarded `formatFocusCirclePeerTraceLines` against missing/`null` options, `trace`, or `t`.
   - **Placeholder & `$`-pattern injection guard**: Replaced chained `.replace('{name}', ...).replace('{phrase}', ...)` with single-pass token replacement and function replacers so `{phrase}` or `$&`/`$$` inside peer display names or phrases are preserved literally.

4. **`focus-tiger/src/core/confideDockPlacement.js` (Clean — no prod change needed)**
   - Verified `Number(widthPx)` + `!Number.isFinite(w)` already safely handles `NaN`, `±Infinity`, `null`, `undefined`, negative/zero widths, numeric strings, and boundary values. Added dedicated edge-guard tests.

5. **`focus-tiger/src/core/confideListeningIdlePolicy.js` (2 P2 fixes)**
   - **`Infinity` pass-through**: Previously `Number(Infinity) || default` returned `Infinity`, which could lock Yin's idle orchestrator in an infinite breathing/blinking loop. Normalized via `Number.isFinite(n)` fallback to `DEFAULT_IDLE_ORCHESTRATOR_TIMING`.
   - **`null` & `Symbol` input crash**: Guarded `null`/non-object `timing` and `Symbol` cycle values cleanly without throwing.

6. **`focus-tiger/src/core/confideReplyAckGesture.js` (1 P2 fix)**
   - **`null` destructuring & `Symbol` crash**: Replaced `{ route } = {}` destructuring and `String(route || '')` with safe object + `typeof rawRoute === 'string'` extraction so `null`, primitives, and `Symbol` inputs safely return `'mindfulAcknowledge'`.

## Verification

- New edge-guard test suite: `focus-tiger/src/core/focusCircleOnlineConfidePoliciesEdgeGuard.test.js`
- Verified on both **Node 20 (`/tmp/node20`)** and **Node 24** alongside all existing related tests and `localStateKeyLiteralScan.test.js`.
- Verified `npm run check:bundle-prepush` (8/8 PASS) and 0-overlap / 0-conflict against `origin/develop` and all existing bundles.
