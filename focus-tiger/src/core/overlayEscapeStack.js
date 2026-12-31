/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Escape dismiss stack — only the topmost registered layer closes on Esc.
 * Prevents chained closes (e.g. menu + Reflection both dismissing).
 */

/** @typedef {{ id: string, dismiss: () => void }} OverlayEscapeLayer */

/** @type {OverlayEscapeLayer[]} */
const stack = [];

let bound = false;
/** @type {Document | null} */
let boundDoc = null;

/**
 * @param {KeyboardEvent | null | undefined} event
 * @returns {boolean} true when a layer was dismissed
 */
export function dispatchOverlayEscape(event) {
  if (!event || event.key !== 'Escape') return false;
  const top = stack[stack.length - 1];
  if (!top) return false;
  event.preventDefault?.();
  event.stopImmediatePropagation?.();
  try {
    top.dismiss();
  } catch {
    const idx = stack.lastIndexOf(top);
    if (idx >= 0) stack.splice(idx, 1);
  }
  return true;
}

/**
 * One global capture listener for the product shell.
 * @returns {void}
 */
export function ensureOverlayEscapeListener() {
  if (typeof document === 'undefined') return;
  if (bound && boundDoc === document) return;
  if (bound && boundDoc) {
    boundDoc.removeEventListener?.('keydown', dispatchOverlayEscape, true);
  }
  document.addEventListener('keydown', dispatchOverlayEscape, true);
  bound = true;
  boundDoc = document;
}

/**
 * Detach the global capture listener if currently bound.
 * @returns {void}
 */
export function detachOverlayEscapeListener() {
  if (!bound) return;
  const target = boundDoc ?? (typeof document !== 'undefined' ? document : null);
  target?.removeEventListener?.('keydown', dispatchOverlayEscape, true);
  bound = false;
  boundDoc = null;
}

/**
 * @param {{ id?: string, dismiss: () => void }} layer
 * @returns {() => void} pop — call on close/dispose
 */
export function pushOverlayEscapeLayer({ id, dismiss } = /** @type {any} */ ({})) {
  if (typeof dismiss !== 'function') return () => {};
  const normalizedId = String(id || 'overlay');
  if (id != null && String(id).trim() !== '') {
    for (let i = stack.length - 1; i >= 0; i -= 1) {
      if (stack[i].id === normalizedId) stack.splice(i, 1);
    }
  }
  const layer = { id: normalizedId, dismiss };
  stack.push(layer);
  return () => {
    const idx = stack.lastIndexOf(layer);
    if (idx >= 0) stack.splice(idx, 1);
  };
}

/**
 * Test helper — clear stack and detach listener between cases.
 * @returns {void}
 */
export function resetOverlayEscapeStackForTests() {
  stack.length = 0;
  detachOverlayEscapeListener();
}

/**
 * @returns {string[]}
 */
export function peekOverlayEscapeStackIds() {
  return stack.map((layer) => layer.id);
}

/**
 * Dismiss active overlay escape layers from top to bottom, optionally keeping
 * layers whose id is in `skipIds`. Bounded so a misbehaving dismiss callback
 * can never spin.
 * @param {{ skipIds?: Iterable<string> }} [options]
 * @returns {string[]} dismissed layer ids
 */
export function dismissOverlayEscapeLayers(options = {}) {
  const skip = new Set(options?.skipIds ?? []);
  const dismissed = [];
  const tried = new Set();
  let guard = stack.length + 4;
  while (guard > 0) {
    guard -= 1;
    let target = null;
    for (let i = stack.length - 1; i >= 0; i -= 1) {
      const layer = stack[i];
      if (!skip.has(layer.id) && !tried.has(layer)) {
        target = layer;
        break;
      }
    }
    if (!target) break;
    tried.add(target);
    dismissed.push(target.id);
    try {
      target.dismiss();
    } catch {
      const idx = stack.lastIndexOf(target);
      if (idx >= 0) stack.splice(idx, 1);
    }
  }
  return dismissed;
}
