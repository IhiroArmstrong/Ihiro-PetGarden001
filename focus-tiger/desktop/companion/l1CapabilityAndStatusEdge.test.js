/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge coverage for l1Capability (RAM gate + lab force flags) and
// l1Status (status aggregation + NDJSON line parsing). Pure functions only.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isCompanionL1Allowed } from './l1Capability.js';
import { L0_LOW_SPEC_TOTAL_MEM_MB } from './l0Config.js';
import {
  COMPANION_L1_PHASES,
  applyCompanionEvent,
  createCompanionStatus,
  isEmbeddingShadowPhase,
  parseCompanionNdjsonLine
} from './l1Status.js';

const MB = 1024 * 1024;
const GIB = 1024 * MB;

describe('l1Capability edges', () => {
  it('treats missing / non-finite / non-positive memory as low-spec (hidden)', () => {
    for (const m of [undefined, null, NaN, 0, -1, -GIB, Infinity, -Infinity, 'abc', {}, []]) {
      assert.equal(isCompanionL1Allowed({ totalMemBytes: m, env: {} }), false, String(m));
    }
    assert.equal(isCompanionL1Allowed(), false);
    assert.equal(isCompanionL1Allowed({}), false);
  });

  it('uses the inclusive 8704 MiB low-spec threshold', () => {
    assert.equal(L0_LOW_SPEC_TOTAL_MEM_MB, 8704);
    const edge = L0_LOW_SPEC_TOTAL_MEM_MB * MB;
    assert.equal(isCompanionL1Allowed({ totalMemBytes: edge, env: {} }), false);
    assert.equal(isCompanionL1Allowed({ totalMemBytes: edge + 1, env: {} }), true);
    assert.equal(isCompanionL1Allowed({ totalMemBytes: 8 * GIB, env: {} }), false);
    assert.equal(isCompanionL1Allowed({ totalMemBytes: 16 * GIB, env: {} }), true);
  });

  it('accepts numeric strings for memory the same as numbers', () => {
    assert.equal(isCompanionL1Allowed({ totalMemBytes: String(16 * GIB), env: {} }), true);
    assert.equal(isCompanionL1Allowed({ totalMemBytes: String(8 * GIB), env: {} }), false);
  });

  it('FORCE_OFF wins over FORCE_ON and over ample memory', () => {
    assert.equal(
      isCompanionL1Allowed({
        totalMemBytes: 16 * GIB,
        env: { FT_COMPANION_L1_FORCE_OFF: '1', FT_COMPANION_L1_FORCE_ON: '1' }
      }),
      false
    );
    assert.equal(
      isCompanionL1Allowed({ totalMemBytes: undefined, env: { FT_COMPANION_L1_FORCE_OFF: '1' } }),
      false
    );
  });

  it('FORCE_ON only honours the exact string "1"', () => {
    assert.equal(
      isCompanionL1Allowed({ totalMemBytes: 8 * GIB, env: { FT_COMPANION_L1_FORCE_ON: '1' } }),
      true
    );
    for (const v of [true, 1, 'true', 'yes', ' 1', '']) {
      assert.equal(
        isCompanionL1Allowed({ totalMemBytes: 8 * GIB, env: { FT_COMPANION_L1_FORCE_ON: v } }),
        false,
        String(v)
      );
    }
  });

  it('tolerates a null env', () => {
    assert.equal(isCompanionL1Allowed({ totalMemBytes: 16 * GIB, env: null }), true);
  });
});

describe('l1Status edges', () => {
  it('creates a clean idle status', () => {
    assert.deepEqual(createCompanionStatus(), {
      phase: 'idle',
      focusing: false,
      received: null,
      total: null,
      error: null,
      generateEnabled: false
    });
    assert.equal(Object.isFrozen(COMPANION_L1_PHASES), true);
  });

  it('ignores null / undefined / unknown events without throwing', () => {
    const st = createCompanionStatus();
    for (const ev of [null, undefined, {}, { event: 'nope' }]) {
      const next = applyCompanionEvent(st, ev);
      assert.equal(next.phase, 'idle');
    }
  });

  it('progress moves idle to downloading and keeps prior counters on bad input', () => {
    let st = applyCompanionEvent(createCompanionStatus(), {
      event: 'progress',
      received: 10,
      total: 100
    });
    assert.equal(st.phase, 'downloading');
    assert.equal(st.received, 10);
    assert.equal(st.total, 100);
    st = applyCompanionEvent(st, { event: 'progress', received: 'x', total: 0 });
    assert.equal(st.received, 10);
    assert.equal(st.total, 100);
    st = applyCompanionEvent(st, { event: 'progress', received: '20', total: '200' });
    assert.equal(st.received, 20);
    assert.equal(st.total, 200);
  });

  it('progress never touches a ready main model (shadow download guard)', () => {
    const st = { ...createCompanionStatus(), phase: 'ready' };
    const next = applyCompanionEvent(st, { event: 'progress', received: 1, total: 2 });
    assert.equal(next, st);
  });

  it('embedding shadow phases and unknown phases never change visible status', () => {
    assert.equal(isEmbeddingShadowPhase('embedding_loading'), true);
    assert.equal(isEmbeddingShadowPhase(null), false);
    const st = { ...createCompanionStatus(), phase: 'loading' };
    for (const phase of ['embedding_downloading', 'embedding_loading', 'bogus', '__proto__', '']) {
      assert.deepEqual(applyCompanionEvent(st, { event: 'status', phase }), st, phase);
    }
    assert.deepEqual(applyCompanionEvent(st, { event: 'status', phase: 3 }), st);
  });

  it('ready is not downgraded by late downloading / loading status', () => {
    const st = { ...createCompanionStatus(), phase: 'ready' };
    assert.equal(applyCompanionEvent(st, { event: 'status', phase: 'downloading' }), st);
    assert.equal(applyCompanionEvent(st, { event: 'status', phase: 'loading' }), st);
    assert.equal(applyCompanionEvent(st, { event: 'status', phase: 'unloading' }).phase, 'unloading');
  });

  it('error status records a string message and later non-error phases clear it', () => {
    let st = applyCompanionEvent(createCompanionStatus(), {
      event: 'status',
      phase: 'error',
      message: new Error('boom')
    });
    assert.equal(st.phase, 'error');
    assert.equal(typeof st.error, 'string');
    st = applyCompanionEvent(st, { event: 'status', phase: 'loading' });
    assert.equal(st.error, null);
    assert.equal(st.received, null);
  });

  it('ready / error events and generate events behave as specified', () => {
    let st = applyCompanionEvent({ ...createCompanionStatus(), phase: 'error', error: 'e' }, { event: 'ready' });
    assert.equal(st.phase, 'ready');
    assert.equal(st.error, null);
    st = applyCompanionEvent(st, { event: 'error' });
    assert.equal(st.phase, 'error');
    assert.equal(st.error, 'companion_error');
    st = applyCompanionEvent(st, { event: 'error', message: 42 });
    assert.equal(st.error, '42');
    const before = st;
    assert.equal(applyCompanionEvent(st, { event: 'generated' }), before);
    assert.equal(applyCompanionEvent(st, { event: 'generate_error' }), before);
  });

  it('always resets generateEnabled to false (runtime overlays it)', () => {
    const st = { ...createCompanionStatus(), generateEnabled: true };
    assert.equal(applyCompanionEvent(st, { event: 'progress' }).generateEnabled, false);
  });

  it('does not mutate the input status object', () => {
    const st = createCompanionStatus();
    const copy = { ...st };
    applyCompanionEvent(st, { event: 'ready' });
    assert.deepEqual(st, copy);
  });

  it('parseCompanionNdjsonLine accepts only plain objects', () => {
    assert.deepEqual(parseCompanionNdjsonLine('  {"event":"ready"}  '), { event: 'ready' });
    for (const line of ['', '   ', null, undefined, '{bad', '123', '"s"', 'true', 'null', '[1]', '[]']) {
      assert.equal(parseCompanionNdjsonLine(line), null, String(line));
    }
  });
});
