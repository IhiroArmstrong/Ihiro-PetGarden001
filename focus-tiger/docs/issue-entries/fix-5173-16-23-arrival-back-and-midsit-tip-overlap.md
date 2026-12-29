---
ledger: 5173 #16 与 #23 Arrival 返回按钮可读性及带问题静坐中的引导遮挡
kind: progress
status: 跟进中
updated: 2026-12-29
---

# 5173 #16 / #23 · Arrival back button and mid-sit onboarding hint

- **Branch**: `fix/5173-16-23-arrival-back-and-midsit-tip-overlap`
- **Base**: `origin/develop` (`dbaa3861d0b80110fb3033fae556b3297ebf1288`)
- **Date**: 2026-12-29
- **Source**: T72 verification report (2026-12-29)

## Original manual test items

- 5173 #16: Write your own 展开后和六个活动格、老虎叠在一起
- 5173 #23: Sit with a question 坐中提示框不像标准框

## Changes

1. **#16**: In `ArrivalPracticeUI.js`, the expanded `Write your own` view placed `Back to options` directly over the dark cushion. The button now uses the shared secondary button tokens: warm cream frosted background `rgba(255, 252, 245, 0.78)`, warm brown border, ink text, blur, pill shape, and hover / focus-visible states. Existing EN/JA/ZH copy and toggle behavior are unchanged.
2. **#23**: `Sit with a question` uses its own clock, so `coldStartSteppedHintsController.js` did not recognize it through `#btn-focus`. The idle reminder hint therefore covered `End early` and the music button. The controller now removes the stepped hint strip during active question sits and running or paused simple sits. Formal sits hide unrelated hints while retaining their dedicated D1 Rise and distraction-return guidance. Hiding does not mark hints as seen or dismissed; applicable hints return after the sit.

## Verification and remaining work

Regression tests: `focus-tiger/src/ui/arrivalBackAndMidsitHint5173.test.js`.

Pending retest on the widescreen product view. Do not mark as manually verified based on this source change.
