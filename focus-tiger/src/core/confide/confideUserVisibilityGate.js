/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Confide · user-visible mount gate vs QA harness.
 *
 * Gates (independent):
 * 1. Safety copy review=ok (`isConfideSafetyCorpusOk`)
 * 2. Product mount by platform (`resolveConfideProductMountEnabled`) — Electron
 *    first pack on (PO 2026-12-12 · FIX-CONFIDE); Web `?product=1` menu/ear off.
 *    Home v2 right-rail Thought Drop card uses `canOpenConfideFromHomeLayoutV2RightRail`.
 * 3. UI locale gate (`isConfideLocaleAllowed`) — all shipped locales including 日本語
 * 4. Chrome stage must be idle (no Arrival / Focusing / overlay disturb)
 * 5. `?confide=1` QA harness — may open panel without product mount, but
 */

import { isConfideSafetyCorpusOk } from './confideCorpus.js';
import { isClientQaHarnessAllowed } from '../clientQaHarnessGate.js';
import { isDesktopShellRuntime } from '../desktopShell.js';
import { getLocale } from '../../locales/i18n.js';

/**
 * Web `?product=1` product path: no Confide mount (not a boolean flip for Electron).
 * @see resolveConfideProductMountEnabled
 */
export const CONFIDE_WEB_USER_MOUNT_ENABLED = false;

/** Audit alias: «web formal path off». */
export const CONFIDE_USER_MOUNT_ENABLED = CONFIDE_WEB_USER_MOUNT_ENABLED;

/** kb-live gate anchor: resolveConfideProductMountEnabled · Electron on · Web off */
/**
 * @param {{ mountEnabled?: boolean, isDesktopShell?: boolean }} [opts]
 * @returns {boolean}
 */
export function resolveConfideProductMountEnabled(opts = {}) {
  if (typeof opts.mountEnabled === 'boolean') {
    return opts.mountEnabled;
  }
  const isDesktop =
    typeof opts.isDesktopShell === 'boolean'
      ? opts.isDesktopShell
      : isDesktopShellRuntime();
  return isDesktop;
}

/**
 * Confide chrome is allowed for all product UI locales (PO 2026-12-15).
 * T36 kana → not-yet-open remains a send-path backstop on non-ja UI only.
 * @param {string} [locale]
 * @returns {boolean}
 */
export function isConfideLocaleAllowed(locale) {
  const code = String(locale || '').toLowerCase();
  return code === 'en' || code === 'zh' || code === 'ja';
}

/**
 * Real-user Idle ⋯ / drawer row.
 * @param {object} [opts]
 * @param {() => boolean} [opts.safetyOk]
 * @param {boolean} [opts.mountEnabled] explicit override (tests / harness census)
 * @param {boolean} [opts.isDesktopShell] override runtime desktop detection
 * @param {string} [opts.locale]
 * @returns {boolean}
 */
export function isConfideUserVisible({
  safetyOk = isConfideSafetyCorpusOk,
  mountEnabled,
  isDesktopShell,
  locale = getLocale()
} = {}) {
  const mount = resolveConfideProductMountEnabled({
    mountEnabled,
    isDesktopShell
  });
  return (
    mount === true && safetyOk() === true && isConfideLocaleAllowed(locale)
  );
}

/**
 * QA / local harness query (?confide=1). Does NOT imply user-visible ship.
 * @param {string} [search] location.search or query without ?
 * @returns {boolean}
 */
export function isConfideDevHarness(search = '') {
  const raw = String(search || '');
  const q = raw.startsWith('?') ? raw.slice(1) : raw;
  try {
    return new URLSearchParams(q).get('confide') === '1';
  } catch {
    return false;
  }
}

/**
 * Only Idle chrome — hide during Arrival / Focusing / overlay / bridge.
 * @param {string} [stage]
 * @returns {boolean}
 */
export function isConfideChromeStageAllowed(stage) {
  return stage === 'idle';
}

/**
 * Whether Confide panel may open in this session (menu or harness) + stage.
 * @param {object} [opts]
 * @param {string} [opts.search]
 * @param {string} [opts.stage]
 * @param {() => boolean} [opts.safetyOk]
 * @param {boolean} [opts.mountEnabled]
 * @param {boolean} [opts.isDesktopShell]
 * @param {boolean} [opts.companionGeneration] ignored (Plan A option 1)
 * @param {boolean} [opts.qaHarnessAllowed]
 * @param {string} [opts.locale]
 * @returns {boolean}
 */
export function canOpenConfidePanel({
  search = '',
  stage = 'idle',
  safetyOk = isConfideSafetyCorpusOk,
  mountEnabled,
  isDesktopShell,
  companionGeneration = false,
  qaHarnessAllowed = isClientQaHarnessAllowed(),
  locale = getLocale()
} = {}) {
  void companionGeneration;
  if (!isConfideChromeStageAllowed(stage)) return false;
  if (!isConfideLocaleAllowed(locale)) return false;
  const harnessAllowed =
    qaHarnessAllowed === true && isConfideDevHarness(search);
  return (
    isConfideUserVisible({
      safetyOk,
      mountEnabled,
      isDesktopShell,
      locale
    }) || harnessAllowed
  );
}

/**
 * Idle ear chrome (wide top-left / narrow ActionBar) uses the *open* gate.
 * Hidden when the panel cannot open — no dead click.
 * @param {Parameters<typeof canOpenConfidePanel>[0]} [opts]
 * @returns {boolean}
 */
export function shouldShowConfideEarChrome(opts = {}) {
  return canOpenConfidePanel(opts);
}

/**
 * Home v2 right-rail Thought Drop — visible and openable on Web `?product=1`
 * without `?confide=1`. Does not change menu row / ear mount gates.
 * @param {object} [opts]
 * @param {string} [opts.stage]
 * @param {() => boolean} [opts.safetyOk]
 * @param {string} [opts.locale]
 * @returns {boolean}
 */
export function canOpenConfideFromHomeLayoutV2RightRail({
  stage = 'idle',
  safetyOk = isConfideSafetyCorpusOk,
  locale = getLocale()
} = {}) {
  if (!isConfideChromeStageAllowed(stage)) return false;
  if (!isConfideLocaleAllowed(locale)) return false;
  return safetyOk() === true;
}

/**
 * Whether the Thought Drop row paints in home v2 right rail (not menu mount).
 * @param {object} [opts]
 * @param {() => boolean} [opts.safetyOk]
 * @param {string} [opts.locale]
 * @returns {boolean}
 */
export function isHomeLayoutV2ThoughtDropRightRowVisible({
  safetyOk = isConfideSafetyCorpusOk,
  locale = getLocale()
} = {}) {
  return (
    isConfideLocaleAllowed(locale) === true && safetyOk() === true
  );
}