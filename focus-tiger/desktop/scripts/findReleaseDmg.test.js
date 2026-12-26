/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  findReleaseDmg,
  listReleaseDmgs,
  resolveReleaseDmg
} from './findReleaseDmg.js';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const releaseDir = path.join(scriptsDir, '..', 'release');

function withTempDir(fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'find-release-dmg-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('desktop findReleaseDmg (reject ambiguous)', () => {
  it('returns empty string when release dir is missing or has no .dmg', () => {
    withTempDir((dir) => {
      assert.equal(findReleaseDmg(path.join(dir, 'missing')), '');
      writeFileSync(path.join(dir, 'Samatia.dmg.blockmap'), '');
      writeFileSync(path.join(dir, 'latest-mac.yml'), '');
      assert.equal(findReleaseDmg(dir), '');
    });
  });

  it('returns the single .dmg path and ignores zip / blockmap / yml', () => {
    withTempDir((dir) => {
      writeFileSync(path.join(dir, 'Samatia-0.0.0-arm64.dmg'), '');
      writeFileSync(path.join(dir, 'Samatia-0.0.0-arm64.dmg.blockmap'), '');
      writeFileSync(path.join(dir, 'Samatia-0.0.0-arm64-mac.zip'), '');
      writeFileSync(path.join(dir, 'latest-mac.yml'), '');
      mkdirSync(path.join(dir, 'folder.dmg'));
      assert.deepEqual(listReleaseDmgs(dir), ['Samatia-0.0.0-arm64.dmg']);
      assert.equal(findReleaseDmg(dir), path.join(dir, 'Samatia-0.0.0-arm64.dmg'));
    });
  });

  it('throws and lists every conflicting .dmg (sorted) when more than one exists', () => {
    withTempDir((dir) => {
      writeFileSync(path.join(dir, 'Samatia-prep-arm64.dmg'), '');
      writeFileSync(path.join(dir, 'Samatia-0.0.0-arm64.dmg'), '');
      writeFileSync(path.join(dir, 'Samatia-old.dmg'), '');
      writeFileSync(path.join(dir, 'Samatia-0.0.0-arm64.dmg.blockmap'), '');
      writeFileSync(path.join(dir, 'Samatia-0.0.0-arm64-mac.zip'), '');
      writeFileSync(path.join(dir, 'latest-mac.yml'), '');
      assert.throws(
        () => findReleaseDmg(dir),
        (err) => {
          assert.equal(err.code, 'FT_AMBIGUOUS_RELEASE_DMG');
          assert.deepEqual(err.candidates, [
            'Samatia-0.0.0-arm64.dmg',
            'Samatia-old.dmg',
            'Samatia-prep-arm64.dmg'
          ]);
          for (const name of err.candidates) assert.ok(err.message.includes(name), name);
          assert.ok(!err.message.includes('.blockmap'));
          assert.ok(!err.message.includes('.zip'));
          assert.match(err.message, /refusing to guess/);
          assert.match(err.message, /Remove stale \.dmg files/);
          assert.match(err.message, /pass the DMG path explicitly/);
          return true;
        }
      );
    });
  });

  it('explicit path wins even when several DMGs exist; otherwise discovery applies', () => {
    withTempDir((dir) => {
      writeFileSync(path.join(dir, 'a.dmg'), '');
      writeFileSync(path.join(dir, 'b.dmg'), '');
      const explicit = path.join(dir, 'b.dmg');
      assert.equal(resolveReleaseDmg(dir, explicit), explicit);
      assert.throws(() => resolveReleaseDmg(dir, undefined), { code: 'FT_AMBIGUOUS_RELEASE_DMG' });
      assert.throws(() => resolveReleaseDmg(dir, ''), { code: 'FT_AMBIGUOUS_RELEASE_DMG' });
      rmSync(path.join(dir, 'b.dmg'));
      assert.equal(resolveReleaseDmg(dir, undefined), path.join(dir, 'a.dmg'));
    });
  });
});

describe('notarize / staple prep scripts refuse ambiguous release/', () => {
  const createdReleaseDir = !existsSync(releaseDir);
  const fixtures = ['ft-test-ambiguous-a.dmg', 'ft-test-ambiguous-b.dmg', 'ft-test-ambiguous.dmg.blockmap'];

  before(() => {
    assert.ok(createdReleaseDir, 'desktop/release already exists; refusing to touch it');
    mkdirSync(releaseDir);
    for (const name of fixtures) writeFileSync(path.join(releaseDir, name), '');
  });

  after(() => {
    if (createdReleaseDir) rmSync(releaseDir, { recursive: true, force: true });
  });

  for (const [script, label] of [
    ['notarizePrepDmg.js', 'notarize prep'],
    ['staplePrepArtifacts.js', 'staple prep']
  ]) {
    it(`${script} exits 1 with the conflicting names when no path is given`, () => {
      const run = spawnSync(process.execPath, [path.join(scriptsDir, script)], {
        encoding: 'utf8',
        env: { ...process.env, FT_PREP_SKIP_UPDATER_ARTIFACTS: '1' }
      });
      assert.equal(run.status, 1, run.stderr);
      assert.ok(run.stderr.includes(`${label}: ambiguous DMG: 2 .dmg files`), run.stderr);
      assert.ok(run.stderr.includes('ft-test-ambiguous-a.dmg'), run.stderr);
      assert.ok(run.stderr.includes('ft-test-ambiguous-b.dmg'), run.stderr);
    });

    it(`${script} honours an explicit DMG path argument despite several DMGs`, () => {
      const explicit = path.join(releaseDir, 'ft-test-does-not-exist.dmg');
      const run = spawnSync(process.execPath, [path.join(scriptsDir, script), explicit], {
        encoding: 'utf8',
        env: { ...process.env, FT_PREP_SKIP_UPDATER_ARTIFACTS: '1' }
      });
      assert.ok(!run.stderr.includes('ambiguous DMG'), run.stderr);
    });
  }
});
