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
 *   npm run check:bundle-prepush -- --max-idle-branches 8
 *   npm run check:bundle-prepush -- --tmp-shots-dir /some/dir
 *
 * '--base <ref>' is forwarded to check-test-weakening only. With no args the
 * weakening check uses its own default (origin/develop...HEAD).
 *
 * The first gate, 'check:idle-local-branch-cap', is pure local (no network, no
 * 'gh'): it counts local branches other than 'develop', 'main' and any branch
 * checked out by a worktree, and fails when that idle count exceeds the cap
 * (default 5). Override with '--max-idle-branches <N>' or the env var
 * 'BUNDLE_PREPUSH_MAX_IDLE_BRANCHES' (CLI wins). Internally the gate re-invokes
 * this script with '--idle-branch-cap', which runs only that check.
 *
 * The last gate, 'check:tmp-shots-clean', is pure local: it scans each task
 * subdirectory of '/workspace/_tmp-shots/' (override with '--tmp-shots-dir <dir>'
 * or env 'BUNDLE_PREPUSH_TMP_SHOTS_DIR', CLI wins) and fails when any task
 * subdirectory holds more than 2 images (.png/.jpg/.jpeg/.webp, nested files
 * included). A missing directory passes. Internally re-invoked with
 * '--tmp-shots-clean'.
 *
 * 'tasks:check' (assemble-tasks.js) already runs the task-fragment guard, and
 * 'assemble-tasks.js --guard' runs that same guard alone, so it is not repeated.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const PKG_ROOT = join(__dirname, '..');

export const DEFAULT_MAX_IDLE_BRANCHES = 5;
export const IDLE_BRANCH_CAP_ENV = 'BUNDLE_PREPUSH_MAX_IDLE_BRANCHES';
export const IDLE_BRANCH_CLEANUP_HINT =
  '请先按 GitHub 已合入 PR 分支名执行 git branch -D 清理后再出包';
const PROTECTED_BRANCHES = new Set(['develop', 'main']);

export const DEFAULT_TMP_SHOTS_DIR = '/workspace/_tmp-shots';
export const TMP_SHOTS_DIR_ENV = 'BUNDLE_PREPUSH_TMP_SHOTS_DIR';
export const MAX_TMP_SHOTS_PER_TASK = 2;
export const TMP_SHOTS_CLEANUP_HINT = '请先清理多余临时截图，每个任务目录仅保留 1–2 张代表图';
const IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;

export function parseArgs(argv) {
  const out = {
    base: undefined,
    maxIdleBranches: undefined,
    tmpShotsDir: undefined,
    idleOnly: false,
    tmpShotsOnly: false,
    help: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      out.help = true;
    } else if (a === '--idle-branch-cap') {
      out.idleOnly = true;
    } else if (a === '--tmp-shots-clean') {
      out.tmpShotsOnly = true;
    } else if (a === '--base') {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) throw new Error('--base requires a git ref');
      out.base = v;
      i += 1;
    } else if (a.startsWith('--base=')) {
      const v = a.slice('--base='.length);
      if (!v) throw new Error('--base requires a git ref');
      out.base = v;
    } else if (a === '--max-idle-branches') {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith('--')) throw new Error('--max-idle-branches requires a non-negative integer');
      out.maxIdleBranches = parseIdleBranchCap(v, '--max-idle-branches');
      i += 1;
    } else if (a.startsWith('--max-idle-branches=')) {
      out.maxIdleBranches = parseIdleBranchCap(a.slice('--max-idle-branches='.length), '--max-idle-branches');
    } else if (a === '--tmp-shots-dir') {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) throw new Error('--tmp-shots-dir requires a directory');
      out.tmpShotsDir = v;
      i += 1;
    } else if (a.startsWith('--tmp-shots-dir=')) {
      const v = a.slice('--tmp-shots-dir='.length);
      if (!v) throw new Error('--tmp-shots-dir requires a directory');
      out.tmpShotsDir = v;
    } else {
      throw new Error('unknown argument: ' + a);
    }
  }
  return out;
}

/** Parse a cap: must be a non-negative integer written in decimal digits. */
export function parseIdleBranchCap(value, source = 'cap') {
  const v = String(value ?? '').trim();
  if (!/^\d+$/.test(v)) throw new Error(source + ' must be a non-negative integer, got "' + value + '"');
  const n = Number(v);
  if (!Number.isSafeInteger(n)) throw new Error(source + ' is too large: "' + value + '"');
  return n;
}

/** CLI value > env var > default 5. Throws on an invalid env value. */
export function resolveIdleBranchCap({ cliCap, env = process.env } = {}) {
  if (cliCap !== undefined) return cliCap;
  const raw = env[IDLE_BRANCH_CAP_ENV];
  if (raw !== undefined && String(raw).trim() !== '') return parseIdleBranchCap(raw, IDLE_BRANCH_CAP_ENV);
  return DEFAULT_MAX_IDLE_BRANCHES;
}

/** CLI dir > env dir > default /workspace/_tmp-shots. */
export function resolveTmpShotsDir({ cliDir, env = process.env } = {}) {
  if (cliDir !== undefined && String(cliDir).trim() !== '') return String(cliDir);
  const raw = env[TMP_SHOTS_DIR_ENV];
  if (raw !== undefined && String(raw).trim() !== '') return String(raw).trim();
  return DEFAULT_TMP_SHOTS_DIR;
}

/** Branch short names currently checked out by any worktree (porcelain output). */
export function parseWorktreeBranches(porcelain) {
  const out = new Set();
  for (const line of String(porcelain || '').split('\n')) {
    const m = /^branch refs\/heads\/(.+)$/.exec(line.trim());
    if (m) out.add(m[1]);
  }
  return out;
}

/** Local branches minus develop/main minus branches checked out in any worktree. */
export function computeIdleBranches(localBranches, worktreeBranches) {
  return localBranches.filter((b) => b && !PROTECTED_BRANCHES.has(b) && !worktreeBranches.has(b));
}

function defaultGit(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: process.env });
  if (r.error) return { ok: false, stdout: '', stderr: r.error.message };
  return { ok: r.status === 0, stdout: r.stdout || '', stderr: r.stderr || '' };
}

/**
 * Pure-local idle local branch cap check. 'git' is injectable for unit tests.
 * Returns { ok, code, idle, cap, message }.
 */
export function checkIdleLocalBranches({ cap = DEFAULT_MAX_IDLE_BRANCHES, cwd = process.cwd(), git = defaultGit } = {}) {
  const refs = git(['for-each-ref', '--format=%(refname:short)', 'refs/heads/'], cwd);
  if (!refs.ok) {
    return { ok: false, code: 1, idle: [], cap, message: '[idle-local-branch-cap] git for-each-ref failed: ' + refs.stderr.trim() };
  }
  const wt = git(['worktree', 'list', '--porcelain'], cwd);
  if (!wt.ok) {
    return { ok: false, code: 1, idle: [], cap, message: '[idle-local-branch-cap] git worktree list failed: ' + wt.stderr.trim() };
  }
  const local = refs.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
  const active = parseWorktreeBranches(wt.stdout);
  const idle = computeIdleBranches(local, active);
  if (idle.length > cap) {
    const lines = [
      '[idle-local-branch-cap] FAIL — idle local branches ' + idle.length + ' > cap ' + cap,
      ...idle.map((b) => '  - ' + b),
      IDLE_BRANCH_CLEANUP_HINT
    ];
    return { ok: false, code: 1, idle, cap, message: lines.join('\n') };
  }
  return {
    ok: true,
    code: 0,
    idle,
    cap,
    message: '[idle-local-branch-cap] OK — idle local branches ' + idle.length + ' <= cap ' + cap
  };
}

export function isShotImage(name) {
  return IMAGE_EXT_RE.test(String(name));
}

/** Count image files under dir, recursively. Unreadable entries are skipped. */
export function countImagesRecursive(dir, fs = { readdirSync, statSync }) {
  let n = 0;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const e of entries) {
    const p = join(dir, e.name);
    let isDir = e.isDirectory();
    let isFile = e.isFile();
    if (e.isSymbolicLink()) {
      try {
        const st = fs.statSync(p);
        isDir = st.isDirectory();
        isFile = st.isFile();
      } catch {
        continue;
      }
    }
    if (isDir) n += countImagesRecursive(p, fs);
    else if (isFile && isShotImage(e.name)) n += 1;
  }
  return n;
}

/**
 * Pure-local screenshot residue check.
 * Each immediate subdirectory of 'dir' is one task. Images lying directly in
 * 'dir' are counted as the task '(root)'. Returns { ok, code, offenders, message }.
 */
export function checkTmpShotsClean({ dir = DEFAULT_TMP_SHOTS_DIR, max = MAX_TMP_SHOTS_PER_TASK } = {}) {
  if (!existsSync(dir)) {
    return { ok: true, code: 0, offenders: [], message: '[tmp-shots-clean] OK — ' + dir + ' does not exist' };
  }
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return { ok: false, code: 1, offenders: [], message: '[tmp-shots-clean] cannot read ' + dir + ': ' + e.message };
  }
  const counts = [];
  let rootImages = 0;
  for (const e of entries) {
    const p = join(dir, e.name);
    let isDir = e.isDirectory();
    let isFile = e.isFile();
    if (e.isSymbolicLink()) {
      try {
        const st = statSync(p);
        isDir = st.isDirectory();
        isFile = st.isFile();
      } catch {
        continue;
      }
    }
    if (isDir) counts.push({ name: e.name, count: countImagesRecursive(p) });
    else if (isFile && isShotImage(e.name)) rootImages += 1;
  }
  if (rootImages > 0) counts.push({ name: '(root)', count: rootImages });
  counts.sort((a, b) => a.name.localeCompare(b.name));
  const offenders = counts.filter((c) => c.count > max);
  if (offenders.length) {
    const lines = [
      '[tmp-shots-clean] FAIL — ' + offenders.length + ' task dir(s) under ' + dir + ' hold more than ' + max + ' images',
      ...offenders.map((o) => '  - ' + o.name + ': ' + o.count + ' images'),
      TMP_SHOTS_CLEANUP_HINT
    ];
    return { ok: false, code: 1, offenders, message: lines.join('\n') };
  }
  return {
    ok: true,
    code: 0,
    offenders: [],
    message: '[tmp-shots-clean] OK — ' + counts.length + ' task dir(s) under ' + dir + ', each <= ' + max + ' images'
  };
}

/** Ordered list of lightweight gates. 'files' are checked for existence on disk. */
export function buildSteps({ base, maxIdleBranches, tmpShotsDir } = {}) {
  const idleArgs = ['scripts/check-bundle-prepush.mjs', '--idle-branch-cap'];
  if (maxIdleBranches !== undefined) idleArgs.push('--max-idle-branches', String(maxIdleBranches));
  const shotsArgs = ['scripts/check-bundle-prepush.mjs', '--tmp-shots-clean'];
  if (tmpShotsDir !== undefined) shotsArgs.push('--tmp-shots-dir', String(tmpShotsDir));
  const weakeningArgs = ['scripts/check-test-weakening.mjs'];
  if (base) weakeningArgs.push('--base', base);
  return [
    {
      id: 'check:idle-local-branch-cap',
      command: process.execPath,
      args: idleArgs,
      files: ['scripts/check-bundle-prepush.mjs']
    },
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
    },
    {
      id: 'check:tmp-shots-clean',
      command: process.execPath,
      args: shotsArgs,
      files: ['scripts/check-bundle-prepush.mjs']
    }
  ];
}

export function missingFiles(steps, root = PKG_ROOT, exists = existsSync) {
  const missing = [];
  for (const s of steps) for (const f of s.files || []) if (!exists(join(root, f))) missing.push(s.id + ': ' + f);
  return missing;
}

function tail(text, lines = 25) {
  const all = String(text || '').trimEnd().split('\n');
  return all.slice(-lines).join('\n');
}

/**
 * Run steps serially. 'spawn' is injectable for unit tests.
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
    results.push({ id: step.id, ok, code, ms, output: ok ? '' : tail((r.stdout || '') + '\n' + (r.stderr || '') + (r.error ? '\n' + r.error.message : '')) });
    log((ok ? 'PASS' : 'FAIL') + '  ' + step.id + '  (' + (ms / 1000).toFixed(1) + 's)' + (ok ? '' : '  exit ' + code));
  }
  const failed = results.filter((x) => !x.ok);
  return { results, failed, totalMs: now() - t0 };
}

export function formatSummary({ results, failed, totalMs }) {
  const secs = (totalMs / 1000).toFixed(1);
  if (failed.length === 0) {
    return '[check:bundle-prepush] OK — ' + results.length + '/' + results.length + ' checks passed in ' + secs + 's';
  }
  const lines = ['[check:bundle-prepush] FAILED — ' + failed.length + '/' + results.length + ' checks failed in ' + secs + 's:'];
  for (const f of failed) {
    lines.push('  - ' + f.id + ' (exit ' + f.code + ')');
    if (f.output) lines.push(f.output.split('\n').map((l) => '      ' + l).join('\n'));
  }
  return lines.join('\n');
}

function reportSingle(res) {
  if (res.ok) {
    console.log(res.message);
    return 0;
  }
  console.error(res.message);
  return res.code;
}

export function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
    opts.cap = resolveIdleBranchCap({ cliCap: opts.maxIdleBranches });
    opts.shotsDir = resolveTmpShotsDir({ cliDir: opts.tmpShotsDir });
  } catch (e) {
    console.error('[check:bundle-prepush] ' + e.message);
    return 2;
  }
  if (opts.help) {
    console.log(
      'usage: node scripts/check-bundle-prepush.mjs [--base <ref>] [--max-idle-branches <N>] [--tmp-shots-dir <dir>]\n' +
        '  idle branch cap default ' + DEFAULT_MAX_IDLE_BRANCHES + '; env ' + IDLE_BRANCH_CAP_ENV + ' also overrides it\n' +
        '  tmp shots dir default ' + DEFAULT_TMP_SHOTS_DIR + '; env ' + TMP_SHOTS_DIR_ENV + ' also overrides it'
    );
    return 0;
  }
  if (opts.idleOnly) return reportSingle(checkIdleLocalBranches({ cap: opts.cap }));
  if (opts.tmpShotsOnly) return reportSingle(checkTmpShotsClean({ dir: opts.shotsDir }));
  const steps = buildSteps({ base: opts.base, maxIdleBranches: opts.maxIdleBranches, tmpShotsDir: opts.tmpShotsDir });
  const missing = missingFiles(steps);
  if (missing.length) {
    console.error('[check:bundle-prepush] missing gate files:\n  ' + missing.join('\n  '));
    return 1;
  }
  console.log('[check:bundle-prepush] running ' + steps.length + ' lightweight gates' + (opts.base ? ' (test-weakening --base ' + opts.base + ')' : ''));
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
