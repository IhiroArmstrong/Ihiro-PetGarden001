/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Tray "today sat" card: a failed save shows the unified gentle notice box
 * (applyNoticeBoxState error contract), a later successful save clears it back
 * to the plain On/Off status line, and no raw error text reaches the user.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { t } from '../locales/i18n.js';
import { TrayTodaySatPreferenceUI } from './TrayTodaySatPreferenceUI.js';

function makeEl(tag) {
  const classes = new Set();
  const attrs = new Map();
  return {
    tag,
    id: '',
    className: '',
    hidden: false,
    type: '',
    checked: false,
    disabled: false,
    textContent: '',
    children: [],
    style: {},
    dataset: {},
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      contains: (c) => classes.has(c)
    },
    classes,
    append(...nodes) {
      this.children.push(...nodes);
    },
    appendChild(node) {
      this.children.push(node);
    },
    contains(node) {
      return node === this || this.children.includes(node);
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    hasAttribute(k) {
      return attrs.has(k);
    },
    addEventListener() {},
    focus() {}
  };
}

function installDocument() {
  const byId = new Map();
  const doc = {
    head: {
      appendChild(node) {
        byId.set(node.id, node);
      }
    },
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => makeEl(tag),
    addEventListener() {},
    removeEventListener() {}
  };
  const previous = globalThis.document;
  globalThis.document = doc;
  return () => {
    globalThis.document = previous;
  };
}

function memoryStorage({ failWrites = false } = {}) {
  const map = new Map();
  return {
    failWrites,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) {
      if (this.failWrites) throw new Error('QuotaExceededError: raw storage failure detail');
      map.set(k, String(v));
    },
    removeItem: (k) => map.delete(k)
  };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('tray today-sat save failure uses the unified gentle notice box and clears on success', async () => {
  const restoreDoc = installDocument();
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = memoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  try {
    const mount = { children: [], appendChild(node) { this.children.push(node); } };
    const ui = new TrayTodaySatPreferenceUI(mount);
    ui.openPanel();
    await tick();

    // Initial plain state: no notice box.
    assert.equal(ui.statusEl.dataset.state, 'ok');
    assert.ok(!ui.statusEl.classList.contains('samatia-notice-box'));

    // Save fails.
    storage.failWrites = true;
    ui.toggleInput.checked = false;
    await ui._onToggleChange();
    assert.equal(ui.statusEl.dataset.state, 'save-failed');
    assert.equal(ui.statusEl.textContent, t('TRAY_TODAY_SAT_SAVE_FAILED'));
    assert.ok(ui.statusEl.classList.contains('samatia-notice-box'), 'notice box class on failure');
    assert.ok(ui.statusEl.classList.contains('samatia-notice-error'), 'error tone on failure');
    assert.equal(ui.statusEl.getAttribute('role'), 'alert');
    assert.equal(ui.statusEl.getAttribute('aria-live'), 'polite');
    assert.equal(ui.statusEl.hidden, false);
    assert.doesNotMatch(ui.statusEl.textContent, /QuotaExceededError|raw storage failure detail|Error/);

    // Locale repaint keeps the failure notice.
    ui._render();
    assert.ok(ui.statusEl.classList.contains('samatia-notice-error'));

    // Recovery: next save succeeds and the notice box is cleared.
    storage.failWrites = false;
    ui.toggleInput.checked = false;
    await ui._onToggleChange();
    assert.equal(ui.statusEl.dataset.state, 'ok');
    assert.equal(ui.statusEl.textContent, t('TRAY_TODAY_SAT_STATUS_OFF'));
    assert.ok(!ui.statusEl.classList.contains('samatia-notice-box'), 'notice box cleared after success');
    assert.ok(!ui.statusEl.classList.contains('samatia-notice-error'), 'error tone cleared after success');
    assert.equal(ui.statusEl.getAttribute('role'), 'status');
    assert.equal(ui.statusEl.hidden, false);
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else delete globalThis.localStorage;
    restoreDoc();
  }
});

test('tray today-sat status styles add no harsh red of their own', () => {
  const restoreDoc = installDocument();
  try {
    const mount = { children: [], appendChild(node) { this.children.push(node); } };
    new TrayTodaySatPreferenceUI(mount);
    const style = document.getElementById('tray-today-sat-preference-styles-v1');
    assert.ok(style);
    const statusRule = style.textContent.match(/\.tray-today-sat-pref__status \{[^}]*\}/);
    assert.ok(statusRule, 'status rule present');
    assert.doesNotMatch(statusRule[0], /red|#f00|#e00|#d00|crimson/i);
  } finally {
    restoreDoc();
  }
});
