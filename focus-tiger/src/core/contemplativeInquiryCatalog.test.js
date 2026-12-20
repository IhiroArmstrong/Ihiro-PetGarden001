/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID,
  CONTEMPLATIVE_INQUIRY_KOANS,
  getContemplativeInquiryKoan,
  getNextContemplativeInquiryKoan,
  isKnownContemplativeInquiryKoanId
} from './contemplativeInquiryCatalog.js';
import {
  listJaEqualToEn,
  listJaMissingJapaneseScript,
  listMissingJaKeys,
  listExtraJaKeys
} from '../locales/jaCopyGuards.js';

const here = dirname(fileURLToPath(import.meta.url));
const ex1Slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/contemplative-inquiry-ex1.json'), 'utf8')
);
const libSlice = JSON.parse(
  readFileSync(join(here, '../locales/slices/contemplative-inquiry-koan-library.json'), 'utf8')
);

describe('contemplativeInquiryCatalog', () => {
  it('contains 8 unique koans with ex1 as the default first entry', () => {
    assert.equal(CONTEMPLATIVE_INQUIRY_KOANS.length, 8);
    assert.equal(CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID, 'ex1');
    assert.equal(CONTEMPLATIVE_INQUIRY_KOANS[0].id, 'ex1');
    const ids = new Set(CONTEMPLATIVE_INQUIRY_KOANS.map((k) => k.id));
    assert.equal(ids.size, 8);
  });

  it('resolves known ids, falls back to ex1, and wraps around on next', () => {
    assert.equal(isKnownContemplativeInquiryKoanId('ex1'), true);
    assert.equal(isKnownContemplativeInquiryKoanId('koan-zhaozhou-mu'), true);
    assert.equal(isKnownContemplativeInquiryKoanId('unknown-koan'), false);
    assert.equal(getContemplativeInquiryKoan('unknown-koan').id, 'ex1');
    assert.equal(getNextContemplativeInquiryKoan('ex1').id, CONTEMPLATIVE_INQUIRY_KOANS[1].id);
    const lastId = CONTEMPLATIVE_INQUIRY_KOANS[CONTEMPLATIVE_INQUIRY_KOANS.length - 1].id;
    assert.equal(getNextContemplativeInquiryKoan(lastId).id, 'ex1');
  });

  it('has complete en/zh/ja copy for all 8 koans and passes JA copy guards', () => {
    const merged = {
      en: { ...ex1Slice.en, ...libSlice.en },
      zh: { ...ex1Slice.zh, ...libSlice.zh },
      ja: { ...ex1Slice.ja, ...libSlice.ja }
    };
    for (const koan of CONTEMPLATIVE_INQUIRY_KOANS) {
      for (const field of ['titleKey', 'eraKey', 'promptKey', 'questionKey', 'aboutKey']) {
        const key = koan[field];
        for (const loc of ['en', 'zh', 'ja']) {
          const val = merged[loc][key];
          assert.equal(
            typeof val === 'string' && val.trim().length > 0,
            true,
            `Missing ${loc}.${key} for ${koan.id}`
          );
        }
      }
    }
    assert.deepEqual(listMissingJaKeys(libSlice.en, libSlice.ja), []);
    assert.deepEqual(listExtraJaKeys(libSlice.en, libSlice.ja), []);
    assert.deepEqual(listJaEqualToEn(libSlice.en, libSlice.ja), []);
    assert.deepEqual(listJaMissingJapaneseScript(libSlice.ja), []);
  });
});
