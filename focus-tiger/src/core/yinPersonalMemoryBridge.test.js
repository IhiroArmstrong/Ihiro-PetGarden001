/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 7 — direct unit tests for
 * yinPersonalMemoryBridge.js (UJ-24 阿寅记得我：What Yin remembers 与本机成长日记，
 * F-138 记住你说过的并轻轻回应).
 *
 * Renderer-side bridge to the Electron-only Yin Personal Memory store. Locks:
 *  - Web / no-bridge shells resolve to "no bridge" and every call falls back
 *    to the empty normalized state;
 *  - a partial bridge (any required method missing) is treated as no bridge;
 *  - bridge results are always normalized through the schema;
 *  - bridge rejections never propagate (silent fallback).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  getYinPersonalMemoryBridge,
  hasYinPersonalMemoryBridge,
  fetchYinPersonalMemoryState,
  saveYinPersonalMemoryConsent,
  rememberYinPersonalMemoryFromConfide,
  forgetYinPersonalMemoryEntry,
  recordYinPersonalMemoryOptOut,
  suppressYinPersonalMemoryPostRecall
} from './yinPersonalMemoryBridge.js';
import { emptyYinPersonalMemoryState } from './yinPersonalMemory/yinPersonalMemorySchema.js';

const METHODS = [
  'getState',
  'setConsent',
  'rememberFromConfide',
  'recordOptOut',
  'suppressPostRecallFromConfide',
  'forget'
];

function makeGlobal(overrides = {}, { omit = [] } = {}) {
  const calls = [];
  const memory = {};
  for (const m of METHODS) {
    if (omit.includes(m)) continue;
    memory[m] = async (...args) => {
      calls.push([m, ...args]);
      if (Object.prototype.hasOwnProperty.call(overrides, m)) {
        const v = overrides[m];
        if (v instanceof Error) throw v;
        return typeof v === 'function' ? v(...args) : v;
      }
      return {
        schemaVersion: 1,
        consent: 'granted',
        consentedAt: '2026-12-22T00:00:00.000Z',
        memories: []
      };
    };
  }
  return { globalObj: { desktopShell: { isDesktop: true, yinPersonalMemory: memory } }, calls, memory };
}

const EMPTY = emptyYinPersonalMemoryState();

describe('yinPersonalMemoryBridge · bridge detection', () => {
  it('returns null when there is no desktopShell', () => {
    assert.equal(getYinPersonalMemoryBridge({}), null);
    assert.equal(hasYinPersonalMemoryBridge({}), false);
  });

  it('returns null for null / undefined global', () => {
    assert.equal(getYinPersonalMemoryBridge(null), null);
    assert.equal(getYinPersonalMemoryBridge(undefined), null);
  });

  it('returns null when desktopShell is not an object', () => {
    assert.equal(getYinPersonalMemoryBridge({ desktopShell: 'yes' }), null);
    assert.equal(getYinPersonalMemoryBridge({ desktopShell: null }), null);
  });

  it('returns null when desktopShell has no yinPersonalMemory', () => {
    assert.equal(getYinPersonalMemoryBridge({ desktopShell: { isDesktop: true } }), null);
  });

  it('returns null when reading desktopShell throws', () => {
    const g = {};
    Object.defineProperty(g, 'desktopShell', {
      get() {
        throw new Error('blocked');
      }
    });
    assert.equal(getYinPersonalMemoryBridge(g), null);
  });

  it('returns the bridge when all six methods exist', () => {
    const { globalObj, memory } = makeGlobal();
    assert.equal(getYinPersonalMemoryBridge(globalObj), memory);
    assert.equal(hasYinPersonalMemoryBridge(globalObj), true);
  });

  for (const m of METHODS) {
    it('treats a bridge missing ' + m + ' as no bridge', () => {
      const { globalObj } = makeGlobal({}, { omit: [m] });
      assert.equal(getYinPersonalMemoryBridge(globalObj), null);
      assert.equal(hasYinPersonalMemoryBridge(globalObj), false);
    });
  }

  it('treats a non-function method as missing', () => {
    const { globalObj, memory } = makeGlobal();
    memory.forget = 'nope';
    assert.equal(getYinPersonalMemoryBridge(globalObj), null);
  });

  it('defaults to globalThis (no desktop shell in node → null)', () => {
    assert.equal(getYinPersonalMemoryBridge(), null);
    assert.equal(hasYinPersonalMemoryBridge(), false);
  });
});

describe('yinPersonalMemoryBridge · no-bridge fallbacks', () => {
  it('every async call resolves to the empty normalized state without a bridge', async () => {
    const g = {};
    assert.deepEqual(await fetchYinPersonalMemoryState(g), EMPTY);
    assert.deepEqual(await saveYinPersonalMemoryConsent(true, g), EMPTY);
    assert.deepEqual(await rememberYinPersonalMemoryFromConfide({ userText: 'x' }, g), EMPTY);
    assert.deepEqual(await forgetYinPersonalMemoryEntry('m1', g), EMPTY);
    assert.deepEqual(await recordYinPersonalMemoryOptOut({ turnId: 't1' }, g), EMPTY);
    assert.deepEqual(
      await suppressYinPersonalMemoryPostRecall({ previousTurnOrdinal: 1, currentTurnOrdinal: 2 }, g),
      { state: EMPTY, outcome: 'no_match' }
    );
  });

  it('default globalThis path also falls back safely in node', async () => {
    assert.deepEqual(await fetchYinPersonalMemoryState(), EMPTY);
    assert.deepEqual(await saveYinPersonalMemoryConsent(false), EMPTY);
  });
});

describe('yinPersonalMemoryBridge · fetchYinPersonalMemoryState', () => {
  it('normalizes bridge state (drops invalid consent)', async () => {
    const { globalObj } = makeGlobal({
      getState: { schemaVersion: 1, consent: 'maybe', consentedAt: '2026-01-01', memories: 'x' }
    });
    const s = await fetchYinPersonalMemoryState(globalObj);
    assert.equal(s.consent, null);
    assert.equal(s.consentedAt, null);
    assert.deepEqual(s.memories, []);
  });

  it('passes through granted consent', async () => {
    const { globalObj, calls } = makeGlobal();
    const s = await fetchYinPersonalMemoryState(globalObj);
    assert.equal(s.consent, 'granted');
    assert.deepEqual(calls, [['getState']]);
  });

  it('returns empty state when bridge returns garbage', async () => {
    for (const v of [null, undefined, 'str', 42]) {
      const { globalObj } = makeGlobal({ getState: () => v });
      assert.deepEqual(await fetchYinPersonalMemoryState(globalObj), EMPTY);
    }
  });

  it('swallows bridge rejection', async () => {
    const { globalObj } = makeGlobal({ getState: new Error('ipc down') });
    assert.deepEqual(await fetchYinPersonalMemoryState(globalObj), EMPTY);
  });
});

describe('yinPersonalMemoryBridge · saveYinPersonalMemoryConsent', () => {
  it('coerces truthy granted to boolean true', async () => {
    const { globalObj, calls } = makeGlobal({ setConsent: { consent: 'granted', consentedAt: 'x' } });
    const s = await saveYinPersonalMemoryConsent(1, globalObj);
    assert.deepEqual(calls, [['setConsent', true]]);
    assert.equal(s.consent, 'granted');
  });

  it('coerces falsy values to boolean false', async () => {
    for (const v of [0, '', null, undefined, false]) {
      const { globalObj, calls } = makeGlobal({ setConsent: { consent: 'denied' } });
      const s = await saveYinPersonalMemoryConsent(v, globalObj);
      assert.deepEqual(calls, [['setConsent', false]]);
      assert.equal(s.consent, 'denied');
    }
  });

  it('swallows bridge rejection', async () => {
    const { globalObj } = makeGlobal({ setConsent: new Error('fail') });
    assert.deepEqual(await saveYinPersonalMemoryConsent(true, globalObj), EMPTY);
  });
});

describe('yinPersonalMemoryBridge · rememberYinPersonalMemoryFromConfide', () => {
  const payload = {
    userText: 'I like quiet mornings',
    route: 'confide_fallback',
    replySource: 'l3',
    turnOrdinal: 3
  };

  it('forwards the payload object unchanged', async () => {
    const { globalObj, calls } = makeGlobal();
    await rememberYinPersonalMemoryFromConfide(payload, globalObj);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'rememberFromConfide');
    assert.equal(calls[0][1], payload);
  });

  it('replaces non-object payloads with an empty object', async () => {
    for (const p of [null, undefined, 'text', 7]) {
      const { globalObj, calls } = makeGlobal();
      await rememberYinPersonalMemoryFromConfide(p, globalObj);
      assert.deepEqual(calls, [['rememberFromConfide', {}]]);
    }
  });

  it('swallows bridge rejection', async () => {
    const { globalObj } = makeGlobal({ rememberFromConfide: new Error('fail') });
    assert.deepEqual(await rememberYinPersonalMemoryFromConfide(payload, globalObj), EMPTY);
  });
});

describe('yinPersonalMemoryBridge · forgetYinPersonalMemoryEntry', () => {
  it('forwards a string memory id', async () => {
    const { globalObj, calls } = makeGlobal();
    await forgetYinPersonalMemoryEntry('mem-1', globalObj);
    assert.deepEqual(calls, [['forget', 'mem-1']]);
  });

  it('replaces a non-string id with an empty string', async () => {
    for (const id of [null, undefined, 5, {}]) {
      const { globalObj, calls } = makeGlobal();
      await forgetYinPersonalMemoryEntry(id, globalObj);
      assert.deepEqual(calls, [['forget', '']]);
    }
  });

  it('returns the normalized post-forget state', async () => {
    const { globalObj } = makeGlobal({ forget: { consent: 'granted', memories: [] } });
    const s = await forgetYinPersonalMemoryEntry('mem-1', globalObj);
    assert.equal(s.consent, 'granted');
  });

  it('swallows bridge rejection', async () => {
    const { globalObj } = makeGlobal({ forget: new Error('fail') });
    assert.deepEqual(await forgetYinPersonalMemoryEntry('m', globalObj), EMPTY);
  });
});

describe('yinPersonalMemoryBridge · recordYinPersonalMemoryOptOut', () => {
  it('forwards the opt-out payload', async () => {
    const { globalObj, calls } = makeGlobal();
    const p = { turnId: 't1', scope: 'turn', at: '2026-12-22T00:00:00.000Z' };
    await recordYinPersonalMemoryOptOut(p, globalObj);
    assert.equal(calls[0][0], 'recordOptOut');
    assert.equal(calls[0][1], p);
  });

  it('replaces non-object payloads with an empty object', async () => {
    const { globalObj, calls } = makeGlobal();
    await recordYinPersonalMemoryOptOut(null, globalObj);
    assert.deepEqual(calls, [['recordOptOut', {}]]);
  });

  it('normalizes returned opt-outs (drops malformed rows)', async () => {
    const { globalObj } = makeGlobal({
      recordOptOut: {
        rememberOptOuts: [
          { turnId: 't1', scope: 'turn', at: '2026-12-22T00:00:00.000Z' },
          { turnId: '', scope: 'bogus' },
          null
        ]
      }
    });
    const s = await recordYinPersonalMemoryOptOut({ turnId: 't1' }, globalObj);
    assert.equal(s.rememberOptOuts.length <= 1, true);
  });

  it('swallows bridge rejection', async () => {
    const { globalObj } = makeGlobal({ recordOptOut: new Error('fail') });
    assert.deepEqual(await recordYinPersonalMemoryOptOut({ turnId: 't' }, globalObj), EMPTY);
  });
});

describe('yinPersonalMemoryBridge · suppressYinPersonalMemoryPostRecall', () => {
  const payload = { previousTurnOrdinal: 2, currentTurnOrdinal: 3 };

  for (const outcome of ['suppressed', 'turn_opt_out', 'no_match']) {
    it('keeps known outcome ' + outcome, async () => {
      const { globalObj, calls } = makeGlobal({
        suppressPostRecallFromConfide: { state: { consent: 'granted' }, outcome }
      });
      const r = await suppressYinPersonalMemoryPostRecall(payload, globalObj);
      assert.equal(r.outcome, outcome);
      assert.equal(r.state.consent, 'granted');
      assert.equal(calls[0][1], payload);
    });
  }

  it('maps an unknown outcome to no_match', async () => {
    const { globalObj } = makeGlobal({
      suppressPostRecallFromConfide: { state: { consent: 'denied' }, outcome: 'weird' }
    });
    const r = await suppressYinPersonalMemoryPostRecall(payload, globalObj);
    assert.deepEqual(r, { state: { ...EMPTY, consent: 'denied' }, outcome: 'no_match' });
  });

  it('maps a missing outcome to no_match', async () => {
    const { globalObj } = makeGlobal({ suppressPostRecallFromConfide: { state: null } });
    const r = await suppressYinPersonalMemoryPostRecall(payload, globalObj);
    assert.deepEqual(r, { state: EMPTY, outcome: 'no_match' });
  });

  it('treats a bare state (no "state" key) as the state with no_match', async () => {
    const { globalObj } = makeGlobal({ suppressPostRecallFromConfide: { consent: 'granted' } });
    const r = await suppressYinPersonalMemoryPostRecall(payload, globalObj);
    assert.equal(r.outcome, 'no_match');
    assert.equal(r.state.consent, 'granted');
  });

  it('treats non-object results as empty state + no_match', async () => {
    for (const v of [null, 'x', undefined]) {
      const { globalObj } = makeGlobal({ suppressPostRecallFromConfide: () => v });
      assert.deepEqual(await suppressYinPersonalMemoryPostRecall(payload, globalObj), {
        state: EMPTY,
        outcome: 'no_match'
      });
    }
  });

  it('replaces a non-object payload with an empty object', async () => {
    const { globalObj, calls } = makeGlobal({
      suppressPostRecallFromConfide: { state: {}, outcome: 'suppressed' }
    });
    await suppressYinPersonalMemoryPostRecall(undefined, globalObj);
    assert.deepEqual(calls, [['suppressPostRecallFromConfide', {}]]);
  });

  it('swallows bridge rejection', async () => {
    const { globalObj } = makeGlobal({ suppressPostRecallFromConfide: new Error('fail') });
    assert.deepEqual(await suppressYinPersonalMemoryPostRecall(payload, globalObj), {
      state: EMPTY,
      outcome: 'no_match'
    });
  });
});
