/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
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
