/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * F-157 · macOS auto-update artifacts.
 *
 * electron-updater on macOS (Squirrel.Mac) installs updates from a ZIP, never
 * from the DMG: electron-updater 6.8.9 MacUpdater throws
 * ERR_UPDATER_ZIP_FILE_NOT_FOUND when latest-mac.yml lists no .zip.
 * electron-builder 26 only writes latest-mac.yml when a publish provider is
 * configured (or auto-detected). This repo configures none, and projectDir is
 * desktop/, so the GitHub remote at the repo root is not detected either.
 *
 * The ZIP must contain the stapled .app, so it is built after
 * `staple:prep`, from the already stapled release/mac-arm64/Samatia.app via
 * `--prepackaged` (electron-builder does not re-sign a prepackaged app).
 * `xcrun stapler` cannot staple a .zip; the ticket lives inside the .app.
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

export const MAC_UPDATE_CHANNEL_FILE = 'latest-mac.yml';

/** electron-builder args: zip the stapled prepackaged app, never publish. */
export function macUpdaterZipBuilderArgs(appPath) {
  return [
    'exec',
    '--',
    'electron-builder',
    '--mac',
    'zip',
    '--arm64',
    '--prepackaged',
    appPath,
    '--publish',
    'never'
  ];
}

function macTargets(pkg) {
  const target = pkg?.build?.mac?.target;
  if (target == null) return [];
  return (Array.isArray(target) ? target : [target]).map((t) =>
    typeof t === 'string' ? t : String(t?.target || '')
  );
}

/** Config problems that would leave mac auto-update without a ZIP. */
export function evaluateMacUpdaterPackConfig(pkg) {
  const errors = [];
  const targets = macTargets(pkg);
  if (!targets.includes('dmg')) errors.push('build.mac.target must keep dmg (first install)');
  if (!targets.includes('zip')) errors.push('build.mac.target must include zip (electron-updater on macOS)');
  return errors.length ? { ok: false, errors } : { ok: true, errors: [] };
}

function yamlScalar(value) {
  const s = String(value);
  return /^[A-Za-z0-9._\-/]+$/.test(s) && !/^[-.]/.test(s) ? s : JSON.stringify(s);
}

/**
 * Same shape electron-builder writes for the mac zip:
 * files[0] is the zip, path/sha512 mirror it (electron-updater >= 2.15 reads files).
 */
export function renderLatestMacYml({ version, fileName, sha512, size, releaseDate }) {
  return [
    `version: ${yamlScalar(version)}`,
    'files:',
    `  - url: ${yamlScalar(fileName)}`,
    `    sha512: ${sha512}`,
    `    size: ${Number(size)}`,
    `path: ${yamlScalar(fileName)}`,
    `sha512: ${sha512}`,
    `releaseDate: ${JSON.stringify(releaseDate)}`,
    ''
  ].join('\n');
}

export function sha512Base64(filePath) {
  return createHash('sha512').update(readFileSync(filePath)).digest('base64');
}

/** Minimal reader for the latest-mac.yml shape above. */
export function parseLatestMacYml(text) {
  const out = { version: '', files: [], path: '', sha512: '' };
  let inFiles = false;
  let current = null;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const unquote = (v) => v.trim().replace(/^['"]|['"]$/g, '');
    if (/^files:\s*$/.test(line)) {
      inFiles = true;
      continue;
    }
    if (inFiles) {
      const item = line.match(/^\s+-\s+url:\s*(.+)$/);
      if (item) {
        current = { url: unquote(item[1]) };
        out.files.push(current);
        continue;
      }
      const prop = line.match(/^\s+(sha512|size):\s*(.+)$/);
      if (prop && current) {
        current[prop[1]] = prop[1] === 'size' ? Number(prop[2]) : unquote(prop[2]);
        continue;
      }
      if (/^\s/.test(line)) continue;
      inFiles = false;
    }
    const top = line.match(/^(version|path|sha512):\s*(.+)$/);
    if (top) out[top[1]] = unquote(top[2]);
  }
  return out;
}

/** Newest mac zip in releaseDir (ignore .blockmap). */
export function findReleaseMacZip(releaseDir, readdir) {
  if (!existsSync(releaseDir)) return '';
  const names = readdir(releaseDir)
    .filter((n) => n.endsWith('.zip') && n.includes('-mac'))
    .map((n) => ({ n, m: statSync(path.join(releaseDir, n)).mtimeMs }))
    .sort((a, b) => b.m - a.m);
  return names.length ? path.join(releaseDir, names[0].n) : '';
}

/**
 * Check latest-mac.yml points at an existing zip whose sha512 matches.
 * @returns {{ ok: true, zip: string } | { ok: false, error: string }}
 */
export function verifyMacUpdaterArtifacts(releaseDir, readdir) {
  const ymlPath = path.join(releaseDir, MAC_UPDATE_CHANNEL_FILE);
  if (!existsSync(ymlPath)) return { ok: false, error: `${MAC_UPDATE_CHANNEL_FILE} missing in ${releaseDir}` };
  const info = parseLatestMacYml(readFileSync(ymlPath, 'utf8'));
  const zipEntry = info.files.find((f) => String(f.url || '').endsWith('.zip'));
  if (!zipEntry) {
    return { ok: false, error: `${MAC_UPDATE_CHANNEL_FILE} lists no .zip (electron-updater would fail with ERR_UPDATER_ZIP_FILE_NOT_FOUND)` };
  }
  const zipPath = path.join(releaseDir, path.basename(zipEntry.url));
  if (!existsSync(zipPath)) return { ok: false, error: `zip listed in ${MAC_UPDATE_CHANNEL_FILE} not found: ${zipPath}` };
  const actual = sha512Base64(zipPath);
  if (zipEntry.sha512 !== actual) {
    return { ok: false, error: `sha512 mismatch for ${path.basename(zipPath)} (zip rebuilt after yml?)` };
  }
  void readdir;
  return { ok: true, zip: zipPath };
}
