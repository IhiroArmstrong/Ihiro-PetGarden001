/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Custom Rituals Library sorting UI: Recent (default) / Most used / Name (A–Z).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CustomRitualsLibraryPanelUI } from './CustomRitualsLibraryPanelUI.js';
import {
  CUSTOM_RITUAL_STORAGE_KEY,
  createCustomRitual,
  readCustomRitualLibrary
} from '../core/customRitual/customRitualStore.js';
import { recordCustomRitualLibraryUse } from '../core/customRitualSort.js';
import { applyEntitlementPatch } from '../core/entitlement/entitlementGate.js';
import { getLocale, setLocale, t, tInLocale } from '../locales/i18n.js';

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
    accept: '',
    files: null,
    readOnly: false,
    disabled: false,
    textContent: '',
    children: [],
    style: {},
    dataset: {},
    attributes: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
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
    focus() {},
    select() {},
    scrollIntoView() {},
    getBoundingClientRect() {
      return { top: 0, left: 0, width: 0, height: 0 };
    },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  return el;
}

function installDocument() {
  const previous = { document: globalThis.document, window: globalThis.window };
  globalThis.document = {
    head: makeEl('head'),
    body: makeEl('body'),
    documentElement: makeEl('html'),
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {}
  };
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

function paidStorage() {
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

function seed(storage, title, extra = {}) {
  const result = createCustomRitual(
    { title, locale: 'en', origin: 'user', ambientSoundId: null, steps: [{ kind: 'silence', durationSec: 60 }] },
    storage
  );
  assert.equal(result.ok, true, 'seed ' + title);
  if (Object.keys(extra).length) {
    const lib = JSON.parse(storage.getItem(CUSTOM_RITUAL_STORAGE_KEY));
    Object.assign(lib.rituals.find((r) => r.id === result.ritual.id), extra);
    storage.setItem(CUSTOM_RITUAL_STORAGE_KEY, JSON.stringify(lib));
  }
  return result.ritual;
}

function userTitles(ui) {
  return ui.listEl.children
    .map((li) => String(li.children[0].textContent))
    .filter((text) => !text.includes(t('CUSTOM_RITUALS_ORIGIN_STARTER')))
    .map((text) => text.split(' · ')[0]);
}

function choose(ui, mode) {
  ui.sortSelect.value = mode;
  ui.sortSelect.dispatch('change');
}

function seedThree(storage) {
  seed(storage, 'Zebra Calm', { updatedAt: '2026-12-20T00:00:00.000Z', useCount: 1 });
  seed(storage, 'Amber Breath', { updatedAt: '2026-12-10T00:00:00.000Z', useCount: 5 });
  seed(storage, 'Lotus Pause', {
    updatedAt: '2026-12-01T00:00:00.000Z',
    lastUsedAt: '2026-12-25T00:00:00.000Z',
    useCount: 3
  });
}

test('sort control renders with testid, aria-label and defaults to Recent', () => {
  const restore = installDocument();
  try {
    const storage = paidStorage();
    const ui = new CustomRitualsLibraryPanelUI(makeEl('div'), { storage });
    ui.open();
    seedThree(storage);
    ui._renderList();
    assert.equal(ui.sortSelect.dataset.testid, 'custom-rituals-sort');
    assert.equal(ui.sortSelect.getAttribute('aria-label'), t('CUSTOM_RITUAL_FILE_SORT_LABEL'));
    assert.equal(ui._sortMode, 'recent');
    assert.equal(ui.sortSelect.value, 'recent');
    assert.deepEqual(
      ui._sortOptions.map(({ mode }) => mode),
      ['recent', 'most_used', 'title', 'duration', 'manual']
    );
    assert.equal(ui.sortRowEl.hidden, false);
    assert.deepEqual(userTitles(ui), ['Lotus Pause', 'Zebra Calm', 'Amber Breath']);
  } finally {
    restore();
  }
});

test('switching to Most used and Name (A–Z) reorders rendered items without rewriting storage', () => {
  const restore = installDocument();
  try {
    const storage = paidStorage();
    const ui = new CustomRitualsLibraryPanelUI(makeEl('div'), { storage });
    ui.open();
    seedThree(storage);
    ui._renderList();
    const before = storage.getItem(CUSTOM_RITUAL_STORAGE_KEY);
    choose(ui, 'most_used');
    assert.equal(ui._sortMode, 'most_used');
    assert.deepEqual(userTitles(ui), ['Amber Breath', 'Lotus Pause', 'Zebra Calm']);
    choose(ui, 'title');
    assert.deepEqual(userTitles(ui), ['Amber Breath', 'Lotus Pause', 'Zebra Calm']);
    choose(ui, 'manual');
    const manual = userTitles(ui);
    assert.deepEqual([...manual].sort(), ['Amber Breath', 'Lotus Pause', 'Zebra Calm']);
    choose(ui, 'recent');
    assert.deepEqual(userTitles(ui), ['Lotus Pause', 'Zebra Calm', 'Amber Breath']);
    choose(ui, 'bogus');
    assert.equal(ui._sortMode, 'recent');
    assert.equal(storage.getItem(CUSTOM_RITUAL_STORAGE_KEY), before);
  } finally {
    restore();
  }
});

test('completed practices raise Most used via the usage recorder', () => {
  const restore = installDocument();
  try {
    const storage = paidStorage();
    const ui = new CustomRitualsLibraryPanelUI(makeEl('div'), { storage });
    ui.open();
    const zebra = seed(storage, 'Zebra Calm', { updatedAt: '2026-12-20T00:00:00.000Z' });
    seed(storage, 'Amber Breath', { updatedAt: '2026-12-10T00:00:00.000Z' });
    recordCustomRitualLibraryUse(zebra.id, storage, new Date('2026-12-21T00:00:00.000Z'));
    recordCustomRitualLibraryUse(zebra.id, storage, new Date('2026-12-22T00:00:00.000Z'));
    ui._renderList();
    choose(ui, 'most_used');
    assert.deepEqual(userTitles(ui), ['Zebra Calm', 'Amber Breath']);
    choose(ui, 'recent');
    assert.deepEqual(userTitles(ui), ['Zebra Calm', 'Amber Breath']);
    assert.equal(readCustomRitualLibrary(storage).rituals.find((r) => r.id === zebra.id).useCount, 2);
  } finally {
    restore();
  }
});

test('sort labels resolve in EN / ZH / JA and refresh on locale change', () => {
  const slice = JSON.parse(
    readFileSync(new URL('../locales/slices/custom-rituals-library-sorting.json', import.meta.url), 'utf8')
  );
  for (const locale of ['en', 'zh', 'ja']) {
    for (const key of [
      'CUSTOM_RITUALS_LIBRARY_SORT_RECENT',
      'CUSTOM_RITUALS_LIBRARY_SORT_MOST_USED',
      'CUSTOM_RITUALS_LIBRARY_SORT_NAME'
    ]) {
      assert.equal(typeof slice[locale][key], 'string');
      assert.equal(tInLocale(locale, key), slice[locale][key], locale + ' ' + key);
    }
  }
  assert.equal(slice.en.CUSTOM_RITUALS_LIBRARY_SORT_MOST_USED, 'Most used');
  assert.doesNotMatch(slice.en.CUSTOM_RITUALS_LIBRARY_SORT_NAME, /zen|buddh|meditat/i);

  const restore = installDocument();
  const previous = getLocale();
  try {
    const storage = paidStorage();
    const ui = new CustomRitualsLibraryPanelUI(makeEl('div'), { storage });
    ui.open();
    // zh stays a draft locale (setLocale refuses it), so only ja / en switch live.
    for (const locale of ['ja', 'en']) {
      setLocale(locale);
      ui._refreshTexts();
      const labels = Object.fromEntries(ui._sortOptions.map(({ mode, opt }) => [mode, opt.textContent]));
      assert.equal(labels.recent, slice[locale].CUSTOM_RITUALS_LIBRARY_SORT_RECENT);
      assert.equal(labels.most_used, slice[locale].CUSTOM_RITUALS_LIBRARY_SORT_MOST_USED);
      assert.equal(labels.title, slice[locale].CUSTOM_RITUALS_LIBRARY_SORT_NAME);
      assert.equal(ui.sortSelect.getAttribute('aria-label'), t('CUSTOM_RITUAL_FILE_SORT_LABEL'));
    }
  } finally {
    setLocale(previous);
    restore();
  }
});
