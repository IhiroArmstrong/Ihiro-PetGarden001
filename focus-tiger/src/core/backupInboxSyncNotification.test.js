/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * F-079 / T115 · BACKUP-INBOX-SYNC 补测（只测，不改业务代码）。
 *
 * 覆盖：
 * - countInboxItemsImportedFromCloud：只数云端有、本地没有的收件箱行（按 id）。
 * - wireBackupInboxSyncNotification：首次导入入队、同日重复去重、0 新增不入队、
 *   次日（UTC 日期不同）可再入队、service 缺失不抛错。
 * - pullAndMergePracticeBackup 真实恢复链路：恢复 → 统计云端新增收件箱行 → 入队
 *   BACKUP-INBOX-SYNC。
 *
 * 注意：去重日键取注入 now 的 UTC 日期（toISOString().slice(0, 10)）；而 service.enqueue
 * 没有收到注入的 now，去重标记时间与每日上限按真实当前时间计算。
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import {
  countInboxItemsImportedFromCloud,
  wireBackupInboxSyncNotification
} from './inAppNotificationWiring.js';
import { InAppNotificationService } from './inAppNotificationService.js';
import { InAppNotificationStore } from './inAppNotificationStore.js';
import { setLiveInAppNotificationService } from './inAppNotificationLiveService.js';
import { IN_APP_NOTIFICATION_STORAGE_KEY } from './inAppNotificationCatalog.js';
import {
  enablePracticeBackupOptIn,
  pullAndMergePracticeBackup,
  resetPracticeBackupSyncForTests
} from './practiceBackup/practiceBackupSync.js';
import { serializePracticeBackupCloudSnapshot } from './practiceBackup/practiceBackupSnapshot.js';
import { setPracticeBackupCloudEnabledForTests } from './practiceBackup/practiceBackupCloudEnabled.js';

const DAY1 = new Date('2026-12-22T10:00:00.000Z');
const DAY1_LATER = new Date('2026-12-22T23:30:00.000Z');
const DAY2 = new Date('2026-12-23T00:30:00.000Z');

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

function inboxRow(id, eventId = 'GROWTH-STAGE') {
  return {
    id,
    eventId,
    dedupeKey: 'default',
    bodyKey: 'IN_APP_NOTIF_BODY_GROWTH_STAGE',
    createdAt: '2026-12-20T08:00:00.000Z',
    readAt: null,
    important: false
  };
}

function inboxState(items) {
  return { version: 1, items, mutedEventIds: [], dailyEnqueueCounts: {}, dedupeMarks: {} };
}

function realService(storage = memStorage()) {
  const store = new InAppNotificationStore({ storage });
  return { storage, store, service: new InAppNotificationService(store) };
}

function countEvent(store, eventId) {
  return store.getState().items.filter((row) => row.eventId === eventId).length;
}

describe('countInboxItemsImportedFromCloud (F-079)', () => {
  it('counts only cloud rows whose id is absent locally', () => {
    const local = inboxState([inboxRow('a'), inboxRow('b')]);
    const cloud = inboxState([inboxRow('b'), inboxRow('c'), inboxRow('d')]);
    assert.equal(countInboxItemsImportedFromCloud(local, cloud), 2);
  });

  it('treats an empty local inbox as all valid cloud rows being new', () => {
    const cloud = inboxState([inboxRow('a'), inboxRow('z')]);
    assert.equal(countInboxItemsImportedFromCloud(null, cloud), 2);
  });

  it('returns 0 when cloud has nothing new, is null, or is malformed', () => {
    const local = inboxState([inboxRow('a'), inboxRow('b')]);
    assert.equal(countInboxItemsImportedFromCloud(local, inboxState([inboxRow('a')])), 0);
    assert.equal(countInboxItemsImportedFromCloud(local, null), 0);
    assert.equal(countInboxItemsImportedFromCloud(local, 'not json'), 0);
    assert.equal(countInboxItemsImportedFromCloud(null, null), 0);
  });

  it('ignores malformed cloud rows that normalization drops', () => {
    const cloud = inboxState([{ id: 'broken' }, inboxRow('ok')]);
    assert.equal(countInboxItemsImportedFromCloud(null, cloud), 1);
  });
});

describe('wireBackupInboxSyncNotification (F-079)', () => {
  it('first import with importedCount > 0 enqueues BACKUP-INBOX-SYNC with the day dedupe key', () => {
    const calls = [];
    const service = {
      enqueue(eventId, opts = {}) {
        calls.push({ eventId, opts });
        return { eventId };
      }
    };
    wireBackupInboxSyncNotification(service, 2, DAY1);
    assert.deepEqual(calls, [
      { eventId: 'BACKUP-INBOX-SYNC', opts: { dedupeKey: 'inbox-sync:2026-12-22' } }
    ]);
  });

  it('first import writes one BACKUP-INBOX-SYNC row with the catalog body key', () => {
    const { store, service } = realService();
    wireBackupInboxSyncNotification(service, 1, DAY1);
    const rows = store.getState().items.filter((r) => r.eventId === 'BACKUP-INBOX-SYNC');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].dedupeKey, 'inbox-sync:2026-12-22');
    assert.equal(rows[0].bodyKey, 'IN_APP_NOTIF_BODY_BACKUP_INBOX_SYNC');
  });

  it('same-day repeat import does not add a second BACKUP-INBOX-SYNC', () => {
    const { store, service } = realService();
    wireBackupInboxSyncNotification(service, 1, DAY1);
    wireBackupInboxSyncNotification(service, 3, DAY1_LATER);
    assert.equal(countEvent(store, 'BACKUP-INBOX-SYNC'), 1);
  });

  it('zero / negative / missing importedCount does not enqueue', () => {
    const calls = [];
    const service = {
      enqueue(eventId, opts = {}) {
        calls.push(eventId);
        return { eventId };
      }
    };
    wireBackupInboxSyncNotification(service, 0, DAY1);
    wireBackupInboxSyncNotification(service, -1, DAY1);
    wireBackupInboxSyncNotification(service, undefined, DAY1);
    assert.deepEqual(calls, []);

    const { store, service: real } = realService();
    wireBackupInboxSyncNotification(real, 0, DAY1);
    assert.equal(countEvent(store, 'BACKUP-INBOX-SYNC'), 0);
  });

  it('next UTC day uses a new dedupe key and can enqueue again', () => {
    const { store, service } = realService();
    wireBackupInboxSyncNotification(service, 1, DAY1);
    wireBackupInboxSyncNotification(service, 1, DAY1_LATER);
    wireBackupInboxSyncNotification(service, 1, DAY2);
    const keys = store
      .getState()
      .items.filter((r) => r.eventId === 'BACKUP-INBOX-SYNC')
      .map((r) => r.dedupeKey)
      .sort();
    assert.deepEqual(keys, ['inbox-sync:2026-12-22', 'inbox-sync:2026-12-23']);
  });

  it('missing live service is a no-op and does not throw', () => {
    assert.doesNotThrow(() => wireBackupInboxSyncNotification(null, 2, DAY1));
  });
});

describe('pullAndMergePracticeBackup → BACKUP-INBOX-SYNC (F-079 flow)', () => {
  beforeEach(() => {
    resetPracticeBackupSyncForTests();
    setPracticeBackupCloudEnabledForTests(true);
  });
  afterEach(() => {
    setLiveInAppNotificationService(null);
  });

  function optedInStorage(localInbox) {
    const storage = memStorage(
      localInbox
        ? { [IN_APP_NOTIFICATION_STORAGE_KEY]: JSON.stringify(localInbox) }
        : {}
    );
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    return storage;
  }

  function cloudPost(cloudInbox) {
    const cloudStorage = memStorage({
      [IN_APP_NOTIFICATION_STORAGE_KEY]: JSON.stringify(cloudInbox),
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [{ id: 'cloud-1', at: '2026-01-02T00:00:00.000Z', minutes: 2 }]
      })
    });
    return async () => ({
      ok: true,
      snapshot: serializePracticeBackupCloudSnapshot(cloudStorage)
    });
  }

  it('restore that brings new cloud inbox rows enqueues BACKUP-INBOX-SYNC once per day', async () => {
    const storage = optedInStorage(inboxState([inboxRow('local-a')]));
    const { store, service } = realService(storage);
    setLiveInAppNotificationService(service);

    const first = await pullAndMergePracticeBackup({
      storage,
      postJson: cloudPost(inboxState([inboxRow('local-a'), inboxRow('cloud-b')])),
      now: DAY1
    });
    assert.equal(first.ok, true);
    assert.equal(first.merged, true);
    assert.equal(countEvent(store, 'BACKUP-INBOX-SYNC'), 1);
    assert.ok(store.getState().items.some((r) => r.id === 'cloud-b'));

    // Same UTC day, another restore that brings yet another new row: deduped.
    const second = await pullAndMergePracticeBackup({
      storage,
      postJson: cloudPost(inboxState([inboxRow('cloud-c')])),
      now: DAY1_LATER
    });
    assert.equal(second.merged, true);
    assert.equal(countEvent(store, 'BACKUP-INBOX-SYNC'), 1);

    // Next-UTC-day re-emit is covered by the direct wiring test above. In this
    // full flow each restore also enqueues EMAIL-RESTORE, so by the third restore
    // the real-day inbox cap (3) is reached and would mask the dedupe result.
  });

  it('restore on a later UTC day enqueues BACKUP-INBOX-SYNC with that day key', async () => {
    const storage = optedInStorage(inboxState([inboxRow('local-a')]));
    const { store, service } = realService(storage);
    setLiveInAppNotificationService(service);

    const res = await pullAndMergePracticeBackup({
      storage,
      postJson: cloudPost(inboxState([inboxRow('cloud-b')])),
      now: DAY2
    });
    assert.equal(res.merged, true);
    const rows = store.getState().items.filter((r) => r.eventId === 'BACKUP-INBOX-SYNC');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].dedupeKey, 'inbox-sync:2026-12-23');
  });

  it('restore whose cloud inbox has no new rows does not enqueue BACKUP-INBOX-SYNC', async () => {
    const storage = optedInStorage(inboxState([inboxRow('local-a'), inboxRow('local-b')]));
    const { store, service } = realService(storage);
    setLiveInAppNotificationService(service);

    const res = await pullAndMergePracticeBackup({
      storage,
      postJson: cloudPost(inboxState([inboxRow('local-a')])),
      now: DAY1
    });
    assert.equal(res.merged, true);
    assert.equal(countEvent(store, 'BACKUP-INBOX-SYNC'), 0);
  });
});
