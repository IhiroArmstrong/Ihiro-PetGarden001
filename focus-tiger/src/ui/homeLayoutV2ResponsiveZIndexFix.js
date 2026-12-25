/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home v2 responsive / z-index / R-41 follow-up overrides.
 * Kept as a dedicated stylesheet so `main.js` stays line-stable.
 * Covers: 375 phone collapse, 768 Presence overlap (R-41), Begin Practice wrap,
 * modal/dock stacking (F-134 / F-139), Thought Drop consent clip, Arrival frame (#14),
 * session-start-dock centering vs right rail (#15).
 */

import { Z } from './zIndexLayers.js';

import { mountHomeLayoutV2ZenLighting } from './homeLayoutV2ZenLighting.js';

export const HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID =
  'ft-home-v2-responsive-zindex-r41-styles';

/**
 * @returns {string}
 */
export function homeLayoutV2ResponsiveZIndexCss() {
  return `    /* —— Phone band —— */
    body.ft-home-layout-v2.ft-home-v2-phone {
      --ft-v2-side: 0px;
      --ft-v2-pad: 12px;
      --ft-v2-top: calc(var(--ft-v2-topbar-height, 48px) + 8px);
      --ft-v2-bottom: calc(156px + env(safe-area-inset-bottom, 0px));
      --ft-v2-center-dock: 88px;
      --ft-v2-center-edge: 12px;
      --ft-v2-center-w: calc(100vw - 24px);
      --ft-v2-center-stage-h: calc(100vh - var(--ft-v2-top) - var(--ft-v2-bottom));
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-left {
      position: fixed;
      left: 12px;
      right: 12px;
      top: calc(var(--ft-v2-top) + 44px);
      width: auto;
      max-height: min(28vh, 210px);
      overflow: auto;
      z-index: ${Z.CLUSTER};
      gap: 8px;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-skeleton-left-where {
      flex: 1 1 auto;
      min-height: 96px;
    }
    body.ft-home-layout-v2.ft-home-v2-phone
      #ft-home-v2-skeleton-left-where
      .ft-home-v2-design-card__body {
      min-height: 56px;
      flex: 1 1 auto;
      overflow-y: auto;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-right {
      display: none !important;
      pointer-events: none !important;
      visibility: hidden !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-center-stage {
      position: fixed !important;
      left: 16px !important;
      right: 16px !important;
      top: calc(var(--ft-v2-top) + min(26vh, 190px) + 48px) !important;
      bottom: calc(var(--ft-v2-bottom) + 130px) !important;
      width: auto !important;
      height: auto !important;
      z-index: ${Z.LOCAL} !important;
      overflow: hidden !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #sprite-stage {
      top: calc(var(--ft-v2-top) + min(26vh, 190px) + 56px) !important;
      left: 36px !important;
      right: 36px !important;
      bottom: calc(var(--ft-v2-bottom) + 170px) !important;
      width: auto !important;
      height: auto !important;
      max-height: min(24vh, 180px) !important;
      min-width: 110px !important;
      min-height: 110px !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone .ft-home-v2-center-stage__face {
      position: absolute !important;
      inset: 8px !important;
      flex: none !important;
      height: auto !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-ctas {
      bottom: calc(96px + env(safe-area-inset-bottom, 0px)) !important;
      z-index: ${Z.DOCK} !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-begin-practice {
      position: fixed !important;
      left: 50% !important;
      transform: translateX(-50%) !important;
      bottom: calc(188px + env(safe-area-inset-bottom, 0px)) !important;
      z-index: ${Z.DOCK} !important;
      white-space: nowrap !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-idle-greeting {
      position: fixed !important;
      left: 12px !important;
      right: 12px !important;
      bottom: calc(240px + env(safe-area-inset-bottom, 0px)) !important;
      text-align: center !important;
      z-index: ${Z.DOCK} !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-journey:not([hidden]) {
      bottom: max(8px, env(safe-area-inset-bottom, 0px)) !important;
      z-index: ${Z.CLUSTER} !important;
      max-height: 72px !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-skeleton-topbar,
    body.ft-home-layout-v2.ft-home-v2-phone [data-testid='ft-home-v2-topbar-expand-group'],
    body.ft-home-layout-v2.ft-home-v2-phone [data-testid='ft-home-v2-topbar-toggle'] {
      position: relative;
      z-index: ${Z.NARROW_STAGE} !important;
      pointer-events: auto !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone .ft-narrow-action-bar {
      z-index: ${Z.DRAWER_ABOVE_SHEET} !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone .ft-narrow-action-bar__center {
      pointer-events: none !important;
    }
    /* Wide idle: the caption "N are sitting quietly." sat on the same line as the
       home greeting "Whenever you are ready.". Park the global lanterns on the
       left inner edge of the stage card (inside the beige face, below the
       beside-seat figures) so the caption clears the centred greeting. */
    body.ft-home-layout-v2.ft-home-v2-desktop .quiet-together-lanterns,
    body.ft-home-layout-v2.ft-home-v2-tablet .quiet-together-lanterns {
      left: calc(
        max(var(--ft-v2-pad, 16px), env(safe-area-inset-left, 0px)) +
          var(--ft-v2-side, 232px) + 52px
      ) !important;
      right: auto !important;
      transform: none !important;
      bottom: calc(var(--ft-v2-bottom, 88px) + 108px) !important;
      top: auto !important;
      align-items: flex-start !important;
      max-width: min(260px, calc(var(--ft-v2-center-w, 40vw) - 16px)) !important;
      z-index: ${Z.FX} !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone .quiet-together-lanterns {
      left: 50% !important;
      transform: translateX(-50%) !important;
      bottom: calc(var(--ft-v2-bottom, 156px) + 8px) !important;
      max-width: min(240px, 70vw) !important;
      z-index: ${Z.FX} !important;
    }
    body.ft-home-v2-design-freeze #ft-home-begin-practice {
      white-space: nowrap !important;
      width: max(148px, calc(var(--ft-v2-center-w, 320px) * 0.359)) !important;
      min-width: 148px !important;
      padding: 0 18px !important;
    }
    body.ft-home-v2-design-freeze #ft-home-v2-skeleton-left-where {
      overflow: visible !important;
    }
    body.ft-home-v2-design-freeze #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__title-row,
    body.ft-home-v2-design-freeze #ft-home-v2-skeleton-left-today .ft-home-v2-design-card__title-row {
      flex: 0 0 auto !important;
      min-height: 1.4em !important;
      min-width: 0;
      width: 100%;
      align-items: flex-start !important;
      overflow: visible !important;
    }
    body.ft-home-v2-design-freeze #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__title {
      flex: 0 0 auto !important;
      overflow: visible !important;
      line-height: 1.4 !important;
      padding-top: 2px;
      padding-right: 96px;
      box-sizing: border-box;
      max-width: 100%;
      white-space: normal;
      word-break: break-word;
      min-height: 1.4em !important;
    }
    body.ft-home-v2-design-freeze #ft-home-v2-skeleton-left-today .ft-home-v2-design-card__title {
      flex: 0 0 auto !important;
      overflow: visible !important;
      line-height: 1.4 !important;
      min-height: 1.4em !important;
    }
    body.ft-home-v2-design-freeze.ft-home-v2-tablet #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__title {
      font-size: 0.64rem !important;
      letter-spacing: 0.04em !important;
      padding-right: 96px;
    }
    body.ft-home-v2-design-freeze.ft-home-v2-tablet #ft-home-v2-skeleton-left-where .ft-home-v2-where-head {
      top: 8px;
      right: 10px;
      gap: 4px;
      max-width: 48%;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    body.ft-home-v2-design-freeze.ft-home-v2-tablet #ft-home-v2-skeleton-left-where .ft-home-v2-where-help,
    body.ft-home-v2-design-freeze.ft-home-v2-tablet #ft-home-v2-skeleton-left-where .ft-home-v2-where-compass {
      width: 34px;
      height: 34px;
      font-size: 14px;
    }
    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-center-stage__face,
    body.ft-home-v2-design-freeze.ft-home-v2-tablet .ft-home-v2-center-stage__face {
      position: absolute !important;
      flex: none !important;
      top: calc(var(--ft-v2-center-w) * 0.032) !important;
      left: calc(var(--ft-v2-center-w) * 0.032) !important;
      right: calc(var(--ft-v2-center-w) * 0.032) !important;
      height: calc(
        var(--ft-v2-center-stage-h) * 0.794 - var(--ft-v2-center-w) * 0.032
      ) !important;
      min-height: 0 !important;
      box-sizing: border-box !important;
    }
    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-center-stage__dock,
    body.ft-home-v2-design-freeze.ft-home-v2-tablet .ft-home-v2-center-stage__dock {
      flex: 0 0 0 !important;
      min-height: 0 !important;
      height: 0 !important;
      overflow: hidden !important;
    }
    body.ft-home-v2-design-freeze #sprite-stage {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      border-radius: 0 !important;
    }
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #session-start-dock,
    body.ft-home-v2-design-freeze.ft-home-v2-tablet #session-start-dock {
      left: calc(
        var(--ft-v2-center-edge) +
          (var(--ft-v2-center-w) - min(400px, calc(var(--ft-v2-center-w) - 24px))) / 2
      ) !important;
      right: auto !important;
      transform: none !important;
      width: min(400px, calc(var(--ft-v2-center-w, 50vw) - 24px)) !important;
      max-width: calc(var(--ft-v2-center-w, 50vw) - 16px) !important;
      z-index: ${Z.DOCK} !important;
    }
    /* P1 UI polish: while the "How Shall We Sit?" three-card panel is open, widen the
       centred dock inside the v2 centre column so each card description fits without truncation. */
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #session-start-dock:has(.session-start-dock__panel:not([hidden])),
    body.ft-home-v2-design-freeze.ft-home-v2-tablet #session-start-dock:has(.session-start-dock__panel:not([hidden])) {
      left: calc(
        var(--ft-v2-center-edge) +
          (var(--ft-v2-center-w) - min(600px, calc(var(--ft-v2-center-w) - 24px))) / 2
      ) !important;
      width: min(600px, calc(var(--ft-v2-center-w, 50vw) - 24px)) !important;
    }
    body:has(#onboarding-privacy-sheet:not([hidden])) #ft-narrow-home-ctas,
    body:has(#onboarding-privacy-sheet:not([hidden])) #ft-narrow-home-begin-practice,
    body:has(#onboarding-privacy-sheet:not([hidden])) #ft-narrow-home-idle-greeting,
    body:has(#onboarding-privacy-sheet:not([hidden])) #ft-home-begin-practice,
    body:has(#onboarding-privacy-sheet:not([hidden])) #ft-home-idle-greeting,
    body:has(#tiger-reflection-moment:not([hidden])) #ft-narrow-home-ctas,
    body:has(#tiger-reflection-moment:not([hidden])) #ft-narrow-home-begin-practice,
    body:has(#tiger-reflection-moment:not([hidden])) #ft-narrow-home-idle-greeting,
    body:has(#tiger-reflection-moment:not([hidden])) #ft-home-begin-practice,
    body:has(#tiger-reflection-moment:not([hidden])) #ft-home-idle-greeting,
    body:has(#tiger-reflection-moment.is-visible) #ft-home-begin-practice,
    body:has(#tiger-reflection-moment.is-visible) #ft-home-idle-greeting {
      visibility: hidden !important;
      pointer-events: none !important;
      opacity: 0 !important;
    }
    body.ft-home-layout-v2 #onboarding-privacy-sheet {
      z-index: ${Z.NARROW_STAGE} !important;
    }
    body.ft-home-layout-v2 #tiger-reflection-moment {
      z-index: ${Z.GLASS_CARD_FRONT} !important;
    }
    /* Wide Reflection: #tiger-reflection-moment lives in #ui-overlay (z10), a
       stacking context below #session-start-dock (z16). While Reflection is
       mounted, lift the overlay above the dock so the card paints over home
       chrome, and make the wide home CTA nav (greeting + Begin Practice)
       unpainted even if its [hidden] is overridden by v2 display rules. */
    body.ft-home-layout-v2:has(#tiger-reflection-moment) #ui-overlay {
      z-index: ${Z.GLASS_CARD_FRONT} !important;
    }
    body.ft-home-layout-v2:has(#tiger-reflection-moment) #ft-wide-home-ctas,
    body.ft-home-layout-v2:has(#tiger-reflection-moment) #ft-wide-home-ctas #ft-home-begin-practice,
    body.ft-home-layout-v2:has(#tiger-reflection-moment) #ft-wide-home-ctas #ft-home-idle-greeting {
      visibility: hidden !important;
      pointer-events: none !important;
      opacity: 0 !important;
    }
    /* U1 P2 Wide duration picker: #focus-duration-picker also lives in
       #ui-overlay, which is only lifted to z 15 (Z.PANEL) while the picker is
       mounted, still below #ft-wide-home-ctas / #session-start-dock (z16). So
       the home greeting and Begin Practice paint over the semi-transparent
       picker and can take its clicks. While the picker is mounted, make the
       wide home greeting + Begin Practice unpainted, same as the Reflection
       rule above. Keeps the glass fill as designed; no z-index change.
       The picker leaves the DOM on close, so :has() stops matching and the
       home CTAs return by themselves. */
    body.ft-home-layout-v2:has(#focus-duration-picker) #ft-wide-home-ctas #ft-home-begin-practice,
    body.ft-home-layout-v2:has(#focus-duration-picker) #ft-wide-home-ctas #ft-home-idle-greeting {
      visibility: hidden !important;
      pointer-events: none !important;
      opacity: 0 !important;
    }
    /*
     * 375 phone: #email-journey-restore-panel (Sign in) is a body child at glass
     * z 18/19, while the narrow home CTAs (greeting, Begin Practice, 3 balls)
     * live inside .ft-narrow-idle-shell (z NARROW_SHELL 30). The shell's stacking
     * context paints the CTAs above the open Sign in panel and covers its
     * disclaimer / Close area. Lift the open panel above the shell, below the
     * phone top bar (NARROW_STAGE 32). !important beats the deck inline z.
     */
    body.ft-home-layout-v2.ft-home-v2-phone
      #email-journey-restore-panel:not([hidden]) {
      z-index: ${Z.NARROW_SHELL + 1} !important;
    }
    body.ft-home-layout-v2 .confide-to-yin {
      max-height: calc(100dvh - 48px) !important;
      overflow-x: hidden !important;
      overflow-y: auto !important;
    }
    body.ft-home-layout-v2 .confide-to-yin__chat-consent[hidden],
    body.ft-home-layout-v2 .confide-to-yin__memory-consent[hidden] {
      display: none !important;
    }
    /* —— TD-03 Cluster A: narrow idle chrome must not bleed over open overlays ——
     * Guided Meditation, Ground Exercise and #custom-ritual-playback live in
     * #ui-overlay (z UI_OVERLAY 10). On the phone band the v2 left column
     * (CLUSTER 12) and .ft-narrow-idle-shell (NARROW_SHELL 30, hosting Begin
     * Practice + the 3 home balls) paint above that overlay, so the idle home
     * controls showed through / intercepted clicks on those panels. Lift the
     * overlay to JOURNEY_LOG_DIM (31) — above the shell, below the phone top bar
     * (NARROW_STAGE 32) — only while one of those panels is open, and park the
     * narrow idle CTAs so they cannot intercept clicks. */
    body.ft-home-layout-v2.ft-home-v2-phone:has(#guided-meditation:not([hidden])) #ui-overlay,
    body.ft-home-layout-v2.ft-home-v2-phone:has(#ground-exercise-choice:not([hidden])) #ui-overlay,
    body.ft-home-layout-v2.ft-home-v2-phone:has(#custom-ritual-playback:not([hidden])) #ui-overlay {
      z-index: ${Z.JOURNEY_LOG_DIM} !important;
    }
    body.ft-home-layout-v2:has(#guided-meditation:not([hidden])) #ft-narrow-home-ctas,
    body.ft-home-layout-v2:has(#guided-meditation:not([hidden])) #ft-narrow-home-begin-practice,
    body.ft-home-layout-v2:has(#guided-meditation:not([hidden])) #ft-narrow-home-idle-greeting,
    body.ft-home-layout-v2:has(#ground-exercise-choice:not([hidden])) #ft-narrow-home-ctas,
    body.ft-home-layout-v2:has(#ground-exercise-choice:not([hidden])) #ft-narrow-home-begin-practice,
    body.ft-home-layout-v2:has(#ground-exercise-choice:not([hidden])) #ft-narrow-home-idle-greeting,
    body.ft-home-layout-v2:has(#custom-ritual-playback:not([hidden])) #ft-narrow-home-ctas,
    body.ft-home-layout-v2:has(#custom-ritual-playback:not([hidden])) #ft-narrow-home-begin-practice,
    body.ft-home-layout-v2:has(#custom-ritual-playback:not([hidden])) #ft-narrow-home-idle-greeting,
    body.ft-home-layout-v2:has(#email-journey-restore-panel:not([hidden])) #ft-narrow-home-ctas,
    body.ft-home-layout-v2:has(#email-journey-restore-panel:not([hidden])) #ft-narrow-home-begin-practice,
    body.ft-home-layout-v2:has(#email-journey-restore-panel:not([hidden])) #ft-narrow-home-idle-greeting,
    body.ft-home-layout-v2:has(#focus-circle-panel:not([hidden])) #ft-narrow-home-ctas,
    body.ft-home-layout-v2:has(#focus-circle-panel:not([hidden])) #ft-narrow-home-begin-practice,
    body.ft-home-layout-v2:has(#focus-circle-panel:not([hidden])) #ft-narrow-home-idle-greeting,
    body.ft-home-layout-v2:has(#guided-meditation:not([hidden])) #ft-home-v2-phone-confide-entry,
    body.ft-home-layout-v2:has(#ground-exercise-choice:not([hidden])) #ft-home-v2-phone-confide-entry,
    body.ft-home-layout-v2:has(#custom-ritual-playback:not([hidden])) #ft-home-v2-phone-confide-entry,
    body.ft-home-layout-v2:has(#email-journey-restore-panel:not([hidden])) #ft-home-v2-phone-confide-entry,
    body.ft-home-layout-v2:has(#focus-circle-panel:not([hidden])) #ft-home-v2-phone-confide-entry {
      visibility: hidden !important;
      pointer-events: none !important;
      opacity: 0 !important;
    }
    /* —— TD-03 Cluster A: Focusing Pause / Add 5 min / Rise above v2 cards ——
     * #focus-sit-adjust and #btn-focus (Rise) live in #ui-overlay (z 10); the v2
     * left column with .ft-home-v2-today-min is a body child at CLUSTER 12, so it
     * painted over them. While the sit-adjust controls are shown (Focusing), lift
     * the overlay to PANEL 15 on wide/tablet (above the columns and the top bar
     * tier CLUSTER+2) and to JOURNEY_LOG_DIM 31 on phone (above the narrow idle
     * shell 30, below the phone top bar 32). */
    body.ft-home-layout-v2:has(#focus-sit-adjust:not([hidden])) #ui-overlay {
      z-index: ${Z.PANEL} !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone:has(#focus-sit-adjust:not([hidden])) #ui-overlay,
    body.ft-home-layout-v2.ft-narrow-shell:has(#focus-sit-adjust:not([hidden])) #ui-overlay {
      z-index: ${Z.JOURNEY_LOG_DIM} !important;
    }
    /* SC-04: keep #moment-whisper ("Sitting quietly together.") below Pause / Add 5 min on wide/tablet */
    body.ft-home-layout-v2:not(.ft-home-v2-phone):not(.ft-narrow-shell):has(#focus-sit-adjust:not([hidden])) #moment-whisper {
      top: calc(var(--ft-home-v2-topbar-h, 48px) + 56px) !important;
    }
    /* SC-04: yield bottom journey strip on phone while Focusing so Rise (#btn-focus) does not stamp over it */
    body.ft-home-layout-v2.ft-home-v2-phone:has(#focus-sit-adjust:not([hidden])) #ft-home-v2-journey,
    body.ft-home-layout-v2.ft-narrow-shell:has(#focus-sit-adjust:not([hidden])) #ft-home-v2-journey {
      visibility: hidden !important;
      pointer-events: none !important;
      opacity: 0 !important;
    }
    /* Wide desktop sitting: #session-start-dock rests at bottom 36px, and the
       dock's 20px flex gap below Rise (#btn-focus) leaves Rise bottom ~5px
       under the top edge of #ft-home-v2-journey (top 839px at 1440x900).
       Lift the dock by 18px while Focusing so Rise clears the journey strip
       top by ~13px, and lift the Fullscreen companion / Float Yin row by the
       same 18px so it keeps its >= 12px clearance above Rise.
       Desktop only: phone/narrow already yield the strip (SC-04), tablet and
       idle home keep their existing offsets. */
    body.ft-home-layout-v2.ft-home-v2-desktop:not(.ft-narrow-shell):has(#focus-sit-adjust:not([hidden])) #session-start-dock {
      bottom: max(54px, calc(46px + env(safe-area-inset-bottom, 0px))) !important;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop:not(.ft-narrow-shell):has(#focus-sit-adjust:not([hidden])) .immersive-presence {
      bottom: calc(132px + env(safe-area-inset-bottom, 0px)) !important;
    }
    /* —— FIX-12: 375 narrow home CTA layout (trailing block, phone band only) ——
       1) The 3 quick balls lay icon + caption in a row inside a fixed 72/83px box,
          so captions get squeezed into slivers and spill over neighbour circles.
          Stack icon above a centred caption in an even 3-column grid.
       2) The fixed "Whenever you are ready." greeting (bottom 240px) lands inside
          the tiger stage card on the cushion. Shift Yin + cushion up so the
          greeting sits on the light background below the cushion. */
    @media (max-width: 479px) {
    /* #sprite-stage lives in #sprite-overlay (fixed, zoom 1.28) with inset 0 on
       narrow; the cushion bottom paints at ≈575px, over the greeting at 554–572px.
       Shift Yin + cushion up (22 CSS px × 1.28 ≈ 28px) so the cushion ends above
       the greeting; the stage card (bottom ≈574px) stays unchanged. */
    body.ft-home-layout-v2.ft-home-v2-phone.ft-narrow-shell #sprite-stage {
      transform: translateY(-22px) !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-idle-greeting {
      left: 16px !important;
      right: 16px !important;
      width: auto !important;
      max-width: none !important;
      margin-left: auto !important;
      margin-right: auto !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-ctas .ft-narrow-home-ctas__row {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      align-items: start !important;
      justify-items: center !important;
      column-gap: 6px !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone
      #ft-narrow-home-ctas
      .ft-narrow-home-ctas__row
      > .ft-narrow-home-ctas__btn.is-asset:not([hidden]),
    body.ft-home-layout-v2.ft-home-v2-phone
      #ft-narrow-home-ctas
      .ft-narrow-home-ctas__row
      > #ft-narrow-home-sit.ft-narrow-home-ctas__btn.is-asset:not([hidden]) {
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: flex-start !important;
      gap: 4px !important;
      width: 100% !important;
      max-width: 112px !important;
      height: auto !important;
      min-height: 0 !important;
      line-height: 1.15 !important;
      overflow: visible !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone
      #ft-narrow-home-ctas
      .ft-narrow-home-ctas__row
      > .ft-narrow-home-ctas__btn.is-asset
      > .ft-narrow-home-ctas__img {
      flex: 0 0 auto !important;
      width: 56px !important;
      height: 56px !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone
      #ft-narrow-home-ctas
      .ft-narrow-home-ctas__row
      > .ft-narrow-home-ctas__btn.is-asset
      > .ft-home-cta-caption {
      display: block !important;
      margin-top: 0 !important;
      width: 100% !important;
      max-width: 100% !important;
      text-align: center !important;
      white-space: normal !important;
      overflow-wrap: anywhere;
      line-height: 1.2 !important;
    }
    }
`;
}

/**
 * @returns {void}
 */
export function injectHomeLayoutV2ResponsiveZIndexFix() {
  if (typeof document === 'undefined') return;
  // T120-刀 2: wide zen-room day/night light layer (self-contained module).
  mountHomeLayoutV2ZenLighting();
  let style = document.getElementById(HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = homeLayoutV2ResponsiveZIndexCss();
}
