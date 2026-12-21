/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * F-157 · Build the macOS auto-update ZIP + latest-mac.yml from the stapled .app.
 *
 * Run AFTER `npm run staple:prep` (staplePrepArtifacts.js calls this
 * automatically unless FT_PREP_SKIP_UPDATER_ARTIFACTS=1).
 *   npm run updater:prep
 *
 * Steps:
 *   1. electron-builder --mac zip --arm64 --prepackaged <stapled .app> --publish never
 *   2. If latest-mac.yml was not written, or does not match the zip sha512,
 *      write it here (version from the app's Info.plist, sha512 of the zip).
 *   3. Verify latest-mac.yml lists an existing .zip with a matching sha512.
 *
 * Output: desktop/release/*.zip (+ .zip.blockmap) and desktop/release/latest-mac.yml.
 * Upload the zip, its blockmap and latest-mac.yml next to the DMG on the feed.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findPackagedMacApp } from '../../src/core/packSignatureInspect.js';
import {
  MAC_UPDATE_CHANNEL_FILE,
  findReleaseMacZip,
  macUpdaterZipBuilderArgs,
  renderLatestMacYml,
  sha512Base64,
  verifyMacUpdaterArtifacts
} from './macUpdaterArtifacts.js';

const desktopDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const releaseDir = path.join(desktopDir, 'release');

if (process.platform !== 'darwin') {
  console.error('updater artifacts: macOS only (needs the packaged .app)');
  process.exit(1);
}

const app = process.argv[2] || findPackagedMacApp(releaseDir);
if (!app || !existsSync(app)) {
  console.error('updater artifacts: no .app in desktop/release/mac-arm64');
  process.exit(1);
}

const stapled = spawnSync('xcrun', ['stapler', 'validate', app], { encoding: 'utf8' });
if (stapled.status !== 0) {
  console.warn(
    'updater artifacts: warning — stapler validate did not pass for the .app; the zip will carry an unstapled app'
  );
}

const built = spawnSync('npm', macUpdaterZipBuilderArgs(app), {
  cwd: desktopDir,
  stdio: 'inherit',
  shell: false
});
if (built.status !== 0) {
  console.error(`updater artifacts: electron-builder zip failed (exit ${built.status})`);
  process.exit(built.status ?? 1);
}

const zip = findReleaseMacZip(releaseDir, readdirSync);
if (!zip) {
  console.error('updater artifacts: no *-mac*.zip in desktop/release after electron-builder');
  process.exit(1);
}

let check = verifyMacUpdaterArtifacts(releaseDir, readdirSync);
if (!check.ok || path.resolve(check.zip) !== path.resolve(zip)) {
  const plist = path.join(app, 'Contents', 'Info.plist');
  const ver = spawnSync(
    '/usr/libexec/PlistBuddy',
    ['-c', 'Print :CFBundleShortVersionString', plist],
    { encoding: 'utf8' }
  );
  const version = String(ver.stdout || '').trim();
  if (ver.status !== 0 || !version) {
    console.error(`updater artifacts: cannot read CFBundleShortVersionString from ${plist}`);
    process.exit(1);
  }
  writeFileSync(
    path.join(releaseDir, MAC_UPDATE_CHANNEL_FILE),
    renderLatestMacYml({
      version,
      fileName: path.basename(zip),
      sha512: sha512Base64(zip),
      size: statSync(zip).size,
      releaseDate: new Date().toISOString()
    })
  );
  console.log(`updater artifacts: wrote ${MAC_UPDATE_CHANNEL_FILE} (version ${version})`);
  check = verifyMacUpdaterArtifacts(releaseDir, readdirSync);
}

if (!check.ok) {
  console.error(`updater artifacts: ${check.error}`);
  process.exit(1);
}
console.log(`updater artifacts: ok zip=${path.basename(check.zip)} ${MAC_UPDATE_CHANNEL_FILE}`);
