/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Queue #16 UI wiring: single-practice .samatia-practice.json export / import
 * and list sort (manual / recent / title / duration) in the custom rituals
 * library panel. Also guards #2708 (free paste-import gate) and #2713
 * (share to circle) against regression.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CustomRitualsLibraryPanelUI,
  customRitualFileImportErrorKey
} from './CustomRitualsLibraryPanelUI.js';
import {
  CUSTOM_RITUAL_FILE_ERROR,
  MAX_SINGLE_RITUAL_FILE_BYTES,
  parseSingleCustomRitualFile,
  serializeSingleCustomRitualFile,
  sortCustomRituals
} from '../core/customRitual/customRitualFileIoAndSort.js';
import {
  createCustomRitual,
  readCustomRitualLibrary
} from '../core/customRitual/customRitualStore.js';
import { applyEntitlementPatch } from '../core/entitlement/entitlementGate.js';
import { hasCustomRitualAccess } from '../core/customRitual/customRitualAccess.js';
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
  assert.equal(hasCustomRitualAccess({ storage }), true);
  return storage;
}

function freeStorage() {
  const storage = memoryStorage();
  assert.equal(hasCustomRitualAccess({ storage }), false);
  return storage;
}

function silence(durationSec) {
  return { kind: 'silence', durationSec };
}

function seedUserRitual(storage, title, steps, extra = {}) {
  const result = createCustomRitual(
    { title, locale: 'en', origin: 'user', ambientSoundId: null, steps, ...extra },
    storage
  );
  assert.equal(result.ok, true, 'seed ritual ' + title);
  return result.ritual;
}

function mountPanel(storage, handlers = {}) {
  const downloads = [];
  const ui = new CustomRitualsLibraryPanelUI(makeEl('div'), {
    storage,
    downloadPracticeFile: (file) => downloads.push(file),
    ...handlers
  });
  ui.open();
  return { ui, downloads };
}

function listTitles(ui) {
  return ui.listEl.children.map((li) => String(li.children[0].textContent).split(' · ')[0]);
}

function findByTestId(node, testId) {
  if (node?.dataset?.testid === testId) return node;
  for (const child of node?.children ?? []) {
    const hit = findByTestId(child, testId);
    if (hit) return hit;
  }
  return null;
}

function practiceFile(ritual) {
  const serialized = serializeSingleCustomRitualFile(ritual);
  assert.equal(serialized.ok, true);
  return serialized;
}

function fakeFile(text, { size, fail = false } = {}) {
  return {
    size: size ?? new TextEncoder().encode(String(text)).byteLength,
    text: async () => {
      if (fail) throw new Error('NotReadableError: /Users/secret/path');
      return text;
    }
  };
}

async function withLocale(locale, fn) {
  const previous = getLocale();
  setLocale(locale);
  try {
    await fn();
  } finally {
    setLocale(previous);
  }
}

test('export: row button downloads <slug>.samatia-practice.json that round-trips', async () => {
  const restore = installDocument();
  try {
    const storage = paidStorage();
    const { ui } = mountPanel(storage);
    const ritual = seedUserRitual(storage, 'Evening Calm', [silence(300)]);
    ui._renderList();
    const downloads = [];
    ui._downloadPracticeFile = (file) => downloads.push(file);
    const btn = findByTestId(ui.listEl, 'custom-rituals-export-file-' + ritual.id);
    assert.ok(btn, 'export button on the user practice row');
    assert.equal(btn.textContent, t('CUSTOM_RITUAL_FILE_EXPORT'));
    btn.click();
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].filename, 'Evening-Calm.samatia-practice.json');
    const parsed = parseSingleCustomRitualFile(downloads[0].json);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.ritual.title, 'Evening Calm');
    assert.deepEqual(parsed.ritual.steps, [silence(300)]);
    const envelope = JSON.parse(downloads[0].json);
    assert.equal(envelope.kind, 'samatia-custom-practice-file');
    assert.equal(envelope.ritual.id, undefined, 'local id never exported');
    assert.equal(ui.fileIoStatusEl.hidden, false);
    assert.equal(ui.fileIoStatusEl.textContent, t('CUSTOM_RITUAL_FILE_EXPORT_OK'));
  } finally {
    restore();
  }
});

test('export: starter rows have no export button; download failure shows gentle copy', () => {
  const restore = installDocument();
  try {
    const storage = paidStorage();
    const { ui } = mountPanel(storage);
    const library = readCustomRitualLibrary(storage);
    for (const starter of library.rituals.filter((r) => r.origin === 'starter')) {
      assert.equal(findByTestId(ui.listEl, 'custom-rituals-export-file-' + starter.id), null);
    }
    const ritual = seedUserRitual(storage, 'Quiet', [silence(60)]);
    ui._downloadPracticeFile = () => {
      throw new Error('EACCES /tmp/secret');
    };
    const result = ui._exportRitualFile(ritual.id);
    assert.equal(result.ok, false);
    assert.equal(ui.fileIoStatusEl.textContent, t('CUSTOM_RITUAL_FILE_EXPORT_FAILED'));
    assert.doesNotMatch(ui.fileIoStatusEl.textContent, /EACCES|secret/);
  } finally {
    restore();
  }
});

test('import: valid file is written to the library and the list refreshes', async () => {
  const restore = installDocument();
  try {
    const storage = paidStorage();
    const { ui } = mountPanel(storage);
    const before = readCustomRitualLibrary(storage).rituals.length;
    const file = practiceFile({ title: 'Morning Breath', locale: 'en', steps: [
      { kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 6, waitSec: 0, rounds: 5 }
    ] });
    ui.importFileInput.files = [fakeFile(file.json)];
    ui.importFileInput.dispatch('change');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const after = readCustomRitualLibrary(storage).rituals;
    assert.equal(after.length, before + 1);
    const added = after.find((r) => r.title === 'Morning Breath');
    assert.ok(added);
    assert.equal(added.origin, 'user');
    assert.ok(listTitles(ui).includes('Morning Breath'), 'list re-rendered');
    assert.equal(ui.fileIoStatusEl.textContent, t('CUSTOM_RITUAL_FILE_IMPORT_OK'));
    assert.equal(ui.fileIoStatusEl.dataset.fileIoState, 'ok');
    assert.equal(ui.importFileBtn.textContent, t('CUSTOM_RITUAL_FILE_IMPORT'));
    assert.match(ui.importFileInput.accept, /\.samatia-practice\.json/);
    assert.equal(ui.importFileInput.hidden, true);
  } finally {
    restore();
  }
});

const BAD_CASES = [
  ['malformed JSON', () => fakeFile('{ not json'), 'CUSTOM_RITUAL_FILE_ERR_INVALID'],
  ['wrong kind', () => fakeFile(JSON.stringify({ kind: 'other', schemaVersion: 1, ritual: {} })), 'CUSTOM_RITUAL_FILE_ERR_INVALID'],
  ['wrong schema', () => fakeFile(JSON.stringify({ kind: 'samatia-custom-practice-file', schemaVersion: 99, ritual: { title: 'x', steps: [silence(5)] } })), 'CUSTOM_RITUAL_FILE_ERR_INVALID'],
  ['empty steps', () => fakeFile(JSON.stringify({ kind: 'samatia-custom-practice-file', schemaVersion: 1, ritual: { schemaVersion: 1, title: 'x', steps: [] } })), 'CUSTOM_RITUAL_FILE_ERR_EMPTY_STEPS'],
  ['oversized by size', () => fakeFile('{}', { size: MAX_SINGLE_RITUAL_FILE_BYTES + 1 }), 'CUSTOM_RITUAL_FILE_ERR_TOO_LARGE'],
  ['oversized by bytes', () => fakeFile(' '.repeat(MAX_SINGLE_RITUAL_FILE_BYTES + 10) + '{}'), 'CUSTOM_RITUAL_FILE_ERR_TOO_LARGE'],
  ['embedded audio', () => fakeFile(JSON.stringify({ kind: 'samatia-custom-practice-file', schemaVersion: 1, ritual: { schemaVersion: 1, title: 'x', steps: [silence(5)], audioData: 'AAAA' } })), 'CUSTOM_RITUAL_FILE_ERR_AUDIO'],
  ['unreadable', () => fakeFile('', { fail: true }), 'CUSTOM_RITUAL_FILE_ERR_READ'],
  ['missing text()', () => ({ size: 2 }), 'CUSTOM_RITUAL_FILE_ERR_READ']
];

for (const locale of ['en', 'zh', 'ja']) {
  for (const [label, make, key] of BAD_CASES) {
    test('import error (' + locale + '): ' + label + ' shows gentle localized copy, no raw error', async () => {
      const restore = installDocument();
      try {
        await withLocale(locale, async () => {
          const storage = paidStorage();
          const { ui } = mountPanel(storage);
          const before = JSON.stringify(readCustomRitualLibrary(storage));
          const result = await ui._importPracticeFile(make());
          assert.equal(result.ok, false);
          assert.equal(result.errorKey, key);
          const shown = ui.fileIoStatusEl.textContent;
          // zh is a draft locale at runtime (UI stays en/ja), so check its copy in the merged dictionary.
          assert.equal(shown, locale === 'zh' ? t(key) : tInLocale(locale, key));
          const localized = tInLocale(locale, key);
          assert.notEqual(localized, key, 'copy resolved, not the raw key');
          if (locale !== 'en') assert.notEqual(localized, tInLocale('en', key), locale + ' copy differs from en');
          if (locale === 'zh') assert.match(localized, /[一-鿿]/);
          if (locale === 'ja') assert.match(localized, /[぀-ヿ一-鿿]/);
          assert.equal(ui.fileIoStatusEl.dataset.fileIoState, 'error');
          assert.doesNotMatch(shown, /NotReadableError|secret|SyntaxError|JSON|undefined|errorCode/);
          assert.equal(JSON.stringify(readCustomRitualLibrary(storage)), before, 'library untouched');
        });
      } finally {
        restore();
      }
    });
  }
}

test('every parseSingleCustomRitualFile error code maps to a localized key', () => {
  const slice = JSON.parse(
    readFileSync(new URL('../locales/slices/custom-ritual-file-io-and-sort.json', import.meta.url), 'utf8')
  );
  for (const code of Object.values(CUSTOM_RITUAL_FILE_ERROR)) {
    const key = customRitualFileImportErrorKey(code);
    for (const locale of ['en', 'zh', 'ja']) {
      assert.equal(typeof slice[locale][key], 'string', locale + ' ' + key + ' for ' + code);
    }
  }
  assert.equal(customRitualFileImportErrorKey('something_new'), 'CUSTOM_RITUAL_FILE_ERR_INVALID');
});

test('import: full library reports the gentle limit notice', async () => {
  const restore = installDocument();
  try {
    const storage = paidStorage();
    const { ui } = mountPanel(storage);
    let count = readCustomRitualLibrary(storage).rituals.length;
    while (count < 50) {
      seedUserRitual(storage, 'P' + count, [silence(10)]);
      count += 1;
    }
    const file = practiceFile({ title: 'One more', steps: [silence(10)] });
    const result = await ui._importPracticeFile(fakeFile(file.json));
    assert.equal(result.ok, false);
    assert.equal(result.errorKey, 'CUSTOM_RITUAL_FILE_ERR_LIBRARY_LIMIT');
    assert.equal(ui.fileIoStatusEl.textContent, t('CUSTOM_RITUAL_FILE_ERR_LIBRARY_LIMIT'));
  } finally {
    restore();
  }
});

test('import: free user is gated like New (no write)', async () => {
  const restore = installDocument();
  try {
    const storage = freeStorage();
    const { ui } = mountPanel(storage);
    const before = JSON.stringify(readCustomRitualLibrary(storage));
    let clicked = 0;
    ui.importFileInput.click = () => {
      clicked += 1;
    };
    ui.importFileBtn.click();
    assert.equal(clicked, 0, 'picker not opened for a free user');
    const file = practiceFile({ title: 'Blocked', steps: [silence(10)] });
    const result = await ui._importPracticeFile(fakeFile(file.json));
    assert.equal(result.ok, false);
    assert.equal(JSON.stringify(readCustomRitualLibrary(storage)), before);
  } finally {
    restore();
  }
});

test('sort: all four modes reorder the rendered list via sortCustomRituals', () => {
  const restore = installDocument();
  try {
    const storage = paidStorage();
    const { ui } = mountPanel(storage);
    seedUserRitual(storage, 'beta sit', [silence(600)]);
    seedUserRitual(storage, 'Alpha sit', [silence(60)]);
    seedUserRitual(storage, 'Gamma sit', [silence(300)]);
    ui._renderList();
    const stored = readCustomRitualLibrary(storage).rituals;
    const expected = (mode) =>
      sortCustomRituals(stored, mode).map((r) => r.title);
    assert.deepEqual(listTitles(ui), expected('recent'), 'default sort is Recent');
    for (const mode of ['recent', 'title', 'duration', 'manual']) {
      ui.sortSelect.value = mode;
      ui.sortSelect.dispatch('change');
      assert.equal(ui._sortMode, mode);
      assert.deepEqual(listTitles(ui), expected(mode), 'mode ' + mode);
    }
    const titles = listTitles(ui);
    ui._setSortMode('title');
    const byTitle = listTitles(ui);
    assert.ok(byTitle.indexOf('Alpha sit') < byTitle.indexOf('beta sit'));
    assert.ok(byTitle.indexOf('beta sit') < byTitle.indexOf('Gamma sit'));
    ui._setSortMode('duration');
    const byDuration = listTitles(ui);
    assert.ok(byDuration.indexOf('Alpha sit') < byDuration.indexOf('Gamma sit'));
    assert.ok(byDuration.indexOf('Gamma sit') < byDuration.indexOf('beta sit'));
    ui._setSortMode('manual');
    assert.deepEqual(listTitles(ui), titles);
    assert.deepEqual(
      readCustomRitualLibrary(storage).rituals.map((r) => r.id),
      stored.map((r) => r.id),
      'sorting never rewrites stored order'
    );
    ui._setSortMode('bogus');
    assert.equal(ui._sortMode, 'recent');
    assert.equal(ui.sortSelect.getAttribute('aria-label'), t('CUSTOM_RITUAL_FILE_SORT_LABEL'));
    assert.deepEqual(
      ui._sortOptions.map(({ opt }) => opt.textContent),
      [
        t('CUSTOM_RITUALS_LIBRARY_SORT_RECENT'),
        t('CUSTOM_RITUALS_LIBRARY_SORT_MOST_USED'),
        t('CUSTOM_RITUALS_LIBRARY_SORT_NAME'),
        t('CUSTOM_RITUAL_FILE_SORT_DURATION'),
        t('CUSTOM_RITUAL_FILE_SORT_MANUAL')
      ]
    );
  } finally {
    restore();
  }
});

test('#2713 regression: share-to-circle action stays on user rows beside export', () => {
  const restore = installDocument();
  try {
    const storage = paidStorage();
    const { ui } = mountPanel(storage);
    const ritual = seedUserRitual(storage, 'Circle sit', [silence(120)]);
    ui._renderList();
    assert.ok(findByTestId(ui.listEl, 'custom-rituals-circle-share-' + ritual.id));
    assert.ok(findByTestId(ui.listEl, 'custom-rituals-share-' + ritual.id));
    assert.ok(findByTestId(ui.listEl, 'custom-rituals-export-file-' + ritual.id));
    assert.equal(
      findByTestId(ui.listEl, 'custom-rituals-circle-share-' + ritual.id).textContent,
      t('CUSTOM_RITUAL_CIRCLE_SHARE_ACTION')
    );
  } finally {
    restore();
  }
});

test('#2708 regression: paste-import entry and its free-user gate are untouched', () => {
  const src = readFileSync(new URL('./CustomRitualsLibraryPanelUI.js', import.meta.url), 'utf8');
  assert.match(src, /this\.importBtn\.addEventListener\('click', \(\) => this\._showShareImport\(\)\);/);
  assert.match(src, /blockImportIfLocked: \(\) => this\._blockPasteImportIfLocked\(\)/);
  assert.match(src, /_blockPasteImportIfLocked\(\) \{\s*if \(this\._hasAccess\(\)\) return false;/);
});
