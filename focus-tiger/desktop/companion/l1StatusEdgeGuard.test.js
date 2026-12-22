/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for desktop/companion/l1Status.js (L1 companion status reducer / NDJSON parse).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANION_L1_PHASES,
  COMPANION_L1_EMBEDDING_SHADOW_PHASES,
  isEmbeddingShadowPhase,
  createCompanionStatus,
  applyCompanionEvent,
  parseCompanionNdjsonLine
} from './l1Status.js';

const idle = () => createCompanionStatus();

describe('l1Status edge guard · initial snapshot', () => {
  test('defaults and fresh object each call', () => {
    assert.deepEqual(idle(), { phase: 'idle', focusing: false, received: null, total: null, error: null, generateEnabled: false });
    assert.notEqual(idle(), idle());
    assert.equal(Object.isFrozen(COMPANION_L1_PHASES), true);
    assert.equal(Object.isFrozen(COMPANION_L1_EMBEDDING_SHADOW_PHASES), true);
  });
});

describe('l1Status edge guard · progress events', () => {
  test('numeric strings are coerced; idle moves to downloading', () => {
    const s = applyCompanionEvent(idle(), { event: 'progress', received: '10', total: '100' });
    assert.equal(s.phase, 'downloading');
    assert.equal(s.received, 10);
    assert.equal(s.total, 100);
  });

  test('NaN / negative / infinite / missing values keep previous values', () => {
    const base = { ...idle(), phase: 'downloading', received: 5, total: 50 };
    for (const ev of [
      { event: 'progress', received: 'abc', total: 'x' },
      { event: 'progress', received: -5, total: -1 },
      { event: 'progress', received: Infinity, total: Infinity },
      { event: 'progress', received: NaN, total: NaN },
      { event: 'progress' },
      { event: 'progress', received: {}, total: [] }
    ]) {
      const s = applyCompanionEvent(base, ev);
      assert.equal(s.received, 5, JSON.stringify(ev));
      assert.equal(s.total, 50, JSON.stringify(ev));
    }
  });

  test('total of 0 is not accepted; received of 0 is accepted', () => {
    const s = applyCompanionEvent({ ...idle(), total: 9 }, { event: 'progress', received: 0, total: 0 });
    assert.equal(s.received, 0);
    assert.equal(s.total, 9);
  });

  test('progress while ready is ignored (same reference)', () => {
    const ready = { ...idle(), phase: 'ready' };
    assert.equal(applyCompanionEvent(ready, { event: 'progress', received: 1, total: 2 }), ready);
  });
});

describe('l1Status edge guard · status phase events', () => {
  test('shadow embedding phases are ignored', () => {
    const s = idle();
    for (const phase of COMPANION_L1_EMBEDDING_SHADOW_PHASES) assert.equal(applyCompanionEvent(s, { event: 'status', phase }), s);
  });

  test('unknown or non-string phases are ignored', () => {
    const s = idle();
    for (const phase of ['weird', '', 'READY']) assert.equal(applyCompanionEvent(s, { event: 'status', phase }), s);
    for (const phase of [5, null, {}, ['ready'], undefined]) assert.deepEqual(applyCompanionEvent(s, { event: 'status', phase }), s);
  });

  test('ready is not downgraded by late downloading / loading', () => {
    const ready = { ...idle(), phase: 'ready' };
    assert.equal(applyCompanionEvent(ready, { event: 'status', phase: 'downloading' }), ready);
    assert.equal(applyCompanionEvent(ready, { event: 'status', phase: 'loading' }), ready);
    assert.equal(applyCompanionEvent(ready, { event: 'status', phase: 'error', message: 'late' }).phase, 'error');
  });

  test('error phase records message; leaving error clears it', () => {
    const e = applyCompanionEvent(idle(), { event: 'status', phase: 'error', message: { a: 1 } });
    assert.equal(e.phase, 'error');
    assert.equal(e.error, '[object Object]');
    const noMsg = applyCompanionEvent({ ...idle(), phase: 'error', error: 'old' }, { event: 'status', phase: 'error' });
    assert.equal(noMsg.error, 'old');
    assert.equal(applyCompanionEvent(e, { event: 'status', phase: 'loading' }).error, null);
  });

  test('loading / idle / unloading reset progress counters', () => {
    for (const phase of ['loading', 'idle', 'unloading']) {
      const s = applyCompanionEvent({ ...idle(), phase: 'downloading', received: 3, total: 4 }, { event: 'status', phase });
      assert.equal(s.received, null);
      assert.equal(s.total, null);
    }
  });
});

describe('l1Status edge guard · lifecycle and malformed events', () => {
  test('ready / unloaded / error events', () => {
    assert.equal(applyCompanionEvent(idle(), { event: 'ready' }).phase, 'ready');
    const u = applyCompanionEvent({ ...idle(), phase: 'ready', received: 1, total: 2 }, { event: 'unloaded' });
    assert.deepEqual([u.phase, u.received, u.total], ['idle', null, null]);
    assert.equal(applyCompanionEvent(idle(), { event: 'error' }).error, 'companion_error');
    assert.equal(applyCompanionEvent(idle(), { event: 'error', message: 0 }).error, 'companion_error');
  });

  test('null / undefined / unknown / prototype-named events leave a copy with generateEnabled false', () => {
    for (const ev of [null, undefined, {}, { event: 'nope' }, JSON.parse('{"event":"__proto__"}'), { event: 'toString' }, { event: 'constructor' }]) {
      const s = applyCompanionEvent({ ...idle(), generateEnabled: true }, ev);
      assert.equal(s.phase, 'idle');
      assert.equal(s.generateEnabled, false);
    }
  });

  test('generated / generate_error return the same snapshot (runtime overlays generateEnabled)', () => {
    const s = { ...idle(), phase: 'ready', generateEnabled: true };
    assert.equal(applyCompanionEvent(s, { event: 'generated' }), s);
    assert.equal(applyCompanionEvent(s, { event: 'generate_error' }), s);
  });

  test('input status is not mutated', () => {
    const s = idle();
    const copy = JSON.stringify(s);
    applyCompanionEvent(s, { event: 'ready' });
    applyCompanionEvent(s, { event: 'progress', received: 1, total: 2 });
    assert.equal(JSON.stringify(s), copy);
  });

  test('null / undefined status yields a partial snapshot without throwing (runtime always passes a status)', () => {
    for (const s of [null, undefined]) {
      const out = applyCompanionEvent(s, { event: 'ready' });
      assert.equal(out.phase, 'ready');
      assert.equal(out.generateEnabled, false);
    }
  });

  test('extra fields on status are preserved', () => {
    const s = applyCompanionEvent({ ...idle(), extra: 'keep' }, { event: 'ready' });
    assert.equal(s.extra, 'keep');
  });
});

describe('l1Status edge guard · parseCompanionNdjsonLine', () => {
  test('blank / invalid / non-object JSON → null', () => {
    for (const line of ['', '   ', '\n', 'null', '[]', '[1]', '5', '"s"', 'true', '{bad', undefined, null]) {
      assert.equal(parseCompanionNdjsonLine(line), null, JSON.stringify(line));
    }
  });

  test('object JSON is returned; surrounding whitespace trimmed', () => {
    assert.deepEqual(parseCompanionNdjsonLine('  {"event":"ready"} \n'), { event: 'ready' });
  });

  test('__proto__ key in JSON does not pollute Object.prototype', () => {
    const o = parseCompanionNdjsonLine('{"__proto__":{"polluted":true}}');
    assert.equal(Object.getPrototypeOf(o), Object.prototype);
    assert.equal({}.polluted, undefined);
  });

  test('non-string input does not throw', () => {
    for (const v of [5, {}, [], true]) assert.doesNotThrow(() => parseCompanionNdjsonLine(v));
  });

  test('isEmbeddingShadowPhase only for string embedding_ prefix', () => {
    assert.equal(isEmbeddingShadowPhase('embedding_x'), true);
    for (const v of [null, undefined, 5, 'Embedding_x', {}]) assert.equal(isEmbeddingShadowPhase(v), false);
  });
});
