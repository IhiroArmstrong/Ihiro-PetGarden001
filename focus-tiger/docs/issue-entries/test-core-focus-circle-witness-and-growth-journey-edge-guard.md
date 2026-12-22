# Edge-Guard Audit & Fixes: Focus Circle Witness & Growth Journey Core Modules

- **Branch**: `test/core-focus-circle-witness-and-growth-journey-edge-guard`
- **Base**: `origin/develop` (`7d81d0aeb`)
- **Date**: 2026-12-22 (UTC+8)
- **Scope**: 6 `src/core/` modules — `focusCirclePresence.js`, `focusCircleWasHere.js`, `focusCircleWitness.js`, `focusCircleWitnessIdleSchedule.js`, `growthJourneyDetail.js`, `growthJourneyStage.js`.

## Audit Findings & Minimal Production Fixes

### 1. `focus-tiger/src/core/focusCirclePresence.js`
- **P2 — Overlapping heartbeats & stale post-stop snapshot overwrite**: `sendHeartbeat()` lacked an in-flight lock and epoch guard, allowing slow heartbeat requests to overlap on `setInterval` and letting a stale in-flight heartbeat that resolved after `stopFocusCircleHeartbeat()` overwrite `sittingOthersSnapshot` / `hereTodayOthersSnapshot`. Added `heartbeatInFlight` + `heartbeatEpoch`.
- **P2 — Non-finite / non-positive timer delays & idle-observer restart race**: `scheduleFocusCirclePeek()`, `startFocusCircleIdleObserverPeek()`, `runIdleObserverPeekTick()`, and `startFocusCircleHeartbeat()` passed `opts.delayMs` / `opts.intervalMs` / `opts.heartbeatMs` directly to `setTimeout`/`setInterval`, risking a 0 ms tight loop on `0`/`NaN`/`Infinity`/`-1`. Also added `idleObserverEpoch` so a stale awaiting tick cannot clobber a newly restarted idle observer.
- **P2 — Loose numeric parsing & disabled snapshot cleanup**: `parseSittingOthers()` / `parseHereTodayOthers()` coerced `null`/`false`/`""`/`[]` to `0` via `Number(...)`; tightened to reject non-numeric / empty values. Cleared `hereTodayOthersSnapshot` alongside `sittingOthersSnapshot` when `peekFocusCirclePresence()` detects disabled state, and wrapped `busyProbe()` in `try/catch`.

### 2. `focus-tiger/src/core/focusCircleWasHere.js`
- **P2 — `RangeError` on non-finite `nowMs` & `null` JSON on non-finite `markedAtMs`**: Passing `NaN`/`Infinity`/`-1` into `maybeWasHereMark({ nowMs })` caused `toLocalDayKey()` to throw `RangeError: Invalid time value`, and non-finite `markedAtMs` serialized as `null`. Added `normalizeEpochMs()` fallback to `Date.now()`.
- **P2 — Duplicate concurrent `maybeWasHereMark()` POSTs & quota-failure retry storm**: Rapid duplicate calls before the first POST settled fired duplicate `was_here_mark` requests, and a `QuotaExceededError` on `storage.setItem` caused subsequent calls on the same day to keep re-POSTing. Added per-storage `WeakMap` guards `inFlightMarkDays` (returns `{ skipped: true, reason: 'in_flight' }`) and `unpersistedMarkedDays` (preserves `already_marked_today` in memory when storage write fails), reset in `resetFocusCircleWasHereForTests()`.

### 3. `focus-tiger/src/core/focusCircleWitness.js`
- **P2 — Prototype-key lookup in `witnessSubmitErrorLocaleKey()`**: Direct property access `WITNESS_SUBMIT_FAIL_LOCALE_BY_REASON[reason]` returned `Object.prototype` functions for `'toString'`, `'constructor'`, `'valueOf'`, `'hasOwnProperty'`, etc. Guarded with `Object.prototype.hasOwnProperty.call(...)`.
- **P2 — Non-finite / non-positive timer delays & idle-observer restart race**: Added `normalizeDelayMs()` / `normalizeIntervalMs()` and `idleObserverEpoch` across `scheduleFocusCircleWitnessPeek()`, `startFocusCircleWitnessIdleObserverPeek()`, and `runIdleObserverPeekTick()`.
- **Defensive guards**: Wrapped `busyProbe()` in `try/catch`, guarded `rememberRespondedTraceId()` against non-string `traceId`, and guarded `pickIdleWitnessTrace()` when `respondedIds` is null/missing.

### 4. `focus-tiger/src/core/focusCircleWitnessIdleSchedule.js`
- **P2 — Crash on `null` `opts` & non-finite `delayMs` override**: `syncFocusCircleWitnessIdleObserverPeek('IDLE', null)` threw `TypeError`, and spreading `...opts` after `delayMs` allowed `{ delayMs: undefined / null / NaN / -1 }` to override the fallback. Guarded `safeOpts` and validated finite non-negative `delayMs` after spreading `...safeOpts`.

### 5. `focus-tiger/src/core/growthJourneyDetail.js`
- **P2 — `"Infinityh NaNm"` rendered on `Infinity` lifetime minutes**: `growthJourneyLifetimeText(Infinity, translate)` produced `hours = Infinity`, `mins = NaN`. Guarded with `Number.isFinite()`.
- **P2 — Crash on null / non-iterable `practiceDates` & impossible calendar dates**: `growthJourneyRhythmMarks()` and `growthJourneyReturnVisitDayKey()` threw `TypeError` on `null`/`undefined`/non-iterables, and `DATE_KEY_RE` accepted impossible rolled-over dates like `2026-02-31`. Added `isValidDateKey()` (UTC round-trip) and `extractValidSortedDateKeys()`; guarded `growthJourneyDateGapDays()` to return `NaN` on invalid inputs; sanitized `eligibleMinutes` before forwarding to `growthJourneyHomeLineModel()`.

### 6. `focus-tiger/src/core/growthJourneyStage.js`
- **P2 — `Infinity` minutes promoted to max stage / milestone**: `stageForEligibleMinutes(Infinity)`, `growthJourneyTrackPosition(Infinity)`, and `companionRhythmMilestoneForMinutes(Infinity)` returned `'integrated'` / `1` / `'long_companion'` instead of treating non-finite values as `0` (inconsistent with `readScoreEligibleLifetimeMinutesFromStorage()`). Added `normalizeNonNegativeFiniteMinutes()`.
- **P2 — `mergeGrowthJourneyStageFloorFromLotus()` returned `null` on quota failure when local floor existed**: Aligned with `raiseGrowthJourneyStageFloor()` by skipping redundant writes when `merged === local` and returning `commitGrowthJourneyStageFloor(storage, merged) ?? local`.

## Non-Blocking Observations (Out of Scope)
- `focus-tiger/src/core/growthJourneyHomeLine.js`: `companionRhythmTrackPosition(Infinity)` still uses `Math.max(0, Number(minutes) || 0)` (returning `0.25` for `Infinity`). Sanitized at the `growthJourneyDetailModel()` boundary; left `growthJourneyHomeLine.js` untouched to respect batch scope.
- `focus-tiger/src/core/focusCircleDayKey.js`: `toLocalDayKey(NaN)` throws `RangeError: Invalid time value`. Sanitized at `focusCircleWasHere.js` call sites; left `focusCircleDayKey.js` untouched.

## Verification
- **New test suite**: `focus-tiger/src/core/focusCircleWitnessGrowthJourneyEdgeGuard.test.js` (23 edge-guard tests).
- **Targeted suite (8 test files, including `localStateKeyLiteralScan.test.js`)**:
  - Node 24 (`v24.24.0`): **96/96 PASS**, 0 skipped.
  - Node 20 (`v20.20.2`): **96/96 PASS**, 0 skipped.
- **Coverage (Node 24 `--experimental-test-coverage`)**:
  - `focusCirclePresence.js`: 93.57% lines / 69.39% branches / 83.33% funcs
  - `focusCircleWasHere.js`: 93.06% lines / 72.46% branches / 92.31% funcs
  - `focusCircleWitness.js`: 93.14% lines / 79.50% branches / 88.64% funcs
  - `focusCircleWitnessIdleSchedule.js`: 100.00% lines / 100.00% branches / 100.00% funcs
  - `growthJourneyDetail.js`: 100.00% lines / 97.83% branches / 100.00% funcs
  - `growthJourneyStage.js`: 99.21% lines / 86.75% branches / 100.00% funcs
- **Pre-push gate**: `npm run check:bundle-prepush` — 8/8 PASS.
