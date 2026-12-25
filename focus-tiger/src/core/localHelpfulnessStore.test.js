/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { buildWeeklyPayload } from './coPracticeResearchWeeklyPayload.js';
import {
  LOCAL_HELPFULNESS_STORAGE_KEY,
  isLowLocalHelpfulness,
  markLocalHelpfulnessSkippedToday,
  normalizeLocalHelpfulnessRecord,
  normalizeLocalHelpfulnessScore,
  readLocalHelpfulness,
  resetLocalHelpfulnessSkipSessionState,
  shouldPromptLocalHelpfulness,
  writeLocalHelpfulnessScore
} from './localHelpfulnessStore.js';
import {
  T54_RESEARCH_RECEIVE_FIELDS,
  pickT54ResearchReceiveFields
} from './t54ResearchReceive.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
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

describe('T85 localHelpfulnessStore', () => {
  beforeEach(() => {
    resetLocalHelpfulnessSkipSessionState();
  });

  it('uses the mandated local key companion_helps_continue_v1', () => {
    assert.equal(LOCAL_HELPFULNESS_STORAGE_KEY, 'companion_helps_continue_v1');
  });

  it('reads missing or malformed storage as skip (null)', () => {
    const empty = createMemoryStorage();
    assert.equal(readLocalHelpfulness(empty), null);

    const badJson = createMemoryStorage({
      [LOCAL_HELPFULNESS_STORAGE_KEY]: '{not-json'
    });
    assert.equal(readLocalHelpfulness(badJson), null);

    const outOfRange = createMemoryStorage({
      [LOCAL_HELPFULNESS_STORAGE_KEY]: JSON.stringify({ score: 9 })
    });
    assert.equal(readLocalHelpfulness(outOfRange), null);
  });

  it('validates scores strictly to integers 1..5 and persists with dateKey', () => {
    for (const invalid of [0, 6, -1, 2.5, NaN, Infinity, '3', true, null, undefined]) {
      assert.equal(normalizeLocalHelpfulnessScore(invalid), null);
    }

    const storage = createMemoryStorage();
    const now = new Date('2026-12-25T09:30:00');
    assert.equal(writeLocalHelpfulnessScore(0, { storage, now }), false);
    assert.equal(storage.getItem(LOCAL_HELPFULNESS_STORAGE_KEY), null);

    assert.equal(writeLocalHelpfulnessScore(4, { storage, now }), true);
    const saved = readLocalHelpfulness(storage);
    assert.equal(saved?.score, 4);
    assert.equal(saved?.dateKey, '2026-12-25');
    assert.equal(typeof saved?.at, 'string');
    assert.equal(isLowLocalHelpfulness(saved), false);

    assert.equal(writeLocalHelpfulnessScore(2, { storage, now }), true);
    assert.equal(isLowLocalHelpfulness(readLocalHelpfulness(storage)), true);
    assert.equal(normalizeLocalHelpfulnessRecord(1)?.score, 1);
  });

  it('skip writes nothing to storage and honors once-per-day + non-focusing guards', () => {
    const storage = createMemoryStorage();
    const day1 = new Date('2026-12-25T10:00:00');
    const day2 = new Date('2026-12-26T10:00:00');

    assert.equal(shouldPromptLocalHelpfulness({ storage, now: day1, focusing: true }), false);
    assert.equal(shouldPromptLocalHelpfulness({ storage, now: day1, focusing: false }), true);

    markLocalHelpfulnessSkippedToday(day1);
    assert.equal(storage.getItem(LOCAL_HELPFULNESS_STORAGE_KEY), null);
    assert.equal(shouldPromptLocalHelpfulness({ storage, now: day1, focusing: false }), false);
    assert.equal(shouldPromptLocalHelpfulness({ storage, now: day2, focusing: false }), true);

    resetLocalHelpfulnessSkipSessionState();
    writeLocalHelpfulnessScore(5, { storage, now: day1 });
    assert.equal(shouldPromptLocalHelpfulness({ storage, now: day1, focusing: false }), false);
    assert.equal(shouldPromptLocalHelpfulness({ storage, now: day2, focusing: false }), true);
  });

  it('is strictly excluded from T54 receive whitelist and T81 weekly cloud payload', () => {
    assert.equal(
      T54_RESEARCH_RECEIVE_FIELDS.includes(LOCAL_HELPFULNESS_STORAGE_KEY),
      false
    );
    const picked = pickT54ResearchReceiveFields({
      studyId: 'study-1',
      [LOCAL_HELPFULNESS_STORAGE_KEY]: 5
    });
    assert.equal(Object.hasOwn(picked.accepted, LOCAL_HELPFULNESS_STORAGE_KEY), false);
    assert.equal(picked.dropped.includes(LOCAL_HELPFULNESS_STORAGE_KEY), true);

    const storage = createMemoryStorage();
    writeLocalHelpfulnessScore(3, {
      storage,
      now: new Date('2026-12-25T11:00:00')
    });
    const weekly = buildWeeklyPayload({
      studyId: '00000000-0000-4000-8000-000000000001',
      consent: { v: 1, tier2: true },
      locale: 'en',
      platform: 'mac',
      consentedAt: '2026-12-01T00:00:00.000Z',
      storage,
      now: () => new Date('2026-12-25T11:00:00')
    });
    const serialized = JSON.stringify(weekly);
    assert.equal(serialized.includes(LOCAL_HELPFULNESS_STORAGE_KEY), false);
    assert.equal(serialized.includes('helpfulness'), false);
  });
});
