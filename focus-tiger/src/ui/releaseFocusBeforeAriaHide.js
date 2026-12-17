/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Move focus out of a container before the caller sets aria-hidden="true".
 * @param {Element | null | undefined} container
 * @param {{
 *   activeElement?: Element | null,
 *   trigger?: { focus?: () => void, hidden?: boolean, getAttribute?: (name: string) => string | null } | null
 * }} [opts]
 * @returns {'trigger' | 'blur' | 'noop'}
 */
export function releaseFocusBeforeAriaHide(container, opts = {}) {
  if (!container) return 'noop';
  const active =
    opts.activeElement !== undefined
      ? opts.activeElement
      : typeof document !== 'undefined'
        ? document.activeElement
        : null;
  if (!active || typeof container.contains !== 'function' || !container.contains(active)) {
    return 'noop';
  }
  const trigger = opts.trigger;
  const canFocusTrigger =
    trigger &&
    typeof trigger.focus === 'function' &&
    trigger.hidden !== true &&
    trigger.getAttribute?.('aria-hidden') !== 'true';
  if (canFocusTrigger) {
    try {
      trigger.focus();
      return 'trigger';
    } catch {
      // fall through
    }
  }
  if (typeof active.blur === 'function') active.blur();
  return 'blur';
}
