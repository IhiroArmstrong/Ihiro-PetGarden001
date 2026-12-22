/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 1 — secondaryMenuRowRender (⋯ menu row painting + signed-in email).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  paintSecondaryChromeMenuRow,
  signedInPracticeEmailFromStorage
} from './secondaryMenuRowRender.js';
import { PRACTICE_BACKUP_OPT_IN_KEY } from '../core/practiceBackup/practiceBackupSnapshot.js';
import { setLocale, t } from '../locales/i18n.js';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); }
  };
}

function optInStorage(state) {
  return memStorage({ [PRACTICE_BACKUP_OPT_IN_KEY]: typeof state === 'string' ? state : JSON.stringify(state) });
}

function fakeButton() {
  const mk = (tag) => ({
    tagName: tag.toUpperCase(),
    className: '',
    textContent: '',
    dataset: {},
    attrs: {},
    children: [],
    setAttribute(n, v) { this.attrs[n] = String(v); },
    appendChild(c) { this.children.push(c); return c; },
    append(...cs) { this.children.push(...cs); }
  });
  const btn = mk('button');
  btn.textContent = 'stale';
  btn.classList = { add: (c) => { btn._classes = [...(btn._classes || []), c]; } };
  return { btn, doc: { createElement: mk } };
}

function withDoc(fn) {
  const { btn, doc } = fakeButton();
  const prev = globalThis.document;
  globalThis.document = doc;
  try { fn(btn); } finally {
    if (prev === undefined) delete globalThis.document; else globalThis.document = prev;
  }
}

const find = (btn, cls) => {
  const stack = [...btn.children];
  while (stack.length) {
    const n = stack.shift();
    if (String(n.className).split(/\s+/).includes(cls)) return n;
    stack.push(...(n.children || []));
  }
  return null;
};

const translate = (dict) => (key) => (Object.hasOwn(dict, key) ? dict[key] : key);

test('signedInPracticeEmailFromStorage returns empty for missing storage', () => {
  assert.equal(signedInPracticeEmailFromStorage(null), '');
  assert.equal(signedInPracticeEmailFromStorage(undefined), '');
  assert.equal(signedInPracticeEmailFromStorage(memStorage()), '');
});

test('signedInPracticeEmailFromStorage requires enabled + deviceToken + email', () => {
  const base = { enabled: true, deviceToken: 'tok-1', email: 'sitter@example.com' };
  assert.equal(signedInPracticeEmailFromStorage(optInStorage(base)), 'sitter@example.com');
  assert.equal(signedInPracticeEmailFromStorage(optInStorage({ ...base, enabled: false })), '');
  assert.equal(signedInPracticeEmailFromStorage(optInStorage({ ...base, deviceToken: null })), '');
  assert.equal(signedInPracticeEmailFromStorage(optInStorage({ ...base, deviceToken: '   ' })), '');
  assert.equal(signedInPracticeEmailFromStorage(optInStorage({ ...base, email: '' })), '');
  assert.equal(signedInPracticeEmailFromStorage(optInStorage({ ...base, email: '  ' })), '');
});

test('signedInPracticeEmailFromStorage trims email and survives corrupt stored JSON', () => {
  assert.equal(
    signedInPracticeEmailFromStorage(optInStorage({ enabled: true, deviceToken: 'tok', email: '  a@b.c ' })),
    'a@b.c'
  );
  assert.equal(signedInPracticeEmailFromStorage(optInStorage('{not json')), '');
  assert.equal(signedInPracticeEmailFromStorage(optInStorage('"just a string"')), '');
  assert.equal(signedInPracticeEmailFromStorage(optInStorage({ enabled: 'true', deviceToken: 'tok', email: 'x@y.z' })), '');
});

test('beige CTA rows render plain label text', () => {
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(btn, { emphasis: 'beige-cta', labelText: 'Support Yin', prefKind: 'page' }, { t: (k) => k });
    assert.equal(btn.textContent, 'Support Yin');
    assert.equal(btn.children.length, 0);
  });
});

test('plain rows use labelText when present, otherwise translate labelKey', () => {
  const tr = translate({ MENU_HELP: 'Help Center' });
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(btn, { labelText: 'Literal' , labelKey: 'MENU_HELP' }, { t: tr });
    assert.equal(btn.textContent, 'Literal');
  });
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(btn, { labelText: '', labelKey: 'MENU_HELP' }, { t: tr });
    assert.equal(btn.textContent, 'Help Center');
  });
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(btn, { labelText: 7, labelKey: 'MENU_HELP' }, { t: tr });
    assert.equal(btn.textContent, 'Help Center');
  });
});

test('preference rows render icon, title, hint, status and chevron', () => {
  const tr = translate({ PREF_LANG: 'Language', PREF_LANG_HINT: 'App language' });
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(
      btn,
      { labelKey: 'PREF_LANG', prefKind: 'page', prefHintKey: 'PREF_LANG_HINT', prefIcon: '文' },
      { t: tr, storage: memStorage() }
    );
    assert.equal(btn.textContent, '');
    assert.equal(find(btn, 'ft-pref-row__icon').textContent, '文');
    assert.equal(find(btn, 'ft-pref-row__title').textContent, 'Language');
    assert.equal(find(btn, 'ft-pref-row__hint').textContent, 'App language');
    assert.equal(find(btn, 'ft-pref-row__status'), null, 'no proxy → no status');
    assert.equal(find(btn, 'ft-pref-row__chevron').textContent, '›');
    assert.equal(btn.dataset.prefKind, 'page');
    assert.ok(btn._classes.includes('ft-pref-row'));
  });
});

test('preference rows default icon to • and prefKind to page; hint-only rows qualify', () => {
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(btn, { labelText: 'Row', prefHintKey: 'MISSING_HINT' }, { t: (k) => '[' + k + ']' });
    assert.equal(find(btn, 'ft-pref-row__icon').textContent, '•');
    assert.equal(find(btn, 'ft-pref-row__hint').textContent, '[MISSING_HINT]');
    assert.equal(btn.dataset.prefKind, 'page');
  });
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(btn, { labelText: 'Icon only', prefIcon: '◇' }, { t: (k) => k });
    assert.equal(find(btn, 'ft-pref-row__icon').textContent, '◇');
  });
});

test('proxy rows are enriched from the secondary menu presentation table', () => {
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(btn, { proxy: 'journey-log', labelText: 'Journey log' }, { t: (k) => k, storage: memStorage() });
    assert.equal(find(btn, 'ft-pref-row__icon').textContent, '≡');
    assert.equal(find(btn, 'ft-pref-row__hint').textContent, 'MENU_ROW_HINT_JOURNEY');
  });
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(btn, { proxy: 'unknown-proxy', labelText: 'Plain' }, { t: (k) => k });
    assert.equal(btn.textContent, 'Plain');
    assert.equal(btn.children.length, 0);
  });
});

test('always-on-top toggle row reflects toggle state', () => {
  for (const [alwaysOnTopOn, expected] of [[true, '1'], [false, '0'], [undefined, '0'], ['true', '0']]) {
    withDoc((btn) => {
      paintSecondaryChromeMenuRow(
        btn,
        { labelText: 'Always on top', prefKind: 'toggle', proxy: 'always-on-top' },
        { t: (k) => k, storage: memStorage(), alwaysOnTopOn }
      );
      const sw = find(btn, 'ft-pref-row__switch');
      assert.ok(sw);
      assert.equal(sw.dataset.on, expected);
      assert.equal(find(btn, 'ft-pref-row__chevron'), null);
    });
  }
  withDoc((btn) => {
    paintSecondaryChromeMenuRow(
      btn,
      { labelText: 'Other toggle', prefKind: 'toggle', proxy: 'other' },
      { t: (k) => k, storage: memStorage(), alwaysOnTopOn: true }
    );
    assert.equal(find(btn, 'ft-pref-row__switch').dataset.on, '0');
  });
});

test('status text for reminder proxy is localized off state (en / ja)', () => {
  const seen = {};
  for (const locale of ['en', 'ja']) {
    setLocale(locale, { persist: false, storage: null });
    withDoc((btn) => {
      paintSecondaryChromeMenuRow(
        btn,
        { labelText: 'Reminder', prefKind: 'page', proxy: 'reminder' },
        { t, storage: memStorage() }
      );
      seen[locale] = find(btn, 'ft-pref-row__status')?.textContent;
      assert.equal(seen[locale], t('PREF_CENTER_STATUS_OFF'));
    });
  }
  setLocale('en', { persist: false, storage: null });
  assert.ok(seen.en && seen.en !== 'PREF_CENTER_STATUS_OFF');
  assert.ok(seen.ja && seen.ja !== 'PREF_CENTER_STATUS_OFF');
  assert.notEqual(seen.en, seen.ja);
});
