/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MAX_WALLPAPER_BYTES,
  WallpaperStoreError,
  applyOrRevealWallpaper,
  createWallpaperStore,
  decodeWallpaperDataUrl,
  saveWallpaperPng,
  validateWallpaperPng
} from './wallpaperStore.js';

function chunk(type, data = Buffer.alloc(0)) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)) >>> 0, 8 + data.length);
  return out;
}

function makePng() {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.from([0, 240, 230, 210, 255]))),
    chunk('IEND')
  ]);
}

const PNG = makePng();
const TIME = 1798521600000;
const hasCode = (code) => (error) => {
  assert.ok(error instanceof WallpaperStoreError, String(error));
  assert.equal(error.code, code);
  return true;
};

describe('T153-K2a desktop wallpaper store', () => {
  let root;
  let userDataDir;
  let dir;
  let now;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'wallpaper-store-'));
    userDataDir = path.join(root, 'user-data');
    dir = path.join(userDataDir, 'wallpapers');
    now = TIME;
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function store(options = {}) {
    return createWallpaperStore({ userDataDir, clock: () => now, ...options });
  }

  function spyFs(overrides = {}) {
    const calls = [];
    const spy = { ...fs };
    for (const name of [
      'mkdirSync', 'lstatSync', 'openSync', 'writeFileSync', 'fsyncSync',
      'closeSync', 'renameSync', 'unlinkSync', 'readdirSync', 'readSync', 'realpathSync'
    ]) {
      const original = overrides[name] || fs[name];
      spy[name] = (...args) => {
        calls.push({ name, args });
        return original(...args);
      };
    }
    return { spy, calls };
  }

  async function saveAt(s, time) {
    now = time;
    const saved = await s.saveWallpaperPng(PNG);
    const date = new Date(time);
    fs.utimesSync(saved.filePath, date, date);
    return saved;
  }

  it('atomically saves a valid PNG with a controlled timestamp filename', async () => {
    const { spy, calls } = spyFs();
    const saved = await store({ fs: spy }).saveWallpaperPng(PNG);
    const expected = path.join(userDataDir, 'wallpapers', 'samatia-quiet-wisdom-' + TIME + '.png');
    assert.deepEqual(saved, {
      ok: true,
      filePath: expected,
      fileName: path.basename(expected),
      bytes: PNG.length,
      pruned: []
    });
    assert.deepEqual(fs.readFileSync(expected), PNG);
    assert.deepEqual(fs.readdirSync(dir), [path.basename(expected)]);
    assert.equal(fs.statSync(expected).mode & 0o777, 0o600);
    const renames = calls.filter((c) => c.name === 'renameSync');
    assert.equal(renames.length, 1);
    const [tmp, target] = renames[0].args;
    assert.equal(path.dirname(tmp), dir);
    assert.match(path.basename(tmp), /^\.samatia-quiet-wisdom\.\d+\.[a-f0-9]+\.tmp$/);
    assert.equal(target, expected);
  });

  it('adds collision suffixes for same-millisecond and concurrent saves', async () => {
    const a = store();
    const b = store();
    const results = await Promise.all([
      a.saveWallpaperPng(PNG),
      b.saveWallpaperPng(PNG),
      a.saveWallpaperPng(PNG)
    ]);
    assert.deepEqual(
      results.map((r) => r.fileName),
      [
        'samatia-quiet-wisdom-' + TIME + '.png',
        'samatia-quiet-wisdom-' + TIME + '-1.png',
        'samatia-quiet-wisdom-' + TIME + '-2.png'
      ]
    );
    for (const r of results) assert.deepEqual(fs.readFileSync(r.filePath), PNG);
  });

  it('accepts Uint8Array views and validated PNG data URLs', async () => {
    const padded = Buffer.concat([Buffer.from([1, 2, 3]), PNG, Buffer.from([4])]);
    const view = new Uint8Array(padded.buffer, padded.byteOffset + 3, PNG.length);
    const url = 'data:image/png;base64,' + PNG.toString('base64');
    const s = store();
    const first = await s.saveWallpaperPng(view);
    const second = await saveWallpaperPng({ userDataDir, data: url, clock: () => new Date(TIME) });
    assert.deepEqual(fs.readFileSync(first.filePath), PNG);
    assert.deepEqual(fs.readFileSync(second.filePath), PNG);
    assert.deepEqual(decodeWallpaperDataUrl(url), PNG);
  });

  it('rejects invalid magic bytes, empty data, and malformed PNG before touching disk', async () => {
    const { spy, calls } = spyFs();
    const s = store({ fs: spy });
    const invalid = [
      Buffer.alloc(0),
      Buffer.from([0x89, 0x50, 0x4e]),
      PNG.subarray(0, 8),
      PNG.subarray(0, PNG.length - 1),
      Buffer.concat([PNG, Buffer.from([0])]),
      Buffer.from('not a png image, definitely not a png image at all')
    ];
    for (let i = 0; i < 8; i += 1) {
      const bad = Buffer.from(PNG);
      bad[i] ^= 0xff;
      invalid.push(bad);
    }
    const corrupt = Buffer.from(PNG);
    corrupt[45] ^= 0xff;
    invalid.push(corrupt);
    const zero = Buffer.alloc(13);
    zero[8] = 8;
    zero[9] = 6;
    invalid.push(Buffer.concat([
      PNG.subarray(0, 8), chunk('IHDR', zero), chunk('IDAT', deflateSync(Buffer.alloc(1))), chunk('IEND')
    ]));

    for (const data of invalid) {
      await assert.rejects(s.saveWallpaperPng(data), hasCode('INVALID_PNG'));
    }
    for (const data of [null, undefined, 42, {}, [1, 2, 3], new Uint16Array(40)]) {
      await assert.rejects(s.saveWallpaperPng(data), hasCode('INVALID_INPUT'));
    }
    for (const data of [
      '',
      'data:image/jpeg;base64,' + PNG.toString('base64'),
      'data:image/png;base64,',
      'data:image/png;base64,!!!!',
      'data:image/png;base64,AAA',
      'data:image/png;base64,' + PNG.toString('base64') + '\n'
    ]) {
      await assert.rejects(s.saveWallpaperPng(data), hasCode('INVALID_INPUT'));
    }
    const fake = 'data:image/png;base64,' + Buffer.from('this is not png data').toString('base64');
    await assert.rejects(s.saveWallpaperPng(fake), hasCode('INVALID_PNG'));
    assert.deepEqual(calls, []);
    assert.equal(fs.existsSync(userDataDir), false);
  });

  it('enforces default and configured size limits before touching disk', async () => {
    assert.equal(MAX_WALLPAPER_BYTES, 16 * 1024 * 1024);
    const huge = Buffer.alloc(MAX_WALLPAPER_BYTES + 1);
    PNG.copy(huge);
    assert.throws(() => validateWallpaperPng(huge), hasCode('FILE_TOO_LARGE'));

    const { spy, calls } = spyFs();
    const small = store({ fs: spy, maxBytes: PNG.length - 1 });
    await assert.rejects(small.saveWallpaperPng(PNG), hasCode('FILE_TOO_LARGE'));
    await assert.rejects(
      small.saveWallpaperPng('data:image/png;base64,' + PNG.toString('base64')),
      hasCode('FILE_TOO_LARGE')
    );
    await assert.rejects(store({ fs: spy }).saveWallpaperPng(huge), hasCode('FILE_TOO_LARGE'));
    assert.deepEqual(calls, []);
    assert.equal(fs.existsSync(userDataDir), false);
    assert.equal((await store({ maxBytes: PNG.length }).saveWallpaperPng(PNG)).ok, true);
  });

  it('hard-rejects path traversal and unsafe filenames before touching disk', async () => {
    const { spy, calls } = spyFs();
    const s = store({ fs: spy });
    const unsafe = [
      '../evil.png',
      '/etc/passwd',
      'sub/file.png',
      '..\\evil.png',
      'sub\\file.png',
      'evil\0.png',
      'evil..png',
      '..',
      '.hidden.png',
      'image.jpg',
      'image.png.exe',
      'image',
      '',
      'C:evil.png',
      'line\n.png',
      null,
      12,
      '/tmp/absolute.png'
    ];
    for (const filename of unsafe) {
      await assert.rejects(s.saveWallpaperPng(PNG, { filename }), hasCode('UNSAFE_FILENAME'));
      await assert.rejects(s.saveWallpaperPng(PNG, { filenameHint: filename }), hasCode('UNSAFE_FILENAME'));
    }
    await assert.rejects(
      saveWallpaperPng({ userDataDir, data: PNG, filename: '../evil.png', fs: spy }),
      hasCode('UNSAFE_FILENAME')
    );
    assert.deepEqual(calls, []);
    assert.deepEqual(fs.readdirSync(root), []);

    const safe = await store().saveWallpaperPng(PNG, { filename: 'samatia-quiet-wisdom-4x5-20261229.png' });
    assert.equal(safe.filePath, path.join(dir, 'samatia-quiet-wisdom-' + TIME + '.png'));
  });

  it('rejects invalid configuration without writing', async () => {
    for (const value of [undefined, null, '', '   ', 3, {}, 'bad\0dir']) {
      assert.throws(() => createWallpaperStore({ userDataDir: value }), hasCode('INVALID_DIRECTORY'));
    }
    for (const value of [0, -1, 1.5, NaN, Infinity, '2', null]) {
      assert.throws(() => store({ maxFiles: value }), hasCode('INVALID_OPTIONS'));
      assert.throws(() => store({ maxBytes: value }), hasCode('INVALID_OPTIONS'));
    }
    await assert.rejects(store({ clock: () => '../bad' }).saveWallpaperPng(PNG), hasCode('INVALID_CLOCK'));
    await assert.rejects(saveWallpaperPng(null), hasCode('INVALID_OPTIONS'));
    assert.equal(fs.existsSync(userDataDir), false);
  });

  for (const stage of ['writeFileSync', 'fsyncSync', 'closeSync', 'renameSync']) {
    it('cleans up after ' + stage + ' failure and preserves existing wallpapers', async () => {
      const existing = await store().saveWallpaperPng(PNG);
      const failing = {
        ...fs,
        [stage]: (...args) => {
          if (stage === 'writeFileSync') fs.writeFileSync(args[0], Buffer.from('partial'));
          if (stage === 'closeSync') fs.closeSync(args[0]);
          throw new Error('injected ' + stage + ' failure');
        }
      };
      await assert.rejects(
        store({ fs: failing, maxFiles: 1 }).saveWallpaperPng(PNG),
        hasCode('WRITE_FAILED')
      );
      assert.deepEqual(fs.readdirSync(dir), [existing.fileName]);
      assert.deepEqual(fs.readFileSync(existing.filePath), PNG);
    });
  }

  it('leaves no file when the first rename fails', async () => {
    await assert.rejects(
      store({
        fs: {
          ...fs,
          renameSync: () => {
            throw new Error('rename failed');
          }
        }
      }).saveWallpaperPng(PNG),
      hasCode('WRITE_FAILED')
    );
    assert.deepEqual(fs.readdirSync(dir), []);
  });

  it('does not remove a pre-existing temporary file if exclusive creation fails', async () => {
    let foreign;
    const failing = {
      ...fs,
      openSync: (file) => {
        foreign = file;
        fs.writeFileSync(file, 'foreign');
        const error = new Error('exists');
        error.code = 'EEXIST';
        throw error;
      }
    };
    await assert.rejects(store({ fs: failing }).saveWallpaperPng(PNG), hasCode('WRITE_FAILED'));
    assert.equal(fs.readFileSync(foreign, 'utf8'), 'foreign');
  });

  it('refuses a symlinked wallpapers directory and never overwrites existing entries', async () => {
    const outside = path.join(root, 'outside');
    fs.mkdirSync(outside);
    fs.mkdirSync(userDataDir);
    fs.symlinkSync(outside, dir);
    await assert.rejects(store().saveWallpaperPng(PNG), hasCode('UNSAFE_PATH'));
    assert.deepEqual(fs.readdirSync(outside), []);

    fs.unlinkSync(dir);
    fs.mkdirSync(dir);
    const dangling = path.join(dir, 'samatia-quiet-wisdom-' + TIME + '.png');
    const missing = path.join(outside, 'missing.png');
    fs.symlinkSync(missing, dangling);
    const saved = await store({ maxFiles: 1 }).saveWallpaperPng(PNG);
    assert.equal(saved.fileName, 'samatia-quiet-wisdom-' + TIME + '-1.png');
    assert.equal(fs.lstatSync(dangling).isSymbolicLink(), true);
    assert.equal(fs.existsSync(missing), false);
  });

  it('prunes only the oldest stored wallpapers when a retention limit is configured', async () => {
    const s = store({ maxFiles: 2 });
    const first = await saveAt(s, TIME);
    const second = await saveAt(s, TIME + 1000);

    const unrelated = [
      'notes.txt',
      'other.png',
      'samatia-quiet-wisdom-custom.png',
      'samatia-quiet-wisdom-123.jpg',
      'samatia-quiet-wisdom-.png'
    ];
    for (const name of unrelated) fs.writeFileSync(path.join(dir, name), 'keep');
    const subdir = path.join(dir, 'samatia-quiet-wisdom-1.png');
    fs.mkdirSync(subdir);
    const outside = path.join(root, 'samatia-quiet-wisdom-2.png');
    fs.writeFileSync(outside, PNG);
    const link = path.join(dir, 'samatia-quiet-wisdom-3.png');
    fs.symlinkSync(outside, link);
    const nested = path.join(subdir, 'samatia-quiet-wisdom-4.png');
    fs.writeFileSync(nested, PNG);

    const third = await saveAt(s, TIME + 2000);
    assert.deepEqual(third.pruned, [first.filePath]);
    assert.equal(fs.existsSync(first.filePath), false);
    assert.equal(fs.existsSync(second.filePath), true);
    assert.equal(fs.existsSync(third.filePath), true);

    // Even if the clock moves backwards, preserve the newly saved image.
    now = TIME - 1000;
    const fourth = await s.saveWallpaperPng(PNG);
    assert.deepEqual(fourth.pruned, [second.filePath]);
    assert.equal(fs.existsSync(fourth.filePath), true);

    for (const name of unrelated) assert.equal(fs.readFileSync(path.join(dir, name), 'utf8'), 'keep');
    assert.equal(fs.existsSync(nested), true);
    assert.equal(fs.lstatSync(link).isSymbolicLink(), true);
    assert.deepEqual(fs.readFileSync(outside), PNG);
  });

  it('retains every wallpaper when no limit is configured', async () => {
    const s = store();
    for (let i = 0; i < 5; i += 1) await saveAt(s, TIME + i * 1000);
    assert.equal(fs.readdirSync(dir).length, 5);
    const limited = store({ maxFiles: 1 });
    assert.equal((await limited.prune()).length, 4);
    assert.deepEqual(fs.readdirSync(dir), ['samatia-quiet-wisdom-' + (TIME + 4000) + '.png']);
  });

  it('reports pruning failure separately while keeping the newly saved image', async () => {
    await store().saveWallpaperPng(PNG);
    const s = store({
      maxFiles: 1,
      fs: {
        ...fs,
        unlinkSync: () => {
          throw new Error('cannot prune');
        }
      }
    });
    const saved = await s.saveWallpaperPng(PNG);
    assert.equal(saved.ok, true);
    assert.equal(saved.retentionError, 'RETENTION_FAILED');
    assert.deepEqual(fs.readFileSync(saved.filePath), PNG);
  });

  describe('applyOrRevealWallpaper', () => {
    let file;

    beforeEach(async () => {
      file = (await store().saveWallpaperPng(PNG)).filePath;
    });

    for (const result of [true, { ok: true }]) {
      it('uses the native setter when it returns ' + JSON.stringify(result), async () => {
        const applied = [];
        const revealed = [];
        const out = await applyOrRevealWallpaper({
          filePath: file,
          wallpapersDir: dir,
          nativeSetter: async (p) => {
            applied.push(p);
            return result;
          },
          showItemInFolder: (p) => revealed.push(p)
        });
        assert.deepEqual(out, { ok: true, method: 'native', filePath: file });
        assert.deepEqual(applied, [file]);
        assert.deepEqual(revealed, []);
      });
    }

    const fallbacks = [
      ['absent', undefined, 'native_setter_unavailable'],
      ['not a function', {}, 'native_setter_unavailable'],
      ['false', () => false, 'native_setter_unsuccessful'],
      ['undefined', () => undefined, 'native_setter_unsuccessful'],
      ['ok false', async () => ({ ok: false }), 'native_setter_unsuccessful'],
      ['sync throw', () => { throw new Error('native failure'); }, 'native_setter_error'],
      ['async rejection', async () => { throw new Error('native failure'); }, 'native_setter_error']
    ];
    for (const [label, nativeSetter, reason] of fallbacks) {
      it('reveals in Finder when native setter is ' + label, async () => {
        const revealed = [];
        const out = await applyOrRevealWallpaper({
          filePath: file,
          wallpapersDir: dir,
          nativeSetter,
          showItemInFolder: async (p) => {
            revealed.push(p);
          }
        });
        assert.deepEqual(out, {
          ok: true,
          method: 'finder_reveal',
          filePath: file,
          fallbackReason: reason
        });
        assert.deepEqual(revealed, [file]);
      });
    }

    it('returns a structured failure when Finder fallback is unavailable or fails', async () => {
      const missing = await applyOrRevealWallpaper({ filePath: file });
      assert.deepEqual(missing, {
        ok: false,
        method: 'failed',
        filePath: file,
        reason: 'finder_unavailable',
        fallbackReason: 'native_setter_unavailable'
      });
      for (const showItemInFolder of [
        () => { throw new Error('finder'); },
        async () => { throw new Error('finder'); },
        () => false,
        () => ({ ok: false })
      ]) {
        const out = await applyOrRevealWallpaper({
          filePath: file,
          nativeSetter: () => false,
          showItemInFolder
        });
        assert.deepEqual(out, {
          ok: false,
          method: 'failed',
          filePath: file,
          reason: 'finder_reveal_failed',
          fallbackReason: 'native_setter_unsuccessful'
        });
      }
      assert.equal((await applyOrRevealWallpaper(null)).ok, false);
      assert.equal((await applyOrRevealWallpaper()).ok, false);
    });

    it('rejects missing, invalid, and outside files without calling either callback', async () => {
      const outside = path.join(userDataDir, 'outside.png');
      fs.writeFileSync(outside, PNG);
      const sibling = path.join(userDataDir, 'wallpapers-other');
      fs.mkdirSync(sibling);
      fs.writeFileSync(path.join(sibling, 'a.png'), PNG);
      const text = path.join(dir, 'text.txt');
      fs.writeFileSync(text, PNG);
      const fake = path.join(dir, 'fake.png');
      fs.writeFileSync(fake, Buffer.alloc(100));
      const directory = path.join(dir, 'directory.png');
      fs.mkdirSync(directory);
      const link = path.join(dir, 'link.png');
      fs.symlinkSync(outside, link);
      const subLink = path.join(dir, 'sub');
      fs.symlinkSync(sibling, subLink);

      const cases = [
        [undefined, 'invalid_file_path'],
        ['', 'invalid_file_path'],
        [file + '\0', 'invalid_file_path'],
        [text, 'invalid_file_path'],
        [path.join(dir, 'missing.png'), 'file_not_found'],
        [outside, 'path_outside_wallpapers'],
        [dir + '/../outside.png', 'path_outside_wallpapers'],
        [path.join(sibling, 'a.png'), 'path_outside_wallpapers'],
        [path.join(subLink, 'a.png'), 'path_outside_wallpapers'],
        [dir, 'invalid_file_path'],
        [fake, 'invalid_png'],
        [directory, 'invalid_file'],
        [link, 'invalid_file']
      ];
      let called = 0;
      for (const [filePath, reason] of cases) {
        const out = await applyOrRevealWallpaper({
          filePath,
          wallpapersDir: dir,
          nativeSetter: () => {
            called += 1;
            return true;
          },
          showItemInFolder: () => {
            called += 1;
          }
        });
        assert.equal(out.ok, false, String(filePath));
        assert.equal(out.method, 'failed');
        assert.equal(out.reason, reason, String(filePath));
      }
      assert.equal(called, 0);

      const bound = store({ showItemInFolder: () => {} });
      assert.equal((await bound.applyOrRevealWallpaper({ filePath: file })).method, 'finder_reveal');
      assert.equal(
        (await bound.applyOrRevealWallpaper({ filePath: outside, wallpapersDir: userDataDir })).reason,
        'path_outside_wallpapers'
      );
    });
  });

  it('contains no shell, process-launching, or macOS automation references', () => {
    const source = fs.readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), 'wallpaperStore.js'),
      'utf8'
    );
    assert.doesNotMatch(source, /osascript|applescript|child_process|execFile|spawn|exec/i);
    const imports = [...source.matchAll(/^import\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    assert.ok(imports.length > 0);
    assert.deepEqual(
      imports.sort(),
      ['node:crypto', 'node:fs', 'node:path', 'node:util'].sort()
    );
    assert.doesNotMatch(source, /\brequire\s*\(|\bimport\s*\(/);
  });
});
