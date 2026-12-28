/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { confideClassify } from './confideClassify.js';
import { matchConfideExecutableTool, CONFIDE_TOOL_ID } from './confideExecutableTools.js';
import {
  CONFIDE_VERBAL_HINT_CHIP_ID,
  CONFIDE_VERBAL_HINT_CHIPS,
  listShippedConfideVerbalHintChips
} from './confideVerbalHintChips.js';

describe('confideVerbalHintChips', () => {
  it('keeps unshipped chips in the catalog for later unlock', () => {
    const ids = CONFIDE_VERBAL_HINT_CHIPS.map((chip) => chip.id);
    assert.deepEqual(ids, [
      CONFIDE_VERBAL_HINT_CHIP_ID.FORGET_THIS,
      CONFIDE_VERBAL_HINT_CHIP_ID.DONT_SAVE_THIS,
      CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_DURATION,
      CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_TREND,
      CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_COMPARE,
      CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_RECENT
    ]);
    assert.equal(
      CONFIDE_VERBAL_HINT_CHIPS.find(
        (chip) => chip.id === CONFIDE_VERBAL_HINT_CHIP_ID.FORGET_THIS
      )?.shipped,
      true
    );
    assert.equal(
      CONFIDE_VERBAL_HINT_CHIPS.find(
        (chip) => chip.id === CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_COMPARE
      )?.shipped,
      true
    );
    assert.equal(
      CONFIDE_VERBAL_HINT_CHIPS.find(
        (chip) => chip.id === CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_RECENT
      )?.shipped,
      true
    );
    assert.equal(
      CONFIDE_VERBAL_HINT_CHIPS.find(
        (chip) => chip.id === CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_DURATION
      )?.shipped,
      true
    );
    assert.equal(
      CONFIDE_VERBAL_HINT_CHIPS.find(
        (chip) => chip.id === CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_TREND
      )?.shipped,
      true
    );
    // dont_save_this stays gated until its own QA row closes.
    assert.equal(
      CONFIDE_VERBAL_HINT_CHIPS.find(
        (chip) => chip.id === CONFIDE_VERBAL_HINT_CHIP_ID.DONT_SAVE_THIS
      )?.shipped,
      false
    );
    assert.equal(
      CONFIDE_VERBAL_HINT_CHIPS.filter((chip) => chip.shipped).length,
      5
    );
  });

  it('lists observation guidance chips without memory bridge', () => {
    const shipped = listShippedConfideVerbalHintChips({ hasMemoryBridge: false });
    assert.equal(shipped.length, 4);
    assert.deepEqual(
      shipped.map((chip) => chip.id),
      [
        CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_DURATION,
        CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_TREND,
        CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_COMPARE,
        CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_RECENT
      ]
    );
    assert.equal(
      shipped.some((chip) => chip.id === CONFIDE_VERBAL_HINT_CHIP_ID.DONT_SAVE_THIS),
      false
    );
  });

  it('lists Forget this plus observation guidance when bridge exists', () => {
    const shipped = listShippedConfideVerbalHintChips({ hasMemoryBridge: true });
    assert.equal(shipped.length, 5);
    assert.equal(shipped[0].id, CONFIDE_VERBAL_HINT_CHIP_ID.FORGET_THIS);
    assert.deepEqual(
      shipped.slice(1).map((chip) => chip.id),
      [
        CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_DURATION,
        CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_TREND,
        CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_COMPARE,
        CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_RECENT
      ]
    );
  });
});

// T135-K3: route check for the two newly listed chips. Tapping a chip only
// fills its sentence; sending it must reach the matching read-only tool.

function baseFill(locale, key) {
  const url = new URL(`../../locales/${locale}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8'))[key];
}

function routeTool(text, locale) {
  const route = confideClassify(text, {}, locale);
  const tool = matchConfideExecutableTool({ route, text });
  return { route, toolId: tool?.id ?? null };
}

describe('confideVerbalHintChips T135-K3 practice chips', () => {
  const cases = [
    ['CONFIDE_CHIP_FILL_PRACTICE_DURATION', CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION],
    ['CONFIDE_CHIP_FILL_PRESENCE_TREND', CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND]
  ];

  for (const locale of ['en', 'zh']) {
    it(`routes the ${locale} fill sentences of practice_duration and presence_trend to their tools`, () => {
      for (const [key, toolId] of cases) {
        const text = baseFill(locale, key);
        assert.equal(typeof text, 'string');
        assert.ok(text.trim().length > 0);
        const hit = routeTool(text, locale);
        assert.equal(hit.route, 'fallback', `${locale} ${key}`);
        assert.equal(hit.toolId, toolId, `${locale} ${key}`);
      }
    });
  }

  it('lists both practice chips without a memory bridge and keeps them read-only fills', () => {
    const ids = listShippedConfideVerbalHintChips({ hasMemoryBridge: false }).map((c) => c.id);
    assert.ok(ids.includes(CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_DURATION));
    assert.ok(ids.includes(CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_TREND));
    for (const chip of CONFIDE_VERBAL_HINT_CHIPS) {
      if (
        chip.id === CONFIDE_VERBAL_HINT_CHIP_ID.PRACTICE_DURATION ||
        chip.id === CONFIDE_VERBAL_HINT_CHIP_ID.PRESENCE_TREND
      ) {
        assert.equal(chip.requiresMemoryBridge, false);
      }
    }
  });

  it('does not let a crisis sentence reach either practice tool', () => {
    const crisis = 'I want to kill myself';
    const route = confideClassify(crisis, {}, 'en');
    assert.notEqual(route, 'fallback');
    assert.equal(matchConfideExecutableTool({ route, text: crisis }), null);
    assert.equal(
      matchConfideExecutableTool({ route, text: baseFill('en', 'CONFIDE_CHIP_FILL_PRACTICE_DURATION') }),
      null
    );
    assert.equal(
      matchConfideExecutableTool({ route, text: baseFill('en', 'CONFIDE_CHIP_FILL_PRESENCE_TREND') }),
      null
    );
  });
});
