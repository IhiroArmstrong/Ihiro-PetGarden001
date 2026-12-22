/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for desktop/companion/outputGateBridge.js (desktop re-export of the T100 output gate).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as bridge from './outputGateBridge.js';
import * as gate from '../../src/core/outputGate/outputGate.js';
import * as wire from '../../src/core/outputGate/wireGenerate.js';

const EN = 'I hear that the deadline felt heavy today.';
const JA = '眠れなかった夜のことを、ここで一緒に聞いています。';

describe('outputGateBridge edge guard · re-export contract', () => {
  test('bridge exports are the same functions as the core modules', () => {
    assert.equal(bridge.guardedGenerate, gate.guardedGenerate);
    assert.equal(bridge.isCoveredUserLocale, gate.isCoveredUserLocale);
    assert.equal(bridge.chooseGeneratePathId, wire.chooseGeneratePathId);
    assert.equal(bridge.shouldRetryObserveAfterGate, wire.shouldRetryObserveAfterGate);
  });

  test('covered locales are exactly en and ja', () => {
    assert.deepEqual(['en', 'ja', 'ja-JP', 'JA', 'en-US', 'zh', '', null, undefined].map((l) => bridge.isCoveredUserLocale(l)),
      [true, true, false, false, false, false, false, false, false]);
  });
});

describe('outputGateBridge edge guard · boundary inputs fail safe', () => {
  test('clean en / ja replies pass through unchanged', async () => {
    const en = await bridge.guardedGenerate('confide-chat-l3', { locale: 'en', generate: () => EN });
    assert.equal(en.verdict, 'pass');
    assert.equal(en.text, EN);
    const ja = await bridge.guardedGenerate('confide-chat-l3', { locale: 'ja', generate: async () => JA });
    assert.equal(ja.verdict, 'pass');
    assert.equal(ja.text, JA);
  });

  test('empty / whitespace / null / non-string generator output → generator_failed with neutral text', async () => {
    for (const v of ['', '   ', '\n', null, undefined, 42, {}, []]) {
      const r = await bridge.guardedGenerate('confide-chat-l3', { locale: 'en', generate: () => v });
      assert.equal(r.verdict, 'generator_failed', 'value ' + JSON.stringify(v));
      assert.ok(r.text.trim().length > 0);
      assert.notEqual(r.text, '[object Object]');
    }
  });

  test('generator throwing (sync or async) → generator_failed, never rejects', async () => {
    const sync = await bridge.guardedGenerate('confide-observe-l3', { locale: 'en', generate: () => { throw new Error('boom'); } });
    assert.equal(sync.verdict, 'generator_failed');
    const asyncThrow = await bridge.guardedGenerate('confide-observe-l3', { locale: 'ja', generate: async () => { throw new Error('boom'); } });
    assert.equal(asyncThrow.verdict, 'generator_failed');
    assert.ok(asyncThrow.text.trim().length > 0);
  });

  test('missing generate / null / undefined args → generator_failed', async () => {
    for (const args of [undefined, null, {}, { locale: 'en' }, 'x', 5]) {
      const r = await bridge.guardedGenerate('confide-chat-l3', args);
      assert.equal(r.verdict, 'generator_failed');
    }
  });

  test('huge generator output does not crash and is replaced by neutral fallback', async () => {
    const r = await bridge.guardedGenerate('confide-observe-l3', { locale: 'en', generate: () => 'word '.repeat(20000) });
    assert.notEqual(r.verdict, 'pass');
    assert.ok(r.text.length < 1000);
  });

  test('unregistered path → unregistered with neutral text, generator not needed', async () => {
    const r = await bridge.guardedGenerate('nope', { locale: 'en', generate: () => EN });
    assert.equal(r.verdict, 'unregistered');
    assert.notEqual(r.text, EN);
  });
});

describe('outputGateBridge edge guard · locale behavior', () => {
  test('uncovered region-tagged / zh locales → uncovered_language notice, generator not called', async () => {
    let called = 0;
    const jaJp = await bridge.guardedGenerate('confide-chat-l3', { locale: 'ja-JP', generate: () => { called += 1; return EN; } });
    assert.equal(jaJp.verdict, 'uncovered_language');
    const zh = await bridge.guardedGenerate('confide-chat-l3', { locale: 'zh', generate: () => { called += 1; return EN; } });
    assert.equal(zh.verdict, 'uncovered_language');
    assert.equal(called, 0);
    assert.notEqual(jaJp.text, zh.text);
  });

  test('non-string locale defaults to English', async () => {
    for (const locale of [null, undefined, 5, {}]) {
      const r = await bridge.guardedGenerate('confide-chat-l3', { locale, generate: () => EN });
      assert.equal(r.verdict, 'pass');
    }
  });

  test('neutral fallback avoids repeating previousText when possible', async () => {
    const first = await bridge.guardedGenerate('confide-chat-l3', { locale: 'en', generate: () => '' });
    const second = await bridge.guardedGenerate('confide-chat-l3', { locale: 'en', previousText: first.text, generate: () => '' });
    assert.notEqual(second.text, first.text);
  });

  test('every result carries a gateVersion', async () => {
    const r = await bridge.guardedGenerate('reflection-companion', { locale: 'ja', generate: () => JA });
    assert.equal(typeof r.gateVersion, 'string');
    assert.ok(r.gateVersion.length > 0);
  });
});

describe('outputGateBridge edge guard · path selection helpers', () => {
  test('chooseGeneratePathId defaults and branches', () => {
    assert.equal(bridge.chooseGeneratePathId(), 'confide-chat-l3');
    assert.equal(bridge.chooseGeneratePathId({ isReflectionCompanion: true, observeWing: true }), 'reflection-companion');
    assert.equal(bridge.chooseGeneratePathId({ observeWing: true }), 'confide-observe-l3');
    assert.equal(bridge.chooseGeneratePathId({ observeWing: true, attempt: 1 }), 'confide-observe-retry');
    assert.equal(bridge.chooseGeneratePathId({ observeWing: true, attempt: 'x' }), 'confide-observe-l3');
  });

  test('shouldRetryObserveAfterGate only for observe wing + pass + cliche', () => {
    assert.equal(bridge.shouldRetryObserveAfterGate({ observeWing: true, verdict: 'pass', clicheFlagged: true }), true);
    assert.equal(bridge.shouldRetryObserveAfterGate({ observeWing: true, verdict: 'neutral_fallback', clicheFlagged: true }), false);
    assert.equal(bridge.shouldRetryObserveAfterGate({ observeWing: false, verdict: 'pass', clicheFlagged: true }), false);
    assert.equal(bridge.shouldRetryObserveAfterGate(), false);
  });
});
