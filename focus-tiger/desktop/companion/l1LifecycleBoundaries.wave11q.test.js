/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-Q regression tests: L1 runtime / L1 child / spike-17 probe lifecycle boundaries.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CompanionL1Runtime } from './l1Runtime.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const runtimeUrl = pathToFileURL(path.join(here, 'l1Runtime.js')).href;

function tmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

/** Write an executable fake "node" that runs the given ESM source instead of l1Child.js. */
function fakeNode(source) {
  const dir = tmpDir('ft-w11q-fake-');
  const mod = path.join(dir, 'fake-child.mjs');
  fs.writeFileSync(mod, source);
  const sh = path.join(dir, 'fake-node.sh');
  fs.writeFileSync(sh, '#!/bin/sh\nexec "' + process.execPath + '" "' + mod + '"\n');
  fs.chmodSync(sh, 0o755);
  return sh;
}

function makeRuntime(fakeNodePath) {
  return new CompanionL1Runtime({
    userDataDir: tmpDir('ft-w11q-ud-'),
    getWebContents: () => null,
    totalMemBytes: 64 * 1024 ** 3,
    env: { ...process.env, FT_COMPANION_L1_NODE: fakeNodePath }
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Poll until predicate holds or deadline expires (avoids brittle fixed sleeps under concurrent test load). */
async function waitFor(predicate, timeoutMs = 5000, intervalMs = 20) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await sleep(intervalMs);
  }
  return Boolean(predicate());
}

describe('Wave 11-Q L1 runtime lifecycle boundaries', () => {
  it('does not crash the main process when the child node binary cannot be spawned', () => {
    const script = [
      "import { CompanionL1Runtime } from " + JSON.stringify(runtimeUrl) + ";",
      "const rt = new CompanionL1Runtime({ userDataDir: " + JSON.stringify(tmpDir('ft-w11q-ud-')) + ", getWebContents: () => null, totalMemBytes: 64 * 1024 ** 3, env: { ...process.env, FT_COMPANION_L1_NODE: '/nonexistent/ft-w11q-node' } });",
      "rt._spawnIfNeeded();",
      "setTimeout(() => { console.log('alive', rt.child === null); }, 400);"
    ].join('\n');
    const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
      timeout: 10_000
    });
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /alive true/);
  });

  it('applies a final NDJSON line that has no trailing newline before the child exits', async () => {
    const fake = fakeNode(
      "import fs from 'node:fs';\n" +
        "fs.writeSync(1, JSON.stringify({ event: 'status', phase: 'loading' }) + '\\n');\n" +
        "fs.writeSync(1, JSON.stringify({ event: 'ready' }));\n" +
        "process.exit(0);\n"
    );
    const rt = makeRuntime(fake);
    const seen = [];
    const orig = rt._apply.bind(rt);
    rt._apply = (ev) => {
      seen.push(ev.event);
      orig(ev);
    };
    rt._spawnIfNeeded();
    await waitFor(() => rt.child === null, 5000);
    assert.ok(seen.includes('ready'), 'tail line without newline should be applied, saw: ' + seen.join(','));
    assert.equal(rt.child, null);
  });

  it('does not crash when writing to a child that closed its stdin but is still alive', async () => {
    const fake = fakeNode("process.stdin.destroy();\nsetTimeout(() => process.exit(0), 1500);\n");
    const rt = makeRuntime(fake);
    rt._spawnIfNeeded();
    await sleep(400);
    assert.doesNotThrow(() => {
      try {
        rt._write('ensure');
      } catch (err) {
        assert.equal(err.message, 'companion_child_unavailable');
      }
    });
    await sleep(300);
    await rt.dispose();
  });

  it('ignores NDJSON array lines instead of treating them as events', async () => {
    const fake = fakeNode(
      "process.stdout.write('[{\"event\":\"ready\"}]\\n');\n" +
        "process.stdout.write('null\\n');\n" +
        "setTimeout(() => process.exit(0), 300);\n"
    );
    const rt = makeRuntime(fake);
    const seen = [];
    const orig = rt._apply.bind(rt);
    rt._apply = (ev) => {
      seen.push(ev);
      orig(ev);
    };
    rt._spawnIfNeeded();
    await waitFor(() => rt.child === null, 5000);
    assert.ok(!seen.some((ev) => Array.isArray(ev)), 'array line must not reach reducer');
  });


  it('keeps idle status when an idle child exits, and settles pending unload waiters', async () => {
    const fake = fakeNode(
      "process.stdout.write(JSON.stringify({ event: 'status', phase: 'idle', message: 'l1_child_ready' }) + '\\n');\n" +
        "setTimeout(() => process.exit(0), 200);\n"
    );
    const rt = makeRuntime(fake);
    rt._spawnIfNeeded();
    await waitFor(() => rt.child === null, 5000);
    assert.equal(rt.status.phase, 'idle');
    assert.equal(rt.child, null);

    const fake2 = fakeNode(
      "process.stdin.resume();\n" +
        "process.stdin.on('data', () => process.exit(1));\n" +
        "process.stdout.write(JSON.stringify({ event: 'ready' }) + '\\n');\n" +
        "setTimeout(() => process.exit(1), 5000);\n"
    );
    const rt2 = makeRuntime(fake2);
    rt2._spawnIfNeeded();
    await waitFor(() => rt2.status.phase === 'ready', 5000);
    assert.equal(rt2.status.phase, 'ready');
    const unloaded = await Promise.race([rt2.unload(), sleep(3000).then(() => 'hung')]);
    assert.notEqual(unloaded, 'hung', 'unload must settle when the child exits without answering');
    await rt2.dispose();
  });
});

describe('Wave 11-Q L1 child pipe boundaries', () => {
  it('survives the parent destroying the child stdout pipe (no unhandled EPIPE)', async () => {
    const modelDir = tmpDir('ft-w11q-model-');
    const child = spawn(process.execPath, [path.join(here, 'l1Child.js')], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, FT_COMPANION_L1_MODEL_DIR: modelDir }
    });
    let stderr = '';
    child.stderr.on('data', (d) => {
      stderr += String(d);
    });
    child.stdin.on('error', () => {});
    const exited = new Promise((resolve) => child.once('exit', (code, sig) => resolve({ code, sig })));
    await new Promise((resolve) => child.stdout.once('data', resolve));
    child.stdout.destroy();
    child.stdin.write('generate not-json\n');
    child.stdin.write('quit\n');
    const result = await Promise.race([exited, sleep(4000).then(() => null)]);
    if (!result) child.kill('SIGKILL');
    assert.ok(result, 'child should exit after quit');
    assert.doesNotMatch(stderr, /EPIPE/);
    assert.equal(result.code, 0);
  });
});

describe('Wave 11-Q spike-17 probe dispose timer', () => {
  it('clears the 8s dispose timeout so the probe process can exit promptly', () => {
    const src = fs.readFileSync(path.join(here, 'l0Spike17Probe.js'), 'utf8');
    const match = src.match(/async function disposeQuietly[\s\S]*?\n}\n/);
    assert.ok(match, 'disposeQuietly found');
    const script =
      match[0] +
      "\nconst t0 = Date.now();\n" +
      "await disposeQuietly({ dispose: async () => {} }, null, 8000);\n" +
      "process.on('exit', () => process.stderr.write('exitAfterMs=' + (Date.now() - t0)));\n";
    const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
      timeout: 15_000
    });
    assert.equal(res.status, 0, res.stderr);
    const m = res.stderr.match(/exitAfterMs=(\d+)/);
    assert.ok(m, res.stderr);
    assert.ok(Number(m[1]) < 3000, 'process lingered ' + m[1] + 'ms');
  });
});
