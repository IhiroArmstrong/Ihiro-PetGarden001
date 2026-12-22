/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard for desktop/productLocalePolicy.js (re-export of trayPolicy locale helpers).
// Pure Node; prefs IO uses a temp dir under os.tmpdir().

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import * as policy from './productLocalePolicy.js';
import * as tray from './trayPolicy.js';

const { normalizeProductLocale, resolveTrayMenuLocale, loadProductLocalePrefs, saveProductLocalePrefs, productLocalePrefsPath } = policy;

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ft-locale-edge-'));
}

describe('productLocalePolicy edge guard', () => {
  it('re-exports the packaged trayPolicy implementations', () => {
    for (const name of ['productLocalePrefsPath', 'normalizeProductLocale', 'loadProductLocalePrefs', 'saveProductLocalePrefs', 'resolveTrayMenuLocale']) {
      assert.equal(policy[name], tray[name], name);
    }
  });

  it('accepts ja and ja-* region tags, trimming and ignoring case', () => {
    for (const v of ['ja', 'JA', ' ja ', 'ja-JP', 'JA-jp', 'ja-jp-x', '\nja\t']) {
      assert.equal(normalizeProductLocale(v), 'ja', JSON.stringify(v));
    }
  });

  it('maps everything else to en, including underscore tags, fullwidth and other languages', () => {
    for (const v of ['en', 'en-US', 'zh', 'zh-CN', 'zh-Hans', 'ja_JP', 'ｊａ', 'japanese', 'j', 'jax', '-ja', 'ko-KR', '']) {
      assert.equal(normalizeProductLocale(v), 'en', JSON.stringify(v));
    }
  });

  it('maps prototype-chain key names and non-string primitives to en', () => {
    for (const v of ['toString', 'constructor', '__proto__', 'valueOf', 'hasOwnProperty', '__defineGetter__']) {
      assert.equal(normalizeProductLocale(v), 'en', v);
    }
    for (const v of [null, undefined, 0, 1, false, true, NaN, 1n, Symbol('ja'), {}, [], { locale: 'ja' }, new String('en')]) {
      assert.equal(normalizeProductLocale(v), 'en', String(typeof v));
    }
    assert.equal(normalizeProductLocale(new String('ja')), 'ja');
    // Arrays stringify to their joined contents, so ['ja'] reads as ja (documented, harmless).
    assert.equal(normalizeProductLocale(['ja']), 'ja');
  });

  it('resolveTrayMenuLocale follows only the product locale and survives missing input', () => {
    assert.equal(resolveTrayMenuLocale({ productLocale: 'ja', appLocale: 'zh-CN' }), 'ja');
    assert.equal(resolveTrayMenuLocale({ productLocale: 'en', appLocale: 'ja-JP' }), 'en');
    assert.equal(resolveTrayMenuLocale({ appLocale: 'ja' }), 'en');
    assert.equal(resolveTrayMenuLocale({ productLocale: '__proto__' }), 'en');
    assert.equal(resolveTrayMenuLocale(), 'en');
    assert.equal(resolveTrayMenuLocale(undefined), 'en');
  });

  it('prefs path lives in userData', () => {
    assert.equal(productLocalePrefsPath('/tmp/ud'), path.join('/tmp/ud', 'product-locale.json'));
  });

  it('load falls back to en for missing, corrupt, non-object and hostile prefs files', () => {
    const dir = tmpDir();
    try {
      assert.equal(loadProductLocalePrefs(dir), 'en');
      for (const body of ['', '{', 'null', '[]', '"ja"', '42', '{"locale":null}', '{"locale":{"x":1}}', '{"locale":"zh-CN"}', '{"__proto__":{"locale":"ja"}}', '{"constructor":{"prototype":{"locale":"ja"}}}']) {
        fs.writeFileSync(productLocalePrefsPath(dir), body);
        assert.equal(loadProductLocalePrefs(dir), 'en', body);
      }
      fs.writeFileSync(productLocalePrefsPath(dir), '{"locale":["ja"]}');
      assert.equal(loadProductLocalePrefs(dir), 'ja');
      fs.writeFileSync(productLocalePrefsPath(dir), '{"locale":"JA-JP"}');
      assert.equal(loadProductLocalePrefs(dir), 'ja');
      assert.equal(Object.prototype.locale, undefined);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('save normalizes hostile locale values and creates the directory', () => {
    const root = tmpDir();
    const dir = path.join(root, 'nested', 'userData');
    try {
      assert.deepEqual(saveProductLocalePrefs(dir, { locale: 'ja-JP' }), { locale: 'ja' });
      assert.equal(loadProductLocalePrefs(dir), 'ja');
      for (const prefs of [undefined, null, {}, { locale: '__proto__' }, { locale: 'zh' }, { locale: 7 }]) {
        assert.deepEqual(saveProductLocalePrefs(dir, prefs), { locale: 'en' });
        assert.equal(loadProductLocalePrefs(dir), 'en');
      }
      assert.equal(fs.readFileSync(productLocalePrefsPath(dir), 'utf8'), '{"locale":"en"}\n');
      // prefs?.locale reads inherited properties too; JSON payloads from IPC never carry them.
      assert.deepEqual(saveProductLocalePrefs(dir, Object.create({ locale: 'ja' })), { locale: 'ja' });
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
