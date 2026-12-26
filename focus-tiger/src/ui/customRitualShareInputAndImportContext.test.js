/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CustomRitualsLibraryPanelUI } from './CustomRitualsLibraryPanelUI.js';
import { createCustomRitual } from '../core/customRitual/customRitualStore.js';
import { applyEntitlementPatch } from '../core/entitlement/entitlementGate.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'CustomRitualsLibraryPanelUI.js'), 'utf8');

const SHARE_URL = 'http://127.0.0.1:5193/?product=1&practiceShare=AbC1234567';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function makeEl(tag) {
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    type: '',
    value: '',
    readOnly: false,
    disabled: false,
    textContent: '',
    children: [],
    style: {},
    dataset: {},
    attributes: {},
    classList: {
      add() {},
      remove() {},
      contains() {
        return false;
      },
      toggle() {}
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    insertBefore(node) {
      this.children.unshift(node);
      return node;
    },
    replaceChildren(...nodes) {
      this.children = [...nodes];
    },
    remove() {},
    contains(node) {
      return node === this || this.children.includes(node);
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    removeEventListener() {},
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn({ type, target: this });
    },
    click() {
      this.dispatch('click');
    },
    focus() {
      this.dispatch('focus');
    },
    select() {
      this.selected = true;
    },
    scrollIntoView() {},
    getBoundingClientRect() {
      return { top: 0, left: 0, width: 0, height: 0 };
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    }
  };
  return el;
}

function installDocument() {
  const styles = new Map();
  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    documentElement: makeEl('html'),
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: (id) => styles.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {}
  };
  const origAppend = doc.head.appendChild.bind(doc.head);
  doc.head.appendChild = (node) => {
    if (node?.id) styles.set(node.id, node);
    return origAppend(node);
  };
  const previous = {
    document: globalThis.document,
    window: globalThis.window,
    navigator: globalThis.navigator
  };
  globalThis.document = doc;
  globalThis.window = {
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({})
  };
  return () => {
    globalThis.document = previous.document;
    globalThis.window = previous.window;
  };
}

function entitledStorage() {
  const storage = memoryStorage();
  applyEntitlementPatch(
    {
      lifetime: {
        active: true,
        unlockedAt: '2026-08-01T00:00:00.000Z',
        itemId: 'mock-lifetime',
        via: 'mock'
      }
    },
    { storage, notify: false, markVerified: false }
  );
  return storage;
}

function seedRitual(storage) {
  const created = createCustomRitual(
    {
      title: 'Evening pause',
      locale: 'en',
      origin: 'user',
      steps: [{ kind: 'silence', durationSec: 60 }]
    },
    storage
  );
  assert.equal(created.ok, true);
  return created.ritual;
}

test('P2-1 share link field is a wrapping readonly textarea that keeps its test id', () => {
  assert.match(src, /this\.shareUrlInput = document\.createElement\('textarea'\)/);
  assert.match(src, /this\.shareUrlInput\.readOnly = true/);
  assert.match(src, /custom-rituals-share-url/);
  assert.match(src, /custom-rituals-library-panel__share-url/);
  assert.match(src, /word-break: break-all/);
  assert.match(src, /overflow-wrap: anywhere/);
  assert.match(
    src,
    /\.custom-rituals-library-panel__share-url-row:not\(\.custom-rituals-share-preview__paste-row\) \{\s*flex-direction: column;/
  );
  assert.doesNotMatch(src, /this\.shareUrlInput = document\.createElement\('input'\)/);
});

test('P2-1 share field keeps the full practiceShare URL and stays selectable', async () => {
  const restore = installDocument();
  try {
    const storage = entitledStorage();
    const ritual = seedRitual(storage);
    const mount = makeEl('div');
    const ui = new CustomRitualsLibraryPanelUI(mount, {
      storage,
      createShare: async () => ({ ok: true, url: SHARE_URL, strippedUserAmbient: false })
    });
    ui.open();
    await ui._shareRitualById(ritual.id);
    assert.equal(ui.shareUrlInput.tagName, 'TEXTAREA');
    assert.equal(ui.shareUrlInput.readOnly, true);
    assert.equal(ui.shareUrlInput.dataset.testid, 'custom-rituals-share-url');
    assert.equal(ui.shareUrlInput.value, SHARE_URL);
    assert.match(ui.shareUrlInput.value, /practiceShare=AbC1234567/);
    assert.equal(ui.shareUrlRow.hidden, false);
    ui.shareUrlInput.click();
    assert.equal(ui.shareUrlInput.selected, true);
  } finally {
    restore();
  }
});

test('P2-2 entering Import clears Link copied and hides the share link row', async () => {
  const restore = installDocument();
  try {
    const storage = entitledStorage();
    const ritual = seedRitual(storage);
    const mount = makeEl('div');
    const ui = new CustomRitualsLibraryPanelUI(mount, {
      storage,
      createShare: async () => ({ ok: true, url: SHARE_URL, strippedUserAmbient: false })
    });
    ui.open();
    await ui._shareRitualById(ritual.id);
    ui._setShareFeedback('success', 'Link copied.');
    assert.equal(ui.shareStatusEl.hidden, false);
    assert.equal(ui.shareStatusEl.textContent, 'Link copied.');
    assert.equal(ui.shareUrlRow.hidden, false);

    ui._showShareImport();
    assert.equal(ui._view, 'preview');
    assert.equal(ui.shareStatusEl.hidden, true);
    assert.equal(ui.shareStatusEl.textContent, '');
    assert.equal(ui.shareUrlRow.hidden, true);
    assert.equal(ui.shareUrlInput.value, '');
    assert.equal(ui.shareHintEl.hidden, true);

    ui._showList();
    assert.equal(ui._view, 'list');
    assert.equal(ui.shareStatusEl.hidden, true);
    assert.equal(ui.shareUrlRow.hidden, true);

    await ui._shareRitualById(ritual.id);
    assert.equal(ui.shareUrlRow.hidden, false);
    assert.equal(ui.shareUrlInput.value, SHARE_URL);
    assert.equal(ui.shareStatusEl.hidden, false);
    assert.notEqual(ui.shareStatusEl.textContent, '');
  } finally {
    restore();
  }
});

test('P2-2 a share that finishes after Import opened does not restore share chrome', async () => {
  const restore = installDocument();
  try {
    const storage = entitledStorage();
    const ritual = seedRitual(storage);
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    const mount = makeEl('div');
    const ui = new CustomRitualsLibraryPanelUI(mount, {
      storage,
      createShare: async () => {
        await pending;
        return { ok: true, url: SHARE_URL, strippedUserAmbient: false };
      }
    });
    ui.open();
    const sharing = ui._shareRitualById(ritual.id);
    ui._showShareImport();
    release();
    await sharing;
    assert.equal(ui._view, 'preview');
    assert.equal(ui.shareUrlRow.hidden, true);
    assert.equal(ui.shareStatusEl.hidden, true);
    assert.notEqual(ui.shareStatusEl.textContent, 'Link copied.');
  } finally {
    restore();
  }
});
