/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave 11-V regression: l0Child.js must not crash with an unhandled EPIPE when the
 * parent closes the child's stdout pipe. Download + inference are stubbed in a
 * temp dir so the real child entry runs without a GGUF or node-llama-cpp.
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));

let dir = '';

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'ft-l0child-wave11v-'));
  copyFileSync(join(here, 'l0Child.js'), join(dir, 'l0Child.js'));
  writeFileSync(
    join(dir, 'l0Config.js'),
    "export const L0_MODEL_FILENAME = 'm.gguf';\nexport const L0_MODEL_SHA256 = 'x';\nexport const L0_MODEL_URLS = ['u'];\n"
  );
  writeFileSync(
    join(dir, 'l0Download.js'),
    'export async function ensureGgufDownloaded(p) { return { path: p, bytes: 1, downloaded: false }; }\n'
  );
  writeFileSync(
    join(dir, 'l0Probe.js'),
    'export async function runL0Inference(opts) { await opts.onHolding(); return { loadError: null }; }\n'
  );
});

after(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

/**
 * @param {{ closeStdoutAfterReady?: boolean, destroyStdinAfterReady?: boolean }} [opts]
 */
function runChild(opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [join(dir, 'l0Child.js')], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, FT_COMPANION_L0_HOLD_MS: '3000' }
    });
    let stdout = '';
    let stderr = '';
    let acted = false;
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      if (acted || !stdout.includes('"ready"')) return;
      acted = true;
      setTimeout(() => {
        if (opts.closeStdoutAfterReady) child.stdout.destroy();
        if (opts.destroyStdinAfterReady) child.stdin.destroy();
        if (!opts.destroyStdinAfterReady && !child.stdin.destroyed) {
          child.stdin.write('go\n');
        }
      }, 100);
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    const guard = setTimeout(() => child.kill('SIGKILL'), 15000);
    child.on('exit', (code, signal) => {
      clearTimeout(guard);
      resolve({ code, signal, stdout, stderr });
    });
  });
}

describe('l0Child lifecycle boundaries (wave 11-V)', () => {
  it('completes the NDJSON protocol and exits 0 when pipes stay open', async () => {
    const r = await runChild();
    assert.equal(r.code, 0, r.stderr);
    const events = r.stdout
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line).event);
    assert.deepEqual(events, ['status', 'downloaded', 'ready', 'done']);
  });

  it('does not crash with unhandled EPIPE when the parent closes stdout after ready', async () => {
    const r = await runChild({ closeStdoutAfterReady: true });
    assert.doesNotMatch(r.stderr, /EPIPE/);
    assert.doesNotMatch(r.stderr, /Unhandled 'error' event/);
    assert.equal(r.signal, null);
    assert.equal(r.code, 0, r.stderr);
  });

  it('survives the parent destroying stdin before go (hold timeout continues)', async () => {
    const r = await runChild({ destroyStdinAfterReady: true });
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stdout, /hold_timeout_continue/);
    assert.match(r.stdout, /"done"/);
  });
});
