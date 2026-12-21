/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * F-157 · macOS auto-update artifacts (zip + latest-mac.yml).
 * electron-updater on macOS needs a .zip listed in latest-mac.yml; the zip
 * must be built from the stapled .app, after staple:prep.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  evaluateMacUpdaterPackConfig,
  macUpdaterZipBuilderArgs,
  parseLatestMacYml,
  renderLatestMacYml,
  sha512Base64,
  verifyMacUpdaterArtifacts
} from './scripts/macUpdaterArtifacts.js';

const desktopDir = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(desktopDir, rel), 'utf8');

describe('mac updater packaging config (F-157)', () => {
  it('desktop/package.json declares both dmg and zip arm64 mac targets', () => {
    const pkg = JSON.parse(read('package.json'));
    assert.deepEqual(evaluateMacUpdaterPackConfig(pkg), { ok: true, errors: [] });
    const targets = pkg.build.mac.target;
    for (const name of ['dmg', 'zip']) {
      const row = targets.find((t) => t.target === name);
      assert.ok(row, `missing ${name}`);
      assert.deepEqual(row.arch, ['arm64']);
    }
  });

  it('flags a dmg-only mac target', () => {
    const res = evaluateMacUpdaterPackConfig({
      build: { mac: { target: [{ target: 'dmg', arch: ['arm64'] }] } }
    });
    assert.equal(res.ok, false);
    assert.match(res.errors.join(' '), /zip/);
  });

  it('pack.js keeps building only the dmg, so no pre-staple zip is produced', () => {
    const pack = read('scripts/pack.js');
    assert.match(pack, /'electron-builder', '--mac', 'dmg', '--arm64'\]/);
    assert.match(pack, /'--mac', 'dmg', '--arm64', '--prepackaged'/);
    assert.doesNotMatch(pack, /'--mac', 'zip'/);
  });

  it('zip builder uses the prepackaged stapled app and never publishes', () => {
    assert.deepEqual(macUpdaterZipBuilderArgs('/x/Samatia.app'), [
      'exec',
      '--',
      'electron-builder',
      '--mac',
      'zip',
      '--arm64',
      '--prepackaged',
      '/x/Samatia.app',
      '--publish',
      'never'
    ]);
  });

  it('staple:prep builds updater artifacts after stapling, and notarize still targets the dmg', () => {
    const staple = read('scripts/staplePrepArtifacts.js');
    const stapleAt = staple.indexOf('stapleArtifactsWithXcrun([dmg, app])');
    const failAt = staple.indexOf('stapled.some((row) => !row.ok)');
    const zipAt = staple.indexOf('buildMacUpdaterArtifacts.js');
    assert.ok(stapleAt > 0 && failAt > stapleAt && zipAt > failAt);
    assert.match(staple, /FT_PREP_SKIP_UPDATER_ARTIFACTS/);
    assert.doesNotMatch(read('scripts/notarizePrepDmg.js'), /\.zip/);
    const pkg = JSON.parse(read('package.json'));
    assert.equal(pkg.scripts['updater:prep'], 'node scripts/buildMacUpdaterArtifacts.js');
  });
});

describe('latest-mac.yml (F-157)', () => {
  function tmpRelease(zipBody = 'zip-bytes') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-mac-updater-'));
    fs.writeFileSync(path.join(dir, 'Samatia-0.0.0-arm64-mac.zip'), zipBody);
    return dir;
  }

  it('renders a yml whose files[0] is the zip and round-trips through the parser', () => {
    const text = renderLatestMacYml({
      version: '0.0.1',
      fileName: 'Samatia-0.0.1-arm64-mac.zip',
      sha512: 'abc==',
      size: 12,
      releaseDate: '2026-12-21T00:00:00.000Z'
    });
    const info = parseLatestMacYml(text);
    assert.equal(info.version, '0.0.1');
    assert.equal(info.path, 'Samatia-0.0.1-arm64-mac.zip');
    assert.deepEqual(info.files, [{ url: 'Samatia-0.0.1-arm64-mac.zip', sha512: 'abc==', size: 12 }]);
  });

  it('accepts a yml that lists an existing zip with matching sha512', () => {
    const dir = tmpRelease();
    const zip = path.join(dir, 'Samatia-0.0.0-arm64-mac.zip');
    fs.writeFileSync(
      path.join(dir, 'latest-mac.yml'),
      renderLatestMacYml({
        version: '0.0.0',
        fileName: path.basename(zip),
        sha512: sha512Base64(zip),
        size: fs.statSync(zip).size,
        releaseDate: new Date().toISOString()
      })
    );
    const res = verifyMacUpdaterArtifacts(dir, fs.readdirSync);
    assert.equal(res.ok, true, res.error);
  });

  it('rejects a dmg-only yml (the pre-fix feed shape)', () => {
    const dir = tmpRelease();
    fs.writeFileSync(
      path.join(dir, 'latest-mac.yml'),
      'version: 0.0.0\nfiles:\n  - url: Samatia-0.0.0-arm64.dmg\n    sha512: x\npath: Samatia-0.0.0-arm64.dmg\n'
    );
    const res = verifyMacUpdaterArtifacts(dir, fs.readdirSync);
    assert.equal(res.ok, false);
    assert.match(res.error, /no \.zip/);
  });

  it('rejects a missing yml and a sha512 mismatch', () => {
    const dir = tmpRelease();
    assert.equal(verifyMacUpdaterArtifacts(dir, fs.readdirSync).ok, false);
    const zip = path.join(dir, 'Samatia-0.0.0-arm64-mac.zip');
    fs.writeFileSync(
      path.join(dir, 'latest-mac.yml'),
      renderLatestMacYml({
        version: '0.0.0',
        fileName: path.basename(zip),
        sha512: sha512Base64(zip),
        size: 1,
        releaseDate: 'x'
      })
    );
    fs.writeFileSync(zip, 'rebuilt-after-staple');
    const res = verifyMacUpdaterArtifacts(dir, fs.readdirSync);
    assert.equal(res.ok, false);
    assert.match(res.error, /sha512 mismatch/);
  });
});
