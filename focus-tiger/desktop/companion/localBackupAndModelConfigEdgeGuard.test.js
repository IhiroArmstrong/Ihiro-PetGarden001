/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guards for localBackupCompanionFiles.js, l0ModelDir.js,
// l0ModelProfiles.js and l0Config.js. No network; all files live in /tmp temp dirs.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  readLocalBackupCompanionFiles,
  writeLocalBackupCompanionFiles
} from './localBackupCompanionFiles.js';
import { resolveCompanionL0ModelDir } from './l0ModelDir.js';
import {
  L0_DEFAULT_MODEL_KEY,
  L0_MODEL_PROFILES,
  resolveL0ModelProfile
} from './l0ModelProfiles.js';
import * as l0Config from './l0Config.js';

const dirs = [];
function tmpDir(prefix = 'ft-backup-cfg-edge-') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(d);
  return d;
}
afterEach(() => {
  while (dirs.length) {
    const d = dirs.pop();
    try {
      fs.chmodSync(d, 0o755);
      const sub = path.join(d, 'companion-l2');
      if (fs.existsSync(sub) && fs.lstatSync(sub).isDirectory()) fs.chmodSync(sub, 0o755);
    } catch {
      /* ignore */
    }
    fs.rmSync(d, { recursive: true, force: true });
  }
});

const memPath = (ud) => path.join(ud, 'companion-l2', 'yin-personal-memory.json');
const listTmp = (ud) => {
  const sub = path.join(ud, 'companion-l2');
  return fs.existsSync(sub) ? fs.readdirSync(sub).filter((n) => n.endsWith('.tmp')) : [];
};
const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

describe('localBackupCompanionFiles edge guards', () => {
  it('round-trips memory and reads back null for a missing file', async () => {
    const ud = tmpDir();
    assert.deepEqual(await readLocalBackupCompanionFiles(ud), { yinPersonalMemory: null });
    assert.deepEqual(await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { entries: [1, 2] } }), { ok: true });
    assert.deepEqual(await readLocalBackupCompanionFiles(ud), { yinPersonalMemory: { entries: [1, 2] } });
    assert.deepEqual(listTmp(ud), []);
  });

  it('null clears the file to empty and reads back as null', async () => {
    const ud = tmpDir();
    await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { a: 1 } });
    assert.deepEqual(await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: null }), { ok: true });
    assert.equal(fs.readFileSync(memPath(ud), 'utf8'), '');
    assert.deepEqual(await readLocalBackupCompanionFiles(ud), { yinPersonalMemory: null });
  });

  it('ignores bundles without the key, arrays, null and legacy confideTurnsJsonl', async () => {
    const ud = tmpDir();
    await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { keep: true } });
    for (const bundle of [{}, [], null, undefined, 'str', { confideTurnsJsonl: 'line\n' }]) {
      assert.deepEqual(await writeLocalBackupCompanionFiles(ud, bundle), { ok: true });
    }
    assert.deepEqual(await readLocalBackupCompanionFiles(ud), { yinPersonalMemory: { keep: true } });
    assert.equal(fs.existsSync(path.join(ud, 'companion-l2', 'turns.jsonl')), false);
  });

  it('rejects invalid, blank, non-string and NUL-containing userDataDir without throwing', async () => {
    for (const bad of ['', '   ', null, undefined, 42, {}, ud0()]) {
      const w = await writeLocalBackupCompanionFiles(bad, { yinPersonalMemory: { a: 1 } });
      if (bad === ud0()) {
        assert.equal(w.ok, false);
      } else {
        assert.deepEqual(w, { ok: false, reason: 'invalid_user_data_dir' });
      }
      assert.deepEqual(await readLocalBackupCompanionFiles(bad), { yinPersonalMemory: null });
    }
    function ud0() {
      return path.join(os.tmpdir(), 'ft\0nul');
    }
  });

  it('treats corrupt, truncated, empty and directory-occupied memory files as null on read', async () => {
    for (const raw of ['{"a":', 'not json', '', '\u0000\u0001']) {
      const ud = tmpDir();
      fs.mkdirSync(path.join(ud, 'companion-l2'), { recursive: true });
      fs.writeFileSync(memPath(ud), raw);
      assert.deepEqual(await readLocalBackupCompanionFiles(ud), { yinPersonalMemory: null });
    }
    const ud = tmpDir();
    fs.mkdirSync(memPath(ud), { recursive: true });
    assert.deepEqual(await readLocalBackupCompanionFiles(ud), { yinPersonalMemory: null });
  });

  it('fails cleanly when the memory path is occupied by a directory and leaves no temp file', async () => {
    const ud = tmpDir();
    fs.mkdirSync(memPath(ud), { recursive: true });
    const w = await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { a: 1 } });
    assert.equal(w.ok, false);
    assert.match(String(w.reason), /EISDIR|EPERM|ENOTEMPTY/);
    assert.equal(fs.statSync(memPath(ud)).isDirectory(), true);
    assert.deepEqual(listTmp(ud), []);
    const wNull = await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: null });
    assert.equal(wNull.ok, false);
    assert.deepEqual(listTmp(ud), []);
  });

  it('fails cleanly when companion-l2 is a file instead of a directory', async () => {
    const ud = tmpDir();
    fs.writeFileSync(path.join(ud, 'companion-l2'), 'blocker');
    const w = await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { a: 1 } });
    assert.equal(w.ok, false);
    assert.equal(fs.readFileSync(path.join(ud, 'companion-l2'), 'utf8'), 'blocker');
  });

  it('keeps the previous file and leaves no temp file when the directory is read-only', async () => {
    if (isRoot) return;
    const ud = tmpDir();
    await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { a: 1 } });
    const sub = path.join(ud, 'companion-l2');
    fs.chmodSync(sub, 0o555);
    try {
      const w = await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { a: 2 } });
      assert.equal(w.ok, false);
      assert.match(String(w.reason), /EACCES|EPERM/);
    } finally {
      fs.chmodSync(sub, 0o755);
    }
    assert.deepEqual(await readLocalBackupCompanionFiles(ud), { yinPersonalMemory: { a: 1 } });
    assert.deepEqual(listTmp(ud), []);
  });

  it('rejects unserializable payloads without touching the existing file', async () => {
    const ud = tmpDir();
    await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { a: 1 } });
    const cyc = {};
    cyc.self = cyc;
    for (const bad of [() => 1, 1n, cyc, Symbol('s')]) {
      const w = await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: bad });
      assert.equal(w.ok, false);
    }
    assert.deepEqual(await readLocalBackupCompanionFiles(ud), { yinPersonalMemory: { a: 1 } });
    assert.deepEqual(listTmp(ud), []);
  });

  it('does not write through a symlinked memory file to a target outside userData', async () => {
    const root = tmpDir();
    const ud = path.join(root, 'ud');
    fs.mkdirSync(path.join(ud, 'companion-l2'), { recursive: true });
    const outside = path.join(root, 'outside.json');
    fs.writeFileSync(outside, '{"secret":1}');
    fs.symlinkSync(outside, memPath(ud));
    assert.deepEqual(await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { x: 2 } }), { ok: true });
    assert.equal(fs.readFileSync(outside, 'utf8'), '{"secret":1}');
    assert.equal(fs.lstatSync(memPath(ud)).isSymbolicLink(), false);
    assert.deepEqual(await readLocalBackupCompanionFiles(ud), { yinPersonalMemory: { x: 2 } });
  });

  it('concurrent writes never leave torn JSON; the result is one complete payload', async () => {
    for (const size of [1000, 200000]) {
      const ud = tmpDir();
      const payloads = [
        { who: 'a', blob: 'x'.repeat(size) },
        { who: 'b', blob: 'y'.repeat(Math.floor(size / 3)) },
        { who: 'c', n: 3 }
      ];
      const results = await Promise.all(
        payloads.map((p) => writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: p }))
      );
      for (const r of results) assert.equal(r.ok, true);
      const raw = fs.readFileSync(memPath(ud), 'utf8');
      const parsed = JSON.parse(raw);
      assert.ok(payloads.some((p) => JSON.stringify(p) === JSON.stringify(parsed)));
      assert.deepEqual(listTmp(ud), []);
    }
  });

  it('reads during concurrent writes only ever see complete JSON or the previous file', async () => {
    const ud = tmpDir();
    await writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { who: 'init' } });
    const writes = [];
    for (let i = 0; i < 6; i++) {
      writes.push(writeLocalBackupCompanionFiles(ud, { yinPersonalMemory: { who: i, blob: 'z'.repeat(50000) } }));
    }
    const reads = [];
    for (let i = 0; i < 20; i++) reads.push(readLocalBackupCompanionFiles(ud));
    await Promise.all(writes);
    for (const r of await Promise.all(reads)) {
      assert.notEqual(r.yinPersonalMemory, null);
      assert.ok('who' in r.yinPersonalMemory);
    }
  });
});

describe('l0ModelDir edge guards', () => {
  it('prefers L1 env over L0 env and trims whitespace', () => {
    assert.equal(
      resolveCompanionL0ModelDir({ env: { FT_COMPANION_L1_MODEL_DIR: ' /l1 ', FT_COMPANION_L0_MODEL_DIR: '/l0' } }),
      '/l1'
    );
    assert.equal(resolveCompanionL0ModelDir({ env: { FT_COMPANION_L0_MODEL_DIR: '  /l0  ' } }), '/l0');
  });

  it('falls through blank env values to platform defaults', () => {
    assert.equal(
      resolveCompanionL0ModelDir({ env: { FT_COMPANION_L0_MODEL_DIR: '   ' }, platform: 'darwin', homedir: '/Users/x' }),
      path.join('/Users/x', 'Library', 'Application Support', 'Focus Tiger', 'companion-l0')
    );
  });

  it('returns env overrides verbatim, including relative traversal segments (operator-controlled)', () => {
    assert.equal(resolveCompanionL0ModelDir({ env: { FT_COMPANION_L0_MODEL_DIR: '../../models' } }), '../../models');
  });

  it('uses darwin app support only for exact darwin with a non-blank homedir', () => {
    assert.equal(
      resolveCompanionL0ModelDir({ platform: 'Darwin', homedir: '/Users/x', userDataDir: '/ud' }),
      path.join('/ud', 'companion-l0')
    );
    assert.equal(
      resolveCompanionL0ModelDir({ platform: 'darwin', homedir: '   ', userDataDir: ' /ud ' }),
      path.join('/ud', 'companion-l0')
    );
    assert.equal(resolveCompanionL0ModelDir({ platform: 'darwin', desktopRoot: '/dr' }), path.join('/dr', '.l0-cache'));
  });

  it('falls back to userData, then desktopRoot, then ./.l0-cache, tolerating null fields', () => {
    assert.equal(resolveCompanionL0ModelDir({ userDataDir: '/ud', desktopRoot: '/dr' }), path.join('/ud', 'companion-l0'));
    assert.equal(resolveCompanionL0ModelDir({ userDataDir: null, desktopRoot: ' /dr ' }), path.join('/dr', '.l0-cache'));
    assert.equal(resolveCompanionL0ModelDir({}), path.join('.', '.l0-cache'));
    assert.equal(resolveCompanionL0ModelDir(), path.join('.', '.l0-cache'));
  });
});

describe('l0ModelProfiles / l0Config edge guards', () => {
  it('defaults on missing, empty, blank, unknown and non-string env values', () => {
    for (const env of [{}, { FT_COMPANION_L0_MODEL: '' }, { FT_COMPANION_L0_MODEL: '   ' }, { FT_COMPANION_L0_MODEL: 'nope' }, { FT_COMPANION_L0_MODEL: 5 }, { FT_COMPANION_L0_MODEL: null }]) {
      assert.equal(resolveL0ModelProfile(env).key, L0_DEFAULT_MODEL_KEY);
    }
  });

  it('resolves aliases case-insensitively and trims input', () => {
    assert.equal(resolveL0ModelProfile({ FT_COMPANION_L0_MODEL: ' QWEN ' }).key, 'qwen3-1.7b');
    assert.equal(resolveL0ModelProfile({ FT_COMPANION_L0_MODEL: '17B' }).key, 'qwen3-1.7b');
    assert.equal(resolveL0ModelProfile({ FT_COMPANION_L0_MODEL: 'JC-Builds' }).key, 'gemma4-e4b-jc');
    assert.equal(resolveL0ModelProfile({ FT_COMPANION_L0_MODEL: 'GEMMA4-E4B' }).key, 'gemma4-e4b');
  });

  it('does not resolve prototype keys as profiles', () => {
    for (const k of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
      const p = resolveL0ModelProfile({ FT_COMPANION_L0_MODEL: k });
      assert.equal(p.key, L0_DEFAULT_MODEL_KEY);
      assert.equal(typeof p.filename, 'string');
    }
  });

  it('every profile is internally consistent and filenames are plain basenames', () => {
    assert.equal(Object.isFrozen(L0_MODEL_PROFILES), true);
    for (const [key, p] of Object.entries(L0_MODEL_PROFILES)) {
      assert.equal(p.key, key);
      assert.ok(p.minBytes > 0 && p.minBytes <= p.expectedBytes);
      assert.match(p.expectedSha256, /^[0-9a-f]{64}$/);
      assert.equal(path.basename(p.filename), p.filename);
      assert.ok(!p.filename.includes('..'));
      assert.ok(p.urls.length >= 1 && p.urls.every((u) => u.startsWith('https://')));
      assert.ok(['qwen', 'gemma'].includes(p.promptFamily));
    }
  });

  it('l0Config constants match the active profile and re-export the resolver', () => {
    const active = resolveL0ModelProfile();
    assert.equal(l0Config.L0_MODEL_PROFILE_KEY, active.key);
    assert.equal(l0Config.L0_MODEL_FILENAME, active.filename);
    assert.equal(l0Config.L0_MODEL_EXPECTED_BYTES, active.expectedBytes);
    assert.equal(l0Config.L0_MODEL_SHA256, active.expectedSha256);
    assert.equal(l0Config.L0_MODEL_MIN_BYTES, active.minBytes);
    assert.equal(l0Config.L0_PROMPT_FAMILY, active.promptFamily);
    assert.equal(l0Config.L0_MODEL_URL, active.urls[0]);
    assert.equal(l0Config.resolveL0ModelProfile, resolveL0ModelProfile);
    assert.equal(Object.isFrozen(l0Config.L0_LEGACY_MODEL_FILENAMES), true);
    assert.equal(l0Config.L0_PROMPT.includes('/no_think'), active.promptFamily === 'qwen');
  });

  it('isLowSpecDesktopMemory treats unknown, non-positive and non-numeric totals as low-spec', () => {
    const f = l0Config.isLowSpecDesktopMemory;
    const MiB = 1024 * 1024;
    for (const v of [undefined, null, NaN, Infinity, -Infinity, 0, -1, 'abc', {}]) assert.equal(f(v), true);
    assert.equal(f(8 * 1024 * MiB), true);
    assert.equal(f(l0Config.L0_LOW_SPEC_TOTAL_MEM_MB * MiB), true);
    assert.equal(f((l0Config.L0_LOW_SPEC_TOTAL_MEM_MB + 1) * MiB), false);
    assert.equal(f(16 * 1024 * MiB), false);
    assert.equal(f(String(16 * 1024 * MiB)), false);
  });
});
