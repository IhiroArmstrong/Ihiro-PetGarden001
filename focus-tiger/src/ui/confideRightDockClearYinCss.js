/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 2026-12-21 · Confide right dock restored (2026-10-29 centering lifted).
 * Wide >= 900: card docks to the right edge (≈390px wide, 22px inset) so the
 * centered Yin and cushion stay clear; the Confide backdrop turns transparent
 * (no dim / blur) while still covering the viewport. Injected from
 * `ConfideToYinUI#_injectStyles` so `main.js` stays untouched.
 */

import {
  CONFIDE_NARROW_MAX_PX,
  CONFIDE_WIDE_RAIL_MIN_PX
} from '../core/confideDockPlacement.js';

export const CONFIDE_RIGHT_DOCK_WIDTH_PX = 390;
export const CONFIDE_RIGHT_DOCK_INSET_PX = 22;

/**
 * @returns {string}
 */
export function confideRightDockClearYinCss() {
  const minWide = CONFIDE_NARROW_MAX_PX + 1;
  const maxStrip = CONFIDE_WIDE_RAIL_MIN_PX - 1;
  const rail = CONFIDE_WIDE_RAIL_MIN_PX;
  const sel = '.confide-to-yin[data-dock]';
  return `
      @media (min-width: ${minWide}px) and (max-width: ${maxStrip}px) {
        ${sel}[data-dock='bottom'] {
          left: 50%;
          right: auto;
          top: auto;
          bottom: max(12px, env(safe-area-inset-bottom, 0px));
          width: min(720px, calc(100vw - 24px));
          max-height: min(42vh, 380px);
          transform: translate(-50%, 10px);
        }
        ${sel}[data-dock='bottom'].is-visible {
          transform: translate(-50%, 0);
        }
      }
      @media (min-width: ${rail}px) {
        ${sel}[data-dock='right'] {
          left: auto;
          right: max(${CONFIDE_RIGHT_DOCK_INSET_PX}px, env(safe-area-inset-right, 0px));
          top: 50%;
          bottom: auto;
          width: min(${CONFIDE_RIGHT_DOCK_WIDTH_PX}px, calc(100vw - ${CONFIDE_RIGHT_DOCK_INSET_PX * 2}px));
          max-height: min(78vh, 640px) !important;
          transform: translate(12px, -50%);
        }
        ${sel}[data-dock='right'].is-visible {
          transform: translate(0, -50%);
        }
        #confide-to-yin-backdrop.ft-overlay-backdrop {
          background: transparent;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
        }
      }
  `;
}
