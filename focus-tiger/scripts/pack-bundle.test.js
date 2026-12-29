/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unit tests for scripts/pack-bundle.mjs using real temporary git repos.
 * The pre-push gate is replaced by a tiny stand-in script (PREPUSH override is
 * not exposed on the CLI; tests copy pack-bundle.mjs next to a stub gate) so the
 * results do not depend on the shared repo's branch state.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_MAX_BUFFER_BYTES, inspectBundle, parseArgs, parseBundlePrerequisites, requiresSmokeCheck, slugForBranch, verifyDir } from './pack-bundle.mjs';

const SCRIPT_DIR = fileURLToPath(new URL('.', import.meta.url));

let root;
let toolsDir;
let repo;
let baseSha;

function env() {
  const e = { ...process.env };
  for (const k of Object.keys(e)) if (k.startsWith('GIT_')) delete e[k];
  delete e.BUNDLE_PREPUSH_MAX_IDLE_BRANCHES;
  delete e.BUNDLE_PREPUSH_TMP_SHOTS_DIR;
  delete e.BUNDLE_PREPUSH_DIST_SCAN_ROOT;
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
function pack(cwd, args) {
  return spawnSync(process.execPath, [join(toolsDir, 'pack-bundle.mjs'), ...args], { cwd, encoding: 'utf8', env: env() });
}
function write(cwd, file, text) {
  const p = join(cwd, file);
  mkdirSync(join(p, '..'), { recursive: true });
  writeFileSync(p, text);
}
function commit(cwd, file, text, msg) {
  write(cwd, file, text);
  git(cwd, 'add', file);
  git(cwd, 'commit', '-q', '-m', msg);
}

/** Fresh clone-like repo on branch 'feat/x' with N commits on top of base. */
function makeRepo(name, branch, commits) {
  const dir = join(root, name);
  git(root, 'clone', '-q', repo, dir);
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'Test');
  git(dir, 'config', 'commit.gpgsign', 'false');
  git(dir, 'checkout', '-q', '-b', branch);
  commits.forEach((c, i) => commit(dir, c[0], c[1], 'c' + i));
  return dir;
}

/** Bundle another branch's changes into outDir as <slug>.bundle (foreign bundle). */
function foreignBundle(dir, slug, outDir) {
  mkdirSync(outDir, { recursive: true });
  const branch = git(dir, 'rev-parse', '--abbrev-ref', 'HEAD');
  git(dir, 'bundle', 'create', join(outDir, slug + '.bundle'), baseSha + '..' + branch);
}

before(() => {
  root = mkdtempSync(join(tmpdir(), 'pack-bundle-test-'));
  toolsDir = join(root, 'tools');
  mkdirSync(toolsDir);
  copyFileSync(join(SCRIPT_DIR, 'pack-bundle.mjs'), join(toolsDir, 'pack-bundle.mjs'));
  writeFileSync(
    join(toolsDir, 'check-bundle-prepush.mjs'),
    [
      "import { writeFileSync } from 'node:fs';",
      "const fail = process.env.STUB_PREPUSH_FAIL === '1';",
      "console.log('[check:bundle-prepush] running 2 lightweight gates');",
      "console.log('PASS  check:idle-local-branch-cap  (0.0s)');",
      "console.log((fail ? 'FAIL' : 'PASS') + '  docs:check  (0.0s)');",
      "if (process.env.STUB_PREPUSH_ARGS) writeFileSync(process.env.STUB_PREPUSH_ARGS, JSON.stringify(process.argv.slice(2)));",
      "process.exit(fail ? 1 : 0);"
    ].join('\n')
  );
  repo = join(root, 'origin-repo');
  git(root, 'init', '-q', '-b', 'develop', repo);
  git(repo, 'config', 'user.email', 'test@example.com');
  git(repo, 'config', 'user.name', 'Test');
  git(repo, 'config', 'commit.gpgsign', 'false');
  commit(repo, 'README.md', 'base\n', 'init');
  baseSha = git(repo, 'rev-parse', 'HEAD');
});

after(() => {
  if (root) rmSync(root, { recursive: true, force: true });
});

describe('pack-bundle args', () => {
  it('parses defaults, overrides and --verify-dir forms', () => {
    const d = parseArgs([]);
    assert.equal(d.base, 'origin/develop');
    assert.equal(d.outDir, '/workspace/next-batch-bundles');
    assert.equal(d.maxBundleMb, 5);
    assert.equal(d.verifyMode, false);
    assert.equal(parseArgs(['--verify-dir']).verifyDir, '/workspace/next-batch-bundles');
    assert.equal(parseArgs(['--verify-dir', '/x']).verifyDir, '/x');
    assert.equal(parseArgs(['--verify-dir=/y']).verifyDir, '/y');
    const p = parseArgs(['--base', 'abc', '--out-dir=/o', '--max-bundle-mb', '0.001', '--max-idle-branches', '9', '--tmp-shots-dir', '/s', '--slug', 'a-b']);
    assert.deepEqual([p.base, p.outDir, p.maxBundleMb, p.maxIdleBranches, p.tmpShotsDir, p.slug], ['abc', '/o', 0.001, '9', '/s', 'a-b']);
    assert.throws(() => parseArgs(['--max-bundle-mb', '-1']), /positive/);
    assert.throws(() => parseArgs(['--nope']), /unknown/);
    assert.equal(slugForBranch('feat/bundle-prepush-idle-branch-cap'), 'feat-bundle-prepush-idle-branch-cap');
  });
});

describe('bundle:pack', () => {
  it('happy path emits .bundle (branch ref) + .gate.json with all required fields', () => {
    const dir = makeRepo('happy', 'feat/happy-path', [['a.txt', 'a\n']]);
    const out = join(root, 'out-happy');
    const argsFile = join(root, 'stub-args.json');
    const r = spawnSync(
      process.execPath,
      [join(toolsDir, 'pack-bundle.mjs'), '--base', 'develop', '--out-dir', out, '--max-idle-branches', '9', '--tmp-shots-dir', '/nowhere'],
      { cwd: dir, encoding: 'utf8', env: { ...env(), STUB_PREPUSH_ARGS: argsFile } }
    );
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(JSON.parse(readFileSync(argsFile, 'utf8')), ['--base', 'develop', '--max-idle-branches', '9', '--tmp-shots-dir', '/nowhere']);
    const bundle = join(out, 'feat-happy-path.bundle');
    assert.ok(existsSync(bundle));
    assert.match(git(dir, 'bundle', 'list-heads', bundle), /refs\/heads\/feat\/happy-path$/);
    const gate = JSON.parse(readFileSync(join(out, 'feat-happy-path.gate.json'), 'utf8'));
    for (const k of ['branch', 'base', 'headSha', 'bundleSha256', 'bundleBytes', 'commitCount', 'changedFiles', 'passedChecks', 'generatedAt']) {
      assert.ok(k in gate, k);
    }
    assert.equal(gate.branch, 'feat/happy-path');
    assert.equal(gate.base, 'develop');
    assert.equal(gate.baseSha, baseSha);
    assert.equal(gate.headSha, git(dir, 'rev-parse', 'HEAD'));
    assert.match(gate.headSha, /^[0-9a-f]{40}$/);
    assert.equal(gate.bundleSha256, createHash('sha256').update(readFileSync(bundle)).digest('hex'));
    assert.equal(gate.bundleBytes, readFileSync(bundle).length);
    assert.equal(gate.commitCount, 1);
    assert.deepEqual(gate.changedFiles, ['a.txt']);
    assert.deepEqual(gate.passedChecks, ['check:idle-local-branch-cap', 'docs:check']);
    assert.ok(!Number.isNaN(Date.parse(gate.generatedAt)));
    const info = inspectBundle(bundle, { repoCwd: dir });
    assert.deepEqual(info.changedFiles, ['a.txt']);
  });

  it('blocks packing when prepush fails and writes nothing', () => {
    const dir = makeRepo('prefail', 'feat/prefail', [['p.txt', 'p\n']]);
    const out = join(root, 'out-prefail');
    const r = spawnSync(process.execPath, [join(toolsDir, 'pack-bundle.mjs'), '--base', 'develop', '--out-dir', out], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...env(), STUB_PREPUSH_FAIL: '1' }
    });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /check:bundle-prepush failed/);
    assert.ok(!existsSync(join(out, 'feat-prefail.bundle')));
    assert.ok(!existsSync(join(out, 'feat-prefail.gate.json')));
  });

  it('blocks packing on file overlap with another bundle in --out-dir', () => {
    const other = makeRepo('other', 'feat/other', [['shared.txt', 'o\n'], ['only-other.txt', 'o\n']]);
    const dir = makeRepo('mine', 'feat/mine', [['shared.txt', 'm\n']]);
    const out = join(root, 'out-conflict');
    foreignBundle(other, 'feat-other', out);
    const r = pack(dir, ['--base', 'develop', '--out-dir', out]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /file overlap/);
    assert.match(r.stderr, /feat-other\.bundle/);
    assert.match(r.stderr, /shared\.txt/);
    assert.ok(!existsSync(join(out, 'feat-mine.bundle')));
    assert.ok(!existsSync(join(out, 'feat-mine.gate.json')));
  });

  it('ignores its own previous bundle of the same slug during the conflict check', () => {
    const dir = makeRepo('repack', 'feat/repack', [['r.txt', 'r\n']]);
    const out = join(root, 'out-repack');
    assert.equal(pack(dir, ['--base', 'develop', '--out-dir', out]).status, 0);
    const again = pack(dir, ['--base', 'develop', '--out-dir', out]);
    assert.equal(again.status, 0, again.stdout + again.stderr);
  });

  it('deletes an oversized multi-commit bundle, then succeeds once squashed to one commit', () => {
    const dir = makeRepo('big', 'feat/big', [
      ['big.bin', Array.from({ length: 4000 }, () => Math.random().toString(36).slice(2)).join('')],
      ['big2.txt', 'second\n']
    ]);
    const out = join(root, 'out-big');
    const r = pack(dir, ['--base', 'develop', '--out-dir', out, '--max-bundle-mb', '0.001']);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /squash/);
    assert.ok(!existsSync(join(out, 'feat-big.bundle')), 'oversized bundle must be deleted');
    assert.ok(!existsSync(join(out, 'feat-big.gate.json')));
    git(dir, 'reset', '-q', '--soft', baseSha);
    git(dir, 'commit', '-q', '-m', 'squashed');
    assert.equal(git(dir, 'rev-list', '--count', baseSha + '..HEAD'), '1');
    const ok = pack(dir, ['--base', 'develop', '--out-dir', out, '--max-bundle-mb', '0.001']);
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.ok(existsSync(join(out, 'feat-big.bundle')));
    const gate = JSON.parse(readFileSync(join(out, 'feat-big.gate.json'), 'utf8'));
    assert.equal(gate.commitCount, 1);
    assert.ok(gate.bundleBytes > 0.001 * 1024 * 1024);
  });
});

describe('bundle:verify --verify-dir', () => {
  function buildDir(name) {
    const out = join(root, name);
    const a = makeRepo(name + '-a', 'feat/' + name + '-a', [['fa.txt', 'a\n']]);
    const b = makeRepo(name + '-b', 'feat/' + name + '-b', [['fb.txt', 'b\n']]);
    assert.equal(pack(a, ['--base', 'develop', '--out-dir', out]).status, 0);
    assert.equal(pack(b, ['--base', 'develop', '--out-dir', out]).status, 0);
    return { out, aName: 'feat-' + name + '-a', bName: 'feat-' + name + '-b', a, b };
  }
  const verify = (cwd, dir) => pack(cwd, ['--verify-dir', dir]);

  it('passes on a clean directory of valid bundles and receipts', () => {
    const d = buildDir('vok');
    const r1 = verify(d.a, d.out);
    assert.equal(r1.status, 0, r1.stdout + r1.stderr);
    assert.match(r1.stdout, /pairwise zero file overlap/);
    const r2 = pack(d.a, ['--verify-dir=' + d.out]);
    assert.equal(r2.status, 0, r2.stdout + r2.stderr);
  });

  it('rejects a missing receipt', () => {
    const d = buildDir('vmissing');
    rmSync(join(d.out, d.aName + '.gate.json'));
    const r = verify(d.a, d.out);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /missing receipt/);
  });

  it('rejects a tampered bundleSha256 and a tampered bundle', () => {
    const d = buildDir('vsha');
    const gp = join(d.out, d.aName + '.gate.json');
    const gate = JSON.parse(readFileSync(gp, 'utf8'));
    gate.bundleSha256 = 'f'.repeat(64);
    writeFileSync(gp, JSON.stringify(gate));
    const r = verify(d.a, d.out);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /bundleSha256 mismatch/);

    const d2 = buildDir('vsha2');
    appendFileSync(join(d2.out, d2.bName + '.bundle'), 'x');
    assert.equal(verify(d2.a, d2.out).status, 1);
  });

  it('rejects a headSha mismatch', () => {
    const d = buildDir('vhead');
    const gp = join(d.out, d.bName + '.gate.json');
    const gate = JSON.parse(readFileSync(gp, 'utf8'));
    gate.headSha = baseSha;
    writeFileSync(gp, JSON.stringify(gate));
    const r = verify(d.a, d.out);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /headSha mismatch/);
  });

  it('rejects two bundles that overlap on a file', () => {
    const out = join(root, 'voverlap');
    const a = makeRepo('voverlap-a', 'feat/voverlap-a', [['same.txt', 'a\n']]);
    const b = makeRepo('voverlap-b', 'feat/voverlap-b', [['same.txt', 'b\n'], ['b-only.txt', 'b\n']]);
    assert.equal(pack(a, ['--base', 'develop', '--out-dir', out]).status, 0);
    // b cannot be packed into the same dir (conflict pre-check), so pack elsewhere and copy in.
    const other = join(root, 'voverlap-other');
    assert.equal(pack(b, ['--base', 'develop', '--out-dir', other]).status, 0);
    copyFileSync(join(other, 'feat-voverlap-b.bundle'), join(out, 'feat-voverlap-b.bundle'));
    copyFileSync(join(other, 'feat-voverlap-b.gate.json'), join(out, 'feat-voverlap-b.gate.json'));
    const r = verify(a, out);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /file overlap between/);
    assert.match(r.stderr, /same\.txt/);
  });

  it('rejects a missing directory', () => {
    const d = buildDir('vnodir');
    assert.equal(verify(d.a, join(root, 'does-not-exist')).status, 1);
  });
});

describe('bundle:pack smoke gate', () => {
  function smokeStub(name, exitCode) {
    const marker = join(root, name + '.marker');
    const script = join(root, name + '-smoke.cjs');
    writeFileSync(
      script,
      "require('node:fs').writeFileSync(" + JSON.stringify(marker) + ", 'ran');\nprocess.exit(" + exitCode + ");\n"
    );
    return { marker, cmd: JSON.stringify(process.execPath) + ' ' + JSON.stringify(script) };
  }
  const packEnv = (cwd, args, extraEnv = {}) =>
    spawnSync(process.execPath, [join(toolsDir, 'pack-bundle.mjs'), ...args], { cwd, encoding: 'utf8', env: { ...env(), ...extraEnv } });

  for (const area of ['src', 'desktop', 'cloud']) {
    it('code change under focus-tiger/' + area + '/ runs the smoke command and records smoke: "pass"', () => {
      const dir = makeRepo('smoke-' + area, 'feat/smoke-' + area, [['focus-tiger/' + area + '/x.js', 'x\n']]);
      const out = join(root, 'out-smoke-' + area);
      const stub = smokeStub('pass-' + area, 0);
      const r = packEnv(dir, ['--base', 'develop', '--out-dir', out], { BUNDLE_PACK_SMOKE_CMD: stub.cmd });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.ok(existsSync(stub.marker), 'smoke runner must be invoked');
      const gate = JSON.parse(readFileSync(join(out, 'feat-smoke-' + area + '.gate.json'), 'utf8'));
      assert.equal(gate.smoke, 'pass');
      assert.ok(existsSync(join(out, 'feat-smoke-' + area + '.bundle')));
    });
  }

  it('accepts --smoke-cmd as the stand-in smoke command', () => {
    const dir = makeRepo('smoke-cli', 'feat/smoke-cli', [['focus-tiger/src/cli.js', 'x\n']]);
    const out = join(root, 'out-smoke-cli');
    const stub = smokeStub('cli', 0);
    const r = pack(dir, ['--base', 'develop', '--out-dir', out, '--smoke-cmd', stub.cmd]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(existsSync(stub.marker));
    assert.equal(JSON.parse(readFileSync(join(out, 'feat-smoke-cli.gate.json'), 'utf8')).smoke, 'pass');
  });

  it('blocks packing when the smoke command fails and writes no .bundle or .gate.json', () => {
    const dir = makeRepo('smoke-fail', 'feat/smoke-fail', [['focus-tiger/src/bad.js', 'x\n']]);
    const out = join(root, 'out-smoke-fail');
    const stub = smokeStub('fail', 3);
    const r = packEnv(dir, ['--base', 'develop', '--out-dir', out], { BUNDLE_PACK_SMOKE_CMD: stub.cmd });
    assert.notEqual(r.status, 0);
    assert.ok(existsSync(stub.marker));
    assert.match(r.stderr, /test:smoke failed/);
    assert.ok(!existsSync(join(out, 'feat-smoke-fail.bundle')));
    assert.ok(!existsSync(join(out, 'feat-smoke-fail.gate.json')));
  });

  it('docs-only / scripts-only changes skip the smoke command and record smoke: "skipped-docs-only"', () => {
    const dir = makeRepo('smoke-docs', 'docs/smoke-docs', [
      ['focus-tiger/docs/note.md', 'n\n'],
      ['focus-tiger/scripts/tool.mjs', 't\n'],
      ['marketing-site/index.html', '<p>x</p>\n']
    ]);
    const out = join(root, 'out-smoke-docs');
    const stub = smokeStub('docs', 1);
    const r = packEnv(dir, ['--base', 'develop', '--out-dir', out], { BUNDLE_PACK_SMOKE_CMD: stub.cmd });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(!existsSync(stub.marker), 'smoke runner must not be invoked for docs-only changes');
    assert.equal(JSON.parse(readFileSync(join(out, 'docs-smoke-docs.gate.json'), 'utf8')).smoke, 'skipped-docs-only');
  });

  it('requiresSmokeCheck only matches focus-tiger/src, desktop and cloud prefixes', () => {
    assert.equal(requiresSmokeCheck(['focus-tiger/src/a.js']), true);
    assert.equal(requiresSmokeCheck(['focus-tiger/desktop/main.js']), true);
    assert.equal(requiresSmokeCheck(['focus-tiger/cloud/worker.js']), true);
    assert.equal(requiresSmokeCheck(['focus-tiger/docs/a.md', 'focus-tiger/scripts/a.mjs', 'focus-tiger/srcx/a.js']), false);
    assert.equal(requiresSmokeCheck([]), false);
  });

  it('forwards --dist-scan-root to check-bundle-prepush', () => {
    const dir = makeRepo('scanfwd', 'feat/scanfwd', [['s.txt', 's\n']]);
    const out = join(root, 'out-scanfwd');
    const argsFile = join(root, 'stub-args-scan.json');
    const r = packEnv(dir, ['--base', 'develop', '--out-dir', out, '--dist-scan-root', '/scan'], { STUB_PREPUSH_ARGS: argsFile });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(JSON.parse(readFileSync(argsFile, 'utf8')), ['--base', 'develop', '--dist-scan-root', '/scan']);
    const r2 = packEnv(dir, ['--base', 'develop', '--out-dir', out, '--dist-scan-root=/scan2'], { STUB_PREPUSH_ARGS: argsFile });
    assert.equal(r2.status, 0, r2.stdout + r2.stderr);
    assert.deepEqual(JSON.parse(readFileSync(argsFile, 'utf8')), ['--base', 'develop', '--dist-scan-root', '/scan2']);
  });

  it('temporarily links missing sparse asset dirs from the main repo and removes the links afterwards', () => {
    const main = join(root, 'sparse-main');
    git(root, 'clone', '-q', repo, main);
    git(main, 'config', 'user.email', 'test@example.com');
    git(main, 'config', 'user.name', 'Test');
    git(main, 'config', 'commit.gpgsign', 'false');
    const dir = join(root, 'sparse');
    git(main, 'worktree', 'add', '-q', '-b', 'feat/sparse', dir, baseSha);
    commit(dir, 'focus-tiger/src/sp.js', 'x\n', 'c0');
    mkdirSync(join(dir, 'focus-tiger', 'public', 'brand'), { recursive: true });
    for (const d of ['sprites', 'audio']) mkdirSync(join(main, 'focus-tiger', 'public', d), { recursive: true });
    // 'ui' is absent from the main repo too, so only sprites and audio can be borrowed; ui must not block here
    // because the check only fails when a missing dir cannot be borrowed. Make ui exist in main as well.
    mkdirSync(join(main, 'focus-tiger', 'public', 'ui'), { recursive: true });
    const out = join(root, 'out-sparse');
    const seen = join(root, 'sparse-seen.txt');
    const script = join(root, 'sparse-smoke.cjs');
    writeFileSync(
      script,
      "const fs=require('node:fs');const p=require('node:path');\n" +
        "const ft=" + JSON.stringify(join(dir, 'focus-tiger', 'public')) + ";\n" +
        "const r=['sprites','audio','ui'].map(d=>d+':'+fs.lstatSync(p.join(ft,d)).isSymbolicLink());\n" +
        "fs.writeFileSync(" + JSON.stringify(seen) + ", r.join(','));\n"
    );
    const r = packEnv(dir, ['--base', 'develop', '--out-dir', out], {
      BUNDLE_PACK_SMOKE_CMD: JSON.stringify(process.execPath) + ' ' + JSON.stringify(script)
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(readFileSync(seen, 'utf8'), 'sprites:true,audio:true,ui:true');
    for (const d of ['sprites', 'audio', 'ui']) {
      assert.ok(!existsSync(join(dir, 'focus-tiger', 'public', d)), d + ' temp link must be removed');
      assert.ok(existsSync(join(main, 'focus-tiger', 'public', d)), 'main repo asset must stay');
    }
    assert.equal(git(dir, 'status', '--porcelain'), '');
  });

  it('removes temporary asset links even when the smoke command fails', () => {
    const main2 = join(root, 'sparse-fail-main');
    git(root, 'clone', '-q', repo, main2);
    git(main2, 'config', 'user.email', 'test@example.com');
    git(main2, 'config', 'user.name', 'Test');
    git(main2, 'config', 'commit.gpgsign', 'false');
    for (const d of ['sprites', 'audio', 'ui']) mkdirSync(join(main2, 'focus-tiger', 'public', d), { recursive: true });
    const dir = join(root, 'sparse-fail');
    git(main2, 'worktree', 'add', '-q', '-b', 'feat/sparse-fail', dir, baseSha);
    commit(dir, 'focus-tiger/desktop/sp.js', 'x\n', 'c0');
    mkdirSync(join(dir, 'focus-tiger', 'public', 'brand'), { recursive: true });
    mkdirSync(join(dir, 'focus-tiger', 'public', 'brand'), { recursive: true });
    const out = join(root, 'out-sparse-fail');
    const stub = smokeStub('sparse-fail', 1);
    const r = packEnv(dir, ['--base', 'develop', '--out-dir', out], { BUNDLE_PACK_SMOKE_CMD: stub.cmd });
    assert.notEqual(r.status, 0);
    for (const d of ['sprites', 'audio', 'ui']) assert.ok(!existsSync(join(dir, 'focus-tiger', 'public', d)), d);
    assert.ok(!existsSync(join(out, 'feat-sparse-fail.bundle')));
  });

  it('records only the branch files when the base advanced past the merge-base (three-dot diff)', () => {
    const dir = makeRepo('advanced-base', 'docs/advanced-base', [['focus-tiger/docs/advanced.md', 'doc\n']]);
    // origin/develop moves on after the branch forked, touching focus-tiger/src/.
    git(dir, 'checkout', '-q', 'develop');
    commit(dir, 'focus-tiger/src/advanced-later.js', 'later\n', 'develop advances');
    const advancedBase = git(dir, 'rev-parse', 'HEAD');
    git(dir, 'checkout', '-q', 'docs/advanced-base');
    assert.equal(git(dir, 'merge-base', 'develop', 'HEAD'), baseSha);
    assert.notEqual(advancedBase, baseSha);
    // Sanity: the old two-dot diff would have picked up the base-side src change.
    assert.ok(git(dir, 'diff', '--name-only', 'develop..HEAD').split('\n').includes('focus-tiger/src/advanced-later.js'));

    const out = join(root, 'out-advanced-base');
    const stub = smokeStub('advanced-base', 1);
    const r = packEnv(dir, ['--base', 'develop', '--out-dir', out], { BUNDLE_PACK_SMOKE_CMD: stub.cmd });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(!existsSync(stub.marker), 'smoke runner must not be invoked for a docs-only branch');
    const gate = JSON.parse(readFileSync(join(out, 'docs-advanced-base.gate.json'), 'utf8'));
    assert.equal(gate.baseSha, advancedBase);
    assert.deepEqual(gate.changedFiles, ['focus-tiger/docs/advanced.md']);
    assert.equal(gate.smoke, 'skipped-docs-only');
    const info = inspectBundle(join(out, 'docs-advanced-base.bundle'), { repoCwd: dir });
    assert.deepEqual(info.changedFiles, ['focus-tiger/docs/advanced.md']);
    const v = pack(dir, ['--verify-dir', out]);
    assert.equal(v.status, 0, v.stdout + v.stderr);
  });
});

describe('bundle:verify smoke receipt field', () => {
  const verify = (cwd, dir) => pack(cwd, ['--verify-dir', dir]);
  function editGate(out, slug, fn) {
    const gp = join(out, slug + '.gate.json');
    const gate = JSON.parse(readFileSync(gp, 'utf8'));
    fn(gate);
    writeFileSync(gp, JSON.stringify(gate, null, 2));
  }

  it('accepts smoke: "pass" for a code bundle and smoke: "skipped-docs-only" for a docs bundle', () => {
    const out = join(root, 'vsmoke-ok');
    const code = makeRepo('vsmoke-code', 'feat/vsmoke-code', [['focus-tiger/src/v.js', 'v\n']]);
    const docs = makeRepo('vsmoke-docs', 'docs/vsmoke-docs', [['focus-tiger/docs/v.md', 'v\n']]);
    const stub = join(root, 'vsmoke-pass.cjs');
    writeFileSync(stub, 'process.exit(0);\n');
    const cmd = JSON.stringify(process.execPath) + ' ' + JSON.stringify(stub);
    const rc = spawnSync(process.execPath, [join(toolsDir, 'pack-bundle.mjs'), '--base', 'develop', '--out-dir', out, '--smoke-cmd', cmd], {
      cwd: code,
      encoding: 'utf8',
      env: env()
    });
    assert.equal(rc.status, 0, rc.stdout + rc.stderr);
    assert.equal(pack(docs, ['--base', 'develop', '--out-dir', out]).status, 0);
    assert.equal(JSON.parse(readFileSync(join(out, 'feat-vsmoke-code.gate.json'), 'utf8')).smoke, 'pass');
    assert.equal(JSON.parse(readFileSync(join(out, 'docs-vsmoke-docs.gate.json'), 'utf8')).smoke, 'skipped-docs-only');
    // The stand-in --smoke-cmd is recorded as smokeCommand; normalize it so this
    // case still asserts that smoke: "pass" itself is accepted.
    editGate(out, 'feat-vsmoke-code', (g) => {
      g.smokeCommand = 'npm run test:smoke';
    });
    const r = verify(code, out);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });

  it('rejects a missing smoke field and an invalid smoke value', () => {
    const out = join(root, 'vsmoke-missing');
    const docs = makeRepo('vsmoke-missing-docs', 'docs/vsmoke-missing', [['focus-tiger/docs/m.md', 'm\n']]);
    assert.equal(pack(docs, ['--base', 'develop', '--out-dir', out]).status, 0);
    editGate(out, 'docs-vsmoke-missing', (g) => delete g.smoke);
    let r = verify(docs, out);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /smoke must be "pass" or "skipped-docs-only"/);
    assert.match(r.stderr, /\(missing\)/);
    editGate(out, 'docs-vsmoke-missing', (g) => {
      g.smoke = 'failed';
    });
    r = verify(docs, out);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /"failed"/);
  });

  it('rejects a code bundle whose receipt claims skipped-docs-only', () => {
    const out = join(root, 'vsmoke-lie');
    const code = makeRepo('vsmoke-lie-code', 'feat/vsmoke-lie', [['focus-tiger/cloud/v.js', 'v\n']]);
    const stub = join(root, 'vsmoke-lie-pass.cjs');
    writeFileSync(stub, 'process.exit(0);\n');
    const rc = pack(code, ['--base', 'develop', '--out-dir', out, '--smoke-cmd', JSON.stringify(process.execPath) + ' ' + JSON.stringify(stub)]);
    assert.equal(rc.status, 0, rc.stdout + rc.stderr);
    editGate(out, 'feat-vsmoke-lie', (g) => {
      g.smoke = 'skipped-docs-only';
    });
    const r = verify(code, out);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /must be "pass"/);
  });
});

describe('bundle:pack smoke output buffer (ENOBUFS guard)', () => {
  it('DEFAULT_MAX_BUFFER_BYTES is at least 64 MiB', () => {
    assert.equal(typeof DEFAULT_MAX_BUFFER_BYTES, 'number');
    assert.ok(DEFAULT_MAX_BUFFER_BYTES >= 64 * 1024 * 1024, 'maxBuffer must be >= 64 MiB, got ' + DEFAULT_MAX_BUFFER_BYTES);
  });

  it('every spawnSync in pack-bundle.mjs passes an explicit maxBuffer', () => {
    const src = readFileSync(join(SCRIPT_DIR, 'pack-bundle.mjs'), 'utf8');
    const calls = src.match(/spawnSync\(/g) || [];
    assert.ok(calls.length >= 3, 'expected the smoke and helper spawnSync calls');
    const withBuffer = src.match(/spawnSync\([^;]*?maxBuffer: DEFAULT_MAX_BUFFER_BYTES/g) || [];
    assert.equal(withBuffer.length, calls.length, 'each spawnSync call must set maxBuffer: DEFAULT_MAX_BUFFER_BYTES');
  });

  it('a passing smoke command that prints ~2.2 MiB of stdout packs cleanly without ENOBUFS', () => {
    const dir = makeRepo('smoke-big-output', 'feat/smoke-big-output', [['focus-tiger/src/big.js', 'x\n']]);
    const out = join(root, 'out-smoke-big-output');
    const script = join(root, 'big-output-smoke.cjs');
    const bytes = Math.round(2.2 * 1024 * 1024);
    writeFileSync(
      script,
      "const line = 'smoke output line '.padEnd(127, '.') + '\\n';\n" +
        'const chunk = line.repeat(512);\n' +
        'let written = 0;\n' +
        'while (written < ' + bytes + ') { process.stdout.write(chunk); written += chunk.length; }\n' +
        "process.stderr.write('smoke stderr tail\\n');\n" +
        'process.exit(0);\n'
    );
    const cmd = JSON.stringify(process.execPath) + ' ' + JSON.stringify(script);
    const r = spawnSync(process.execPath, [join(toolsDir, 'pack-bundle.mjs'), '--base', 'develop', '--out-dir', out, '--smoke-cmd', cmd], {
      cwd: dir,
      encoding: 'utf8',
      env: env(),
      maxBuffer: 64 * 1024 * 1024
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout + r.stderr, /ENOBUFS/);
    assert.match(r.stdout, /smoke OK/);
    const gate = JSON.parse(readFileSync(join(out, 'feat-smoke-big-output.gate.json'), 'utf8'));
    assert.equal(gate.smoke, 'pass');
    assert.deepEqual(gate.changedFiles, ['focus-tiger/src/big.js']);
    assert.ok(existsSync(join(out, 'feat-smoke-big-output.bundle')));
  });
});

describe('bundle prerequisites', () => {
  const A = 'a'.repeat(40);
  const B = 'b'.repeat(40);
  const C = 'c'.repeat(40);
  const D = 'd'.repeat(40);

  it('parses a single prerequisite ref', () => {
    assert.deepEqual(
      parseBundlePrerequisites(['The bundle requires this ref:', A + ' ', 'The bundle uses this hash algorithm: sha1'].join('\n')),
      [A]
    );
    assert.deepEqual(parseBundlePrerequisites('The bundle requires these 1 refs:\n' + A), [A]);
  });

  it('parses multiple prerequisite refs with messages, whitespace, blank lines and CRLF', () => {
    assert.deepEqual(
      parseBundlePrerequisites(['The bundle requires these 2 refs:', A + ' Merge pull request #1', B + '\trefs/heads/develop'].join('\n')),
      [A, B]
    );
    const text = [
      '',
      '  The bundle requires these 3 refs:  ',
      '',
      '  ' + C + ' third ',
      '\t',
      A,
      '',
      B + ' second',
      '',
      'The bundle uses this hash algorithm: sha1',
      D
    ].join('\r\n');
    assert.deepEqual(parseBundlePrerequisites(text), [C, A, B]);

    const twelve = Array.from({ length: 12 }, (_, i) => (i + 1).toString(16).padStart(40, '0'));
    assert.deepEqual(parseBundlePrerequisites(['The bundle requires these 12 refs:', ...twelve].join('\n')), twelve);
  });

  it('parses SHA-256 and SHA-1 prerequisites and rejects malformed hashes', () => {
    const x = '1'.repeat(64);
    const y = 'abcdef'.repeat(10) + 'abcd';
    assert.equal(y.length, 64);
    assert.deepEqual(
      parseBundlePrerequisites('The bundle requires these 2 refs:\n' + x + ' one\n' + y.toUpperCase() + '\nThe bundle uses this hash algorithm: sha256\n'),
      [x, y]
    );
    assert.deepEqual(parseBundlePrerequisites('The bundle requires this ref:\n' + A), [A]);
    for (const bad of ['a'.repeat(39), 'a'.repeat(41), 'a'.repeat(63), 'a'.repeat(65), 'g'.repeat(40)]) {
      assert.deepEqual(parseBundlePrerequisites('The bundle requires this ref:\n' + bad), []);
    }
  });

  it('stops at the next section and ignores refs listed elsewhere', () => {
    const text = [
      'example.bundle is okay',
      'The bundle contains these 2 refs:',
      C + ' refs/heads/one',
      D + ' refs/heads/two',
      'The bundle requires this ref:',
      A,
      'The bundle records a complete history.',
      B
    ].join('\n');
    assert.deepEqual(parseBundlePrerequisites(text), [A]);
    assert.deepEqual(
      parseBundlePrerequisites(['The bundle requires these 2 refs:', A, B, 'The bundle uses this filter: blob:none', C].join('\n')),
      [A, B]
    );
  });

  it('supports alternate Git wording and deduplicates while preserving order', () => {
    const text = [
      'The bundle requires 2 prerequisite commits:',
      B,
      A,
      '',
      'The bundle requires the following refs:',
      B,
      C,
      'Repository lacks these prerequisite commits:',
      A.toUpperCase(),
      D
    ].join('\n');
    assert.deepEqual(parseBundlePrerequisites(text), [B, A, C, D]);
    assert.deepEqual(parseBundlePrerequisites('This bundle requires the following commits:\n' + A), [A]);
  });

  it('returns an empty list when there are no prerequisites', () => {
    for (const empty of ['', null, undefined, '   ']) assert.deepEqual(parseBundlePrerequisites(empty), []);
    assert.deepEqual(
      parseBundlePrerequisites(
        ['example.bundle is okay', 'The bundle contains this ref:', A + ' refs/heads/develop', 'The bundle records a complete history.', 'The bundle uses this hash algorithm: sha1'].join('\n')
      ),
      []
    );
  });

  it('verifies real bundles with zero, one, two and three prerequisites', () => {
    const dirRoot = mkdtempSync(join('/tmp', 'pack-bundle-multi-prereqs-'));
    try {
      const dir = join(dirRoot, 'repo');
      const out = join(dirRoot, 'out');
      mkdirSync(out);
      git(dirRoot, 'init', '-q', '-b', 'develop', dir);
      git(dir, 'config', 'user.email', 'test@example.com');
      git(dir, 'config', 'user.name', 'Test');
      git(dir, 'config', 'commit.gpgsign', 'false');
      commit(dir, 'README.md', 'base\n', 'init');

      const full = join(dirRoot, 'full.bundle');
      git(dir, 'bundle', 'create', full, 'develop');
      const fullInfo = inspectBundle(full, { repoCwd: dir });
      assert.deepEqual(fullInfo.prerequisites, []);
      assert.deepEqual(fullInfo.changedFiles, ['README.md']);

      git(dir, 'checkout', '-q', '-b', 'feat/merged');
      commit(dir, 'feature.txt', 'feature\n', 'feature');
      const single = join(dirRoot, 'single.bundle');
      git(dir, 'bundle', 'create', single, 'develop..feat/merged');
      const singleInfo = inspectBundle(single, { repoCwd: dir });
      assert.deepEqual(singleInfo.prerequisites, [git(dir, 'rev-parse', 'develop')]);
      assert.deepEqual(singleInfo.changedFiles, ['feature.txt']);

      const mergeBase = () => {
        git(dir, 'checkout', '-q', 'develop');
        const n = git(dir, 'rev-list', '--count', 'develop');
        commit(dir, 'upstream-' + n + '.txt', 'upstream\n', 'advance develop ' + n);
        git(dir, 'checkout', '-q', 'feat/merged');
        git(dir, 'merge', '--no-ff', '-q', '-m', 'Merge develop into feature', 'develop');
      };
      mergeBase();

      const check = (bundle, expectedPrereqs) => {
        const v = spawnSync('git', ['bundle', 'verify', bundle], { cwd: dir, encoding: 'utf8', env: env() });
        assert.equal(v.status, 0, v.stderr);
        const parsed = parseBundlePrerequisites(v.stdout + '\n' + v.stderr);
        assert.equal(parsed.length, expectedPrereqs);
        const info = inspectBundle(bundle, { repoCwd: dir });
        assert.deepEqual(info.prerequisites, parsed);
        const expected = git(dir, 'diff', '--name-only', 'develop...feat/merged').split('\n').filter(Boolean).sort();
        assert.deepEqual(info.changedFiles, expected);
        return info;
      };

      const packed = pack(dir, ['--base', 'develop', '--out-dir', out]);
      assert.equal(packed.status, 0, packed.stdout + packed.stderr);
      const bundle = join(out, 'feat-merged.bundle');
      assert.deepEqual(check(bundle, 2).changedFiles, ['feature.txt']);
      const errors = [];
      assert.equal(verifyDir(out, { repoCwd: dir, log() {}, err: (m) => errors.push(m) }), 0, errors.join('\n'));
      const cli = pack(dir, ['--verify-dir', out]);
      assert.equal(cli.status, 0, cli.stdout + cli.stderr);

      // A receipt that omits a changed file must still be rejected.
      const gatePath = join(out, 'feat-merged.gate.json');
      const original = readFileSync(gatePath, 'utf8');
      writeFileSync(gatePath, JSON.stringify({ ...JSON.parse(original), changedFiles: [] }));
      const mismatch = pack(dir, ['--verify-dir', out]);
      assert.equal(mismatch.status, 1);
      assert.match(mismatch.stderr, /changedFiles in receipt do not match/);
      writeFileSync(gatePath, original);

      commit(dir, 'later.txt', 'later\n', 'later feature');
      mergeBase();
      const three = join(dirRoot, 'three.bundle');
      git(dir, 'bundle', 'create', three, 'develop..feat/merged');
      assert.deepEqual(check(three, 3).changedFiles, ['feature.txt', 'later.txt']);

      git(dir, 'checkout', '-q', 'develop');
      commit(dir, 'upstream-final.txt', 'upstream\n', 'develop advances again');
      git(dir, 'checkout', '-q', 'feat/merged');
      const advanced = join(dirRoot, 'advanced.bundle');
      git(dir, 'bundle', 'create', advanced, 'develop..feat/merged');
      assert.deepEqual(check(advanced, 3).changedFiles, ['feature.txt', 'later.txt']);
    } finally {
      rmSync(dirRoot, { recursive: true, force: true });
    }
  });

  it('combines divergent prerequisites when no prerequisite contains all others', () => {
    const dirRoot = mkdtempSync(join('/tmp', 'pack-bundle-divergent-prereqs-'));
    try {
      const dir = join(dirRoot, 'repo');
      const out = join(dirRoot, 'out');
      git(dirRoot, 'init', '-q', '-b', 'develop', dir);
      git(dir, 'config', 'user.email', 'test@example.com');
      git(dir, 'config', 'user.name', 'Test');
      git(dir, 'config', 'commit.gpgsign', 'false');
      commit(dir, 'README.md', 'base\n', 'init');
      git(dir, 'branch', 'left');
      git(dir, 'branch', 'right');
      git(dir, 'checkout', '-q', 'left');
      commit(dir, 'left.txt', 'left\n', 'left');
      git(dir, 'checkout', '-q', 'right');
      commit(dir, 'right.txt', 'right\n', 'right');
      git(dir, 'checkout', '-q', 'develop');
      git(dir, 'merge', '--no-ff', '-q', '-m', 'base joins left', 'left');
      git(dir, 'merge', '--no-ff', '-q', '-m', 'base joins right', 'right');
      git(dir, 'checkout', '-q', '-b', 'feat/divergent', 'left');
      commit(dir, 'feature.txt', 'feature\n', 'feature');
      git(dir, 'merge', '--no-ff', '-q', '-m', 'feature joins right', 'right');

      const packed = pack(dir, ['--base', 'develop', '--out-dir', out]);
      assert.equal(packed.status, 0, packed.stdout + packed.stderr);
      const info = inspectBundle(join(out, 'feat-divergent.bundle'), { repoCwd: dir });
      assert.ok(info.prerequisites.length >= 2);
      assert.deepEqual(info.changedFiles, ['feature.txt']);
      const v = pack(dir, ['--verify-dir', out]);
      assert.equal(v.status, 0, v.stdout + v.stderr);
    } finally {
      rmSync(dirRoot, { recursive: true, force: true });
    }
  });
});
