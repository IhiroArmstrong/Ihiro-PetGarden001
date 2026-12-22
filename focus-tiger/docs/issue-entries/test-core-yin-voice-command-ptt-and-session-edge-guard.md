# Edge-Guard Audit & Fixes: Yin Voice Command Entry / Runner / Operating Session / Push-to-Talk / Voice Input Bridge / Voice Command Gate

- **Branch**: `test/core-yin-voice-command-ptt-and-session-edge-guard`
- **Base**: `origin/develop` (`7d81d0aeb`)
- **Date**: 2026-12-22
- **Scope**: 6 `focus-tiger/src/core/` Yin voice command & PTT modules audited for duplicate trigger / re-entry, invalid input, prototype keys, callback throw isolation, timer/listener lifecycle, and gate fallback + dual-Node (Node 20 / Node 24) regression unit tests.

## Audit Findings & Minimal Surgical Fixes

1. **`focus-tiger/src/core/yinVoicePushToTalk.js`**
   - **P2 Fix (race)**: `createPushToTalkToggle()` flipped `phase` before awaiting `start()` / `stop()`. A rapid second Control+Shift+Y press while `start()` was still in flight ran `stop()` before the mic started; `stop()` returned no transcript and `start()` then turned the mic on while the toggle was back to `idle`. Result: mic left listening, nothing submitted, and the next press started again. Presses are now serialized through a promise chain, so a press that lands while `start()`/`stop()` is in flight waits for it. Sequential press behavior is unchanged.
   - **P2 Fix (failed start)**: If `start()` rejected, `phase` stayed `'listening'`, so the next press called `stop()` and could submit a stale transcript. A rejected `start()` now resets `phase` to `'idle'` and still rejects to the caller.
   - `stop()` / `onTranscript` rejections still propagate to the caller (same as before) and do not block later presses (chain recovers).
   - Note: this module is a press-toggle (Electron global shortcut fires on press, not key-up) and binds no DOM listeners or timers, so there is no blur/key-up release path or listener leak here.

2. **`focus-tiger/src/core/yinVoiceCommandRunner.js`**
   - **P2 Fix (re-entry)**: `runYinVoiceCommand()` had no in-flight guard. Two concurrent runs (e.g. a repeated send while the backup recap/confirm window is open) each listened and each called `writeBackup()`, writing the backup twice and interleaving operating lines. A module-level in-flight lock now drops a command that arrives while another is running; the lock is released in `finally`, including when a dependency throws.
   - **Defense**: `null` / `undefined` / non-object decisions previously threw `TypeError` reading `display`; they now return without doing anything. Unknown and prototype command keys (`__proto__`, `constructor`, `toString`) were already no-ops.
   - Observation (not changed): a throwing `speakAndWait` / `listen` / `show` rejects the returned promise; Confide calls it with `void`, so it becomes an unhandled rejection but leaves no stuck state because the lock is released.

3. **`focus-tiger/src/core/yinVoiceCommandEntry.js`**
   - **Defense**: `backupConfirmWindow()` with `now = Infinity` reported `timedOut: true` (and `speechEndedAt = -Infinity` likewise). Non-finite clocks (checked via `Number(...)`, so numeric strings keep their previous coercion) now return `{ open: false, timedOut: false }`. The helper currently has no production caller.
   - Classification helpers handle `null` / non-string / prototype-key transcripts by routing to confide / ask_search. No state is kept, so duplicate triggers are harmless.

4. **`focus-tiger/src/core/yinVoiceOperatingSession.js`**
   - Pure planners, no timers or state. Missing input yields `writeBackup: false` / `wipe: false`. No defect found.

5. **`focus-tiger/src/core/voiceInputBridge.js`**
   - Missing / malformed desktop bridge returns `null`; `getDesktopShellBridge` catches getter throws. Invalid `maxLength` (NaN, negative, 0, Infinity) leaves the transcript uncapped rather than truncating. No defect found.
   - Observation: `applyVoiceTranscriptToField(null, ...)` throws, but callers always pass their own field element.

6. **`focus-tiger/src/core/voiceCommandGate.js`**
   - Missing bridge, non-desktop runtime, narrow or non-finite widths all fall back to `false`; spoken routing ignores UI locale by design. No defect found.

## Verification

- **New test file**: `focus-tiger/src/core/yinVoiceCommandPttSessionEdgeGuard.test.js` (28 tests, no helper file, no local-state key literals, no skipped tests, no `mock.module`).
- Targeted set: new test + existing `yinVoiceCommandEntry`, `yinVoiceCommandRunner`, `yinVoiceOperatingSession`, `yinVoicePushToTalk`, `voiceInputBridge`, `voiceCommandGate`, `src/ui/voiceInputJaLocaleBatch4Guard` tests + `localStateKeyLiteralScan.test.js`.
- **Node 20 (v20.20.2)**: 112/112 passed, 0 failed, 0 skipped.
- **Node 24 (v24.24.0)**: 112/112 passed, 0 failed, 0 skipped.
- Coverage: `yinVoiceCommandEntry.js` 91.84% line / 89.74% branch / 100% func; `yinVoiceCommandRunner.js` 100% / 97.30% / 100%; `yinVoiceOperatingSession.js` 100% / 100% / 100%; `yinVoicePushToTalk.js` 100% / 100% / 100%; `voiceInputBridge.js` 100% / 96.49% / 100%; `voiceCommandGate.js` 100% / 100% / 100%.
- `npm run check:bundle-prepush`: 8/8 passed.
- Not marked verified; manual / desktop acceptance is left to Armstrong.
