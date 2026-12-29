/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unit tests for scripts/check-bundle-prepush.mjs.
 * The repo gates themselves are not spawned here; the runner is injected.
 * The idle local branch cap tests use real temporary git repos and worktrees.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  IDLE_BRANCH_CAP_ENV,
  IDLE_BRANCH_CLEANUP_HINT,
  PKG_ROOT,
  buildSteps,
  checkIdleLocalBranches,
  computeIdleBranches,
  formatSummary,
  missingFiles,
  parseArgs,
  parseIdleBranchCap,
  parseWorktreeBranches,
  resolveIdleBranchCap,
  resolveTmpShotsDir,
  checkTmpShotsClean,
  checkExpandedTmpShotsClean,
  MAX_TOTAL_SUBDIRS,
  MAX_TOTAL_IMAGES,
  TMP_SHOTS_TOTAL_CLEANUP_HINT,
  TMP_SHOTS_DIR_ENV,
  TMP_SHOTS_CLEANUP_HINT,
  runSteps,
  DIST_SCAN_ROOT_ENV,
  DIST_CLEANUP_HINT,
  resolveDistScanRoot,
  resolveDistPackageRoot,
  checkDistClean
} from './check-bundle-prepush.mjs';

const SCRIPT = fileURLToPath(new URL('./check-bundle-prepush.mjs', import.meta.url));

const STEP_IDS = [
  'check:idle-local-branch-cap',
  'check:test-weakening',
  'docs:check',
  'tasks:check',
  'audit:b1-architecture-gate',
  'check:z-index',
  'test:jaCopyGuards',
  'test:samatiaUserFacingResidualScan',
  'test:glassGrowthOverlayCardRegistry',
  'check:tmp-shots-clean',
  'check:dist-clean',
  'check:locale-slices'
];

describe('check-bundle-prepush', () => {
  it('lists the curated gates and every referenced file exists on disk', () => {
    const steps = buildSteps();
    assert.deepEqual(
      steps.map((s) => s.id),
      STEP_IDS
    );
    assert.deepEqual(missingFiles(steps), []);
    for (const s of steps) for (const f of s.files) assert.ok(existsSync(join(PKG_ROOT, f)), f);
    assert.deepEqual(steps[0].args, ['scripts/check-bundle-prepush.mjs', '--idle-branch-cap']);
    const weakening = steps[1];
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
    assert.deepEqual(steps[1].args, ['scripts/check-test-weakening.mjs', '--base', 'origin/develop']);
    for (const s of steps.filter((x) => x.id !== 'check:test-weakening')) assert.ok(!s.args.includes('--base'), s.id);
  });

  it('parses --max-idle-branches and forwards it only to the idle branch cap gate', () => {
    assert.equal(parseArgs([]).maxIdleBranches, undefined);
    assert.equal(parseArgs(['--max-idle-branches', '8']).maxIdleBranches, 8);
    assert.equal(parseArgs(['--max-idle-branches=0']).maxIdleBranches, 0);
    assert.equal(parseArgs(['--base', 'x', '--max-idle-branches', '7']).base, 'x');
    for (const bad of ['-1', '1.5', 'abc', '', '5x']) {
      assert.throws(() => parseArgs([`--max-idle-branches=${bad}`]), /non-negative integer/, bad);
    }
    assert.throws(() => parseArgs(['--max-idle-branches']), /requires/);
    const steps = buildSteps({ maxIdleBranches: 8 });
    assert.deepEqual(steps[0].args, ['scripts/check-bundle-prepush.mjs', '--idle-branch-cap', '--max-idle-branches', '8']);
    for (const s of steps.slice(1)) assert.ok(!s.args.includes('--max-idle-branches'), s.id);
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
    assert.equal(calls.length, 12);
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
    assert.match(formatSummary(ok), /OK — 12\/12 checks passed/);
  });

  it('CLI exits non-zero on bad args and zero on --help without running gates', () => {
    const bad = spawnSync(process.execPath, [SCRIPT, '--nope'], { encoding: 'utf8' });
    assert.equal(bad.status, 2);
    const badCap = spawnSync(process.execPath, [SCRIPT, '--max-idle-branches', '-2'], { encoding: 'utf8' });
    assert.equal(badCap.status, 2);
    const help = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8' });
    assert.equal(help.status, 0);
    assert.match(help.stdout, /--base/);
    assert.match(help.stdout, /--max-idle-branches/);
  });
});

describe('idle local branch cap', () => {
  let root;
  let main;
  let linked;
  let single;

  const gitEnv = () => {
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (k.startsWith('GIT_')) delete env[k];
    delete env[IDLE_BRANCH_CAP_ENV];
    env.GIT_CONFIG_NOSYSTEM = '1';
    env.HOME = root;
    return env;
  };
  const git = (cwd, ...args) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv() });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout;
  };
  const runCli = (cwd, args, extraEnv = {}) =>
    spawnSync(process.execPath, [SCRIPT, '--idle-branch-cap', ...args], {
      cwd,
      encoding: 'utf8',
      env: { ...gitEnv(), ...extraEnv }
    });

  before(() => {
    root = mkdtempSync(join(tmpdir(), 'idle-branch-cap-'));
    main = join(root, 'main-repo');
    git(root, 'init', '-q', '-b', 'develop', main);
    git(main, 'config', 'user.email', 'test@example.com');
    git(main, 'config', 'user.name', 'Test');
    git(main, 'config', 'commit.gpgsign', 'false');
    writeFileSync(join(main, 'README.md'), 'x\n');
    git(main, 'add', 'README.md');
    git(main, 'commit', '-q', '-m', 'init');
    git(main, 'branch', 'main');
    // 7 idle branches: old/a..old/e, feature/x, feature/y
    for (const b of ['old/a', 'old/b', 'old/c', 'old/d', 'old/e', 'feature/x', 'feature/y']) git(main, 'branch', b);
    // active worktree branches: wt/one (linked here), wt/two (linked elsewhere)
    linked = join(root, 'linked-wt');
    git(main, 'worktree', 'add', '-q', '-b', 'wt/one', linked);
    git(main, 'worktree', 'add', '-q', '-b', 'wt/two', join(root, 'linked-wt-2'));

    // independent single-branch repo, like CI
    single = join(root, 'single');
    git(root, 'init', '-q', '-b', 'ci-branch', single);
    git(single, 'config', 'user.email', 'test@example.com');
    git(single, 'config', 'user.name', 'Test');
    git(single, 'config', 'commit.gpgsign', 'false');
    writeFileSync(join(single, 'a.txt'), 'a\n');
    git(single, 'add', 'a.txt');
    git(single, 'commit', '-q', '-m', 'init');
  });

  after(() => {
    if (root) rmSync(root, { recursive: true, force: true });
  });

  const IDLE = ['feature/x', 'feature/y', 'old/a', 'old/b', 'old/c', 'old/d', 'old/e'];

  it('excludes develop, main and every branch checked out by a worktree', () => {
    const res = checkIdleLocalBranches({ cwd: main, cap: 99 });
    assert.deepEqual([...res.idle].sort(), IDLE);
    assert.ok(res.ok);
    const active = parseWorktreeBranches(git(main, 'worktree', 'list', '--porcelain'));
    assert.deepEqual([...active].sort(), ['develop', 'wt/one', 'wt/two']);
    assert.deepEqual(
      computeIdleBranches(['develop', 'main', 'wt/one', 'a', 'b'], new Set(['wt/one'])),
      ['a', 'b']
    );
  });

  it('blocks when idle count > 5 with default cap, lists idle branches and prints the cleanup hint', () => {
    const r = runCli(main, []);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /FAIL — idle local branches 7 > cap 5/);
    for (const b of IDLE) assert.ok(r.stderr.includes(`  - ${b}`), b);
    for (const b of ['develop', 'main', 'wt/one', 'wt/two']) assert.ok(!r.stderr.includes(`  - ${b}`), b);
    assert.ok(r.stderr.includes('请先按 GitHub 已合入 PR 分支名执行 git branch -D 清理后再出包'));
    assert.equal(IDLE_BRANCH_CLEANUP_HINT, '请先按 GitHub 已合入 PR 分支名执行 git branch -D 清理后再出包');
  });

  it('passes when idle count <= 5 (relaxed cap, and exactly at the cap)', () => {
    const relaxed = runCli(main, ['--max-idle-branches', '7']);
    assert.equal(relaxed.status, 0, relaxed.stderr);
    assert.match(relaxed.stdout, /OK — idle local branches 7 <= cap 7/);
    const atCap = checkIdleLocalBranches({ cwd: main, cap: 7 });
    assert.ok(atCap.ok);
    const overCap = checkIdleLocalBranches({ cwd: main, cap: 6 });
    assert.equal(overCap.ok, false);
  });

  it('running inside a linked worktree still sees the shared main repo local branches', () => {
    const fromLinked = checkIdleLocalBranches({ cwd: linked, cap: 5 });
    const fromMain = checkIdleLocalBranches({ cwd: main, cap: 5 });
    assert.deepEqual([...fromLinked.idle].sort(), IDLE);
    assert.deepEqual(fromLinked.idle, fromMain.idle);
    const r = runCli(linked, []);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /idle local branches 7 > cap 5/);
    assert.ok(r.stderr.includes('  - old/c'));
  });

  it('supports cap override via env var, and CLI wins over env', () => {
    const envOk = runCli(main, [], { [IDLE_BRANCH_CAP_ENV]: '10' });
    assert.equal(envOk.status, 0, envOk.stderr);
    const envBlock = runCli(main, [], { [IDLE_BRANCH_CAP_ENV]: '6' });
    assert.equal(envBlock.status, 1);
    assert.match(envBlock.stderr, /cap 6/);
    const cliWins = runCli(main, ['--max-idle-branches=7'], { [IDLE_BRANCH_CAP_ENV]: '1' });
    assert.equal(cliWins.status, 0, cliWins.stderr);
    const cliEq = runCli(main, ['--max-idle-branches=6'], { [IDLE_BRANCH_CAP_ENV]: '99' });
    assert.equal(cliEq.status, 1);
    const badEnv = runCli(main, [], { [IDLE_BRANCH_CAP_ENV]: 'lots' });
    assert.equal(badEnv.status, 2);
    assert.match(badEnv.stderr, /BUNDLE_PREPUSH_MAX_IDLE_BRANCHES must be a non-negative integer/);
  });

  it('resolves cap precedence: CLI > env > default 5; blank env falls back to default', () => {
    assert.equal(resolveIdleBranchCap({ env: {} }), 5);
    assert.equal(resolveIdleBranchCap({ env: { [IDLE_BRANCH_CAP_ENV]: '' } }), 5);
    assert.equal(resolveIdleBranchCap({ env: { [IDLE_BRANCH_CAP_ENV]: '9' } }), 9);
    assert.equal(resolveIdleBranchCap({ cliCap: 3, env: { [IDLE_BRANCH_CAP_ENV]: '9' } }), 3);
    assert.equal(parseIdleBranchCap('0'), 0);
    assert.throws(() => parseIdleBranchCap('-1'), /non-negative integer/);
  });

  it('passes immediately in an independent single-branch workspace (like CI)', () => {
    const r = runCli(single, ['--max-idle-branches', '0']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /OK — idle local branches 0 <= cap 0/);
  });

  it('fails closed when git cannot list branches', () => {
    const notRepo = mkdtempSync(join(root, 'not-a-repo-'));
    const r = runCli(notRepo, []);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /git for-each-ref failed/);
  });
});

describe('tmp shots clean', () => {
  let root;
  before(() => {
    root = mkdtempSync(join(tmpdir(), 'tmp-shots-clean-'));
  });
  after(() => {
    if (root) rmSync(root, { recursive: true, force: true });
  });
  const mk = (name) => {
    const d = join(root, name);
    mkdirSync(d, { recursive: true });
    return d;
  };
  const touch = (dir, rel) => {
    const p = join(dir, rel);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, 'x');
  };
  const runCli = (args, extraEnv = {}) => {
    const env = { ...process.env };
    delete env[TMP_SHOTS_DIR_ENV];
    return spawnSync(process.execPath, [SCRIPT, '--tmp-shots-clean', ...args], { encoding: 'utf8', env: { ...env, ...extraEnv } });
  };

  it('passes when the shots directory does not exist', () => {
    const missing = join(root, 'does-not-exist');
    const res = checkTmpShotsClean({ dir: missing });
    assert.ok(res.ok);
    const r = runCli(['--tmp-shots-dir', missing]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /does not exist/);
  });

  it('passes when every task subdirectory has <= 2 images, counting nested files', () => {
    const d = mk('ok');
    touch(d, 'task-a/1.png');
    touch(d, 'task-a/2.JPG');
    touch(d, 'task-b/nested/deep/1.webp');
    touch(d, 'task-b/2.jpeg');
    mkdirSync(join(d, 'task-empty'), { recursive: true });
    const r = runCli(['--tmp-shots-dir=' + d]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /OK/);
  });

  it('fails and lists task subdirectories with more than 2 images, including nested ones', () => {
    const d = mk('bad');
    touch(d, 'task-ok/1.png');
    touch(d, 'task-many/1.png');
    touch(d, 'task-many/2.png');
    touch(d, 'task-many/3.png');
    touch(d, 'task-nested/a/1.png');
    touch(d, 'task-nested/b/2.jpg');
    touch(d, 'task-nested/3.webp');
    touch(d, 'task-nested/c/4.PNG');
    const r = runCli(['--tmp-shots-dir', d]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /task-many: 3 images/);
    assert.match(r.stderr, /task-nested: 4 images/);
    assert.ok(!r.stderr.includes('task-ok'));
    assert.ok(r.stderr.includes(TMP_SHOTS_CLEANUP_HINT));
    assert.equal(TMP_SHOTS_CLEANUP_HINT, '请先清理多余临时截图，每个任务目录仅保留 1–2 张代表图');
  });

  it('ignores non-image files', () => {
    const d = mk('nonimg');
    touch(d, 'task/1.png');
    touch(d, 'task/summary.md');
    touch(d, 'task/log.txt');
    touch(d, 'task/data.json');
    touch(d, 'task/video.mp4');
    touch(d, 'task/png-notes.txt');
    const r = runCli(['--tmp-shots-dir', d]);
    assert.equal(r.status, 0, r.stderr);
  });

  it('counts images lying directly in the shots root as (root)', () => {
    const d = mk('rootloose');
    touch(d, 'a.png');
    touch(d, 'b.png');
    touch(d, 'c.png');
    const r = runCli(['--tmp-shots-dir', d]);
    assert.equal(r.status, 1);
    assert.ok(r.stderr.includes("(root): 3 images"));
  });

  it('resolves the shots dir: CLI > env > default, and the env override works from the CLI', () => {
    assert.equal(resolveTmpShotsDir({ env: {} }), '/workspace/_tmp-shots');
    assert.equal(resolveTmpShotsDir({ env: { [TMP_SHOTS_DIR_ENV]: '' } }), '/workspace/_tmp-shots');
    assert.equal(resolveTmpShotsDir({ env: { [TMP_SHOTS_DIR_ENV]: '/env' } }), '/env');
    assert.equal(resolveTmpShotsDir({ cliDir: '/cli', env: { [TMP_SHOTS_DIR_ENV]: '/env' } }), '/cli');
    assert.equal(parseArgs(['--tmp-shots-dir', '/cli']).tmpShotsDir, '/cli');
    assert.equal(parseArgs(['--tmp-shots-dir=/cli2']).tmpShotsDir, '/cli2');
    assert.throws(() => parseArgs(['--tmp-shots-dir']), /requires/);

    const bad = mk('envbad');
    for (const n of ['1.png', '2.png', '3.png']) touch(bad, 'task/' + n);
    const viaEnv = runCli([], { [TMP_SHOTS_DIR_ENV]: bad });
    assert.equal(viaEnv.status, 1);
    assert.match(viaEnv.stderr, /task: 3 images/);
    const ok = mk('cliok');
    touch(ok, 'task/1.png');
    const cliWins = runCli(['--tmp-shots-dir', ok], { [TMP_SHOTS_DIR_ENV]: bad });
    assert.equal(cliWins.status, 0, cliWins.stderr);
  });

  it('forwards --tmp-shots-dir only to the tmp shots step, which is step 10 of 12', () => {
    const steps = buildSteps({ tmpShotsDir: '/x' });
    assert.equal(steps.length, 12);
    assert.equal(steps[9].id, 'check:tmp-shots-clean');
    assert.deepEqual(steps[9].args, ['scripts/check-bundle-prepush.mjs', '--tmp-shots-clean', '--tmp-shots-dir', '/x']);
    assert.deepEqual(buildSteps()[9].args, ['scripts/check-bundle-prepush.mjs', '--tmp-shots-clean']);
    for (const s of steps.slice(0, 9)) assert.ok(!s.args.includes('--tmp-shots-dir'), s.id);
  });
});

describe('check:dist-clean', () => {
  let root;
  before(() => {
    root = mkdtempSync(join(tmpdir(), 'dist-clean-'));
  });
  after(() => {
    if (root) rmSync(root, { recursive: true, force: true });
  });
  const mk = (name) => {
    const d = join(root, name);
    mkdirSync(d, { recursive: true });
    return d;
  };
  const runCli = (args, extraEnv = {}) => {
    const env = { ...process.env };
    delete env[DIST_SCAN_ROOT_ENV];
    return spawnSync(process.execPath, [SCRIPT, '--dist-clean', ...args], { encoding: 'utf8', env: { ...env, ...extraEnv } });
  };

  it('passes when neither the package dist nor any wt-*/focus-tiger/dist exists', () => {
    const pkg = mk('clean-pkg');
    const scan = mk('clean-scan');
    mkdirSync(join(scan, 'wt-a', 'focus-tiger'), { recursive: true });
    mkdirSync(join(scan, 'other-wt-b', 'focus-tiger', 'dist'), { recursive: true });
    const r = runCli(['--dist-root', pkg, '--dist-scan-root', scan]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /\[dist-clean\] OK/);
  });

  it('blocks when the current focus-tiger/dist exists, printing the path and the cleanup hint', () => {
    const pkg = mk('own-pkg');
    mkdirSync(join(pkg, 'dist'));
    const scan = mk('own-scan');
    const r = runCli(['--dist-root', pkg, '--dist-scan-root', scan]);
    assert.equal(r.status, 1);
    assert.ok(r.stderr.includes(join(pkg, 'dist')), r.stderr);
    assert.ok(r.stderr.includes(DIST_CLEANUP_HINT));
    assert.equal(DIST_CLEANUP_HINT, '请先删除残留的 dist/ 目录后再出包');
  });

  it('blocks when <scan-root>/wt-foo/focus-tiger/dist exists and lists every offending path', () => {
    const pkg = mk('scan-pkg');
    const scan = mk('scan-root');
    mkdirSync(join(scan, 'wt-foo', 'focus-tiger', 'dist'), { recursive: true });
    mkdirSync(join(scan, 'wt-bar', 'focus-tiger', 'dist', 'assets'), { recursive: true });
    mkdirSync(join(scan, 'wt-clean', 'focus-tiger'), { recursive: true });
    const r = runCli(['--dist-root=' + pkg, '--dist-scan-root=' + scan]);
    assert.equal(r.status, 1);
    assert.ok(r.stderr.includes(join(scan, 'wt-foo', 'focus-tiger', 'dist')));
    assert.ok(r.stderr.includes(join(scan, 'wt-bar', 'focus-tiger', 'dist')));
    assert.ok(!r.stderr.includes('wt-clean'));
    assert.ok(r.stderr.includes(DIST_CLEANUP_HINT));
  });

  it('skips the scan cleanly when the scan root does not exist', () => {
    const pkg = mk('noscan-pkg');
    const r = runCli(['--dist-root', pkg, '--dist-scan-root', join(root, 'missing-scan-root')]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /scan skipped/);
  });

  it('resolves --cwd to <cwd>/focus-tiger when present, else <cwd> itself', () => {
    const repo = mk('cwd-repo');
    mkdirSync(join(repo, 'focus-tiger', 'dist'), { recursive: true });
    assert.equal(resolveDistPackageRoot({ cwd: repo }), join(repo, 'focus-tiger'));
    const ft = mk('cwd-ft');
    assert.equal(resolveDistPackageRoot({ cwd: ft }), ft);
    assert.equal(resolveDistPackageRoot({ distRoot: '/d', cwd: repo }), '/d');
    assert.equal(resolveDistPackageRoot({}), PKG_ROOT);
    const scan = mk('cwd-scan');
    const r = runCli(['--cwd', repo, '--dist-scan-root', scan]);
    assert.equal(r.status, 1);
    assert.ok(r.stderr.includes(join(repo, 'focus-tiger', 'dist')));
    const ok = runCli(['--cwd=' + ft, '--dist-scan-root', scan]);
    assert.equal(ok.status, 0, ok.stderr);
  });

  it('resolves the scan root: CLI > env > default /workspace', () => {
    assert.equal(resolveDistScanRoot({ env: {} }), '/workspace');
    assert.equal(resolveDistScanRoot({ env: { [DIST_SCAN_ROOT_ENV]: '' } }), '/workspace');
    assert.equal(resolveDistScanRoot({ env: { [DIST_SCAN_ROOT_ENV]: '/env' } }), '/env');
    assert.equal(resolveDistScanRoot({ cliDir: '/cli', env: { [DIST_SCAN_ROOT_ENV]: '/env' } }), '/cli');
    assert.equal(parseArgs(['--dist-scan-root', '/cli']).distScanRoot, '/cli');
    assert.equal(parseArgs(['--dist-scan-root=/cli2']).distScanRoot, '/cli2');
    assert.equal(parseArgs(['--dist-root=/p', '--cwd', '/c']).distRoot, '/p');
    assert.equal(parseArgs(['--cwd=/c']).cwd, '/c');
    assert.throws(() => parseArgs(['--dist-scan-root']), /requires/);
    assert.throws(() => parseArgs(['--dist-root']), /requires/);

    const pkg = mk('env-pkg');
    const bad = mk('env-scan');
    mkdirSync(join(bad, 'wt-env', 'focus-tiger', 'dist'), { recursive: true });
    const viaEnv = runCli(['--dist-root', pkg], { [DIST_SCAN_ROOT_ENV]: bad });
    assert.equal(viaEnv.status, 1);
    assert.ok(viaEnv.stderr.includes(join(bad, 'wt-env', 'focus-tiger', 'dist')));
    const clean = mk('env-clean-scan');
    const cliWins = runCli(['--dist-root', pkg, '--dist-scan-root', clean], { [DIST_SCAN_ROOT_ENV]: bad });
    assert.equal(cliWins.status, 0, cliWins.stderr);
  });

  it('adds check:dist-clean as step 11 and forwards dist overrides only to it', () => {
    const steps = buildSteps({ distScanRoot: '/s', distRoot: '/p', cwd: '/c' });
    assert.equal(steps.length, 12);
    assert.equal(steps[10].id, 'check:dist-clean');
    assert.deepEqual(steps[10].args, [
      'scripts/check-bundle-prepush.mjs',
      '--dist-clean',
      '--dist-root',
      '/p',
      '--cwd',
      '/c',
      '--dist-scan-root',
      '/s'
    ]);
    assert.deepEqual(buildSteps()[10].args, ['scripts/check-bundle-prepush.mjs', '--dist-clean']);
    for (const s of steps.slice(0, 10)) assert.ok(!s.args.includes('--dist-scan-root'), s.id);
  });
});

describe('tmp shots total caps', () => {
  let root;
  let seq = 0;
  const hint = '请先清理已合入任务的旧截图目录（合入即清）';
  before(() => {
    root = mkdtempSync(join(tmpdir(), 'tmp-shots-total-cap-'));
  });
  after(() => {
    if (root) rmSync(root, { recursive: true, force: true });
  });
  const workspace = () => {
    const ws = join(root, 'ws-' + ++seq);
    const shots = join(ws, '_tmp-shots');
    mkdirSync(shots, { recursive: true });
    return { ws, shots };
  };
  const touch = (dir, rel) => {
    const p = join(dir, rel);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, 'x');
  };
  const populate = (shots, dirs, imagesPerDir = 0) => {
    const exts = ['png', 'JPG', 'webp'];
    for (let i = 0; i < dirs; i += 1) {
      mkdirSync(join(shots, 'task-' + i), { recursive: true });
      for (let j = 0; j < imagesPerDir; j += 1) {
        touch(shots, 'task-' + i + '/' + j + '.' + exts[(i + j) % exts.length]);
      }
    }
  };
  const runCli = (dir) => {
    const env = { ...process.env };
    delete env[TMP_SHOTS_DIR_ENV];
    return spawnSync(process.execPath, [SCRIPT, '--tmp-shots-clean', '--tmp-shots-dir', dir], {
      encoding: 'utf8',
      env
    });
  };

  it('passes for an empty shots directory and for a missing one', () => {
    const { ws, shots } = workspace();
    assert.equal(checkTmpShotsClean({ dir: shots }).ok, true);
    assert.equal(checkExpandedTmpShotsClean({ workspaceRoot: ws }).ok, true);
    assert.equal(runCli(shots).status, 0);
    rmSync(shots, { recursive: true });
    const missing = checkTmpShotsClean({ dir: shots });
    assert.equal(missing.ok, true);
    assert.equal(missing.code, 0);
    assert.equal(checkExpandedTmpShotsClean({ workspaceRoot: ws }).ok, true);
    assert.equal(runCli(shots).status, 0);
  });

  it('passes with 30 task subdirectories, ignoring nested directories and non-image files', () => {
    const { ws, shots } = workspace();
    assert.equal(MAX_TOTAL_SUBDIRS, 30);
    populate(shots, 30);
    touch(shots, 'task-0/nested/deep/summary.md');
    touch(shots, 'notes.txt');
    touch(shots, 'root.png');
    const res = checkTmpShotsClean({ dir: shots });
    assert.equal(res.ok, true, res.message);
    assert.equal(checkExpandedTmpShotsClean({ workspaceRoot: ws }).ok, true);
    const cli = runCli(shots);
    assert.equal(cli.status, 0, cli.stderr);
  });

  it('fails with 31 task subdirectories even when they contain no images', () => {
    const { ws, shots } = workspace();
    populate(shots, 31);
    for (const res of [checkTmpShotsClean({ dir: shots }), checkExpandedTmpShotsClean({ workspaceRoot: ws })]) {
      assert.equal(res.ok, false);
      assert.equal(res.code, 1);
      assert.match(res.message, /31 task subdirectories in total \(limit 30\)/);
      assert.doesNotMatch(res.message, /images in total/);
      assert.ok(res.message.includes(hint));
    }
    assert.equal(TMP_SHOTS_TOTAL_CLEANUP_HINT, hint);
    const cli = runCli(shots);
    assert.equal(cli.status, 1);
    assert.match(cli.stderr, /31 task subdirectories in total \(limit 30\)/);
    assert.ok(cli.stderr.includes(hint));
  });

  it('passes with 60 images across 30 task subdirectories', () => {
    const { ws, shots } = workspace();
    assert.equal(MAX_TOTAL_IMAGES, 60);
    populate(shots, 30, 2);
    touch(shots, 'task-1/summary.md');
    const res = checkTmpShotsClean({ dir: shots });
    assert.equal(res.ok, true, res.message);
    assert.equal(checkExpandedTmpShotsClean({ workspaceRoot: ws }).ok, true);
    const cli = runCli(shots);
    assert.equal(cli.status, 0, cli.stderr);
  });

  it('fails with 61 images when a root image exceeds the total, without any directory exceeding 2 images', () => {
    const { ws, shots } = workspace();
    populate(shots, 30, 2);
    touch(shots, 'extra.PNG');
    for (const res of [checkTmpShotsClean({ dir: shots }), checkExpandedTmpShotsClean({ workspaceRoot: ws })]) {
      assert.equal(res.ok, false);
      assert.equal(res.code, 1);
      assert.deepEqual(res.offenders, []);
      assert.match(res.message, /61 images in total \(limit 60\)/);
      assert.doesNotMatch(res.message, /task subdirectories in total/);
      assert.ok(res.message.includes(hint));
    }
    const cli = runCli(shots);
    assert.equal(cli.status, 1);
    assert.match(cli.stderr, /61 images in total \(limit 60\)/);
    assert.ok(cli.stderr.includes(hint));
  });

  it('reports both total caps and the existing per-directory limit together', () => {
    const { ws, shots } = workspace();
    populate(shots, 30, 2);
    touch(shots, 'task-extra/1.png');
    touch(shots, 'task-0/nested/extra.png');
    for (const res of [checkTmpShotsClean({ dir: shots }), checkExpandedTmpShotsClean({ workspaceRoot: ws })]) {
      assert.equal(res.ok, false);
      assert.equal(res.code, 1);
      assert.equal(res.offenders.length, 1);
      assert.equal(res.offenders[0].name, 'task-0');
      assert.equal(res.offenders[0].count, 3);
      assert.match(res.message, /31 task subdirectories in total \(limit 30\)/);
      assert.match(res.message, /62 images in total \(limit 60\)/);
      assert.ok(res.message.includes(hint));
      assert.ok(res.message.includes(TMP_SHOTS_CLEANUP_HINT));
    }
  });

  it('still fails when a single directory has 3 images and totals are within limits', () => {
    const { ws, shots } = workspace();
    populate(shots, 1, 3);
    for (const res of [checkTmpShotsClean({ dir: shots }), checkExpandedTmpShotsClean({ workspaceRoot: ws })]) {
      assert.equal(res.ok, false);
      assert.equal(res.offenders.length, 1);
      assert.ok(res.message.includes(TMP_SHOTS_CLEANUP_HINT));
      assert.ok(!res.message.includes(hint));
    }
  });

  it('counts only _tmp-shots toward the total caps in the default expanded scan', () => {
    const { ws, shots } = workspace();
    populate(shots, 30, 2);
    populate(join(ws, 'review-shots'), 31, 2);
    const res = checkExpandedTmpShotsClean({ workspaceRoot: ws });
    assert.equal(res.ok, true, res.message);
    touch(ws, 'review-shots/task-0/third.png');
    touch(shots, 'root.webp');
    const failed = checkExpandedTmpShotsClean({ workspaceRoot: ws });
    assert.equal(failed.ok, false);
    assert.match(failed.message, /61 images in total \(limit 60\)/);
    assert.ok(failed.message.includes(hint));
    assert.ok(failed.message.includes(TMP_SHOTS_CLEANUP_HINT));
  });
});
