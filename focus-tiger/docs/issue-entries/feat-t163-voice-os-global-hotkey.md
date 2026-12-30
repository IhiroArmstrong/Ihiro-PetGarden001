# feat: T163 Voice OS global hotkey

- Branch: `feat/t163-voice-os-global-hotkey`
- Base: `origin/develop` @ `d52c1e739bd5c02f5c75487de836eec6ee1d1efa`
- Status: implemented, bundle packed locally. Not pushed, no PR, not merged, not marked verified.

## What changed

System-wide shortcut (default `CommandOrControl+Shift+Y`, ⌘⇧Y) brings Samatia forward and summons the T162 Voice OS command bar without a mouse.

### Electron main + preload
- New `focus-tiger/desktop/voiceOsHotkey/`: `voiceOsHotkeyPolicy.js`, `voiceOsHotkeyPrefs.js` (userData `voice-os-hotkey.json`, `{ accelerator, enabled }`), `voiceOsHotkeyIpc.js`, `voiceOsHotkey.test.js`.
- Registers on macOS only, same as the sit / Three Breaths shortcuts. Registers an OS hotkey only; never opens the microphone, so no orange privacy indicator while idle.
- Normalizes `CommandOrControl` / `CmdOrCtrl` / `Cmd` / `Meta` / `Super` and modifier order before comparing.
- Conflict guard on save: rejects the global sit shortcut and the Three Breaths shortcut, both their defaults and current stored values, with `sit-hotkey-conflict` / `three-breaths-hotkey-conflict`. Keeps the shared rejects `control-option` (VoiceOver) and `t10-reserved` (`Control+Shift+Y`).
- Reverse guard: `globalSitHotkeyIpc.js` and `threeBreathsHotkeyIpc.js` refuse to save a shortcut equal to the Voice OS shortcut (current or default) with `voice-os-hotkey-conflict`, unless the Voice OS shortcut is disabled.
- Enable switch: `{ enabled: false }` unregisters the shortcut and persists.
- Trigger: `showMainWindow()` then `desktop:voice-os-hotkey-trigger` with `{ source: 'global-shortcut', autoListen: true }`, deferred until `did-finish-load` if the page is still loading.
- `preload.js` exposes `getVoiceOsHotkey`, `setVoiceOsHotkey`, `onVoiceOsHotkeyTrigger` on `window.desktopShell`. `desktop/package.json` packs `voiceOsHotkey/**/*.js`.

### Renderer
- New `src/ui/voiceOsGlobalHotkeyBridge.js`: on trigger dispatches `samatia:voice-os-event` `{ type: 'summon', autoListen: true, source: 'global-shortcut' }`; if the bar is closed, clicks `[data-testid="ft-home-v2-topbar-voice-os"]` (never while open, since it toggles); then clicks `[data-testid="ft-voice-os-mic-btn"]` unless it is already listening or the T139 office true-mute is on (text-only, no mic). `destroy()` removes the IPC listener. Web builds without the bridge do nothing.
- Mounted with try/catch from `src/ui/threeBreathsQuickSessionBootstrap.js` (already loaded by index.html).
- New `src/ui/VoiceOsHotkeyPreferenceUI.js`: Preferences entry placed right after the Three Breaths entry; glass card with enable switch, current shortcut, change / restore default ⌘⇧Y, gentle conflict notices, and the idle-microphone note. Copy from `src/locales/slices/t163-voice-os-global-hotkey.json` (EN/JA/ZH) by direct import with English fallback.

## Not touched
`src/main.js`, `index.html`, `GlobalVoiceOsBarUI.js`, `homeLayoutV2TopBar.js`, `voiceOsFirstVisitGuide.js`, `.github/workflows/task-status-gen.yml`, frozen `en.json` / `ja.json` / `zh.json`, `localeSliceModules.js`, `ISSUE_LEDGER.md`.

## Verification
See the delivery report. Real macOS global-shortcut behaviour still needs a check on a Mac.
