/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared SimpleSitUI singleton.
 *
 * The right-rail "Sit with Yin" card (homeLayoutV2RightWire.js) and the Confide
 * practice bridge (ConfideToYinUI.js) used to lazily create their own
 * SimpleSitUI each. Opening from the bridge, closing it, then opening from the
 * right rail (or the reverse) mounted a second overlay with the same
 * `#simple-sit-overlay` / `#simple-sit-title` ids. Both entries now go through
 * `getSharedSimpleSitUI()` so one document only ever holds one instance.
 *
 * - Keyed per document (WeakMap), so fake-DOM unit tests stay isolated.
 * - The closing-step "Leave a line with Yin" callback belongs to whichever
 *   entry opened the sit most recently (`setSharedSimpleSitLeaveLineHandler`).
 *   With no handler the overlay falls back to its own bubbling
 *   `simple-sit:leave-line-with-yin` event, exactly as a bare
 *   `createSimpleSitUI()` does.
 * - `destroy()` on the shared instance drops the registry entry, so the next
 *   open mounts one fresh overlay.
 * - SimpleSitUI.js itself is untouched, so the T138-K1 first-practice closing
 *   tip (Cmd+Ctrl+Shift+B + optional .ics) behaves as before.
 */

import { SIMPLE_SIT_LEAVE_LINE_EVENT, createSimpleSitUI } from './SimpleSitUI.js';

/** @type {WeakMap<object, { ui: any, leaveHandler: Function | null, disposed: boolean }>} */
let slots = new WeakMap();

/**
 * @param {{ document?: Document }} [options]
 * @returns {Document | null}
 */
function resolveDocument(options = {}) {
  return options.document ?? (typeof document !== 'undefined' ? document : null);
}

/**
 * Mirrors SimpleSitUI's own no-callback path for the leave-line entry.
 * @param {any} ui
 * @param {Document} doc
 * @param {object} detail
 */
function dispatchDefaultLeaveLineEvent(ui, doc, detail) {
  try {
    const win = doc.defaultView ?? (typeof window !== 'undefined' ? window : globalThis);
    const EventCtor =
      win && typeof win.CustomEvent === 'function'
        ? win.CustomEvent
        : typeof CustomEvent === 'function'
          ? CustomEvent
          : null;
    const root = ui?.getRoot?.();
    if (!EventCtor || !root || typeof root.dispatchEvent !== 'function') return;
    root.dispatchEvent(new EventCtor(SIMPLE_SIT_LEAVE_LINE_EVENT, { detail, bubbles: true }));
  } catch {
    /* no listener / no CustomEvent: stay silent */
  }
}

/**
 * Returns the one SimpleSitUI for this document, creating it on first use.
 * @param {{ document?: Document }} [options]
 * @returns {ReturnType<typeof createSimpleSitUI>}
 */
export function getSharedSimpleSitUI(options = {}) {
  const doc = resolveDocument(options);
  if (!doc) throw new Error('createSimpleSitUI requires a document');
  let slot = slots.get(doc);
  if (slot) {
    const root = slot.ui?.getRoot?.() ?? null;
    const stale =
      slot.disposed || (root && root.ownerDocument && root.ownerDocument !== doc);
    if (stale) {
      slots.delete(doc);
      slot = undefined;
    }
  }
  if (!slot) {
    /** @type {{ ui: any, leaveHandler: Function | null, disposed: boolean }} */
    const fresh = { ui: null, leaveHandler: null, disposed: false };
    const ui = createSimpleSitUI({
      document: doc,
      onLeaveLineWithYin: (detail) => {
        if (typeof fresh.leaveHandler === 'function') {
          try {
            fresh.leaveHandler(detail);
          } catch {
            /* a caller error must not break the quiet sit */
          }
          return;
        }
        dispatchDefaultLeaveLineEvent(fresh.ui, doc, detail);
      }
    });
    fresh.ui = ui;
    const originalDestroy = ui.destroy.bind(ui);
    ui.destroy = () => {
      originalDestroy();
      fresh.disposed = true;
      if (slots.get(doc) === fresh) slots.delete(doc);
    };
    slots.set(doc, fresh);
    slot = fresh;
  }
  return slot.ui;
}

/**
 * Sets the leave-line callback for the entry that is opening the shared sit.
 * Pass `null` to restore the overlay's default bubbling event.
 * @param {Function | null} handler
 * @param {{ document?: Document }} [options]
 * @returns {void}
 */
export function setSharedSimpleSitLeaveLineHandler(handler, options = {}) {
  const doc = resolveDocument(options);
  if (!doc) return;
  const slot = slots.get(doc);
  if (!slot) return;
  slot.leaveHandler = typeof handler === 'function' ? handler : null;
}

/**
 * Test helper: forget every shared instance (does not touch the DOM).
 * @returns {void}
 */
export function resetSharedSimpleSitUIForTests() {
  slots = new WeakMap();
}
