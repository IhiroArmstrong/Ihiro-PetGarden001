/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards for the Yin personalization engine, personal memory bridge,
 * YPE sync / pack / signals and cloud personalization consent.
 * Storage keys are always taken from exported constants (no key literals).
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  YPE_COMPANION_STYLE_STORAGE_KEY,
  evaluateYinPersonalizationPolicy,
  normalizeYpeCompanionStyle,
  readYpeCompanionStyle,
  writeYpeCompanionStyle,
  ypeBuildJourneyInsights,
  ypeRetrieveMemories,
  ypeSortWithOptionalRankHints
} from './yinPersonalizationEngine.js';
import {
  fetchYinPersonalMemoryState,
  forgetYinPersonalMemoryEntry,
  getYinPersonalMemoryBridge,
  hasYinPersonalMemoryBridge,
  rememberYinPersonalMemoryFromConfide,
  saveYinPersonalMemoryConsent,
  suppressYinPersonalMemoryPostRecall
} from './yinPersonalMemoryBridge.js';
import { emptyYinPersonalMemoryState } from './yinPersonalMemory/yinPersonalMemorySchema.js';
import {
  flushYpePersonalizationDelete,
  flushYpePersonalizationIngest,
  resetYpePersonalizationSyncForTests,
  scheduleYpePersonalizationIngest,
  setYpePersonalizationBusyProbe
} from './ypePersonalizationSync.js';
import {
  YPE_PERSONALIZATION_PACK_STORAGE_KEY,
  discardCachedPersonalizationPack,
  readCachedPersonalizationPack,
  sanitizePatternInsights,
  validatePersonalizationStatePack,
  writeCachedPersonalizationPack
} from './ypePersonalizationPack.js';
import {
  buildYpePersonalizationSignals,
  deriveInterventionPreference,
  windowStartDateKey
} from './ypePersonalizationSignals.js';
import {
  YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY,
  clearYpePendingDelete,
  getActiveYpeProfileId,
  isYpeCloudPersonalizationConsentEnabled,
  normalizeYpeCloudPersonalizationConsentState,
  patchYpeCloudPersonalizationSyncMeta,
  readYpeCloudPersonalizationConsentState,
  setYpeCloudPersonalizationConsent
} from './ypeCloudPersonalizationConsent.js';
import { JOURNEY_LOG_STORAGE_KEY } from './journeyLogGate.js';
import { PRACTICE_DAYS_STORAGE_KEY } from './PracticeDaysStore.js';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function quotaError() {
  const err = new Error('QuotaExceededError');
  err.name = 'QuotaExceededError';
  return err;
}

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));

const VALID_PACK = {
  schemaVersion: 1,
  packVersion: 2,
  issuedAt: '2026-08-26T00:00:00.000Z',
  expiresAt: '2099-01-01T00:00:00.000Z',
  companionStyle: 'default',
  patternInsights: []
};

// ---------------------------------------------------------------- engine

describe('yinPersonalizationEngine edge guards', () => {
  it('normalizes prototype-like and non-string styles to default', () => {
    for (const v of ['__proto__', 'constructor', 'toString', 'WARM', '', 1, null, undefined, {}, ['warm']]) {
      assert.equal(normalizeYpeCompanionStyle(v), 'default');
    }
    assert.equal(normalizeYpeCompanionStyle('quiet'), 'quiet');
  });

  it('read/write style survive missing, throwing and quota-full storage', () => {
    assert.equal(readYpeCompanionStyle(null), 'default');
    assert.equal(readYpeCompanionStyle({}), 'default');
    assert.equal(readYpeCompanionStyle({ getItem() { throw new Error('SecurityError'); } }), 'default');
    const full = {
      getItem: () => null,
      setItem: () => { throw quotaError(); },
      removeItem: () => { throw quotaError(); }
    };
    assert.equal(writeYpeCompanionStyle(full, 'warm'), 'warm');
    assert.equal(writeYpeCompanionStyle(null, 'bogus'), 'default');
    const s = memoryStorage();
    assert.equal(writeYpeCompanionStyle(s, 'quiet'), 'quiet');
    assert.equal(s.map.get(YPE_COMPANION_STYLE_STORAGE_KEY), 'quiet');
    assert.equal(readYpeCompanionStyle(s), 'quiet');
    writeYpeCompanionStyle(s, 'default');
    assert.equal(s.map.has(YPE_COMPANION_STYLE_STORAGE_KEY), false);
  });

  it('rank hints ignore prototype keys, non-finite hints and null rows', () => {
    const entries = [{ id: 'a' }, { id: 'b' }, { id: '__proto__' }];
    const sorted = ypeSortWithOptionalRankHints(entries, [
      null,
      { memoryId: '__proto__', rankHint: 5 },
      { memoryId: 'b', rankHint: Number.NaN },
      { memoryId: 'b', rankHint: Infinity }
    ]);
    assert.deepEqual(sorted.map((e) => e.id), ['__proto__', 'a', 'b']);
    assert.deepEqual(ypeSortWithOptionalRankHints(null, null), []);
    assert.deepEqual(ypeSortWithOptionalRankHints(undefined, [{ memoryId: 'x', rankHint: 1 }]), []);
  });

  it('retrieve tolerates corrupt state, non-string text and non-array excludes', () => {
    for (const state of [null, 'bad', 42, [], { memories: 'x' }]) {
      const r = ypeRetrieveMemories({ state, userText: null, sessionExcludeIds: 'nope', rankHints: {} });
      assert.deepEqual(r, { entries: [], summaries: [], ids: [] });
    }
    assert.deepEqual(
      ypeRetrieveMemories({ skipYpeOnSafety: true, state: {} }),
      { entries: [], summaries: [], ids: [] }
    );
  });

  it('journey insights ignore null rows, invalid dates and non-array input', () => {
    assert.deepEqual(ypeBuildJourneyInsights(null), []);
    assert.deepEqual(ypeBuildJourneyInsights({ entries: 'x' }), []);
    assert.deepEqual(ypeBuildJourneyInsights(Array.from({ length: 12 }, () => null)), []);
    const rows = Array.from({ length: 12 }, () => ({ at: 'not-a-date', reflect: 'yes' }));
    assert.deepEqual(ypeBuildJourneyInsights(rows), []);
  });

  it('policy survives throwing storages and null input', () => {
    const throwing = { getItem() { throw new Error('SecurityError'); } };
    const p = evaluateYinPersonalizationPolicy({ styleStorage: throwing, consentStorage: throwing });
    assert.equal(p.companionStyle, 'default');
    assert.equal(p.packOverlayApplied, false);
    const q = evaluateYinPersonalizationPolicy();
    assert.equal(q.runtimeLevel, 'L1');
  });
});

// ---------------------------------------------------------------- bridge

const BRIDGE_METHODS = [
  'getState',
  'setConsent',
  'rememberFromConfide',
  'recordOptOut',
  'suppressPostRecallFromConfide',
  'forget'
];

function bridgeGlobal(impl = {}) {
  const memory = {};
  for (const m of BRIDGE_METHODS) memory[m] = impl[m] || (async () => emptyYinPersonalMemoryState());
  return { desktopShell: { isDesktop: true, yinPersonalMemory: memory } };
}

describe('yinPersonalMemoryBridge edge guards', () => {
  it('treats a throwing yinPersonalMemory getter as no bridge', async () => {
    const g = { desktopShell: { get yinPersonalMemory() { throw new Error('getter'); } } };
    assert.equal(getYinPersonalMemoryBridge(g), null);
    assert.equal(hasYinPersonalMemoryBridge(g), false);
    assert.deepEqual(await fetchYinPersonalMemoryState(g), emptyYinPersonalMemoryState());
    assert.deepEqual(await saveYinPersonalMemoryConsent(true, g), emptyYinPersonalMemoryState());
    assert.deepEqual(await forgetYinPersonalMemoryEntry('x', g), emptyYinPersonalMemoryState());
  });

  it('swallows synchronous throws from bridge methods', async () => {
    const boom = () => { throw new Error('sync ipc failure'); };
    const g = bridgeGlobal({
      getState: boom,
      rememberFromConfide: boom,
      suppressPostRecallFromConfide: boom
    });
    assert.deepEqual(await fetchYinPersonalMemoryState(g), emptyYinPersonalMemoryState());
    assert.deepEqual(await rememberYinPersonalMemoryFromConfide({}, g), emptyYinPersonalMemoryState());
    assert.deepEqual(await suppressYinPersonalMemoryPostRecall({}, g), {
      state: emptyYinPersonalMemoryState(),
      outcome: 'no_match'
    });
  });

  it('normalizes malformed responses (arrays, primitives, null)', async () => {
    for (const bad of [null, undefined, 'x', 7, [], [{ id: 1 }]]) {
      const g = bridgeGlobal({ getState: async () => bad });
      assert.deepEqual(await fetchYinPersonalMemoryState(g), emptyYinPersonalMemoryState());
    }
  });

  it('concurrent reads and writes each resolve independently', async () => {
    let n = 0;
    const g = bridgeGlobal({
      getState: async () => { n += 1; await tick(5); return emptyYinPersonalMemoryState(); },
      setConsent: async (v) => { if (!v) throw new Error('reject'); return emptyYinPersonalMemoryState(); }
    });
    const results = await Promise.all([
      fetchYinPersonalMemoryState(g),
      fetchYinPersonalMemoryState(g),
      saveYinPersonalMemoryConsent(true, g),
      saveYinPersonalMemoryConsent(false, g)
    ]);
    assert.equal(n, 2);
    for (const r of results) assert.deepEqual(r, emptyYinPersonalMemoryState());
  });
});

// ---------------------------------------------------------------- pack

describe('ypePersonalizationPack edge guards', () => {
  it('rejects non-objects, arrays, bad versions and missing timestamps', () => {
    for (const bad of [null, undefined, 'x', 3, [], [VALID_PACK]]) {
      assert.equal(validatePersonalizationStatePack(bad).ok, false);
    }
    for (const v of [0, -1, Number.NaN, Infinity, -Infinity, '2', null]) {
      assert.equal(validatePersonalizationStatePack({ ...VALID_PACK, packVersion: v }).ok, false);
    }
    assert.equal(validatePersonalizationStatePack({ ...VALID_PACK, expiresAt: '' }).reason, 'bad-timestamps');
    assert.equal(
      validatePersonalizationStatePack({ ...VALID_PACK, expiresAt: '2000-01-01T00:00:00.000Z' }).reason,
      'expired'
    );
  });

  it('rejects __proto__ / forbidden keys smuggled through JSON', () => {
    const raw = JSON.parse(JSON.stringify(VALID_PACK).replace(/}$/, ',"__proto__":{"polluted":true}}'));
    assert.equal(validatePersonalizationStatePack(raw).ok, false);
    assert.equal({}.polluted, undefined);
    assert.equal(validatePersonalizationStatePack({ ...VALID_PACK, interventionProbability: 0.5 }).ok, false);
  });

  it('normalizes unknown companionStyle and sanitizes insights', () => {
    const r = validatePersonalizationStatePack({ ...VALID_PACK, companionStyle: '__proto__' });
    assert.equal(r.ok, true);
    assert.equal(r.pack.companionStyle, 'default');
    assert.equal(sanitizePatternInsights(null), null);
    assert.equal(sanitizePatternInsights('returns_often'), null);
    assert.deepEqual(sanitizePatternInsights(['__proto__', 'constructor']), []);
  });

  it('cache read survives corrupt JSON, throwing storage and non-string values', () => {
    assert.equal(readCachedPersonalizationPack(null), null);
    assert.equal(readCachedPersonalizationPack(memoryStorage({ [YPE_PERSONALIZATION_PACK_STORAGE_KEY]: '{bad' })), null);
    assert.equal(readCachedPersonalizationPack(memoryStorage({ [YPE_PERSONALIZATION_PACK_STORAGE_KEY]: '[]' })), null);
    assert.equal(readCachedPersonalizationPack({ getItem() { throw new Error('SecurityError'); } }), null);
    assert.equal(writeCachedPersonalizationPack(null, VALID_PACK), false);
    assert.equal(writeCachedPersonalizationPack(memoryStorage(), { bad: true }), false);
    const full = { getItem: () => null, setItem: () => { throw quotaError(); } };
    assert.equal(writeCachedPersonalizationPack(full, VALID_PACK), false);
    assert.doesNotThrow(() => discardCachedPersonalizationPack({ removeItem() { throw quotaError(); } }));
    assert.doesNotThrow(() => discardCachedPersonalizationPack(null));
  });
});

// ---------------------------------------------------------------- signals

describe('ypePersonalizationSignals edge guards', () => {
  const now = () => new Date(2026, 7, 26, 12, 0, 0);

  it('falls back when the clock throws or returns a non-Date', () => {
    const a = buildYpePersonalizationSignals(memoryStorage(), () => { throw new Error('clk'); });
    assert.equal(a.windowCompletionCount, 0);
    const b = buildYpePersonalizationSignals(memoryStorage(), () => new Date('bad'));
    assert.equal(b.signals.reflection_frequency, 0);
    const c = buildYpePersonalizationSignals(memoryStorage(), 'nope');
    assert.equal(c.signals.practice_day_count_window, 0);
  });

  it('tolerates missing storage, corrupt practice-days and non-array days', () => {
    assert.equal(buildYpePersonalizationSignals(null, now).windowCompletionCount, 0);
    for (const raw of ['{bad', 'null', '{"days":"x"}', '[]', '{"days":[null,5]}']) {
      const r = buildYpePersonalizationSignals(memoryStorage({ [PRACTICE_DAYS_STORAGE_KEY]: raw }), now);
      assert.equal(Number.isFinite(r.signals.practice_day_count_window), true);
      assert.equal(r.signals.practice_day_count_window >= 0, true);
    }
    const j = buildYpePersonalizationSignals(
      memoryStorage({ [JOURNEY_LOG_STORAGE_KEY]: '{"entries":[null,{"at":5}]}' }),
      now
    );
    assert.equal(j.signals.reflection_frequency >= 0 && j.signals.reflection_frequency <= 1, true);
  });

  it('counts only window rows and derives intervention preference safely', () => {
    const entries = [
      { at: '2026-08-26T08:00:00', minutes: 10, reflect: true },
      { at: '2026-08-10T08:00:00', minutes: 10, reflect: false },
      { at: '2026-01-01T08:00:00', minutes: 10, reflect: true }
    ];
    const r = buildYpePersonalizationSignals(
      memoryStorage({ [JOURNEY_LOG_STORAGE_KEY]: JSON.stringify({ entries }) }),
      now
    );
    assert.equal(r.windowCompletionCount, 2);
    assert.equal(r.signals.reflection_frequency, 0.5);
    assert.equal(deriveInterventionPreference('quiet'), 'low');
    assert.equal(deriveInterventionPreference('__proto__'), 'medium');
    assert.equal(windowStartDateKey('2026-08-26', Infinity), '2026-07-28');
    assert.equal(windowStartDateKey('2026-03-01', 1), '2026-03-01');
  });

  it('is read-only: building signals never writes storage', () => {
    const s = memoryStorage();
    let writes = 0;
    s.setItem = () => { writes += 1; };
    buildYpePersonalizationSignals(s, now);
    assert.equal(writes, 0);
  });
});

// ---------------------------------------------------------------- consent

describe('ypeCloudPersonalizationConsent edge guards', () => {
  it('normalizes arrays, primitives and prototype-ish values', () => {
    for (const bad of [null, [], 'x', 4]) {
      assert.equal(normalizeYpeCloudPersonalizationConsentState(bad).enabled, false);
    }
    const n = normalizeYpeCloudPersonalizationConsentState({
      enabled: 'true',
      ypeProfileId: '   ',
      lastPackVersion: Infinity,
      pendingDeleteProfileId: 42
    });
    assert.equal(n.enabled, false);
    assert.equal(n.ypeProfileId, null);
    assert.equal(n.lastPackVersion, null);
    assert.equal(n.pendingDeleteProfileId, null);
    const proto = normalizeYpeCloudPersonalizationConsentState(JSON.parse('{"__proto__":{"enabled":true}}'));
    assert.equal(proto.enabled, false);
  });

  it('reads corrupt JSON / throwing storage as default off', () => {
    assert.equal(isYpeCloudPersonalizationConsentEnabled(memoryStorage({ [YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY]: '{bad' })), false);
    assert.equal(isYpeCloudPersonalizationConsentEnabled({ getItem() { throw new Error('SecurityError'); } }), false);
    assert.equal(isYpeCloudPersonalizationConsentEnabled(null), false);
  });

  it('re-enabling while already enabled keeps the active profile id', () => {
    const s = memoryStorage();
    const a = setYpeCloudPersonalizationConsent(s, true);
    const b = setYpeCloudPersonalizationConsent(s, true);
    assert.equal(b.ypeProfileId, a.ypeProfileId);
    assert.equal(getActiveYpeProfileId(s), a.ypeProfileId);
    assert.equal(b.pendingDeleteProfileId, null);
  });

  it('enabling does not report success when the write fails', () => {
    const s = memoryStorage();
    s.setItem = () => { throw quotaError(); };
    const r = setYpeCloudPersonalizationConsent(s, true);
    assert.equal(r.enabled, false);
    assert.equal(isYpeCloudPersonalizationConsentEnabled(s), false);
  });

  it('revoke under quota keeps the queued cloud delete when remove frees space', () => {
    const map = new Map();
    let failSet = false;
    const s = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => {
        if (failSet && map.size > 0) throw quotaError();
        map.set(k, String(v));
      },
      removeItem: (k) => { map.delete(k); }
    };
    const on = setYpeCloudPersonalizationConsent(s, true);
    failSet = true;
    setYpeCloudPersonalizationConsent(s, false);
    const st = readYpeCloudPersonalizationConsentState(s);
    assert.equal(st.enabled, false);
    assert.equal(st.pendingDeleteProfileId, on.ypeProfileId);
    assert.equal(typeof map.get(YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY), 'string');
  });

  it('revoke keeps the queued delete in memory when nothing can be persisted', () => {
    const map = new Map();
    let locked = false;
    const s = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => { if (locked) throw quotaError(); map.set(k, String(v)); },
      removeItem: () => { if (locked) throw new Error('ReadOnly'); }
    };
    const on = setYpeCloudPersonalizationConsent(s, true);
    locked = true;
    setYpeCloudPersonalizationConsent(s, false);
    assert.equal(isYpeCloudPersonalizationConsentEnabled(s), false);
    assert.equal(readYpeCloudPersonalizationConsentState(s).pendingDeleteProfileId, on.ypeProfileId);
    clearYpePendingDelete(s, on.ypeProfileId);
    assert.equal(readYpeCloudPersonalizationConsentState(s).pendingDeleteProfileId, null);
  });

  it('invalid clocks do not throw on enable / disable', () => {
    const s = memoryStorage();
    const on = setYpeCloudPersonalizationConsent(s, true, () => new Date('bad'));
    assert.equal(Number.isNaN(Date.parse(on.consentedAt)), false);
    const off = setYpeCloudPersonalizationConsent(s, false, () => { throw new Error('clk'); });
    assert.equal(Number.isNaN(Date.parse(off.deleteQueuedAt)), false);
  });

  it('sync meta patch ignores prototype keys and keeps state normalized', () => {
    const s = memoryStorage();
    setYpeCloudPersonalizationConsent(s, true);
    const patched = patchYpeCloudPersonalizationSyncMeta(s, JSON.parse('{"__proto__":{"enabled":false},"lastPackVersion":"x"}'));
    assert.equal(patched.enabled, true);
    assert.equal({}.enabled, undefined);
    assert.equal(readYpeCloudPersonalizationConsentState(s).enabled, true);
  });
});

// ---------------------------------------------------------------- sync

describe('ypePersonalizationSync edge guards', () => {
  const base = { getBaseUrl: () => 'https://example.test' };

  it('invalid or throwing clocks do not reject ingest / delete', async () => {
    resetYpePersonalizationSyncForTests();
    const s = memoryStorage();
    setYpeCloudPersonalizationConsent(s, true);
    const r = await flushYpePersonalizationIngest({ ...base, storage: s, force: true, now: () => new Date('bad'), postJson: async () => ({ ok: true }) });
    assert.equal(r.ok, true);
    resetYpePersonalizationSyncForTests();
    const r2 = await flushYpePersonalizationIngest({ ...base, storage: s, force: true, now: () => { throw new Error('clk'); }, postJson: async () => ({ ok: true }) });
    assert.equal(r2.ok, true);
    setYpeCloudPersonalizationConsent(s, false);
    const d = await flushYpePersonalizationDelete({ ...base, storage: s, now: () => new Date('bad'), postJson: async () => ({ ok: true }) });
    assert.equal(d.ok, true);
    resetYpePersonalizationSyncForTests();
  });

  it('throwing busy probe / base url getter degrade without rejecting', async () => {
    resetYpePersonalizationSyncForTests();
    const s = memoryStorage();
    setYpeCloudPersonalizationConsent(s, true);
    setYpePersonalizationBusyProbe(() => { throw new Error('probe'); });
    const r = await flushYpePersonalizationIngest({ ...base, storage: s, force: true, postJson: async () => ({ ok: true }) });
    assert.equal(r.ok, true);
    resetYpePersonalizationSyncForTests();
    const r2 = await flushYpePersonalizationIngest({ storage: s, force: true, getBaseUrl: () => { throw new Error('base'); }, postJson: async () => ({ ok: true }) });
    assert.equal(r2.reason, 'cloud_api_unconfigured');
    resetYpePersonalizationSyncForTests();
  });

  it('non-JSON / primitive responses and non-Error rejections are handled', async () => {
    resetYpePersonalizationSyncForTests();
    const s = memoryStorage();
    setYpeCloudPersonalizationConsent(s, true);
    const r = await flushYpePersonalizationIngest({ ...base, storage: s, force: true, postJson: async () => '<html>' });
    assert.equal(r.ok, true);
    assert.equal(r.pack, null);
    resetYpePersonalizationSyncForTests();
    const r2 = await flushYpePersonalizationIngest({ ...base, storage: s, force: true, postJson: async () => { throw 'boom'; } });
    assert.equal(r2.ok, false);
    assert.equal(r2.reason, 'error');
    resetYpePersonalizationSyncForTests();
    const r3 = await flushYpePersonalizationIngest({ ...base, storage: s, force: true, postJson: async () => ({ pack: { schemaVersion: 99 } }) });
    assert.equal(r3.ok, true);
    assert.equal(readCachedPersonalizationPack(s), null);
    resetYpePersonalizationSyncForTests();
  });

  it('concurrent duplicate ingest is deduplicated to a single POST', async () => {
    resetYpePersonalizationSyncForTests();
    const s = memoryStorage();
    setYpeCloudPersonalizationConsent(s, true);
    let posts = 0;
    let release;
    const postJson = () => { posts += 1; return new Promise((r) => { release = r; }); };
    const p1 = flushYpePersonalizationIngest({ ...base, storage: s, force: true, postJson });
    const r2 = await flushYpePersonalizationIngest({ ...base, storage: s, force: true, postJson });
    assert.equal(r2.reason, 'in_flight');
    release({ ok: true });
    await p1;
    await tick();
    assert.equal(posts, 1);
    resetYpePersonalizationSyncForTests();
  });

  it('opt-out then opt-in while a stale ingest is in flight re-runs ingest afterwards', async () => {
    resetYpePersonalizationSyncForTests();
    const s = memoryStorage();
    setYpeCloudPersonalizationConsent(s, true);
    let posts = 0;
    let release;
    const postJson = () => {
      posts += 1;
      if (posts === 1) return new Promise((r) => { release = r; });
      return Promise.resolve({ ok: true, pack: { ...VALID_PACK, packVersion: 4 } });
    };
    const stale = flushYpePersonalizationIngest({ ...base, storage: s, force: true, postJson });
    setYpeCloudPersonalizationConsent(s, false);
    const { onYpeCloudPersonalizationConsentDisabled } = await import('./ypePersonalizationSync.js');
    onYpeCloudPersonalizationConsentDisabled(s);
    setYpeCloudPersonalizationConsent(s, true);
    const skipped = await flushYpePersonalizationIngest({ ...base, storage: s, force: true, postJson });
    assert.equal(skipped.reason, 'in_flight');
    release({ ok: true, pack: { ...VALID_PACK, packVersion: 9 } });
    await stale;
    await tick(30);
    assert.equal(posts, 2);
    assert.equal(readCachedPersonalizationPack(s)?.packVersion, 4);
    resetYpePersonalizationSyncForTests();
  });

  it('a second revoke while a delete is in flight still deletes the newer profile', async () => {
    resetYpePersonalizationSyncForTests();
    const s = memoryStorage();
    const a = setYpeCloudPersonalizationConsent(s, true);
    setYpeCloudPersonalizationConsent(s, false);
    const deleted = [];
    let release;
    const postJson = async (_p, init) => {
      deleted.push(JSON.parse(init.body).ypeProfileId);
      if (deleted.length === 1) await new Promise((r) => { release = r; });
      return { ok: true };
    };
    const first = flushYpePersonalizationDelete({ ...base, storage: s, postJson });
    const b = setYpeCloudPersonalizationConsent(s, true);
    setYpeCloudPersonalizationConsent(s, false);
    const skipped = await flushYpePersonalizationDelete({ ...base, storage: s, postJson });
    assert.equal(skipped.reason, 'in_flight');
    release();
    await first;
    await tick(30);
    assert.deepEqual(deleted, [a.ypeProfileId, b.ypeProfileId]);
    assert.equal(readYpeCloudPersonalizationConsentState(s).pendingDeleteProfileId, null);
    resetYpePersonalizationSyncForTests();
  });

  it('failed delete keeps the pending profile for a later retry', async () => {
    resetYpePersonalizationSyncForTests();
    const s = memoryStorage();
    const a = setYpeCloudPersonalizationConsent(s, true);
    setYpeCloudPersonalizationConsent(s, false);
    const r = await flushYpePersonalizationDelete({ ...base, storage: s, postJson: async () => { throw new Error('offline'); } });
    assert.equal(r.ok, false);
    assert.equal(readYpeCloudPersonalizationConsentState(s).pendingDeleteProfileId, a.ypeProfileId);
    const none = await flushYpePersonalizationDelete({ ...base, storage: memoryStorage(), postJson: async () => ({ ok: true }) });
    assert.equal(none.reason, 'nothing_pending');
    resetYpePersonalizationSyncForTests();
  });

  it('scheduled ingest after reset does not fire', async () => {
    resetYpePersonalizationSyncForTests();
    const s = memoryStorage();
    setYpeCloudPersonalizationConsent(s, true);
    scheduleYpePersonalizationIngest({ storage: s, debounceMs: 20, forceSoon: true });
    resetYpePersonalizationSyncForTests();
    await tick(40);
    assert.equal(readCachedPersonalizationPack(s), null);
  });
});
