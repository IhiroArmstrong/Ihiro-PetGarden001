/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// #642 P2-6: importing a backup while device storage is full used to show only
// the generic "Import failed" copy. importPracticeSnapshotAtomic already returns
// the controlled reason 'storage_full' (QuotaExceededError mapped upstream, prior
// data rolled back), so LocalPracticeDataUI now maps that reason to a dedicated
// gentle trilingual notice. Also locks that generic failures still fall back and
// that #2718 overwrite confirmation + malformed-store rejection stay intact.
// zh is a draft locale (setLocale refuses it), so zh copy is locked via tInLocale.
// Offline DOM stub, no jsdom / Chromium / Vite.
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { installLocalDataRitualPrefDom } from './localDataRitualPrefEdgeGuardDom.helper.mjs';

const { LocalPracticeDataUI } = await import('./LocalPracticeDataUI.js');
const { serializePracticeBackupSnapshot } = await import('../core/practiceBackup/practiceBackupSnapshot.js');
const { setLocale, t, tInLocale } = await import('../locales/i18n.js');

const KEY = 'LOCAL_DATA_IMPORT_ERR_STORAGE_FULL';
const JOURNEY_KEY = 'focus-tiger.journey-log.v1';
const slice = JSON.parse(
  readFileSync(new URL('../locales/slices/practice-backup-storage-full.json', import.meta.url), 'utf8')
);
const RAW_LEAK = /QuotaExceeded|quota|storage_full|DOMException|Error:|undefined|null/i;

let env;
beforeEach(() => {
  env = installLocalDataRitualPrefDom();
  delete globalThis.desktopShell;
  setLocale('en');
});

const mount = () => {
  const r = env.doc.createElement('div');
  env.doc.body.appendChild(r);
  return r;
};

function dumpStorage() {
  const out = {};
  for (let i = 0; i < env.storage.length; i++) {
    const k = env.storage.key(i);
    out[k] = env.storage.getItem(k);
  }
  return JSON.stringify(Object.entries(out).sort());
}

function seedLocal() {
  env.storage.setItem(JOURNEY_KEY, JSON.stringify({ entries: [{ id: 'local-1', minutes: 5 }] }));
}

async function primedWithLocalData() {
  seedLocal();
  const ui = new LocalPracticeDataUI(mount(), { storage: env.storage });
  const snap = serializePracticeBackupSnapshot(env.storage);
  snap.stores[JOURNEY_KEY] = { entries: [{ id: 'file-1', minutes: 50 }] };
  ui.fileInput.files = [{ text: async () => JSON.stringify(snap) }];
  await ui._onFileSelected();
  return ui;
}

function makeQuotaThrow() {
  const originalSet = env.storage.setItem;
  let writes = 0;
  env.storage.setItem = (k, v) => {
    writes += 1;
    if (writes === 2) {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    }
    originalSet(k, v);
  };
  return () => {
    env.storage.setItem = originalSet;
  };
}

describe('practice backup import storage_full gentle notice', () => {
  it('slice carries gentle EN / ZH / JA copy and i18n resolves it in every locale', () => {
    for (const loc of ['en', 'zh', 'ja']) {
      const text = slice[loc][KEY];
      assert.equal(typeof text, 'string');
      assert.ok(text.length > 10, loc);
      assert.doesNotMatch(text, RAW_LEAK, loc);
      assert.equal(tInLocale(loc, KEY), text, loc);
    }
    assert.match(slice.en[KEY], /storage is full/i);
    assert.match(slice.en[KEY], /weren't changed/i);
    assert.match(slice.zh[KEY], /存储空间已满/);
    assert.match(slice.zh[KEY], /没有改动/);
    assert.match(slice.ja[KEY], /保存容量がいっぱい/);
    assert.match(slice.ja[KEY], /そのまま残っています/);
    assert.notEqual(slice.en[KEY], tInLocale('en', 'LOCAL_DATA_IMPORT_ERR_WRITE'));
  });

  it('#2718 overwrite confirmation still appears before import when local data exists', async () => {
    const ui = await primedWithLocalData();
    assert.equal(ui._needsOverwriteConfirm, true);
    assert.equal(ui.previewEl.hidden, false);
    assert.equal(ui.headingEl.hidden, false);
    assert.equal(ui.confirmRow.hidden, false);
    assert.equal(ui.confirmBtn.disabled, true, 'confirm stays disabled until acknowledged');
    ui.destroy();
  });

  it('storage_full shows the dedicated gentle notice (EN), keeps prior data, no raw error', async () => {
    let imported = 0;
    seedLocal();
    const ui = new LocalPracticeDataUI(mount(), { storage: env.storage, onImported: () => imported++ });
    const snap = serializePracticeBackupSnapshot(env.storage);
    snap.stores[JOURNEY_KEY] = { entries: [{ id: 'file-1', minutes: 50 }] };
    ui.fileInput.files = [{ text: async () => JSON.stringify(snap) }];
    await ui._onFileSelected();
    const before = dumpStorage();
    const restore = makeQuotaThrow();
    await ui._onConfirmImport();
    restore();
    assert.equal(imported, 0);
    assert.equal(ui.importStatusEl.hidden, false);
    assert.equal(ui.importStatusEl.dataset.kind, 'error');
    assert.equal(ui.importStatusEl.textContent, slice.en[KEY]);
    assert.notEqual(ui.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_ERR_WRITE'));
    assert.doesNotMatch(ui.importStatusEl.textContent, RAW_LEAK);
    assert.equal(ui.retryBtn.hidden, false);
    assert.equal(dumpStorage(), before, 'existing records unchanged after rollback');
    ui.destroy();
  });

  it('storage_full shows the dedicated gentle notice in JA', async () => {
    setLocale('ja');
    const ui = await primedWithLocalData();
    const restore = makeQuotaThrow();
    await ui._onConfirmImport();
    restore();
    assert.equal(ui.importStatusEl.textContent, slice.ja[KEY]);
    assert.notEqual(ui.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_ERR_WRITE'));
    assert.doesNotMatch(ui.importStatusEl.textContent, RAW_LEAK);
    ui.destroy();
    setLocale('en');
  });

  it('generic import failure still falls back to the generic write copy', async () => {
    const ui = await primedWithLocalData();
    ui._storage = null; // atomic import returns { ok:false, reason:'no_storage' }
    await ui._onConfirmImport();
    assert.equal(ui.importStatusEl.dataset.kind, 'error');
    assert.equal(ui.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_ERR_WRITE'));
    assert.notEqual(ui.importStatusEl.textContent, slice.en[KEY]);
    assert.doesNotMatch(ui.importStatusEl.textContent, /no_storage/);
    ui.destroy();
  });

  it('#2718 malformed store file is still rejected before preview with format copy', async () => {
    seedLocal();
    const ui = new LocalPracticeDataUI(mount(), { storage: env.storage });
    const snap = serializePracticeBackupSnapshot(env.storage);
    snap.stores[JOURNEY_KEY] = 'garbage';
    ui.fileInput.files = [{ text: async () => JSON.stringify(snap) }];
    await ui._onFileSelected();
    assert.equal(ui.previewEl.hidden, true);
    assert.equal(ui.importStatusEl.dataset.kind, 'error');
    assert.equal(ui.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_ERR_FORMAT'));
    assert.equal(ui._pendingSnapshot, null);
    ui.destroy();
  });
});
