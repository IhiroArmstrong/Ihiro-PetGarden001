/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Fail a test when the app itself throws ReferenceError / TypeError.
 * Caught console.error and uncaught pageerror both count.
 * 12/8 Mac ship: enforce on wide paths only — narrow drawer walks skip final
 * assertion (see `menu-full-reachability.spec.js`).
 * Each allow-list item must say why that one error is still permitted.
 *
 * @typedef {{ id: string, pattern: RegExp, reason: string }} AppErrorAllow
 * @typedef {{ kind: 'pageerror' | 'console.error', text: string }} AppErrorHit
 */

/** @type {AppErrorAllow[]} */
export const APP_CONSOLE_ERROR_ALLOW_LIST = [
  {
    id: 'presence-signals-handlers-missing',
    pattern: /Cannot read properties of undefined \(reading 'onOpen'\)/,
    reason:
      'PresenceSignalsPanelUI.open calls this.handlers.onOpen, but the constructor never stores handlers. Separate defect from the wide sign-in pin. Not fixed in the pin TDZ change.'
  }
];

/**
 * @param {import('@playwright/test').Page} page
 * @returns {AppErrorHit[]}
 */
export function attachAppConsoleGuard(page) {
  /** @type {AppErrorHit[]} */
  const hits = [];
  page.on('pageerror', (err) => {
    const text = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    if (/ReferenceError|TypeError/.test(text)) {
      hits.push({ kind: 'pageerror', text });
    }
  });
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (/ReferenceError|TypeError/.test(text)) {
      hits.push({ kind: 'console.error', text });
    }
  });
  return hits;
}

/**
 * @param {AppErrorHit[]} hits
 * @param {AppErrorAllow[]} [allow]
 * @returns {AppErrorHit[]}
 */
export function unexpectedAppErrors(hits, allow = APP_CONSOLE_ERROR_ALLOW_LIST) {
  return hits.filter((hit) => !allow.some((item) => item.pattern.test(hit.text)));
}
