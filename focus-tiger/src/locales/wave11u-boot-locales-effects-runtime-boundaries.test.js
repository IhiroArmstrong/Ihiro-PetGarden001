/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-U regression: localePreference default global storage must not throw
// when accessing globalThis.localStorage raises SecurityError.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCALE_PREFERENCE_STORAGE_KEY,
  readLocalePreference,
  writeLocalePreference
} from './localePreference.js';

function withThrowingLocalStorage(fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    }
  });
  try {
    return fn();
  } finally {
    if (had && desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  }
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    map
  };
}

describe('Wave 11-U localePreference default storage SecurityError', () => {
  it('readLocalePreference() falls back to default locale when global localStorage getter throws', () => {
    withThrowingLocalStorage(() => {
      assert.equal(readLocalePreference(), 'en');
      assert.equal(readLocalePreference(undefined), 'en');
    });
  });

  it('writeLocalePreference(locale) does not throw when global localStorage getter throws', () => {
    withThrowingLocalStorage(() => {
      assert.equal(writeLocalePreference('ja'), true);
    });
  });

  it('explicit storage still round-trips and invalid locales are still rejected', () => {
    const storage = memoryStorage();
    assert.equal(writeLocalePreference('ja', storage), true);
    assert.equal(storage.map.get(LOCALE_PREFERENCE_STORAGE_KEY), 'ja');
    assert.equal(readLocalePreference(storage), 'ja');
    assert.equal(writeLocalePreference('zh', storage), false);
    assert.equal(readLocalePreference(null), 'en');
  });
});
