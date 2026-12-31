# feat: T164 Hot Keys overview + first-visit hint, and Quick Sit shortcut presets

- Branch: `feat/t164-hot-keys-overview-and-onboarding-hint`
- Base: `origin/develop` @ `fe574edca8b569b1e270252b9b32e019168fc01f`
- Status: implemented, bundle packed locally. Not pushed, no PR, not merged, not marked verified.

## T164 · Preferences → Hot Keys

- New `src/ui/HotKeysOverviewUI.js`: washi card (absolute, no `position: fixed`, textContent only) listing 7 shortcuts in two groups.
  - Global on Mac: `⌘⇧Y` Ask Yin by Voice (enable switch, change, restore default) and Quick Sit `⌘⇧M` / `⌃⌥S` (preset buttons, change). Controls call `window.desktopShell.getVoiceOsHotkey / setVoiceOsHotkey / getGlobalSitHotkey / setGlobalSitHotkey` directly, so backend two-way conflict checks apply. Conflicts show gentle copy. On web the global controls are read-only with "Available in the Samatia Mac app."
  - Inside Samatia: `⌘K` Open Command Bar, `Space` Start / Pause Sit, `⌘E` Thought Drop, `⌘,` Preferences, `Esc` Close Panel.
- `⌘/` (Meta+/ or Ctrl+/) toggles the card; ignored when INPUT / TEXTAREA / SELECT / contenteditable has focus. Esc closes. `setLocale()` and `destroy()` supported.
- Preferences entry "Hot Keys" is injected right after the Voice OS shortcut row (same clone approach as T163), without touching shared menu shells.
- Hover key-cap hints via `data-hotkey-tip` (no native `title`): top bar mic "Ask Yin · ⌘K / ⌘⇧Y", Thought Drop "Thought Drop · ⌘E", settings gear "Preferences · ⌘,". EN/JA/ZH.
- Mounted from `src/ui/threeBreathsQuickSessionBootstrap.js` in try/catch. Exposes `window.__SAMATIA_HOT_KEYS__` and listens for `samatia:hot-keys-open`.
- Voice OS: `appCommandRegistry.js` adds `hot-keys.open` (safe) with aliases ("Show hot keys", "What are the shortcuts", "ショートカット", "ホットキー", "ショートカット一覧", "快捷键", "热键") and `matchCommandAlias()`. `voiceOsRuntimeInstall.js` resolves aliases before calling the router and adds the default executor. `voiceOsIntentRouter.js` is unchanged.
- First-visit guide `voiceOsFirstVisitGuide.js`: the existing once-per-session note now includes `⌘⇧Y` (Ask anytime), `Space` (Start a quiet sit) and an "All hot keys →" link that opens the overview. No new storage key, no extra popup, no overlay.
- Copy: `src/locales/slices/t164-hot-keys-overview.json` (EN/JA/ZH, direct import).

## Quick Sit global shortcut (Armstrong 2026-12-31)

- Default `Command+Control+Shift+S` → `Command+Shift+M` (`⌘⇧M`). `CommandOrControl` aliases normalize to Command.
- Alternate preset `Option+Shift+S` → `Control+Option+S` (`⌃⌥S`). Preset id `option-shift` kept.
- `globalSitHotkeyPolicy.js`: only `Control+Option+S` (incl. Alt spelling) is allowed among Control+Option combos; other Control+Option combos stay rejected for VoiceOver. `Command+S` and `Command+Shift+S` are rejected. Existing sit ↔ Voice OS ↔ Three Breaths conflict checks unchanged.
- Synced: presets, preload preset mapping, acceptance probe default, Mac menu bar settings card + slice, Sit shortcut hint slice, Help Center KB-FUNC-0051 slice, `productKnowledgeCatalog.json`, and related tests.
- Historical docs (GLOSSARY, TEST_TRACKER, TASKS, briefs, old issue entries) still mention the old default as history and were not rewritten.
- First pack has no existing users, so no migration of stored shortcuts.

## Not touched
`GlobalVoiceOsBarUI.js`, `VoiceOsHotkeyPreferenceUI.js`, `globalVoiceOsHighlight.js`, `voiceOsGlobalHotkeyBridge.js`, `voiceOsIntentRouter.js`, `src/main.js`, `index.html`, frozen `en.json` / `ja.json` / `zh.json`, `localeSliceModules.js`, `ISSUE_LEDGER.md`.
