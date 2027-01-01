/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  ZEN_SPACE_BACKDROP_ERROR,
  ZEN_SPACE_BACKDROP_PRESETS,
  ZEN_SPACE_BACKDROP_STORAGE_KEY,
  fitZenSpaceBackdropSize,
  sanitizeZenSpaceBackdropSelection,
  validateZenSpaceBackdropFile,
  zenSpaceBackdropErrorCopyKey
} from './zenSpaceBackdropCatalog.js';
import { processZenSpaceBackdropImage } from './zenSpaceBackdropMedia.js';
import {
  clearCustomBackdrop,
  loadCustomBackdrop,
  readZenSpaceBackdropSelection,
  resolveZenSpaceBackdropSource,
  restoreDefaultBackdrop,
  saveCustomBackdrop,
  selectCustomBackdrop,
  selectZenSpaceBackdropPreset,
  subscribeZenSpaceBackdropChange
} from './zenSpaceBackdropStore.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from '../localStateKeys.js';
import {
  LOCAL_BACKUP_RESET_ONLY_KEYS,
  PRACTICE_BACKUP_EXPORT_KEYS
} from '../practiceBackup/localBackupStorageRegistry.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ftRoot = path.join(here, '..', '..', '..');

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    _map: map
  };
}

/** Minimal in-memory IndexedDB factory. */
function memoryIndexedDb({ failWith = null } = {}) {
  const data = new Map();
  const stores = new Set();
  const factory = {
    data,
    open() {
      const req = {};
      queueMicrotask(() => {
        if (failWith) {
          req.error = failWith;
          req.onerror?.();
          return;
        }
        const db = {
          objectStoreNames: { contains: (n) => stores.has(n) },
          createObjectStore: (n) => {
            stores.add(n);
            return {};
          },
          close() {},
          transaction() {
            const tx = {};
            const later = (fn) => queueMicrotask(fn);
            const mk = (fn) => {
              const r = {};
              later(() => {
                try {
                  r.result = fn();
                  r.onsuccess?.();
                  later(() => tx.oncomplete?.());
                } catch (err) {
                  r.error = err;
                  tx.error = err;
                  r.onerror?.();
                  later(() => tx.onabort?.());
                }
              });
              return r;
            };
            tx.objectStore = () => ({
              put: (row) => mk(() => {
                data.set(row.id, row);
                return row.id;
              }),
              get: (id) => mk(() => data.get(id)),
              delete: (id) => mk(() => {
                data.delete(id);
              })
            });
            return tx;
          }
        };
        req.result = db;
        if (stores.size === 0) req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    }
  };
  return factory;
}

function throwingIndexedDb(err) {
  return {
    open() {
      throw err;
    }
  };
}

function fakeFile({ type = 'image/png', name = 'room.png', size = 1024 } = {}) {
  return { type, name, size };
}

function fakeBlob(type = 'image/webp', size = 500) {
  return { type, size };
}

function processorOk(width = 1600, height = 900) {
  const calls = [];
  const fn = async (file, deps) => {
    calls.push({ file, deps });
    return { ok: true, blob: fakeBlob(), width, height, mime: 'image/webp' };
  };
  fn.calls = calls;
  return fn;
}

test('catalog: tatami default plus room and 0101V presets map to public webp paths that exist on disk', () => {
  assert.deepEqual(
    ZEN_SPACE_BACKDROP_PRESETS.map((p) => p.src),
    [
      '/images/zen-backdrops/tatami-room.webp',
      '/images/zen-backdrops/zen-room-1.webp',
      '/images/zen-backdrops/zen-room-2.webp',
      '/images/zen-backdrops/zen-room-3.webp',
      '/images/zen-backdrops/backdrop-0101v-01.webp',
      '/images/zen-backdrops/backdrop-0101v-02.webp',
      '/images/zen-backdrops/backdrop-0101v-03.webp',
      '/images/zen-backdrops/backdrop-0101v-04.webp',
      '/images/zen-backdrops/backdrop-0101v-05.webp',
      '/images/zen-backdrops/backdrop-0101v-06.webp',
      '/images/zen-backdrops/backdrop-0101v-07.webp',
      '/images/zen-backdrops/backdrop-0101v-08.webp',
      '/images/zen-backdrops/backdrop-0101v-09.webp'
    ]
  );
  for (const p of ZEN_SPACE_BACKDROP_PRESETS) {
    const file = path.join(ftRoot, 'public', p.src.replace(/^\//, ''));
    assert.ok(existsSync(file), file);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(0, 4).toString('latin1'), 'RIFF');
    assert.equal(buf.subarray(8, 12).toString('latin1'), 'WEBP');
  }
});

test('storage key is on the reset whitelist and reset-only (not backup export)', () => {
  assert.equal(ZEN_SPACE_BACKDROP_STORAGE_KEY, 'focus-tiger.zen-space-backdrop.v1');
  assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(ZEN_SPACE_BACKDROP_STORAGE_KEY));
  assert.ok(LOCAL_BACKUP_RESET_ONLY_KEYS.includes(ZEN_SPACE_BACKDROP_STORAGE_KEY));
  assert.equal(PRACTICE_BACKUP_EXPORT_KEYS.includes(ZEN_SPACE_BACKDROP_STORAGE_KEY), false);
});

test('default selection is the tatami room; malformed stored values fall back safely', () => {
  const storage = memoryStorage();
  assert.deepEqual(readZenSpaceBackdropSelection(storage), { mode: 'preset-tatami', hasCustom: false });
  storage.setItem(ZEN_SPACE_BACKDROP_STORAGE_KEY, '{not json');
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-tatami');
  assert.equal(sanitizeZenSpaceBackdropSelection({ mode: 'preset-99' }).mode, 'preset-tatami');
  assert.equal(sanitizeZenSpaceBackdropSelection({ mode: 'custom', hasCustom: false }).mode, 'preset-tatami');
  assert.equal(sanitizeZenSpaceBackdropSelection({ mode: 'custom', hasCustom: true }).mode, 'custom');
  assert.equal(sanitizeZenSpaceBackdropSelection([1]).mode, 'preset-tatami');
});

test('switching presets 1/2/3 persists and notifies subscribers', () => {
  const storage = memoryStorage();
  const seen = [];
  const unsub = subscribeZenSpaceBackdropChange((d) => seen.push(d.selection.mode));
  for (const mode of ['preset-2', 'preset-3', 'preset-1']) {
    const r = selectZenSpaceBackdropPreset(mode, { storage });
    assert.equal(r.ok, true);
    assert.equal(readZenSpaceBackdropSelection(storage).mode, mode);
  }
  const bad = selectZenSpaceBackdropPreset('custom', { storage });
  assert.equal(bad.ok, false);
  unsub();
  assert.deepEqual(seen, ['preset-2', 'preset-3', 'preset-1']);
});

test('validation accepts PNG / JPEG / WebP by MIME and by extension fallback', () => {
  assert.deepEqual(validateZenSpaceBackdropFile(fakeFile({ type: 'image/png' })), { ok: true, format: 'png' });
  assert.deepEqual(validateZenSpaceBackdropFile(fakeFile({ type: 'image/jpeg', name: 'a.jpg' })), { ok: true, format: 'jpeg' });
  assert.deepEqual(validateZenSpaceBackdropFile(fakeFile({ type: 'image/webp', name: 'a.webp' })), { ok: true, format: 'webp' });
  assert.deepEqual(validateZenSpaceBackdropFile(fakeFile({ type: '', name: 'Photo.JPG' })), { ok: true, format: 'jpeg' });
  assert.deepEqual(validateZenSpaceBackdropFile(fakeFile({ type: 'application/octet-stream', name: 'x.webp' })), { ok: true, format: 'webp' });
});

test('validation rejects SVG / GIF / PDF / mismatched extension as unsupported_format', () => {
  for (const f of [
    fakeFile({ type: 'image/svg+xml', name: 'a.svg' }),
    fakeFile({ type: 'image/gif', name: 'a.gif' }),
    fakeFile({ type: 'application/pdf', name: 'a.pdf' }),
    fakeFile({ type: 'image/svg+xml', name: 'sneaky.png' }),
    fakeFile({ type: '', name: 'a.gif' }),
    fakeFile({ type: '', name: 'noext' })
  ]) {
    assert.deepEqual(validateZenSpaceBackdropFile(f), {
      ok: false,
      errorCode: ZEN_SPACE_BACKDROP_ERROR.UNSUPPORTED_FORMAT
    });
  }
});

test('validation rejects empty and >15 MB files', () => {
  assert.equal(validateZenSpaceBackdropFile(fakeFile({ size: 0 })).errorCode, 'empty_file');
  assert.equal(validateZenSpaceBackdropFile(null).errorCode, 'empty_file');
  assert.equal(validateZenSpaceBackdropFile(fakeFile({ size: 15 * 1024 * 1024 })).ok, true);
  assert.equal(validateZenSpaceBackdropFile(fakeFile({ size: 15 * 1024 * 1024 + 1 })).errorCode, 'file_too_large');
});

test('resize math caps the longer edge at 1920 and never upscales', () => {
  assert.deepEqual(fitZenSpaceBackdropSize(3840, 2160), { width: 1920, height: 1080, scale: 0.5 });
  assert.deepEqual(fitZenSpaceBackdropSize(1000, 4000), { width: 480, height: 1920, scale: 0.48 });
  assert.deepEqual(fitZenSpaceBackdropSize(800, 450), { width: 800, height: 450, scale: 1 });
  assert.equal(fitZenSpaceBackdropSize(0, 100), null);
  assert.equal(fitZenSpaceBackdropSize(NaN, 100), null);
});

test('processor draws at the fitted size and prefers WebP output', async () => {
  const drawn = [];
  const canvas = {
    getContext: () => ({
      drawImage: (...args) => drawn.push(args.slice(1))
    })
  };
  const encoded = [];
  const result = await processZenSpaceBackdropImage(fakeFile({ size: 10 }), {
    decode: async () => ({ source: {}, width: 4000, height: 3000 }),
    createCanvas: (w, h) => {
      canvas.width = w;
      canvas.height = h;
      return canvas;
    },
    encode: async (_c, type) => {
      encoded.push(type);
      return fakeBlob(type, 321);
    }
  });
  assert.equal(result.ok, true);
  assert.equal(result.width, 1920);
  assert.equal(result.height, 1440);
  assert.equal(canvas.width, 1920);
  assert.equal(canvas.height, 1440);
  assert.deepEqual(drawn, [[0, 0, 1920, 1440]]);
  assert.deepEqual(encoded, ['image/webp']);
  assert.equal(result.mime, 'image/webp');
});

test('processor falls back to JPEG when WebP encoding is unavailable', async () => {
  const result = await processZenSpaceBackdropImage(fakeFile({ size: 10 }), {
    decode: async () => ({ source: {}, width: 1000, height: 500 }),
    createCanvas: () => ({ getContext: () => ({ drawImage() {} }) }),
    encode: async (_c, type) => (type === 'image/webp' ? fakeBlob('image/png', 900) : fakeBlob('image/jpeg', 400))
  });
  assert.equal(result.ok, true);
  assert.equal(result.mime, 'image/jpeg');
  assert.equal(result.width, 1000);
});

test('processor decode failure returns invalid_image without throwing', async () => {
  const r1 = await processZenSpaceBackdropImage(fakeFile({ size: 10 }), {
    decode: async () => {
      throw new Error('boom');
    }
  });
  assert.deepEqual(r1, { ok: false, errorCode: 'invalid_image' });
  const r2 = await processZenSpaceBackdropImage(fakeFile({ size: 10 }), {
    decode: async () => null
  });
  assert.equal(r2.errorCode, 'invalid_image');
});

test('custom save / load / replace / select / clear / restore default with mock IndexedDB', async () => {
  const storage = memoryStorage();
  const indexedDB = memoryIndexedDb();
  const deps = { storage, indexedDB, processImage: processorOk() };

  const saved = await saveCustomBackdrop(fakeFile(), deps);
  assert.equal(saved.ok, true);
  assert.deepEqual(readZenSpaceBackdropSelection(storage).mode, 'custom');
  assert.equal(readZenSpaceBackdropSelection(storage).hasCustom, true);
  let row = await loadCustomBackdrop(deps);
  assert.ok(row && row.blob);
  assert.equal(indexedDB.data.size, 1);

  // Replace keeps a single record.
  const replaced = await saveCustomBackdrop(fakeFile({ type: 'image/webp', name: 'b.webp' }), {
    ...deps,
    processImage: async () => ({ ok: true, blob: fakeBlob('image/webp', 777), width: 10, height: 10, mime: 'image/webp' })
  });
  assert.equal(replaced.ok, true);
  assert.equal(indexedDB.data.size, 1);
  row = await loadCustomBackdrop(deps);
  assert.equal(row.blob.size, 777);

  // Switch to a preset keeps the custom image available.
  selectZenSpaceBackdropPreset('preset-3', { storage });
  assert.equal(readZenSpaceBackdropSelection(storage).hasCustom, true);
  const back = await selectCustomBackdrop(deps);
  assert.equal(back.ok, true);
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'custom');

  let src = await resolveZenSpaceBackdropSource(deps);
  assert.equal(src.kind, 'custom');

  const cleared = await clearCustomBackdrop(deps);
  assert.equal(cleared.ok, true);
  assert.equal(indexedDB.data.size, 0);
  assert.deepEqual(
    { ...readZenSpaceBackdropSelection(storage), updatedAt: undefined },
    { mode: 'preset-tatami', hasCustom: false, updatedAt: undefined }
  );

  await saveCustomBackdrop(fakeFile(), deps);
  selectZenSpaceBackdropPreset('preset-2', { storage });
  const restored = await restoreDefaultBackdrop(deps);
  assert.equal(restored.ok, true);
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-tatami');
  assert.equal(readZenSpaceBackdropSelection(storage).hasCustom, false);
  assert.equal(indexedDB.data.size, 0);
  src = await resolveZenSpaceBackdropSource(deps);
  assert.equal(src.src, '/images/zen-backdrops/tatami-room.webp');
});

test('failed upload leaves previous selection and stored image untouched', async () => {
  const storage = memoryStorage();
  const indexedDB = memoryIndexedDb();
  const deps = { storage, indexedDB, processImage: processorOk() };
  selectZenSpaceBackdropPreset('preset-2', { storage });
  const bad = await saveCustomBackdrop(fakeFile({ type: 'image/gif', name: 'a.gif' }), deps);
  assert.equal(bad.ok, false);
  assert.equal(bad.errorCode, 'unsupported_format');
  const broken = await saveCustomBackdrop(fakeFile(), {
    ...deps,
    processImage: async () => ({ ok: false, errorCode: 'invalid_image' })
  });
  assert.equal(broken.errorCode, 'invalid_image');
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-2');
  assert.equal(indexedDB.data.size, 0);
});

test('custom selected but blob missing resolves to the tatami default', async () => {
  const storage = memoryStorage({
    [ZEN_SPACE_BACKDROP_STORAGE_KEY]: JSON.stringify({ mode: 'custom', hasCustom: true })
  });
  const src = await resolveZenSpaceBackdropSource({ storage, indexedDB: memoryIndexedDb() });
  assert.equal(src.fellBack, true);
  assert.equal(src.src, '/images/zen-backdrops/tatami-room.webp');
});

test('graceful degradation when IndexedDB is absent', async () => {
  const storage = memoryStorage();
  const deps = { storage, indexedDB: null, processImage: processorOk() };
  const saved = await saveCustomBackdrop(fakeFile(), deps);
  assert.equal(saved.ok, false);
  assert.equal(saved.errorCode, 'storage_unavailable');
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-tatami');
  assert.equal(await loadCustomBackdrop(deps), null);
  storage.setItem(ZEN_SPACE_BACKDROP_STORAGE_KEY, JSON.stringify({ mode: 'custom', hasCustom: true }));
  const src = await resolveZenSpaceBackdropSource(deps);
  assert.equal(src.src, '/images/zen-backdrops/tatami-room.webp');
  const cleared = await clearCustomBackdrop(deps);
  assert.equal(cleared.ok, true);
});

test('graceful degradation when IndexedDB throws or quota is exceeded', async () => {
  const storage = memoryStorage();
  const quota = Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
  const full = await saveCustomBackdrop(fakeFile(), {
    storage,
    indexedDB: throwingIndexedDb(quota),
    processImage: processorOk()
  });
  assert.equal(full.errorCode, 'storage_full');
  const blocked = await saveCustomBackdrop(fakeFile(), {
    storage,
    indexedDB: throwingIndexedDb(Object.assign(new Error('blocked'), { name: 'SecurityError' })),
    processImage: processorOk()
  });
  assert.equal(blocked.errorCode, 'storage_unavailable');
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-tatami');
});

test('every controlled error code maps to a gentle EN / ZH / JA slice string', () => {
  const slice = JSON.parse(
    readFileSync(path.join(ftRoot, 'src', 'locales', 'slices', 'zen-space-backdrop.json'), 'utf8')
  );
  for (const code of Object.values(ZEN_SPACE_BACKDROP_ERROR)) {
    const key = zenSpaceBackdropErrorCopyKey(code);
    for (const loc of ['en', 'zh', 'ja']) {
      const text = slice[loc][key];
      assert.equal(typeof text, 'string', loc + ' ' + key);
      assert.ok(text.length > 0);
      assert.doesNotMatch(text, /err\.message|HTTP|\b\d{3}\b.*status|stack|this build|此构建|このビルド/i);
    }
  }
  assert.equal(zenSpaceBackdropErrorCopyKey('weird'), 'ZEN_SPACE_BACKDROP_ERR_INVALID_IMAGE');
  assert.equal(zenSpaceBackdropErrorCopyKey(undefined), 'ZEN_SPACE_BACKDROP_ERR_INVALID_IMAGE');
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
});

test('drawer title and preset-2 English use the approved neutral everyday copy', () => {
  const slice = JSON.parse(
    readFileSync(path.join(ftRoot, 'src', 'locales', 'slices', 'zen-space-backdrop.json'), 'utf8')
  );
  assert.equal(slice.en.ZEN_SPACE_BACKDROP_TITLE, 'Quiet Space');
  assert.equal(slice.en.ZEN_SPACE_BACKDROP_PRESET_2, 'Tea Room');
  assert.equal(slice.zh.ZEN_SPACE_BACKDROP_TITLE, '静谧空间');
  assert.equal(slice.ja.ZEN_SPACE_BACKDROP_TITLE, '静かな空間');
  // Other preset names stay as approved.
  assert.equal(slice.en.ZEN_SPACE_BACKDROP_PRESET_1, 'Celadon Room');
  assert.equal(slice.en.ZEN_SPACE_BACKDROP_PRESET_3, 'Misty Veranda');
  assert.equal(slice.zh.ZEN_SPACE_BACKDROP_PRESET_1, '素室青瓷');
  assert.equal(slice.zh.ZEN_SPACE_BACKDROP_PRESET_2, '静室茶寮');
  assert.equal(slice.zh.ZEN_SPACE_BACKDROP_PRESET_3, '云雾庭檐');
  assert.equal(slice.ja.ZEN_SPACE_BACKDROP_PRESET_1, '青磁の静室');
  assert.equal(slice.ja.ZEN_SPACE_BACKDROP_PRESET_2, '茶寮の静室');
  assert.equal(slice.ja.ZEN_SPACE_BACKDROP_PRESET_3, '霧の縁側');
});
