/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unit tests for scripts/check-bundle-prepush.mjs.
 * The repo gates themselves are not spawned here; the runner is injected.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PKG_ROOT,
  buildSteps,
  formatSummary,
  missingFiles,
  parseArgs,
  runSteps
} from './check-bundle-prepush.mjs';

const SCRIPT = fileURLToPath(new URL('./check-bundle-prepush.mjs', import.meta.url));

describe('check-bundle-prepush', () => {
  it('lists the curated gates and every referenced file exists on disk', () => {
    const steps = buildSteps();
    assert.deepEqual(
      steps.map((s) => s.id),
      [
        'check:test-weakening',
        'docs:check',
        'tasks:check',
        'audit:b1-architecture-gate',
        'check:z-index',
        'test:jaCopyGuards',
        'test:samatiaUserFacingResidualScan',
        'test:glassGrowthOverlayCardRegistry'
      ]
    );
    assert.deepEqual(missingFiles(steps), []);
    for (const s of steps) for (const f of s.files) assert.ok(existsSync(join(PKG_ROOT, f)), f);
    const weakening = steps[0];
    assert.deepEqual(weakening.args, ['scripts/check-test-weakening.mjs']);
  });

  it('reports missing gate files', () => {
    const steps = buildSteps();
    const missing = missingFiles(steps, PKG_ROOT, (p) => !p.endsWith('docs-check.js'));
    assert.deepEqual(missing, ['docs:check: scripts/docs-check.js']);
  });

  it('parses --base and forwards it only to test-weakening', () => {
    assert.equal(parseArgs([]).base, undefined);
    assert.equal(parseArgs(['--base', 'origin/develop']).base, 'origin/develop');
    assert.equal(parseArgs(['--base=abc123']).base, 'abc123');
    assert.throws(() => parseArgs(['--base']), /requires/);
    assert.throws(() => parseArgs(['--nope']), /unknown/);
    const steps = buildSteps({ base: 'origin/develop' });
    assert.deepEqual(steps[0].args, ['scripts/check-test-weakening.mjs', '--base', 'origin/develop']);
    for (const s of steps.slice(1)) assert.ok(!s.args.includes('--base'), s.id);
  });

  it('aggregates pass/fail and keeps running after a failure', () => {
    const calls = [];
    const spawn = (cmd, args) => {
      calls.push(args.join(' '));
      return args.includes('scripts/docs-check.js')
        ? { status: 1, stdout: 'docs broken', stderr: '' }
        : { status: 0, stdout: '', stderr: '' };
    };
    const summary = runSteps(buildSteps(), { spawn, log: () => {} });
    assert.equal(calls.length, 8);
    assert.deepEqual(summary.failed.map((f) => f.id), ['docs:check']);
    assert.match(formatSummary(summary), /FAILED/);
    assert.match(formatSummary(summary), /docs:check \(exit 1\)/);
    assert.match(formatSummary(summary), /docs broken/);
  });

  it('treats spawn errors as failures and summarizes all-pass', () => {
    const err = runSteps(buildSteps().slice(0, 1), {
      spawn: () => ({ status: null, error: new Error('boom') }),
      log: () => {}
    });
    assert.equal(err.failed.length, 1);
    const ok = runSteps(buildSteps(), { spawn: () => ({ status: 0 }), log: () => {} });
    assert.equal(ok.failed.length, 0);
    assert.match(formatSummary(ok), /OK — 8\/8 checks passed/);
  });

  it('CLI exits non-zero on bad args and zero on --help without running gates', () => {
    const bad = spawnSync(process.execPath, [SCRIPT, '--nope'], { encoding: 'utf8' });
    assert.equal(bad.status, 2);
    const help = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8' });
    assert.equal(help.status, 0);
    assert.match(help.stdout, /--base/);
  });
});
