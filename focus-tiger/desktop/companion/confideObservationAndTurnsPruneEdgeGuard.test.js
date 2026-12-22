/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for confideObservationLog (append-only observation
// telemetry sink) and confideTurnsJsonlPrune (local turns.jsonl retention I/O).
// Filesystem cases use mkdtemp dirs under os.tmpdir(), removed in afterEach.
// Offline, no Electron, no native addon.

import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  LOG_FILE,
  appendConfideObservationLog
} from './confideObservationLog.js';
import { pruneLocalConfideTurnsJsonl } from './confideTurnsJsonlPrune.js';

const tmpDirs = [];
function makeDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-confide-obs-prune-edge-'));
  tmpDirs.push(d);
  return d;
}
const obsPath = (d) => path.join(d, 'companion-l2', LOG_FILE);
const turnsPath = (d) => path.join(d, 'companion-l2', 'turns.jsonl');
const readLines = (p) =>
  fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.length > 0);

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

describe('appendConfideObservationLog edges', () => {
  it('exports the stable log file name', () => {
    assert.equal(LOG_FILE, 'confide-observation.jsonl');
  });

  it('creates a missing userData / companion-l2 directory tree', async () => {
    const d = path.join(makeDir(), 'not-yet', 'userData');
    await appendConfideObservationLog(d, { event: 'confide_share', at: 1 });
    assert.deepEqual(readLines(obsPath(d)).map((l) => JSON.parse(l)), [
      { event: 'confide_share', at: 1 }
    ]);
  });

  it('appends one JSON line per call, in order, and never rewrites earlier lines', async () => {
    const d = makeDir();
    await appendConfideObservationLog(d, { event: 'a', n: 1 });
    await appendConfideObservationLog(d, { event: 'b', n: 2 });
    await appendConfideObservationLog(d, { event: 'c', n: 3 });
    const raw = fs.readFileSync(obsPath(d), 'utf8');
    assert.ok(raw.endsWith('\n'));
    assert.deepEqual(readLines(obsPath(d)).map((l) => JSON.parse(l).event), ['a', 'b', 'c']);
  });

  it('concurrent appends each land as one intact line', async () => {
    const d = makeDir();
    await Promise.all(
      Array.from({ length: 20 }, (_, i) => appendConfideObservationLog(d, { i }))
    );
    const lines = readLines(obsPath(d));
    assert.equal(lines.length, 20);
    assert.deepEqual(lines.map((l) => JSON.parse(l).i).sort((a, b) => a - b),
      Array.from({ length: 20 }, (_, i) => i));
  });

  it('ignores missing / non-object records and missing userDataDir without writing', async () => {
    const d = makeDir();
    for (const record of [null, undefined, 0, 1, 'str', true]) {
      await appendConfideObservationLog(d, record);
    }
    for (const dir of ['', null, undefined, 0]) {
      await appendConfideObservationLog(dir, { event: 'x' });
    }
    assert.equal(fs.existsSync(path.join(d, 'companion-l2')), false);
  });

  it('swallows a circular record (JSON.stringify throws) and resolves', async () => {
    const d = makeDir();
    const rec = { event: 'loop' };
    rec.self = rec;
    await assert.doesNotReject(() => appendConfideObservationLog(d, rec));
    assert.equal(fs.existsSync(obsPath(d)), false);
  });

  it('swallows a BigInt record and a throwing toJSON without rejecting', async () => {
    const d = makeDir();
    await assert.doesNotReject(() => appendConfideObservationLog(d, { big: 1n }));
    await assert.doesNotReject(() =>
      appendConfideObservationLog(d, {
        toJSON() {
          throw new Error('toJSON boom');
        }
      })
    );
    assert.equal(fs.existsSync(obsPath(d)), false);
  });

  it('swallows I/O failure when userDataDir is a regular file', async () => {
    const d = makeDir();
    const file = path.join(d, 'a-file');
    fs.writeFileSync(file, 'x');
    await assert.doesNotReject(() => appendConfideObservationLog(file, { event: 'x' }));
    assert.equal(fs.readFileSync(file, 'utf8'), 'x');
  });

  it('swallows I/O failure when the log path is occupied by a directory', async () => {
    const d = makeDir();
    fs.mkdirSync(obsPath(d), { recursive: true });
    await assert.doesNotReject(() => appendConfideObservationLog(d, { event: 'x' }));
    assert.equal(fs.statSync(obsPath(d)).isDirectory(), true);
  });

  it('keeps Japanese and emoji text intact as UTF-8 JSON', async () => {
    const d = makeDir();
    await appendConfideObservationLog(d, { event: 'kb_retrieval_miss', reason: '見つからない🐯' });
    assert.equal(JSON.parse(readLines(obsPath(d))[0]).reason, '見つからない🐯');
  });

  it('writes arrays as-is (typeof [] === object) — documents current sink behaviour', async () => {
    const d = makeDir();
    await appendConfideObservationLog(d, [{ event: 'arr' }]);
    assert.equal(readLines(obsPath(d))[0], '[{"event":"arr"}]');
  });

  it('is a pass-through sink: product telemetry records are written unchanged', async () => {
    // Product telemetry builders (confideObservationTelemetry) only send ids /
    // reasons, never user free text. The main-process sink trusts its caller.
    const d = makeDir();
    await appendConfideObservationLog(d, { event: 'confide_share', dataSource: 'l3', matchedChipId: null });
    assert.deepEqual(JSON.parse(readLines(obsPath(d))[0]), {
      event: 'confide_share',
      dataSource: 'l3',
      matchedChipId: null
    });
  });
});

describe('pruneLocalConfideTurnsJsonl edges', () => {
  const NOW = Date.UTC(2026, 11, 22, 12, 0, 0);
  const DAY = 86400_000;
  const iso = (daysAgo) => new Date(NOW - daysAgo * DAY).toISOString();

  function writeTurns(d, content) {
    fs.mkdirSync(path.join(d, 'companion-l2'), { recursive: true });
    fs.writeFileSync(turnsPath(d), content);
  }

  it('rejects whitespace-only and non-string userDataDir', async () => {
    for (const dir of ['   ', '\n', 42, {}, []]) {
      assert.deepEqual(await pruneLocalConfideTurnsJsonl(dir, NOW), { pruned: false, dropped: 0 });
    }
  });

  it('keeps a truncated (half-written) trailing JSON line verbatim', async () => {
    const d = makeDir();
    const half = '{"kind":"l3_generate","at":"' + iso(1) + '","text":"trunc';
    writeTurns(d, JSON.stringify({ kind: 'l3_generate', at: iso(2) }) + '\n' + half);
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    assert.equal(res.dropped, 0);
    const out = fs.readFileSync(turnsPath(d), 'utf8');
    assert.ok(out.includes(half), 'truncated line preserved');
    assert.ok(out.endsWith('\n'));
  });

  it('drops null / number / string JSON rows; JSON arrays are objects and are kept as unknown-kind rows', async () => {
    const d = makeDir();
    writeTurns(d, 'null\n42\n[1,2]\n"str"\n' + JSON.stringify({ kind: 'l3_generate', at: iso(1) }) + '\n');
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    assert.equal(res.pruned, true);
    assert.equal(res.dropped, 3);
    assert.deepEqual(readLines(turnsPath(d)), ['[1,2]', JSON.stringify({ kind: 'l3_generate', at: iso(1) })]);
  });

  it('keeps rows exactly at the retention boundary and drops rows just past it', async () => {
    const d = makeDir();
    writeTurns(
      d,
      [
        JSON.stringify({ kind: 'semantic_shadow_classify', at: iso(7), id: 'edge' }),
        JSON.stringify({ kind: 'semantic_shadow_classify', at: new Date(NOW - 7 * DAY - 1).toISOString(), id: 'past' }),
        JSON.stringify({ kind: 'l3_generate', at: iso(30), id: 'gen-edge' }),
        JSON.stringify({ kind: 'l3_generate', at: new Date(NOW - 30 * DAY - 1).toISOString(), id: 'gen-past' })
      ].join('\n') + '\n'
    );
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    assert.equal(res.dropped, 2);
    assert.deepEqual(readLines(turnsPath(d)).map((l) => JSON.parse(l).id), ['edge', 'gen-edge']);
  });

  it('keeps rows with missing or unparsable timestamps', async () => {
    const d = makeDir();
    writeTurns(
      d,
      JSON.stringify({ kind: 'l3_generate' }) + '\n' +
        JSON.stringify({ kind: 'l3_generate', at: 'not-a-date' }) + '\n' +
        JSON.stringify({ kind: 'l3_generate', at: 123 }) + '\n'
    );
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    assert.deepEqual(res, { pruned: false, dropped: 0 });
    assert.equal(readLines(turnsPath(d)).length, 3);
  });

  it('preserves newest-last order after dropping expired rows in the middle', async () => {
    const d = makeDir();
    writeTurns(
      d,
      [
        JSON.stringify({ kind: 'kb_retrieval_miss', seq: 1 }),
        JSON.stringify({ kind: 'l3_generate', at: iso(90), seq: 2 }),
        JSON.stringify({ kind: 'kb_retrieval_miss', seq: 3 }),
        JSON.stringify({ kind: 'semantic_live_classify', at: iso(8), seq: 4 }),
        JSON.stringify({ kind: 'kb_retrieval_miss', seq: 5 })
      ].join('\n') + '\n'
    );
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    assert.equal(res.dropped, 2);
    assert.deepEqual(readLines(turnsPath(d)).map((l) => JSON.parse(l).seq), [1, 3, 5]);
    assert.deepEqual(fs.readdirSync(path.join(d, 'companion-l2')), ['turns.jsonl']);
  });

  it('is idempotent: a second prune after a prune is a no-op', async () => {
    const d = makeDir();
    writeTurns(
      d,
      JSON.stringify({ kind: 'l3_generate', at: iso(90) }) + '\n' +
        JSON.stringify({ kind: 'l3_generate', at: iso(1) }) + '\n'
    );
    assert.equal((await pruneLocalConfideTurnsJsonl(d, NOW)).pruned, true);
    const after = fs.readFileSync(turnsPath(d), 'utf8');
    assert.deepEqual(await pruneLocalConfideTurnsJsonl(d, NOW), { pruned: false, dropped: 0 });
    assert.equal(fs.readFileSync(turnsPath(d), 'utf8'), after);
  });

  it('uses Date.now() when nowMs is omitted', async () => {
    const d = makeDir();
    const old = new Date(Date.now() - 400 * DAY).toISOString();
    writeTurns(d, JSON.stringify({ kind: 'l3_generate', at: old }) + '\n');
    const res = await pruneLocalConfideTurnsJsonl(d);
    assert.deepEqual(res, { pruned: true, dropped: 1 });
    assert.equal(fs.readFileSync(turnsPath(d), 'utf8'), '');
  });

  it('overlapping prune calls all resolve and leave a valid file without temp leftovers', async () => {
    const d = makeDir();
    writeTurns(
      d,
      JSON.stringify({ kind: 'l3_generate', at: iso(90) }) + '\n' +
        JSON.stringify({ kind: 'l3_generate', at: iso(1), seq: 2 }) + '\n'
    );
    const results = await Promise.all([
      pruneLocalConfideTurnsJsonl(d, NOW),
      pruneLocalConfideTurnsJsonl(d, NOW),
      pruneLocalConfideTurnsJsonl(d, NOW)
    ]);
    for (const r of results) assert.equal(typeof r.pruned, 'boolean');
    const lines = readLines(turnsPath(d));
    assert.equal(lines.length, 1);
    assert.equal(JSON.parse(lines[0]).seq, 2);
    assert.deepEqual(fs.readdirSync(path.join(d, 'companion-l2')), ['turns.jsonl']);
  });

  it('write failure (read-only companion-l2) keeps the original and cleans the temp file', async () => {
    const d = makeDir();
    writeTurns(d, JSON.stringify({ kind: 'l3_generate', at: iso(90) }) + '\n');
    const before = fs.readFileSync(turnsPath(d), 'utf8');
    fs.chmodSync(path.join(d, 'companion-l2'), 0o555);
    const res = await pruneLocalConfideTurnsJsonl(d, NOW);
    fs.chmodSync(path.join(d, 'companion-l2'), 0o755);
    if (typeof process.getuid === 'function' && process.getuid() === 0) {
      // root bypasses directory permissions; only require no crash and no leftovers.
      assert.equal(typeof res.pruned, 'boolean');
    } else {
      assert.deepEqual(res, { pruned: false, dropped: 0 });
      assert.equal(fs.readFileSync(turnsPath(d), 'utf8'), before);
    }
    assert.deepEqual(fs.readdirSync(path.join(d, 'companion-l2')), ['turns.jsonl']);
  });
});
