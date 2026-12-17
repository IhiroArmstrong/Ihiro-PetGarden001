/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * F-151 · Thoughts & Notes (on-device growth journal) delete confirm choreography.
 * First click enters confirm; Cancel exits; Confirm runs clear. Auto-save untouched.
 */

/**
 * @typedef {{ pending: boolean }} PrivacyJournalClearConfirmState
 */

/**
 * @param {'request' | 'confirm' | 'cancel'} action
 * @param {PrivacyJournalClearConfirmState} [state]
 * @param {{ clearEntries?: () => void | Promise<void> }} [hooks]
 * @returns {Promise<PrivacyJournalClearConfirmState>}
 */
export async function stepPrivacyJournalClearConfirm(
  action,
  state = { pending: false },
  hooks = {}
) {
  if (action === 'request') {
    return { pending: true };
  }
  if (action === 'cancel') {
    return { pending: false };
  }
  if (action === 'confirm') {
    if (typeof hooks.clearEntries === 'function') {
      await hooks.clearEntries();
    }
    return { pending: false };
  }
  return { pending: Boolean(state?.pending) };
}
