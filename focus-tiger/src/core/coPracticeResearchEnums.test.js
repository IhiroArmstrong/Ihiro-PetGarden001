/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 11 — direct unit tests for
 * src/core/coPracticeResearchEnums.js (Practice study weekly research payload
 * schema v1: frozen chip / route whitelists and count caps;
 * N7 · UJ-49 研究与隐私选择：Practice study 同意页、练后轻提示、分享开关).
 *
 * No test file referenced this module directly; reached indirectly via the
 * coPracticeResearch* tests (branches 71.43%). Pure node:test, no DOM.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  CO_PRACTICE_RESEARCH_SCHEMA_VERSION,
  CO_PRACTICE_RESEARCH_CHIP_IDS,
  CO_PRACTICE_RESEARCH_ROUTE_CLASSES,
  CO_PRACTICE_RESEARCH_COUNT_CAPS,
  isCoPracticeResearchChipId,
  isCoPracticeResearchRouteClass,
  clampResearchCount
} from './coPracticeResearchEnums.js';

describe('coPracticeResearchEnums frozen schema', () => {
  it('pins schema version 1', () => {
    assert.equal(CO_PRACTICE_RESEARCH_SCHEMA_VERSION, 1);
  });

  it('pins the frozen chip whitelist', () => {
    assert.ok(Object.isFrozen(CO_PRACTICE_RESEARCH_CHIP_IDS));
    assert.deepEqual([...CO_PRACTICE_RESEARCH_CHIP_IDS], [
      'forget_this',
      'dont_save_this',
      'practice_duration',
      'practice_compare'
    ]);
    assert.equal(new Set(CO_PRACTICE_RESEARCH_CHIP_IDS).size, CO_PRACTICE_RESEARCH_CHIP_IDS.length);
  });

  it('pins the frozen route.class whitelist', () => {
    assert.ok(Object.isFrozen(CO_PRACTICE_RESEARCH_ROUTE_CLASSES));
    assert.deepEqual([...CO_PRACTICE_RESEARCH_ROUTE_CLASSES], [
      'help_center_redirect',
      'query_practice_duration',
      'language_not_yet_open'
    ]);
  });

  it('pins the frozen count caps', () => {
    assert.ok(Object.isFrozen(CO_PRACTICE_RESEARCH_COUNT_CAPS));
    assert.deepEqual({ ...CO_PRACTICE_RESEARCH_COUNT_CAPS }, {
      practiceBlock: 200,
      companion: 500,
      sitWithYin: 200,
      minutesWeek: 10080,
      retentionDays: 365,
      comebacks: 7
    });
  });
});

describe('isCoPracticeResearchChipId', () => {
  it('accepts every whitelisted chip id', () => {
    for (const id of CO_PRACTICE_RESEARCH_CHIP_IDS) assert.equal(isCoPracticeResearchChipId(id), true, id);
  });

  it('rejects unknown, differently cased, padded or non-string ids', () => {
    for (const v of ['', 'forget', 'FORGET_THIS', ' forget_this', 'forget_this ', 'toString', '__proto__', null, undefined, 1, {}, ['forget_this']]) {
      assert.equal(isCoPracticeResearchChipId(v), false, String(v));
    }
  });
});

describe('isCoPracticeResearchRouteClass', () => {
  it('accepts every whitelisted route class', () => {
    for (const id of CO_PRACTICE_RESEARCH_ROUTE_CLASSES) assert.equal(isCoPracticeResearchRouteClass(id), true, id);
  });

  it('rejects unknown or non-string route classes', () => {
    for (const v of ['', 'help_center', 'QUERY_PRACTICE_DURATION', 'constructor', null, undefined, 0, {}]) {
      assert.equal(isCoPracticeResearchRouteClass(v), false, String(v));
    }
  });
});

describe('clampResearchCount', () => {
  it('keeps values inside [0, max] and floors fractions', () => {
    assert.equal(clampResearchCount(5, 10), 5);
    assert.equal(clampResearchCount(0, 10), 0);
    assert.equal(clampResearchCount(10, 10), 10);
    assert.equal(clampResearchCount(3.9, 10), 3);
    assert.equal(clampResearchCount(10.9, 10), 10);
  });

  it('caps values above max', () => {
    assert.equal(clampResearchCount(50, 10), 10);
    assert.equal(clampResearchCount(Infinity, 10), 10);
    assert.equal(clampResearchCount(99999, CO_PRACTICE_RESEARCH_COUNT_CAPS.minutesWeek), 10080);
  });

  it('clamps negatives to 0', () => {
    assert.equal(clampResearchCount(-3, 10), 0);
    assert.equal(clampResearchCount(-0.5, 10), 0);
    assert.equal(clampResearchCount(-Infinity, 10), 0);
  });

  it('treats non-numeric, NaN, nullish and blank values as 0', () => {
    for (const v of ['abc', NaN, null, undefined, '', {}, false]) {
      assert.equal(clampResearchCount(v, 10), 0, String(v));
    }
  });

  it('coerces numeric strings', () => {
    assert.equal(clampResearchCount('7', 10), 7);
    assert.equal(clampResearchCount('7.8', 10), 7);
    assert.equal(clampResearchCount(' 4 ', 10), 4);
  });

  it('returns 0 when max is 0', () => {
    assert.equal(clampResearchCount(5, 0), 0);
    assert.equal(clampResearchCount(0, 0), 0);
  });

  it('is idempotent and returns an integer', () => {
    for (const v of [-2, 0, 3.3, 7, 42, 'x']) {
      const once = clampResearchCount(v, 10);
      assert.equal(clampResearchCount(once, 10), once);
      assert.ok(Number.isInteger(once));
    }
  });
});
