# fix/panel-stacking-resize-and-unified-headers (SC-07 + SC-12 + SC-13)

## Summary
Three site-wide panel experience upgrades delivered in one zero-conflict bundle on `origin/develop` (`7ef965a8f`):

1. **SC-07 — Site-wide panel focus stack (`panelFocusStackManager.js`)**
   - Tracks all feature panels/modals/drawers via `MutationObserver` (visibility/DOM insertion) and capture-phase `pointerdown`.
   - Automatically brings the most recently opened or clicked panel to the top of the panel stack within the registered z-index band `[Z.GLASS_CARD (18) .. Z.NAV_FAN (36)]`, re-normalizing when the counter reaches ceiling so panels never cover the top bar, Voice OS command bar (`Z.VOICE_UNDO = 42`), toasts (`Z.TOAST = 40`), confirmation dialogs, or loading overlays (`Z.LOADING = 100`).
   - Mounted unconditionally in `threeBreathsQuickSessionBootstrap.js` without modifying `src/main.js`.

2. **SC-12 — Mouse edge / corner drag-resize for scrollable panels (`scrollablePanelResize.js`)**
   - Adds edge/corner hit-testing (`ns-resize` bottom edge, `nwse-resize` bottom-right corner, `nesw-resize` bottom-left corner with right-edge anchoring) and smooth pointer drag-resizing across all scrollable feature panels.
   - Clamps dimensions cleanly to `minWidth` (280px), `minHeight` (200px), and viewport bounds (`innerWidth/innerHeight - margin`) without breaking internal vertical scrolling or top header controls.
   - Mounted unconditionally in `threeBreathsQuickSessionBootstrap.js`.

3. **SC-13 — Full-site panel header audit & unified washi-wood header standard**
   - Added shared day/night `--panel-header-*` tokens and reusable `.ft-washi-panel-header` / `.ft-washi-header-btn` classes in `washi-wood-theme.css`.
   - Added Section 4 in `washi-wood-sitewide.css` unifying every audited panel header bar, top-level panel title divider, and warm frosted beige pill Back / Close buttons across day & night themes while preserving all `sitewideWashiWoodUnification.test.js` paint-only invariants.

## SC-13 Full-Site Panel Header Audit

| Panel / Surface | Root Selector | Header / Title Selector | Back / Close Controls | Before | After (Unified) |
|---|---|---|---|---|---|
| Help Center | `#help-center` | `.help-center__header` | `.help-center__back`, `.help-center__close` | Bare borderless text links, no bottom divider | Unified header bar + shoji divider + frosted pill Back/Close |
| My Personal Rituals | `#custom-rituals-library-panel` | `.custom-rituals-library-panel__header` | `.custom-rituals-library-panel__close` | Panel-specific spacing/button | Unified header bar + shoji divider + frosted pill Close |
| Notification Center | `#in-app-notification-center-panel` | `.in-app-notification-center__head` | `.in-app-notification-center__close` | Panel-specific head/button | Unified header bar + shoji divider + frosted pill Close |
| Presence Signals | `#presence-signals-panel` | `.presence-signals-panel__head` | `.presence-signals-panel__close` | No bottom divider, bespoke button | Unified header bar + shoji divider + frosted pill Close |
| In-App Feedback | `#in-app-feedback` | `.in-app-feedback__header` | `.in-app-feedback__close` | No bottom divider, bespoke button | Unified header bar + shoji divider + frosted pill Close |
| Preferences Drawer | `.ft-wide-more__menu` | `.ft-wide-more__head` | `.ft-pref-sheet-back`, `.ft-wide-more__close` | No bottom divider, bespoke buttons | Unified header bar + shoji divider + frosted pill Back/Close (CSS-only, zero JS conflict) |
| Quiet Wisdom Collection | `.qwc-collection .qwc-panel` | `.qwc-header` | internal close | No bottom divider | Unified header bar + shoji divider |
| Session Start Dock | `#session-start-dock .session-start-dock__panel` | `.session-start-dock__panel-header` | internal close | Panel-specific header | Unified header bar + shoji divider |
| Mustard Seed Seal | `#mustard-seed-seal-card` | `.mustard-seed-seal-card__head` | internal close | Panel-specific header | Unified header bar + shoji divider |
| The Quiet Circle | `#focus-circle-panel` | `> .focus-circle-panel__title` | `.focus-circle-panel__close` | No title bottom divider | Unified shoji title divider + frosted pill Close |
| Quiet Together | `#quiet-together-panel` | `> .quiet-together-panel__title` | `.quiet-together-panel__close` | No title bottom divider | Unified shoji title divider + frosted pill Close |
| Backup & Restore | `#local-practice-data-panel` | `> .local-practice-data-panel__title` | `.local-practice-data-panel__close` | No title bottom divider | Unified shoji title divider + frosted pill Close |
| Account Hub | `#email-journey-restore-panel` | `> .email-journey-restore-panel__title` | `.email-journey-restore-panel__close` | No title bottom divider | Unified shoji title divider + frosted pill Close |
| Journey Log | `#journey-log` | `> .journey-log__title` | bottom actions close | No title bottom divider | Unified shoji title divider |
| Growth Journey Detail | `#growth-journey-detail` | `> .growth-journey-detail__title` | `.growth-journey-detail__close` | No title bottom divider | Unified shoji title divider + frosted pill Close |
| Thought Drop | `#confide-to-yin-card` | `> .confide-to-yin__title` | internal close | No title bottom divider | Unified shoji title divider |
| Guided Meditation | `#guided-meditation` | `> .guided-meditation__title` | bottom/panel close | No title bottom divider | Unified shoji title divider |
| Hot Keys Overview | `#hot-keys-overview` | `> .hot-keys-overview__title` | `.hot-keys-overview__close` | Bespoke close button | Unified shoji title divider + frosted pill Close |
| Language Preference | `#language-preference-panel` | `> .language-pref__title` | `.language-pref__close` | No title bottom divider | Unified shoji title divider + frosted pill Close |
| Yin Personal Memory | `#yin-personal-memory` | `> .yin-personal-memory__title` | bottom actions close | No title bottom divider | Unified shoji title divider |
| Practice Marks | `#practice-marks-panel` | `> .practice-marks-panel__title` | `.practice-marks-panel__close` | No title bottom divider | Unified shoji title divider + frosted pill Close |
| Five Moments Compass | `#five-moments-compass` | `> .five-moments-compass__title` | bottom actions close | No title bottom divider | Unified shoji title divider |
| Art Collection | `#art-collection-panel` | `> .art-collection-panel__title` | panel close | Direct title | Unified shoji title divider |
| Digital Wallpapers | `#digital-wallpapers-card` | `> .digital-wallpapers-card__title` | panel close | No title bottom divider | Unified shoji title divider |
| Support Yin Modal | `#yin-support-modal` | `> .yin-support-modal__title` | `.yin-support-modal__close` | No title bottom divider | Unified shoji title divider + frosted pill Close |
| Yin Coin Panel | `#yin-coin-panel` | `> .yin-coin-panel__heading` | `.yin-coin-panel__btn--chrome-close` | No title bottom divider | Unified shoji title divider + frosted pill Close |
| Growth Portfolio | `.growth-portfolio__panel` | `> .growth-portfolio__title` | `.growth-portfolio__close` | No title bottom divider | Unified shoji title divider + frosted pill Close |


## PR #2988 CI fix — `test:pr-smoke` payment click contract

**Failure:** `e2e/payment-click-contract.spec.js:35` "payment click contract: Support CTAs hit themselves not the dim" — the Support · Pro CTA center hit `div#yin-support-backdrop` instead of the button.

**Root cause:** `#yin-support-backdrop` (z-index `Z.SUPPORT_DIM` = 25) and `#yin-support-modal` (z-index `Z.SUPPORT_MODAL` = 26) are siblings. When the Support modal became visible, `panelFocusStackManager` brought it to the front and wrote an inline `z-index` starting at the bottom of the panel band (`Z.GLASS_CARD` = 18, then 19 on the CTA pointerdown). That inline value replaced the authored 26 and dropped the modal card below its own dim layer (25), so the backdrop intercepted clicks on the CTAs. The same demotion could affect other modal/backdrop pairs whose dim sits inside the panel band: Journey log (dim 31 / panel 32), In-app feedback (dim 25 / panel 26), onboarding purpose (dim 26 / card 27), Sanctuary unlock (dim 26), and the narrow-only coin / practice-marks dims (31).

Reproduced locally on the merged branch with the pre-fix manager: `Support · Pro CTA: center (900,636) hit div#yin-support-backdrop instead of target`.

**Fix (`panelFocusStackManager.js`):**
- Each tracked panel gets a floor = max(panel band base, its authored z-index captured before the manager writes inline z-index, paired backdrop z-index + 1). The paired backdrop is found by id stem (`yin-support-modal` → `yin-support-backdrop`, `*-card` / `*-panel` likewise) or a sibling backdrop sharing the stem.
- Every stack update re-assigns z-index bottom → top, each panel strictly above the one below and never below its own floor, so the most recently opened or clicked panel still sits above sibling floating panels, while a modal card never sinks under its own backdrop. Backdrops stay excluded and are never promoted.
- If the top would pass the ceiling (`Z.NAV_FAN` = 36), values compress downward from the ceiling while keeping strict order, so panels still never cover toasts, the Voice OS bar, or loading overlays.
- `e2e/payment-click-contract.spec.js` is untouched.

**MutationObserver / page-load timeouts:** `scrollablePanelResize.js` has no MutationObserver (pointer listeners only) and inserts no DOM. `panelFocusStackManager.js` observes `document.body` with `subtree: true` and `attributeFilter: ['hidden','class','style','aria-hidden']`. Its callback only inspects the mutated element (or scans newly added subtrees) and writes `style.zIndex` only when a tracked panel's visibility changes or it is brought to front; a style echo of its own z-index write finds visibility unchanged and writes nothing, so there is no self-triggering loop. As a guard, the observer now requests `attributeOldValue` and skips `style` mutations whose only change is the manager's own z-index write. The 3 retried page-load timeouts are not explained by a mutation loop in these modules.
