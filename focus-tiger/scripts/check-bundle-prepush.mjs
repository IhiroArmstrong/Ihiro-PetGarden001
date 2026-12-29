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
 * included). It also fails when that directory holds more than 30 task
 * subdirectories or more than 60 images in total. A missing directory passes.
 * Internally re-invoked with '--tmp-shots-clean'.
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
export const MAX_TOTAL_SUBDIRS = 30;
export const MAX_TOTAL_IMAGES = 60;
export const TMP_SHOTS_TOTAL_CLEANUP_HINT = '请先清理已合入任务的旧截图目录（合入即清）';
export const TMP_SHOTS_CLEANUP_HINT = '请先清理多余临时截图，每个任务目录仅保留 1–2 张代表图';
export const TMP_SHOTS_PLACEMENT_HINT =
  '临时截图请统一放到 /workspace/_tmp-shots/<task>/，并在出包前清理';
export const DEFAULT_SHOTS_WORKSPACE_ROOT = '/workspace';

const IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;

export const DEFAULT_DIST_SCAN_ROOT = '/workspace';
export const DIST_SCAN_ROOT_ENV = 'BUNDLE_PREPUSH_DIST_SCAN_ROOT';
export const DIST_CLEANUP_HINT = '请先删除残留的 dist/ 目录后再出包';

export function parseArgs(argv) {
  const out = {
    base: undefined,
    maxIdleBranches: undefined,
    tmpShotsDir: undefined,
    distRoot: undefined,
    cwd: undefined,
    distScanRoot: undefined,
    idleOnly: false,
    tmpShotsOnly: false,
    distOnly: false,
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
    } else if (a === '--dist-clean') {
      out.distOnly = true;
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
    } else if (['--dist-root', '--cwd', '--dist-scan-root'].includes(a)) {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) throw new Error(a + ' requires a directory');
      if (a === '--dist-root') out.distRoot = v;
      else if (a === '--cwd') out.cwd = v;
      else out.distScanRoot = v;
      i += 1;
    } else if (a.startsWith('--dist-root=') || a.startsWith('--cwd=') || a.startsWith('--dist-scan-root=')) {
      const flag = a.slice(0, a.indexOf('='));
      const v = a.slice(flag.length + 1);
      if (!v) throw new Error(flag + ' requires a directory');
      if (flag === '--dist-root') out.distRoot = v;
      else if (flag === '--cwd') out.cwd = v;
      else out.distScanRoot = v;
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

/** Absolute worktree paths from git worktree list --porcelain (worktree <path> lines). */
export function parseWorktreePaths(porcelain) {
  const out = [];
  for (const line of String(porcelain || '').split('\n')) {
    if (!line.startsWith('worktree ')) continue;
    let wt = line.slice('worktree '.length).trim();
    if (wt.startsWith('"') && wt.endsWith('"')) {
      try {
        wt = JSON.parse(wt);
      } catch {
        wt = wt.slice(1, -1);
      }
    }
    if (wt) out.push(wt);
  }
  return out;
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

/** CLI dir > env dir > default /workspace. */
export function resolveDistScanRoot({ cliDir, env = process.env } = {}) {
  if (cliDir !== undefined && String(cliDir).trim() !== '') return String(cliDir);
  const raw = env[DIST_SCAN_ROOT_ENV];
  if (raw !== undefined && String(raw).trim() !== '') return String(raw).trim();
  return DEFAULT_DIST_SCAN_ROOT;
}

/**
 * The focus-tiger directory whose 'dist' is checked.
 * '--dist-root' wins; otherwise '--cwd' (a repo root containing focus-tiger/, or
 * the focus-tiger directory itself); otherwise the script's own focus-tiger root.
 */
export function resolveDistPackageRoot({ distRoot, cwd, scriptRoot = PKG_ROOT } = {}) {
  if (distRoot !== undefined && String(distRoot).trim() !== '') return resolve(String(distRoot));
  if (cwd !== undefined && String(cwd).trim() !== '') {
    const base = resolve(String(cwd));
    const nested = join(base, 'focus-tiger');
    try {
      if (statSync(nested).isDirectory()) return nested;
    } catch {
      /* not a repo root */
    }
    return base;
  }
  return scriptRoot;
}

function pathExists(p) {
  try {
    statSync(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Pure-local dist residue check.
 * Default: enumerate every worktree from git worktree list --porcelain
 * (including /tmp/wt-* and the main repo) and flag <worktree>/focus-tiger/dist
 * and <worktree>/dist.
 * When scanRootExplicit is true (--dist-scan-root or BUNDLE_PREPUSH_DIST_SCAN_ROOT),
 * keep the legacy scan of <scanRoot>/wt-<name>/focus-tiger/dist so isolated tests stay stable.
 * Also always checks <packageRoot>/dist.
 * Returns { ok, code, offenders, message }.
 */
export function checkDistClean({
  packageRoot = PKG_ROOT,
  scanRoot = DEFAULT_DIST_SCAN_ROOT,
  scanRootExplicit = false,
  listWorktrees
} = {}) {
  const offenders = [];
  const own = join(resolve(packageRoot), 'dist');
  if (pathExists(own)) offenders.push(own);
  let scanned = 0;
  let scanNote = '';
  let mode = 'worktrees';

  const addDist = (d) => {
    if (pathExists(d) && !offenders.includes(d)) offenders.push(d);
  };

  if (scanRootExplicit) {
    mode = 'scan-root';
    if (!existsSync(scanRoot)) {
      scanNote = '; scan root ' + scanRoot + ' does not exist, scan skipped';
    } else {
      let entries = [];
      try {
        entries = readdirSync(scanRoot, { withFileTypes: true });
      } catch (e) {
        return { ok: false, code: 1, offenders, message: '[dist-clean] cannot read scan root ' + scanRoot + ': ' + e.message };
      }
      for (const e of entries) {
        if (!e.name.startsWith('wt-')) continue;
        const wt = join(scanRoot, e.name);
        let isDir = e.isDirectory();
        if (e.isSymbolicLink()) {
          try {
            isDir = statSync(wt).isDirectory();
          } catch {
            continue;
          }
        }
        if (!isDir) continue;
        scanned += 1;
        addDist(join(wt, 'focus-tiger', 'dist'));
      }
    }
  } else {
    let paths;
    try {
      paths = typeof listWorktrees === 'function' ? listWorktrees() : listGitWorktreePaths(packageRoot);
    } catch (e) {
      return { ok: false, code: 1, offenders, message: '[dist-clean] git worktree list failed: ' + e.message };
    }
    for (const wt of paths) {
      scanned += 1;
      addDist(join(wt, 'focus-tiger', 'dist'));
      addDist(join(wt, 'dist'));
    }
  }

  if (offenders.length) {
    const lines = [
      '[dist-clean] FAIL — ' + offenders.length + ' residual dist/ director' + (offenders.length === 1 ? 'y' : 'ies') + ':',
      ...offenders.map((o) => '  - ' + o),
      DIST_CLEANUP_HINT
    ];
    return { ok: false, code: 1, offenders, message: lines.join('\n') };
  }
  const scope =
    mode === 'scan-root'
      ? scanned + ' wt-* dir(s) under ' + scanRoot + ' scanned' + scanNote
      : scanned + ' git worktree(s) scanned';
  return {
    ok: true,
    code: 0,
    offenders: [],
    message: '[dist-clean] OK — no residual dist/ (' + own + ' absent; ' + scope + ')'
  };
}

export function listGitWorktreePaths(cwd = PKG_ROOT) {
  const r = spawnSync('git', ['worktree', 'list', '--porcelain'], { cwd, encoding: 'utf8' });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || 'git worktree list failed').trim());
  return parseWorktreePaths(r.stdout);
}

export function distScanRootIsExplicit({ cliDir, env = process.env } = {}) {
  if (cliDir !== undefined && String(cliDir).trim() !== '') return true;
  const raw = env[DIST_SCAN_ROOT_ENV];
  return raw !== undefined && String(raw).trim() !== '';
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
export function checkTmpShotsClean({
  dir = DEFAULT_TMP_SHOTS_DIR,
  max = MAX_TMP_SHOTS_PER_TASK,
  checkTotals = true
} = {}) {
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
  // Immediate subdirectories are tasks; nested directories belong to their task.
  const totalSubdirs = counts.length;
  const totalImages = counts.reduce((sum, c) => sum + c.count, 0) + rootImages;
  const totalLines = [];
  if (checkTotals) {
    if (totalSubdirs > MAX_TOTAL_SUBDIRS) {
      totalLines.push(
        '[tmp-shots-clean] FAIL — ' + dir + ' has ' + totalSubdirs + ' task subdirectories in total (limit ' + MAX_TOTAL_SUBDIRS + ')'
      );
    }
    if (totalImages > MAX_TOTAL_IMAGES) {
      totalLines.push(
        '[tmp-shots-clean] FAIL — ' + dir + ' has ' + totalImages + ' images in total (limit ' + MAX_TOTAL_IMAGES + ')'
      );
    }
    if (totalLines.length) totalLines.push(TMP_SHOTS_TOTAL_CLEANUP_HINT);
  }
  if (rootImages > 0) counts.push({ name: '(root)', count: rootImages });
  counts.sort((a, b) => a.name.localeCompare(b.name));
  const offenders = counts.filter((c) => c.count > max);
  if (offenders.length) {
    const lines = [
      '[tmp-shots-clean] FAIL — ' + offenders.length + ' task dir(s) under ' + dir + ' hold more than ' + max + ' images',
      ...offenders.map((o) => '  - ' + o.name + ': ' + o.count + ' images'),
      TMP_SHOTS_CLEANUP_HINT,
      ...totalLines
    ];
    return {
      ok: false,
      code: 1,
      offenders,
      message: lines.join('\n'),
      ...(totalLines.length ? { totalMessage: totalLines.join('\n') } : {})
    };
  }
  if (totalLines.length) {
    const message = totalLines.join('\n');
    return { ok: false, code: 1, offenders: [], message, totalMessage: message };
  }
  return {
    ok: true,
    code: 0,
    offenders: [],
    message: '[tmp-shots-clean] OK — ' + counts.length + ' task dir(s) under ' + dir + ', each <= ' + max + ' images'
  };
}


function isDirEntry(e, p) {
  let isDir = e.isDirectory();
  if (e.isSymbolicLink()) {
    try {
      isDir = statSync(p).isDirectory();
    } catch {
      return false;
    }
  }
  return isDir;
}

/** review-shots plus every *-shots directory under docs-backfill-* (missing roots are omitted later). */
export function listExtraShotScanDirs(workspaceRoot = DEFAULT_SHOTS_WORKSPACE_ROOT) {
  const dirs = [join(workspaceRoot, 'review-shots')];
  let entries = [];
  try {
    entries = readdirSync(workspaceRoot, { withFileTypes: true });
  } catch {
    return dirs;
  }
  const backfills = [];
  for (const e of entries) {
    if (!e.name.startsWith('docs-backfill-')) continue;
    const p = join(workspaceRoot, e.name);
    if (isDirEntry(e, p)) backfills.push(p);
  }
  backfills.sort();
  const found = [];
  const walk = (dir) => {
    let kids;
    try {
      kids = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of kids) {
      const p = join(dir, e.name);
      if (!isDirEntry(e, p)) continue;
      if (e.name.endsWith('-shots')) {
        found.push(p);
        continue;
      }
      walk(p);
    }
  };
  for (const b of backfills) walk(b);
  found.sort();
  return dirs.concat(found);
}

export function tmpShotsDirIsExplicit({ cliDir, env = process.env } = {}) {
  if (cliDir !== undefined && String(cliDir).trim() !== '') return true;
  const raw = env[TMP_SHOTS_DIR_ENV];
  return raw !== undefined && String(raw).trim() !== '';
}

/**
 * Default screenshot gate: /workspace/_tmp-shots plus review-shots and
 * docs-backfill-*-shots. A missing directory is clean.
 * When the caller overrides --tmp-shots-dir / BUNDLE_PREPUSH_TMP_SHOTS_DIR,
 * only that directory is scanned (isolated tests).
 */
export function checkExpandedTmpShotsClean({
  workspaceRoot = DEFAULT_SHOTS_WORKSPACE_ROOT,
  max = MAX_TMP_SHOTS_PER_TASK,
  onlyDir
} = {}) {
  if (onlyDir !== undefined) return checkTmpShotsClean({ dir: onlyDir, max });
  const roots = [join(workspaceRoot, '_tmp-shots'), ...listExtraShotScanDirs(workspaceRoot)];
  const offenders = [];
  const notes = [];
  const totalFailures = [];
  for (let i = 0; i < roots.length; i += 1) {
    const dir = roots[i];
    // roots[0] is _tmp-shots; extra review roots keep only the per-task limit.
    const res = checkTmpShotsClean({ dir, max, checkTotals: i === 0 });
    if (!res.ok) {
      if (res.totalMessage) totalFailures.push(res.totalMessage);
      for (const o of res.offenders) offenders.push({ dir, name: o.name, count: o.count });
      if (!res.offenders.length && !res.totalMessage) {
        if (totalFailures.length) {
          return { ...res, message: [...totalFailures, res.message].join('\n') };
        }
        return res;
      }
    } else {
      notes.push(res.message);
    }
  }
  if (offenders.length) {
    const lines = [
      '[tmp-shots-clean] FAIL — ' + offenders.length + ' task dir(s) hold more than ' + max + ' images',
      ...offenders.map((o) => '  - ' + join(o.dir, o.name === '(root)' ? '' : o.name) + ': ' + o.count + ' images'),
      TMP_SHOTS_CLEANUP_HINT,
      TMP_SHOTS_PLACEMENT_HINT,
      ...totalFailures
    ];
    return { ok: false, code: 1, offenders, message: lines.join('\n') };
  }
  if (totalFailures.length) {
    return { ok: false, code: 1, offenders: [], message: totalFailures.join('\n') };
  }
  return {
    ok: true,
    code: 0,
    offenders: [],
    message: '[tmp-shots-clean] OK — scanned ' + roots.length + ' shots root(s) under ' + workspaceRoot + ', each task <= ' + max + ' images'
  };
}

/** Ordered list of lightweight gates. 'files' are checked for existence on disk. */
export function buildSteps({ base, maxIdleBranches, tmpShotsDir, distRoot, cwd, distScanRoot } = {}) {
  const idleArgs = ['scripts/check-bundle-prepush.mjs', '--idle-branch-cap'];
  if (maxIdleBranches !== undefined) idleArgs.push('--max-idle-branches', String(maxIdleBranches));
  const shotsArgs = ['scripts/check-bundle-prepush.mjs', '--tmp-shots-clean'];
  if (tmpShotsDir !== undefined) shotsArgs.push('--tmp-shots-dir', String(tmpShotsDir));
  const distArgs = ['scripts/check-bundle-prepush.mjs', '--dist-clean'];
  if (distRoot !== undefined) distArgs.push('--dist-root', String(distRoot));
  if (cwd !== undefined) distArgs.push('--cwd', String(cwd));
  if (distScanRoot !== undefined) distArgs.push('--dist-scan-root', String(distScanRoot));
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
    },
    {
      id: 'check:dist-clean',
      command: process.execPath,
      args: distArgs,
      files: ['scripts/check-bundle-prepush.mjs']
    },
    {
      id: 'check:locale-slices',
      command: process.execPath,
      args: ['scripts/check-locale-slices.js'],
      files: ['scripts/check-locale-slices.js'],
      env: base ? { LOCALE_GUARD_BASE: String(base) } : undefined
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
    const r = spawn(step.command, step.args, { cwd: root, encoding: 'utf8', env: step.env ? { ...process.env, ...step.env } : process.env });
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
        '                                  [--dist-root <dir>] [--cwd <dir>] [--dist-scan-root <dir>]\n' +
        '  idle branch cap default ' + DEFAULT_MAX_IDLE_BRANCHES + '; env ' + IDLE_BRANCH_CAP_ENV + ' also overrides it\n' +
        '  tmp shots dir default ' + DEFAULT_TMP_SHOTS_DIR + '; env ' + TMP_SHOTS_DIR_ENV + ' also overrides it'
    );
    return 0;
  }
  if (opts.idleOnly) return reportSingle(checkIdleLocalBranches({ cap: opts.cap }));
  if (opts.tmpShotsOnly) {
    if (tmpShotsDirIsExplicit({ cliDir: opts.tmpShotsDir })) {
      return reportSingle(checkTmpShotsClean({ dir: opts.shotsDir }));
    }
    return reportSingle(checkExpandedTmpShotsClean());
  }
  if (opts.distOnly) {
    const scanRoot = resolveDistScanRoot({ cliDir: opts.distScanRoot });
    return reportSingle(
      checkDistClean({
        packageRoot: resolveDistPackageRoot({ distRoot: opts.distRoot, cwd: opts.cwd }),
        scanRoot,
        scanRootExplicit: distScanRootIsExplicit({ cliDir: opts.distScanRoot })
      })
    );
  }
  const steps = buildSteps({
    base: opts.base,
    maxIdleBranches: opts.maxIdleBranches,
    tmpShotsDir: opts.tmpShotsDir,
    distRoot: opts.distRoot,
    cwd: opts.cwd,
    distScanRoot: opts.distScanRoot
  });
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
