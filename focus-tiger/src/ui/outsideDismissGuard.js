/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Outside-dismiss guards for light panels (Arrival / Companion / Honesty /
 * Reminder / wide ⋯ menu).
 * Tip bubbles, help chrome, and ⋯ / drawer rows are not "blank space" —
 * clicking them must not cancel Notice/Choose, collapse Companion, or
 * swallow a menu-row click (reminder 「点了没反应」).
 */

/**
 * @param {EventTarget | null | undefined} target
 * @returns {boolean} true → ignore outside-dismiss for this event target
 */
export function shouldIgnoreOutsideDismissTarget(target) {
  const el =
    target && typeof target === 'object' && typeof target.closest === 'function'
      ? /** @type {Element} */ (target)
      : target &&
          typeof target === 'object' &&
          /** @type {{ parentElement?: Element | null }} */ (target).parentElement &&
          typeof /** @type {{ parentElement?: Element | null }} */ (target).parentElement
            .closest === 'function'
        ? /** @type {{ parentElement: Element }} */ (target).parentElement
        : null;
  if (!el) return false;
  if (el.closest('ft-onboarding-hint-bubble')) return true;
  if (el.closest('#onboarding-app-purpose')) return true;
  if (el.closest('#onboarding-privacy-sheet')) return true;
  if (el.closest('#onboarding-wellness-first')) return true;
  if (el.closest('#ground-exercise-choice')) return true;
  if (el.closest('#five-moments-compass')) return true;
  if (el.closest('#journey-log')) return true;
  if (el.closest('#practice-marks-panel')) return true;
  if (el.closest('#yin-personal-memory')) return true;
  if (el.closest('[data-testid="confide-to-yin-memory-list-link"]')) return true;
  if (el.closest('#yin-coin-panel')) return true;
  if (el.closest('#art-collection-panel')) return true;
  if (el.closest('#moment-whisper')) return true;
  if (el.closest('#awaken-invite')) return true;
  if (el.closest('#awaken-check-in')) return true;
  if (el.closest('#adaptive-next-practice')) return true;
  if (el.closest('#input-rhythm-preference')) return true;
  if (el.closest('#onboarding-hint-help')) return true;
  if (el.closest('#onboarding-hint-help-center')) return true;
  if (el.closest('#ft-narrow-help-btn')) return true;
  if (el.closest('#ft-narrow-help-center-btn')) return true;
  if (el.closest('#ft-hint-catalog-chip')) return true;
  if (el.closest('#ft-narrow-home-quickstart')) return true;
  if (el.closest('#quick-start-focus')) return true;
  // Hover tips sit on ⋯ / drawer rows; those clicks are not blank space.
  if (el.closest('#ft-wide-more-menu')) return true;
  // Hot Keys sits beside Preferences; using its controls keeps both panels open.
  if (el.closest('#hot-keys-overview')) return true;
  if (el.closest('#ft-narrow-options-drawer')) return true;
  // Reminder panel is body-fixed beside ⋯/drawer; clicks must not dismiss chrome.
  if (el.closest('#reminder-preference-panel')) return true;
  if (el.closest('#work-end-preference-panel')) return true;
  if (el.closest('#desk-start-preference-panel')) return true;
  if (el.closest('#health-shortcut-log-preference-panel')) return true;
  // 11/27 row 3: tapping the note is not blank space — keep other windows open.
  if (el.closest('#ambient-soundscape')) return true;
  if (el.closest('.ambient-soundscape__mute')) return true;
  if (el.closest('#ft-narrow-mute-btn')) return true;
  if (el.closest('[data-testid="ft-home-v2-topbar-sound"]')) return true;
  return false;
}
