# T162-K2 · Global Voice OS Bar & Confirm Highlight

- **Branch**: `feat/t162-k2-global-voice-os-bar`
- **Base**: `origin/develop` (`8d8b0e5d58e9d1d1ce1274ece78c924b5ee769d3`)

## Summary
Implemented the site-wide Global Voice OS floating washi command bar, topbar light mic entry beside `?` (`ft-home-v2-topbar-help-center`), and 3-second warm-gold soft pulse confirm highlight for sensitive maintenance actions.

## Key Changes
1. **`focus-tiger/src/ui/GlobalVoiceOsBarUI.js` & `focus-tiger/src/styles/t162-voice-os.css`**
   - Follows T161 washi + fine wood border tokens with circadian day/night adaptation and `prefers-reduced-motion: reduce`.
   - Primary buttons use warm ochre-gold gradient (`rgb(165, 130, 46)` -> `rgb(142, 110, 33)`, `#fffaf2`); secondary buttons use warm frosted beige (`rgba(255,252,245,0.78)`).
   - Dual input: macOS native STT via `getVoiceInputBridge()` (independent from Thought Drop and Help Center, graceful fallback on Web) + text input.
   - Global `⌘K` / `Ctrl+K` toggle and `Esc` close (cleanly cancels active mic session).
   - Displays live transcript, `Thinking...` transition, `understood` / `executed` / `confirm-guided` / `help-answered` (short answer + jump button) / calm `error` states.
2. **`focus-tiger/src/ui/homeLayoutV2TopBar.js`**
   - Mounted `[data-testid="ft-home-v2-topbar-voice-os"]` right beside `[data-testid="ft-home-v2-topbar-help-center"]`.
   - Manages `GlobalVoiceOsBarUI` lifecycle alongside `syncHomeLayoutV2TopBar(enabled)`.
3. **`focus-tiger/src/ui/globalVoiceOsHighlight.js`**
   - Exports `highlightVoiceOsConfirmTarget`, `clearVoiceOsConfirmHighlight`, and `dispatchVoiceOsEvent`.
   - Applies `ft-voice-os-confirm-highlight` for 3 seconds on sensitive maintenance targets without ever auto-clicking; emits `maintenance-completed` when the user clicks the highlighted button.
4. **Runtime Contract (Zero-Conflict with K1/K3)**
   - Dynamically reads `window.__SAMATIA_VOICE_OS_ROUTER__` (supports callable or `.route()` / `.handle()` / `.dispatch()` / `.execute()`) and `window.__SAMATIA_APP_COMMANDS__`, with constructor injection for tests.
   - Dispatches `CustomEvent('samatia:voice-os-event', { detail })` with `detail.type` in `understood | executed | confirm-guided | maintenance-completed | help-answered | error`.
5. **Trilingual Slice & Tests**
   - Added `focus-tiger/src/locales/slices/t162-k2-voice-os-bar.json` (EN/JA/ZH) without touching frozen locale JSONs or `localeSliceModules.js`.
   - Added `focus-tiger/src/ui/GlobalVoiceOsBarUI.test.js` and updated `focus-tiger/src/ui/homeLayoutV2TopBar.test.js` for the new topbar button slot.
