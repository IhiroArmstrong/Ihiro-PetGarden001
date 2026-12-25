# feat: D5 Your Focus flow-oriented secondary menu and optional step guide

- **Branch**: `feat/cold-start-d5-flow-menu`
- **Base**: `39190f77ae400342bcfdb4ae2f739be63b6ba942` (`origin/develop`)
- **Date**: 2026-12-25 (Asia/Shanghai)
- **Scope**: New User Orientation Guidance (Plan A), D5 follow-up to #2579. Not marked verified; awaiting review.

## Summary of Changes

1. **D5 Your Focus secondary menu (`coldStartGoalGate.js`)** — the orientation card D5 menu (shown after >= 3 completed practices OR >= 3 practice days) now lists four flow-oriented items in plain user language, equal weight, on Web and desktop:
   - `d5-marks-and-lotus` — understand these marks and the lotus imprint (opens the journey-strip marks note).
   - `d5-seven-day-paper` — seven-day look and Practice Paper (opens the growth journey detail, then reveals the Practice Paper through the shared journey-strip item).
   - `d5-log-elsewhere` — log a sit practiced elsewhere (opens the Honesty duration choices through the shared journey-strip item).
   - `d5-five-themes` — five themes and My Practices (opens the left-column Your Focus picker if it is closed).
   - The bottom journey-strip D5 menu keeps its own four feature items from `d5JourneyMenuSsot.js`; only the shared unlock threshold is reused. `d5JourneyMenuSsot.js` is unchanged.
2. **Routing (`coldStartGoalSecondaryActions.js`, `coldStartGoalOrientationWiring.js`)** — new `your-focus` action and `openYourFocus` dependency; `openHomeYourFocusPicker` clicks the existing Your Focus summary button only when the picker is closed. The `paper` journey item now opens the growth journey detail first so the Practice Paper is visible.
3. **Optional 3–5 step guide (`PathStepGuideDisclosure.js`)** — all four D5 flows get a collapsed-by-default inline guide on their landing surface. Host lookup falls back to `data-testid` for surfaces without an id (the journey-strip marks note). No mask, spotlight, arrow tour, or `Z_INDEX.md` change.
4. **Copy** — EN / ZH / JA labels, subtitles and step texts added to `src/locales/slices/cold-start-flow-menu-guide.json` (direct import; `localeSliceModules.js` untouched). Zero UJ IDs.
5. **Help Center legacy backup** — `coldStartGoalLegacyBackup*` and `HelpCenterUI.js` untouched. The backup trial still shows the original `d5-journey-*` feature items.
6. **Tests** — updated `coldStartGoalSecondaryActions.test.js`, `d5JourneyMenuSsot.test.js`, `PathStepGuideDisclosure.test.js`, `coldStartGoalOrientationWiring.test.js`, `homeLayoutV2JourneyMenu.test.js` for the flow menu, routing, D5 step guides and the unchanged strip menu.

## Known pre-existing failure (not caused by this change)

- `coldStartGoalLegacyBackupHelpEntry.test.js` › "snapshot equals the ac8afe6c8 production definitions at backup time" already fails on base `39190f77a`: #2579 replaced the live D1–D4 menus, so the live menus no longer equal the frozen backup. The legacy backup behaviour tests themselves pass. The test file is in the legacy-backup do-not-touch list, so it was left unchanged.
