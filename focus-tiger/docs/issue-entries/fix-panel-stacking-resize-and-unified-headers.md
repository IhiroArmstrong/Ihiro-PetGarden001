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
