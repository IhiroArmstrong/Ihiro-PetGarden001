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

export const HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID =
  'ft-home-v2-responsive-zindex-r41-styles';

/**
 * @returns {string}
 */
export function homeLayoutV2ResponsiveZIndexCss() {
  return `
    /* —— Phone band: restore sprite stage + stop bottom stack collisions —— */
    body.ft-home-layout-v2.ft-home-v2-phone {
      --ft-v2-side: 0px;
      --ft-v2-pad: 12px;
      --ft-v2-top: calc(var(--ft-v2-topbar-height, 48px) + 10px);
      --ft-v2-bottom: calc(168px + env(safe-area-inset-bottom, 0px));
      --ft-v2-center-dock: 96px;
      --ft-v2-center-edge: 12px;
      --ft-v2-center-w: calc(100vw - 24px);
      --ft-v2-center-stage-h: calc(
        100vh - var(--ft-v2-top) - var(--ft-v2-bottom) - 200px
      );
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-left {
      position: fixed;
      left: 12px;
      right: 12px;
      top: calc(var(--ft-v2-top) + 44px);
      width: auto;
      max-height: min(34vh, 260px);
      overflow: auto;
      z-index: ${Z.CLUSTER};
      gap: 8px;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-skeleton-left-where {
      flex: 1 1 auto;
      min-height: 120px;
    }
    body.ft-home-layout-v2.ft-home-v2-phone
      #ft-home-v2-skeleton-left-where
      .ft-home-v2-design-card__body {
      min-height: 72px;
      flex: 1 1 auto;
      overflow-y: auto;
    }
    /* Phone: hide colliding right-rail preview stack (features remain via other entries). */
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-right {
      display: none !important;
      pointer-events: none !important;
      visibility: hidden !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-center-stage {
      position: fixed !important;
      left: 12px !important;
      right: 12px !important;
      top: calc(var(--ft-v2-top) + min(30vh, 230px) + 48px) !important;
      bottom: calc(var(--ft-v2-bottom) + 88px) !important;
      width: auto !important;
      height: auto !important;
      z-index: ${Z.LOCAL} !important;
      overflow: hidden !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #sprite-stage {
      top: calc(var(--ft-v2-top) + min(30vh, 230px) + 52px) !important;
      left: 28px !important;
      right: 28px !important;
      bottom: calc(var(--ft-v2-bottom) + 96px) !important;
      width: auto !important;
      height: auto !important;
      max-height: min(34vh, 240px) !important;
      min-width: 120px !important;
      min-height: 140px !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-begin-practice,
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-idle-greeting {
      z-index: ${Z.DOCK} !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-ctas {
      bottom: calc(92px + env(safe-area-inset-bottom, 0px)) !important;
      z-index: ${Z.DOCK} !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-journey:not([hidden]) {
      bottom: max(8px, env(safe-area-inset-bottom, 0px)) !important;
      z-index: ${Z.CLUSTER} !important;
    }
    /* Narrow topbar toggle must sit above action-bar center clock hit target. */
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

    /* —— Tablet/desktop: Presence lanterns off the left rail (5173 R-41) —— */
    body.ft-home-layout-v2.ft-home-v2-desktop .quiet-together-lanterns,
    body.ft-home-layout-v2.ft-home-v2-tablet .quiet-together-lanterns {
      left: 50% !important;
      right: auto !important;
      transform: translateX(-50%) !important;
      bottom: calc(var(--ft-v2-bottom, 88px) + 108px) !important;
      top: auto !important;
      align-items: center !important;
      max-width: min(260px, calc(var(--ft-v2-center-w, 40vw) - 16px)) !important;
      z-index: ${Z.FX} !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone .quiet-together-lanterns {
      left: 50% !important;
      transform: translateX(-50%) !important;
      bottom: calc(var(--ft-v2-bottom, 168px) + 8px) !important;
      max-width: min(240px, 70vw) !important;
      z-index: ${Z.FX} !important;
    }

    /* —— Begin Practice: keep one line on 768/900 —— */
    body.ft-home-v2-design-freeze #ft-home-begin-practice {
      white-space: nowrap !important;
      width: max(
        148px,
        calc(var(--ft-v2-center-w, 320px) * 0.359)
      ) !important;
      min-width: 148px !important;
      padding: 0 18px !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-begin-practice {
      white-space: nowrap !important;
    }

    /* —— Where title vs help/? crowding on narrow side columns —— */
    body.ft-home-v2-design-freeze #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__title,
    body.ft-home-v2-design-freeze
      #ft-home-v2-skeleton-left-today
      .ft-home-v2-design-card__title {
      padding-right: 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    body.ft-home-v2-design-freeze .ft-home-v2-design-card__title-row {
      min-width: 0;
      width: 100%;
    }

    /* —— #14: keep warm frame on face shell; sprite-stage scales Yin only —— */
    body.ft-home-v2-design-freeze .ft-home-v2-center-stage__face {
      background: linear-gradient(90deg, #D9D0BE 0%, #E7E0CF 50%, #D9D0BE 100%);
      border-radius: 20px;
      border: 1px solid rgba(139, 115, 85, 0.22);
      box-shadow:
        inset 0 1px 0 rgba(255, 252, 245, 0.5),
        0 6px 16px rgba(44, 31, 20, 0.05);
      overflow: hidden;
      box-sizing: border-box;
    }
    body.ft-home-v2-design-freeze #sprite-stage {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      border-radius: 0 !important;
    }

    /* —— #15: restore dock centering; keep above right rail —— */
    /* #15: center dock in the v2 center column WITHOUT transform —
       transform on #session-start-dock makes fixed #ft-wide-home-ctas
       use the dock as containing block (width collapses to 0). */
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

    /* —— F-134 / F-139: hide home CTAs under privacy / reflection —— */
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


    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-begin-practice {
      position: fixed !important;
      left: 50% !important;
      transform: translateX(-50%) !important;
      bottom: calc(148px + env(safe-area-inset-bottom, 0px)) !important;
      z-index: ${Z.DOCK} !important;
      white-space: nowrap !important;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-narrow-home-idle-greeting {
      position: fixed !important;
      left: 12px !important;
      right: 12px !important;
      bottom: calc(190px + env(safe-area-inset-bottom, 0px)) !important;
      text-align: center !important;
      z-index: ${Z.DOCK} !important;
    }
    /* —— Thought Drop consent: keep action row visible —— */
    body.ft-home-layout-v2 .confide-to-yin__chat-consent,
    body.ft-home-layout-v2 .confide-to-yin__memory-consent {
      display: flex;
      flex-direction: column;
      max-height: min(78vh, 640px);
      overflow: hidden;
    }
    body.ft-home-layout-v2 .confide-to-yin__chat-consent-actions,
    body.ft-home-layout-v2 .confide-to-yin__memory-consent-actions {
      flex: 0 0 auto;
      margin-top: 8px;
      padding-bottom: 4px;
    }
  `;
}

/**
 * @returns {void}
 */
export function injectHomeLayoutV2ResponsiveZIndexFix() {
  if (typeof document === 'undefined') return;
  let style = document.getElementById(HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = homeLayoutV2ResponsiveZIndexCss();
}
