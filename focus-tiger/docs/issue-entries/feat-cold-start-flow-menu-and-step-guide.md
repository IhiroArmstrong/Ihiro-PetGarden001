# feat: D1–D4 Flow-Oriented Secondary Menus & Shared Optional 3–5 Step Guide

- **Branch**: `feat/cold-start-flow-menu-and-step-guide`
- **Base**: `ac8afe6c8219da739fc85ee576f0b9857875db26` (`origin/develop`)
- **Date**: 2026-12-24 (Asia/Shanghai)
- **Scope**: Product Knife 1 of New User Orientation Guidance (Plan A).

## Summary of Changes

1. **Flow-oriented D1–D4 secondary menus (`coldStartGoalGate.js`, `coldStartGoalSecondaryActions.js`, `coldStartGoalOrientationWiring.js`, `ColdStartGoalCardUI.js`, `WhySamatiaDeckUI.js`)**:
   - **D1 Focus without the noise (4 items)**: `d1-full-sit` (primary, opens companion mode & duration setup), `d1-direct-sit` (25-minute direct sit), `d1-focus-space` (opens Preferences catalog for focus space settings), `d1-desktop-shortcuts` (desktop-only).
   - **D2 Reset between moments (5 equal items)**: `d2-micro-ritual`, `d2-grounding` (`__groundExerciseChoice`), `d2-transition-ritual`, `d2-five-moments`, `d2-my-practices`.
   - **D3 Go deeper into stillness (5 equal items)**: `d3-arrival`, `d3-guided-meditation`, `d3-inquiry`, `d3-daily-noticing`, `d3-zen-gifts` (`MENU_GROUP_INSPIRATION` / quote fallback).
   - **D4 A quiet place for my thoughts (desktop-only, 5 items)**: `d4-thought-drop` (primary), `d4-inner-mirror`, `d4-yin-memory`, `d4-quiet-together`, `d4-co-practice`.
   - **D5 untouched**, **Just looking around** goes straight to home with no submenu, **D7** excluded from first-run orientation card.
2. **Shared optional 3–5 step guide disclosure (`PathStepGuideDisclosure.js`)**:
   - Lightweight inline disclosure rendered inside the D1–D4 landing surface container upon entry from a D1–D4 secondary menu item.
   - Collapsed by default (`aria-expanded="false"`), never auto-opens, no backdrop/mask/spotlight/arrow tour, no Help Center detour, no `Z_INDEX.md` change.
   - Covers all 19 D1–D4 flow paths with 3 plain-language steps each; zero `UJ` IDs.
3. **Dedicated EN/ZH/JA locale slice (`cold-start-flow-menu-guide.json` + `coldStartFlowMenuCopy.js`)**:
   - Imported directly by `coldStartFlowMenuCopy.js` so `localeSliceModules.js` remains untouched for zero-conflict parallel bundling.
4. **Tests**:
   - Updated `coldStartGoalGate.test.js`, `coldStartGoalSecondaryActions.test.js`, `ColdStartGoalCardUI.test.js`, and `coldStartGoalOrientationWiring.test.js`.
   - Added `PathStepGuideDisclosure.test.js` covering D1–D4 counts/routing, desktop-only gating, D5 untouched, zero `UJ` IDs, EN/ZH/JA parity, pure JA copy, and disclosure expand/collapse/locale/mount behavior.
