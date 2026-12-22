/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for the Local AI desktop companion infrastructure modules:
// companionMainEntitlementGate.js, confideRendererTurnLogAllowlist.js, confideTurnsJsonlPrune.js,
// l0GgufSha256.js, l0ModelDir.js, l1Capability.js.
// Pure Node; temp dirs are created with mkdtempSync and removed in finally. Compatible with Node 20 and Node 24.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  COMPANION_MAIN_ENTITLEMENT_DENIED_REASON,
  COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT,
  companionEntitledFromStorageSnapshot,
  senderHasCompanionEntitlement
} from './companionMainEntitlementGate.js';
import {
  CONFIDE_RENDERER_TURN_LOG_KINDS,
  sanitizeRendererTurnLogRecord
} from './confideRendererTurnLogAllowlist.js';
import { pruneLocalConfideTurnsJsonl } from './confideTurnsJsonlPrune.js';
import { sha256FileHex, verifyGgufSha256 } from './l0GgufSha256.js';
import {
  L0_DARWIN_APP_SUPPORT_NAME,
  L0_MODEL_DIRNAME,
  resolveCompanionL0ModelDir
} from './l0ModelDir.js';
import { isCompanionL1Allowed } from './l1Capability.js';
import { FOCUS_TIGER_PRO_PLAN_ID } from '../../src/core/companionEntitlement.js';
import { L0_LOW_SPEC_TOTAL_MEM_MB } from './l0Config.js';

const DAY = 86400000;
const NOW = new Date('2026-12-21T04:00:00.000Z');
const now = () => NOW;
const ADDON_ID = 'companion.addon.lifetime';
const iso = (ms) => new Date(ms).toISOString();
const pro = (sub) => JSON.stringify({ lifetime: { active: false }, subscription: sub });
const snap = (entitlementCache = null, companionEntitlement = null) => ({ ok: true, entitlementCache, companionEntitlement });
const PAID_ADDON = JSON.stringify({ active: true, itemId: ADDON_ID });
const ACTIVE_PRO = pro({ active: true, periodEndsAt: iso(NOW.getTime() + 10 * DAY), planId: FOCUS_TIGER_PRO_PLAN_ID });
const EXPIRED_PRO = pro({ active: true, periodEndsAt: iso(NOW.getTime() - 60 * DAY), planId: FOCUS_TIGER_PRO_PLAN_ID });

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'companion-infra-edge-'));
  const done = () => fs.rmSync(dir, { recursive: true, force: true });
  try {
    const out = fn(dir);
    if (out && typeof out.then === 'function') return out.finally(done);
    done();
    return out;
  } catch (err) {
    done();
    throw err;
  }
}

describe('companionMainEntitlementGate edge guard', () => {
  it('denied reason stays the existing product-level reason', () => {
    assert.equal(COMPANION_MAIN_ENTITLEMENT_DENIED_REASON, 'unavailable');
  });

  it('read script only reads the two storage keys and never writes', () => {
    assert.match(COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT, /localStorage\.getItem/);
    assert.doesNotMatch(COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT, /setItem|removeItem|clear\(/);
  });

  it('paid add-on and active Pro are entitled; free / expired Pro are not', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap(null, PAID_ADDON), now), true);
    assert.equal(companionEntitledFromStorageSnapshot(snap(ACTIVE_PRO), now), true);
    assert.equal(companionEntitledFromStorageSnapshot(snap(), now), false);
    assert.equal(companionEntitledFromStorageSnapshot(snap(EXPIRED_PRO), now), false);
  });

  it('non-boolean truthy ok values never unlock', () => {
    for (const ok of ['true', 'false', 1, 'ok', {}, [], new Boolean(true)]) {
      assert.equal(companionEntitledFromStorageSnapshot({ ok, companionEntitlement: PAID_ADDON }, now), false, String(ok));
    }
  });

  it('non-object snapshots are denied without throwing', () => {
    for (const s of [null, undefined, 0, 1, 'paid', true, [], [snap(null, PAID_ADDON)]]) {
      assert.equal(companionEntitledFromStorageSnapshot(s, now), false);
    }
  });

  it('truthy non-boolean stored active flags ("false", 1) do not unlock the add-on', () => {
    for (const active of ['false', 'true', 1, 'yes', {}]) {
      const raw = JSON.stringify({ active, itemId: ADDON_ID });
      assert.equal(companionEntitledFromStorageSnapshot(snap(null, raw), now), false, JSON.stringify(active));
    }
  });

  it('corrupt JSON in both keys is denied; prototype-key JSON does not grant', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap('{', '['), now), false);
    assert.equal(companionEntitledFromStorageSnapshot(snap(null, '{"__proto__":{"active":true}}'), now), false);
    assert.equal(companionEntitledFromStorageSnapshot(snap('{"constructor":{"prototype":{"subscription":{"active":true}}}}'), now), false);
    assert.equal({}.active, undefined);
  });

  it('observation: impossible calendar date (Feb 31) rolls over via Date.parse, same as the renderer rule', () => {
    // Date.parse('2027-02-31...') rolls to 2027-03-03. The gate deliberately mirrors the renderer
    // isCompanionEntitled() rule, so any strict-date fix belongs in the shared entitlement parser.
    const rolled = pro({ active: false, periodEndsAt: '2027-02-31T00:00:00Z', planId: FOCUS_TIGER_PRO_PLAN_ID });
    assert.equal(new Date(Date.parse('2027-02-31T00:00:00Z')).toISOString(), '2027-03-03T00:00:00.000Z');
    assert.equal(companionEntitledFromStorageSnapshot(snap(rolled), now), true);
    const garbage = pro({ active: false, periodEndsAt: 'not-a-date', planId: FOCUS_TIGER_PRO_PLAN_ID });
    assert.equal(companionEntitledFromStorageSnapshot(snap(garbage), now), false);
  });

  it('clock returning an Invalid Date denies an otherwise active Pro', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap(ACTIVE_PRO), () => new Date(NaN)), false);
  });

  it('sender missing, lacking executeJavaScript, or destroyed → false', async () => {
    assert.equal(await senderHasCompanionEntitlement(null), false);
    assert.equal(await senderHasCompanionEntitlement(undefined), false);
    assert.equal(await senderHasCompanionEntitlement({}), false);
    assert.equal(await senderHasCompanionEntitlement({ executeJavaScript: 'nope' }), false);
    let called = false;
    const dead = { isDestroyed: () => true, executeJavaScript: async () => { called = true; return snap(null, PAID_ADDON); } };
    assert.equal(await senderHasCompanionEntitlement(dead, { now }), false);
    assert.equal(called, false);
  });

  it('executeJavaScript rejection and throwing isDestroyed → false', async () => {
    assert.equal(await senderHasCompanionEntitlement({ executeJavaScript: async () => { throw new Error('r'); } }, { now }), false);
    assert.equal(await senderHasCompanionEntitlement({ isDestroyed() { throw new Error('d'); }, executeJavaScript: async () => snap(null, PAID_ADDON) }, { now }), false);
  });

  it('paid sender resolves true and the read script is passed with userGesture flag', async () => {
    const calls = [];
    const sender = { isDestroyed: () => false, executeJavaScript: async (script, flag) => { calls.push([script, flag]); return snap(null, PAID_ADDON); } };
    assert.equal(await senderHasCompanionEntitlement(sender, { now }), true);
    assert.deepEqual(calls, [[COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT, true]]);
  });

  it('concurrent reads of the same paid sender are independent and all true', async () => {
    const sender = { executeJavaScript: async () => snap(ACTIVE_PRO) };
    const results = await Promise.all([1, 2, 3, 4].map(() => senderHasCompanionEntitlement(sender, { now })));
    assert.deepEqual(results, [true, true, true, true]);
  });
});

describe('confideRendererTurnLogAllowlist edge guard', () => {
  it('allowlist is frozen and contains the four renderer kinds', () => {
    assert.equal(Object.isFrozen(CONFIDE_RENDERER_TURN_LOG_KINDS), true);
    assert.equal(CONFIDE_RENDERER_TURN_LOG_KINDS.length, 4);
  });

  it('rejects null, undefined, primitives and arrays', () => {
    for (const r of [null, undefined, 0, 'kb_retrieval_miss', true, [], [{ kind: 'kb_retrieval_miss' }]]) {
      assert.deepEqual(sanitizeRendererTurnLogRecord(r), { ok: false, reason: 'invalid_record' });
    }
  });

  it('rejects prototype-key kinds and non-allowlisted kinds', () => {
    for (const kind of ['__proto__', 'constructor', 'toString', 'prototype', 'l3_generate', '', ' kb_retrieval_miss']) {
      assert.deepEqual(sanitizeRendererTurnLogRecord({ kind }), { ok: false, reason: 'rejected_kind' }, kind);
    }
    assert.deepEqual(sanitizeRendererTurnLogRecord({}), { ok: false, reason: 'rejected_kind' });
  });

  it('drops sensitive raw-text keys and nested values, keeps primitives', () => {
    const res = sanitizeRendererTurnLogRecord({
      kind: 'semantic_crisis_layer',
      text: 'SECRET', raw: 'SECRET', reply: 'SECRET', prompt: 'SECRET', contextualText: 'SECRET',
      nested: { text: 'SECRET' }, arr: ['SECRET'],
      score: 0.5, flag: false, none: null, label: 'ok'
    });
    assert.equal(res.ok, true);
    assert.deepEqual(res.record, { kind: 'semantic_crisis_layer', score: 0.5, flag: false, none: null, label: 'ok' });
    assert.equal(JSON.stringify(res.record).includes('SECRET'), false);
  });

  it('prototype keys carrying objects are dropped; output prototype stays Object.prototype', () => {
    const rec = JSON.parse('{"kind":"kb_retrieval_miss","__proto__":{"polluted":true},"constructor":"c"}');
    const res = sanitizeRendererTurnLogRecord(rec);
    assert.equal(res.ok, true);
    assert.equal(Object.getPrototypeOf(res.record), Object.prototype);
    assert.equal({}.polluted, undefined);
    assert.equal(res.record.constructor, 'c');
  });

  it('does not mutate or freeze-break the input and returns a fresh object each call', () => {
    const input = Object.freeze({ kind: 'kb_catalog_near_review_shadow', text: 'SECRET', a: 1 });
    const a = sanitizeRendererTurnLogRecord(input);
    const b = sanitizeRendererTurnLogRecord(input);
    assert.notEqual(a.record, b.record);
    assert.notEqual(a.record, input);
    assert.deepEqual(a.record, { kind: 'kb_catalog_near_review_shadow', a: 1 });
    assert.deepEqual(input, { kind: 'kb_catalog_near_review_shadow', text: 'SECRET', a: 1 });
  });

  it('every allowlisted kind is accepted', () => {
    for (const kind of CONFIDE_RENDERER_TURN_LOG_KINDS) {
      assert.equal(sanitizeRendererTurnLogRecord({ kind }).ok, true, kind);
    }
  });
});

describe('confideTurnsJsonlPrune edge guard', () => {
  const turnsPath = (dir) => path.join(dir, 'companion-l2', 'turns.jsonl');
  const seed = (dir, content) => {
    fs.mkdirSync(path.join(dir, 'companion-l2'), { recursive: true });
    fs.writeFileSync(turnsPath(dir), content);
  };
  const row = (kind, at, extra = {}) => JSON.stringify({ kind, at, ...extra });
  const oldAt = iso(Date.now() - 60 * DAY);
  const freshAt = iso(Date.now() - 1 * DAY);

  it('non-string / blank userDataDir and missing file are no-ops', async () => {
    for (const d of [null, undefined, 5, '', '   ', {}]) {
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(d), { pruned: false, dropped: 0 });
    }
    await withTempDir(async (dir) => {
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(dir), { pruned: false, dropped: 0 });
      assert.equal(fs.existsSync(path.join(dir, 'companion-l2')), false);
    });
  });

  it('empty file is untouched', async () => {
    await withTempDir(async (dir) => {
      seed(dir, '');
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(dir), { pruned: false, dropped: 0 });
      assert.equal(fs.readFileSync(turnsPath(dir), 'utf8'), '');
    });
  });

  it('drops expired rows, keeps fresh and corrupt lines', async () => {
    await withTempDir(async (dir) => {
      seed(dir, [row('l3_generate', oldAt), '{corrupt', row('l3_generate', freshAt, { tag: 'fresh' }), ''].join('\n'));
      const r = await pruneLocalConfideTurnsJsonl(dir);
      assert.deepEqual(r, { pruned: true, dropped: 1 });
      const out = fs.readFileSync(turnsPath(dir), 'utf8');
      assert.equal(out.includes('{corrupt'), true);
      assert.equal(out.includes('fresh'), true);
      assert.equal(out.includes(oldAt), false);
      assert.deepEqual(fs.readdirSync(path.join(dir, 'companion-l2')), ['turns.jsonl']);
    });
  });

  it('P2 regression: non-finite / non-numeric nowMs falls back to Date.now() instead of wiping fresh rows', async () => {
    await withTempDir(async (dir) => {
      for (const bad of [NaN, Infinity, -Infinity, 'abc', null, {}, new Date(NaN)]) {
        seed(dir, [row('l3_generate', oldAt), row('semantic_shadow_classify', oldAt), row('l3_generate', freshAt, { tag: 'fresh' }), ''].join('\n'));
        const r = await pruneLocalConfideTurnsJsonl(dir, bad);
        const out = fs.readFileSync(turnsPath(dir), 'utf8');
        assert.equal(out.includes('fresh'), true, 'fresh row kept for nowMs=' + String(bad));
        assert.equal(out.includes(oldAt), false, 'expired rows still dropped for nowMs=' + String(bad));
        assert.deepEqual(r, { pruned: true, dropped: 2 });
      }
    });
  });

  it('valid Date instance as nowMs is honoured', async () => {
    await withTempDir(async (dir) => {
      const at = '2026-01-01T00:00:00.000Z';
      seed(dir, row('l3_generate', at) + '\n');
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(dir, new Date('2026-01-10T00:00:00.000Z')), { pruned: false, dropped: 0 });
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(dir, new Date('2026-03-01T00:00:00.000Z')), { pruned: true, dropped: 1 });
    });
  });

  it('explicit finite nowMs in the past keeps rows that are fresh relative to it', async () => {
    await withTempDir(async (dir) => {
      seed(dir, row('l3_generate', '2020-01-01T00:00:00.000Z') + '\n');
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(dir, Date.parse('2020-01-05T00:00:00.000Z')), { pruned: false, dropped: 0 });
    });
  });

  it('prune is idempotent and leaves no temp files', async () => {
    await withTempDir(async (dir) => {
      seed(dir, [row('l3_generate', oldAt), row('l3_generate', freshAt), ''].join('\n'));
      await pruneLocalConfideTurnsJsonl(dir);
      const first = fs.readFileSync(turnsPath(dir), 'utf8');
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(dir), { pruned: false, dropped: 0 });
      assert.equal(fs.readFileSync(turnsPath(dir), 'utf8'), first);
      assert.deepEqual(fs.readdirSync(path.join(dir, 'companion-l2')), ['turns.jsonl']);
    });
  });

  it('symlinked turns.jsonl is replaced by a regular file; the link target is not written through', async () => {
    await withTempDir(async (dir) => {
      fs.mkdirSync(path.join(dir, 'companion-l2'));
      const outside = path.join(dir, 'outside.jsonl');
      const content = row('l3_generate', oldAt) + '\n';
      fs.writeFileSync(outside, content);
      fs.symlinkSync(outside, turnsPath(dir));
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(dir), { pruned: true, dropped: 1 });
      assert.equal(fs.readFileSync(outside, 'utf8'), content);
      assert.equal(fs.lstatSync(turnsPath(dir)).isSymbolicLink(), false);
    });
  });

  it('turns.jsonl occupied by a directory is a no-op', async () => {
    await withTempDir(async (dir) => {
      fs.mkdirSync(turnsPath(dir), { recursive: true });
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(dir), { pruned: false, dropped: 0 });
      assert.equal(fs.statSync(turnsPath(dir)).isDirectory(), true);
    });
  });

  it('over the 5 MiB cap the oldest lines are dropped first', async () => {
    await withTempDir(async (dir) => {
      const filler = 'z'.repeat(1024 * 1024);
      const lines = [];
      for (let i = 0; i < 7; i += 1) lines.push(row('unknown_kind', freshAt, { i, filler }));
      seed(dir, lines.join('\n') + '\n');
      const r = await pruneLocalConfideTurnsJsonl(dir);
      assert.equal(r.pruned, true);
      assert.ok(r.dropped >= 2, 'dropped ' + r.dropped);
      const out = fs.readFileSync(turnsPath(dir), 'utf8');
      assert.ok(Buffer.byteLength(out) <= 5 * 1024 * 1024);
      assert.equal(out.includes('"i":6'), true);
      assert.equal(out.includes('"i":0'), false);
    });
  });
});

describe('l0GgufSha256 edge guard', () => {
  const sha = (buf) => createHash('sha256').update(buf).digest('hex');

  it('hashes file content, including empty file and multi-buffer files', () => {
    withTempDir((dir) => {
      const empty = path.join(dir, 'empty.gguf');
      fs.writeFileSync(empty, '');
      assert.equal(sha256FileHex(empty), sha(Buffer.alloc(0)));
      const big = path.join(dir, 'big.gguf');
      const buf = Buffer.alloc(8 * 1024 * 1024 + 123, 7);
      fs.writeFileSync(big, buf);
      assert.equal(sha256FileHex(big), sha(buf));
    });
  });

  it('accepts matching digest regardless of case and surrounding whitespace', () => {
    withTempDir((dir) => {
      const f = path.join(dir, 'm.gguf');
      fs.writeFileSync(f, 'model-bytes');
      const h = sha(Buffer.from('model-bytes'));
      assert.doesNotThrow(() => verifyGgufSha256(f, h));
      assert.doesNotThrow(() => verifyGgufSha256(f, h.toUpperCase()));
      assert.doesNotThrow(() => verifyGgufSha256(f, '\t' + h + '\n'));
    });
  });

  it('mismatch throws model_sha256_mismatch', () => {
    withTempDir((dir) => {
      const f = path.join(dir, 'm.gguf');
      fs.writeFileSync(f, 'model-bytes');
      assert.throws(() => verifyGgufSha256(f, sha(Buffer.from('other'))), /model_sha256_mismatch/);
    });
  });

  it('missing / malformed / non-string expected digest throws expected_missing before touching the file', () => {
    withTempDir((dir) => {
      const missing = path.join(dir, 'nope.gguf');
      for (const e of [undefined, null, '', '   ', 'abc', 'g'.repeat(64), 'a'.repeat(63), 'a'.repeat(65), 42, true, {}]) {
        assert.throws(() => verifyGgufSha256(missing, e), /model_sha256_expected_missing/, String(e));
      }
    });
  });

  it('missing file throws model_sha256_file_missing; directory throws EISDIR', () => {
    withTempDir((dir) => {
      const h = sha(Buffer.from('x'));
      assert.throws(() => verifyGgufSha256(path.join(dir, 'absent.gguf'), h), /model_sha256_file_missing/);
      assert.throws(() => verifyGgufSha256(dir, h), (err) => err.code === 'EISDIR');
      assert.throws(() => sha256FileHex(path.join(dir, 'absent.gguf')), (err) => err.code === 'ENOENT');
    });
  });

  it('hashing through a symlink hashes the target content', () => {
    withTempDir((dir) => {
      const f = path.join(dir, 'real.gguf');
      fs.writeFileSync(f, 'abc');
      const link = path.join(dir, 'link.gguf');
      fs.symlinkSync(f, link);
      assert.equal(sha256FileHex(link), sha(Buffer.from('abc')));
      assert.doesNotThrow(() => verifyGgufSha256(link, sha(Buffer.from('abc'))));
    });
  });
});

describe('l0ModelDir edge guard', () => {
  it('exports stable directory names', () => {
    assert.equal(L0_DARWIN_APP_SUPPORT_NAME, 'Focus Tiger');
    assert.equal(L0_MODEL_DIRNAME, 'companion-l0');
  });

  it('L1 env wins over L0 env; both are trimmed', () => {
    assert.equal(resolveCompanionL0ModelDir({ env: { FT_COMPANION_L1_MODEL_DIR: ' /a ', FT_COMPANION_L0_MODEL_DIR: '/b' } }), '/a');
    assert.equal(resolveCompanionL0ModelDir({ env: { FT_COMPANION_L0_MODEL_DIR: '\t/b\n' } }), '/b');
  });

  it('env override is returned verbatim (operator-controlled), including traversal segments', () => {
    assert.equal(resolveCompanionL0ModelDir({ env: { FT_COMPANION_L1_MODEL_DIR: '../x/../y' } }), '../x/../y');
  });

  it('blank / non-string-empty env falls through to platform defaults', () => {
    assert.equal(resolveCompanionL0ModelDir({ env: { FT_COMPANION_L1_MODEL_DIR: '', FT_COMPANION_L0_MODEL_DIR: '  ' }, userDataDir: '/ud' }), path.join('/ud', 'companion-l0'));
    assert.equal(resolveCompanionL0ModelDir({ env: {}, platform: 'darwin', homedir: '/Users/x' }), path.join('/Users/x', 'Library', 'Application Support', 'Focus Tiger', 'companion-l0'));
  });

  it('darwin requires exact platform and non-blank homedir; otherwise userData → desktopRoot → ./.l0-cache', () => {
    assert.equal(resolveCompanionL0ModelDir({ platform: 'darwin', homedir: ' ', userDataDir: '/ud' }), path.join('/ud', 'companion-l0'));
    assert.equal(resolveCompanionL0ModelDir({ platform: 'win32', homedir: '/Users/x', desktopRoot: '/dr' }), path.join('/dr', '.l0-cache'));
    assert.equal(resolveCompanionL0ModelDir({ platform: 'linux' }), path.join('.', '.l0-cache'));
    assert.equal(resolveCompanionL0ModelDir(), path.join('.', '.l0-cache'));
  });

  it('relative userDataDir is joined and normalised', () => {
    assert.equal(resolveCompanionL0ModelDir({ userDataDir: 'rel/../ud' }), path.join('ud', 'companion-l0'));
  });

  it('does not create or require the directory to exist', () => {
    withTempDir((dir) => {
      const target = path.join(dir, 'does-not-exist');
      assert.equal(resolveCompanionL0ModelDir({ userDataDir: target }), path.join(target, 'companion-l0'));
      assert.equal(fs.existsSync(target), false);
    });
  });
});

describe('l1Capability edge guard', () => {
  const MB = 1024 * 1024;
  const ample = 16 * 1024 * MB;

  it('missing opts → low-spec (hidden)', () => {
    assert.equal(isCompanionL1Allowed(), false);
    assert.equal(isCompanionL1Allowed({}), false);
  });

  it('0 / negative / NaN / Infinity / non-numeric memory → hidden', () => {
    for (const m of [0, -1, -ample, NaN, Infinity, -Infinity, 'abc', {}, [], undefined, null]) {
      assert.equal(isCompanionL1Allowed({ totalMemBytes: m, env: {} }), false, String(m));
    }
  });

  it('threshold is inclusive at L0_LOW_SPEC_TOTAL_MEM_MB', () => {
    const edge = L0_LOW_SPEC_TOTAL_MEM_MB * MB;
    assert.equal(isCompanionL1Allowed({ totalMemBytes: edge, env: {} }), false);
    assert.equal(isCompanionL1Allowed({ totalMemBytes: edge + 1, env: {} }), true);
    assert.equal(isCompanionL1Allowed({ totalMemBytes: ample, env: {} }), true);
  });

  it('FORCE_OFF wins; flags only honour the exact string "1"', () => {
    assert.equal(isCompanionL1Allowed({ totalMemBytes: ample, env: { FT_COMPANION_L1_FORCE_OFF: '1', FT_COMPANION_L1_FORCE_ON: '1' } }), false);
    assert.equal(isCompanionL1Allowed({ totalMemBytes: 0, env: { FT_COMPANION_L1_FORCE_ON: '1' } }), true);
    for (const v of ['true', 'yes', 1, 'TRUE', ' 1']) {
      assert.equal(isCompanionL1Allowed({ totalMemBytes: 0, env: { FT_COMPANION_L1_FORCE_ON: v } }), false, String(v));
      assert.equal(isCompanionL1Allowed({ totalMemBytes: ample, env: { FT_COMPANION_L1_FORCE_OFF: v } }), true, String(v));
    }
  });

  it('null env is tolerated', () => {
    assert.equal(isCompanionL1Allowed({ totalMemBytes: ample, env: null }), true);
  });
});
