/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { mountHealthShortcutLogPreference } from './boot-health-shortcut-log.js';

test('mountHealthShortcutLogPreference survives localStorage getter throwing SecurityError', () => {
  const prevStorageDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;

  const fakeEl = () => ({
    className: '',
    innerHTML: '',
    style: {},
    dataset: {},
    attributes: {},
    children: [],
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; }
    },
    setAttribute(k, v) { this.attributes[k] = v; },
    getAttribute(k) { return this.attributes[k] ?? null; },
    removeAttribute(k) { delete this.attributes[k]; },
    appendChild(child) { this.children.push(child); return child; },
    append(...nodes) { this.children.push(...nodes); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
    remove() {}
  });

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const err = new Error('The operation is insecure.');
      err.name = 'SecurityError';
      throw err;
    }
  });
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {}
  };
  globalThis.document = {
    createElement: () => fakeEl(),
    getElementById: () => null,
    head: fakeEl(),
    body: fakeEl(),
    addEventListener() {},
    removeEventListener() {}
  };

  try {
    const mountRoot = fakeEl();
    const ui = mountHealthShortcutLogPreference(mountRoot);
    assert.ok(ui);
    assert.equal(globalThis.window.__healthShortcutLogPreference, ui);
  } finally {
    if (prevStorageDesc) {
      Object.defineProperty(globalThis, 'localStorage', prevStorageDesc);
    } else {
      delete globalThis.localStorage;
    }
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
  }
});
