/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  loadProductLocalePrefs,
  normalizeProductLocale,
  resolveTrayMenuLocale,
  saveProductLocalePrefs
} from './productLocalePolicy.js';

test('normalizeProductLocale maps ready ids and refuses zh for tray', () => {
  assert.equal(normalizeProductLocale('en'), 'en');
  assert.equal(normalizeProductLocale('ja-JP'), 'ja');
  assert.equal(normalizeProductLocale('zh-CN'), 'en');
  assert.equal(normalizeProductLocale(''), 'en');
});

test('resolveTrayMenuLocale ignores OS Chinese when product is English', () => {
  assert.equal(
    resolveTrayMenuLocale({ productLocale: 'en', appLocale: 'zh-CN' }),
    'en'
  );
  assert.equal(
    resolveTrayMenuLocale({ productLocale: 'ja', appLocale: 'zh-CN' }),
    'ja'
  );
});

test('product locale prefs round-trip in userData', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-product-locale-'));
  assert.equal(loadProductLocalePrefs(dir), 'en');
  assert.deepEqual(saveProductLocalePrefs(dir, { locale: 'ja' }), { locale: 'ja' });
  assert.equal(loadProductLocalePrefs(dir), 'ja');
});
