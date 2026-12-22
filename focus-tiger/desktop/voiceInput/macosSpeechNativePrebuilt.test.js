/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  configureMacosSpeechHelperRuntime,
  devPrebuiltMacosSpeechHelperPath,
  ensureMacosSpeechHelperBuilt,
  macosSpeechHelperLayout,
  macosSpeechHelperPath,
  macosSpeechHelperUnavailableReason,
  packagedMacosSpeechHelperPath,
  resetMacosSpeechHelperRuntimeForTest,
  resolveMacosSpeechHelper,
  runMacosSpeechHelper,
  startMacosSpeechSpeak,
  startMacosSpeechTranscribe
} from './macosSpeechNative.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP_DIR = path.join(__dirname, '..');
const REPO_ROOT = path.join(DESKTOP_DIR, '..', '..');

const tmpDirs = [];
function makeTmpDir(prefix = 'ft-speech-prebuilt-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

function writeExecutableFile(filePath, mode = 0o755) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, '#!/bin/sh\nexit 0\n', 'utf8');
  fs.chmodSync(filePath, mode);
}

function fakeChildWithJson(jsonLine) {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { write() {}, end() {}, on() {}, destroyed: false, writableEnded: false };
  child.killed = false;
  queueMicrotask(() => {
    child.stdout.emit('data', `${jsonLine}\n`);
    child.emit('close', 0);
  });
  return child;
}

afterEach(() => {
  resetMacosSpeechHelperRuntimeForTest();
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore cleanup error */
    }
  }
});

describe('macosSpeechNative packaged prebuilt loading', () => {
  it('resolves packaged prebuilt helper when present and executable without calling swiftc', () => {
    const resourcesDir = makeTmpDir();
    const expectedBin = packagedMacosSpeechHelperPath(resourcesDir);
    writeExecutableFile(expectedBin, 0o755);

    let spawnSyncCalls = 0;
    configureMacosSpeechHelperRuntime({
      isPackaged: true,
      resourcesPath: resourcesDir,
      platform: 'darwin',
      spawnSync: () => {
        spawnSyncCalls += 1;
        return { status: 0, stdout: '', stderr: '' };
      }
    });

    const ok = ensureMacosSpeechHelperBuilt();
    assert.equal(ok, true);
    assert.equal(macosSpeechHelperPath(), expectedBin);
    assert.equal(macosSpeechHelperUnavailableReason(), null);
    assert.equal(spawnSyncCalls, 0);
  });

  it('returns helper_prebuilt_missing when packaged binary is missing and never falls back to swiftc or /tmp', async () => {
    const resourcesDir = makeTmpDir();
    const devDir = makeTmpDir();
    const envBin = path.join(makeTmpDir(), 'env-helper');
    writeExecutableFile(devPrebuiltMacosSpeechHelperPath(devDir), 0o755);
    writeExecutableFile(envBin, 0o755);

    let spawnSyncCalls = 0;
    let spawnCalls = 0;
    configureMacosSpeechHelperRuntime({
      isPackaged: true,
      resourcesPath: resourcesDir,
      desktopDir: devDir,
      platform: 'darwin',
      env: { FT_SPEECH_HELPER_PATH: envBin },
      spawnSync: () => {
        spawnSyncCalls += 1;
        return { status: 0, stdout: '', stderr: '' };
      }
    });

    assert.equal(ensureMacosSpeechHelperBuilt(), false);
    assert.equal(macosSpeechHelperUnavailableReason(), 'helper_prebuilt_missing');
    assert.equal(spawnSyncCalls, 0);

    const fakeSpawn = () => {
      spawnCalls += 1;
      return fakeChildWithJson('{}');
    };

    const gateRes = await runMacosSpeechHelper(['gate'], { _platform: 'darwin', _spawn: fakeSpawn });
    assert.equal(gateRes.ok, false);
    assert.equal(gateRes.json.error, 'helper_prebuilt_missing');
    assert.equal(gateRes.stderr, 'helper_prebuilt_missing');

    const transcribeSession = startMacosSpeechTranscribe('ja-JP', 15, {
      platform: 'darwin',
      spawn: fakeSpawn
    });
    assert.equal(transcribeSession.child, null);
    const transcribeRes = await transcribeSession.finished;
    assert.equal(transcribeRes.ok, false);
    assert.equal(transcribeRes.json.error, 'helper_prebuilt_missing');

    const speakSession = startMacosSpeechSpeak('hello', 'en-US', null, {
      platform: 'darwin',
      spawn: fakeSpawn
    });
    assert.equal(speakSession.child, null);
    const speakStarted = await speakSession.started;
    const speakFinished = await speakSession.finished;
    assert.equal(speakStarted.json.error, 'helper_prebuilt_missing');
    assert.equal(speakFinished.json.error, 'helper_prebuilt_missing');

    assert.equal(spawnSyncCalls, 0);
    assert.equal(spawnCalls, 0);
  });

  it('returns helper_prebuilt_missing when packaged binary exists but is not executable', () => {
    const resourcesDir = makeTmpDir();
    const binPath = packagedMacosSpeechHelperPath(resourcesDir);
    writeExecutableFile(binPath, 0o644);

    let spawnSyncCalls = 0;
    const res = resolveMacosSpeechHelper({
      isPackaged: true,
      resourcesPath: resourcesDir,
      platform: 'darwin',
      spawnSync: () => {
        spawnSyncCalls += 1;
        return { status: 0, stdout: '', stderr: '' };
      }
    });

    assert.equal(res.ok, false);
    assert.equal(res.reason, 'helper_prebuilt_missing');
    assert.equal(spawnSyncCalls, 0);
  });

  it('returns helper_prebuilt_missing when packaged resourcesPath is empty', () => {
    const res = resolveMacosSpeechHelper({
      isPackaged: true,
      resourcesPath: '',
      platform: 'darwin'
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'helper_prebuilt_missing');
  });

  it('spawns the exact resolved packaged helper path across gate, transcribe, and speak', async () => {
    const resourcesDir = makeTmpDir();
    const expectedBin = packagedMacosSpeechHelperPath(resourcesDir);
    writeExecutableFile(expectedBin, 0o755);

    configureMacosSpeechHelperRuntime({
      isPackaged: true,
      resourcesPath: resourcesDir,
      platform: 'darwin'
    });

    const spawnedPaths = [];
    const spawnRecorder = (binPath) => {
      spawnedPaths.push(binPath);
      return fakeChildWithJson('{"ok":true,"phase":"finished"}');
    };

    await runMacosSpeechHelper(['gate'], { _platform: 'darwin', _spawn: spawnRecorder });
    await startMacosSpeechTranscribe('en-US', 10, { platform: 'darwin', spawn: spawnRecorder }).finished;
    const speakChild = new EventEmitter();
    speakChild.stdout = new EventEmitter();
    speakChild.stderr = new EventEmitter();
    speakChild.stdin = { write() {}, on() {}, destroyed: false, writableEnded: false };
    speakChild.killed = false;
    const speakSession = startMacosSpeechSpeak('hi', 'en-US', null, {
      platform: 'darwin',
      spawn: (binPath) => {
        spawnedPaths.push(binPath);
        queueMicrotask(() => {
          speakChild.stdout.emit('data', '{"command":"speak","ok":true,"phase":"started"}\n');
          speakChild.stdout.emit('data', '{"command":"speak","ok":true,"phase":"finished"}\n');
          speakChild.emit('close', 0);
        });
        return speakChild;
      }
    });
    await speakSession.finished;

    assert.deepEqual(spawnedPaths, [expectedBin, expectedBin, expectedBin]);
  });
});

describe('macosSpeechNative dev mode prebuilt & swiftc fallback', () => {
  it('prefers desktop/native/prebuilt in dev mode without calling swiftc', () => {
    const devDir = makeTmpDir();
    const prebuiltBin = devPrebuiltMacosSpeechHelperPath(devDir);
    writeExecutableFile(prebuiltBin, 0o755);

    let spawnSyncCalls = 0;
    configureMacosSpeechHelperRuntime({
      isPackaged: false,
      desktopDir: devDir,
      platform: 'darwin',
      env: {},
      spawnSync: () => {
        spawnSyncCalls += 1;
        return { status: 0, stdout: '', stderr: '' };
      }
    });

    assert.equal(ensureMacosSpeechHelperBuilt(), true);
    assert.equal(macosSpeechHelperPath(), prebuiltBin);
    assert.equal(spawnSyncCalls, 0);
  });

  it('honors FT_SPEECH_HELPER_PATH override in dev mode when executable', () => {
    const devDir = makeTmpDir();
    const overrideBin = path.join(makeTmpDir(), 'custom-helper');
    writeExecutableFile(overrideBin, 0o755);

    const res = resolveMacosSpeechHelper({
      isPackaged: false,
      desktopDir: devDir,
      platform: 'darwin',
      env: { FT_SPEECH_HELPER_PATH: overrideBin }
    });

    assert.equal(res.ok, true);
    assert.equal(res.source, 'env_override');
    assert.equal(res.path, overrideBin);
  });

  it('falls back to swiftc cache build in dev mode when prebuilt is absent', () => {
    const labDir = makeTmpDir('ft-speech-lab-');
    const calls = [];
    const res = resolveMacosSpeechHelper({
      isPackaged: false,
      desktopDir: DESKTOP_DIR,
      labDir,
      platform: 'darwin',
      env: {},
      spawnSync: (cmd, args) => {
        calls.push({ cmd, args });
        if (cmd === 'swiftc') {
          const outIdx = args.indexOf('-o');
          writeExecutableFile(args[outIdx + 1], 0o755);
        }
        return { status: 0, stdout: '', stderr: '' };
      }
    });

    assert.equal(res.ok, true);
    assert.equal(res.source, 'dev_swiftc_cache');
    assert.equal(res.path, macosSpeechHelperLayout(labDir).binPath);
    assert.equal(calls[0].cmd, 'swiftc');
    assert.equal(calls[1].cmd, 'codesign');
  });

  it('returns helper_build_failed cleanly when swiftc fails in dev mode instead of throwing', () => {
    const labDir = makeTmpDir('ft-speech-lab-fail-');
    configureMacosSpeechHelperRuntime({
      isPackaged: false,
      desktopDir: DESKTOP_DIR,
      labDir,
      platform: 'darwin',
      env: {},
      spawnSync: () => ({ status: 1, stdout: '', stderr: 'compile error' })
    });

    assert.equal(ensureMacosSpeechHelperBuilt(), false);
    assert.equal(macosSpeechHelperUnavailableReason(), 'helper_build_failed');
  });

  it('returns platform_not_darwin on non-macOS platforms', () => {
    const res = resolveMacosSpeechHelper({
      isPackaged: true,
      resourcesPath: '/tmp/unused',
      platform: 'linux'
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'platform_not_darwin');
  });
});

describe('desktop packaging & main.js wiring contracts', () => {
  it('wires configureMacosSpeechHelperRuntime in desktop/main.js with app.isPackaged and process.resourcesPath', () => {
    const mainSrc = fs.readFileSync(path.join(DESKTOP_DIR, 'main.js'), 'utf8');
    assert.match(mainSrc, /import\s*\{[^}]*configureMacosSpeechHelperRuntime[^}]*\}\s*from\s*['"]\.\/voiceInput\/macosSpeechNative\.js['"]/);
    assert.match(mainSrc, /configureMacosSpeechHelperRuntime\(\{\s*isPackaged:\s*app\.isPackaged,\s*resourcesPath:\s*process\.resourcesPath\s*\}\)/);
  });

  it('configures extraResources and speech:bake in desktop/package.json and calls bake in pack.js', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(DESKTOP_DIR, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts['speech:bake'], 'node scripts/bakeSpeechHelperForPack.js');
    const speechResource = pkg.build.extraResources.find(
      (entry) => entry && entry.from === 'native/prebuilt'
    );
    assert.ok(speechResource, 'extraResources must include native/prebuilt');
    assert.equal(speechResource.to, 'voiceInput');

    const packSrc = fs.readFileSync(path.join(DESKTOP_DIR, 'scripts', 'pack.js'), 'utf8');
    assert.match(packSrc, /bakeSpeechHelperForPack\.js/);

    const gitignore = fs.readFileSync(path.join(REPO_ROOT, '.gitignore'), 'utf8');
    assert.match(gitignore, /^focus-tiger\/desktop\/native\/prebuilt\/$/m);
  });
});
