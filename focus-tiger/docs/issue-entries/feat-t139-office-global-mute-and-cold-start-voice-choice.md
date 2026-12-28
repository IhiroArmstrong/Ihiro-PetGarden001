# feat: T139 office global true-mute + cold-start Silent / With Yin's voice choice

- Line: **T139** (first-pack P1). Branch `feat/t139-office-global-mute-and-cold-start-voice-choice`, base `origin/develop` `7457918f6`.
- Status: implemented on the shared Linux worktree, bundled for Grokie. Not pushed, no PR, not marked verified.

## What changed

- `src/core/yinSpeaksWithYouPreference.js`: office global mute and the cold-start voice choice are stored **inside the existing** `focus-tiger.yin-speaks-with-you.v1` JSON payload (`officeGlobalMute`, `coldStartVoiceChoice`: `pending` | `silent` | `voice`). No new localStorage key; `localStateKeys.js` / `localBackupStorageRegistry.js` untouched. Existing scene-preference writes keep these fields. New helpers: `shouldAllowYinSpeech`, `isOfficeGlobalMuteEnabled` / `isYinGlobalMuteActive`, `setOfficeGlobalMuteEnabled`, `getColdStartVoiceChoice`, `hasColdStartVoiceChoice`, `markColdStartVoiceChoicePending`, `setColdStartVoiceChoice`, `readOfficeVoiceState`. Turning mute on stops active System TTS and notifies listeners (scene speech / neural playback stop). Turning "Yin speaks with you" back ON clears Silent / mute.
- Legacy payloads without the new fields keep the previous default-ON behaviour.
- Speech gates: `yinRequiredLineSpeech.js`, `coldStartBrandLineSpeech.js`, `yinSceneLineSpeech.js` check `shouldAllowYinSpeech`. `systemTtsBridge.speakSystemTts` (single dispatch point) also checks it, so Confide replies, Help Center read-aloud, guided meditation, practice announcements and the offline whisper cannot bypass the mute. `ConfideToYinUI.js` itself is not modified.
- Cold-start choice UI `src/ui/coldStartVoiceChoiceUI.js`: mounted on the first-run opening stage (`ColdStartOpeningStageUI.js`, before the brand line beat) and, if still owed, on the first-run orientation card (`ColdStartGoalCardUI.js`). Showing it records `pending` so nothing speaks before a pick. Silent = warm cream secondary tokens; With Yin's voice = shared ochre-gold primary tokens; `:lang(ja)` phrase wrapping. Picking voice during the manifesto beat speaks the brand line then. Choice clicks do not bubble into the stage skip.
- Copy slice `src/locales/slices/t139-office-global-mute-voice-choice.json` (EN / ZH / JA). Frozen `ja.json` / `en.json` / `zh.json` and `localeSliceModules.js` not committed.
- Tests: `src/core/officeGlobalMutePolicy.test.js`.

## Notes

- Not a manual acceptance. Simulated click check not run in this knife.
