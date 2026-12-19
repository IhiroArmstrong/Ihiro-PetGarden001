/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PRACTICE_BACKUP_STORE_KEYS,
  PRACTICE_BACKUP_V1_STORE_KEYS,
  PRACTICE_BACKUP_CLOUD_V4_STORE_KEYS,
  PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS,
  PRACTICE_BACKUP_CLOUD_SCHEMA_VERSION,
  PRACTICE_BACKUP_SCHEMA_VERSION,
  serializePracticeBackupSnapshot,
  serializePracticeBackupCloudSnapshot,
  parsePracticeBackupSnapshotClient,
  parsePracticeBackupCloudSnapshotClient,
  isPracticeBackupWhitelistCompletelyEmpty,
  isPracticeBackupStoreEmpty,
  writePracticeBackupStoresRaw,
  writePracticeBackupCloudStoresRaw
} from './practiceBackupSnapshot.js';
import {
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY
} from '../growthJourneyStage.js';
import { LOTUS_POND_STORAGE_KEY } from '../LotusPondStore.js';

function memStorage(initial = {}) {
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

describe('practiceBackupSnapshot', () => {
  it('serialize includes exactly whitelist keys (no entitlement-cache)', () => {
    const storage = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [{ at: '2026-01-01T00:00:00.000Z', minutes: 10, arrive: true, reflect: false }]
      }),
      'focus-tiger.tip-jar.v1': JSON.stringify({ tipped: true, badgeIds: ['silver-mono'] }),
      'focus-tiger.lotus-pond.v1': JSON.stringify({ lifetimeMinutes: 120 }),
      'focus-tiger.entitlement-cache.v1': JSON.stringify({ lifetime: true })
    });
    const snap = serializePracticeBackupSnapshot(storage, () => new Date('2026-08-12T00:00:00.000Z'));
    assert.equal(snap.schemaVersion, PRACTICE_BACKUP_SCHEMA_VERSION);
    assert.deepEqual(Object.keys(snap.stores).sort(), [...PRACTICE_BACKUP_STORE_KEYS].sort());
    assert.equal('focus-tiger.tip-jar.v1' in snap.stores, true);
    assert.equal('focus-tiger.lotus-pond.v1' in snap.stores, true);
    assert.equal('focus-tiger.entitlement-cache.v1' in snap.stores, false);
    assert.ok(snap.stores['focus-tiger.journey-log.v1']);
    const parsed = parsePracticeBackupSnapshotClient(snap);
    assert.equal(parsed.ok, true);
  });

  it('parse rejects extra keys', () => {
    const bad = {
      schemaVersion: 1,
      savedAt: '2026-08-12T00:00:00.000Z',
      stores: {
        ...Object.fromEntries(PRACTICE_BACKUP_V1_STORE_KEYS.map((k) => [k, null])),
        'focus-tiger.tip-jar.v1': { tipped: true }
      }
    };
    // extra key → key_count fails
    assert.equal(parsePracticeBackupSnapshotClient(bad).ok, false);
  });

  it('whitelist empty only when all backup stores empty', () => {
    const empty = memStorage();
    assert.equal(isPracticeBackupWhitelistCompletelyEmpty(empty), true);

    const withJourney = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [{ at: '2026-01-01T00:00:00.000Z', minutes: 5, arrive: false, reflect: false }]
      })
    });
    assert.equal(isPracticeBackupWhitelistCompletelyEmpty(withJourney), false);
    assert.equal(
      isPracticeBackupStoreEmpty(withJourney, 'focus-tiger.journey-log.v1'),
      false
    );
  });

  it('mustard-seed revealed counts as non-empty', () => {
    const storage = memStorage({
      'focus-tiger.mustard-seed-seal.v1': JSON.stringify({
        revealed: true,
        revealedAt: '2026-01-01T00:00:00.000Z',
        scoreAtReveal: 21
      })
    });
    assert.equal(
      isPracticeBackupStoreEmpty(storage, 'focus-tiger.mustard-seed-seal.v1'),
      false
    );
    assert.equal(isPracticeBackupWhitelistCompletelyEmpty(storage), false);
  });

  it('cloud serialize includes v4 whitelist (lotus + stage floor + inbox + focusStage)', () => {
    const storage = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [{ at: '2026-01-01T00:00:00.000Z', minutes: 10, arrive: true, reflect: false }]
      }),
      'focus-tiger.lotus-pond.v1': JSON.stringify({ lifetimeMinutes: 360 }),
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'practice' }),
      [GROWTH_JOURNEY_FOCUS_STAGE_KEY]: JSON.stringify({ focusStage: 'begin' }),
      'focus-tiger.tip-jar.v1': JSON.stringify({ tipped: true, badgeIds: ['silver-mono'] })
    });
    const snap = serializePracticeBackupCloudSnapshot(
      storage,
      () => new Date('2026-08-12T00:00:00.000Z')
    );
    assert.equal(snap.schemaVersion, PRACTICE_BACKUP_CLOUD_SCHEMA_VERSION);
    assert.deepEqual(
      Object.keys(snap.stores).sort(),
      [...PRACTICE_BACKUP_CLOUD_V4_STORE_KEYS].sort()
    );
    assert.equal('focus-tiger.tip-jar.v1' in snap.stores, false);
    assert.equal(snap.stores[GROWTH_JOURNEY_STAGE_FLOOR_KEY]?.highestStage, 'practice');
    assert.equal(snap.stores[GROWTH_JOURNEY_FOCUS_STAGE_KEY]?.focusStage, 'begin');
    const parsed = parsePracticeBackupCloudSnapshotClient(snap);
    assert.equal(parsed.ok, true);
  });

  it('cloud restore merges stage floor without lowering', () => {
    const storage = memStorage({
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'steady' })
    });
    const snap = {
      schemaVersion: PRACTICE_BACKUP_CLOUD_SCHEMA_VERSION,
      savedAt: '2026-08-12T00:00:00.000Z',
      stores: Object.fromEntries(
        PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS.map((k) => {
          if (k === GROWTH_JOURNEY_STAGE_FLOOR_KEY) {
            return [k, { highestStage: 'practice' }];
          }
          if (k === 'focus-tiger.lotus-pond.v1') {
            return [k, { lifetimeMinutes: 360 }];
          }
          return [k, null];
        })
      )
    };
    writePracticeBackupCloudStoresRaw(storage, snap);
    const floor = JSON.parse(storage.getItem(GROWTH_JOURNEY_STAGE_FLOOR_KEY));
    assert.equal(floor.highestStage, 'steady');
    const lotus = JSON.parse(storage.getItem('focus-tiger.lotus-pond.v1'));
    assert.equal(lotus.lifetimeMinutes, 360);
  });

  it('cloud restore keeps local-only journey rows when cloud key is null', () => {
    const localEntry = {
      at: '2026-01-01T00:00:00.000Z',
      minutes: 10,
      arrive: true,
      reflect: false
    };
    const storage = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({ entries: [localEntry] })
    });
    const snap = {
      schemaVersion: PRACTICE_BACKUP_CLOUD_SCHEMA_VERSION,
      savedAt: '2026-08-12T00:00:00.000Z',
      stores: Object.fromEntries(
        PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS.map((k) => [k, null])
      )
    };
    writePracticeBackupCloudStoresRaw(storage, snap);
    const journey = JSON.parse(storage.getItem('focus-tiger.journey-log.v1'));
    assert.equal(journey.entries.length, 1);
    assert.equal(journey.entries[0].at, localEntry.at);
  });

  it('cloud restore unions journey rows instead of overwriting', () => {
    const localOnly = {
      at: '2026-01-01T00:00:00.000Z',
      minutes: 10,
      arrive: true,
      reflect: false
    };
    const cloudOnly = {
      at: '2026-02-01T00:00:00.000Z',
      minutes: 15,
      arrive: false,
      reflect: true
    };
    const storage = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({ entries: [localOnly] })
    });
    const snap = {
      schemaVersion: PRACTICE_BACKUP_CLOUD_SCHEMA_VERSION,
      savedAt: '2026-08-12T00:00:00.000Z',
      stores: Object.fromEntries(
        PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS.map((k) => {
          if (k === 'focus-tiger.journey-log.v1') {
            return [k, { entries: [cloudOnly] }];
          }
          return [k, null];
        })
      )
    };
    writePracticeBackupCloudStoresRaw(storage, snap);
    const journey = JSON.parse(storage.getItem('focus-tiger.journey-log.v1'));
    const ats = journey.entries.map((row) => row.at).sort();
    assert.deepEqual(ats, [localOnly.at, cloudOnly.at]);
  });

  it('parsePracticeBackupCloudSnapshotClient accepts legacy v1', () => {
    const snap = {
      schemaVersion: 1,
      savedAt: '2026-08-12T00:00:00.000Z',
      stores: Object.fromEntries(PRACTICE_BACKUP_V1_STORE_KEYS.map((k) => [k, null]))
    };
    assert.equal(parsePracticeBackupCloudSnapshotClient(snap).ok, true);
  });

  it('skips setItem when store JSON is unchanged', () => {
    const journey = JSON.stringify({
      entries: [
        {
          at: '2026-01-01T00:00:00.000Z',
          minutes: 5,
          arrive: false,
          reflect: false
        }
      ]
    });
    const storage = memStorage({
      'focus-tiger.journey-log.v1': journey
    });
    let sets = 0;
    const origSet = storage.setItem;
    storage.setItem = (k, v) => {
      sets += 1;
      origSet(k, v);
    };
    const snap = serializePracticeBackupSnapshot(
      storage,
      () => new Date('2026-08-12T00:00:00.000Z')
    );
    const first = writePracticeBackupStoresRaw(storage, snap);
    assert.equal(first.skipped, PRACTICE_BACKUP_STORE_KEYS.length);
    assert.equal(sets, 0);
    const second = writePracticeBackupStoresRaw(storage, {
      ...snap,
      savedAt: '2026-08-13T00:00:00.000Z'
    });
    assert.equal(second.skipped, PRACTICE_BACKUP_STORE_KEYS.length);
    assert.equal(sets, 0);
  });

  it('local export carries focusStage and import restores it without raising from minutes', () => {
    const home = memStorage({
      [LOTUS_POND_STORAGE_KEY]: JSON.stringify({
        lifetimeMinutes: 2160,
        scoreEligibleLifetimeMinutes: 2160
      }),
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'integrated' }),
      [GROWTH_JOURNEY_FOCUS_STAGE_KEY]: JSON.stringify({
        focusStage: 'begin',
        hack: true
      })
    });
    const snap = serializePracticeBackupSnapshot(home);
    assert.equal(snap.stores[GROWTH_JOURNEY_FOCUS_STAGE_KEY]?.focusStage, 'begin');
    assert.equal('hack' in (snap.stores[GROWTH_JOURNEY_FOCUS_STAGE_KEY] || {}), false);

    const phone = memStorage({
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'notice' }),
      [GROWTH_JOURNEY_FOCUS_STAGE_KEY]: JSON.stringify({ focusStage: 'integrated' })
    });
    writePracticeBackupStoresRaw(phone, snap);
    assert.equal(
      JSON.parse(phone.getItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY)).focusStage,
      'begin'
    );
    assert.equal(
      JSON.parse(phone.getItem(GROWTH_JOURNEY_STAGE_FLOOR_KEY)).highestStage,
      'integrated'
    );
  });
});
