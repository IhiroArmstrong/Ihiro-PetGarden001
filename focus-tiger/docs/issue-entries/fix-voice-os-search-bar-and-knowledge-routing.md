# fix/voice-os-search-bar-and-knowledge-routing

- **Date**: 2026-12-31
- **Base**: `origin/develop` (`7ef965a8fcf31c46ed0ff192f34d655ffd30d7df`)
- **Scope**: SC-06a, SC-06b, SC-08, SC-09 (Track B — Voice OS bar auto-close, consecutive panel handoff, Quiet Practice Notes & recent feature indexing, and always-visible top-right Search button).

## Summary of Changes

1. **SC-06a (Auto-close Voice OS bar after opening a panel/page)**
   - `focus-tiger/src/ui/GlobalVoiceOsBarUI.js`: Added `focusInput()` and auto-closed the bar after successful `safe` and `confirm-guided` command execution as well as after clicking a direct jump button on a help answer card. Pure `answer` help cards (before clicking jump) and error/unmatched states keep the bar open.
2. **SC-06b (Consecutive commands dismiss prior open overlays)**
   - `focus-tiger/src/core/overlayEscapeStack.js`: Added `dismissOverlayEscapeLayers({ skipIds })` to cleanly dismiss active escape layers except the target panel's own layers.
   - `focus-tiger/src/core/voiceOsRuntimeInstall.js`: Added `dismissPriorPanelsBeforeCommand(doc, win, commandId)` invoked before command execution, dismissing open overlays (including Quiet sit `#simple-sit-overlay`) via both the escape stack and defensive DOM fallback so newly opened panels (such as Backup & restore) appear on top immediately.
3. **SC-08 (Index Quiet Practice Notes + audit T160 / T164 / T159)**
   - `focus-tiger/src/core/appCommandRegistry.js`, `focus-tiger/src/core/voiceOsIntentRouter.js`, `focus-tiger/src/core/voiceOsRuntimeInstall.js`: Added `quiet-practice-notes.open` command (EN/JA/ZH aliases & intent rules) that opens The Quiet Circle and scrolls/focuses `[data-testid="quiet-practice-notes"]`; added `hot-keys.open` intent rule and JA help topic mappings.
   - `focus-tiger/src/core/confide/productKnowledgeCatalog.json` & `focus-tiger/src/locales/slices/help-center.json`: Added `KB-FUNC-0069` (Quiet Practice Notes in EN/JA/ZH) and enriched keywords on `KB-FUNC-0055` (Account Hub), `KB-FUNC-0068` (Hot Keys), and `KB-FUNC-0003` (iCloud Drive Backup) so Help Center search hits all four in EN/JA/ZH.
4. **SC-09 (Always-visible top-right Search icon button)**
   - `focus-tiger/src/ui/homeLayoutV2TopBar.js`, `focus-tiger/src/styles/t162-voice-os.css`, `focus-tiger/src/locales/slices/t162-k2-voice-os-bar.json`: Added `[data-testid="ft-home-v2-topbar-search"]` magnifying-glass button in default-visible `persistGroup` with warm washi hover tooltip (`Search · ⌘K`), opening `GlobalVoiceOsBarUI` and focusing its text input on click.
