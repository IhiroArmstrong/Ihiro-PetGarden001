# T152-K2: Personal Ritual Builder UI (6-Block Editor, 5 Templates, Direct Link, Reflection -> Clarity Moments)

- **Branch**: `feat/t152-k2-personal-ritual-builder-ui`
- **Base**: `5802dffb3645b62e308c42aa5e6b2b55e8598464` (`origin/develop`)
- **Scope**:
  - Upgraded `customRitualsLibraryEditorLogic.js` and `CustomRitualsLibraryPanelUI.js` so the visual step-block editor supports all 6 building blocks (`breath`, `silence`, `bell`, `prompt`, `grounding`, `reflection`) with step add, remove, reorder, free naming, and per-kind controls (`grounding` duration + optional guide line; `reflection` optional prompt + optional countdown timer).
  - Added 5 curated starter templates in `customRitualStarters.js` (`My Morning Ritual`, `My Deep Work Reset`, `My Emotional Reset`, `My Evening Practice`, `My Weekend Retreat`) combining `grounding` and `reflection` with existing step kinds, while keeping the 3 slim starters and 4 T134-K4 scene presets untouched.
  - Added independent EN/JA/ZH locale slice `focus-tiger/src/locales/slices/personal-ritual-builder-ui.json` (`PERSONAL_RITUAL_BUILDER_*` prefix, non-religious EN copy).
  - Added one-click `samatia://practice?start=ritual&id=<id>` direct link copy button on user ritual cards and saved editor view (aligned with T149-K1b `isSafePracticeDeepLinkCustomRitualId`), while preserving `#30-K3` `Share to social`.
  - Wired `customRitualsLibraryIdleSurface.js` with `interactiveReflection: true`, HUD reflection/grounding/pause handlers, and `onReflectionSubmit` writing non-crisis closing reflections to T146-K1 `clarityMomentsStore` via `customRitualReflectionClarityBridge.js` (100% fail-closed `isInnerMirrorCrisis` guard; skip/empty/storage error never blocks ritual completion or credit).
  - Aligned `customRitualPlaybackHud.js` button colors with `buttonStyles.js` (warm ochre gold primary / warm cream frosted glass secondary, inlined to preserve `core -> ui` gate).
- **Avoidance**: Zero overlap with in-flight `#30-K2`, `T148-K2`, `desktop/*`, `cloud/*`, `localStateKeys*`, frozen main JSONs, and `localeSliceModules.js`.
