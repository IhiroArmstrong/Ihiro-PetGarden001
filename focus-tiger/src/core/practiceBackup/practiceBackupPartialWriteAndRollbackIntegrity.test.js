/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// #642 P2-6: partial-write detection and rollback integrity.
// - stage-floor / derived daily-completion write failures during local import roll back
// - rollback that cannot restore prior values returns rollback_incomplete
// - UI maps rollback_incomplete to gentle EN/ZH/JA copy
// - session-completion stage floor writes still never throw

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  GROWTH_JOURNEY_STAGE_FLOOR_KEY,
  commitGrowthJourneyStageFloor,
  commitGrowthJourneyStageFloorDetailed,
  mergeGrowthJourneyStageFloorFromLotus,
  mergeGrowthJourneyStageFloorFromLotusDetailed,
  raiseGrowthJourneyStageFloor
} from '../growthJourneyStage.js';
import { importPracticeSnapshotAtomic } from './practiceBackupLocalIo.js';
import {
  serializePracticeBackupSnapshot,
  serializePracticeBackupCloudSnapshot
} from './practiceBackupSnapshot.js';
import {
  enablePracticeBackupOptIn,
  pullAndMergePracticeBackup
} from './practiceBackupSync.js';
import { LOCAL_SENTENCE_STORAGE_KEY } from '../localSentence/localSentencePolicy.js';
import { getLocalDateKey } from '../../utils/localDate.js';
import {
  emailJourneyStatusKeyForError,
  practiceBackupRollbackIncompleteCopy as cloudRollbackCopy
} from './emailJourneyRestoreStatus.js';
import rollbackNoticeSlice from '../../locales/slices/practice-backup-rollback-notice.json' with { type: 'json' };
import { readFileSync } from 'node:fs';
import { setLocale, t } from '../../locales/i18n.js';

const DAILY_KEY = 'focus-tiger.daily-completions.v1';
const JOURNEY_KEY = 'focus-tiger.journey-log.v1';
const LOTUS_KEY = 'focus-tiger.lotus-pond.v1';
const PRACTICE_DAYS_KEY = 'focus-tiger.practice-days.v1';

function quotaError() {
  const err = new Error('QuotaExceededError');
  err.name = 'QuotaExceededError';
  return err;
}

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const storage = {
    map,
    failSet: null,
    failRemove: null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (storage.failSet && storage.failSet(String(k), String(v))) throw quotaError();
      map.set(String(k), String(v));
    },
    removeItem: (k) => {
      if (storage.failRemove && storage.failRemove(String(k))) throw quotaError();
      map.delete(String(k));
    },
    dump: () => JSON.stringify([...map.entries()].sort())
  };
  return storage;
}

describe('stage floor detailed write result', () => {
  it('reports storage_full without throwing, and legacy callers still never throw', () => {
    const storage = memStorage();
    storage.failSet = (k) => k === GROWTH_JOURNEY_STAGE_FLOOR_KEY;
    assert.doesNotThrow(() => commitGrowthJourneyStageFloor(storage, 'steady'));
    assert.equal(commitGrowthJourneyStageFloor(storage, 'steady'), null);
    assert.doesNotThrow(() => raiseGrowthJourneyStageFloor(storage, 'steady'));
    const detailed = commitGrowthJourneyStageFloorDetailed(storage, 'steady');
    assert.equal(detailed.ok, false);
    assert.equal(detailed.reason, 'storage_full');

    const merged = mergeGrowthJourneyStageFloorFromLotusDetailed(storage, {
      growthJourneyStageFloor: 'steady'
    });
    assert.equal(merged.ok, false);
    assert.equal(merged.reason, 'storage_full');
    assert.equal(
      mergeGrowthJourneyStageFloorFromLotus(storage, { growthJourneyStageFloor: 'steady' }),
      null
    );
  });

  it('reports generic write failure separately from quota', () => {
    const storage = memStorage();
    storage.setItem = () => {
      throw new Error('disk io');
    };
    const detailed = commitGrowthJourneyStageFloorDetailed(storage, 'notice');
    assert.equal(detailed.ok, false);
    assert.equal(detailed.reason, 'write_failed');
    assert.equal(commitGrowthJourneyStageFloor(storage, 'notice'), null);
  });

  it('succeeds and keeps the never-lower merge rule', () => {
    const storage = memStorage({
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'practice' })
    });
    const same = mergeGrowthJourneyStageFloorFromLotusDetailed(storage, {
      growthJourneyStageFloor: 'begin'
    });
    assert.equal(same.ok, true);
    assert.equal(same.wrote, false);
    assert.equal(same.stage, 'practice');
    const raised = mergeGrowthJourneyStageFloorFromLotusDetailed(storage, {
      growthJourneyStageFloor: 'steady'
    });
    assert.equal(raised.ok, true);
    assert.equal(raised.wrote, true);
    assert.equal(raised.stage, 'steady');
  });
});

describe('local import partial-write detection', () => {
  it('rolls back earlier stores, journal and stage floor when the stage-floor write fails', async () => {
    const priorJourney = JSON.stringify({
      entries: [{ at: '2026-12-01T08:00:00.000Z', minutes: 10 }]
    });
    const priorFloor = JSON.stringify({ highestStage: 'begin' });
    const priorSentences = JSON.stringify({
      entries: [{ at: '2026-12-10T08:00:00.000Z', source: 'diary', text: 'keep me' }]
    });
    const storage = memStorage({
      [JOURNEY_KEY]: priorJourney,
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: priorFloor,
      [LOCAL_SENTENCE_STORAGE_KEY]: priorSentences
    });
    storage.failSet = (k) => k === GROWTH_JOURNEY_STAGE_FLOOR_KEY;

    const snap = serializePracticeBackupSnapshot(memStorage());
    snap.stores[JOURNEY_KEY] = {
      entries: [{ at: '2026-12-18T08:00:00.000Z', minutes: 3 }]
    };
    snap.stores[LOTUS_KEY] = {
      lifetimeMinutes: 400,
      scoreEligibleLifetimeMinutes: 400,
      growthJourneyStageFloor: 'integrated'
    };
    snap.localSentences = {
      entries: [{ at: '2026-12-18T09:00:00.000Z', source: 'diary', text: 'overwrite' }]
    };

    const res = await importPracticeSnapshotAtomic(storage, snap);
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'storage_full');
    assert.equal(storage.getItem(JOURNEY_KEY), priorJourney);
    assert.equal(storage.getItem(GROWTH_JOURNEY_STAGE_FLOOR_KEY), priorFloor);
    assert.equal(storage.getItem(LOCAL_SENTENCE_STORAGE_KEY), priorSentences);
    assert.equal(storage.getItem(LOTUS_KEY), null);
  });

  it('rolls back when the derived daily-completion write fails', async () => {
    const today = getLocalDateKey(new Date());
    const priorJourney = JSON.stringify({
      entries: [{ at: '2026-12-01T08:00:00.000Z', minutes: 10 }]
    });
    const storage = memStorage({
      [JOURNEY_KEY]: priorJourney
    });
    storage.failSet = (k) => k === DAILY_KEY;

    const snap = serializePracticeBackupSnapshot(memStorage());
    snap.stores[JOURNEY_KEY] = {
      entries: [{ at: '2026-12-18T08:00:00.000Z', minutes: 3 }]
    };
    snap.stores[PRACTICE_DAYS_KEY] = {
      days: [{ date: today, totalMinutes: 12 }]
    };

    const res = await importPracticeSnapshotAtomic(storage, snap);
    assert.equal(res.ok, false);
    assert.notEqual(res.ok, true);
    assert.equal(storage.getItem(JOURNEY_KEY), priorJourney);
    assert.equal(storage.getItem(PRACTICE_DAYS_KEY), null);
    assert.equal(storage.getItem(DAILY_KEY), null);
  });

  it('returns rollback_incomplete when rollback cannot restore prior local values', async () => {
    const priorJourney = JSON.stringify({
      entries: [{ at: '2026-12-01T08:00:00.000Z', minutes: 10 }]
    });
    const storage = memStorage({
      [JOURNEY_KEY]: priorJourney,
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'begin' })
    });
    let floorFailed = false;
    storage.failSet = (k, v) => {
      if (k === GROWTH_JOURNEY_STAGE_FLOOR_KEY) {
        floorFailed = true;
        return true;
      }
      if (floorFailed && k === JOURNEY_KEY && v === priorJourney) return true;
      return false;
    };

    const snap = serializePracticeBackupSnapshot(memStorage());
    snap.stores[JOURNEY_KEY] = {
      entries: [{ at: '2026-12-18T08:00:00.000Z', minutes: 3 }]
    };
    snap.stores[LOTUS_KEY] = {
      lifetimeMinutes: 400,
      scoreEligibleLifetimeMinutes: 400,
      growthJourneyStageFloor: 'integrated'
    };

    const res = await importPracticeSnapshotAtomic(storage, snap);
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'rollback_incomplete');
    assert.notEqual(storage.getItem(JOURNEY_KEY), priorJourney);
  });
});

describe('cloud restore rollback integrity', () => {
  it('returns rollback_incomplete when cloud rollback cannot restore prior values', async () => {
    const priorJourney = JSON.stringify({
      entries: [{ at: '2026-12-01T08:00:00.000Z', minutes: 10 }]
    });
    const storage = memStorage({
      [JOURNEY_KEY]: priorJourney
    });
    enablePracticeBackupOptIn(storage, { email: 'u@example.com', deviceToken: 'tok-rb' });

    let sawFailure = false;
    storage.failSet = (k, v) => {
      if (k === 'focus-tiger.practice-days.v1') {
        sawFailure = true;
        return true;
      }
      if (sawFailure && k === JOURNEY_KEY && v === priorJourney) return true;
      return false;
    };

    const cloudSnap = serializePracticeBackupCloudSnapshot(memStorage());
    cloudSnap.stores[JOURNEY_KEY] = {
      entries: [{ at: '2026-12-18T08:00:00.000Z', minutes: 4 }]
    };
    cloudSnap.stores['focus-tiger.practice-days.v1'] = {
      days: [{ date: '2026-12-26', totalMinutes: 8 }]
    };

    const res = await pullAndMergePracticeBackup({
      storage,
      postJson: async () => ({ snapshot: cloudSnap })
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'rollback_incomplete');
  });

  it('still rolls back and reports storage_full when rollback itself succeeds', async () => {
    const priorJourney = JSON.stringify({
      entries: [{ at: '2026-12-01T08:00:00.000Z', minutes: 10 }]
    });
    const storage = memStorage({
      [JOURNEY_KEY]: priorJourney
    });
    enablePracticeBackupOptIn(storage, { email: 'u@example.com', deviceToken: 'tok-ok' });
    storage.failSet = (k) => k === 'focus-tiger.practice-days.v1';

    const cloudSnap = serializePracticeBackupCloudSnapshot(memStorage());
    cloudSnap.stores[JOURNEY_KEY] = {
      entries: [{ at: '2026-12-18T08:00:00.000Z', minutes: 4 }]
    };
    cloudSnap.stores['focus-tiger.practice-days.v1'] = {
      days: [{ date: '2026-12-26', totalMinutes: 8 }]
    };

    const res = await pullAndMergePracticeBackup({
      storage,
      postJson: async () => ({ snapshot: cloudSnap })
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'storage_full');
    assert.equal(storage.getItem(JOURNEY_KEY), priorJourney);
  });
});

describe('rollback_incomplete gentle copy', () => {
  it('maps local import and cloud restore to calm EN/ZH/JA copy', () => {
    for (const locale of ['en', 'zh', 'ja']) {
      const expected = rollbackNoticeSlice[locale].PRACTICE_BACKUP_ROLLBACK_INCOMPLETE;
      assert.equal(typeof expected, 'string');
      assert.ok(expected.length > 12);
      assert.equal(cloudRollbackCopy(locale), expected);
      assert.equal(cloudRollbackCopy(locale), expected);
      assert.doesNotMatch(expected, /rollback_incomplete|QuotaExceeded|err\.message|HTTP\s*\d/i);
      const shown = emailJourneyStatusKeyForError({ reason: 'rollback_incomplete' });
      assert.equal(shown, 'PRACTICE_BACKUP_ROLLBACK_INCOMPLETE');
      if (locale !== 'zh') {
        setLocale(locale);
        assert.equal(t(shown), expected);
      }
    }
    const localUi = readFileSync(new URL('../../ui/LocalPracticeDataUI.js', import.meta.url), 'utf8');
    assert.match(localUi, /practice-backup-rollback-notice\.json/);
    assert.match(localUi, /result\.reason === PRACTICE_BACKUP_ROLLBACK_INCOMPLETE_REASON/);
    assert.match(localUi, /practiceBackupRollbackIncompleteCopy\(\)/);
    setLocale('en');
    assert.equal(
      emailJourneyStatusKeyForError({ reason: 'wrong_passphrase' }),
      'EMAIL_JOURNEY_STATUS_WRONG_PASSPHRASE'
    );
  });
});
