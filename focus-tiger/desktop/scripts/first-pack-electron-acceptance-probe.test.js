/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CHECKPOINT_MANIFEST,
  MAX_TIMEOUT_MS,
  PLANNED_SCREENSHOTS,
  buildSummary,
  evaluateNeuralTtsBridgeReading,
  evaluateThreeBreathsBridgeReading,
  createCleanupRegistry,
  formatReceipt,
  parseProbeArgs,
  runProbe
} from './first-pack-electron-acceptance-probe.js';

const scriptPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'first-pack-electron-acceptance-probe.js'
);

function tempDir(label) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `ft-probe-${label}-`));
}

function runCli(args) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    encoding: 'utf8',
    timeout: 60_000
  });
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

describe('first-pack electron acceptance probe · args', () => {
  it('defaults to the 180s cap and the default output dir', () => {
    const opts = parseProbeArgs([]);
    assert.equal(MAX_TIMEOUT_MS, 180_000);
    assert.equal(opts.timeoutMs, 180_000);
    assert.equal(opts.dryRun, false);
    assert.equal(opts.outDir, '/tmp/samatia-first-pack-acceptance');
  });

  it('clamps --timeout-ms above 180000 and keeps smaller values', () => {
    const big = parseProbeArgs(['--timeout-ms', '999999']);
    assert.equal(big.timeoutMs, 180_000);
    assert.equal(big.timeoutClamped, true);
    const eq = parseProbeArgs(['--timeout-ms=180001']);
    assert.equal(eq.timeoutMs, 180_000);
    const small = parseProbeArgs(['--dry-run', '--timeout-ms', '45000']);
    assert.equal(small.timeoutMs, 45_000);
    assert.equal(small.timeoutClamped, false);
    assert.equal(small.dryRun, true);
  });

  it('rejects invalid --timeout-ms and unknown arguments', () => {
    for (const bad of ['abc', '0', '-5', '1.5', '']) {
      assert.throws(() => parseProbeArgs(['--timeout-ms', bad]), /timeout-ms/);
    }
    assert.throws(() => parseProbeArgs(['--timeout-ms']), /requires a value/);
    assert.throws(() => parseProbeArgs(['--nope']), /unknown argument/);
  });

  it('CLI exits 2 on an invalid timeout without writing a summary', () => {
    const dir = tempDir('bad');
    const res = runCli(['--dry-run', '--timeout-ms', 'abc', '--out-dir', dir]);
    assert.equal(res.status, 2);
    assert.match(res.stderr, /timeout-ms/);
    assert.equal(fs.existsSync(path.join(dir, 'summary.json')), false);
  });
});

describe('first-pack electron acceptance probe · manifest', () => {
  it('keeps ≤ 15 checkpoints with unique ids and a 4–6 screenshot budget', () => {
    assert.ok(CHECKPOINT_MANIFEST.length <= 15);
    assert.ok(CHECKPOINT_MANIFEST.length >= 10);
    assert.equal(new Set(CHECKPOINT_MANIFEST.map((c) => c.id)).size, CHECKPOINT_MANIFEST.length);
    assert.ok(PLANNED_SCREENSHOTS.length >= 4 && PLANNED_SCREENSHOTS.length <= 6);
    const ids = new Set(CHECKPOINT_MANIFEST.map((c) => c.id));
    for (const s of PLANNED_SCREENSHOTS) assert.ok(ids.has(s.checkpoint), s.id);
  });

  it('includes the read-only neural-tts-bridge and three-breaths-bridge checkpoints without new screenshots', () => {
    const ids = CHECKPOINT_MANIFEST.map((c) => c.id);
    assert.ok(ids.includes('neural-tts-bridge'));
    assert.ok(ids.includes('three-breaths-bridge'));
    assert.equal(CHECKPOINT_MANIFEST.length, 14);
    assert.ok(CHECKPOINT_MANIFEST.length <= 15);
    assert.equal(PLANNED_SCREENSHOTS.length, 5);
    assert.ok(!PLANNED_SCREENSHOTS.some((s) => s.checkpoint === 'neural-tts-bridge' || s.checkpoint === 'three-breaths-bridge'));
  });
});

describe('first-pack electron acceptance probe · neural-tts-bridge validator', () => {
  const via = 'desktopShell.systemTts.getNeuralTtsStatus';
  it('passes ready / preparing / offline with Kokoro-82M and Apache-2.0 (case-insensitive)', () => {
    for (const state of ['ready', 'preparing', 'offline']) {
      const v = evaluateNeuralTtsBridgeReading({ via, status: { state, engine: 'Kokoro-82M', license: 'Apache-2.0' } });
      assert.equal(v.status, 'pass', state);
      assert.equal(v.detail.state, state);
    }
    const ci = evaluateNeuralTtsBridgeReading({
      via: 'desktopShell.getNeuralTtsStatus',
      status: { state: 'ready', engine: ' kokoro-82m ', license: 'apache-2.0' }
    });
    assert.equal(ci.status, 'pass');
  });

  it('fails when the bridge is missing, throws, or returns null / a non-object', () => {
    assert.equal(evaluateNeuralTtsBridgeReading({ via: null }).detail.reason, 'bridge-missing');
    assert.equal(evaluateNeuralTtsBridgeReading({ via, threw: true, error: 'boom' }).detail.reason, 'bridge-threw');
    assert.equal(evaluateNeuralTtsBridgeReading({ via, status: null }).detail.reason, 'status-null');
    assert.equal(evaluateNeuralTtsBridgeReading({ via, status: 'ready' }).detail.reason, 'status-not-object');
    assert.equal(evaluateNeuralTtsBridgeReading(undefined).status, 'fail');
  });

  it('fails on missing / illegal state or unexpected engine / license', () => {
    assert.equal(evaluateNeuralTtsBridgeReading({ via, status: { engine: 'Kokoro-82M', license: 'Apache-2.0' } }).detail.reason, 'invalid-state');
    assert.equal(evaluateNeuralTtsBridgeReading({ via, status: { state: 'downloading', engine: 'Kokoro-82M', license: 'Apache-2.0' } }).detail.reason, 'invalid-state');
    assert.equal(evaluateNeuralTtsBridgeReading({ via, status: { state: 'ready', engine: 'Other', license: 'Apache-2.0' } }).detail.reason, 'unexpected-engine');
    assert.equal(evaluateNeuralTtsBridgeReading({ via, status: { state: 'ready', engine: 'Kokoro-82M', license: 'MIT' } }).detail.reason, 'unexpected-license');
  });

  it('fails when the status leaks a local path, a stack, or extra fields', () => {
    const base = { state: 'offline', engine: 'Kokoro-82M', license: 'Apache-2.0' };
    assert.equal(evaluateNeuralTtsBridgeReading({ via, status: { ...base, modelDir: '/Users/me/Library/Application Support/Samatia/models/tts' } }).status, 'fail');
    assert.equal(evaluateNeuralTtsBridgeReading({ via, status: { ...base, note: 'Error: boom\n    at run (kokoro.js:12:3)' } }).detail.reason, 'leaks-path-or-stack');
    assert.equal(evaluateNeuralTtsBridgeReading({ via, status: { ...base, extra: 1 } }).detail.reason, 'unexpected-fields');
  });
});

describe('first-pack electron acceptance probe · three-breaths-bridge validator', () => {
  const via = 'desktopShell.getThreeBreathsHotkey';
  it('passes a legal registered snapshot', () => {
    const v = evaluateThreeBreathsBridgeReading({ via, snapshot: { accelerator: 'Command+Control+Shift+B', registered: true, available: true } });
    assert.equal(v.status, 'pass');
    assert.equal(v.detail.accelerator, 'Command+Control+Shift+B');
  });

  it('warns (does not fail) on a legal but unregistered / unavailable snapshot', () => {
    assert.equal(evaluateThreeBreathsBridgeReading({ via, snapshot: { accelerator: 'Command+Control+Shift+B', registered: false, available: true } }).status, 'warn');
    assert.equal(evaluateThreeBreathsBridgeReading({ via, snapshot: { accelerator: '', registered: false, available: false } }).status, 'warn');
  });

  it('fails when missing, throwing, or structurally invalid', () => {
    assert.equal(evaluateThreeBreathsBridgeReading({ via: null }).detail.reason, 'bridge-missing');
    assert.equal(evaluateThreeBreathsBridgeReading({ via, threw: true, error: 'x' }).detail.reason, 'bridge-threw');
    assert.equal(evaluateThreeBreathsBridgeReading({ via, snapshot: null }).detail.reason, 'snapshot-not-object');
    assert.equal(evaluateThreeBreathsBridgeReading({ via, snapshot: { registered: true, available: true } }).detail.reason, 'accelerator-not-string');
    assert.equal(evaluateThreeBreathsBridgeReading({ via, snapshot: { accelerator: 'Command+B', registered: 'yes', available: true } }).detail.reason, 'registered-not-boolean');
    assert.equal(evaluateThreeBreathsBridgeReading({ via, snapshot: { accelerator: 'Command+B', registered: true } }).detail.reason, 'available-not-boolean');
    assert.equal(evaluateThreeBreathsBridgeReading({ via, snapshot: { accelerator: '', registered: true, available: true } }).detail.reason, 'registered-without-accelerator');
    assert.equal(evaluateThreeBreathsBridgeReading({ via, snapshot: { accelerator: 'Error: at foo (/Users/x.js:1:1)', registered: false, available: true } }).status, 'fail');
  });
});

describe('first-pack electron acceptance probe · dry-run CLI', () => {
  it('writes a structured summary.json and a 3–5 line receipt, exit 0', () => {
    const dir = path.join(tempDir('dry'), 'nested');
    const res = runCli(['--dry-run', '--out-dir', dir, '--timeout-ms', '600000']);
    assert.equal(res.status, 0, res.stderr);
    const summary = JSON.parse(fs.readFileSync(path.join(dir, 'summary.json'), 'utf8'));
    assert.equal(summary.mode, 'dry-run');
    assert.equal(summary.platform, process.platform);
    assert.equal(summary.timeoutMs, 180_000);
    assert.equal(summary.timeoutClamped, true);
    assert.equal(summary.maxTimeoutMs, 180_000);
    assert.ok(summary.checkpointCount <= 15);
    const dryIds = summary.checkpoints.map((c) => c.id);
    for (const id of ['neural-tts-bridge', 'three-breaths-bridge']) {
      assert.ok(dryIds.includes(id), id);
      const c = summary.checkpoints.find((x) => x.id === id);
      assert.equal(c.status, 'planned');
      assert.equal(c.detail, null);
      assert.equal(typeof c.title, 'string');
      assert.equal(c.group, 'desktop');
    }
    assert.equal(summary.checkpointCounts.planned, summary.checkpointCount);
    assert.equal(summary.checkpointCount, summary.checkpoints.length);
    assert.ok(summary.screenshotBudget >= 4 && summary.screenshotBudget <= 6);
    assert.equal(summary.screenshots.length, summary.screenshotBudget);
    assert.deepEqual(summary.consoleErrors, []);
    assert.deepEqual(summary.pageErrors, []);
    assert.equal(summary.silentDownloadGuard.silentDownloadTriggered, false);
    assert.ok(summary.silentDownloadGuard.forbiddenClickTestIds.includes('local-model-download-start'));
    assert.equal(summary.cleanup.ok, true);
    assert.deepEqual(summary.cleanup.lingeringChildren, []);
    assert.deepEqual(summary.cleanup.trackedChildren, []);
    assert.ok(!Number.isNaN(Date.parse(summary.generatedAt)));
    const lines = res.stdout.trim().split('\n');
    assert.ok(lines.length >= 3 && lines.length <= 5, `receipt lines=${lines.length}`);
    assert.match(lines[0], /dry-run/);
  });

  it('live mode on non-macOS exits cleanly with a message and spawns nothing', () => {
    if (process.platform === 'darwin') return;
    const dir = tempDir('linux-live');
    const res = runCli(['--out-dir', dir]);
    assert.equal(res.status, 0, res.stderr);
    const summary = JSON.parse(fs.readFileSync(path.join(dir, 'summary.json'), 'utf8'));
    assert.equal(summary.mode, 'skipped-non-macos');
    assert.match(summary.exitReason, /requires macOS/);
    assert.deepEqual(summary.cleanup.trackedChildren, []);
  });
});

describe('first-pack electron acceptance probe · cleanup registry', () => {
  it('runs hooks in finally even when the probe body throws', async () => {
    const registry = createCleanupRegistry({ graceMs: 500 });
    let hookRan = false;
    registry.registerHook(() => {
      hookRan = true;
    }, 'hook');
    let threw = false;
    try {
      throw new Error('probe body failed');
    } catch {
      threw = true;
    } finally {
      const result = await registry.cleanup('finally');
      assert.equal(result.ok, true);
    }
    assert.equal(threw, true);
    assert.equal(hookRan, true);
  });

  it('records hook errors without throwing and stays idempotent', async () => {
    const registry = createCleanupRegistry({ graceMs: 200 });
    let calls = 0;
    registry.registerHook(() => {
      calls += 1;
      throw new Error('hook boom');
    });
    const first = await registry.cleanup();
    const second = await registry.cleanup();
    assert.equal(calls, 1);
    assert.equal(first.ok, false);
    assert.match(first.errors[0], /hook boom/);
    assert.equal(second, first);
  });

  it('handles already-exited children and missing pids safely', async () => {
    const registry = createCleanupRegistry({ graceMs: 200 });
    const done = spawn(process.execPath, ['-e', 'process.exit(0)'], { stdio: 'ignore' });
    await new Promise((r) => done.on('exit', r));
    registry.registerChild(done, 'exited');
    registry.registerChild(null, 'null');
    registry.registerChild({ pid: undefined }, 'no-pid');
    registry.registerChild({ pid: 2 ** 22 + 12345 }, 'bogus');
    const result = await registry.cleanup();
    assert.equal(result.ok, true);
    assert.deepEqual(result.lingeringChildren, []);
  });

  it('terminates only its own registered child (SIGTERM, then SIGKILL if it ignores SIGTERM)', async () => {
    const registry = createCleanupRegistry({ graceMs: 300 });
    const stubborn = spawn(process.execPath, ['-e', "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)"], {
      stdio: 'ignore',
      detached: true
    });
    const bystander = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
    try {
      await new Promise((r) => setTimeout(r, 300));
      registry.registerChild(stubborn, 'stubborn', { detached: true });
      assert.equal(alive(stubborn.pid), true);
      const result = await registry.cleanup();
      assert.equal(result.ok, true);
      assert.equal(alive(stubborn.pid), false);
      assert.equal(alive(bystander.pid), true);
    } finally {
      try {
        bystander.kill('SIGKILL');
      } catch {
        /* ignore */
      }
      try {
        process.kill(-stubborn.pid, 'SIGKILL');
      } catch {
        /* ignore */
      }
    }
  });
});

describe('first-pack electron acceptance probe · summary', () => {
  it('builds the summary structure and accounts for console/page errors', () => {
    const summary = buildSummary({
      mode: 'live',
      platform: 'darwin',
      consoleErrors: ['a', 'b'],
      pageErrors: ['c'],
      checkpoints: [
        { id: 'x', status: 'pass' },
        { id: 'y', status: 'fail' },
        { id: 'z', status: 'warn' }
      ],
      silentDownloadTriggered: false
    });
    assert.equal(summary.mode, 'live');
    assert.equal(summary.checkpointCount, 3);
    assert.deepEqual(summary.checkpointCounts, { pass: 1, fail: 1, warn: 1, skip: 0, planned: 0, 'not-run': 0 });
    assert.equal(summary.errorCount, 3);
    assert.equal(summary.maxTimeoutMs, 180_000);
    assert.equal(summary.silentDownloadGuard.silentDownloadTriggered, false);
    const receipt = formatReceipt(summary, '/tmp/x/summary.json').split('\n');
    assert.ok(receipt.length >= 3 && receipt.length <= 5);
  });

  it('runProbe returns 2 for invalid args', async () => {
    const errs = [];
    const code = await runProbe(['--timeout-ms', 'nope'], { stderr: (s) => errs.push(s), stdout: () => {} });
    assert.equal(code, 2);
    assert.match(errs.join(''), /timeout-ms/);
  });
});
