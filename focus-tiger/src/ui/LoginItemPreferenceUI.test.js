/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Z, REGISTERED_Z_VALUES } from './zIndexLayers.js';
import {
  LoginItemPreferenceUI,
  canUseLoginItem,
  readLoginItemState,
  writeLoginItemState
} from './LoginItemPreferenceUI.js';

function installDocument() {
  const styles = new Map();
  const doc = {
    head: {
      appendChild(node) {
        styles.set(node.id, node);
      }
    },
    getElementById: (id) => styles.get(id) || null,
    createElement() {
      return {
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
        append(...nodes) {
          this.children.push(...nodes);
        },
        appendChild(node) {
          this.children.push(node);
        },
        contains(node) {
          return node === this || this.children.includes(node);
        },
        setAttribute() {},
        addEventListener() {},
        focus() {}
      };
    },
    addEventListener() {},
    removeEventListener() {}
  };
  const previous = globalThis.document;
  globalThis.document = doc;
  return () => {
    globalThis.document = previous;
  };
}

function mount() {
  return {
    children: [],
    appendChild(node) {
      this.children.push(node);
    }
  };
}

function fakeShell(initial = false) {
  let open = initial;
  const writes = [];
  return {
    writes,
    async getLoginItem() {
      return { supported: true, openAtLogin: open };
    },
    async setLoginItem(payload) {
      writes.push(payload);
      open = payload?.openAtLogin === true;
      return { supported: true, openAtLogin: open, saved: true };
    }
  };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

test('T138-K2 login item bridge is unavailable on Web with zero errors', async () => {
  const g = {};
  assert.equal(canUseLoginItem(g), false);
  assert.deepEqual(await readLoginItemState(g), { supported: false, openAtLogin: false });
  assert.deepEqual(await writeLoginItemState(true, g), {
    supported: false,
    openAtLogin: false,
    saved: false
  });
});

test('T138-K2 Preferences card reads live state (default OFF) and toggles via setLoginItem', async () => {
  const restore = installDocument();
  try {
    const shell = fakeShell(false);
    const ui = new LoginItemPreferenceUI(mount(), { globalObj: { desktopShell: shell } });
    ui.openPanel();
    await tick();
    assert.equal(ui.toggleInput.checked, false);
    assert.equal(ui.toggleInput.disabled, false);
    assert.equal(ui.toggleText.textContent, 'Launch Samatia at login');
    assert.match(ui.hintEl.textContent, /Three Breaths/);

    ui.toggleInput.checked = true;
    await ui._onToggleChange();
    assert.deepEqual(shell.writes, [{ openAtLogin: true }]);
    assert.equal(ui.toggleInput.checked, true);
    assert.equal(ui.statusEl.dataset.state, 'ok');

    ui.closePanel();
    assert.equal(ui.panel.hidden, true);
  } finally {
    restore();
  }
});

test('T138-K2 Preferences card shows the desktop-only note on Web', async () => {
  const restore = installDocument();
  try {
    const ui = new LoginItemPreferenceUI(mount(), { globalObj: {} });
    ui.openPanel();
    await tick();
    assert.equal(ui.toggleInput.disabled, true);
    assert.equal(ui.statusEl.dataset.state, 'unavailable');
    assert.equal(ui.statusEl.textContent, 'Available in the Samatia desktop app.');
  } finally {
    restore();
  }
});

test('T138-K2 slice carries EN / JA / ZH copy and stores no localStorage key', () => {
  const slice = JSON.parse(
    readFileSync(new URL('../locales/slices/t138-k2-login-item-tray-dot.json', import.meta.url), 'utf8')
  );
  for (const loc of ['en', 'ja', 'zh']) {
    for (const key of [
      'LOGIN_ITEM_TOGGLE_LABEL',
      'LOGIN_ITEM_TOGGLE_HINT',
      'LOGIN_ITEM_UNAVAILABLE',
      'TRAY_WEEKEND_REVIEW_TOOLTIP'
    ]) {
      assert.equal(typeof slice[loc][key], 'string');
      assert.ok(slice[loc][key].length > 0);
    }
  }
  assert.equal(slice.en.LOGIN_ITEM_TOGGLE_LABEL, 'Launch Samatia at login');
  assert.match(slice.ja.LOGIN_ITEM_TOGGLE_LABEL, /[\u3040-\u30ff\u4e00-\u9fff]/);
  const src = readFileSync(new URL('./LoginItemPreferenceUI.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /localStorage/);
  assert.match(src, /:lang\(ja\)/);
});

function loginItemPanelRule() {
  const src = readFileSync(new URL('./LoginItemPreferenceUI.js', import.meta.url), 'utf8');
  const m = src.match(/\.login-item-pref__panel \{([\s\S]*?)\n\s*\}/);
  assert.ok(m, 'login item panel CSS rule present');
  return { src, rule: m[1] };
}

test('login item detail panel sits on the reminder-panel tier, above the Preferences sheet it opens from', () => {
  const { src, rule } = loginItemPanelRule();
  assert.match(rule, /z-index: \$\{Z\.REMINDER_PANEL\};/);
  assert.doesNotMatch(rule, /z-index: \$\{Z\.GLASS_CARD\};/);
  assert.doesNotMatch(rule, /z-index:\s*\d/, 'no bare z-index literal');
  assert.doesNotMatch(rule, /!important/);
  assert.ok(REGISTERED_Z_VALUES.has(Z.REMINDER_PANEL));
  // Wide Preferences sheet is pinned at SUPPORT_MODAL + 1 (27) in WideIdleMoreMenu.
  const menu = readFileSync(new URL('./WideIdleMoreMenu.js', import.meta.url), 'utf8');
  assert.match(menu, /z-index: \$\{Z\.SUPPORT_MODAL \+ 1\};/);
  assert.ok(Z.REMINDER_PANEL > Z.SUPPORT_MODAL + 1, 'above the wide Preferences sheet');
  assert.ok(Z.REMINDER_PANEL > Z.SANCTUARY_CARD);
  assert.ok(Z.REMINDER_PANEL > Z.NARROW_SHELL, 'above the narrow idle shell');
  assert.ok(Z.REMINDER_PANEL > Z.GLASS_CARD);
  // Toasts stay above the preference card.
  assert.ok(Z.REMINDER_PANEL < Z.TOAST);
  // Same tier as the sibling Sit shortcut card opened from the same menu.
  const sit = readFileSync(new URL('./GlobalSitHotkeyPreferenceUI.js', import.meta.url), 'utf8');
  assert.match(sit, /z-index: \$\{Z\.REMINDER_PANEL\};/);
  // No inline override may pull the card back down.
  assert.doesNotMatch(src, /style\.zIndex\s*=/);
});

test('login item detail panel is viewport-fixed and keeps the Sit shortcut card geometry', () => {
  const { rule } = loginItemPanelRule();
  assert.match(rule, /position: fixed;/);
  assert.match(rule, /right: max\(16px, env\(safe-area-inset-right\)\);/);
  assert.match(rule, /bottom: max\(16px, env\(safe-area-inset-bottom\)\);/);
  assert.match(rule, /width: min\(320px, calc\(100vw - 32px\)\);/);
  assert.match(rule, /max-width: calc\(100vw - 32px\);/);
  assert.match(rule, /box-sizing: border-box;/);
  assert.match(
    rule,
    /max-height: calc\(100dvh - max\(16px, env\(safe-area-inset-bottom\)\) - 64px\);/
  );
  assert.match(rule, /overflow-y: auto;/);
});
