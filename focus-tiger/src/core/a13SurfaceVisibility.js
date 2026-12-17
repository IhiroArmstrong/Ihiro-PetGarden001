/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * A13 glass-card e2e: assert visibility from product gates, not a hard-coded
 * “this card must exist” list.
 * Custom ritual overlays are not A13 rows; occupancy stays on
 * overlaySlotContractRegistry (`MY_PRACTICES_LIBRARY` / `CUSTOM_RITUAL`).
 */

import {
  isConfideDevHarness,
  isConfideLocaleAllowed,
  resolveConfideProductMountEnabled
} from './confide/confideUserVisibilityGate.js'
import { isHomeSanctuaryNavEnabled } from './homeSanctuaryNavEnabled.js'

/**
 * @param {import('./glassCardVisualSurfaces.js').A13GlassVisualSurface | null | undefined} surface
 * @param {object} [opts]
 * @param {string} [opts.search]
 * @param {boolean} [opts.mountEnabled]
 * @param {boolean} [opts.isDesktopShell]
 * @param {string} [opts.locale]
 * @returns {boolean}
 */
export function shouldAssertA13SurfaceVisible(
  surface,
  {
    search = '',
    mountEnabled,
    isDesktopShell,
    locale = 'en'
  } = {}
) {
  const mount = resolveConfideProductMountEnabled({
    mountEnabled,
    isDesktopShell
  });
  if (!surface) return true
  if (surface.visibilityDependsOn === 'home-sanctuary-nav') {
    return isHomeSanctuaryNavEnabled()
  }
  if (surface.visibilityDependsOn !== 'confide-user-or-harness') {
    return true
  }
  if (!isConfideLocaleAllowed(locale)) return false
  return mount === true || isConfideDevHarness(search)
}
