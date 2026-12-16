/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { intlLocaleFromProductLocale } from './intlLocale.js';

test('intlLocaleFromProductLocale maps en/ja and never returns undefined', () => {
  assert.equal(intlLocaleFromProductLocale('en'), 'en-US');
  assert.equal(intlLocaleFromProductLocale('ja'), 'ja-JP');
  assert.equal(intlLocaleFromProductLocale('zh'), 'zh-CN');
  assert.equal(intlLocaleFromProductLocale(undefined), 'en-US');
});
