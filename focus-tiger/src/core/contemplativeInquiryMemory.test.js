/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { FOCUS_DURATION_OPTIONS_MINUTES } from './focusDuration.js';
import {
  CONTEMPLATIVE_INQUIRY_SIT_MS,
  CONTEMPLATIVE_INQUIRY_STORAGE_KEY,
  contemplativeInquirySideKey,
  disableContemplativeInquiryMenu,
  incrementContemplativeInquiryVisit,
  isContemplativeInquiryMenuVisible,
  markContemplativeInquiryFirewallSeen,
  markContemplativeInquiryQuestionSat,
  readContemplativeInquiryMemory,
  setContemplativeInquiryQuestion
} from './contemplativeInquiryMemory.js';

const here = dirname(fileURLToPath(import.meta.url));

function memoryStorage() {
  const data = {};
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    }
  };
}

describe('contemplativeInquiryMemory', () => {
  it('shows the menu until globally disabled', () => {
    const storage = memoryStorage();
    assert.equal(isContemplativeInquiryMenuVisible(storage), true);
    markContemplativeInquiryFirewallSeen(storage);
    assert.equal(isContemplativeInquiryMenuVisible(storage), true);
    disableContemplativeInquiryMenu(storage);
    assert.equal(isContemplativeInquiryMenuVisible(storage), false);
    assert.equal(readContemplativeInquiryMemory(storage).firewallSeen, true);
  });

  it('skips identical localStorage writes', () => {
    const storage = memoryStorage();
    let writes = 0;
    const orig = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
      writes += 1;
      orig(key, value);
    };
    markContemplativeInquiryFirewallSeen(storage);
    markContemplativeInquiryFirewallSeen(storage);
    assert.equal(writes, 1);
    assert.ok(storage.getItem(CONTEMPLATIVE_INQUIRY_STORAGE_KEY));
  });

  it('side prompts cover visits 2–5 only', () => {
    assert.equal(contemplativeInquirySideKey(0), null);
    assert.equal(contemplativeInquirySideKey(1), 'CI_EX1_SIDE_2');
    assert.equal(contemplativeInquirySideKey(4), 'CI_EX1_SIDE_5');
    assert.equal(contemplativeInquirySideKey(5), null);
    const storage = memoryStorage();
    incrementContemplativeInquiryVisit(storage);
    assert.equal(readContemplativeInquiryMemory(storage).visitCount, 1);
  });

  it('remembers lastQuestionId and deduplicated satQuestionIds with legacy fallback', () => {
    const storage = memoryStorage();
    assert.equal(readContemplativeInquiryMemory(storage).lastQuestionId, 'ex1');
    assert.deepEqual(readContemplativeInquiryMemory(storage).satQuestionIds, []);

    setContemplativeInquiryQuestion(storage, 'koan-zhaozhou-mu');
    assert.equal(readContemplativeInquiryMemory(storage).lastQuestionId, 'koan-zhaozhou-mu');

    setContemplativeInquiryQuestion(storage, 'not-a-koan');
    assert.equal(readContemplativeInquiryMemory(storage).lastQuestionId, 'ex1');

    markContemplativeInquiryQuestionSat(storage, 'koan-hakuin-one-hand');
    markContemplativeInquiryQuestionSat(storage, 'koan-hakuin-one-hand');
    markContemplativeInquiryQuestionSat(storage, 'koan-zhaozhou-tea');
    markContemplativeInquiryQuestionSat(storage, 'bogus');
    assert.deepEqual(readContemplativeInquiryMemory(storage).satQuestionIds, [
      'koan-hakuin-one-hand',
      'koan-zhaozhou-tea'
    ]);

    // Legacy payload without new fields falls back cleanly
    storage.setItem(
      CONTEMPLATIVE_INQUIRY_STORAGE_KEY,
      JSON.stringify({ firewallSeen: true, disabled: false, visitCount: 2 })
    );
    const legacy = readContemplativeInquiryMemory(storage);
    assert.equal(legacy.lastQuestionId, 'ex1');
    assert.deepEqual(legacy.satQuestionIds, []);
  });

  it('does not add 5 minutes to Focus chips or Quiet Line pools', () => {
    assert.deepEqual([...FOCUS_DURATION_OPTIONS_MINUTES], [10, 15, 25, 45]);
    assert.equal(CONTEMPLATIVE_INQUIRY_SIT_MS, 300000);
    const daily = readFileSync(join(here, 'dailyZenQuote.js'), 'utf8');
    assert.equal(daily.includes('CI_EX1_'), false);
  });
});
