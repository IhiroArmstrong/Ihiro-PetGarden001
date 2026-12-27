/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Regression tests for bundle-pack gate hardening:
 * dynamic worktree dist scan, expanded screenshot roots, smokeCommand receipts,
 * and the CI base-locale direct-edit guard.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildSteps,
  checkDistClean,
  checkExpandedTmpShotsClean,
  listExtraShotScanDirs,
  parseWorktreePaths,
  TMP_SHOTS_PLACEMENT_HINT
} from './check-bundle-prepush.mjs';
import { DEFAULT_TMP_SHOTS_DIR, STANDARD_SMOKE_COMMAND, resolvePackedTmpShotsDir } from './pack-bundle.mjs';

const SCRIPT_DIR = fileURLToPath(new URL('.', import.meta.url));
const PREPUSH = join(SCRIPT_DIR, 'check-bundle-prepush.mjs');

let root;
before(() => {
  root = mkdtempSync(join(tmpdir(), 'bundle-gate-hardening-'));
});
after(() => {
  if (root) rmSync(root, { recursive: true, force: true });
});

function touch(dir, rel) {
  const p = join(dir, rel);
  mkdirSync(join(p, '..'), { recursive: true });
  writeFileSync(p, 'x');
}

describe('dynamic worktree dist scan', () => {
  it('parses every worktree path, including /tmp/wt-*', () => {
    const porcelain = [
      'worktree /workspace/samatia-develop',
      'HEAD abc',
      'branch refs/heads/develop',
      '',
      'worktree /tmp/wt-testie-batch-t12',
      'HEAD abc',
      'detached',
      '',
      'worktree /workspace/wt-fix-bundle-gate-hardening',
      'HEAD abc',
      'branch refs/heads/fix/x',
      ''
    ].join('\n');
    assert.deepEqual(parseWorktreePaths(porcelain), [
      '/workspace/samatia-develop',
      '/tmp/wt-testie-batch-t12',
      '/workspace/wt-fix-bundle-gate-hardening'
    ]);
  });

  it('flags focus-tiger/dist inside a /tmp worktree that is not named under /workspace/wt-*', () => {
    const pkg = join(root, 'pkg-clean');
    mkdirSync(pkg, { recursive: true });
    const tmpWt = join(root, 'tmp-parent', 'wt-outside');
    mkdirSync(join(tmpWt, 'focus-tiger', 'dist'), { recursive: true });
    const res = checkDistClean({
      packageRoot: pkg,
      scanRootExplicit: false,
      listWorktrees: () => [tmpWt, join(root, 'clean-wt')]
    });
    assert.equal(res.ok, false);
    assert.ok(res.offenders.includes(join(tmpWt, 'focus-tiger', 'dist')), res.message);
  });

  it('flags <worktree>/dist as well as focus-tiger/dist', () => {
    const pkg = join(root, 'pkg-clean-2');
    mkdirSync(pkg, { recursive: true });
    const wt = join(root, 'wt-root-dist');
    mkdirSync(join(wt, 'dist'), { recursive: true });
    const res = checkDistClean({
      packageRoot: pkg,
      scanRootExplicit: false,
      listWorktrees: () => [wt]
    });
    assert.equal(res.ok, false);
    assert.ok(res.offenders.includes(join(wt, 'dist')));
  });

  it('keeps --dist-scan-root on the legacy wt-* scan and ignores live worktrees', () => {
    const pkg = join(root, 'pkg-legacy');
    mkdirSync(pkg, { recursive: true });
    const scan = join(root, 'legacy-scan');
    mkdirSync(join(scan, 'wt-clean', 'focus-tiger'), { recursive: true });
    const live = join(root, 'live-dirty');
    mkdirSync(join(live, 'focus-tiger', 'dist'), { recursive: true });
    const res = checkDistClean({
      packageRoot: pkg,
      scanRoot: scan,
      scanRootExplicit: true,
      listWorktrees: () => [live]
    });
    assert.equal(res.ok, true, res.message);
  });
});

describe('expanded screenshot roots', () => {
  it('treats missing review-shots and docs-backfill shot dirs as clean', () => {
    const ws = join(root, 'shots-missing');
    mkdirSync(ws, { recursive: true });
    const res = checkExpandedTmpShotsClean({ workspaceRoot: ws });
    assert.equal(res.ok, true, res.message);
  });

  it('fails when review-shots has a subdirectory with more than 2 images', () => {
    const ws = join(root, 'shots-review');
    touch(ws, 'review-shots/task/1.png');
    touch(ws, 'review-shots/task/2.png');
    touch(ws, 'review-shots/task/3.png');
    const res = checkExpandedTmpShotsClean({ workspaceRoot: ws });
    assert.equal(res.ok, false);
    assert.match(res.message, /3 images/);
    assert.ok(res.message.includes(TMP_SHOTS_PLACEMENT_HINT));
  });

  it('fails when a docs-backfill *-shots directory exceeds 2 images, and finds nested *-shots dirs', () => {
    const ws = join(root, 'shots-backfill');
    touch(ws, 'docs-backfill-2026-12-26/review-shots/a.png');
    touch(ws, 'docs-backfill-2026-12-26/review-shots/b.png');
    touch(ws, 'docs-backfill-2026-12-26/nested/batch-shots/1.png');
    touch(ws, 'docs-backfill-2026-12-26/nested/batch-shots/2.jpg');
    touch(ws, 'docs-backfill-2026-12-26/nested/batch-shots/3.webp');
    const listed = listExtraShotScanDirs(ws);
    assert.ok(listed.some((d) => d.endsWith('review-shots')));
    assert.ok(listed.some((d) => d.endsWith('batch-shots')));
    const res = checkExpandedTmpShotsClean({ workspaceRoot: ws });
    assert.equal(res.ok, false);
    assert.match(res.message, /batch-shots/);
  });

  it('onlyDir scans just the override directory', () => {
    const ws = join(root, 'shots-override');
    touch(ws, 'review-shots/1.png');
    touch(ws, 'review-shots/2.png');
    touch(ws, 'review-shots/3.png');
    const only = join(ws, 'isolated');
    touch(only, 'task/1.png');
    const res = checkExpandedTmpShotsClean({ workspaceRoot: ws, onlyDir: only });
    assert.equal(res.ok, true, res.message);
  });

  it('CLI --tmp-shots-dir does not also scan the default extra roots', () => {
    const only = join(root, 'cli-only-shots');
    touch(only, 'task/1.png');
    const env = { ...process.env };
    delete env.BUNDLE_PREPUSH_TMP_SHOTS_DIR;
    const r = spawnSync(process.execPath, [PREPUSH, '--tmp-shots-clean', '--tmp-shots-dir', only], {
      encoding: 'utf8',
      env
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });
});

describe('locale slice guard is part of bundle prepush', () => {
  it('adds check:locale-slices and points LOCALE_GUARD_BASE at --base', () => {
    const steps = buildSteps({ base: 'origin/develop' });
    const locale = steps.find((s) => s.id === 'check:locale-slices');
    assert.ok(locale);
    assert.deepEqual(locale.args, ['scripts/check-locale-slices.js']);
    assert.equal(locale.env.LOCALE_GUARD_BASE, 'origin/develop');
    assert.equal(buildSteps().find((s) => s.id === 'check:locale-slices').env, undefined);
  });
});

describe('smokeCommand receipt', () => {
  it('exports the standard smoke command string', () => {
    assert.equal(STANDARD_SMOKE_COMMAND, 'npm run test:smoke');
  });
});

import { copyFileSync } from 'node:fs';

describe('smokeCommand recorded and verified', () => {
  let toolsDir;
  let repo;
  let baseSha;

  function env() {
    const e = { ...process.env };
    for (const k of Object.keys(e)) if (k.startsWith('GIT_')) delete e[k];
    delete e.BUNDLE_PACK_SMOKE_CMD;
    e.GIT_CONFIG_NOSYSTEM = '1';
    e.HOME = root;
    return e;
  }
  function git(cwd, ...args) {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: env() });
    assert.equal(r.status, 0, 'git ' + args.join(' ') + ': ' + r.stderr);
    return r.stdout.trim();
  }
  function commit(cwd, file, text, msg) {
    const p = join(cwd, file);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, text);
    git(cwd, 'add', file);
    git(cwd, 'commit', '-q', '-m', msg);
  }
  function makeRepo(name, branch, file) {
    const dir = join(root, name);
    git(root, 'clone', '-q', repo, dir);
    git(dir, 'config', 'user.email', 'test@example.com');
    git(dir, 'config', 'user.name', 'Test');
    git(dir, 'config', 'commit.gpgsign', 'false');
    git(dir, 'checkout', '-q', '-b', branch);
    commit(dir, file, 'x\n', 'c0');
    return dir;
  }

  before(() => {
    toolsDir = join(root, 'tools');
    mkdirSync(toolsDir);
    copyFileSync(join(SCRIPT_DIR, 'pack-bundle.mjs'), join(toolsDir, 'pack-bundle.mjs'));
    writeFileSync(
      join(toolsDir, 'check-bundle-prepush.mjs'),
      "console.log('PASS  stub');\nprocess.exit(0);\n"
    );
    repo = join(root, 'origin-repo');
    git(root, 'init', '-q', '-b', 'develop', repo);
    git(repo, 'config', 'user.email', 'test@example.com');
    git(repo, 'config', 'user.name', 'Test');
    git(repo, 'config', 'commit.gpgsign', 'false');
    commit(repo, 'README.md', 'base\n', 'init');
    baseSha = git(repo, 'rev-parse', 'HEAD');
  });

  function pack(cwd, args, extraEnv = {}) {
    return spawnSync(process.execPath, [join(toolsDir, 'pack-bundle.mjs'), ...args], {
      cwd,
      encoding: 'utf8',
      env: { ...env(), ...extraEnv }
    });
  }

  it('records the custom smoke command and bundle:verify rejects it when smoke is pass', () => {
    const dir = makeRepo('smoke-custom', 'feat/smoke-custom', 'focus-tiger/src/custom.js');
    const out = join(root, 'out-smoke-custom');
    const stub = join(root, 'custom-smoke.cjs');
    writeFileSync(stub, 'process.exit(0);\n');
    const cmd = JSON.stringify(process.execPath) + ' ' + JSON.stringify(stub);
    const r = pack(dir, ['--base', 'develop', '--out-dir', out, '--smoke-cmd', cmd]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const gate = JSON.parse(readFileSync(join(out, 'feat-smoke-custom.gate.json'), 'utf8'));
    assert.equal(gate.smoke, 'pass');
    assert.equal(gate.smokeCommand, cmd);
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 1, v.stdout + v.stderr);
    assert.match(v.stderr, /smokeCommand/);
  });

  it('records smokeCommand null when smoke is skipped-docs-only', () => {
    const dir = makeRepo('smoke-docs-cmd', 'docs/smoke-docs-cmd', 'focus-tiger/docs/note.md');
    const out = join(root, 'out-smoke-docs-cmd');
    const r = pack(dir, ['--base', 'develop', '--out-dir', out]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const gate = JSON.parse(readFileSync(join(out, 'docs-smoke-docs-cmd.gate.json'), 'utf8'));
    assert.equal(gate.smoke, 'skipped-docs-only');
    assert.equal(gate.smokeCommand, null);
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 0, v.stdout + v.stderr);
  });

  it('warns but accepts a legacy smoke: pass receipt that has no smokeCommand', () => {
    const dir = makeRepo('smoke-legacy', 'feat/smoke-legacy', 'focus-tiger/src/legacy.js');
    const out = join(root, 'out-smoke-legacy');
    const stub = join(root, 'legacy-smoke.cjs');
    writeFileSync(stub, 'process.exit(0);\n');
    const cmd = JSON.stringify(process.execPath) + ' ' + JSON.stringify(stub);
    assert.equal(pack(dir, ['--base', 'develop', '--out-dir', out, '--smoke-cmd', cmd]).status, 0);
    const gp = join(out, 'feat-smoke-legacy.gate.json');
    const gate = JSON.parse(readFileSync(gp, 'utf8'));
    delete gate.smokeCommand;
    writeFileSync(gp, JSON.stringify(gate, null, 2));
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 0, v.stdout + v.stderr);
    assert.match(v.stdout + v.stderr, /WARNING/);
    assert.match(v.stdout + v.stderr, /legacy receipt has no smokeCommand/);
  });

  it('accepts smoke: pass when smokeCommand is the standard npm run test:smoke', () => {
    const dir = makeRepo('smoke-standard', 'feat/smoke-standard', 'focus-tiger/desktop/std.js');
    const out = join(root, 'out-smoke-standard');
    const stub = join(root, 'std-smoke.cjs');
    writeFileSync(stub, 'process.exit(0);\n');
    const cmd = JSON.stringify(process.execPath) + ' ' + JSON.stringify(stub);
    assert.equal(pack(dir, ['--base', 'develop', '--out-dir', out, '--smoke-cmd', cmd]).status, 0);
    const gp = join(out, 'feat-smoke-standard.gate.json');
    const gate = JSON.parse(readFileSync(gp, 'utf8'));
    gate.smokeCommand = 'npm run test:smoke';
    writeFileSync(gp, JSON.stringify(gate, null, 2));
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 0, v.stdout + v.stderr);
  });
});

describe('tmpShotsDir recorded and verified', () => {
  let toolsDir;
  let repo;

  function env() {
    const e = { ...process.env };
    for (const k of Object.keys(e)) if (k.startsWith('GIT_')) delete e[k];
    delete e.BUNDLE_PACK_SMOKE_CMD;
    delete e.BUNDLE_PREPUSH_TMP_SHOTS_DIR;
    e.GIT_CONFIG_NOSYSTEM = '1';
    e.HOME = root;
    return e;
  }
  function git(cwd, ...args) {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: env() });
    assert.equal(r.status, 0, 'git ' + args.join(' ') + ': ' + r.stderr);
    return r.stdout.trim();
  }
  function commit(cwd, file, text, msg) {
    const p = join(cwd, file);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, text);
    git(cwd, 'add', file);
    git(cwd, 'commit', '-q', '-m', msg);
  }
  function makeRepo(name, branch, file) {
    const dir = join(root, name);
    git(root, 'clone', '-q', repo, dir);
    git(dir, 'config', 'user.email', 'test@example.com');
    git(dir, 'config', 'user.name', 'Test');
    git(dir, 'config', 'commit.gpgsign', 'false');
    git(dir, 'checkout', '-q', '-b', branch);
    commit(dir, file, 'x\n', 'c0');
    return dir;
  }
  function pack(cwd, args, extraEnv = {}) {
    return spawnSync(process.execPath, [join(toolsDir, 'pack-bundle.mjs'), ...args], {
      cwd,
      encoding: 'utf8',
      env: { ...env(), ...extraEnv }
    });
  }
  function readGate(out, slug) {
    return JSON.parse(readFileSync(join(out, slug + '.gate.json'), 'utf8'));
  }
  function editGate(out, slug, fn) {
    const gp = join(out, slug + '.gate.json');
    const gate = JSON.parse(readFileSync(gp, 'utf8'));
    fn(gate);
    writeFileSync(gp, JSON.stringify(gate, null, 2));
  }

  before(() => {
    toolsDir = join(root, 'tools-tmp-shots');
    mkdirSync(toolsDir);
    copyFileSync(join(SCRIPT_DIR, 'pack-bundle.mjs'), join(toolsDir, 'pack-bundle.mjs'));
    writeFileSync(join(toolsDir, 'check-bundle-prepush.mjs'), "console.log('PASS  stub');\nprocess.exit(0);\n");
    repo = join(root, 'origin-repo-tmp-shots');
    git(root, 'init', '-q', '-b', 'develop', repo);
    git(repo, 'config', 'user.email', 'test@example.com');
    git(repo, 'config', 'user.name', 'Test');
    git(repo, 'config', 'commit.gpgsign', 'false');
    commit(repo, 'README.md', 'base\n', 'init');
  });

  it('resolves CLI dir before env dir before the default shared /workspace/_tmp-shots', () => {
    assert.equal(DEFAULT_TMP_SHOTS_DIR, '/workspace/_tmp-shots');
    assert.deepEqual(resolvePackedTmpShotsDir({ env: {} }), { tmpShotsDir: '/workspace/_tmp-shots', tmpShotsDirOverridden: false });
    assert.deepEqual(resolvePackedTmpShotsDir({ env: { BUNDLE_PREPUSH_TMP_SHOTS_DIR: '  ' } }), {
      tmpShotsDir: '/workspace/_tmp-shots',
      tmpShotsDirOverridden: false
    });
    assert.deepEqual(resolvePackedTmpShotsDir({ cliDir: '/cli/shots/', env: { BUNDLE_PREPUSH_TMP_SHOTS_DIR: '/env/shots' } }), {
      tmpShotsDir: '/cli/shots',
      tmpShotsDirOverridden: true
    });
    assert.deepEqual(resolvePackedTmpShotsDir({ env: { BUNDLE_PREPUSH_TMP_SHOTS_DIR: '/env/shots' } }), {
      tmpShotsDir: '/env/shots',
      tmpShotsDirOverridden: true
    });
    // Explicitly naming the default path is still an override: it skips the default expanded roots.
    assert.equal(resolvePackedTmpShotsDir({ cliDir: '/workspace/_tmp-shots/', env: {} }).tmpShotsDirOverridden, true);
  });

  it('packing with the default dir records tmpShotsDir /workspace/_tmp-shots and tmpShotsDirOverridden false, and passes bundle:verify', () => {
    const dir = makeRepo('shots-default', 'docs/shots-default', 'focus-tiger/docs/default.md');
    const out = join(root, 'out-shots-default');
    const r = pack(dir, ['--base', 'develop', '--out-dir', out]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const gate = readGate(out, 'docs-shots-default');
    assert.equal(gate.tmpShotsDir, '/workspace/_tmp-shots');
    assert.equal(gate.tmpShotsDirOverridden, false);
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 0, v.stdout + v.stderr);
    assert.doesNotMatch(v.stdout + v.stderr, /legacy receipt has no tmpShotsDir/);
  });

  it('packing with --tmp-shots-dir records the override and bundle:verify rejects it', () => {
    const dir = makeRepo('shots-cli', 'docs/shots-cli', 'focus-tiger/docs/cli.md');
    const out = join(root, 'out-shots-cli');
    const other = join(root, 'other-cli-shots');
    mkdirSync(other, { recursive: true });
    const r = pack(dir, ['--base', 'develop', '--out-dir', out, '--tmp-shots-dir', other]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const gate = readGate(out, 'docs-shots-cli');
    assert.equal(gate.tmpShotsDir, other);
    assert.equal(gate.tmpShotsDirOverridden, true);
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 1, v.stdout + v.stderr);
    assert.match(v.stderr, /tmpShotsDirOverridden is true/);
    assert.ok(v.stderr.includes(other), v.stderr);
  });

  it('packing with BUNDLE_PREPUSH_TMP_SHOTS_DIR records the override and bundle:verify rejects it', () => {
    const dir = makeRepo('shots-env', 'docs/shots-env', 'focus-tiger/docs/env.md');
    const out = join(root, 'out-shots-env');
    const other = join(root, 'other-env-shots');
    mkdirSync(other, { recursive: true });
    const r = pack(dir, ['--base', 'develop', '--out-dir', out], { BUNDLE_PREPUSH_TMP_SHOTS_DIR: other });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const gate = readGate(out, 'docs-shots-env');
    assert.equal(gate.tmpShotsDir, other);
    assert.equal(gate.tmpShotsDirOverridden, true);
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 1, v.stdout + v.stderr);
    assert.match(v.stderr, /tmpShotsDirOverridden is true/);
    assert.ok(v.stderr.includes(other), v.stderr);
  });

  it('bundle:verify rejects a receipt whose tmpShotsDir differs from /workspace/_tmp-shots even when not flagged overridden', () => {
    const dir = makeRepo('shots-path', 'docs/shots-path', 'focus-tiger/docs/path.md');
    const out = join(root, 'out-shots-path');
    assert.equal(pack(dir, ['--base', 'develop', '--out-dir', out]).status, 0);
    editGate(out, 'docs-shots-path', (g) => {
      g.tmpShotsDir = '/workspace/_tmp-shots-elsewhere';
      g.tmpShotsDirOverridden = false;
    });
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 1, v.stdout + v.stderr);
    assert.match(v.stderr, /not the default shared \/workspace\/_tmp-shots/);
  });

  it('warns but accepts a legacy receipt that has neither tmpShotsDir nor tmpShotsDirOverridden', () => {
    const dir = makeRepo('shots-legacy', 'docs/shots-legacy', 'focus-tiger/docs/legacy.md');
    const out = join(root, 'out-shots-legacy');
    assert.equal(pack(dir, ['--base', 'develop', '--out-dir', out]).status, 0);
    editGate(out, 'docs-shots-legacy', (g) => {
      delete g.tmpShotsDir;
      delete g.tmpShotsDirOverridden;
    });
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 0, v.stdout + v.stderr);
    assert.match(v.stdout + v.stderr, /WARNING/);
    assert.match(v.stdout + v.stderr, /legacy receipt has no tmpShotsDir/);
  });
});

describe('base locale direct-edit guard', () => {
  it('the CI script rejects a direct edit to focus-tiger/src/locales/en.json', () => {
    const dir = join(root, 'locale-guard-repo');
    mkdirSync(join(dir, 'focus-tiger', 'scripts'), { recursive: true });
    mkdirSync(join(dir, 'focus-tiger', 'src', 'locales', 'slices'), { recursive: true });
    copyFileSync(join(SCRIPT_DIR, 'check-locale-slices.js'), join(dir, 'focus-tiger', 'scripts', 'check-locale-slices.js'));
    copyFileSync(
      join(SCRIPT_DIR, '..', 'src', 'locales', 'mergeLocaleSlices.js'),
      join(dir, 'focus-tiger', 'src', 'locales', 'mergeLocaleSlices.js')
    );
    const base = { SUPPORT_PRO_TITLE: 'Focus Tiger Pro' };
    for (const name of ['en.json', 'zh.json', 'ja.json']) {
      writeFileSync(join(dir, 'focus-tiger', 'src', 'locales', name), JSON.stringify(base, null, 2) + '\n');
    }
    const git = (...args) => {
      const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
      assert.equal(r.status, 0, r.stderr);
      return r.stdout.trim();
    };
    git('init', '-q', '-b', 'develop');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test');
    git('config', 'commit.gpgsign', 'false');
    git('add', '.');
    git('commit', '-q', '-m', 'base');
    git('checkout', '-q', '-b', 'chore/edit-base');
    writeFileSync(
      join(dir, 'focus-tiger', 'src', 'locales', 'en.json'),
      JSON.stringify({ SUPPORT_PRO_TITLE: 'Samatia Pro' }, null, 2) + '\n'
    );
    git('add', 'focus-tiger/src/locales/en.json');
    git('commit', '-q', '-m', 'direct edit');
    const r = spawnSync(process.execPath, ['focus-tiger/scripts/check-locale-slices.js'], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, LOCALE_GUARD_BASE: 'develop' }
    });
    assert.notEqual(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /locale:slices/);
    assert.match(r.stdout + r.stderr, /FAILED/);
  });
});
