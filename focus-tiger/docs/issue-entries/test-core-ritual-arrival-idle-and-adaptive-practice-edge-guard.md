# Edge-Guard Audit & Fixes: RitualFlow, MicroRitual, ArrivalPractice, AcrossToolsIdleGuard, IdleChromeFacade, adaptiveNextPractice

- **Branch**: `test/core-ritual-arrival-idle-and-adaptive-practice-edge-guard`
- **Base**: `origin/develop` (`ed95721c3`)
- **Date**: 2026-12-22
- **Scope**: 6 `focus-tiger/src/core/` modules audited for P2 state-machine, clock, listener/lifecycle, and storage edge cases + dual-Node (Node 20 / Node 24) regression unit tests.

## Audit Findings & Minimal Surgical Fixes

1. **`focus-tiger/src/core/RitualFlow.js`**
   - **P2 Fix**: `selectRitualChip`, `advanceRitualPrompt`, and `finishRitualEnd` did not guard against terminal states (`completed || leftEarly`), allowing post-leave chip/prompt mutations or marking `completed: true` on an already-`leftEarly` ritual; `leaveRitualFlow` could also overwrite an already-`completed` ritual into `leftEarly: true, completed: false`.
   - **Defense**: Added null/non-object and invalid/out-of-bounds `stepIndex` guards in `getCurrentStep` and `advanceRitualStep`, and terminal-state guards across `continueWelcome`, `selectRitualChip`, `completeRitualBreath`, `advanceRitualPrompt`, `finishRitualEnd`, `leaveRitualFlow`, and `isRitualFlowDone`.

2. **`focus-tiger/src/core/MicroRitual.js`**
   - **P2 Fix**: `shouldCompleteMicroRitualByWallClock` did not check `Number.isFinite(nowMs)` or `Number.isFinite(dur)`, so a non-finite `nowMs = Infinity` falsely completed the ritual.
   - **Defense**: Guarded non-finite `elapsedMs` / `phaseMs` (`Infinity`/`-Infinity`) in `isInhalePhase` while preserving the pinned `Math.max(1, ...)` contract tested by `ritualBreathBeat.test.js`.

3. **`focus-tiger/src/core/ArrivalPractice.js`**
   - **Defense**: Made `arrivalNoticeReplyDwellMs(opts)` and `selectArrivalChoose(state, choice)` null-safe (avoiding destructuring `TypeError` on `null`/`undefined`) and validated `chooseSource` to `'icon' | 'typed' | null`.

4. **`focus-tiger/src/core/AcrossToolsIdleGuard.js`**
   - **P2 Fix**: If `this.now()` returned `NaN` during `_onActivity` or `start()`, `_lastActivityAt` became `NaN`; in `_tick()`, `now < NaN` and `now - NaN < thresholdMs` both evaluated to `false`, **immediately firing `onIdle()` falsely**.
   - **Defense**: Validated `now` as a function in the constructor, made `start({ onIdle } = {})` null-safe, ignored non-finite timestamps in `_onActivity`, and safely re-anchored `_lastActivityAt` on the first finite `_tick()` if `start()` saw a non-finite clock.

5. **`focus-tiger/src/core/IdleChromeFacade.js`**
   - **P2 Fix**: `clearAllStageClasses()` hardcoded only 8 keys each from `NARROW_STAGE_CLASS` and `WIDE_STAGE_CLASS`, leaving 11+ narrow and 12+ wide stage body classes (e.g., `notifications`, `alwaysOnTop`, `systemTts`, `presenceField`) behind. Updated to dynamically remove `...Object.values(NARROW_STAGE_CLASS), ...Object.values(WIDE_STAGE_CLASS)`.
   - **P2 Fix**: `destroy()` now wraps `this.narrow.destroy?.()` in `try/finally` so `this.wide.destroy?.()` still executes if `narrow.destroy()` throws.
   - **Defense**: Added `_destroyed` guards to `setHandlers`, `applyShellProjection`, `syncMuteVisual`, and `openSecondaryMenu`, plus null/partial projection checks in `applyShellProjection`.

6. **`focus-tiger/src/core/adaptiveNextPractice.js`**
   - **P2 Fix**: `writeAdaptiveNextPracticeState` returned `true` even when `localStorage` was missing or threw `QuotaExceededError`, because `setStorage()` catches internally and returns `false`. Now returns `Boolean(setStorage(key, next))`.
   - **P2 Fix**: `normalizeAdaptiveNextPracticeState`, `echoLastOffer`, and `selectAdaptiveNextPractice` coerced `null`/`''`/`false` minutes via `Number(null) === 0` (turning `lastMinutes: null` / `pendingSitMinutes: null` into `0`), and `echoLastOffer` echoed arbitrary/prototype keys (`__proto__`, `constructor`, `toString`). Fixed with `VALID_PRACTICE_IDS` allowlist and `toPositiveFiniteMinutes()`.
   - **P2 Fix**: `isAdaptiveNextHourlyInviteUsed` treated negative `now - lastOfferTs` (corrupted future timestamp / clock regression) as `< ADAPTIVE_NEXT_HOURLY_MS`, permanently locking out ease invites. Now requires `Number.isFinite(now)` and `elapsed >= 0 && elapsed < ADAPTIVE_NEXT_HOURLY_MS`.

## Verification

- **New test file**: `focus-tiger/src/core/ritualArrivalIdleAdaptiveEdgeGuard.test.js`
- **Node 20 (`v20.20.2`)**: 125/125 passed, 0 failed, 0 skipped (12 targeted & related test files)
- **Node 24 (`v24.24.0`)**: 125/125 passed, 0 failed, 0 skipped
  - `AcrossToolsIdleGuard.js`: 100.00% line / 97.62% branch / 87.50% func
  - `adaptiveNextPractice.js`: 99.28% line / 97.14% branch / 100.00% func
  - `ArrivalPractice.js`: 100.00% line / 100.00% branch / 100.00% func
  - `IdleChromeFacade.js`: 98.99% line / 91.67% branch / 100.00% func
  - `MicroRitual.js`: 100.00% line / 100.00% branch / 100.00% func
  - `RitualFlow.js`: 96.85% line / 93.67% branch / 100.00% func
- **PR Pre-push Gate**: `npm run check:bundle-prepush` — 8/8 green.
