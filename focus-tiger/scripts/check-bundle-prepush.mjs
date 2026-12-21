#!/usr/bin/env node
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Bundle pre-push gate: run the lightweight repo-level PR gates serially,
 * without Playwright or a browser, before exporting a .bundle.
 *
 *   npm run check:bundle-prepush
 *   npm run check:bundle-prepush -- --base origin/develop
 *
 * `--base <ref>` is forwarded to check-test-weakening only. With no args the
 * weakening check uses its own default (origin/develop...HEAD).
 *
 * `tasks:check` (assemble-tasks.js) already runs the task-fragment guard, and
 * `assemble-tasks.js --guard` runs that same guard alone, so it is not repeated.
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const PKG_ROOT = join(__dirname, '..');

export function parseArgs(argv) {
  const out = { base: undefined, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      out.help = true;
    } else if (a === '--base') {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) throw new Error('--base requires a git ref');
      out.base = v;
      i += 1;
    } else if (a.startsWith('--base=')) {
      const v = a.slice('--base='.length);
      if (!v) throw new Error('--base requires a git ref');
      out.base = v;
    } else {
      throw new Error(`unknown argument: ${a}`);
    }
  }
  return out;
}

/** Ordered list of lightweight gates. `files` are checked for existence on disk. */
export function buildSteps({ base } = {}) {
  const weakeningArgs = ['scripts/check-test-weakening.mjs'];
  if (base) weakeningArgs.push('--base', base);
  return [
    {
      id: 'check:test-weakening',
      command: process.execPath,
      args: weakeningArgs,
      files: ['scripts/check-test-weakening.mjs']
    },
    { id: 'docs:check', command: process.execPath, args: ['scripts/docs-check.js'], files: ['scripts/docs-check.js'] },
    {
      id: 'tasks:check',
      command: process.execPath,
      args: ['scripts/assemble-tasks.js'],
      files: ['scripts/assemble-tasks.js']
    },
    {
      id: 'audit:b1-architecture-gate',
      command: process.execPath,
      args: ['scripts/audit-b1-architecture-gate.js'],
      files: ['scripts/audit-b1-architecture-gate.js']
    },
    {
      id: 'check:z-index',
      command: process.execPath,
      args: ['scripts/z-index-registry-check.js'],
      files: ['scripts/z-index-registry-check.js']
    },
    {
      id: 'test:jaCopyGuards',
      command: process.execPath,
      args: ['--test', 'src/locales/jaCopyGuards.test.js'],
      files: ['src/locales/jaCopyGuards.test.js']
    },
    {
      id: 'test:samatiaUserFacingResidualScan',
      command: process.execPath,
      args: ['--test', 'src/core/samatiaUserFacingResidualScan.test.js'],
      files: ['src/core/samatiaUserFacingResidualScan.test.js']
    },
    {
      id: 'test:glassGrowthOverlayCardRegistry',
      command: process.execPath,
      args: ['--test', 'src/core/glassGrowthOverlayCardRegistry.test.js'],
      files: ['src/core/glassGrowthOverlayCardRegistry.test.js']
    }
  ];
}

export function missingFiles(steps, root = PKG_ROOT, exists = existsSync) {
  const missing = [];
  for (const s of steps) for (const f of s.files || []) if (!exists(join(root, f))) missing.push(`${s.id}: ${f}`);
  return missing;
}

function tail(text, lines = 25) {
  const all = String(text || '').trimEnd().split('\n');
  return all.slice(-lines).join('\n');
}

/**
 * Run steps serially. `spawn` is injectable for unit tests.
 * Returns { results, failed, totalMs }.
 */
export function runSteps(steps, { root = PKG_ROOT, spawn = spawnSync, log = console.log, now = () => Date.now() } = {}) {
  const results = [];
  const t0 = now();
  for (const step of steps) {
    const s0 = now();
    const r = spawn(step.command, step.args, { cwd: root, encoding: 'utf8', env: process.env });
    const ms = now() - s0;
    const code = r.error ? 1 : r.status == null ? 1 : r.status;
    const ok = code === 0;
    results.push({ id: step.id, ok, code, ms, output: ok ? '' : tail(`${r.stdout || ''}\n${r.stderr || ''}${r.error ? '\n' + r.error.message : ''}`) });
    log(`${ok ? 'PASS' : 'FAIL'}  ${step.id}  (${(ms / 1000).toFixed(1)}s)${ok ? '' : `  exit ${code}`}`);
  }
  const failed = results.filter((x) => !x.ok);
  return { results, failed, totalMs: now() - t0 };
}

export function formatSummary({ results, failed, totalMs }) {
  const secs = (totalMs / 1000).toFixed(1);
  if (failed.length === 0) {
    return `[check:bundle-prepush] OK — ${results.length}/${results.length} checks passed in ${secs}s`;
  }
  const lines = [`[check:bundle-prepush] FAILED — ${failed.length}/${results.length} checks failed in ${secs}s:`];
  for (const f of failed) {
    lines.push(`  - ${f.id} (exit ${f.code})`);
    if (f.output) lines.push(f.output.split('\n').map((l) => `      ${l}`).join('\n'));
  }
  return lines.join('\n');
}

export function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    console.error(`[check:bundle-prepush] ${e.message}`);
    return 2;
  }
  if (opts.help) {
    console.log('usage: node scripts/check-bundle-prepush.mjs [--base <ref>]');
    return 0;
  }
  const steps = buildSteps({ base: opts.base });
  const missing = missingFiles(steps);
  if (missing.length) {
    console.error(`[check:bundle-prepush] missing gate files:\n  ${missing.join('\n  ')}`);
    return 1;
  }
  console.log(`[check:bundle-prepush] running ${steps.length} lightweight gates${opts.base ? ` (test-weakening --base ${opts.base})` : ''}`);
  const summary = runSteps(steps);
  const text = formatSummary(summary);
  if (summary.failed.length) {
    console.error(text);
    return 1;
  }
  console.log(text);
  return 0;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exit(main());
