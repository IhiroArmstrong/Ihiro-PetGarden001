/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Preferences panels (SystemTts / AlwaysOnTop / WindowLayout / GlobalSitHotkey):
// save-failure status lines use the unified warm notice-box error tokens.

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SystemTtsPreferenceUI } from './SystemTtsPreferenceUI.js';
import { AlwaysOnTopPreferenceUI } from './AlwaysOnTopPreferenceUI.js';
import { WindowLayoutPreferenceUI } from './WindowLayoutPreferenceUI.js';
import { GlobalSitHotkeyPreferenceUI } from './GlobalSitHotkeyPreferenceUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(here, rel), 'utf8');

function installDocument({ withClassList = true } = {}) {
  const styles = new Map();
  const doc = {
    head: { appendChild(node) { styles.set(node.id, node); } },
    getElementById: (id) => styles.get(id) || null,
    createElement() {
      const listeners = new Map();
      const el = {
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
        _listeners: listeners,
        append(...nodes) { this.children.push(...nodes); },
        appendChild(node) { this.children.push(node); },
        contains(node) { return node === this || this.children.includes(node); },
        setAttribute() {},
        removeAttribute() {},
        addEventListener(type, fn) { listeners.set(type, fn); },
        removeEventListener() {},
        focus() {}
      };
      if (withClassList) {
        const set = new Set();
        el.classList = {
          _set: set,
          toggle(name, force) {
            const on = force === undefined ? !set.has(name) : Boolean(force);
            if (on) set.add(name); else set.delete(name);
            return on;
          },
          add(name) { set.add(name); },
          remove(name) { set.delete(name); },
          contains(name) { return set.has(name); }
        };
      }
      return el;
    },
    addEventListener() {},
    removeEventListener() {}
  };
  const previous = globalThis.document;
  globalThis.document = doc;
  return () => { globalThis.document = previous; };
}

function mountRoot() {
  return { children: [], appendChild(n) { this.children.push(n); } };
}

function hasErrorBox(el) {
  return Boolean(
    el.classList?.contains('samatia-notice-box') &&
      el.classList?.contains('samatia-notice-error')
  );
}

function withGlobals(patch, fn) {
  const saved = {};
  for (const k of Object.keys(patch)) {
    saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value: patch[k], configurable: true, writable: true });
  }
  const restore = () => {
    for (const k of Object.keys(patch)) {
      if (saved[k]) Object.defineProperty(globalThis, k, saved[k]);
      else delete globalThis[k];
    }
  };
  return Promise.resolve()
    .then(fn)
    .finally(restore);
}

function memoryStorage({ failWrites = false } = {}) {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => {
      if (failWrites) throw new Error('QuotaExceededError: storage full');
      m.set(k, String(v));
    },
    removeItem: (k) => m.delete(k)
  };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

// ---------- SystemTts ----------

test('SystemTts: save failure shows error notice-box; later successful save removes it', async () => {
  const restoreDoc = installDocument();
  try {
    let failing = true;
    const store = memoryStorage();
    const win = {
      get localStorage() { return failing ? memoryStorage({ failWrites: true }) : store; }
    };
    await withGlobals({ window: win }, () => {
      const ui = new SystemTtsPreferenceUI(mountRoot());
      assert.equal(hasErrorBox(ui.statusEl), false, 'initial plain');
      ui.toggleInput.checked = true;
      ui._onToggleChange();
      assert.equal(ui.statusEl.dataset.state, 'save-failed');
      assert.equal(hasErrorBox(ui.statusEl), true);
      failing = false;
      ui.toggleInput.checked = true;
      ui._onToggleChange();
      assert.equal(ui.statusEl.dataset.state, 'ok');
      assert.equal(hasErrorBox(ui.statusEl), false);
      assert.equal(ui.statusEl.classList.contains('samatia-notice-box'), false);
    });
  } finally {
    restoreDoc();
  }
});

// ---------- AlwaysOnTop ----------

test('AlwaysOnTop: save failure shows error notice-box; success removes it', async () => {
  const restoreDoc = installDocument();
  try {
    let failing = true;
    const desktopShell = {
      isDesktop: true,
      getAlwaysOnTop: async () => false,
      setAlwaysOnTop: async (v) => {
        if (failing) throw new Error('ipc failed: E_INTERNAL 500');
        return v;
      }
    };
    await withGlobals({ desktopShell }, async () => {
      const ui = new AlwaysOnTopPreferenceUI(mountRoot());
      assert.equal(hasErrorBox(ui.statusEl), false);
      ui.toggleInput.checked = true;
      await ui._onToggleChange();
      assert.equal(ui.statusEl.dataset.state, 'save-failed');
      assert.equal(hasErrorBox(ui.statusEl), true);
      assert.doesNotMatch(ui.statusEl.textContent, /E_INTERNAL|500|ipc failed/);
      failing = false;
      ui.toggleInput.checked = true;
      await ui._onToggleChange();
      assert.equal(ui.statusEl.dataset.state, 'ok');
      assert.equal(hasErrorBox(ui.statusEl), false);
    });
  } finally {
    restoreDoc();
  }
});

// ---------- WindowLayout ----------

test('WindowLayout: failed layout change shows error notice-box; success removes it', async () => {
  const restoreDoc = installDocument();
  try {
    let failing = true;
    const desktopShell = {
      isDesktop: true,
      getWindowLayout: async () => 'regular',
      applyWindowLayout: async (next) => {
        if (failing) throw new Error('TypeError: boom');
        return { layout: next, saved: true };
      }
    };
    await withGlobals({ desktopShell }, async () => {
      const ui = new WindowLayoutPreferenceUI(mountRoot());
      await ui._hydrate();
      assert.equal(hasErrorBox(ui.statusEl), false);
      await ui._onAction('companion');
      assert.equal(ui.statusEl.dataset.state, 'save-failed');
      assert.equal(hasErrorBox(ui.statusEl), true);
      assert.doesNotMatch(ui.statusEl.textContent, /TypeError|boom/);
      failing = false;
      await ui._onAction('companion');
      assert.equal(ui.statusEl.dataset.state, 'companion');
      assert.equal(hasErrorBox(ui.statusEl), false);
    });
  } finally {
    restoreDoc();
  }
});

// ---------- GlobalSitHotkey ----------

test('GlobalSitHotkey: no error flash before hydrate; unregistered after hydrate is error box', async () => {
  const restoreDoc = installDocument();
  try {
    const desktopShell = {
      isDesktop: true,
      getGlobalSitHotkey: async () => ({ accelerator: 'Control+Option+S', registered: false, available: true }),
      setGlobalSitHotkey: async (a) => ({ ok: true, accelerator: a, registered: true, reason: 'ok', saved: true })
    };
    await withGlobals({ desktopShell }, async () => {
      const ui = new GlobalSitHotkeyPreferenceUI(mountRoot());
      assert.equal(hasErrorBox(ui.statusEl), false, 'pre-hydrate plain');
      await ui._hydrate();
      assert.equal(ui.statusEl.dataset.state, 'fail');
      assert.equal(hasErrorBox(ui.statusEl), true);
      await ui._save('Alt+Shift+K');
      assert.equal(ui.statusEl.dataset.state, 'ok');
      assert.equal(hasErrorBox(ui.statusEl), false);
    });
  } finally {
    restoreDoc();
  }
});

test('GlobalSitHotkey: rejected shortcut shows error box, then registered clears it', async () => {
  const restoreDoc = installDocument();
  try {
    const desktopShell = {
      isDesktop: true,
      getGlobalSitHotkey: async () => ({ accelerator: 'Control+Option+S', registered: true, available: true }),
      setGlobalSitHotkey: async (a) => ({ ok: false, accelerator: a, registered: true, reason: 'control-option', saved: false })
    };
    await withGlobals({ desktopShell }, async () => {
      const ui = new GlobalSitHotkeyPreferenceUI(mountRoot());
      await ui._hydrate();
      assert.equal(hasErrorBox(ui.statusEl), false, 'registered plain');
      await ui._save('Control+Alt+S');
      assert.equal(hasErrorBox(ui.statusEl), true);
      desktopShell.setGlobalSitHotkey = async (a) => ({ ok: true, accelerator: a, registered: true, reason: 'ok', saved: true });
      await ui._save('Alt+Shift+J');
      assert.equal(hasErrorBox(ui.statusEl), false);
    });
  } finally {
    restoreDoc();
  }
});

test('GlobalSitHotkey: bridge unavailable shows error box', async () => {
  const restoreDoc = installDocument();
  try {
    await withGlobals({ desktopShell: undefined }, async () => {
      const ui = new GlobalSitHotkeyPreferenceUI(mountRoot());
      await ui._hydrate();
      assert.equal(hasErrorBox(ui.statusEl), true);
    });
  } finally {
    restoreDoc();
  }
});

// ---------- minimal DOM without classList ----------

test('minimal test DOM without classList does not throw on render', async () => {
  const restoreDoc = installDocument({ withClassList: false });
  try {
    await withGlobals({ window: undefined, desktopShell: undefined }, async () => {
      const a = new SystemTtsPreferenceUI(mountRoot());
      a.toggleInput.checked = true;
      a._onToggleChange();
      a._render();
      const b = new AlwaysOnTopPreferenceUI(mountRoot());
      b._saveFailed = true;
      b._render();
      const c = new WindowLayoutPreferenceUI(mountRoot());
      c._saveFailed = true;
      c._render();
      const d = new GlobalSitHotkeyPreferenceUI(mountRoot());
      await d._hydrate();
      d._render();
      for (const ui of [a, b, c, d]) assert.equal(ui.statusEl.classList, undefined);
    });
  } finally {
    restoreDoc();
  }
});

// ---------- no raw technical error text ----------

test('four preference panels never render raw err.message / stacks / status codes', () => {
  for (const f of [
    'SystemTtsPreferenceUI.js',
    'AlwaysOnTopPreferenceUI.js',
    'WindowLayoutPreferenceUI.js',
    'GlobalSitHotkeyPreferenceUI.js'
  ]) {
    const src = read(f);
    assert.doesNotMatch(src, /\.message\b/, f);
    assert.doesNotMatch(src, /\.stack\b/, f);
    assert.match(src, /classList\?\.toggle\?\.\('samatia-notice-error'/, f);
  }
});

void tick;
