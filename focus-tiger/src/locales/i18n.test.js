/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * i18n unit · Task A — key parity, setLocale notify, fallback, ready-only.
 * v1.0.0 ship: `en` + `ja` ready; zh stays loaded as draft (Chinese deferred).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  t,
  tInLocale,
  tPool,
  setLocale,
  getLocale,
  onLocaleChange,
  bootLocaleFromPreference,
  syncDocumentDocumentElementLang,
  listLoadedDictionaryKeys,
  listLoadedDictionaries
} from './i18n.js';
import { listReadyLocaleIds, isReadyLocale } from './localeRegistry.js';
import {
  JA_MAY_MATCH_EN,
  listJaEqualToEn,
  listJaMissingJapaneseScript
} from './jaCopyGuards.js';
import {
  LOCALE_PREFERENCE_STORAGE_KEY,
  normalizeLocalePreference,
  readLocalePreference,
  writeLocalePreference,
  listPickerLocales,
  shouldOfferLanguagePicker
} from './localePreference.js';

const loadedDicts = listLoadedDictionaries();
const enDict = loadedDicts.en;
const jaDict = loadedDicts.ja;

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    _map: map
  };
}

test('v1.0.0 ready set is English + Japanese', () => {
  assert.deepEqual(listReadyLocaleIds(), ['en', 'ja']);
  assert.equal(isReadyLocale('ja'), true);
  assert.equal(isReadyLocale('zh'), false);
  assert.equal(shouldOfferLanguagePicker(), true);
});

test('ready locales have identical dictionary key sets', () => {
  const loaded = listLoadedDictionaryKeys();
  const ready = listReadyLocaleIds();
  assert.ok(ready.includes('en'));
  assert.ok(ready.includes('ja'));
  for (const id of ready) {
    assert.ok(loaded[id], `missing loaded dictionary for ready locale ${id}`);
  }
  const enKeys = loaded.en;
  for (const id of ready) {
    assert.deepEqual(
      loaded[id],
      enKeys,
      `locale ${id} keys must match en (parity)`
    );
  }
});

/**
 * Proper nouns / titles that may stay identical across en and ja.
 * New product UI must not land here as an English placeholder — translate ja.json.
 * Allowlist SSOT: jaCopyGuards.js
 */
test('ja values are translated (not English placeholders), except proper-noun allowlist', () => {
  assert.ok(JA_MAY_MATCH_EN.has('APP_TITLE'));
  assert.deepEqual(
    listJaEqualToEn(enDict, jaDict),
    [],
    'ja.json still copies en — translate or extend JA_MAY_MATCH_EN in jaCopyGuards.js'
  );
});

test('ja values include Japanese script (kana or kanji), except proper-noun allowlist', () => {
  // Intentionally NOT “must contain kana”: kanji-only labels (到着/回復/言語) are valid JP.
  assert.deepEqual(
    listJaMissingJapaneseScript(jaDict),
    [],
    'ja.json has Latin-only values — translate or allowlist in jaCopyGuards.js'
  );
});

test('staged zh dictionary stays loaded and key-parity with en (future flip)', () => {
  const loaded = listLoadedDictionaryKeys();
  assert.ok(loaded.zh, 'zh.json must stay in DICTIONARIES for later ready flip');
  assert.deepEqual(loaded.zh, loaded.en);
});

test('picker lists only ready locales; draft zh/es hidden', () => {
  const picker = listPickerLocales();
  assert.deepEqual(
    picker.map((p) => p.id),
    listReadyLocaleIds()
  );
  assert.ok(!picker.some((p) => p.id === 'zh'));
  assert.ok(!picker.some((p) => p.id === 'es'));
  assert.equal(picker.find((p) => p.id === 'en')?.nativeLabel, 'English');
  assert.equal(picker.find((p) => p.id === 'ja')?.nativeLabel, '日本語');
});

test('draft locales are not ready and normalize rejects them', () => {
  assert.equal(isReadyLocale('es'), false);
  assert.equal(isReadyLocale('zh'), false);
  assert.equal(normalizeLocalePreference('es'), null);
  assert.equal(normalizeLocalePreference('zh'), null);
  assert.equal(normalizeLocalePreference('en'), 'en');
  assert.equal(normalizeLocalePreference('ja'), 'ja');
});

test('setLocale notifies listeners and persists preference', () => {
  const storage = memoryStorage();
  bootLocaleFromPreference(storage);
  assert.equal(getLocale(), 'en');

  const seen = [];
  const unsub = onLocaleChange((locale) => seen.push(locale));
  setLocale('ja', { persist: true, storage });
  assert.equal(getLocale(), 'ja');
  assert.deepEqual(seen, ['ja']);
  assert.equal(storage.getItem(LOCALE_PREFERENCE_STORAGE_KEY), 'ja');
  assert.equal(t('BTN_FOCUS_START'), '阿寅と坐る');
  assert.equal(t('CHARACTER_NAME'), '阿寅');

  setLocale('en', { persist: true, storage });
  assert.equal(getLocale(), 'en');
  assert.equal(t('BTN_FOCUS_START'), 'Sit with Yin');
  unsub();
});

test('setLocale ignores unknown / draft locales (incl. zh while draft)', () => {
  const storage = memoryStorage({ [LOCALE_PREFERENCE_STORAGE_KEY]: 'en' });
  bootLocaleFromPreference(storage);
  setLocale('de', { persist: true, storage });
  assert.equal(getLocale(), 'en');
  setLocale('zh', { persist: true, storage });
  assert.equal(getLocale(), 'en');
  assert.equal(storage.getItem(LOCALE_PREFERENCE_STORAGE_KEY), 'en');
});

test('bootLocaleFromPreference restores stored ready locale (ja)', () => {
  const storage = memoryStorage({ [LOCALE_PREFERENCE_STORAGE_KEY]: 'ja' });
  assert.equal(bootLocaleFromPreference(storage), 'ja');
  assert.equal(getLocale(), 'ja');
});

test('bootLocaleFromPreference ignores stored draft locale', () => {
  const storage = memoryStorage({ [LOCALE_PREFERENCE_STORAGE_KEY]: 'zh' });
  assert.equal(bootLocaleFromPreference(storage), 'en');
  assert.equal(getLocale(), 'en');
});

test('read/write locale preference round-trip (ready only)', () => {
  const storage = memoryStorage();
  assert.equal(writeLocalePreference('en', storage), true);
  assert.equal(readLocalePreference(storage), 'en');
  assert.equal(writeLocalePreference('ja', storage), true);
  assert.equal(readLocalePreference(storage), 'ja');
  assert.equal(writeLocalePreference('zh', storage), false);
  assert.equal(writeLocalePreference('es', storage), false);
});

test('backup privacy copy names restore purpose, not a bald never-lost disclaimer', () => {
  const zhDict = loadedDicts.zh;
  const anxiety = [/never be lost/i, /永不丢失/, /決して失われない/];
  for (const [id, dict] of [
    ['en', enDict],
    ['ja', jaDict],
    ['zh', zhDict]
  ]) {
    const text = dict.JOURNEY_LOG_BACKUP_PRIVACY;
    assert.ok(typeof text === 'string' && text.length > 40, `${id} backup privacy`);
    for (const re of anxiety) {
      assert.equal(
        re.test(text),
        false,
        `${id} JOURNEY_LOG_BACKUP_PRIVACY must not use anxiety disclaimer ${re}`
      );
    }
  }
  assert.match(enDict.JOURNEY_LOG_BACKUP_PRIVACY, /restore/i);
  assert.match(enDict.JOURNEY_LOG_BACKUP_PRIVACY, /reset|reinstalled/i);
  assert.doesNotMatch(enDict.JOURNEY_LOG_BACKUP_PRIVACY, /browser or phone/i);
  assert.match(enDict.JOURNEY_LOG_BACKUP_PRIVACY, /not yet uploaded/i);
  assert.match(enDict.JOURNEY_LOG_BACKUP_PRIVACY, /turn backup off/i);
  assert.match(jaDict.JOURNEY_LOG_BACKUP_PRIVACY, /戻/);
  assert.match(jaDict.JOURNEY_LOG_BACKUP_PRIVACY, /まだ送っていない/);
  assert.match(jaDict.JOURNEY_LOG_BACKUP_PRIVACY, /オフにして雲の控えを消した/);
  assert.match(zhDict.JOURNEY_LOG_BACKUP_PRIVACY, /恢复/);
  assert.match(zhDict.JOURNEY_LOG_BACKUP_PRIVACY, /尚未上传/);
  assert.match(zhDict.JOURNEY_LOG_BACKUP_PRIVACY, /关闭备份/);
});

test('backup enabled copy points at this Journey log, not a second archive', () => {
  const zhDict = loadedDicts.zh;
  assert.equal(
    /Open Journey log anytime/i.test(enDict.JOURNEY_LOG_BACKUP_STATUS_ENABLED),
    false
  );
  assert.match(enDict.JOURNEY_LOG_BACKUP_STATUS_ENABLED, /listed above/i);
  assert.match(enDict.JOURNEY_LOG_BACKUP_STATUS_ENABLED, /separate backup list/i);
  assert.match(enDict.JOURNEY_LOG_BACKUP_WHERE_ON, /\{time\}/);
  assert.match(jaDict.JOURNEY_LOG_BACKUP_STATUS_ENABLED, /上の一覧/);
  assert.match(jaDict.JOURNEY_LOG_BACKUP_WHERE_ON, /\{time\}/);
  assert.match(zhDict.JOURNEY_LOG_BACKUP_STATUS_ENABLED, /上方列表/);
  assert.match(zhDict.JOURNEY_LOG_BACKUP_WHERE_ON, /\{time\}/);
});

test('t falls back to en then key id', () => {
  const storage = memoryStorage();
  bootLocaleFromPreference(storage);
  assert.ok(t('APP_TITLE').length > 0);
  assert.equal(t('___NO_SUCH_I18N_KEY___'), '___NO_SUCH_I18N_KEY___');
});

// Reset module locale so later smoke files see default en
test('reset locale to en after suite mutations', () => {
  setLocale('en', { persist: false, storage: memoryStorage() });
  assert.equal(getLocale(), 'en');
});


test('syncDocumentDocumentElementLang writes html lang', () => {
  const attrs = { lang: 'en' };
  const doc = {
    documentElement: {
      get lang() {
        return attrs.lang;
      },
      set lang(value) {
        attrs.lang = String(value);
      }
    }
  };
  assert.equal(syncDocumentDocumentElementLang('ja', doc), true);
  assert.equal(doc.documentElement.lang, 'ja');
  assert.equal(syncDocumentDocumentElementLang('en', doc), true);
  assert.equal(doc.documentElement.lang, 'en');
  assert.equal(syncDocumentDocumentElementLang('ja', null), false);
});

test('setLocale and bootLocaleFromPreference sync document.documentElement.lang', () => {
  const attrs = { lang: 'en' };
  const previous = globalThis.document;
  globalThis.document = {
    documentElement: {
      get lang() {
        return attrs.lang;
      },
      set lang(value) {
        attrs.lang = String(value);
      }
    }
  };
  try {
    const storage = memoryStorage();
    setLocale('ja', { persist: false, storage });
    assert.equal(getLocale(), 'ja');
    assert.equal(globalThis.document.documentElement.lang, 'ja');

    setLocale('en', { persist: false, storage });
    assert.equal(getLocale(), 'en');
    assert.equal(globalThis.document.documentElement.lang, 'en');

    // same-locale early return still refreshes lang
    attrs.lang = 'xx';
    setLocale('en', { persist: false, storage });
    assert.equal(globalThis.document.documentElement.lang, 'en');

    writeLocalePreference('ja', storage);
    bootLocaleFromPreference(storage);
    assert.equal(getLocale(), 'ja');
    assert.equal(globalThis.document.documentElement.lang, 'ja');
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test('i18n guards SecurityError on localStorage, listener errors, and prototype keys', () => {
  const origDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('Blocked', 'SecurityError');
    }
  });
  try {
    assert.doesNotThrow(() => bootLocaleFromPreference());
    assert.doesNotThrow(() => setLocale('en'));
    assert.doesNotThrow(() => setLocale('ja', null));
  } finally {
    if (origDesc) Object.defineProperty(globalThis, 'localStorage', origDesc);
    else delete globalThis.localStorage;
  }

  // Non-function listener + throwing listener do not break subsequent listeners
  const unsubBad = onLocaleChange(/** @type {any} */ (null));
  const seen = [];
  const unsubThrow = onLocaleChange(() => {
    throw new Error('boom');
  });
  const unsubGood = onLocaleChange((loc) => seen.push(loc));
  try {
    setLocale('en', { persist: false, storage: null });
    assert.deepEqual(seen, ['en']);
  } finally {
    unsubBad();
    unsubThrow();
    unsubGood();
  }

  // Prototype keys and non-string keys never return functions or non-strings
  assert.equal(typeof t('toString'), 'string');
  assert.equal(t('toString'), 'toString');
  assert.equal(typeof tInLocale('toString', 'constructor'), 'string');
  assert.equal(tInLocale('en', 'constructor'), 'constructor');
  assert.equal(typeof tPool('hasOwnProperty'), 'string');
  assert.equal(t(/** @type {any} */ (null)), '');
});
