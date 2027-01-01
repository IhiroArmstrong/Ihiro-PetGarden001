/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// SC-02: Safari / WebKit boot must leave "Loading…" when Web Storage access throws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '../../index.html'), 'utf8');

function guardSource() {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const guard = scripts.find((s) => s.includes('memoryStorage') && s.includes('sessionStorage'));
  assert.ok(guard, 'index.html carries the inline storage guard');
  const guardAt = html.indexOf(guard);
  const mainAt = html.indexOf('src="/src/main.js"');
  assert.ok(guardAt > 0 && mainAt > guardAt, 'guard runs before the main module');
  assert.ok(!/<script[^>]*type="module"[^>]*>[^<]*memoryStorage/.test(html), 'guard is a classic script');
  return guard;
}

function throwingGetter() {
  return () => {
    const err = new Error('The operation is insecure.');
    err.name = 'SecurityError';
    throw err;
  };
}

function realStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(String(k)),
    clear: () => map.clear(),
    key: () => null,
    get length() {
      return map.size;
    }
  };
}

function run(windowDesc) {
  const window = {};
  for (const [name, desc] of Object.entries(windowDesc)) Object.defineProperty(window, name, desc);
  const ctx = { window, Object, String };
  vm.runInNewContext(guardSource(), ctx);
  return window;
}

test('SC-02: throwing localStorage / sessionStorage getters are replaced by usable memory storage', () => {
  const win = run({
    localStorage: { configurable: true, get: throwingGetter() },
    sessionStorage: { configurable: true, get: throwingGetter() }
  });
  for (const name of ['localStorage', 'sessionStorage']) {
    const store = win[name];
    assert.equal(store.getItem('missing'), null);
    store.setItem('k', 1);
    assert.equal(store.getItem('k'), '1');
    assert.equal(store.length, 1);
    assert.equal(store.key(0), 'k');
    store.removeItem('k');
    assert.equal(store.getItem('k'), null);
    store.setItem('a', 'b');
    store.clear();
    assert.equal(store.length, 0);
  }
  // The expression used by main.js boot must no longer throw.
  assert.doesNotThrow(() => (typeof win.localStorage !== 'undefined' ? win.localStorage : null));
});

test('SC-02: working storage is left untouched', () => {
  const local = realStorage();
  const session = realStorage();
  local.setItem('keep', 'yes');
  const win = run({
    localStorage: { configurable: true, value: local },
    sessionStorage: { configurable: true, value: session }
  });
  assert.equal(win.localStorage, local);
  assert.equal(win.sessionStorage, session);
  assert.equal(win.localStorage.getItem('keep'), 'yes');
});

test('SC-02: only the blocked store is replaced', () => {
  const local = realStorage();
  const win = run({
    localStorage: { configurable: true, value: local },
    sessionStorage: { configurable: true, get: throwingGetter() }
  });
  assert.equal(win.localStorage, local);
  assert.doesNotThrow(() => win.sessionStorage.getItem('x'));
});
