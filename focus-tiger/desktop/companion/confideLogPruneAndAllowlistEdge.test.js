/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge coverage for confideTurnsJsonlPrune (local turns.jsonl retention
// I/O) and confideRendererTurnLogAllowlist (renderer → main privacy boundary).
// Uses only mkdtemp dirs under os.tmpdir(), removed in afterEach. No network.

import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pruneLocalConfideTurnsJsonl } from './confideTurnsJsonlPrune.js';
import {
  CONFIDE_RENDERER_TURN_LOG_KINDS,
  sanitizeRendererTurnLogRecord
} from './confideRendererTurnLogAllowlist.js';
import { CONFIDE_TURNS_MAX_BYTES } from '../../src/core/confide/confideTurnsJsonlRetention.js';

const NOW = Date.UTC(2026, 11, 22, 12, 0, 0);
const DAY = 86400_000;
const tmpDirs = [];

function makeDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-l1-confide-edge-'));
  tmpDirs.push(d);
  fs.mkdirSync(path.join(d, 'companion-l2'), { recursive: true });
  return d;
}
const turnsPath = (d) => path.join(d, 'companion-l2', 'turns.jsonl');
const row = (o) => JSON.stringify(o);

afterEach(() => {
  while (tmpDirs.length) {
    const d = tmpDirs.pop();
    try {
      fs.chmodSync(path.join(d, 'companion-l2'), 0o755);
    } catch {
      /* ignore */
    }
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('pruneLocalConfideTurnsJsonl edges', () => {
  it('rejects non-string / blank userDataDir', async () => {
    for (const v of [undefined, null, 42, {}, '   ']) {
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(v, NOW), { pruned: false, dropped: 0 });
    }
  });

  it('missing file or missing companion-l2 dir is a no-op', async () => {
    const d = makeDir();
    assert.deepEqual(await pruneLocalConfideTurnsJsonl(d, NOW), { pruned: false, dropped: 0 });
    assert.deepEqual(await pruneLocalConfideTurnsJsonl(path.join(d, 'nope'), NOW), {
      pruned: false,
      dropped: 0
    });
    assert.deepEqual(fs.readdirSync(path.join(d, 'companion-l2')), []);
  });

  it('a directory at turns.jsonl is treated as unreadable (no-op)', async () => {
    const d = makeDir();
    fs.mkdirSync(turnsPath(d));
    assert.deepEqual(await pruneLocalConfideTurnsJsonl(d, NOW), { pruned: false, dropped: 0 });
    assert.equal(fs.statSync(turnsPath(d)).isDirectory(), true);
  });

  it('empty file stays untouched; whitespace-only file is normalised to empty', async () => {
    const d = makeDir();
    fs.writeFileSync(turnsPath(d), '');
    assert.deepEqual(await pruneLocalConfideTurnsJsonl(d, NOW), { pruned: false, dropped: 0 });
    fs.writeFileSync(turnsPath(d), '  \n\n');
    assert.deepEqual(await pruneLocalConfideTurnsJsonl(d, NOW), { pruned: true, dropped: 0 });
    assert.equal(fs.readFileSync(turnsPath(d), 'utf8'), '');
  });

  it('fresh rows are left byte-identical (no rewrite)', async () => {
    const d = makeDir();
    const content = `${row({ kind: 'l3_generate', at: new Date(NOW - DAY).toISOString() })}\n`;
    fs.writeFileSync(turnsPath(d), content);
    const before = fs.statSync(turnsPath(d)).mtimeMs;
    assert.deepEqual(await pruneLocalConfideTurnsJsonl(d, NOW), { pruned: false, dropped: 0 });
    assert.equal(fs.readFileSync(turnsPath(d), 'utf8'), content);
    assert.equal(fs.statSync(turnsPath(d)).mtimeMs, before);
  });

  it('drops expired shadow (7d) and generation (30d) rows, keeps unknown kinds', async () => {
    const d = makeDir();
    const lines = [
      row({ kind: 'crisis_paraphrase_shadow', at: new Date(NOW - 8 * DAY).toISOString(), id: 'old-shadow' }),
      row({ kind: 'crisis_paraphrase_shadow', at: new Date(NOW - 6 * DAY).toISOString(), id: 'new-shadow' }),
      row({ kind: 'l3_generate', at: new Date(NOW - 31 * DAY).toISOString(), id: 'old-gen' }),
      row({ kind: 'l3_generate', at: new Date(NOW - 29 * DAY).toISOString(), id: 'new-gen' }),
      row({ kind: 'future_kind', at: new Date(NOW - 400 * DAY).toISOString(), id: 'unknown' }),
      row({ kind: 'l3_generate', at: 'not-a-date', id: 'bad-date' })
    ];
    fs.writeFileSync(turnsPath(d), `${lines.join('\n')}\n`);
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    assert.equal(res.pruned, true);
    assert.equal(res.dropped, 2);
    const ids = fs
      .readFileSync(turnsPath(d), 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l).id);
    assert.deepEqual(ids, ['new-shadow', 'new-gen', 'unknown', 'bad-date']);
  });

  it('keeps corrupt lines verbatim, strips CR, and restores a trailing newline', async () => {
    const d = makeDir();
    fs.writeFileSync(turnsPath(d), '{"kind":"future_kind","id":1}\r\nbroken{\r\n{"kind":"future_kind","id":2}');
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    assert.deepEqual(res, { pruned: true, dropped: 0 });
    assert.equal(
      fs.readFileSync(turnsPath(d), 'utf8'),
      '{"kind":"future_kind","id":1}\nbroken{\n{"kind":"future_kind","id":2}\n'
    );
    assert.deepEqual(fs.readdirSync(path.join(d, 'companion-l2')), ['turns.jsonl']);
  });

  it('enforces the 5 MiB hard cap by dropping the oldest lines', async () => {
    const d = makeDir();
    const big = row({ kind: 'future_kind', pad: 'x'.repeat(1000) });
    let s = '';
    let n = 0;
    while (Buffer.byteLength(s) <= CONFIDE_TURNS_MAX_BYTES + 200 * 1024) {
      s += `${row({ kind: 'future_kind', seq: n, pad: 'x'.repeat(1000) })}\n`;
      n += 1;
    }
    assert.ok(big.length > 1000);
    fs.writeFileSync(turnsPath(d), s);
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    assert.equal(res.pruned, true);
    assert.ok(res.dropped > 0);
    const out = fs.readFileSync(turnsPath(d), 'utf8');
    assert.ok(Buffer.byteLength(out) <= CONFIDE_TURNS_MAX_BYTES);
    const rows = out.trim().split('\n').map((l) => JSON.parse(l).seq);
    assert.equal(rows[rows.length - 1], n - 1, 'newest line kept');
    assert.equal(rows[0], res.dropped, 'oldest lines dropped first');
  });

  it('write failure (read-only dir) leaves the original file and no temp leftovers', async () => {
    // root bypasses directory write permissions, so this edge only applies to non-root runs
    if (typeof process.getuid === 'function' && process.getuid() === 0) return;
    const d = makeDir();
    const original = `${row({ kind: 'l3_generate', at: new Date(NOW - 400 * DAY).toISOString() })}\n`;
    fs.writeFileSync(turnsPath(d), original);
    fs.chmodSync(path.join(d, 'companion-l2'), 0o555);
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    fs.chmodSync(path.join(d, 'companion-l2'), 0o755);
    assert.deepEqual(res, { pruned: false, dropped: 0 });
    assert.equal(fs.readFileSync(turnsPath(d), 'utf8'), original);
    assert.deepEqual(fs.readdirSync(path.join(d, 'companion-l2')), ['turns.jsonl']);
  });
});

describe('sanitizeRendererTurnLogRecord privacy edges', () => {
  it('rejects non-objects, arrays and non-allowlisted / non-string kinds', () => {
    for (const v of [undefined, null, 'kb_retrieval_miss', 1, [], [{ kind: 'kb_retrieval_miss' }]]) {
      assert.deepEqual(sanitizeRendererTurnLogRecord(v), { ok: false, reason: 'invalid_record' });
    }
    for (const kind of [undefined, 1, null, 'l3_generate', 'semantic_shadow_classify', 'KB_RETRIEVAL_MISS', '__proto__', 'constructor']) {
      assert.deepEqual(
        sanitizeRendererTurnLogRecord({ kind }),
        { ok: false, reason: 'rejected_kind' },
        String(kind)
      );
    }
    assert.equal(Object.isFrozen(CONFIDE_RENDERER_TURN_LOG_KINDS), true);
  });

  it('drops every known raw-text key on every allowlisted kind', () => {
    for (const kind of CONFIDE_RENDERER_TURN_LOG_KINDS) {
      const res = sanitizeRendererTurnLogRecord({
        kind,
        queryHash: 'abcd',
        text: 'SECRET_TEXT',
        raw: 'SECRET_RAW',
        reply: 'SECRET_REPLY',
        prompt: 'SECRET_PROMPT',
        contextualText: 'SECRET_CTX'
      });
      assert.equal(res.ok, true);
      assert.deepEqual(res.record, { kind, queryHash: 'abcd' });
      assert.equal(JSON.stringify(res.record).includes('SECRET'), false);
    }
  });

  it('drops nested objects and arrays so nested sensitive text cannot pass', () => {
    const res = sanitizeRendererTurnLogRecord({
      kind: 'kb_retrieval_miss',
      locale: 'zh',
      meta: { text: 'SECRET_NESTED' },
      history: ['SECRET_ARRAY'],
      fn: () => 'SECRET_FN',
      sym: Symbol('SECRET_SYM'),
      missing: undefined
    });
    assert.deepEqual(res.record, { kind: 'kb_retrieval_miss', locale: 'zh' });
    assert.equal(JSON.stringify(res.record).includes('SECRET'), false);
  });

  it('never lets __proto__ change the output prototype or leak into the written line', () => {
    for (const proto of ['{"polluted":"SECRET"}', '"SECRET_PROTO"', 'null']) {
      const input = JSON.parse(`{"kind":"crisis_paraphrase_shadow","__proto__":${proto},"queryHash":"h"}`);
      const res = sanitizeRendererTurnLogRecord(input);
      assert.equal(res.ok, true);
      // A null __proto__ value resets the prototype to null; harmless because the
      // record is only JSON.stringified, and no own __proto__ key is written.
      const outProto = Object.getPrototypeOf(res.record);
      assert.ok(outProto === Object.prototype || outProto === null);
      assert.equal(Object.prototype.hasOwnProperty.call(res.record, '__proto__'), false);
      assert.deepEqual(Object.keys(res.record).sort(), ['kind', 'queryHash']);
      assert.equal(JSON.stringify(res.record).includes('SECRET'), false);
    }
    assert.equal({}.polluted, undefined);
  });

  it('returns a fresh plain object and does not mutate the input', () => {
    const input = Object.assign(Object.create(null), {
      kind: 'semantic_crisis_layer',
      text: 'SECRET',
      scoreBucket: 'low'
    });
    const res = sanitizeRendererTurnLogRecord(input);
    assert.equal(Object.getPrototypeOf(res.record), Object.prototype);
    assert.deepEqual(res.record, { kind: 'semantic_crisis_layer', scoreBucket: 'low' });
    assert.equal(input.text, 'SECRET');
  });

  it('keeps primitive metadata values including null, and numeric NaN/Infinity as-is', () => {
    const res = sanitizeRendererTurnLogRecord({
      kind: 'kb_catalog_near_review_shadow',
      nearestId: null,
      applied: false,
      score: 0.5,
      n: NaN
    });
    assert.equal(res.record.nearestId, null);
    assert.equal(res.record.applied, false);
    assert.equal(res.record.score, 0.5);
    assert.equal(Number.isNaN(res.record.n), true);
    // The written JSONL line serialises NaN as null, never as text.
    assert.equal(JSON.parse(JSON.stringify(res.record)).n, null);
  });
});
