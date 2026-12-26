/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));

const SKIP_SLICES = new Set([
  // Pending bundle fix/support-modal-footer-copy-and-goal-row-wrap owns this slice.
  'samatia-display-name.json',
  // Pending bundle feat/mount-yin-rapport-and-transparency-settings owns this slice.
  'growth-state.json',
  // Restored companion add-on sales copy. Support card is retired; Membership
  // unlock can still show CONTENT_UNLOCK_COMPANION_* for Sanctuary Lifetime.
  // Locked by planAOption1SupportMergedLocale.test.js equality with this slice.
  'plan-a-option1-support-sale-stop.json'
]);

const RETIRED = [
  /lifetime companion add-on/i,
  /companion add-on/i,
  new RegExp(['Focus', 'Tiger', 'Pro'].join(' ')),
  /\$29\.99/,
  /\$89\.99/,
  /终身加购/,
  /加购本机 AI/,
  /生涯版のコンパニオン追加購入/,
  /コンパニオン追加購入/
];

function loadSlice(name) {
  return JSON.parse(readFileSync(join(here, name), 'utf8'));
}

function eachString(obj, visit, path = '') {
  if (typeof obj === 'string') {
    visit(path, obj);
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) eachString(v, visit, path + '/' + k);
  }
}

describe('Help Center and user-facing slices use first-pack Sanctuary copy', () => {
  it('help-center.json names Samatia Pro and Sanctuary Lifetime, not the retired add-on', () => {
    const hc = loadSlice('help-center.json');
    const keys = [
      'HELP_CENTER_INTRO',
      'HELP_CENTER_CONFIDE_NOTE',
      'HELP_CENTER_ARTICLE_KB_FUNC_0010_BODY',
      'HELP_CENTER_ARTICLE_KB_FUNC_0016_BODY',
      'HELP_CENTER_ARTICLE_KB_EDU_0010_BODY'
    ];
    for (const key of keys) {
      assert.match(hc.en[key], /Samatia Pro or Yin's Sanctuary \(Lifetime\)/, 'en.' + key);
      assert.match(hc.zh[key], /Samatia Pro 或阿寅的圣所（终身版）/, 'zh.' + key);
    }
    assert.match(
      hc.ja.HELP_CENTER_ARTICLE_KB_EDU_0010_BODY,
      /Samatia Pro または阿寅の聖域（生涯版）/
    );
    for (const lang of ['en', 'zh', 'ja']) {
      eachString(hc[lang], (path, value) => {
        for (const re of RETIRED) {
          assert.doesNotMatch(value, re, lang + path + ' ' + re);
        }
      });
    }
  });

  it('other user-facing slices have no retired add-on or old price residue', () => {
    const names = readdirSync(here).filter((n) => n.endsWith('.json') && !SKIP_SLICES.has(n));
    assert.ok(names.includes('help-center.json'));
    for (const name of names) {
      const data = loadSlice(name);
      eachString(data, (path, value) => {
        for (const re of RETIRED) {
          assert.doesNotMatch(value, re, name + path + ' ' + re);
        }
      });
    }
  });
});
