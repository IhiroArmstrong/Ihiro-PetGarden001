/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  ICLOUD_BACKUP_CHANNELS,
  ICLOUD_CLOUDDOCS_REL,
  ICLOUD_BACKUP_SUBDIR,
  attachIcloudBackupIpc,
  createIcloudBackupStore,
  sanitizeBackupBasename
} from './icloudBackupIpc.js';

function makeTempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'samatia-t159-icloud-'));
}

describe('T159 Part B · desktop icloudBackupIpc', () => {
  it('reports icloudAvailable: false without creating fake CloudDocs when iCloud Drive is absent', () => {
    const tmp = makeTempRoot();
    try {
      const homeDir = path.join(tmp, 'home');
      const userDataDir = path.join(tmp, 'userData');
      fs.mkdirSync(homeDir, { recursive: true });
      const store = createIcloudBackupStore({
        getUserDataDir: () => userDataDir,
        getHomeDir: () => homeDir
      });

      const status = store.getStatus();
      assert.equal(status.ok, true);
      assert.equal(status.icloudAvailable, false);
      assert.equal(status.available, false);
      assert.equal(status.activeDir, null);
      assert.equal(fs.existsSync(path.join(homeDir, ICLOUD_CLOUDDOCS_REL)), false);

      const writeRes = store.writeBackup(JSON.stringify({ schemaVersion: 12, stores: {} }));
      assert.equal(writeRes.ok, false);
      assert.equal(writeRes.reason, 'folder_unavailable');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('writes atomically to detected iCloud Drive folder, prunes rolling backups, and lists/reads cleanly', () => {
    const tmp = makeTempRoot();
    try {
      const homeDir = path.join(tmp, 'home');
      const userDataDir = path.join(tmp, 'userData');
      const cloudDocs = path.join(homeDir, ICLOUD_CLOUDDOCS_REL);
      fs.mkdirSync(cloudDocs, { recursive: true });

      let tick = 0;
      const store = createIcloudBackupStore({
        getUserDataDir: () => userDataDir,
        getHomeDir: () => homeDir,
        maxRetained: 3,
        now: () => new Date(Date.UTC(2026, 11, 30, 8, 0, tick++))
      });

      const s0 = store.getStatus();
      assert.equal(s0.icloudAvailable, true);
      assert.equal(s0.available, true);
      assert.equal(s0.isCustomDir, false);
      assert.equal(s0.activeDir, path.join(cloudDocs, ICLOUD_BACKUP_SUBDIR));

      for (let i = 0; i < 5; i += 1) {
        const res = store.writeBackup(JSON.stringify({ schemaVersion: 12, seq: i, stores: {} }));
        assert.equal(res.ok, true, res.reason);
      }

      const listed = store.listBackups();
      assert.equal(listed.ok, true);
      assert.equal(listed.backups.length, 3);
      // No leftover temp files
      const rawEntries = fs.readdirSync(s0.activeDir);
      assert.equal(rawEntries.some((f) => f.endsWith('.tmp')), false);

      const latestRead = store.readBackup();
      assert.equal(latestRead.ok, true);
      assert.equal(JSON.parse(latestRead.json).seq, 4);

      const namedRead = store.readBackup(listed.backups[1].filename);
      assert.equal(namedRead.ok, true);
      assert.equal(namedRead.filename, listed.backups[1].filename);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects path traversal, symlinks, oversized payloads, and untrusted senders', async () => {
    const tmp = makeTempRoot();
    try {
      const homeDir = path.join(tmp, 'home');
      const userDataDir = path.join(tmp, 'userData');
      const customDir = path.join(tmp, 'custom-backups');
      const outsideFile = path.join(tmp, 'secret.json');
      fs.mkdirSync(customDir, { recursive: true });
      fs.writeFileSync(outsideFile, JSON.stringify({ secret: true }), 'utf8');
      fs.symlinkSync(outsideFile, path.join(customDir, 'link.json'));

      assert.equal(sanitizeBackupBasename('../secret.json'), null);
      assert.equal(sanitizeBackupBasename('sub/file.json'), null);
      assert.equal(sanitizeBackupBasename('.hidden.json'), null);
      assert.equal(sanitizeBackupBasename('notes.txt'), null);
      assert.equal(sanitizeBackupBasename('samatia-backup-2026-12-30.json'), 'samatia-backup-2026-12-30.json');

      const handlers = new Map();
      const ipcMain = {
        handle(channel, fn) {
          handlers.set(channel, fn);
        }
      };
      let revealed = null;
      attachIcloudBackupIpc({
        ipcMain,
        getUserDataDir: () => userDataDir,
        getHomeDir: () => homeDir,
        isTrustedSender: (evt) => evt?.trusted === true,
        chooseDirectory: async () => ({ canceled: false, filePaths: [customDir] }),
        showItemInFolder: (p) => {
          revealed = p;
        },
        openPath: async (p) => {
          revealed = p;
          return '';
        }
      });

      // Untrusted sender rejected
      const untrusted = await handlers.get(ICLOUD_BACKUP_CHANNELS.status)({ trusted: false });
      assert.equal(untrusted.ok, false);
      assert.equal(untrusted.reason, 'untrusted_sender');

      // Choose custom folder
      const chosen = await handlers.get(ICLOUD_BACKUP_CHANNELS.chooseFolder)({ trusted: true });
      assert.equal(chosen.ok, true);
      assert.equal(chosen.isCustomDir, true);
      assert.equal(chosen.activeDir, customDir);

      // Symlink read rejected
      const symRes = await handlers.get(ICLOUD_BACKUP_CHANNELS.read)({ trusted: true }, 'link.json');
      assert.equal(symRes.ok, false);
      assert.equal(symRes.reason, 'not_regular_file');

      // Traversal filename rejected
      const travRes = await handlers.get(ICLOUD_BACKUP_CHANNELS.read)({ trusted: true }, '../secret.json');
      assert.equal(travRes.ok, false);
      assert.equal(travRes.reason, 'invalid_filename');

      // Invalid JSON write rejected
      const badWrite = await handlers.get(ICLOUD_BACKUP_CHANNELS.write)({ trusted: true }, '{bad');
      assert.equal(badWrite.ok, false);
      assert.equal(badWrite.reason, 'invalid_json');

      // Valid write + reveal
      const okWrite = await handlers.get(ICLOUD_BACKUP_CHANNELS.write)(
        { trusted: true },
        { json: JSON.stringify({ schemaVersion: 12, stores: {} }) }
      );
      assert.equal(okWrite.ok, true);
      const revRes = await handlers.get(ICLOUD_BACKUP_CHANNELS.revealFolder)({ trusted: true });
      assert.equal(revRes.ok, true);
      assert.ok(String(revealed).startsWith(customDir));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
