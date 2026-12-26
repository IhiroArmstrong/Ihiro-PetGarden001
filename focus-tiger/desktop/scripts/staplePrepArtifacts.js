/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Staples Apple's notarization ticket onto the prep DMG and packaged .app,
 * then builds the mac auto-update zip + latest-mac.yml from the stapled .app
 * (F-157; skip with FT_PREP_SKIP_UPDATER_ARTIFACTS=1).
 * Requires a prior successful `notarytool submit --wait` (see notarizePrepDmg.js).
 * Uses Command Line Tools via `xcrun stapler` — full Xcode is not required.
 */

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  findPackagedMacApp,
  stapleArtifactsWithXcrun
} from '../../src/core/packSignatureInspect.js';
import { resolveReleaseDmg } from './findReleaseDmg.js';

const desktopDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const releaseDir = path.join(desktopDir, 'release');

let dmg;
try {
  dmg = resolveReleaseDmg(releaseDir, process.argv[2]);
} catch (err) {
  if (err && err.code === 'FT_AMBIGUOUS_RELEASE_DMG') {
    console.error(`staple prep: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
const app = process.argv[3] || findPackagedMacApp(releaseDir);

if (!dmg) {
  console.error('staple prep: no DMG in desktop/release');
  process.exit(1);
}
if (!app) {
  console.error('staple prep: no .app in desktop/release/mac-arm64');
  process.exit(1);
}

const stapled = stapleArtifactsWithXcrun([dmg, app]);
for (const row of stapled) {
  if (row.text) process.stdout.write(`${row.text}\n`);
  console.log(`staple prep: ${row.ok ? 'ok' : 'failed'} ${row.path}`);
}
if (stapled.some((row) => !row.ok)) process.exit(1);

const recorded = spawnSync(process.execPath, [path.join(desktopDir, 'scripts/recordPackSignature.js')], {
  cwd: desktopDir,
  stdio: 'inherit'
});
if ((recorded.status ?? 0) !== 0) process.exit(recorded.status ?? 1);

// F-157: the mac auto-update zip must contain the stapled .app, so build it
// (plus latest-mac.yml) only after stapling. Skip with FT_PREP_SKIP_UPDATER_ARTIFACTS=1.
if (process.env.FT_PREP_SKIP_UPDATER_ARTIFACTS !== '1') {
  const updater = spawnSync(
    process.execPath,
    [path.join(desktopDir, 'scripts/buildMacUpdaterArtifacts.js'), app],
    { cwd: desktopDir, stdio: 'inherit' }
  );
  if ((updater.status ?? 0) !== 0) process.exit(updater.status ?? 1);
}
process.exit(0);