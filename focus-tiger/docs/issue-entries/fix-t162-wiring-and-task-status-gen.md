# Fix T162 K1↔K2↔K3 Wiring, Topbar Mic Placement, First-Visit Guide & `task-status-gen.yml` Option A

- **Branch**: `fix/t162-wiring-and-task-status-gen`
- **Base**: `origin/develop` (`d52c1e739bd5c02f5c75487de836eec6ee1d1efa`)
- **Date**: 2026-12-31

## Root Causes & Fixes
1. **P1-1/2/3 — K2↔K1 Contract Alignment & Real `execute()` Calls** (`GlobalVoiceOsBarUI.js`, `globalVoiceOsHighlight.js`):
   - `GlobalVoiceOsBarUI._applyRouterResult()` previously read non-K1 fields (`res.type/res.command/res.answer/res.requiresConfirm`) and never called `execute()`, causing every command and help question to fall through to a no-op `Done.`.
   - Aligned `_applyRouterResult()` with K1's canonical `{ kind: 'command', commandId, params, safety, requiresConfirmation, targetSelector }` and `{ kind: 'answer', answerText, actionCommandId, actionLabel, actionTargetSelector }` contracts, while preserving legacy mock shapes.
   - Safe commands now invoke `router.execute(commandId, params)` / `appCommands.execute(commandId, params)` and avoid duplicate event emission (recording events already emitted by K1's `voiceOsRuntimeInstall`).
   - Confirm-guided maintenance commands open the target panel via `execute()`, apply the 3s warm-gold `ft-voice-os-confirm-highlight` pulse on `targetSelector` (never auto-clicking), and pass `commandId` on `maintenance-completed` so K3 `voiceOsSpeechLoop` speaks the matching confirmation and completion lines.
   - Help knowledge fallback (`kind: 'answer'`) renders the short answer card and clickable direct jump button inside the floating bar; clicking the jump button executes `actionCommandId` and highlights `actionTargetSelector` when confirm-guided.
2. **P2-1 — Perceptible `Thinking...` Window** (`GlobalVoiceOsBarUI.js`):
   - Added `VOICE_OS_DEFAULT_MIN_THINKING_MS = 200` (configurable via `options.minThinkingMs`, automatically `0` under `prefers-reduced-motion: reduce`) so fast rule-based matches remain visually perceptible.
3. **P2-2 — Default-Visible Topbar Mic Button on Wide Screens** (`homeLayoutV2TopBar.js`):
   - Moved `[data-testid="ft-home-v2-topbar-voice-os"]` from collapsed `expandGroup` into default-visible `persistGroup` directly beside `?` (`ft-home-v2-topbar-hint-help`). Updated `homeLayoutV2TopBar.test.js` and `GlobalVoiceOsBarUI.test.js`.
4. **K3 First-Visit Guide Yielding Bug** (`voiceOsFirstVisitGuide.js`):
   - Fixed `isBusy()` where `#in-app-reminder-banner` without `is-visible` (fade-out or CSS-hidden) hit an unconditional `else { return true; }` branch and blocked forever.
   - Lowered `PENDING_COLD_START_WAIT_MS` from `10000` to `4000` so post-cold-start appearance is prompt once cold-start cards and welcome banner yield.
5. **Armstrong Option A (`GRO-81`)** (`.github/workflows/task-status-gen.yml`):
   - Removed `push: branches: [develop]` trigger; retained manual `workflow_dispatch:` only. Did not touch `docs/STATUS.md` or `scripts/gen-task-status.py`.
6. **Real K1+K2+K3 End-to-End Integration Test** (`focus-tiger/src/ui/voiceOsK1K2K3Integration.test.js`):
   - Added real integration coverage wiring `installVoiceOsRuntime` + `GlobalVoiceOsBarUI` + `initVoiceOsSpeechLoop` + `initVoiceOsFirstVisitGuide` across safe commands, T139 mute, confirm-guided highlight + user click completion, help answer card + jump button, `Thinking...` window, and first-visit guide yielding.
