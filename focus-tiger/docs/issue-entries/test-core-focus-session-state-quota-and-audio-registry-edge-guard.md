# test/core-focus-session-state-quota-and-audio-registry-edge-guard

- **Branch**: `test/core-focus-session-state-quota-and-audio-registry-edge-guard`
- **Base**: `origin/develop` (`1d46bdf3f`)
- **Date**: 2026-12-22
- **Scope**: Core focus timer, session end flow, state machine, reminder quota manager, session UI gate, and audio consumer registry edge-case audit + minimal P2 hardening + Node 20/24 unit tests.

## 1. Audited Modules & Findings

1. **`focus-tiger/src/core/FocusSession.js`**
   - **P2 Fixed**: `getElapsedSeconds()` previously added `nowMs - this._pauseStartedAtMs` directly to `paused` without checking finiteness; if the injected clock returned `NaN`/`Infinity` at `pause()`, `getElapsedSeconds()` and `getFocusLevel()` returned `NaN` (even though `resume()` already guarded `Number.isFinite(pauseDelta)`). Added finiteness guards for `pausedAccumulatedMs`, `activePauseDelta`, and `rawElapsedMs`.
   - **Verified Solid**: Constructor / `setTargetMinutes` / `resolveDemoSessionMinutes` / `extendTargetMinutes` sanitization and clamping, `pause`/`resume`/`start`/`stop` re-entry, backward clock jump clamping, and open-ended hard-cap clamping.

2. **`focus-tiger/src/core/SessionEndFlow.js`**
   - **P2 Fixed**:
     - `reflectionMoment.onDone` checked `Number.isFinite(rawNow)` but did not verify `new Date(rawNow).getTime()` validity; an out-of-range finite timestamp (e.g. `1e20`) caused `new Date(createdAt).toISOString()` to throw `RangeError: Invalid time value`. Added valid-Date fallback and non-object `result` guard.
     - Wrapped `this.reflectionMoment?.open?.(...)` inside the `setTimeout` callback with `try/catch` so a UI callback throw is isolated while `_pendingTimer` remains cleared.
   - **Verified Solid**: Duplicate `onSessionEnded` re-entry cancels prior timer, `cancelPending()` is idempotent, invalid `elapsedSeconds` (`NaN`/`Infinity`/negative) produces `sessionDurationLine: null`, and `pruneExpiredReflectionBundles`/`trimReflections` guard malformed lists and non-positive limits.

3. **`focus-tiger/src/core/StateManager.js`**
   - **P2 Fixed**:
     - `isLegalStateTransition(from, to)` and `setState()` accessed `LEGAL_STATE_TRANSITIONS[from]` without `Object.prototype.hasOwnProperty.call(...)`, causing `TypeError: allowed.includes is not a function` (or `allowed.join is not a function`) on prototype keys such as `toString`, `constructor`, or `hasOwnProperty`.
     - `setState()` iterated `this._listeners` directly with no `try/catch`; a throwing listener aborted broadcast to all remaining subscribers. Added listener array snapshotting and per-listener `try/catch` error isolation.
     - `onChange(callback)` now ignores non-function inputs, returns an idempotent `unsubscribe()` function, and `destroy()` clears all listeners.

4. **`focus-tiger/src/core/ReminderQuotaManager.js`**
   - **P2 Fixed**:
     - `_readState()` previously assigned the raw `JSON.parse` object directly to `this._memoryState`, allowing unexpected properties or own `__proto__` keys from tampered storage to leak into `getState()` and subsequent writes. Now normalizes strictly to `{ dateKey, count }` and rejects arrays.
     - `constructor(options)` now guards `options = null` and non-function `now`.
   - **Verified Solid**: Cross-day rollover, non-finite/negative/float count rejection, and `_persistDirty` in-memory fallback on `QuotaExceededError` / `SecurityError`.

5. **`focus-tiger/src/core/SessionUiGate.js`**
   - **P2 Fixed (Defensive Guards)**: Guarded `computePostSessionOverlayActive(sources)` against `null`/`undefined`/non-iterable inputs, added default `= {}` to `resolveCompanionModeSelectCommit` and `resolveRiseClickDuringFocus`, and normalized `ext` against `null` across all gate methods.
   - **Verified Solid**: Overlapping locks (`arrivalGateReady`, `completionPending`, `postSessionOverlayActive`, `arrivalOpen`, `isFocusing`, `microRitualOpen`), repeated set/clear, deprecated no-ops, and invalid/prototype mode ids.

6. **`focus-tiger/src/core/audioConsumerRegistry.js`**
   - **No Production Defects**: Deeply frozen static census registry (`AUDIO_CONSUMERS` and `SPEAK_SYSTEM_TTS_INFRA_FILES`). Locked immutability, unique non-empty ids/files, valid gate enums, no prototype keys, and on-disk file existence with unit tests.

## 2. Verification

- **Unit Tests**: Added `focus-tiger/src/core/focusSessionStateQuotaAudioEdgeGuard.test.js` (20 new tests; 69 total across all 8 targeted test files).
  - **Node 24**: 69/69 pass, 0 fail, 0 skipped.
  - **Node 20 (`/tmp/node20`)**: 69/69 pass, 0 fail, 0 skipped.
- **Line / Branch / Function Coverage (Node 24)**:
  - `audioConsumerRegistry.js`: 100.00% / 100.00% / 100.00%
  - `StateManager.js`: 100.00% / 100.00% / 100.00%
  - `FocusSession.js`: 99.48% / 94.59% / 96.67%
  - `SessionEndFlow.js`: 99.43% / 83.33% / 84.62%
  - `SessionUiGate.js`: 99.27% / 96.77% / 100.00%
  - `ReminderQuotaManager.js`: 98.52% / 97.50% / 100.00%
- **Prepush Gate**: `npm run check:bundle-prepush` green (8/8).
