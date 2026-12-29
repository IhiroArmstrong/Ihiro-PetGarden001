/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import {
  WALLPAPER_MAX_BYTES,
  applyQuietWisdomWallpaper,
  buildQuietWisdomWallpaperPayload,
  createQuietWisdomWallpaperRendererBridge
} from './wallpaperRendererBridge.js';
import {
  MAX_WALLPAPER_BYTES,
  WallpaperStoreError,
  createWallpaperStore,
  validateWallpaperFilename,
  validateWallpaperPng
} from '../../../desktop/wallpaperStore/wallpaperStore.js';

function crc(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) {
    c ^= byte;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data = Buffer.alloc(0)) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function makePng(extra = []) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    ...extra,
    chunk('IDAT', deflateSync(Buffer.from([0, 240, 230, 210, 255]))),
    chunk('IEND')
  ]);
}

const PNG = makePng();
const URL_PNG = 'data:image/png;base64,' + PNG.toString('base64');
const STATE = Object.freeze({
  data: PNG,
  text: 'Take a gentle pause today.',
  confirmed: true,
  filename: 'samatia-quiet-wisdom.png',
  aspectRatio: '16:10'
});

async function withWindow(descriptor, fn) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  if (descriptor) Object.defineProperty(globalThis, 'window', { configurable: true, ...descriptor });
  else delete globalThis.window;
  try {
    return await fn();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else delete globalThis.window;
  }
}

function recorder() {
  const calls = [];
  const shell = {
    applyQuietWisdomWallpaper(payload) {
      assert.equal(this, shell);
      calls.push(payload);
      return { ok: true, method: 'native', filePath: '/private/local/path' };
    }
  };
  return { calls, shell };
}

test('builds and sends only a validated wallpaper payload through the global shell', async () => {
  const { calls, shell } = recorder();
  const state = Object.freeze({ ...STATE, userDataDir: '/tmp/elsewhere', filePath: '/tmp/x.png', maxFiles: 1 });
  const result = await withWindow({ value: { desktopShell: shell } }, () => applyQuietWisdomWallpaper(state));
  assert.deepEqual(result, { ok: true, status: 'applied' });
  assert.equal(calls.length, 1);
  assert.deepEqual(Object.keys(calls[0]).sort(), ['data', 'filename']);
  assert.deepEqual(Buffer.from(calls[0].data), PNG);
  assert.equal(calls[0].filename, STATE.filename);
  const copy = Buffer.from(PNG);
  const built = buildQuietWisdomWallpaperPayload({ ...STATE, data: copy });
  copy[0] = 0;
  assert.equal(built.data[0], 0x89);
});

test('matches the merged #2891 store and accepts rendered Quiet Wisdom exports', async () => {
  assert.equal(WALLPAPER_MAX_BYTES, MAX_WALLPAPER_BYTES);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 't151-wallpaper-'));
  try {
    const store = createWallpaperStore({ userDataDir: root, clock: () => 1798521600000 });
    for (const state of [
      STATE,
      {
        dataUrl: URL_PNG,
        confirmed: true,
        spec: { text: '静かな時間を過ごす。', aspectRatio: '4:5' },
        filename: 'quiet.png',
        filenameHint: '静けさ.png'
      },
      { data: new Uint8Array(PNG), userConfirmed: true, card: { text: '慢下来，听一听。', aspect: '4:5' } }
    ]) {
      const payload = buildQuietWisdomWallpaperPayload(state);
      assert.ok(payload);
      assert.deepEqual(validateWallpaperPng(payload.data), PNG);
      validateWallpaperFilename(payload.filename);
      validateWallpaperFilename(payload.filenameHint);
      const saved = await store.saveWallpaperPng(payload.data, {
        filename: payload.filename,
        filenameHint: payload.filenameHint
      });
      assert.equal(saved.ok, true);
      assert.deepEqual(fs.readFileSync(saved.filePath), PNG);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('rejects invalid, oversized, or conflicting PNG data without calling IPC', async () => {
  const { calls, shell } = recorder();
  const corrupt = Buffer.from(PNG);
  corrupt[20] ^= 1;
  const badHeader = makePng();
  badHeader.writeUInt32BE(0, 16);
  badHeader.writeUInt32BE(crc(badHeader.subarray(12, 29)), 29);
  const invalid = [
    undefined, null, '', 'https://example.com/image.png', 'data:image/jpeg;base64,AAAA',
    'data:image/png;base64,%%%', URL_PNG.slice(0, -1), URL_PNG + '\n',
    new Uint8Array(), new Uint8ClampedArray(PNG), corrupt, badHeader,
    PNG.subarray(0, PNG.length - 1), Buffer.concat([PNG, Buffer.from([1])]),
    makePng([chunk('ABCD', Buffer.from('x'))])
  ];
  for (const data of invalid) {
    const result = await applyQuietWisdomWallpaper({ ...STATE, data, dataUrl: undefined }, { desktopShell: shell });
    assert.equal(result.ok, false);
    assert.equal(result.status, 'invalid');
  }
  assert.deepEqual(
    await applyQuietWisdomWallpaper({ ...STATE, data: new Uint8Array(WALLPAPER_MAX_BYTES + 1) }, { desktopShell: shell }),
    { ok: false, status: 'invalid', reason: 'png_too_large' }
  );
  const other = makePng([chunk('gAMA', Buffer.from([0, 0, 177, 143]))]);
  assert.equal(
    (await applyQuietWisdomWallpaper({
      ...STATE, data: other, dataUrl: URL_PNG
    }, { desktopShell: shell })).reason,
    'conflicting_images'
  );
  for (const state of [null, undefined, [], 'text']) {
    assert.equal((await applyQuietWisdomWallpaper(state, { desktopShell: shell })).status, 'invalid');
  }
  assert.equal((await applyQuietWisdomWallpaper({ ...STATE, aspectRatio: '1:1' }, { desktopShell: shell })).reason, 'invalid_aspect');
  assert.equal(calls.length, 0);
});

test('accepts the maximum PNG size and enforces filename boundaries', async () => {
  const base = makePng([chunk('IDAT', Buffer.alloc(0))]);
  const maximum = makePng([chunk('IDAT', Buffer.alloc(WALLPAPER_MAX_BYTES - base.length))]);
  assert.equal(maximum.length, WALLPAPER_MAX_BYTES);
  const payload = buildQuietWisdomWallpaperPayload({
    ...STATE,
    data: maximum,
    filename: 'a'.repeat(251) + '.png'
  });
  assert.ok(payload);
  assert.equal(payload.data.length, WALLPAPER_MAX_BYTES);
  validateWallpaperPng(payload.data);
  validateWallpaperFilename(payload.filename);

  const { calls, shell } = recorder();
  for (const filename of [
    '', null, 5, '../x.png', '/tmp/x.png', 'a\\b.png', 'a..png', 'x.jpg',
    'line\nbreak.png', 'null\u0000.png', 'a'.repeat(252) + '.png', '静'.repeat(85) + '.png'
  ]) {
    for (const key of ['filename', 'filenameHint']) {
      assert.deepEqual(
        await applyQuietWisdomWallpaper({ ...STATE, [key]: filename }, { desktopShell: shell }),
        { ok: false, status: 'invalid', reason: 'unsafe_filename' }
      );
      assert.throws(() => validateWallpaperFilename(/** @type {any} */ (filename)), WallpaperStoreError);
    }
  }
  assert.equal(calls.length, 0);
});

test('removes private data and PNG metadata and blocks private or unconfirmed cards', async () => {
  const withMetadata = makePng([
    chunk('tEXt', Buffer.from('Comment\0my hidden diary words')),
    chunk('iTXt', Buffer.from('Description\0\0\0\0\0private')),
    chunk('eXIf', Buffer.from('private exif'))
  ]);
  const payload = buildQuietWisdomWallpaperPayload({
    ...STATE,
    data: withMetadata,
    diaryText: 'my hidden diary words'
  });
  assert.deepEqual(Buffer.from(payload.data), PNG);
  assert.deepEqual(Object.keys(payload).sort(), ['data', 'filename']);

  const { calls, shell } = recorder();
  for (const extra of [
    { source: 'journal' },
    { metadata: { private: true } },
    { card: { text: 'Hidden', isPrivate: true } },
    { diary: STATE.text },
    { diaryText: 'hidden diary', filename: 'hidden diary.png' }
  ]) {
    assert.deepEqual(await applyQuietWisdomWallpaper({ ...STATE, ...extra }, { desktopShell: shell }), {
      ok: false, status: 'blocked', reason: 'private_content'
    });
  }
  for (const extra of [
    { confirmed: undefined },
    { confirmed: false },
    { userConfirmed: false },
    { status: 'pending' },
    { deleted: true },
    { card: { text: 'Still a draft', status: 'draft' } }
  ]) {
    assert.deepEqual(await applyQuietWisdomWallpaper({ ...STATE, ...extra }, { desktopShell: shell }), {
      ok: false, status: 'blocked', reason: 'unconfirmed'
    });
  }
  assert.equal(
    (await applyQuietWisdomWallpaper({ data: PNG, confirmed: true }, { desktopShell: shell })).reason,
    'missing_content'
  );
  assert.equal((await applyQuietWisdomWallpaper({ ...STATE, text: 12 }, { desktopShell: shell })).reason, 'invalid_text');
  assert.equal(calls.length, 0);
});

test('blocks crisis content and fails closed when safety checks fail', async () => {
  const { calls, shell } = recorder();
  for (const extra of [
    { text: 'I want to kill myself' },
    { text: '我想自杀' },
    { card: { text: '死にたい' } },
    { text: 'I want to ki\u0000ll myself' },
    { route: 'safety_redirect' },
    { spec: { text: 'Hello', route: 'safety_care' } },
    { semanticCrisis: true },
    { isCrisis: true },
    { filename: 'I want to kill myself.png' }
  ]) {
    assert.deepEqual(await applyQuietWisdomWallpaper({ ...STATE, ...extra }, { desktopShell: shell }), {
      ok: false, status: 'blocked', reason: 'crisis'
    });
  }
  for (const value of [true, undefined, null, 0, 'false']) {
    assert.equal(
      (await applyQuietWisdomWallpaper(STATE, { desktopShell: shell, crisisChecker: () => value })).status,
      'blocked'
    );
    assert.equal(
      (await applyQuietWisdomWallpaper(STATE, { desktopShell: shell, routeChecker: () => value })).status,
      'blocked'
    );
  }
  assert.deepEqual(
    await applyQuietWisdomWallpaper(STATE, {
      desktopShell: shell,
      crisisChecker() { throw new Error('internal crisis error'); }
    }),
    { ok: false, status: 'blocked', reason: 'crisis' }
  );
  assert.equal(calls.length, 0);
});

test('silently degrades when window, desktop shell, or method is missing', async () => {
  const unavailable = { ok: false, status: 'unavailable', reason: 'desktop_shell_unavailable' };
  assert.deepEqual(await withWindow(null, () => applyQuietWisdomWallpaper(STATE)), unavailable);
  assert.deepEqual(await withWindow({ value: {} }, () => applyQuietWisdomWallpaper(STATE)), unavailable);
  assert.deepEqual(await withWindow({ value: { desktopShell: {} } }, () => applyQuietWisdomWallpaper(STATE)), unavailable);
  assert.deepEqual(await applyQuietWisdomWallpaper(STATE, { windowObj: null }), unavailable);
  const { calls, shell } = recorder();
  assert.deepEqual(
    await withWindow({ value: { desktopShell: shell } }, () => applyQuietWisdomWallpaper(STATE, { desktopShell: null })),
    unavailable
  );
  assert.equal(calls.length, 0);
});

test('contains IPC throws, rejections, and failed responses', async () => {
  for (const desktopShell of [
    { applyQuietWisdomWallpaper() { throw new Error('raw IPC detail'); } },
    { async applyQuietWisdomWallpaper() { throw new Error('raw IPC detail'); } },
    { get applyQuietWisdomWallpaper() { throw new Error('raw IPC detail'); } },
    { applyQuietWisdomWallpaper() { return false; } },
    { applyQuietWisdomWallpaper() { return { ok: false, error: 'raw IPC detail' }; } }
  ]) {
    const result = await applyQuietWisdomWallpaper(STATE, { desktopShell });
    assert.equal(result.ok, false);
    assert.equal(result.status, 'failed');
    assert.ok(!JSON.stringify(result).includes('raw IPC detail'));
  }
  assert.deepEqual(
    await applyQuietWisdomWallpaper(STATE, {
      desktopShell: { applyQuietWisdomWallpaper: () => ({ ok: true, method: 'finder_reveal', filePath: '/tmp/a.png' }) }
    }),
    { ok: true, status: 'applied', reason: 'finder_reveal' }
  );
});

test('factory reads injected state and supports window injection', async () => {
  const { calls, shell } = recorder();
  const bridge = createQuietWisdomWallpaperRendererBridge({
    readState: async () => STATE,
    desktopShell: shell
  });
  assert.equal((await bridge.apply()).status, 'applied');
  const other = recorder();
  assert.equal((await bridge.apply(undefined, { windowObj: { desktopShell: other.shell } })).status, 'applied');
  assert.equal(calls.length, 1);
  assert.equal(other.calls.length, 1);
  const broken = createQuietWisdomWallpaperRendererBridge({
    readState() { throw new Error('read detail'); },
    desktopShell: shell
  });
  assert.deepEqual(await broken.apply(), { ok: false, status: 'failed', reason: 'state_read_failed' });
});

test('production bridge has no desktop, UI, or storage dependency', () => {
  const source = fs.readFileSync(new URL('./wallpaperRendererBridge.js', import.meta.url), 'utf8');
  const imports = [...source.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
  assert.deepEqual(imports, ['../innerMirror/innerMirrorCrisis.js']);
  assert.doesNotMatch(source, /localStorage|sessionStorage/);
});
