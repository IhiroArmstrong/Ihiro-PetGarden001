/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { devPrebuiltMacosSpeechHelperPath } from '../voiceInput/macosSpeechNative.js';
import {
  HELPER_APP_NAME,
  HELPER_BIN_NAME,
  HELPER_BUNDLE_ID,
  bakeSpeechHelper,
  buildCodesignArgs,
  buildSwiftcArgs,
  parseBakeSpeechHelperArgs,
  speechHelperPrebuiltLayout,
  speechHelperSourcePaths,
  verifyBakedSpeechHelper
} from './bakeSpeechHelperForPack.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP_DIR = path.join(__dirname, '..');

const tmpDirs = [];
function makeTmpDir(prefix = 'ft-bake-speech-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore cleanup error */
    }
  }
});

describe('bakeSpeechHelperForPack pure helpers', () => {
  it('parses default and explicit CLI arguments and rejects invalid inputs', () => {
    const defaults = parseBakeSpeechHelperArgs([], {});
    assert.equal(defaults.ok, true);
    assert.equal(defaults.arch, 'arm64');
    assert.equal(defaults.signIdentity, '-');
    assert.equal(defaults.verifyOnly, false);

    const parsed = parseBakeSpeechHelperArgs([
      '--arch', 'universal',
      '--out-dir=/tmp/out',
      '--sign-identity', 'Developer ID Application: Twinsology',
      '--verify-only'
    ]);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.arch, 'universal');
    assert.equal(parsed.outDir, '/tmp/out');
    assert.equal(parsed.signIdentity, 'Developer ID Application: Twinsology');
    assert.equal(parsed.verifyOnly, true);

    const fromEnv = parseBakeSpeechHelperArgs([], {
      FT_SPEECH_HELPER_ARCH: 'x86_64',
      FT_SPEECH_HELPER_SIGN_IDENTITY: 'CustomID'
    });
    assert.equal(fromEnv.ok, true);
    assert.equal(fromEnv.arch, 'x86_64');
    assert.equal(fromEnv.signIdentity, 'CustomID');

    assert.equal(parseBakeSpeechHelperArgs(['--arch', 'riscv64']).ok, false);
    assert.equal(parseBakeSpeechHelperArgs(['--arch']).ok, false);
    assert.equal(parseBakeSpeechHelperArgs(['--bogus']).ok, false);
  });

  it('aligns prebuilt layout path with macosSpeechNative devPrebuiltMacosSpeechHelperPath', () => {
    const layout = speechHelperPrebuiltLayout(path.join(DESKTOP_DIR, 'native', 'prebuilt'));
    assert.equal(layout.binPath, devPrebuiltMacosSpeechHelperPath(DESKTOP_DIR));
    assert.equal(path.basename(layout.appDir), HELPER_APP_NAME);
    assert.equal(path.basename(layout.binPath), HELPER_BIN_NAME);
  });

  it('builds swiftc args for arm64 and x86_64 slices and rejects universal', () => {
    const sources = speechHelperSourcePaths(DESKTOP_DIR);
    const args = buildSwiftcArgs({ arch: 'arm64', sources, outputBinPath: '/tmp/bin' });
    assert.equal(args.includes('-target'), true);
    assert.equal(args.includes('arm64-apple-macos13.0'), true);
    assert.equal(args.includes('-import-objc-header'), true);
    assert.equal(args.includes(sources.objcTrapHeader), true);
    assert.equal(args.includes(sources.swiftSource), true);
    assert.equal(args.includes(sources.objcTrapSource), true);
    assert.equal(args.includes(sources.plistSource), true);

    assert.throws(() => buildSwiftcArgs({ arch: 'universal', sources, outputBinPath: '/tmp/bin' }));
  });

  it('builds codesign args for ad-hoc and Developer ID signing', () => {
    const adHoc = buildCodesignArgs({ appDir: '/tmp/app', entitlementsSource: '/tmp/ent.plist' });
    assert.deepEqual(adHoc, [
      '--force', '--sign', '-', '--identifier', HELPER_BUNDLE_ID,
      '--entitlements', '/tmp/ent.plist', '/tmp/app'
    ]);

    const devId = buildCodesignArgs({
      appDir: '/tmp/app',
      entitlementsSource: '/tmp/ent.plist',
      signIdentity: 'Developer ID Application: Twinsology'
    });
    assert.equal(devId.includes('--options'), true);
    assert.equal(devId.includes('runtime'), true);
    assert.equal(devId.includes('--timestamp'), true);
  });
});

describe('bakeSpeechHelperForPack verification & orchestration', () => {
  it('returns clear platform_not_darwin message on Linux', () => {
    const res = bakeSpeechHelper({ platform: 'linux', desktopDir: DESKTOP_DIR });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'platform_not_darwin');
    assert.match(res.message, /requires macOS \(darwin\)/);
  });

  it('returns sources_missing when required native files are absent', () => {
    const emptyDesktop = makeTmpDir();
    const res = bakeSpeechHelper({ platform: 'darwin', desktopDir: emptyDesktop });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'sources_missing');
    assert.equal(res.missing.length, 4);
  });

  it('bakes arm64 app bundle, copies Info.plist, sets executable bit, signs, and verifies', () => {
    const outDir = makeTmpDir();
    const calls = [];
    const res = bakeSpeechHelper({
      platform: 'darwin',
      desktopDir: DESKTOP_DIR,
      outDir,
      arch: 'arm64',
      spawnSync: (cmd, args) => {
        calls.push({ cmd, args });
        if (cmd === 'swiftc') {
          const outIdx = args.indexOf('-o');
          fs.writeFileSync(args[outIdx + 1], '#!/bin/sh\n', 'utf8');
        }
        return { status: 0, stdout: '', stderr: '' };
      }
    });

    assert.equal(res.ok, true);
    assert.equal(res.arch, 'arm64');
    assert.equal(res.signed, true);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].cmd, 'swiftc');
    assert.equal(calls[1].cmd, 'codesign');
    assert.equal(fs.existsSync(res.plistPath), true);
    assert.equal(fs.existsSync(res.binPath), true);
    assert.equal(verifyBakedSpeechHelper(outDir).ok, true);
  });

  it('bakes universal binary via arm64 + x86_64 swiftc and lipo and cleans up temp slices', () => {
    const outDir = makeTmpDir();
    const calls = [];
    const res = bakeSpeechHelper({
      platform: 'darwin',
      desktopDir: DESKTOP_DIR,
      outDir,
      arch: 'universal',
      spawnSync: (cmd, args) => {
        calls.push({ cmd, args });
        if (cmd === 'swiftc') {
          const outIdx = args.indexOf('-o');
          fs.writeFileSync(args[outIdx + 1], 'slice', 'utf8');
        }
        if (cmd === 'lipo') {
          const outIdx = args.indexOf('-output');
          fs.writeFileSync(args[outIdx + 1], 'universal-bin', 'utf8');
        }
        return { status: 0, stdout: '', stderr: '' };
      }
    });

    assert.equal(res.ok, true);
    assert.deepEqual(calls.map((c) => c.cmd), ['swiftc', 'swiftc', 'lipo', 'codesign']);
    assert.equal(fs.existsSync(`${res.binPath}.arm64`), false);
    assert.equal(fs.existsSync(`${res.binPath}.x86_64`), false);
    assert.equal(verifyBakedSpeechHelper(outDir).ok, true);
  });

  it('detects missing files, non-executable binary, and invalid plist in verifyBakedSpeechHelper', () => {
    const outDir = makeTmpDir();
    assert.equal(verifyBakedSpeechHelper(outDir).reason, 'prebuilt_files_missing');

    const layout = speechHelperPrebuiltLayout(outDir);
    fs.mkdirSync(layout.macosDir, { recursive: true });
    fs.writeFileSync(layout.plistPath, '<plist><key>CFBundleExecutable</key><string>macos-speech-helper</string></plist>');
    fs.writeFileSync(layout.binPath, 'bin');
    fs.chmodSync(layout.binPath, 0o644);
    assert.equal(verifyBakedSpeechHelper(outDir).reason, 'binary_not_executable');

    fs.chmodSync(layout.binPath, 0o755);
    assert.equal(verifyBakedSpeechHelper(outDir).ok, true);

    fs.writeFileSync(layout.plistPath, '<plist></plist>');
    assert.equal(verifyBakedSpeechHelper(outDir).reason, 'plist_invalid');

    const verifyRes = bakeSpeechHelper({ platform: 'linux', outDir, verifyOnly: true });
    assert.equal(verifyRes.ok, false);
    assert.equal(verifyRes.reason, 'plist_invalid');
  });

  it('reports swiftc and codesign failures cleanly', () => {
    const outDir = makeTmpDir();
    const swiftFail = bakeSpeechHelper({
      platform: 'darwin',
      desktopDir: DESKTOP_DIR,
      outDir,
      spawnSync: () => ({ status: 1, stdout: '', stderr: 'no swiftc' })
    });
    assert.equal(swiftFail.ok, false);
    assert.equal(swiftFail.reason, 'swiftc_failed');

    const signFail = bakeSpeechHelper({
      platform: 'darwin',
      desktopDir: DESKTOP_DIR,
      outDir,
      spawnSync: (cmd, args) => {
        if (cmd === 'swiftc') {
          const outIdx = args.indexOf('-o');
          fs.writeFileSync(args[outIdx + 1], 'bin', 'utf8');
          return { status: 0, stdout: '', stderr: '' };
        }
        return { status: 1, stdout: '', stderr: 'sign error' };
      }
    });
    assert.equal(signFail.ok, false);
    assert.equal(signFail.reason, 'codesign_failed');
  });
});
