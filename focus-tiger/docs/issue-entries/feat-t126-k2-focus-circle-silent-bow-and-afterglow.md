# feat/t126-k2-focus-circle-silent-bow-and-afterglow

- **Date**: 2026-12-28
- **Epic / Tracking**: Relates to #629 (social-circle · Social & Circle)
- **Base**: `origin/develop` @ `df954ce007c575e27f0f143a1cf962df67cafc60`
- **Branch**: `feat/t126-k2-focus-circle-silent-bow-and-afterglow`
- **Brief**: `focus-tiger/docs/task-briefs/task-t126-focus-circle-living-sanctuary-ux.md` (T126-K2)

## Summary

Implements **T126-K2 (Focus Circle silent bow + afterglow)** on top of the merged T126-K1 (#2770):

1. **Silent bow (`focusCircleWitness.js`, `FocusCircleWitnessChrome.js`)**
   - Adds `sendFocusCircleSilentBow()`, which reuses the existing `witness_leave` fixed-phrase channel with the existing frozen phrase `FOCUS_CIRCLE_WITNESS_LEAVE_6` ("Kept company with the pause."). The client and cloud phrase pools are unchanged, so no cloud file is touched.
   - Sends at most once per session: repeats after success, or while a send is in flight, resolve as duplicates without a network request. A failed send does not count, so the user can quietly try again.
   - Once a bow has landed this session, `shouldOfferWitnessLeaveAfterRise()` returns false, so the bow is not mistaken for a Rise trace and the Rise leave offer is not repeated. The flag is in memory only and resets with `resetFocusCircleWitnessSessionPrompt()` at the next sit. No new storage key.
   - Adds a small, quiet bow control on the co-sit micro-seat (`#focus-circle-presence`). It is appended by the witness chrome, so `FocusCirclePresenceChrome.js` is not modified. Because the seat stays softly visible while the user sits alongside companions, the bow is reachable both while idle and while sitting. Warm paper glass `rgba(255, 252, 245, 0.62)`, `createElement` / `textContent` only. A failed send shows a calm reconnecting note.
2. **Corner glance (`FocusCircleWitnessChrome.js`)**
   - Each companion trace surfaces once in the corner and fades out after about 4 seconds (`FOCUS_CIRCLE_WITNESS_GLANCE_MS = 4000`). The same trace is not replayed on later refreshes. Respond stays one step and is available for the whole glance. Already-responded traces are still filtered by the existing responded-id logic.
   - Under `prefers-reduced-motion: reduce`, the fade-in animation and transitions are disabled.
3. **Gentle Rise echo (`FocusCircleWitnessLeaveUI.js`)**
   - The Rise leave strip now uses gentler, optional one-line echo copy (`FOCUS_CIRCLE_QUIET_ECHO_*`) and a softer glass style. It keeps the same two choices (leave / not now), with no new required step. Esc, slot and picker behavior are unchanged.
4. **Afterglow + weak-network traces (`focusCirclePeerTraces.js`, `FocusCirclePanelUI.js`)**
   - Adds an in-memory, circle-scoped cache of the last successful 24h peer traces (24h max age, no storage key). When the panel refresh fails or is rate limited, the cached traces stay visible and the status uses the calm K1 reconnecting copy, not styled as an error.
   - When the trace list is empty but a companion was here today, the traces area shows a gentle afterglow note. It reads the existing `hereTodayOthers` (live snapshot, then K1's persisted snapshot) without writing anything. `focusCircleWasHere.js` is untouched and its mark timing is unchanged.
5. **Copy**: new slice `focus-tiger/src/locales/slices/focus-circle-silent-bow-afterglow.json` (EN / ZH / JA). EN has no religious words.

## Not touched

`main.js`, `FocusCirclePresenceChrome.js`, `focusCircleWasHere.js`, `localStateKeys.js`, `localBackupStorageRegistry.js`, base `en/zh/ja.json`, `focus-tiger/cloud/`, Home Layout V2 skeleton and idle recede. No location collection and no new `localStorage` key.

## Verification

- Dual Node (v24.24.0 and v20.20.2) targeted unit tests: new `focusCircleSilentBowAfterglow.test.js` plus existing witness / peer traces / panel / K1 co-sit / guard tests, `jaCopyGuards`, `keepsakeCopyUnificationGuard`: 153/153 pass on each Node.
- `check-locale-slices` OK.
- Gates: `docs:check`, `rules:doc-check`, `queue:check`, `tasks:check`, `check:test-weakening`, `audit:b1-architecture-gate`, `copyright:header-check`, `check:z-index`, `check:z-index-literals` all OK.
- Not marked as verified by manual acceptance. Simulated click check is left for the integration pass.
