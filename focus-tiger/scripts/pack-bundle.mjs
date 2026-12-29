#!/usr/bin/env node
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unified bundle packing entry and bundle directory verifier.
 *
 *   npm run bundle:pack -- [--base <ref>] [--out-dir <dir>] [--max-bundle-mb <N>]
 *                          [--max-idle-branches <N>] [--tmp-shots-dir <dir>] [--slug <name>]
 *   npm run bundle:verify -- [<dir>]
 *
 * Pack (strict order):
 *   1. run scripts/check-bundle-prepush.mjs; on failure exit non-zero and write nothing.
 *   2. zero-conflict pre-check against every other *.bundle in --out-dir.
 *   3. git bundle create <base>..<branch>, git bundle verify; if the bundle is
 *      larger than --max-bundle-mb and has more than one commit, delete it and fail.
 *   4. write <slug>.gate.json receipt.
 *
 * Verify dir (--verify-dir [dir], default /workspace/next-batch-bundles):
 *   every *.bundle must pass git bundle verify, have a matching <slug>.gate.json
 *   whose headSha and bundleSha256 match, and no two bundles may share a file.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const PKG_ROOT = join(__dirname, '..');
export const PREPUSH_SCRIPT = join(__dirname, 'check-bundle-prepush.mjs');
export const DEFAULT_OUT_DIR = '/workspace/next-batch-bundles';
export const DEFAULT_BASE = 'origin/develop';
export const DEFAULT_MAX_BUNDLE_MB = 5;

/** Paths whose change makes a bundle a code change that must pass 'npm run test:smoke'. */
export const SMOKE_REQUIRED_PREFIXES = ['focus-tiger/src/', 'focus-tiger/desktop/', 'focus-tiger/cloud/'];
export const SMOKE_CMD_ENV = 'BUNDLE_PACK_SMOKE_CMD';
export const SMOKE_PASS = 'pass';
export const SMOKE_SKIPPED = 'skipped-docs-only';
export const STANDARD_SMOKE_COMMAND = 'npm run test:smoke';
export const SPARSE_ASSET_DIRS = ['sprites', 'audio', 'ui'];
/**
 * spawnSync captures at most 1 MiB of child output by default; 'npm run test:smoke' already
 * prints ~2.1 MiB, so the default trips ENOBUFS and the smoke gate fails spuriously.
 * Every child process started by bundle:pack / bundle:verify gets this 64 MiB buffer.
 */
export const DEFAULT_MAX_BUFFER_BYTES = 64 * 1024 * 1024;
/**
 * Shared screenshot root that check:tmp-shots-clean scans by default. Mirrors
 * DEFAULT_TMP_SHOTS_DIR / TMP_SHOTS_DIR_ENV in check-bundle-prepush.mjs (kept local
 * because isolated tests copy this script next to a stub prepush gate).
 */
export const DEFAULT_TMP_SHOTS_DIR = '/workspace/_tmp-shots';
export const TMP_SHOTS_DIR_ENV = 'BUNDLE_PREPUSH_TMP_SHOTS_DIR';

/**
 * Which directory check:tmp-shots-clean scanned for this pack.
 * Same precedence as the prepush gate: CLI --tmp-shots-dir > env BUNDLE_PREPUSH_TMP_SHOTS_DIR > default.
 * 'overridden' is true whenever the CLI flag or the env var explicitly selected a directory,
 * because an explicit directory skips the default expanded roots even if it names the default path.
 */
export function resolvePackedTmpShotsDir({ cliDir, env = process.env } = {}) {
  let chosen;
  let overridden = false;
  if (cliDir !== undefined && String(cliDir).trim() !== '') {
    chosen = String(cliDir);
    overridden = true;
  } else {
    const raw = env[TMP_SHOTS_DIR_ENV];
    if (raw !== undefined && String(raw).trim() !== '') {
      chosen = String(raw).trim();
      overridden = true;
    } else {
      chosen = DEFAULT_TMP_SHOTS_DIR;
    }
  }
  return { tmpShotsDir: resolve(chosen), tmpShotsDirOverridden: overridden };
}

/** True when any changed path is under focus-tiger/src, focus-tiger/desktop or focus-tiger/cloud. */
export function requiresSmokeCheck(changedFiles) {
  return (changedFiles || []).some((f) => SMOKE_REQUIRED_PREFIXES.some((p) => String(f).startsWith(p)));
}

function lexists(p) {
  try {
    lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

/** The focus-tiger directory of the worktree being packed (repo root or focus-tiger itself). */
export function focusTigerRootOf(cwd) {
  const abs = resolve(cwd);
  if (basename(abs) === 'focus-tiger') return abs;
  if (existsSync(join(abs, 'focus-tiger'))) return join(abs, 'focus-tiger');
  return abs;
}

/** Shared main repository root: parent of the git common dir. */
export function mainRepoRootOf(cwd) {
  const common = resolve(cwd, gitOut(['rev-parse', '--git-common-dir'], cwd));
  return basename(common) === '.git' ? dirname(common) : common;
}

/**
 * Temporarily symlink sparse-excluded public asset dirs (sprites/audio/ui) that are
 * missing from this worktree, borrowing them read-only from the shared main repo.
 * Returns { created, missing, mainRepo }. Caller must call restoreAssetLinks(created) in finally.
 */
export function linkMissingAssetDirs(ftRoot, cwd) {
  const created = [];
  const missing = [];
  // Only a sparse checkout keeps public/ but drops sprites/audio/ui.
  if (!existsSync(join(ftRoot, 'public'))) return { created, missing, mainRepo: undefined };
  const absent = SPARSE_ASSET_DIRS.filter((d) => !lexists(join(ftRoot, 'public', d)));
  if (!absent.length) return { created, missing, mainRepo: undefined };
  let mainRepo;
  try {
    mainRepo = mainRepoRootOf(cwd);
  } catch {
    mainRepo = undefined;
  }
  for (const d of absent) {
    const candidates = mainRepo ? [join(mainRepo, 'focus-tiger', 'public', d), join(mainRepo, 'public', d)] : [];
    const src = candidates.find((c) => existsSync(c) && resolve(c) !== resolve(join(ftRoot, 'public', d)));
    if (!src) {
      missing.push(d);
      continue;
    }
    mkdirSync(join(ftRoot, 'public'), { recursive: true });
    symlinkSync(src, join(ftRoot, 'public', d), 'dir');
    created.push(join(ftRoot, 'public', d));
  }
  return { created, missing, mainRepo };
}

export function restoreAssetLinks(created) {
  for (const p of created || []) {
    try {
      if (lstatSync(p).isSymbolicLink()) unlinkSync(p);
    } catch {
      /* already gone */
    }
  }
}

/**
 * Run the browserless smoke suite for a code-change bundle.
 * 'smokeCmd' (CLI --smoke-cmd) or env BUNDLE_PACK_SMOKE_CMD replaces 'npm run test:smoke'
 * (run through the shell) for isolated tests.
 * Returns { ok, code, smoke, message }.
 */
export function runSmokeGate({ cwd, smokeCmd, env = process.env, log = console.log } = {}) {
  const ftRoot = focusTigerRootOf(cwd);
  let links = { created: [], missing: [] };
  try {
    links = linkMissingAssetDirs(ftRoot, cwd);
    if (links.missing.length) {
      return {
        ok: false,
        code: 1,
        message:
          '[bundle:pack] BLOCKED — sparse worktree is missing focus-tiger/public/{' + links.missing.join(',') +
          '} and the shared main repo' + (links.mainRepo ? ' (' + links.mainRepo + ')' : '') +
          ' does not have them either; cannot run npm run test:smoke. 请先确认主仓 focus-tiger/public 素材存在，或临时软链缺失素材目录后再出包'
      };
    }
    if (links.created.length) log('[bundle:pack] smoke: temporarily linked ' + links.created.length + ' sparse asset dir(s) from the main repo');
    const override = smokeCmd !== undefined && String(smokeCmd).trim() !== '' ? String(smokeCmd) : env[SMOKE_CMD_ENV];
    let r;
    if (override !== undefined && String(override).trim() !== '') {
      log('[bundle:pack] smoke: running override command');
      r = spawnSync(String(override), { cwd: ftRoot, encoding: 'utf8', maxBuffer: DEFAULT_MAX_BUFFER_BYTES, shell: true, env, stdio: ['ignore', 'pipe', 'pipe'] });
    } else {
      log('[bundle:pack] smoke: running npm run test:smoke in ' + ftRoot);
      r = spawnSync('npm', ['run', 'test:smoke'], { cwd: ftRoot, encoding: 'utf8', maxBuffer: DEFAULT_MAX_BUFFER_BYTES, env, stdio: ['ignore', 'pipe', 'pipe'] });
    }
    const code = r.error ? 1 : r.status == null ? 1 : r.status;
    const output = ((r.stdout || '') + '\n' + (r.stderr || '') + (r.error ? '\n' + r.error.message : '')).trimEnd();
    if (code !== 0) {
      const tailLines = output.split('\n').slice(-40).join('\n');
      return { ok: false, code, message: tailLines + '\n[bundle:pack] BLOCKED — npm run test:smoke failed (exit ' + code + '); no .bundle or .gate.json written' };
    }
    const recorded =
      override !== undefined && String(override).trim() !== '' ? String(override) : STANDARD_SMOKE_COMMAND;
    return {
      ok: true,
      code: 0,
      smoke: SMOKE_PASS,
      smokeCommand: recorded,
      message: '[bundle:pack] smoke OK — npm run test:smoke passed'
    };
  } finally {
    restoreAssetLinks(links.created);
  }
}

export function parseArgs(argv) {
  const out = {
    base: DEFAULT_BASE,
    outDir: DEFAULT_OUT_DIR,
    maxBundleMb: DEFAULT_MAX_BUNDLE_MB,
    maxIdleBranches: undefined,
    tmpShotsDir: undefined,
    slug: undefined,
    distScanRoot: undefined,
    smokeCmd: undefined,
    verifyDir: undefined,
    verifyMode: false,
    help: false
  };
  const need = (i, flag) => {
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) throw new Error(flag + ' requires a value');
    return v;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const eq = (flag) => (a.startsWith(flag + '=') ? a.slice(flag.length + 1) : undefined);
    if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--verify-dir') {
      out.verifyMode = true;
      const v = argv[i + 1];
      if (v !== undefined && !v.startsWith('--')) {
        out.verifyDir = v;
        i += 1;
      }
    } else if (eq('--verify-dir') !== undefined) {
      out.verifyMode = true;
      out.verifyDir = eq('--verify-dir');
      if (!out.verifyDir) throw new Error('--verify-dir requires a directory');
    } else if (a === '--base') { out.base = need(i, a); i += 1; }
    else if (eq('--base') !== undefined) { out.base = eq('--base') || (() => { throw new Error('--base requires a value'); })(); }
    else if (a === '--out-dir') { out.outDir = need(i, a); i += 1; }
    else if (eq('--out-dir') !== undefined) { out.outDir = eq('--out-dir'); if (!out.outDir) throw new Error('--out-dir requires a value'); }
    else if (a === '--slug') { out.slug = need(i, a); i += 1; }
    else if (eq('--slug') !== undefined) { out.slug = eq('--slug'); if (!out.slug) throw new Error('--slug requires a value'); }
    else if (a === '--max-idle-branches') { out.maxIdleBranches = need(i, a); i += 1; }
    else if (eq('--max-idle-branches') !== undefined) { out.maxIdleBranches = eq('--max-idle-branches'); }
    else if (a === '--tmp-shots-dir') { out.tmpShotsDir = need(i, a); i += 1; }
    else if (a === '--dist-scan-root') { out.distScanRoot = need(i, a); i += 1; }
    else if (eq('--dist-scan-root') !== undefined) { out.distScanRoot = eq('--dist-scan-root'); if (!out.distScanRoot) throw new Error('--dist-scan-root requires a value'); }
    else if (a === '--smoke-cmd') { out.smokeCmd = need(i, a); i += 1; }
    else if (eq('--smoke-cmd') !== undefined) { out.smokeCmd = eq('--smoke-cmd'); if (!out.smokeCmd) throw new Error('--smoke-cmd requires a value'); }
    else if (eq('--tmp-shots-dir') !== undefined) { out.tmpShotsDir = eq('--tmp-shots-dir'); if (!out.tmpShotsDir) throw new Error('--tmp-shots-dir requires a value'); }
    else if (a === '--max-bundle-mb' || eq('--max-bundle-mb') !== undefined) {
      const v = a === '--max-bundle-mb' ? need(i, a) : eq('--max-bundle-mb');
      if (a === '--max-bundle-mb') i += 1;
      const n = Number(v);
      if (!/^\d+(\.\d+)?$/.test(String(v).trim()) || !Number.isFinite(n) || n <= 0) {
        throw new Error('--max-bundle-mb must be a positive number, got "' + v + '"');
      }
      out.maxBundleMb = n;
    } else throw new Error('unknown argument: ' + a);
  }
  if (out.verifyMode && !out.verifyDir) out.verifyDir = DEFAULT_OUT_DIR;
  if (out.slug !== undefined && !/^[A-Za-z0-9._-]+$/.test(out.slug)) throw new Error('--slug may only contain letters, digits, dot, underscore, dash');
  return out;
}

export function slugForBranch(branch) {
  return String(branch).replace(/\//g, '-');
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: DEFAULT_MAX_BUFFER_BYTES, ...opts });
  return {
    code: r.error ? 1 : r.status == null ? 1 : r.status,
    stdout: r.stdout || '',
    stderr: r.stderr || (r.error ? r.error.message : '')
  };
}

function git(args, cwd) {
  return run('git', args, { cwd });
}

function gitOut(args, cwd) {
  const r = git(args, cwd);
  if (r.code !== 0) throw new Error('git ' + args.join(' ') + ' failed: ' + (r.stderr || r.stdout).trim());
  return r.stdout.trim();
}

export function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/** Parse 'PASS  <id>' / 'FAIL  <id>' lines from check-bundle-prepush output. */
export function parsePrepushResults(text) {
  const passed = [];
  const failed = [];
  for (const line of String(text || '').split('\n')) {
    const m = /^(PASS|FAIL)\s+(\S+)/.exec(line.trim());
    if (!m) continue;
    (m[1] === 'PASS' ? passed : failed).push(m[2]);
  }
  return { passed, failed };
}

export function parseBundleHeads(text) {
  return String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [sha, ref] = l.split(/\s+/);
      return { sha, ref };
    });
}

export function parseBundlePrerequisites(verifyText) {
  const out = new Set();
  const lines = String(verifyText || '').split(/\r\n|\r|\n/);
  const header =
    /^(?:error:\s*)?(?:(?:the\s+|this\s+)?bundle\s+(?:requires|needs|depends\s+on)\b.*:|requires\s+(?:this|these|\d+\s+)?.*:|repository\s+lacks\s+(?:this|these|\d+)\s+prerequisite\s+commits?:|(?:bundle\s+)?prerequisite(?:s|\s+(?:refs|commits))?:)$/i;
  const shaLine = /^((?:[0-9a-f]{64}|[0-9a-f]{40}))(?:\s+.*)?$/i;
  for (let i = 0; i < lines.length; i += 1) {
    if (!header.test(lines[i].trim())) continue;
    for (let j = i + 1; j < lines.length; j += 1) {
      const line = lines[j].trim();
      if (!line) continue;
      const m = shaLine.exec(line);
      if (!m) break;
      out.add(m[1].toLowerCase());
    }
  }
  return [...out];
}

/**
 * Find the changed files of a bundle with multiple prerequisite refs.
 * The receipt's packing base, when consistent with the bundle's boundaries,
 * reproduces the three-dot diff recorded by bundle:pack exactly.
 */
function multiPrerequisiteChangedFiles(bare, headSha, prereqs, baseSha) {
  if (typeof baseSha === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(baseSha)) {
    const bundled = git(['rev-list', headSha, '--not', ...prereqs], bare);
    const fromBase = git(['rev-list', headSha, '--not', baseSha], bare);
    if (bundled.code === 0 && fromBase.code === 0) {
      const a = new Set(bundled.stdout.trim().split('\n').filter(Boolean));
      const b = new Set(fromBase.stdout.trim().split('\n').filter(Boolean));
      if (a.size === b.size && [...a].every((sha) => b.has(sha))) {
        return gitOut(['diff', '--name-only', baseSha + '...' + headSha], bare);
      }
    }
  }

  const isAncestor = (ancestor, descendant) => {
    if (ancestor === descendant) return true;
    const r = git(['merge-base', '--is-ancestor', ancestor, descendant], bare);
    if (r.code !== 0 && r.code !== 1) {
      throw new Error('git merge-base failed: ' + (r.stderr || r.stdout).trim());
    }
    return r.code === 0;
  };

  // The usual case: the feature branch merged an advancing base branch one or
  // more times, so the latest prerequisite contains all earlier prerequisites.
  for (const candidate of prereqs) {
    if (prereqs.every((p) => isAncestor(p, candidate))) {
      return gitOut(['diff', '--name-only', candidate, headSha], bare);
    }
  }

  // Divergent prerequisites: only maximal prerequisites contribute. Compare
  // against their combined tree, writing temporary objects only to the bare repo.
  const maximal = prereqs.filter(
    (p) => !prereqs.some((other) => other !== p && isAncestor(p, other))
  );
  const combineEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: 'bundle-verify',
    GIT_AUTHOR_EMAIL: 'bundle-verify@localhost',
    GIT_COMMITTER_NAME: 'bundle-verify',
    GIT_COMMITTER_EMAIL: 'bundle-verify@localhost',
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'commit.gpgsign',
    GIT_CONFIG_VALUE_0: 'false'
  };
  let combined = maximal[0];
  for (const next of maximal.slice(1)) {
    const merged = git(['merge-tree', '--write-tree', '--no-messages', combined, next], bare);
    if (merged.code !== 0) {
      // Conflicting prerequisites: collect every file touched by bundled commits.
      return bundledCommitChangedFiles(bare, headSha, prereqs);
    }
    const tree = merged.stdout.trim().split('\n')[0];
    const commit = run('git', ['-c', 'commit.gpgsign=false', 'commit-tree', tree, '-p', combined, '-p', next, '-m', 'combined bundle prerequisites'], {
      cwd: bare,
      env: combineEnv
    });
    if (commit.code !== 0) throw new Error('git commit-tree failed: ' + (commit.stderr || commit.stdout).trim());
    combined = commit.stdout.trim();
  }
  return gitOut(['diff', '--name-only', combined, headSha], bare);
}

function bundledCommitChangedFiles(bare, headSha, prereqs) {
  const commits = gitOut(['rev-list', '--parents', '--topo-order', '--reverse', headSha, '--not', ...prereqs], bare)
    .split('\n')
    .filter(Boolean);
  const excluded = new Set(prereqs);
  const files = new Set();
  for (const line of commits) {
    const [commit, ...parents] = line.split(/\s+/);
    if (!parents.length) {
      for (const f of gitOut(['diff-tree', '--root', '--no-commit-id', '--name-only', '-r', commit], bare).split('\n')) {
        if (f) files.add(f);
      }
      continue;
    }
    const parent = parents.find((p) => excluded.has(p)) || parents[0];
    for (const f of gitOut(['diff', '--name-only', parent, commit], bare).split('\n')) {
      if (f) files.add(f);
    }
  }
  return [...files].join('\n');
}

/**
 * Read a bundle's head SHA and changed files without touching the current repo.
 * Uses a throwaway bare repo whose alternates point at repoCwd's object store.
 */
export function inspectBundle(bundlePath, { repoCwd = process.cwd(), baseSha } = {}) {
  const abs = resolve(bundlePath);
  const commonDir = resolve(repoCwd, gitOut(['rev-parse', '--git-common-dir'], repoCwd));
  const tmp = mkdtempSync(join(tmpdir(), 'pack-bundle-inspect-'));
  try {
    const bare = join(tmp, 'b.git');
    const init = git(['init', '-q', '--bare', bare]);
    if (init.code !== 0) throw new Error('git init --bare failed: ' + init.stderr.trim());
    mkdirSync(join(bare, 'objects', 'info'), { recursive: true });
    writeFileSync(join(bare, 'objects', 'info', 'alternates'), join(commonDir, 'objects') + '\n');
    const verify = git(['bundle', 'verify', abs], bare);
    if (verify.code !== 0) throw new Error('git bundle verify failed: ' + (verify.stderr || verify.stdout).trim());
    const heads = parseBundleHeads(git(['bundle', 'list-heads', abs], bare).stdout);
    if (!heads.length) throw new Error('bundle has no heads');
    const unbundle = git(['bundle', 'unbundle', abs], bare);
    if (unbundle.code !== 0) throw new Error('git bundle unbundle failed: ' + (unbundle.stderr || unbundle.stdout).trim());
    const prereqs = parseBundlePrerequisites(verify.stdout + '\n' + verify.stderr);
    const headSha = heads[0].sha;
    let files;
    if (prereqs.length >= 2) {
      files = multiPrerequisiteChangedFiles(bare, headSha, prereqs, baseSha);
    } else if (prereqs.length === 1) {
      files = gitOut(['diff', '--name-only', ...prereqs, headSha], bare);
    } else {
      files = gitOut(['ls-tree', '-r', '--name-only', headSha], bare);
    }
    return {
      headSha,
      ref: heads[0].ref,
      prerequisites: prereqs,
      changedFiles: files.split('\n').map((s) => s.trim()).filter(Boolean).sort()
    };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** Optional packing base recorded in a receipt; later checks still validate the receipt itself. */
function readReceiptBase(gatePath) {
  try {
    const gate = JSON.parse(readFileSync(gatePath, 'utf8'));
    return gate && typeof gate.baseSha === 'string' ? gate.baseSha : undefined;
  } catch {
    return undefined;
  }
}

export function findOverlaps(ownFiles, others) {
  const own = new Set(ownFiles);
  const conflicts = [];
  for (const o of others) {
    const shared = o.changedFiles.filter((f) => own.has(f)).sort();
    if (shared.length) conflicts.push({ bundle: o.bundle, files: shared });
  }
  return conflicts;
}

function listBundles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((n) => n.endsWith('.bundle') && statSync(join(dir, n)).isFile()).sort();
}

export function packBundle(opts, { cwd = process.cwd(), log = console.log, err = console.error, prepushScript = PREPUSH_SCRIPT } = {}) {
  let branch;
  let baseSha;
  let headSha;
  try {
    branch = gitOut(['rev-parse', '--abbrev-ref', 'HEAD'], cwd);
    if (branch === 'HEAD') throw new Error('detached HEAD: check out a branch before packing');
    baseSha = gitOut(['rev-parse', '--verify', opts.base + '^{commit}'], cwd);
    headSha = gitOut(['rev-parse', 'HEAD'], cwd);
  } catch (e) {
    err('[bundle:pack] ' + e.message);
    return 2;
  }
  const slug = opts.slug || slugForBranch(branch);
  const outDir = resolve(opts.outDir);
  const bundlePath = join(outDir, slug + '.bundle');
  const gatePath = join(outDir, slug + '.gate.json');

  // 1. prepush gate
  const prepushArgs = [prepushScript, '--base', opts.base];
  if (opts.maxIdleBranches !== undefined) prepushArgs.push('--max-idle-branches', String(opts.maxIdleBranches));
  if (opts.tmpShotsDir !== undefined) prepushArgs.push('--tmp-shots-dir', String(opts.tmpShotsDir));
  if (opts.distScanRoot !== undefined) prepushArgs.push('--dist-scan-root', String(opts.distScanRoot));
  log('[bundle:pack] step 1/4: check:bundle-prepush');
  const pre = run(process.execPath, prepushArgs, { cwd: PKG_ROOT });
  if (pre.stdout) log(pre.stdout.trimEnd());
  if (pre.stderr) err(pre.stderr.trimEnd());
  const preResults = parsePrepushResults(pre.stdout + '\n' + pre.stderr);
  if (pre.code !== 0) {
    err('[bundle:pack] BLOCKED — check:bundle-prepush failed (exit ' + pre.code + '); no .bundle or .gate.json written');
    return 1;
  }

  // 2. zero-conflict pre-check
  log('[bundle:pack] step 2/4: zero-conflict check against ' + outDir);
  let changedFiles;
  try {
    changedFiles = gitOut(['diff', '--name-only', baseSha + '...' + headSha], cwd).split('\n').map((s) => s.trim()).filter(Boolean).sort();
  } catch (e) {
    err('[bundle:pack] ' + e.message);
    return 1;
  }
  const others = [];
  for (const name of listBundles(outDir)) {
    if (name === slug + '.bundle') continue;
    try {
      const otherGate = readReceiptBase(join(outDir, name.slice(0, -'.bundle'.length) + '.gate.json'));
      const info = inspectBundle(join(outDir, name), { repoCwd: cwd, baseSha: otherGate });
      others.push({ bundle: name, changedFiles: info.changedFiles });
    } catch (e) {
      err('[bundle:pack] BLOCKED — cannot inspect ' + name + ': ' + e.message + '; no .bundle written');
      return 1;
    }
  }
  const conflicts = findOverlaps(changedFiles, others);
  if (conflicts.length) {
    err('[bundle:pack] BLOCKED — file overlap with existing bundle(s) in ' + outDir + ':');
    for (const c of conflicts) {
      err('  - ' + c.bundle);
      for (const f of c.files) err('      ' + f);
    }
    err('[bundle:pack] no .bundle or .gate.json written');
    return 1;
  }
  log('[bundle:pack] zero-conflict OK — compared with ' + others.length + ' other bundle(s), 0 overlapping files');

  // 2b. code-change smoke gate
  let smoke;
  let smokeCommand = null;
  if (requiresSmokeCheck(changedFiles)) {
    log('[bundle:pack] smoke gate: code change under focus-tiger/{src,desktop,cloud}; npm run test:smoke is required');
    const sm = runSmokeGate({ cwd, smokeCmd: opts.smokeCmd, log });
    if (!sm.ok) {
      err(sm.message);
      err('[bundle:pack] no .bundle or .gate.json written');
      return 1;
    }
    log(sm.message);
    smoke = SMOKE_PASS;
    smokeCommand = sm.smokeCommand || STANDARD_SMOKE_COMMAND;
  } else {
    smoke = SMOKE_SKIPPED;
    log('[bundle:pack] smoke gate: no change under focus-tiger/{src,desktop,cloud}; npm run test:smoke skipped (smoke: skipped-docs-only)');
  }

  // 3. create + verify + size/squash check
  log('[bundle:pack] step 3/4: create and verify ' + bundlePath);
  mkdirSync(outDir, { recursive: true });
  const create = git(['bundle', 'create', bundlePath, baseSha + '..' + branch], cwd);
  if (create.code !== 0) {
    err('[bundle:pack] git bundle create failed: ' + (create.stderr || create.stdout).trim());
    if (existsSync(bundlePath)) unlinkSync(bundlePath);
    return 1;
  }
  const verify = git(['bundle', 'verify', bundlePath], cwd);
  if (verify.code !== 0) {
    err('[bundle:pack] git bundle verify failed: ' + (verify.stderr || verify.stdout).trim());
    unlinkSync(bundlePath);
    return 1;
  }
  const bundleBytes = statSync(bundlePath).size;
  const commitCount = Number(gitOut(['rev-list', '--count', baseSha + '..' + headSha], cwd));
  const limitBytes = opts.maxBundleMb * 1024 * 1024;
  if (bundleBytes > limitBytes && commitCount > 1) {
    unlinkSync(bundlePath);
    err(
      '[bundle:pack] BLOCKED — bundle is ' + bundleBytes + ' bytes (> ' + opts.maxBundleMb + ' MB) and has ' + commitCount +
        ' commits; deleted ' + basename(bundlePath) + '. 请先 squash 为单提交再出包'
    );
    return 1;
  }
  log('[bundle:pack] bundle OK — ' + bundleBytes + ' bytes, ' + commitCount + ' commit(s), git bundle verify passed');

  // 4. receipt
  const receipt = {
    branch,
    base: opts.base,
    baseSha,
    headSha,
    bundleSha256: sha256File(bundlePath),
    bundleBytes,
    commitCount,
    changedFiles,
    passedChecks: preResults.passed,
    smoke,
    smokeCommand,
    ...resolvePackedTmpShotsDir({ cliDir: opts.tmpShotsDir }),
    generatedAt: new Date().toISOString()
  };
  writeFileSync(gatePath, JSON.stringify(receipt, null, 2) + '\n');
  log('[bundle:pack] step 4/4: wrote ' + gatePath);
  log('[bundle:pack] OK — ' + slug + '.bundle + ' + slug + '.gate.json');
  return 0;
}

export function verifyDir(dir, { repoCwd = process.cwd(), log = console.log, err = console.error } = {}) {
  const abs = resolve(dir);
  if (!existsSync(abs) || !statSync(abs).isDirectory()) {
    err('[bundle:verify] not a directory: ' + abs);
    return 1;
  }
  const bundles = listBundles(abs);
  const problems = [];
  const infos = [];
  if (!bundles.length) problems.push('no .bundle files in ' + abs);
  for (const name of bundles) {
    const bundlePath = join(abs, name);
    const slug = name.slice(0, -'.bundle'.length);
    const gatePath = join(abs, slug + '.gate.json');
    const verify = git(['bundle', 'verify', bundlePath], repoCwd);
    if (verify.code !== 0) problems.push(name + ': git bundle verify failed: ' + (verify.stderr || verify.stdout).trim().split('\n')[0]);
    let info = null;
    try {
      info = inspectBundle(bundlePath, { repoCwd, baseSha: readReceiptBase(gatePath) });
      infos.push({ bundle: name, changedFiles: info.changedFiles });
    } catch (e) {
      problems.push(name + ': cannot read bundle contents: ' + e.message);
    }
    if (!existsSync(gatePath)) {
      problems.push(name + ': missing receipt ' + slug + '.gate.json');
      continue;
    }
    let gate;
    try {
      gate = JSON.parse(readFileSync(gatePath, 'utf8'));
    } catch (e) {
      problems.push(slug + '.gate.json: invalid JSON: ' + e.message);
      continue;
    }
    const heads = parseBundleHeads(git(['bundle', 'list-heads', bundlePath], repoCwd).stdout).map((h) => h.sha);
    if (!gate.headSha || !heads.includes(gate.headSha)) {
      problems.push(name + ': headSha mismatch — receipt ' + gate.headSha + ', bundle ' + (heads.join(', ') || '(none)'));
    }
    const actualSha = sha256File(bundlePath);
    if (gate.bundleSha256 !== actualSha) {
      problems.push(name + ': bundleSha256 mismatch — receipt ' + gate.bundleSha256 + ', actual ' + actualSha);
    }
    if (gate.smoke !== SMOKE_PASS && gate.smoke !== SMOKE_SKIPPED) {
      problems.push(
        name + ': smoke must be "pass" or "skipped-docs-only", receipt has ' + (gate.smoke === undefined ? '(missing)' : JSON.stringify(gate.smoke))
      );
    } else if (info && requiresSmokeCheck(info.changedFiles) && gate.smoke !== SMOKE_PASS) {
      problems.push(name + ': bundle changes focus-tiger/{src,desktop,cloud} but receipt smoke is "' + gate.smoke + '" (must be "pass")');
    }
    if (gate.smoke === SMOKE_PASS) {
      if (!Object.prototype.hasOwnProperty.call(gate, 'smokeCommand')) {
        log('[bundle:verify] WARNING — ' + name + ': legacy receipt has no smokeCommand; accepted for backward compatibility');
      } else if (gate.smokeCommand !== STANDARD_SMOKE_COMMAND) {
        problems.push(
          name + ': smoke is "pass" but smokeCommand is ' + JSON.stringify(gate.smokeCommand) +
            ' (must be ' + JSON.stringify(STANDARD_SMOKE_COMMAND) + '; --smoke-cmd / BUNDLE_PACK_SMOKE_CMD cannot replace the standard smoke)'
        );
      }
    }
    const hasTmpShotsDir = Object.prototype.hasOwnProperty.call(gate, 'tmpShotsDir');
    const hasTmpShotsOverride = Object.prototype.hasOwnProperty.call(gate, 'tmpShotsDirOverridden');
    if (!hasTmpShotsDir && !hasTmpShotsOverride) {
      log('[bundle:verify] WARNING — ' + name + ': legacy receipt has no tmpShotsDir / tmpShotsDirOverridden; accepted for backward compatibility');
    } else {
      if (gate.tmpShotsDirOverridden === true) {
        problems.push(
          name + ': tmpShotsDirOverridden is true — the screenshot gate scanned ' +
            (typeof gate.tmpShotsDir === 'string' ? JSON.stringify(gate.tmpShotsDir) : '(unrecorded dir)') +
            ' via --tmp-shots-dir / ' + TMP_SHOTS_DIR_ENV + ' instead of the default shared ' + DEFAULT_TMP_SHOTS_DIR +
            '; repack without overriding the tmp shots dir'
        );
      } else if (hasTmpShotsOverride && gate.tmpShotsDirOverridden !== false) {
        problems.push(name + ': tmpShotsDirOverridden must be a boolean, receipt has ' + JSON.stringify(gate.tmpShotsDirOverridden));
      }
      if (hasTmpShotsDir) {
        if (typeof gate.tmpShotsDir !== 'string' || gate.tmpShotsDir.trim() === '') {
          problems.push(name + ': tmpShotsDir must be a non-empty string, receipt has ' + JSON.stringify(gate.tmpShotsDir));
        } else if (resolve(gate.tmpShotsDir) !== resolve(DEFAULT_TMP_SHOTS_DIR) && gate.tmpShotsDirOverridden !== true) {
          problems.push(
            name + ': tmpShotsDir is ' + JSON.stringify(gate.tmpShotsDir) + ' (resolved ' + resolve(gate.tmpShotsDir) +
              '), not the default shared ' + DEFAULT_TMP_SHOTS_DIR
          );
        }
      }
    }
    if (info && Array.isArray(gate.changedFiles)) {
      const a = [...gate.changedFiles].sort().join('\n');
      const b = info.changedFiles.join('\n');
      if (a !== b) problems.push(name + ': changedFiles in receipt do not match the bundle contents');
    }
    log('[bundle:verify] checked ' + name);
  }
  for (let i = 0; i < infos.length; i += 1) {
    for (let j = i + 1; j < infos.length; j += 1) {
      const set = new Set(infos[i].changedFiles);
      const shared = infos[j].changedFiles.filter((f) => set.has(f));
      if (shared.length) {
        problems.push('file overlap between ' + infos[i].bundle + ' and ' + infos[j].bundle + ': ' + shared.join(', '));
      }
    }
  }
  if (problems.length) {
    err('[bundle:verify] REJECTED — ' + problems.length + ' problem(s) in ' + abs + ':');
    for (const p of problems) err('  - ' + p);
    return 1;
  }
  log('[bundle:verify] OK — ' + bundles.length + ' bundle(s) in ' + abs + ' verified, receipts match, pairwise zero file overlap');
  return 0;
}

export function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    console.error('[bundle:pack] ' + e.message);
    return 2;
  }
  if (opts.help) {
    console.log(
      'usage: node scripts/pack-bundle.mjs [--base <ref>] [--out-dir <dir>] [--max-bundle-mb <N>]\n' +
        '                                  [--max-idle-branches <N>] [--tmp-shots-dir <dir>] [--dist-scan-root <dir>]\n' +
        '                                  [--smoke-cmd <cmd>] [--slug <name>]\n' +
        '       node scripts/pack-bundle.mjs --verify-dir [<dir>]'
    );
    return 0;
  }
  if (opts.verifyMode) return verifyDir(opts.verifyDir);
  return packBundle(opts);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exit(main());
