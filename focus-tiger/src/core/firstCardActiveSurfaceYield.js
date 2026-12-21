/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Delayed first-run cards (Why Samatia deck, Five Moments compass, wellness)
 * must yield to any surface the user already opened. Several user-opened
 * panels were never fed into the overlay snapshot (Backup & restore,
 * email sign-in / restore, Focus Circle, Quiet together, …) and the
 * Preferences / ⋯ menu itself is not an overlay slot, so the delayed
 * auto-open fired on top of them and closeGrowthOverlayCards() closed them.
 *
 * Pure detection over injected probes so it is unit-testable without DOM.
 */

/**
 * window globals of user-openable panels that are not part of the overlay
 * snapshot's first-card blockers.
 * @type {ReadonlyArray<readonly [string, string]>}
 */
export const FIRST_CARD_UNTRACKED_PANEL_GLOBALS = Object.freeze([
  ['local-backup', '__localPracticeDataPanel'],
  ['email-journey-restore', '__emailJourneyRestorePanel'],
  ['co-practice-contract', '__coPracticeContractPanel'],
  ['focus-circle', '__focusCirclePanel'],
  ['quiet-together', '__quietTogetherPanel'],
  ['practice-study', '__practiceStudyConsentPanel'],
  ['yin-memory', '__yinPersonalMemory'],
  ['practice-marks', '__practiceMarksPanel'],
  ['practice-imprint', '__practiceImprintCard'],
  ['ambient-soundscape', '__ambientSoundscapeUI']
]);

/**
 * @param {unknown} ui
 * @returns {boolean}
 */
function probeOpen(ui) {
  if (!ui || typeof ui !== 'object') return false;
  const target = /** @type {Record<string, unknown>} */ (ui);
  for (const key of ['isOpen', 'isPanelOpen']) {
    const fn = target[key];
    if (typeof fn === 'function') {
      try {
        if (fn.call(target) === true) return true;
      } catch {
        // A probe that throws must not break cold start; treat as closed.
      }
    }
  }
  return false;
}

/**
 * @param {{
 *   globals?: Record<string, unknown> | null,
 *   notificationCenter?: unknown,
 *   secondaryMenuOpen?: boolean,
 *   bodyClasses?: { contains?: (name: string) => boolean } | null,
 *   narrowSheetOpen?: boolean
 * }} [probes]
 * @returns {string[]} ids of active user-opened surfaces (empty = none)
 */
export function collectActiveUserSurfaces(probes = {}) {
  const active = [];
  const globals = probes.globals && typeof probes.globals === 'object' ? probes.globals : {};
  for (const [id, key] of FIRST_CARD_UNTRACKED_PANEL_GLOBALS) {
    if (probeOpen(globals[key])) active.push(id);
  }
  if (probeOpen(probes.notificationCenter)) active.push('in-app-notifications');
  const classes = probes.bodyClasses;
  const classOpen =
    !!classes &&
    typeof classes.contains === 'function' &&
    (classes.contains('ft-wide-more-open') ||
      classes.contains('ft-pref-sheet-embed'));
  if (
    probes.secondaryMenuOpen === true ||
    probes.narrowSheetOpen === true ||
    classOpen
  ) {
    active.push('secondary-menu');
  }
  return active;
}

/**
 * Live probe of the running page. Safe when window/document are absent.
 * @param {(typeof globalThis) | null | undefined} [scope]
 * @param {{ getNotificationCenter?: () => unknown, isSecondaryMenuOpen?: () => boolean }} [deps]
 * @returns {boolean}
 */
export function isAnyActiveUserSurfaceOpen(scope = globalThis, deps = {}) {
  if (!scope) return false;
  const doc = /** @type {{ document?: Document }} */ (scope).document;
  let notificationCenter = null;
  try {
    notificationCenter =
      typeof deps.getNotificationCenter === 'function' ? deps.getNotificationCenter() : null;
  } catch {
    notificationCenter = null;
  }
  let secondaryMenuOpen = false;
  try {
    secondaryMenuOpen =
      typeof deps.isSecondaryMenuOpen === 'function' && deps.isSecondaryMenuOpen() === true;
  } catch {
    secondaryMenuOpen = false;
  }
  return (
    collectActiveUserSurfaces({
      globals: /** @type {Record<string, unknown>} */ (scope),
      notificationCenter,
      secondaryMenuOpen,
      bodyClasses: doc?.body?.classList ?? null,
      narrowSheetOpen:
        typeof doc?.querySelector === 'function' &&
        Boolean(doc.querySelector('.ft-narrow-idle-shell.is-sheet-open'))
    }).length > 0
  );
}
