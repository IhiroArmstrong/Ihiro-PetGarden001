/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T151-K3a — desktop IPC through the real preload and renderer bridges.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import vm from 'node:vm';
import {
  WIDGET_AND_WALLPAPER_CHANNELS,
  attachWidgetAndWallpaperIpc,
  createWidgetAndWallpaperSenderGuard
} from './widgetAndWallpaperIpc.js';
import { resolveWidgetSnapshotPath } from './widgetSnapshot/widgetSnapshot.js';
import { MAX_WALLPAPER_BYTES } from './wallpaperStore/wallpaperStore.js';
import { syncWidgetSnapshot } from '../src/core/appleWidget/widgetSnapshotRendererBridge.js';
import { applyQuietWisdomWallpaper } from '../src/core/quietWisdomWallpaper/wallpaperRendererBridge.js';

const desktopDir = path.dirname(fileURLToPath(import.meta.url));
const mainSrc = fs.readFileSync(path.join(desktopDir, 'main.js'), 'utf8');
const preloadSrc = fs.readFileSync(path.join(desktopDir, 'preload.js'), 'utf8');
const C = WIDGET_AND_WALLPAPER_CHANNELS;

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
const NOW = new Date(2026, 11, 30, 9, 0, 0);
const SNAPSHOT = Object.freeze({
  lastPracticeTitle: 'Morning breathing',
  lastPracticeAt: '2026-12-30T01:00:00.000Z',
  quote: 'Take a gentle pause.',
  dayPhase: 'morning'
});
const SECRET = 'ENOENT secret /Users/private-person/Library/file AppleScript execution error -1743';

function osError(code = 'EIO') {
  return Object.assign(new Error(SECRET), { code });
}

const failWith = (errorCode) => ({ ok: false, status: 'failed', errorCode });
const plain = (value) => JSON.parse(JSON.stringify(value));

let root;
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 't151-k3a-'));
});
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

function loadPreload(invoke) {
  const exposed = {};
  new Function('require', preloadSrc)((id) => {
    assert.equal(id, 'electron');
    return {
      contextBridge: {
        exposeInMainWorld(name, value) {
          exposed[name] = value;
        }
      },
      ipcRenderer: { sendSync: () => false, invoke, on() {}, removeListener() {} }
    };
  });
  return exposed;
}

function harness(overrides = {}, useMain = false) {
  const home = path.join(root, 'home');
  const userData = path.join(root, 'userdata');
  const handlers = new Map();
  const calls = [];
  const native = [];
  const revealed = [];
  const ipcMain = {
    handle(channel, fn) {
      assert.equal(handlers.has(channel), false, channel);
      handlers.set(channel, fn);
    }
  };
  const frame = { url: 'focus-tiger://app/index.html?product=1' };
  const wc = { mainFrame: frame, isDestroyed: () => false };
  const win = { webContents: wc, isDestroyed: () => false };
  let event = { sender: wc, senderFrame: frame };
    const shell = {
    showItemInFolder(file) {
      revealed.push(file);
    }
  };
  if (useMain) {
    const block = mainSrc.match(/attachWidgetAndWallpaperIpc\(\{[\s\S]*?\n  \}\);/);
    assert.ok(block, 'desktop/main.js must register widget and wallpaper IPC');
    vm.runInNewContext(block[0], {
      attachWidgetAndWallpaperIpc: (deps) =>
        attachWidgetAndWallpaperIpc({
          ...deps,
          getHomeDir: () => home,
          platform: 'linux',
          ...overrides
        }),
      createWidgetAndWallpaperSenderGuard,
      ipcMain,
      app: {
        getPath(name) {
          assert.equal(name, 'userData');
          return userData;
        }
      },
      mainWindow: win,
      isDevMode: () => false,
      shell
    });
  } else {
    attachWidgetAndWallpaperIpc({
      ipcMain,
      getUserDataDir: () => userData,
      getHomeDir: () => home,
      isTrustedSender: createWidgetAndWallpaperSenderGuard({ getMainWindow: () => win }),
      showItemInFolder: shell.showItemInFolder,
      nativeSetter: async (file) => {
        native.push(file);
        return true;
      },
      platform: 'linux',
      clock: () => NOW,
      ...overrides
    });
  }
  const exposed = loadPreload(async (channel, ...args) => {
    calls.push({ channel, args });
    assert.equal(handlers.has(channel), true, channel);
    return handlers.get(channel)(event, ...args);
  });
  return {
    home,
    userData,
    handlers,
    calls,
    native,
    revealed,
    frame,
    win,
    exposed,
    api: exposed.desktopShell,
    widgetFile: resolveWidgetSnapshotPath({ homeDir: home }),
    wallpaperDir: path.join(userData, 'wallpapers'),
    call: (channel, ...args) => handlers.get(channel)(event, ...args),
    setEvent(next) {
      event = next;
    }
  };
}

function assertNoLeak(value) {
  const text = JSON.stringify(value);
  for (const fragment of ['secret', 'private-person', 'AppleScript', 'ENOENT', '-1743', 'stack', root]) {
    assert.equal(text.includes(fragment), false, text);
  }
}

describe('T151-K3a widget and wallpaper IPC wiring', () => {
  it('exposes exact desktopShell methods and forwards arguments to matching channels', async () => {
    const channels = {
      writeWidgetSnapshot: 'desktop:widget-snapshot-write',
      readWidgetSnapshot: 'desktop:widget-snapshot-read',
      saveQuietWisdomWallpaper: 'desktop:quiet-wisdom-wallpaper-save',
      applyQuietWisdomWallpaper: 'desktop:quiet-wisdom-wallpaper-apply',
      revealQuietWisdomWallpaperInFinder: 'desktop:quiet-wisdom-wallpaper-reveal'
    };
    assert.deepEqual(Object.values(C), Object.values(channels));
    const h = harness();
    assert.deepEqual(Object.keys(h.exposed), ['desktopShell']);
    assert.deepEqual([...h.handlers.keys()], Object.values(channels));
    for (const [method, channel] of Object.entries(channels)) {
      assert.equal(typeof h.api[method], 'function');
      if (method === 'readWidgetSnapshot' || method === 'revealQuietWisdomWallpaperInFinder') {
        await h.api[method]();
        assert.deepEqual(h.calls.at(-1), { channel, args: [] });
      } else {
        const payload = method === 'writeWidgetSnapshot' ? SNAPSHOT : { data: PNG };
        await h.api[method](payload);
        assert.equal(h.calls.at(-1).channel, channel);
        assert.equal(h.calls.at(-1).args[0], payload);
      }
    }
  });

  it('works through the registration block in desktop/main.js and both renderer bridges', async () => {
    assert.match(mainSrc, /import\s*\{\s*attachWidgetAndWallpaperIpc,\s*createWidgetAndWallpaperSenderGuard\s*\}\s*from '\.\/widgetAndWallpaperIpc\.js'/);
    const h = harness({}, true);
    assert.deepEqual([...h.handlers.keys()], Object.values(C));
    assert.deepEqual(await syncWidgetSnapshot({ ...SNAPSHOT }, { desktopShell: h.api }), {
      ok: true,
      status: 'synced'
    });
    assert.deepEqual(JSON.parse(fs.readFileSync(h.widgetFile, 'utf8')), SNAPSHOT);
    assert.deepEqual(await syncWidgetSnapshot({ ...SNAPSHOT }, { desktopShell: h.api }), {
      ok: true,
      status: 'skipped',
      reason: 'unchanged'
    });
    assert.deepEqual(
      await applyQuietWisdomWallpaper(
        { data: PNG, text: 'Take a gentle pause.', confirmed: true },
        { desktopShell: h.api }
      ),
      { ok: true, status: 'applied', reason: 'finder_reveal' }
    );
    assert.equal(h.revealed.length, 1);
    assert.deepEqual(fs.readFileSync(h.revealed[0]), PNG);
    h.setEvent({ sender: {}, senderFrame: h.frame });
    assert.deepEqual(await syncWidgetSnapshot({ ...SNAPSHOT }, { desktopShell: h.api }), {
      ok: false,
      status: 'failed',
      reason: 'desktop_write_failed'
    });
  });

  it('includes every runtime module in the packaged desktop allowlist', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8'));
    for (const file of ['widgetAndWallpaperIpc.js', 'widgetSnapshot/widgetSnapshot.js', 'wallpaperStore/wallpaperStore.js']) {
      assert.ok(pkg.build.files.includes(file), file);
    }
  });
});

describe('Apple Widget snapshot IPC', () => {
  it('reads an empty state without creating files, writes sanitized data and reads it back', async () => {
    const h = harness();
    assert.deepEqual(await h.api.readWidgetSnapshot(), { ok: true, status: 'empty', snapshot: null });
    assert.equal(fs.existsSync(h.home), false);

    const written = await h.api.writeWidgetSnapshot({
      ...SNAPSHOT,
      lastPracticeTitle: '  Morning\n breathing\u0000 ',
      lastPracticeAt: '2026-12-30T09:00:00+08:00',
      unrelated: 'discard me'
    });
    assert.deepEqual(written, { ok: true, status: 'synced', written: true, snapshot: SNAPSHOT });
    assert.deepEqual(JSON.parse(fs.readFileSync(h.widgetFile, 'utf8')), SNAPSHOT);
    assert.deepEqual(await h.api.readWidgetSnapshot(), { ok: true, status: 'available', snapshot: SNAPSHOT });
    assertNoLeak(await h.api.readWidgetSnapshot());
    assert.deepEqual(await h.api.writeWidgetSnapshot(SNAPSHOT), {
      ok: true,
      status: 'skipped',
      written: false,
      reason: 'unchanged',
      snapshot: SNAPSHOT
    });
  });

  it('truncates long text, fills a missing day phase and removes duplicated private text', async () => {
    const h = harness();
    const result = await h.api.writeWidgetSnapshot({
      lastPracticeTitle: 'a'.repeat(100),
      lastPracticeAt: null,
      quote: 'A hidden personal sentence',
      journal: 'A hidden personal sentence',
      dayPhase: null
    });
    assert.equal(result.ok, true);
    assert.equal(Array.from(result.snapshot.lastPracticeTitle).length, 60);
    assert.equal(result.snapshot.quote, null);
    assert.equal(result.snapshot.dayPhase, 'morning');
    assert.equal(fs.readFileSync(h.widgetFile, 'utf8').includes('hidden personal'), false);
  });

  it('rejects malformed, private and unconfirmed snapshots without changing stored data', async () => {
    const h = harness();
    await h.api.writeWidgetSnapshot(SNAPSHOT);
    const cases = [
      [undefined, 'invalid_payload'],
      [null, 'invalid_payload'],
      ['text', 'invalid_payload'],
      [42, 'invalid_payload'],
      [[], 'invalid_payload'],
      [new Date(), 'invalid_payload'],
      [{ ...SNAPSHOT, quote: 7 }, 'invalid_payload'],
      [{ ...SNAPSHOT, lastPracticeTitle: { text: 'x' } }, 'invalid_payload'],
      [{ ...SNAPSHOT, quote: 'x'.repeat(4097) }, 'invalid_payload'],
      [{ ...SNAPSHOT, lastPracticeAt: '2026-02-30T00:00:00Z' }, 'invalid_timestamp'],
      [{ ...SNAPSHOT, lastPracticeAt: 123 }, 'invalid_timestamp'],
      [{ ...SNAPSHOT, dayPhase: 'noon' }, 'invalid_day_phase'],
      [{ ...SNAPSHOT, isPrivate: true }, 'private_content'],
      [{ ...SNAPSHOT, metadata: { source: 'journal' } }, 'private_content'],
      [{ ...SNAPSHOT, confirmed: false }, 'unconfirmed'],
      [{ ...SNAPSHOT, filePath: path.join(root, 'other.json') }, 'invalid_payload'],
      [Object.defineProperty({}, 'quote', { enumerable: true, get() { throw osError(); } }), 'invalid_payload']
    ];
    for (const [payload, code] of cases) {
      const result = await h.api.writeWidgetSnapshot(payload);
      assert.deepEqual(result, failWith(code));
      assertNoLeak(result);
    }
    assert.deepEqual(JSON.parse(fs.readFileSync(h.widgetFile, 'utf8')), SNAPSHOT);
    assert.deepEqual(await h.call(C.widgetRead, { path: root }), failWith('invalid_payload'));
    assert.deepEqual(await h.call(C.widgetWrite, SNAPSHOT, 'extra'), failWith('invalid_payload'));
  });

  it('handles corrupt stored snapshots and rejects symbolic links', async () => {
    const h = harness();
    fs.mkdirSync(path.dirname(h.widgetFile), { recursive: true });
    fs.writeFileSync(h.widgetFile, '{broken');
    assert.deepEqual(await h.api.readWidgetSnapshot(), { ok: true, status: 'empty', snapshot: null });
    assert.equal((await h.api.writeWidgetSnapshot(SNAPSHOT)).written, true);

    const outside = path.join(root, 'outside.json');
    fs.writeFileSync(outside, JSON.stringify({ ...SNAPSHOT, quote: SECRET }));
    fs.unlinkSync(h.widgetFile);
    fs.symlinkSync(outside, h.widgetFile);
    assert.deepEqual(await h.api.readWidgetSnapshot(), failWith('widget_read_failed'));
    const written = await h.api.writeWidgetSnapshot(SNAPSHOT);
    assert.deepEqual(written, failWith('widget_read_failed'));
    assert.equal(JSON.parse(fs.readFileSync(outside, 'utf8')).quote, SECRET);
  });
});

describe('Quiet Wisdom wallpaper IPC', () => {
  it('saves, applies a saved image and reveals it using generated filenames', async () => {
    const h = harness();
    assert.deepEqual(await h.api.revealQuietWisdomWallpaperInFinder(), failWith('wallpaper_not_found'));
    const saved = await h.api.saveQuietWisdomWallpaper({ data: PNG, filename: 'card.png' });
    assert.equal(saved.ok, true);
    assert.equal(saved.status, 'saved');
    assert.equal(saved.bytes, PNG.length);
    assert.match(saved.fileName, /^samatia-quiet-wisdom-\d+(?:-\d+)?\.png$/);
    const file = path.join(h.wallpaperDir, saved.fileName);
    assert.deepEqual(fs.readFileSync(file), PNG);
    assert.equal(h.native.length, 0);

    assert.deepEqual(await h.api.applyQuietWisdomWallpaper({ fileName: saved.fileName }), {
      ok: true,
      status: 'applied',
      method: 'native',
      fileName: saved.fileName
    });
    assert.deepEqual(h.native, [file]);
    assert.deepEqual(await h.api.revealQuietWisdomWallpaperInFinder({ fileName: saved.fileName }), {
      ok: true,
      status: 'revealed',
      method: 'finder_reveal',
      fileName: saved.fileName
    });
    // Existing Quiet Wisdom card reveal action sends its preview description.
    assert.equal(
      (await h.api.revealQuietWisdomWallpaperInFinder({
        action: 'reveal',
        palette: 'warm-rice',
        margin: 'generous',
        quote: 'Take a gentle pause.',
        attribution: '',
        locale: 'en',
        aspectRatio: '16:10'
      })).fileName,
      saved.fileName
    );
    const restarted = harness();
    assert.equal((await restarted.api.revealQuietWisdomWallpaperInFinder()).fileName, saved.fileName);
  });

  it('applies a renderer payload directly and strips PNG metadata', async () => {
    const h = harness();
    const withText = makePng([chunk('tEXt', Buffer.from('Comment\u0000personal note'))]);
    const result = await h.api.applyQuietWisdomWallpaper({
      data: 'data:image/png;base64,' + withText.toString('base64'),
      filenameHint: '静けさ.png'
    });
    assert.equal(result.ok, true);
    assert.equal(result.method, 'native');
    assert.deepEqual(fs.readFileSync(h.native[0]), PNG);
    assertNoLeak(result);
  });

  it('launches the embedded macOS helper with an argument array and no shell', async () => {
    const bin = path.join(root, 'bin');
    fs.mkdirSync(bin);
    const helper = path.join(bin, 'samatia-wallpaper-helper');
    fs.writeFileSync(helper, '#!/bin/sh\nexit 0\n', { mode: 0o700 });
    const executed = [];
    let exitError = null;
    const h = harness({
      platform: 'darwin',
      nativeSetter: undefined,
      execPath: path.join(bin, 'Samatia'),
      execFileImpl(command, args, options, callback) {
        executed.push({ command, args, options });
        callback(exitError, '', SECRET);
      }
    });
    const first = await h.api.applyQuietWisdomWallpaper({ data: PNG });
    assert.equal(first.method, 'native');
    assert.equal(executed[0].command, helper);
    assert.deepEqual(executed[0].args, ['--screen', 'main', path.join(h.wallpaperDir, first.fileName)]);
    assert.equal(executed[0].options.shell, false);
    assert.ok(executed[0].options.timeout > 0);

    exitError = osError('EACCES');
    const second = await h.api.applyQuietWisdomWallpaper({ data: PNG });
    assert.equal(second.method, 'finder_reveal');
    assert.equal(second.fallbackReason, 'native_setter_unsuccessful');
    assertNoLeak(second);

    fs.unlinkSync(helper);
    const third = await h.api.applyQuietWisdomWallpaper({ data: PNG });
    assert.equal(third.method, 'finder_reveal');
    assert.equal(third.fallbackReason, 'native_setter_unavailable');
    assert.equal(executed.length, 2);
  });

  it('falls back to Finder when native wallpaper setting fails', async () => {
    const h = harness({
      nativeSetter: async () => {
        throw osError();
      }
    });
    const result = await h.api.applyQuietWisdomWallpaper({ data: new Uint8Array(PNG) });
    assert.deepEqual(result, {
      ok: true,
      status: 'applied',
      method: 'finder_reveal',
      fileName: result.fileName,
      fallbackReason: 'native_setter_error'
    });
    assert.equal(h.revealed.length, 1);
    assertNoLeak(result);
  });

  it('rejects invalid images, unsafe names and renderer-selected paths before saving', async () => {
    const h = harness();
    const corrupt = Buffer.from(PNG);
    corrupt[corrupt.length - 1] ^= 0xff;
    const cases = [
      [undefined, 'invalid_payload'],
      [null, 'invalid_payload'],
      [[], 'invalid_payload'],
      ['image.png', 'invalid_payload'],
      [{}, 'invalid_payload'],
      [{ data: 'data:image/jpeg;base64,AAAA' }, 'invalid_payload'],
      [{ data: Buffer.from('not a png') }, 'invalid_png'],
      [{ data: corrupt }, 'invalid_png'],
      [{ data: new Uint8Array(MAX_WALLPAPER_BYTES + 1) }, 'wallpaper_too_large'],
      [{ data: makePng([chunk('ABCD')]) }, 'invalid_png'],
      [{ data: PNG, filename: '../escape.png' }, 'unsafe_filename'],
      [{ data: PNG, filenameHint: '/tmp/escape.png' }, 'unsafe_filename'],
      [{ data: PNG, filename: null }, 'unsafe_filename'],
      [{ data: PNG, userDataDir: root }, 'invalid_payload'],
      [{ data: PNG, nativeSetter: 'x' }, 'invalid_payload'],
      [{ data: PNG, isPrivate: true }, 'private_content'],
      [{ action: 'apply', quote: 'No rendered image' }, 'invalid_payload']
    ];
    for (const [payload, code] of cases) {
      assert.deepEqual(await h.api.saveQuietWisdomWallpaper(payload), failWith(code));
      assert.deepEqual(await h.api.applyQuietWisdomWallpaper(payload), failWith(code));
    }
    for (const payload of [
      { fileName: '../outside.png' },
      { fileName: '/tmp/samatia-quiet-wisdom-1.png' },
      { fileName: 'other.png' }
    ]) {
      assert.deepEqual(await h.api.revealQuietWisdomWallpaperInFinder(payload), failWith('unsafe_filename'));
      assert.deepEqual(await h.api.applyQuietWisdomWallpaper(payload), failWith('unsafe_filename'));
    }
    assert.deepEqual(await h.api.revealQuietWisdomWallpaperInFinder('/tmp/x.png'), failWith('invalid_payload'));
    assert.deepEqual(
      await h.api.revealQuietWisdomWallpaperInFinder({ filePath: '/tmp/x.png' }),
      failWith('invalid_payload')
    );
    assert.equal(fs.existsSync(h.wallpaperDir), false);
    assert.equal(h.native.length + h.revealed.length, 0);
  });

  it('does not apply or reveal symbolic links or missing wallpapers', async () => {
    const h = harness();
    const saved = await h.api.saveQuietWisdomWallpaper({ data: PNG });
    const file = path.join(h.wallpaperDir, saved.fileName);
    const outside = path.join(root, 'outside.png');
    fs.writeFileSync(outside, PNG);
    fs.unlinkSync(file);
    assert.deepEqual(
      await h.api.applyQuietWisdomWallpaper({ fileName: saved.fileName }),
      failWith('wallpaper_not_found')
    );
    fs.symlinkSync(outside, file);
    assert.deepEqual(
      await h.api.applyQuietWisdomWallpaper({ fileName: saved.fileName }),
      failWith('unsafe_path')
    );
    assert.deepEqual(
      await h.api.revealQuietWisdomWallpaperInFinder({ fileName: saved.fileName }),
      failWith('unsafe_path')
    );
    assert.equal(h.native.length + h.revealed.length, 0);
  });

  it('serializes concurrent wallpaper operations and continues after a failure', async () => {
    let active = 0;
    let maximum = 0;
    let count = 0;
    const h = harness({
      nativeSetter: async () => {
        active += 1;
        maximum = Math.max(maximum, active);
        await new Promise((resolve) => setTimeout(resolve, 5));
        active -= 1;
        count += 1;
        return true;
      },
      showItemInFolder: () => false
    });
    const results = await Promise.all([
      h.api.revealQuietWisdomWallpaperInFinder(),
      h.api.applyQuietWisdomWallpaper({ data: PNG }),
      h.api.applyQuietWisdomWallpaper({ data: PNG })
    ]);
    assert.deepEqual(results[0], failWith('wallpaper_not_found'));
    assert.equal(results[1].ok, true);
    assert.equal(results[2].ok, true);
    assert.notEqual(results[1].fileName, results[2].fileName);
    assert.equal(count, 2);
    assert.equal(maximum, 1);
  });
});

describe('IPC sender checks and error translation', () => {
  it('allows only the main window top frame on the product or development origin', async () => {
    const h = harness();
    const wc = h.win.webContents;
    const events = [
      undefined,
      {},
      { sender: {}, senderFrame: h.frame },
      { sender: wc, senderFrame: null },
      { sender: wc, senderFrame: { url: h.frame.url } }
    ];
    for (const event of events) {
      h.setEvent(event);
      for (const channel of Object.values(C)) {
        assert.deepEqual(await h.call(channel), failWith('untrusted_sender'));
      }
    }
    const guard = (dev = false) =>
      createWidgetAndWallpaperSenderGuard({ getMainWindow: () => h.win, isDevMode: () => dev });
    const event = { sender: wc, senderFrame: h.frame };
    for (const url of ['https://example.com/', 'focus-tiger://evil/index.html', 'focus-tiger://app.evil/', 'file:///tmp/a', '']) {
      h.frame.url = url;
      assert.equal(guard()(event), false, url);
    }
    h.frame.url = 'http://127.0.0.1:5173/?product=1';
    assert.equal(guard(false)(event), false);
    assert.equal(guard(true)(event), true);
    h.frame.url = 'http://127.0.0.1:5174/';
    assert.equal(guard(true)(event), false);
    h.frame.url = 'focus-tiger://app/index.html?product=1';
    assert.equal(guard()(event), true);
    h.win.isDestroyed = () => true;
    assert.equal(guard()(event), false);
    assert.equal(fs.existsSync(h.home), false);
  });

  it('translates filesystem failures into stable codes and preserves the previous snapshot', async () => {
    const normal = harness();
    await normal.api.writeWidgetSnapshot(SNAPSHOT);
    for (const [code, expected] of [
      ['EACCES', 'permission_denied'],
      ['EPERM', 'permission_denied'],
      ['ENOSPC', 'disk_full'],
      ['EIO', null]
    ]) {
      const adapter = {
        ...fs,
        constants: fs.constants,
        renameSync() {
          throw osError(code);
        }
      };
      const h = harness({ fs: adapter });
      const widget = await h.api.writeWidgetSnapshot({ ...SNAPSHOT, quote: 'Another gentle thought.' });
      assert.deepEqual(widget, failWith(expected || 'widget_write_failed'));
      const save = await h.api.saveQuietWisdomWallpaper({ data: PNG });
      assert.deepEqual(save, failWith(expected || 'wallpaper_save_failed'));
      const apply = await h.api.applyQuietWisdomWallpaper({ data: PNG });
      assert.deepEqual(apply, failWith(expected || 'wallpaper_save_failed'));
      for (const result of [widget, save, apply]) assertNoLeak(result);
    }
    assert.deepEqual(JSON.parse(fs.readFileSync(normal.widgetFile, 'utf8')), SNAPSHOT);

    const broken = harness({
      getHomeDir() {
        throw osError();
      },
      getUserDataDir() {
        throw osError();
      }
    });
    const results = [
      [await broken.api.readWidgetSnapshot(), 'widget_read_failed'],
      [await broken.api.writeWidgetSnapshot(SNAPSHOT), 'widget_write_failed'],
      [await broken.api.saveQuietWisdomWallpaper({ data: PNG }), 'wallpaper_save_failed'],
      [await broken.api.applyQuietWisdomWallpaper({ data: PNG }), 'wallpaper_save_failed'],
      [await broken.api.revealQuietWisdomWallpaperInFinder(), 'finder_reveal_failed']
    ];
    for (const [result, code] of results) {
      assert.deepEqual(result, failWith(code));
      assertNoLeak(result);
    }
  });

  it('translates combined native and Finder failures without exposing errors', async () => {
    const h = harness({
      nativeSetter: () => {
        throw osError();
      },
      showItemInFolder: () => {
        throw osError();
      }
    });
    const applied = await h.api.applyQuietWisdomWallpaper({ data: PNG });
    assert.deepEqual(applied, failWith('finder_reveal_failed'));
    const revealed = await h.api.revealQuietWisdomWallpaperInFinder();
    assert.deepEqual(revealed, failWith('finder_reveal_failed'));
    assertNoLeak(applied);
    assertNoLeak(revealed);

    const hostile = harness({
      getUserDataDir() {
        throw {
          get code() {
            throw osError();
          }
        };
      }
    });
    const result = await hostile.api.revealQuietWisdomWallpaperInFinder();
    assert.deepEqual(result, failWith('finder_reveal_failed'));
  });

  it('converts preload IPC rejections, synchronous throws and malformed replies', async () => {
    const expected = {
      writeWidgetSnapshot: 'widget_write_failed',
      readWidgetSnapshot: 'widget_read_failed',
      saveQuietWisdomWallpaper: 'wallpaper_save_failed',
      applyQuietWisdomWallpaper: 'wallpaper_apply_failed',
      revealQuietWisdomWallpaperInFinder: 'finder_reveal_failed'
    };
    for (const invoke of [
      () => Promise.reject(osError()),
      () => {
        throw osError();
      },
      async () => SECRET,
      async () => null
    ]) {
      const { desktopShell } = loadPreload(invoke);
      for (const [method, code] of Object.entries(expected)) {
        const result = plain(await desktopShell[method]());
        assert.deepEqual(result, failWith(code));
        assertNoLeak(result);
      }
    }
  });
});
