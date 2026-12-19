/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  importPracticeSnapshotAtomic,
  migratePracticeSnapshot,
  validatePracticeImportPayload
} from './practiceBackupLocalIo.js';
import {
  PRACTICE_BACKUP_SCHEMA_VERSION,
  PRACTICE_BACKUP_V8_STORE_KEYS,
  PRACTICE_BACKUP_V10_STORE_KEYS,
  isPracticeBackupStoreEmpty,
  parsePracticeBackupSnapshotClient,
  practiceBackupStoreKeysForSchemaVersion,
  serializePracticeBackupSnapshot
} from './practiceBackupSnapshot.js';
import { mergePracticeBackupCloudStoreValue } from './practiceBackupCloudMerge.js';
import {
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY
} from '../growthJourneyStage.js';
import { LOCAL_SENTENCE_STORAGE_KEY } from '../localSentence/localSentencePolicy.js';
import { CUSTOM_RITUAL_STORAGE_KEY } from '../customRitual/customRitualStore.js';

function createQuotaStorage(maxChars = Infinity) {
  const map = new Map();
  function totalSize() {
    let n = 0;
    for (const [k, v] of map.entries()) n += k.length + v.length;
    return n;
  }
  return {
    _map: map,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      const str = String(v);
      const prevLen = map.has(k) ? k.length + map.get(k).length : 0;
      const nextTotal = totalSize() - prevLen + k.length + str.length;
      if (nextTotal > maxChars) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(k, str);
    },
    removeItem(k) {
      map.delete(k);
    }
  };
}

describe('practiceBackup integrity hardening (Wave 10-I)', () => {
  it('rolls back prior data cleanly when QuotaExceededError happens mid-import', async () => {
    // Budget fits prior journey-log (400 chars), plus small import journey-log + large reflections,
    // but overflows when a later key is written. During rollback, reflections MUST be removed
    // BEFORE restoring prior journey-log so rollback itself does not hit QuotaExceededError.
    const storage = createQuotaStorage(1000);
    const priorJourney = JSON.stringify({
      entries: [{ at: '2026-12-01T08:00:00.000Z', minutes: 10, note: 'x'.repeat(350) }]
    });
    storage.setItem('focus-tiger.journey-log.v1', priorJourney);

    const snap = serializePracticeBackupSnapshot(createQuotaStorage());
    snap.stores['focus-tiger.journey-log.v1'] = {
      entries: [{ at: '2026-12-18T08:00:00.000Z', minutes: 1 }]
    };
    // Reflections fills almost all remaining quota (~700 chars)
    snap.stores['focus-tiger.reflections.v1'] = [{ text: 'r'.repeat(650) }];
    // Intentions (written after reflections) triggers QuotaExceededError
    snap.stores['focus-tiger.intentions.v1'] = [{ text: 'n'.repeat(400) }];

    const res = await importPracticeSnapshotAtomic(storage, snap);
    assert.equal(res.ok, false);
    assert.equal(storage.getItem('focus-tiger.journey-log.v1'), priorJourney);
    assert.equal(storage.getItem('focus-tiger.reflections.v1'), null);
  });

  it('rolls back localSentences when atomic import fails after writing localSentences', async () => {
    const storage = createQuotaStorage();
    const priorSentences = JSON.stringify({
      entries: [{ at: '2026-12-10T08:00:00.000Z', source: 'diary', text: 'keep me' }]
    });
    storage.setItem(LOCAL_SENTENCE_STORAGE_KEY, priorSentences);

    // Inject a failing desktopShell companion writer to trigger rollback after localSentences write
    const prevBridge = globalThis.desktopShell;
    globalThis.desktopShell = {
      localBackup: {
        readCompanionFiles: async () => null,
        writeCompanionFiles: async () => ({ ok: false, reason: 'disk_full' })
      }
    };
    try {
      const snap = serializePracticeBackupSnapshot(createQuotaStorage());
      snap.localSentences = {
        entries: [{ at: '2026-12-18T09:00:00.000Z', source: 'diary', text: 'overwrite attempt' }]
      };
      snap.companionFiles = { yinPersonalMemory: { memories: [{ id: '1' }] } };

      const res = await importPracticeSnapshotAtomic(storage, snap);
      assert.equal(res.ok, false);
      assert.equal(storage.getItem(LOCAL_SENTENCE_STORAGE_KEY), priorSentences);
    } finally {
      if (prevBridge === undefined) delete globalThis.desktopShell;
      else globalThis.desktopShell = prevBridge;
    }
  });

  it('extracts growthJourneyStageFloor and sanitizes custom ritual audioBytes on local import', async () => {
    const storage = createQuotaStorage();
    const snap = serializePracticeBackupSnapshot(createQuotaStorage());
    snap.stores['focus-tiger.lotus-pond.v1'] = {
      lifetimeMinutes: 120,
      scoreEligibleLifetimeMinutes: 120,
      growthJourneyStageFloor: 'steady'
    };
    snap.stores[GROWTH_JOURNEY_FOCUS_STAGE_KEY] = {
      focusStage: 'begin',
      protoHack: 1
    };
    snap.stores[CUSTOM_RITUAL_STORAGE_KEY] = {
      version: 1,
      rituals: [
        {
          id: 'custom-1',
          name: 'Morning Bell',
          minutes: 5,
          ambientSoundId: 'user-track-1',
          audioBytes: 'SHOULD_BE_STRIPPED',
          dataUrl: 'data:audio/mpeg;base64,AAAA'
        }
      ]
    };

    const res = await importPracticeSnapshotAtomic(storage, snap);
    assert.equal(res.ok, true);

    const floorRaw = JSON.parse(storage.getItem(GROWTH_JOURNEY_STAGE_FLOOR_KEY) || 'null');
    assert.equal(floorRaw?.highestStage, 'steady');
    const focusRaw = JSON.parse(storage.getItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY) || 'null');
    assert.equal(focusRaw?.focusStage, 'begin');
    assert.equal('protoHack' in (focusRaw || {}), false);

    const lotusRaw = JSON.parse(storage.getItem('focus-tiger.lotus-pond.v1') || 'null');
    assert.equal('growthJourneyStageFloor' in lotusRaw, false);

    const ritualRaw = storage.getItem(CUSTOM_RITUAL_STORAGE_KEY) || '';
    assert.doesNotMatch(ritualRaw, /audioBytes|data:audio\//i);
  });

  it('recognizes schema v8 store keys and preserves localSentences across v10->v11 migration', () => {
    assert.equal(
      practiceBackupStoreKeysForSchemaVersion(8),
      PRACTICE_BACKUP_V8_STORE_KEYS
    );

    const v8Stores = {};
    for (const k of PRACTICE_BACKUP_V8_STORE_KEYS) v8Stores[k] = null;
    const v8Check = parsePracticeBackupSnapshotClient({
      schemaVersion: 8,
      savedAt: '2026-11-22T00:00:00.000Z',
      stores: v8Stores
    });
    assert.equal(v8Check.ok, true);

    const v7To8 = migratePracticeSnapshot(
      { schemaVersion: 7, savedAt: '2026-11-06T00:00:00.000Z', stores: {} },
      7,
      8
    );
    assert.equal(v7To8.ok, true);
    assert.equal(
      Object.keys(v7To8.snapshot.stores).length,
      PRACTICE_BACKUP_V8_STORE_KEYS.length
    );

    const v10Stores = {};
    for (const k of PRACTICE_BACKUP_V10_STORE_KEYS) v10Stores[k] = null;
    const v10Payload = {
      schemaVersion: 10,
      savedAt: '2026-12-08T00:00:00.000Z',
      stores: v10Stores,
      localSentences: {
        entries: [{ at: '2026-12-08T08:00:00.000Z', source: 'diary', text: 'preserved sentence' }]
      }
    };
    const validated = validatePracticeImportPayload(v10Payload);
    assert.equal(validated.ok, true);
    assert.equal(validated.snapshot.schemaVersion, PRACTICE_BACKUP_SCHEMA_VERSION);
    assert.equal(validated.snapshot.localSentences?.entries?.length, 1);
    assert.equal(validated.snapshot.localSentences?.entries?.[0]?.text, 'preserved sentence');
  });

  it('treats empty objects / NaN numbers in lotus-pond, focus-coins, focus-essence as empty', () => {
    const storage = createQuotaStorage();
    storage.setItem('focus-tiger.lotus-pond.v1', JSON.stringify({}));
    storage.setItem('focus-tiger.focus-coins.v1', JSON.stringify({}));
    storage.setItem('focus-tiger.focus-essence.v1', JSON.stringify({}));

    assert.equal(isPracticeBackupStoreEmpty(storage, 'focus-tiger.lotus-pond.v1'), true);
    assert.equal(isPracticeBackupStoreEmpty(storage, 'focus-tiger.focus-coins.v1'), true);
    assert.equal(isPracticeBackupStoreEmpty(storage, 'focus-tiger.focus-essence.v1'), true);
  });

  it('strips prototype-pollution keys (__proto__, constructor, prototype) from parsed backup snapshots', () => {
    const snap = serializePracticeBackupSnapshot(createQuotaStorage());
    const json = JSON.stringify(snap).replace(
      '"focus-tiger.ambient-pref.v1":null',
      '"focus-tiger.ambient-pref.v1":{"__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"bad":2},"track":"rain"}'
    );
    const parsed = validatePracticeImportPayload(json);
    assert.equal(parsed.ok, true);
    const pref = parsed.snapshot.stores['focus-tiger.ambient-pref.v1'];
    assert.equal(Object.prototype.hasOwnProperty.call(pref, '__proto__'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(pref, 'constructor'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(pref, 'prototype'), false);
    assert.equal(pref.track, 'rain');
    assert.equal(({}).polluted, undefined);
  });

  it('does not leak yesterday scoreCapDayEligibleMinutes onto today during mergeLotusPond', () => {
    const merged = mergePracticeBackupCloudStoreValue(
      'focus-tiger.lotus-pond.v1',
      {
        lifetimeMinutes: 100,
        scoreEligibleLifetimeMinutes: 100,
        scoreCapDayKey: '2026-12-18',
        scoreCapDayEligibleMinutes: 5
      },
      {
        lifetimeMinutes: 90,
        scoreEligibleLifetimeMinutes: 90,
        scoreCapDayKey: '2026-12-17',
        scoreCapDayEligibleMinutes: 60
      }
    );
    assert.equal(merged.lifetimeMinutes, 100);
    assert.equal(merged.scoreCapDayKey, '2026-12-18');
    assert.equal(merged.scoreCapDayEligibleMinutes, 5);

    // Same day still takes max
    const sameDay = mergePracticeBackupCloudStoreValue(
      'focus-tiger.lotus-pond.v1',
      {
        lifetimeMinutes: 100,
        scoreEligibleLifetimeMinutes: 100,
        scoreCapDayKey: '2026-12-18',
        scoreCapDayEligibleMinutes: 15
      },
      {
        lifetimeMinutes: 95,
        scoreEligibleLifetimeMinutes: 95,
        scoreCapDayKey: '2026-12-18',
        scoreCapDayEligibleMinutes: 25
      }
    );
    assert.equal(sameDay.scoreCapDayKey, '2026-12-18');
    assert.equal(sameDay.scoreCapDayEligibleMinutes, 25);
  });
});
