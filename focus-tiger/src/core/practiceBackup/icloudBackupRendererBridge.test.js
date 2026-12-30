/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ICLOUD_AUTO_BACKUP_STORAGE_KEY,
  createIcloudBackupRendererBridge,
  formatIcloudBackupTimestamp,
  readIcloudAutoBackupState,
  writeIcloudAutoBackupState
} from './icloudBackupRendererBridge.js';
import { createIcloudAutoBackupController } from './icloudBackupAutoController.js';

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

describe('T159 Part B · icloudBackupRendererBridge & autoController', () => {
  it('defaults to enabled: false and degrades gracefully in Web mode without desktopShell', async () => {
    const storage = memStorage();
    const state = readIcloudAutoBackupState(storage);
    assert.equal(state.enabled, false);
    assert.equal(state.lastBackupAt, null);

    const webBridge = createIcloudBackupRendererBridge({ desktopShell: null });
    assert.equal(webBridge.isAvailable(), false);
    assert.equal((await webBridge.getStatus()).reason, 'desktop_only');
    assert.equal((await webBridge.writeBackup('{}')).reason, 'desktop_only');
    assert.deepEqual((await webBridge.listBackups()).backups, []);
    assert.equal((await webBridge.readBackup()).reason, 'desktop_only');
    assert.equal((await webBridge.chooseFolder()).reason, 'desktop_only');
    assert.equal((await webBridge.revealFolder()).reason, 'desktop_only');
  });

  it('formats timestamps deterministically with explicit timeZone (TZ=UTC safe)', () => {
    const iso = '2026-12-30T07:08:00.000Z';
    assert.equal(formatIcloudBackupTimestamp(iso, { timeZone: 'UTC' }), '2026-12-30 07:08');
    assert.equal(
      formatIcloudBackupTimestamp(iso, { timeZone: 'Asia/Shanghai' }),
      '2026-12-30 15:08'
    );
    assert.equal(formatIcloudBackupTimestamp('invalid-date', { timeZone: 'UTC' }), '');
  });

  it('throttles maybeAutoBackup when enabled and updates local state on runNow', async () => {
    const storage = memStorage({
      'focus-tiger.practice-days.v1': JSON.stringify({
        days: [{ date: '2026-12-30', totalMinutes: 10 }]
      })
    });
    const writes = [];
    const mockShell = {
      getIcloudBackupStatus: async () => ({ ok: true, available: true, icloudAvailable: true }),
      writeIcloudBackup: async ({ json }) => {
        writes.push(json);
        return {
          ok: true,
          filename: `samatia-backup-${writes.length}.json`,
          savedAtIso: new Date(nowMs).toISOString()
        };
      },
      listIcloudBackups: async () => ({ ok: true, backups: [] }),
      readIcloudBackup: async () => ({ ok: false, reason: 'no_backups' })
    };

    let nowMs = Date.parse('2026-12-30T08:00:00.000Z');
    const controller = createIcloudAutoBackupController({
      storage,
      bridge: createIcloudBackupRendererBridge({ desktopShell: mockShell }),
      now: () => new Date(nowMs),
      minIntervalMs: 60_000
    });

    // Disabled by default -> skipped
    const r0 = await controller.maybeAutoBackup();
    assert.equal(r0.skipped, true);
    assert.equal(r0.reason, 'disabled');
    assert.equal(writes.length, 0);

    // Enable -> runs once, then throttles within 60s
    writeIcloudAutoBackupState(storage, { enabled: true });
    const r1 = await controller.maybeAutoBackup();
    assert.equal(r1.ok, true);
    assert.equal(writes.length, 1);
    const savedState = JSON.parse(storage.getItem(ICLOUD_AUTO_BACKUP_STORAGE_KEY));
    assert.equal(savedState.lastBackupFilename, 'samatia-backup-1.json');
    assert.ok(savedState.lastRecordCount >= 1);

    nowMs += 30_000;
    const r2 = await controller.maybeAutoBackup();
    assert.equal(r2.skipped, true);
    assert.equal(r2.reason, 'throttled');

    // Manual runNow bypasses throttle
    const r3 = await controller.runNow();
    assert.equal(r3.ok, true);
    assert.equal(writes.length, 2);
  });
});
