/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_DESKTOP_DIR,
  RELEASE_ENV_CHECKLIST,
  checkEntitlements,
  checkKokoroPackaging,
  checkPackageFiles,
  checkPreloadBridge,
  reachableDesktopFiles,
  runPreflight
} from './check-mac-electron-release-preflight.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-mac-electron-release-preflight.mjs');

function copyDesktopFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mac-electron-preflight-'));
  for (const name of fs.readdirSync(DEFAULT_DESKTOP_DIR)) {
    if (name === 'node_modules' || name === 'release' || name === 'dist') continue;
    fs.cpSync(path.join(DEFAULT_DESKTOP_DIR, name), path.join(dir, name), { recursive: true });
  }
  return dir;
}

function readPkg(dir) {
  return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
}

function writePkg(dir, pkg) {
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2));
}

function runCli(args, env = {}) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env }
  });
}

describe('mac electron release preflight', () => {
  it('passes on the live focus-tiger/desktop with exit code 0', () => {
    const report = runPreflight();
    assert.equal(report.ok, true, JSON.stringify(report.checks, null, 2));
    assert.equal(report.exitCode, 0);
    const cli = runCli([]);
    assert.equal(cli.status, 0, cli.stdout + cli.stderr);
    assert.match(cli.stdout, /RESULT: PASS \(exit 0\)/);
  });

  it('sees the known runtime module directories as reachable or required', () => {
    const reachable = reachableDesktopFiles(DEFAULT_DESKTOP_DIR);
    for (const dir of ['companion', 'globalSitHotkey', 'trayTodaySat', 'systemTts', 'alwaysOnTop']) {
      assert.ok(fs.existsSync(path.join(DEFAULT_DESKTOP_DIR, dir)), dir + ' exists');
    }
    assert.ok(reachable.includes('main.js'));
    const result = checkPackageFiles(DEFAULT_DESKTOP_DIR);
    for (const dir of ['companion', 'globalSitHotkey', 'trayTodaySat', 'systemTts', 'alwaysOnTop']) {
      assert.ok(result.checkedDirs.includes(dir), dir + ' checked');
    }
  });

  it('fails when build.files drops globalSitHotkey/', () => {
    const dir = copyDesktopFixture();
    try {
      const pkg = readPkg(dir);
      pkg.build.files = pkg.build.files.filter((f) => !(typeof f === 'string' && f.startsWith('globalSitHotkey/')));
      writePkg(dir, pkg);
      const result = checkPackageFiles(dir);
      assert.equal(result.ok, false);
      assert.ok(result.problems.some((p) => p.includes('globalSitHotkey/')), result.problems.join('\n'));
      const cli = runCli(['--desktop-dir', dir]);
      assert.equal(cli.status, 1);
      assert.match(cli.stdout, /globalSitHotkey\//);
      assert.match(cli.stdout, /RESULT: FAIL \(exit 1\)/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when build.files drops systemTts/', () => {
    const dir = copyDesktopFixture();
    try {
      const pkg = readPkg(dir);
      pkg.build.files = pkg.build.files.filter((f) => !(typeof f === 'string' && f.startsWith('systemTts/')));
      writePkg(dir, pkg);
      const result = checkPackageFiles(dir);
      assert.equal(result.ok, false);
      assert.ok(result.problems.some((p) => p.includes('systemTts/')), result.problems.join('\n'));
      assert.equal(runPreflight({ desktopDir: dir }).exitCode, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when build.files is not an array or package.json is malformed', () => {
    const dir = copyDesktopFixture();
    try {
      const pkg = readPkg(dir);
      pkg.build.files = 'main.js';
      writePkg(dir, pkg);
      const notArray = checkPackageFiles(dir);
      assert.equal(notArray.ok, false);
      assert.ok(notArray.problems.some((p) => p.includes('not an array')));

      fs.writeFileSync(path.join(dir, 'package.json'), '{ not json');
      const broken = checkPackageFiles(dir);
      assert.equal(broken.ok, false);
      assert.ok(broken.problems.some((p) => p.includes('does not parse')));
      assert.equal(runCli(['--desktop-dir', dir]).status, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when a build.files entry points at a path missing on disk', () => {
    const dir = copyDesktopFixture();
    try {
      const pkg = readPkg(dir);
      pkg.build.files.push('doesNotExist/**/*.js');
      writePkg(dir, pkg);
      const result = checkPackageFiles(dir);
      assert.equal(result.ok, false);
      assert.ok(result.problems.some((p) => p.includes('doesNotExist')), result.problems.join('\n'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails cleanly when the entitlements plist is missing', () => {
    const dir = copyDesktopFixture();
    try {
      fs.rmSync(path.join(dir, 'entitlements.mac.plist'));
      const result = checkEntitlements(dir);
      assert.equal(result.ok, false);
      assert.ok(result.problems.some((p) => p.includes('does not exist')), result.problems.join('\n'));
      const cli = runCli(['--desktop-dir', dir]);
      assert.equal(cli.status, 1);
      assert.match(cli.stdout, /entitlements\.mac\.plist/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails cleanly when the entitlements plist is malformed or drops a key', () => {
    const dir = copyDesktopFixture();
    try {
      const plistPath = path.join(dir, 'entitlements.mac.plist');
      const original = fs.readFileSync(plistPath, 'utf8');
      fs.writeFileSync(plistPath, original.replace('</plist>', '').replace('</dict>', ''));
      const malformed = checkEntitlements(dir);
      assert.equal(malformed.ok, false);
      assert.ok(malformed.problems.some((p) => p.includes('</plist>') || p.includes('</dict>')), malformed.problems.join('\n'));

      fs.writeFileSync(
        plistPath,
        original.replace(/\s*<key>com\.apple\.security\.device\.audio-input<\/key>\s*<true\/>/, '')
      );
      const dropped = checkEntitlements(dir);
      assert.equal(dropped.ok, false);
      assert.ok(dropped.problems.some((p) => p.includes('com.apple.security.device.audio-input')), dropped.problems.join('\n'));
      assert.equal(runCli(['--desktop-dir', dir, '--json']).status, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails cleanly when preload.js loses a core bridge method', () => {
    const dir = copyDesktopFixture();
    try {
      const preloadPath = path.join(dir, 'preload.js');
      const src = fs.readFileSync(preloadPath, 'utf8');
      fs.writeFileSync(preloadPath, src.replace(/\n\s*getGlobalSitHotkey:/, '\n  removedGlobalSitHotkey:'));
      const result = checkPreloadBridge(dir);
      assert.equal(result.ok, false);
      assert.deepEqual(result.missing, ['getGlobalSitHotkey']);
      const cli = runCli(['--desktop-dir', dir]);
      assert.equal(cli.status, 1);
      assert.match(cli.stdout, /getGlobalSitHotkey/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when preload.js is missing', () => {
    const dir = copyDesktopFixture();
    try {
      fs.rmSync(path.join(dir, 'preload.js'));
      const result = checkPreloadBridge(dir);
      assert.equal(result.ok, false);
      assert.ok(result.problems.some((p) => p.includes('preload.js is missing')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('treats version 0.0.0 as an advisory, not a failure', () => {
    const report = runPreflight();
    const pkg = readPkg(DEFAULT_DESKTOP_DIR);
    if (pkg.version === '0.0.0') {
      assert.ok(report.advisories.some((a) => a.includes('0.0.0')));
    }
    assert.equal(report.exitCode, 0);
  });

  it('prints env variable names only and never leaks a process.env value', () => {
    const sentinel = 'SENTINEL_SECRET_VALUE_9f3a7c';
    const env = {
      CSC_LINK: sentinel,
      CSC_KEY_PASSWORD: sentinel,
      CSC_NAME: sentinel,
      FT_NOTARY_PROFILE: sentinel,
      APPLE_ID: sentinel,
      APPLE_APP_SPECIFIC_PASSWORD: sentinel,
      APPLE_TEAM_ID: sentinel,
      CLOUDFLARE_API_TOKEN: sentinel,
      CLOUDFLARE_ACCOUNT_ID: sentinel
    };
    const text = runCli([], env);
    const json = runCli(['--json'], env);
    assert.equal(text.status, 0, text.stderr);
    assert.equal(json.status, 0, json.stderr);
    assert.ok(!text.stdout.includes(sentinel), 'text output leaked an env value');
    assert.ok(!json.stdout.includes(sentinel), 'json output leaked an env value');
    assert.ok(!text.stderr.includes(sentinel) && !json.stderr.includes(sentinel));
    for (const name of ['CSC_LINK', 'CSC_KEY_PASSWORD', 'FT_NOTARY_PROFILE', 'APPLE_ID', 'CLOUDFLARE_API_TOKEN']) {
      assert.ok(text.stdout.includes(name), 'missing env name ' + name);
    }
    const parsed = JSON.parse(json.stdout);
    assert.equal(parsed.ok, true);
    assert.deepEqual(
      parsed.envChecklist.map((e) => e.name),
      RELEASE_ENV_CHECKLIST.map((e) => e.name)
    );
    const source = fs.readFileSync(SCRIPT, 'utf8');
    assert.doesNotMatch(source, /process\.env/);
  });

  it('returns exit code 2 for an unknown argument', () => {
    const cli = runCli(['--nope']);
    assert.equal(cli.status, 2);
  });

  it('passes the Kokoro-82M packaging check on the live desktop config', () => {
    const pkg = readPkg(DEFAULT_DESKTOP_DIR);
    assert.ok(pkg.build.files.includes('systemTts/**/*.js'));
    assert.ok(pkg.build.files.includes('!node_modules/onnxruntime-node/bin/**/linux/**'));
    assert.ok(pkg.build.files.includes('!node_modules/onnxruntime-node/bin/**/win32/**'));
    assert.ok(Array.isArray(pkg.build.asarUnpack));
    assert.ok(pkg.build.asarUnpack.includes('**/*.node'));
    assert.ok(pkg.build.asarUnpack.includes('node_modules/node-llama-cpp/**'));
    assert.ok(pkg.build.asarUnpack.includes('node_modules/onnxruntime-node/**'));
    assert.ok(pkg.build.asarUnpack.includes('**/*.dylib'));
    const result = checkKokoroPackaging(DEFAULT_DESKTOP_DIR);
    assert.equal(result.ok, true, result.problems.join('\n'));
    const files = checkPackageFiles(DEFAULT_DESKTOP_DIR);
    assert.equal(files.ok, true, files.problems.join('\n'));
    assert.ok(!files.problems.some((p) => p.includes('onnxruntime-node')), 'negation globs must not be treated as missing paths');
  });

  it('fails with exit code 1 when build.asarUnpack drops node_modules/onnxruntime-node/**', () => {
    const dir = copyDesktopFixture();
    try {
      const pkg = readPkg(dir);
      pkg.build.asarUnpack = pkg.build.asarUnpack.filter((e) => e !== 'node_modules/onnxruntime-node/**');
      writePkg(dir, pkg);
      const result = checkKokoroPackaging(dir);
      assert.equal(result.ok, false);
      assert.ok(result.problems.some((p) => p.includes('build.asarUnpack is missing "node_modules/onnxruntime-node/**"')), result.problems.join('\n'));
      const report = runPreflight({ desktopDir: dir });
      assert.equal(report.exitCode, 1);
      const cli = runCli(['--desktop-dir', dir]);
      assert.equal(cli.status, 1);
      assert.match(cli.stdout, /FAIL  Kokoro-82M neural TTS packaging/);
      assert.match(cli.stdout, /node_modules\/onnxruntime-node\/\*\*/);
      assert.match(cli.stdout, /RESULT: FAIL \(exit 1\)/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails with exit code 1 when build.asarUnpack drops **/*.dylib or is not an array', () => {
    const dir = copyDesktopFixture();
    try {
      const pkg = readPkg(dir);
      pkg.build.asarUnpack = pkg.build.asarUnpack.filter((e) => e !== '**/*.dylib');
      writePkg(dir, pkg);
      const noDylib = checkKokoroPackaging(dir);
      assert.equal(noDylib.ok, false);
      assert.ok(noDylib.problems.some((p) => p.includes('build.asarUnpack is missing "**/*.dylib"')), noDylib.problems.join('\n'));
      assert.equal(runCli(['--desktop-dir', dir]).status, 1);

      delete pkg.build.asarUnpack;
      writePkg(dir, pkg);
      const missing = checkKokoroPackaging(dir);
      assert.equal(missing.ok, false);
      assert.ok(missing.problems.some((p) => p.includes('build.asarUnpack is missing or not an array')), missing.problems.join('\n'));
      assert.equal(runPreflight({ desktopDir: dir }).exitCode, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails cleanly when build.files drops systemTts/**/*.js', () => {
    const dir = copyDesktopFixture();
    try {
      const pkg = readPkg(dir);
      pkg.build.files = pkg.build.files.filter((f) => f !== 'systemTts/**/*.js');
      writePkg(dir, pkg);
      const result = checkKokoroPackaging(dir);
      assert.equal(result.ok, false);
      assert.ok(result.problems.some((p) => p.includes('build.files is missing "systemTts/**/*.js"')), result.problems.join('\n'));
      const cli = runCli(['--desktop-dir', dir, '--json']);
      assert.equal(cli.status, 1);
      const parsed = JSON.parse(cli.stdout);
      assert.equal(parsed.ok, false);
      assert.equal(parsed.checks.find((c) => c.id === 'kokoro-packaging').ok, false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when build.files drops a non-macOS onnxruntime-node exclusion', () => {
    const dir = copyDesktopFixture();
    try {
      const pkg = readPkg(dir);
      pkg.build.files = pkg.build.files.filter((f) => f !== '!node_modules/onnxruntime-node/bin/**/linux/**');
      writePkg(dir, pkg);
      const result = checkKokoroPackaging(dir);
      assert.equal(result.ok, false);
      assert.ok(result.problems.some((p) => p.includes('!node_modules/onnxruntime-node/bin/**/linux/**')), result.problems.join('\n'));
      assert.equal(runPreflight({ desktopDir: dir }).exitCode, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('advises the macos-speech-helper fallback when onnxruntime-node is not installed, without failing', () => {
    const dir = copyDesktopFixture();
    try {
      assert.ok(!fs.existsSync(path.join(dir, 'node_modules', 'onnxruntime-node')));
      const report = runPreflight({ desktopDir: dir });
      assert.equal(report.exitCode, 0, JSON.stringify(report.checks, null, 2));
      assert.ok(
        report.advisories.some((a) => a.includes('onnxruntime-node is not installed') && a.includes('macos-speech-helper')),
        report.advisories.join('\n')
      );
      const cli = runCli(['--desktop-dir', dir]);
      assert.equal(cli.status, 0, cli.stdout + cli.stderr);
      assert.match(cli.stdout, /ADVISORY .*onnxruntime-node is not installed.*macos-speech-helper/);
      assert.match(cli.stdout, /RESULT: PASS \(exit 0\)/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('emits no missing-onnxruntime advisory when desktop/node_modules/onnxruntime-node is present', () => {
    const dir = copyDesktopFixture();
    try {
      fs.mkdirSync(path.join(dir, 'node_modules', 'onnxruntime-node'), { recursive: true });
      const report = runPreflight({ desktopDir: dir });
      assert.equal(report.exitCode, 0, JSON.stringify(report.checks, null, 2));
      assert.ok(!report.advisories.some((a) => a.includes('onnxruntime-node is not installed')), report.advisories.join('\n'));
      const kokoro = report.checks.find((c) => c.id === 'kokoro-packaging');
      assert.ok(kokoro.notes.some((n) => n.includes('onnxruntime-node is installed')), kokoro.notes.join('\n'));
      const cli = runCli(['--desktop-dir', dir]);
      assert.equal(cli.status, 0, cli.stdout + cli.stderr);
      assert.doesNotMatch(cli.stdout, /onnxruntime-node is not installed/);
      assert.match(cli.stdout, /note: desktop\/node_modules\/onnxruntime-node is installed/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
