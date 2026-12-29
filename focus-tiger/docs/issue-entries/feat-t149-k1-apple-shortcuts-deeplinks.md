---
ledger: T149-K1 Apple Shortcuts & 工作流集成 Step 1（samatia:// 协议注册 + 6 大动作深链白名单 + 设置页引导卡片）
kind: progress
status: 跟进中
updated: 2026-12-29
---

# T149-K1 · Apple Shortcuts & Workflows Deep Links (Step 1)

- **Branch**: `feat/t149-k1-apple-shortcuts-deeplinks`
- **Base**: `origin/develop` (`aa6ff1768b33927afe32dfe167f62b506d55ec4c`)
- **Date**: 2026-12-29

## Summary

Implemented Step 1 of Apple Shortcuts & macOS workflow integration (`T149-K1`):

1. **Desktop Protocol Registration (`samatia://` + `focus-tiger://`)**:
   - Registered `samatia` alongside `focus-tiger` in `focus-tiger/desktop/package.json` (`build.protocols`) and `focus-tiger/desktop/main.js` (`setAsDefaultProtocolClient`).
   - Preserved full `focus-tiger://` compatibility for checkout return, practice deep links, and custom ritual shares.
2. **6 Whitelisted Actions & Security Validation**:
   - Extended `focus-tiger/src/core/practiceDeepLinkParse.js`, `focus-tiger/desktop/ipcGuard.js`, `focus-tiger/desktop/practiceDeepLinkDispatch.js`, and renderer routing (`practiceDeepLinkApply.js`, `practiceDeepLinkWebHost.js`, `practiceDeepLinkMainAttach.js`, `CustomRitualsLibraryPanelUI.js`, `main.js` with 0 net lines added) to support:
     - `samatia://practice?start=sit&minutes=3`
     - `samatia://practice?start=breathing&minutes=3`
     - `samatia://practice?start=grounding`
     - `samatia://practice?start=ritual&id=morning-arrival`
     - `samatia://practice?start=ritual&id=evening-unwind`
     - `samatia://practice?start=confide`
   - Added strict whitelist, positive integer minute bounds (`1..120`), ritual ID whitelist, scheme/host/path/credential/control-char/length guards, and live `PRACTICE_DEEP_LINK_EVENT` handling.
3. **In-App Settings Guide Card**:
   - Added `focus-tiger/src/ui/AppleShortcutsCardUI.js` mounted in the Settings/Preferences sheet (`OnboardingHintsUI.js`) with one-click copy for all 6 links, `Morning Routine` & `End of Work` 2-step examples, Raycast/Alfred/BetterTouchTool compatibility note, shared `buttonStyles.js` tokens, and trilingual slice `focus-tiger/src/locales/slices/apple-shortcuts-workflows.json`.
