/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Local AI runtime / IPC boundary resilience: pending requests settle on dispose,
// SIGTERM -> SIGKILL escalation, stdin-closed writes settle instead of hanging or
// rejecting, raw OS errors / paths never reach renderer-facing status or reasons,
// and disk-space checks degrade gently on null options.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  COMPANION_DISPOSE_SIGKILL_GRACE_MS,
  CompanionL1Runtime,
  toCompanionPublicErrorCode
} from './l1Runtime.js';
import { applyCompanionEvent, createCompanionStatus } from './l1Status.js';
import {
  assertDownloadDiskSpace,
  checkDownloadDiskSpace,
  computeRequiredDownloadBytes,
  probeAvailableDiskBytes
} from './l0DiskSpace.js';

const RAW_OS_ERROR =
  "ENOENT: no such file or directory, open '/Users/me/Library/Application Support/Samatia/models/x.gguf'";

function tmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

/** Executable fake "node" that runs the given ESM source instead of l1Child.js. */
function fakeNode(source) {
  const dir = tmpDir('ft-l1ipc-fake-');
  const mod = path.join(dir, 'fake-child.mjs');
  fs.writeFileSync(mod, source);
  const sh = path.join(dir, 'fake-node.sh');
  fs.writeFileSync(sh, '#!/bin/sh\nexec "' + process.execPath + '" "' + mod + '"\n');
  fs.chmodSync(sh, 0o755);
  return sh;
}

function makeRuntime(fakeNodePath) {
  return new CompanionL1Runtime({
    userDataDir: tmpDir('ft-l1ipc-ud-'),
    getWebContents: () => null,
    totalMemBytes: 64 * 1024 ** 3,
    env: { ...process.env, FT_COMPANION_L1_NODE: fakeNodePath }
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(predicate, timeoutMs = 5000, intervalMs = 20) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await sleep(intervalMs);
  }
  return Boolean(predicate());
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function outcome(promise, ms) {
  return Promise.race([
    promise.then(
      (v) => ({ kind: 'settled', value: v }),
      (e) => ({ kind: 'rejected', error: e })
    ),
    sleep(ms).then(() => ({ kind: 'hung' }))
  ]);
}

const READY_THEN_IGNORE_COMMANDS =
  "process.stdin.resume();\n" +
  "process.stdout.write(JSON.stringify({ event: 'ready' }) + '\\n');\n" +
  "setInterval(() => {}, 1000);\n";

describe('local AI runtime · dispose settles pending requests and kills the child', () => {
  it('settles a pending unload on dispose and escalates to SIGKILL when SIGTERM is ignored', async () => {
    const rt = makeRuntime(
      fakeNode(READY_THEN_IGNORE_COMMANDS + "process.on('SIGTERM', () => {});\n")
    );
    rt._spawnIfNeeded();
    const pid = rt.child.pid;
    try {
      assert.ok(await waitFor(() => rt.status.phase === 'ready'));
      const unload = rt.unload();
      await sleep(100);
      await rt.dispose();
      const res = await outcome(unload, 2000);
      assert.equal(res.kind, 'settled', 'unload must settle when dispose kills the child');
      assert.equal(rt.child, null);
      assert.ok(
        await waitFor(() => !isAlive(pid), COMPANION_DISPOSE_SIGKILL_GRACE_MS + 3000),
        'child ignoring SIGTERM must be SIGKILLed after the grace period'
      );
      await rt.dispose();
    } finally {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }
  });

  it('settles pending generate / classify waiters on dispose without unhandled rejection', async () => {
    const unhandled = [];
    const onUnhandled = (err) => unhandled.push(err);
    process.on('unhandledRejection', onUnhandled);
    const rt = makeRuntime(fakeNode(READY_THEN_IGNORE_COMMANDS));
    rt._spawnIfNeeded();
    const pid = rt.child.pid;
    try {
      assert.ok(await waitFor(() => rt.status.phase === 'ready'));
      const gen = rt.generate({ text: 'hello there friend', locale: 'en' });
      await waitFor(() => rt._generateWaiters.size > 0, 3000);
      await rt.dispose();
      const res = await outcome(gen, 3000);
      assert.notEqual(res.kind, 'hung');
      assert.notEqual(res.kind, 'rejected');
      assert.equal(rt._generateWaiters.size, 0);
      await sleep(50);
      assert.deepEqual(unhandled, []);
    } finally {
      process.off('unhandledRejection', onUnhandled);
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }
  });
});

describe('local AI runtime · stdin closed while child still alive', () => {
  async function withClosedStdin(fn) {
    const rt = makeRuntime(fakeNode(READY_THEN_IGNORE_COMMANDS));
    rt._spawnIfNeeded();
    const pid = rt.child.pid;
    try {
      assert.ok(await waitFor(() => rt.status.phase === 'ready'));
      rt.child.stdin.destroy();
      await sleep(50);
      await fn(rt);
    } finally {
      await rt.dispose();
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }
  }

  it('unload settles instead of hanging or rejecting', async () => {
    await withClosedStdin(async (rt) => {
      const res = await outcome(rt.unload(), 2000);
      assert.equal(res.kind, 'settled');
      assert.equal(res.value.ok, true);
      assert.equal(rt._unloadedWaiters.length, 0);
    });
  });

  it('generate and classifyReadTool resolve with a product code instead of rejecting', async () => {
    await withClosedStdin(async (rt) => {
      const gen = await outcome(rt.generate({ text: 'hello there friend', locale: 'en' }), 3000);
      assert.notEqual(gen.kind, 'rejected', 'generate must not reject companion_child_unavailable');
      assert.notEqual(gen.kind, 'hung');
      const cls = await outcome(
        rt.classifyReadTool({ prompt: 'classify', userText: 'hi', locale: 'en' }),
        3000
      );
      assert.notEqual(cls.kind, 'rejected');
      assert.notEqual(cls.kind, 'hung');
      assert.equal(rt._generateWaiters.size, 0);
      assert.equal(rt._classifyWaiters.size, 0);
    });
  });
});

describe('local AI runtime · renderer-facing errors are product codes', () => {
  it('toCompanionPublicErrorCode keeps snake_case codes and collapses raw errors', () => {
    assert.equal(toCompanionPublicErrorCode('native_llama_unavailable'), 'native_llama_unavailable');
    assert.equal(toCompanionPublicErrorCode('companion_child_exited'), 'companion_child_exited');
    assert.equal(toCompanionPublicErrorCode(RAW_OS_ERROR), 'companion_error');
    assert.equal(toCompanionPublicErrorCode('EACCES: permission denied'), 'companion_error');
    assert.equal(toCompanionPublicErrorCode('/Users/me/model.gguf'), 'companion_error');
    assert.equal(toCompanionPublicErrorCode('Error: boom\\n    at foo (/x/y.js:1:1)'), 'companion_error');
    assert.equal(toCompanionPublicErrorCode(undefined, 'embed_failed'), 'embed_failed');
    assert.equal(toCompanionPublicErrorCode({ a: 1 }), 'companion_error');
  });

  it('snapshot and status pushes hide raw child error text but keep product codes', async () => {
    const pushed = [];
    const rt = makeRuntime(
      fakeNode(
        "process.stdin.resume();\n" +
          'process.stdout.write(JSON.stringify({ event: \'error\', message: ' +
          JSON.stringify(RAW_OS_ERROR) +
          " }) + '\\n');\n" +
          "setTimeout(() => process.exit(1), 300);\n"
      )
    );
    rt.getWebContents = () => ({ send: (_ch, payload) => pushed.push(payload) });
    rt._spawnIfNeeded();
    assert.ok(await waitFor(() => rt.status.phase === 'error'));
    const snap = rt.snapshot();
    assert.equal(snap.phase, 'error');
    assert.equal(snap.error, 'companion_error');
    assert.ok(pushed.length > 0);
    for (const p of pushed) {
      assert.doesNotMatch(JSON.stringify(p), /ENOENT|Users/);
    }

    const rt2 = makeRuntime(
      fakeNode(
        "process.stdin.resume();\n" +
          "process.stdout.write(JSON.stringify({ event: 'error', message: 'native_llama_unavailable' }) + '\\n');\n" +
          "setTimeout(() => process.exit(1), 300);\n"
      )
    );
    rt2._spawnIfNeeded();
    assert.ok(await waitFor(() => rt2.status.phase === 'error'));
    assert.equal(rt2.snapshot().error, 'native_llama_unavailable');
  });

  it('classifyReadTool reason does not leak raw child error text', async () => {
    const rt = makeRuntime(
      fakeNode(
        "process.stdin.setEncoding('utf8');\n" +
          "let b = '';\n" +
          "process.stdin.on('data', (c) => {\n" +
          "  b += c;\n" +
          "  let i;\n" +
          "  while ((i = b.indexOf('\\n')) >= 0) {\n" +
          "    const l = b.slice(0, i);\n" +
          "    b = b.slice(i + 1);\n" +
          "    if (l === 'ensure') process.stdout.write(JSON.stringify({ event: 'ready' }) + '\\n');\n" +
          "    else if (l.startsWith('classify-read-tool ')) {\n" +
          "      const p = JSON.parse(l.slice(19));\n" +
          "      process.stdout.write(JSON.stringify({ event: 'classify_error', id: p.id, message: " +
          JSON.stringify(RAW_OS_ERROR) +
          " }) + '\\n');\n" +
          "    }\n" +
          "  }\n" +
          "});\n"
      )
    );
    try {
      const res = await rt.classifyReadTool({ prompt: 'classify this', userText: 'hi', locale: 'en' });
      assert.equal(res.ok, false);
      assert.equal(res.reason, 'companion_error');
    } finally {
      await rt.dispose();
    }
  });

  it('l1Status reducer contract is unchanged (raw message still stringified internally)', () => {
    const st = applyCompanionEvent(createCompanionStatus(), { event: 'error', message: 42 });
    assert.equal(st.error, '42');
  });
});

describe('l0DiskSpace · null / invalid boundary inputs degrade gently', () => {
  it('null options fall back to defaults instead of throwing', async () => {
    assert.equal(typeof computeRequiredDownloadBytes(null), 'number');
    assert.doesNotThrow(() => probeAvailableDiskBytes('/tmp', null));
    const res = await checkDownloadDiskSpace('/tmp/ft-does-not-exist/model.gguf', null);
    assert.equal(typeof res.ok, 'boolean');
    await assert.doesNotReject(() => assertDownloadDiskSpace('/tmp/ft-does-not-exist/model.gguf', null));
  });

  it('statfs failure and non-existent paths return a skipped ok result', async () => {
    const res = await checkDownloadDiskSpace('/nonexistent/ft/dir/model.gguf', {
      statfsSync: () => {
        const err = new Error('EACCES: permission denied');
        err.code = 'EACCES';
        throw err;
      }
    });
    assert.equal(res.ok, true);
    assert.equal(res.skipped, true);
    assert.equal(res.availableBytes, null);
    assert.equal(probeAvailableDiskBytes(null), probeAvailableDiskBytes('.'));
  });
});
