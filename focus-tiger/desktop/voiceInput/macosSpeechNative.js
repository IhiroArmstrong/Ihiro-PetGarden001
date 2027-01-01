/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Spawn the macOS Speech helper (Swift). Compiles once into a tiny .app
 * so TCC can attach microphone + speech-recognition usage strings.
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP_DIR = path.join(__dirname, '..');
const HELPER_APP_NAME = 'FocusTigerSpeechHelper.app';
const HELPER_BIN_NAME = 'macos-speech-helper';
const LAB_DIR = '/tmp/ft-l0-lab';
const MAX_TIMEOUT_MS = 2_147_483_647;

/** Grace after SIGTERM before escalating to SIGKILL. */
const HELPER_KILL_GRACE_MS = 2_000;
/** Grace after a stdin "stop" before the parent terminates an unresponsive helper. */
const HELPER_STOP_GRACE_MS = 8_000;
/** Speak must emit its started phase within this window. */
const SPEAK_START_TIMEOUT_MS = 15_000;
/** Extra time after --max-seconds for on-device recognition to finish. */
const TRANSCRIBE_FINALIZE_GRACE_MS = 30_000;
const STABLE_CODE_RE = /^[a-z][a-z0-9_]{0,63}$/;

/**
 * Map a spawn / child error to a stable code. Raw OS messages carry the helper
 * path (e.g. "spawn /Applications/….app/… ENOENT") and must not cross IPC.
 * @param {unknown} err
 * @returns {'helper_missing' | 'helper_spawn_failed'}
 */
function stableHelperErrorCode(err) {
  const code = err && typeof err === 'object' ? String(err.code || '') : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  return code === 'ENOENT' || /\bENOENT\b/.test(msg) ? 'helper_missing' : 'helper_spawn_failed';
}

/**
 * Keep stable snake_case stderr codes; drop raw OS / helper stderr text.
 * @param {unknown} stderr
 * @returns {string}
 */
function boundedStderr(stderr) {
  const text = String(stderr || '').trim();
  if (!text) return '';
  return STABLE_CODE_RE.test(text) ? text : 'helper_stderr';
}

/**
 * Terminate a helper: SIGTERM, then SIGKILL if it is still alive after a grace.
 * Timers are cleared once the child closes and never keep the process alive.
 * @param {import('node:child_process').ChildProcess | null | undefined} child
 */
function terminateHelper(child) {
  if (!child) return;
  try {
    child.kill('SIGTERM');
  } catch {
    /* ignore kill errors */
  }
  const killTimer = setTimeout(() => {
    if (child.exitCode != null || child.signalCode != null) return;
    try {
      child.kill('SIGKILL');
    } catch {
      /* ignore kill errors */
    }
  }, HELPER_KILL_GRACE_MS);
  killTimer.unref?.();
  const clear = () => clearTimeout(killTimer);
  child.once?.('close', clear);
  child.once?.('error', clear);
}

/**
 * After the parent (or provider) writes "stop" to the helper stdin, make sure
 * an unresponsive helper is still terminated instead of lingering as a zombie.
 * @param {import('node:child_process').ChildProcess | null | undefined} child
 */
function watchStdinStop(child) {
  const stdin = child && child.stdin;
  if (!stdin || typeof stdin.write !== 'function' || stdin.__ftWatchStop) return;
  try {
    stdin.__ftWatchStop = true;
  } catch {
    return;
  }
  const original = stdin.write;
  let armed = false;
  stdin.write = function (...args) {
    const chunk = args[0];
    let text = '';
    try {
      text =
        typeof chunk === 'string'
          ? chunk
          : Buffer.isBuffer(chunk)
            ? chunk.toString('utf8')
            : '';
    } catch {
      text = '';
    }
    try {
      return original.apply(this, args);
    } finally {
      if (!armed && text.includes('stop')) {
        armed = true;
        const timer = setTimeout(() => terminateHelper(child), HELPER_STOP_GRACE_MS);
        timer.unref?.();
        const clear = () => clearTimeout(timer);
        child.once?.('close', clear);
        child.once?.('error', clear);
      }
    }
  };
}

/**
 * Module-level runtime configuration injected by Electron main.js so pure Node
 * unit tests can run without importing Electron.
 * @type {{
 *   isPackaged: boolean,
 *   resourcesPath: string,
 *   desktopDir: string,
 *   platform?: NodeJS.Platform,
 *   env?: Record<string, string | undefined>,
 *   fs?: typeof fs,
 *   spawnSync?: typeof spawnSync,
 *   labDir?: string
 * }}
 */
let runtimeConfig = {
  isPackaged: false,
  resourcesPath: '',
  desktopDir: DESKTOP_DIR
};

/** @type {string | null} */
let resolvedHelperPath = null;

/** @type {string | null} */
let lastUnavailableReason = null;

/** Deduplicate concurrent gate probes per locale (e.g. multiple VoiceInputChrome mounts on startup). */
/** @type {Map<string, Promise<any>>} */
const inFlightGateProbes = new Map();

/** Max time to wait for the helper's "listening" ready line before falling back. */
const TRANSCRIBE_READY_TIMEOUT_MS = 2_000;

/**
 * Log technical helper diagnostics to the main-process console without exposing
 * raw OS paths or stderr across IPC.
 * @param {string} phase
 * @param {Record<string, unknown>} info
 */
function logNativeHelperDiagnostic(phase, info) {
  try {
    const rawStderr = String(info.rawStderr || '').trim();
    const stderrTail = rawStderr.length > 400 ? rawStderr.slice(-400) : rawStderr;
    console.warn('[voice-input/native]', {
      phase,
      error: info.error || null,
      detail: info.detail || null,
      exitCode: info.exitCode ?? null,
      signal: info.signal ?? null,
      ...(stderrTail ? { stderrTail } : {})
    });
  } catch {
    /* ignore logging errors */
  }
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Configure runtime packaging context (called once at startup from desktop/main.js).
 * @param {{
 *   isPackaged?: boolean,
 *   resourcesPath?: string,
 *   desktopDir?: string,
 *   platform?: NodeJS.Platform,
 *   env?: Record<string, string | undefined>,
 *   fs?: typeof fs,
 *   spawnSync?: typeof spawnSync,
 *   labDir?: string
 * }} [config]
 */
export function configureMacosSpeechHelperRuntime(config = {}) {
  const nextDesktopDir =
    typeof config.desktopDir === 'string' && config.desktopDir.trim()
      ? config.desktopDir.trim()
      : DESKTOP_DIR;
  runtimeConfig = {
    isPackaged: Boolean(config.isPackaged),
    resourcesPath: typeof config.resourcesPath === 'string' ? config.resourcesPath.trim() : '',
    desktopDir: nextDesktopDir,
    ...(config.platform !== undefined ? { platform: config.platform } : {}),
    ...(config.env !== undefined ? { env: config.env } : {}),
    ...(config.fs !== undefined ? { fs: config.fs } : {}),
    ...(config.spawnSync !== undefined ? { spawnSync: config.spawnSync } : {}),
    ...(typeof config.labDir === 'string' && config.labDir.trim()
      ? { labDir: config.labDir.trim() }
      : {})
  };
  resolvedHelperPath = null;
  lastUnavailableReason = null;
}

/**
 * Reset module-level runtime configuration and cached helper resolution (for tests).
 */
export function resetMacosSpeechHelperRuntimeForTest() {
  runtimeConfig = {
    isPackaged: false,
    resourcesPath: '',
    desktopDir: DESKTOP_DIR
  };
  resolvedHelperPath = null;
  lastUnavailableReason = null;
  inFlightGateProbes.clear();
}

/**
 * Return the stable error code from the most recent failed helper resolution
 * (e.g. 'helper_prebuilt_missing', 'helper_build_failed', 'platform_not_darwin').
 * @returns {string | null}
 */
export function macosSpeechHelperUnavailableReason() {
  return lastUnavailableReason;
}

/**
 * @param {string} [labDir]
 * @returns {{
 *   appDir: string,
 *   macosDir: string,
 *   plistPath: string,
 *   binPath: string
 * }}
 */
export function macosSpeechHelperLayout(labDir = LAB_DIR) {
  const appDir = path.join(labDir, HELPER_APP_NAME);
  return {
    appDir,
    macosDir: path.join(appDir, 'Contents', 'MacOS'),
    plistPath: path.join(appDir, 'Contents', 'Info.plist'),
    binPath: path.join(appDir, 'Contents', 'MacOS', HELPER_BIN_NAME)
  };
}

/**
 * Expected path to the prebuilt helper inside a packaged Electron app's resources directory.
 * @param {string} resourcesPath
 * @returns {string}
 */
export function packagedMacosSpeechHelperPath(resourcesPath) {
  if (typeof resourcesPath !== 'string' || !resourcesPath.trim()) return '';
  return path.join(
    resourcesPath.trim(),
    'voiceInput',
    HELPER_APP_NAME,
    'Contents',
    'MacOS',
    HELPER_BIN_NAME
  );
}

/**
 * Expected path to the dev-baked prebuilt helper under desktop/native/prebuilt/.
 * @param {string} [desktopDir]
 * @returns {string}
 */
export function devPrebuiltMacosSpeechHelperPath(desktopDir = DESKTOP_DIR) {
  const base = typeof desktopDir === 'string' && desktopDir.trim() ? desktopDir.trim() : DESKTOP_DIR;
  return path.join(
    base,
    'native',
    'prebuilt',
    HELPER_APP_NAME,
    'Contents',
    'MacOS',
    HELPER_BIN_NAME
  );
}

/**
 * @returns {string}
 */
export function macosSpeechHelperPath() {
  return resolvedHelperPath ?? macosSpeechHelperLayout(runtimeConfig.labDir ?? LAB_DIR).binPath;
}

/**
 * Check that a file exists on disk, is a regular file, and has execute permission.
 * @param {string} filePath
 * @param {typeof fs} [fsImpl]
 * @returns {boolean}
 */
function isExecutableFile(filePath, fsImpl = fs) {
  if (!filePath || typeof filePath !== 'string') return false;
  try {
    const stat = fsImpl.statSync(filePath);
    if (!stat || typeof stat.isFile !== 'function' || !stat.isFile()) return false;
    fsImpl.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {string[]} files
 * @param {typeof fs} [fsImpl]
 * @returns {number}
 */
function newestMtimeMs(files, fsImpl = fs) {
  return Math.max(
    0,
    ...files
      .filter((file) => fsImpl.existsSync(file))
      .map((file) => fsImpl.statSync(file).mtimeMs)
  );
}

/**
 * Resolve (and in dev mode, lazily compile if needed) the macOS speech helper binary.
 *
 * Loading priority:
 * 1. Packaged mode (isPackaged === true): ONLY checks
 *    `<resourcesPath>/voiceInput/FocusTigerSpeechHelper.app/Contents/MacOS/macos-speech-helper`
 *    for existence + execute permission. Never falls back to swiftc or /tmp; returns
 *    `helper_prebuilt_missing` when absent or non-executable.
 * 2. Dev mode (isPackaged !== true):
 *    a. Optional `FT_SPEECH_HELPER_PATH` env override (if executable).
 *    b. Dev prebuilt bundle under `desktop/native/prebuilt/FocusTigerSpeechHelper.app/...` (if executable).
 *    c. Existing swiftc -> /tmp/ft-l0-lab cache build flow.
 *
 * @param {{
 *   isPackaged?: boolean,
 *   resourcesPath?: string,
 *   desktopDir?: string,
 *   platform?: NodeJS.Platform,
 *   env?: Record<string, string | undefined>,
 *   fs?: typeof fs,
 *   spawnSync?: typeof spawnSync,
 *   labDir?: string
 * }} [overrides]
 * @returns {{
 *   ok: boolean,
 *   path: string | null,
 *   source: 'packaged_prebuilt' | 'env_override' | 'dev_prebuilt' | 'dev_swiftc_cache' | null,
 *   reason: string | null
 * }}
 */
export function resolveMacosSpeechHelper(overrides = {}) {
  const platform = overrides.platform ?? runtimeConfig.platform ?? process.platform;
  if (platform !== 'darwin') {
    return { ok: false, path: null, source: null, reason: 'platform_not_darwin' };
  }

  const isPackaged =
    overrides.isPackaged !== undefined ? Boolean(overrides.isPackaged) : runtimeConfig.isPackaged;
  const resourcesPath =
    overrides.resourcesPath !== undefined ? String(overrides.resourcesPath || '') : runtimeConfig.resourcesPath;
  const desktopDir =
    typeof overrides.desktopDir === 'string' && overrides.desktopDir.trim()
      ? overrides.desktopDir.trim()
      : runtimeConfig.desktopDir;
  const fsImpl = overrides.fs ?? runtimeConfig.fs ?? fs;
  const spawnSyncImpl = overrides.spawnSync ?? runtimeConfig.spawnSync ?? spawnSync;
  const env = overrides.env ?? runtimeConfig.env ?? process.env;
  const labDir =
    typeof overrides.labDir === 'string' && overrides.labDir.trim()
      ? overrides.labDir.trim()
      : runtimeConfig.labDir ?? LAB_DIR;

  if (isPackaged) {
    const packagedBin = packagedMacosSpeechHelperPath(resourcesPath);
    if (isExecutableFile(packagedBin, fsImpl)) {
      return { ok: true, path: packagedBin, source: 'packaged_prebuilt', reason: null };
    }
    return { ok: false, path: null, source: null, reason: 'helper_prebuilt_missing' };
  }

  // Dev / test env override (ignored in packaged builds).
  const envOverride = typeof env?.FT_SPEECH_HELPER_PATH === 'string' ? env.FT_SPEECH_HELPER_PATH.trim() : '';
  if (envOverride && isExecutableFile(envOverride, fsImpl)) {
    return { ok: true, path: envOverride, source: 'env_override', reason: null };
  }

  // Dev prebuilt bundle under desktop/native/prebuilt/.
  const devPrebuiltBin = devPrebuiltMacosSpeechHelperPath(desktopDir);
  if (isExecutableFile(devPrebuiltBin, fsImpl)) {
    return { ok: true, path: devPrebuiltBin, source: 'dev_prebuilt', reason: null };
  }

  // Dev fallback: compile on demand with swiftc into labDir (/tmp/ft-l0-lab).
  const swiftSource = path.join(desktopDir, 'native', 'macos-speech-helper.swift');
  const objcTrapSource = path.join(desktopDir, 'native', 'macos-speech-exception-trap.m');
  const objcTrapHeader = path.join(desktopDir, 'native', 'macos-speech-exception-trap.h');
  const plistSource = path.join(desktopDir, 'native', 'macos-speech-helper-Info.plist');
  const entitlementsSource = path.join(desktopDir, 'entitlements.mac.plist');

  if (
    !fsImpl.existsSync(swiftSource) ||
    !fsImpl.existsSync(plistSource) ||
    !fsImpl.existsSync(objcTrapSource)
  ) {
    return { ok: false, path: null, source: null, reason: 'helper_build_failed' };
  }

  try {
    fsImpl.mkdirSync(labDir, { recursive: true });
    const layout = macosSpeechHelperLayout(labDir);
    const sourceMtime = newestMtimeMs(
      [swiftSource, plistSource, entitlementsSource, objcTrapSource, objcTrapHeader],
      fsImpl
    );
    if (
      isExecutableFile(layout.binPath, fsImpl) &&
      fsImpl.statSync(layout.binPath).mtimeMs >= sourceMtime
    ) {
      return { ok: true, path: layout.binPath, source: 'dev_swiftc_cache', reason: null };
    }
    // Compile & codesign in an isolated staging directory, then atomically swap
    // into place so a running helper never executes a truncated or re-signed binary.
    const stageToken = `${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
    const stagingRoot = path.join(labDir, `.staging-${stageToken}`);
    const stagingLayout = macosSpeechHelperLayout(stagingRoot);
    const prevBackupAppDir = path.join(labDir, `.prev-${stageToken}-${HELPER_APP_NAME}`);
    const cleanupDir = (dir) => {
      try {
        if (typeof fsImpl.rmSync === 'function') {
          fsImpl.rmSync(dir, { recursive: true, force: true });
        }
      } catch {
        /* ignore cleanup errors */
      }
    };
    try {
      fsImpl.mkdirSync(stagingLayout.macosDir, { recursive: true });
      fsImpl.copyFileSync(plistSource, stagingLayout.plistPath);
      const compile = spawnSyncImpl(
        'swiftc',
        [
          '-O',
          '-import-objc-header',
          objcTrapHeader,
          '-o',
          stagingLayout.binPath,
          swiftSource,
          objcTrapSource,
          '-Xlinker',
          '-sectcreate',
          '-Xlinker',
          '__TEXT',
          '-Xlinker',
          '__info_plist',
          '-Xlinker',
          plistSource
        ],
        { encoding: 'utf8', timeout: 60_000 }
      );
      if (!compile || compile.status !== 0 || !fsImpl.existsSync(stagingLayout.binPath)) {
        logNativeHelperDiagnostic('swiftc_compile_failed', {
          error: 'helper_build_failed',
          exitCode: compile?.status ?? null,
          rawStderr: compile?.stderr || compile?.stdout || ''
        });
        return { ok: false, path: null, source: null, reason: 'helper_build_failed' };
      }
      if (fsImpl.existsSync(entitlementsSource)) {
        const sign = spawnSyncImpl(
          'codesign',
          [
            '--force',
            '--sign',
            '-',
            '--identifier',
            'com.twinsology.focus-tiger.speech-helper',
            '--entitlements',
            entitlementsSource,
            stagingLayout.appDir
          ],
          { encoding: 'utf8', timeout: 30_000 }
        );
        if (!sign || sign.status !== 0) {
          logNativeHelperDiagnostic('codesign_failed', {
            error: 'helper_build_failed',
            exitCode: sign?.status ?? null,
            rawStderr: sign?.stderr || sign?.stdout || ''
          });
          return { ok: false, path: null, source: null, reason: 'helper_build_failed' };
        }
      }
      if (typeof fsImpl.renameSync === 'function') {
        const hadExisting = fsImpl.existsSync(layout.appDir);
        if (hadExisting) {
          fsImpl.renameSync(layout.appDir, prevBackupAppDir);
        }
        try {
          fsImpl.renameSync(stagingLayout.appDir, layout.appDir);
        } catch (swapErr) {
          if (hadExisting && fsImpl.existsSync(prevBackupAppDir) && !fsImpl.existsSync(layout.appDir)) {
            try {
              fsImpl.renameSync(prevBackupAppDir, layout.appDir);
            } catch {
              /* ignore rollback error */
            }
          }
          throw swapErr;
        }
        cleanupDir(prevBackupAppDir);
      } else {
        fsImpl.mkdirSync(layout.macosDir, { recursive: true });
        fsImpl.copyFileSync(stagingLayout.plistPath, layout.plistPath);
        fsImpl.copyFileSync(stagingLayout.binPath, layout.binPath);
      }
      if (fsImpl.existsSync(layout.binPath)) {
        return { ok: true, path: layout.binPath, source: 'dev_swiftc_cache', reason: null };
      }
      return { ok: false, path: null, source: null, reason: 'helper_build_failed' };
    } finally {
      cleanupDir(stagingRoot);
      cleanupDir(prevBackupAppDir);
    }
  } catch {
    return { ok: false, path: null, source: null, reason: 'helper_build_failed' };
  }
}

/**
 * @param {{
 *   isPackaged?: boolean,
 *   resourcesPath?: string,
 *   desktopDir?: string,
 *   platform?: NodeJS.Platform,
 *   env?: Record<string, string | undefined>,
 *   fs?: typeof fs,
 *   spawnSync?: typeof spawnSync,
 *   labDir?: string
 * }} [overrides]
 * @returns {boolean}
 */
export function ensureMacosSpeechHelperBuilt(overrides = {}) {
  const res = resolveMacosSpeechHelper(overrides);
  if (res.ok && res.path) {
    resolvedHelperPath = res.path;
    lastUnavailableReason = null;
    return true;
  }
  resolvedHelperPath = null;
  lastUnavailableReason = res.reason || 'helper_build_failed';
  return false;
}

/**
 * @param {string} stdout
 * @param {number | null} code
 * @param {string} [stderr]
 * @returns {Record<string, unknown>}
 */
export function parseMacosSpeechHelperStdout(stdout, code, stderr = '', signal = null) {
  const lines = String(stdout || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const line =
    [...lines].reverse().find((entry) => {
      try {
        const json = JSON.parse(entry);
        if (!isPlainObject(json)) return true;
        if (json.command === 'level') return false;
        if (json.command === 'transcribe' && json.phase === 'listening') return false;
        return true;
      } catch {
        return true;
      }
    }) || '';
  /** @type {Record<string, unknown> | null} */
  let json = null;
  try {
    json = line ? JSON.parse(line) : null;
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  if (isPlainObject(json)) {
    return json;
  }
  const detail = signal ? `signal_${signal}` : `exit_${code ?? 'null'}`;
  return {
    ok: false,
    error: 'helper_crashed',
    detail,
    exitCode: code,
    ...(signal ? { signal } : {})
  };
}

/**
 * @param {string[]} args
 * @param {{
 *   stdin?: string,
 *   timeoutMs?: number,
 *   keepStdinOpen?: boolean,
 *   _platform?: string,
 *   _ensureBuilt?: () => boolean,
 *   _spawn?: typeof spawn
 * }} [opts]
 * @returns {Promise<{
 *   ok: boolean,
 *   json: Record<string, unknown> | null,
 *   stderr: string,
 *   exitCode: number | null,
 *   child?: import('node:child_process').ChildProcess
 * }>}
 */
export function runMacosSpeechHelper(args, opts = {}) {
  const platform = opts._platform ?? process.platform;
  const ensureBuilt = opts._ensureBuilt ?? ensureMacosSpeechHelperBuilt;
  const spawnFn = opts._spawn ?? spawn;
  if (platform !== 'darwin') {
    return Promise.resolve({
      ok: false,
      json: { ok: false, error: 'platform_not_darwin' },
      stderr: 'platform_not_darwin',
      exitCode: 1
    });
  }
  const built =
    ensureBuilt === ensureMacosSpeechHelperBuilt
      ? ensureMacosSpeechHelperBuilt({ platform })
      : ensureBuilt();
  if (!built) {
    const reason =
      ensureBuilt === ensureMacosSpeechHelperBuilt
        ? macosSpeechHelperUnavailableReason() || 'helper_build_failed'
        : 'helper_build_failed';
    return Promise.resolve({
      ok: false,
      json: { ok: false, error: reason },
      stderr: reason,
      exitCode: 1
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    let timedOut = false;
    /** @type {NodeJS.Timeout | null} */
    let timer = null;
    /** @type {NodeJS.Timeout | null} */
    let settleTimer = null;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (settleTimer) {
        clearTimeout(settleTimer);
        settleTimer = null;
      }
      resolve(result);
    };

    let child;
    try {
      child = spawnFn(macosSpeechHelperPath(), args, {
        stdio: ['pipe', 'pipe', 'pipe']
      });
    } catch (err) {
      const code = stableHelperErrorCode(err);
      finish({
        ok: false,
        json: { ok: false, error: 'helper_crashed', detail: code },
        stderr: code,
        exitCode: 1
      });
      return;
    }

    let stdout = '';
    let stderr = '';
    if (
      typeof opts.timeoutMs === 'number' &&
      Number.isFinite(opts.timeoutMs) &&
      opts.timeoutMs > 0
    ) {
      const safeTimeout = Math.min(opts.timeoutMs, MAX_TIMEOUT_MS);
      timer = setTimeout(() => {
        timedOut = true;
        terminateHelper(child);
        // Settle even if the helper never closes (e.g. stuck in an
        // uninterruptible state), so the gate IPC cannot hang forever.
        settleTimer = setTimeout(() => {
          finish({
            ok: false,
            json: { ok: false, error: 'helper_timeout' },
            stderr: 'helper_timeout',
            exitCode: null
          });
        }, HELPER_KILL_GRACE_MS * 2);
        settleTimer.unref?.();
      }, safeTimeout);
      timer.unref?.();
    }
    child.stdin?.on?.('error', () => {});
    child.stdout?.setEncoding?.('utf8');
    child.stderr?.setEncoding?.('utf8');
    child.stdout?.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr?.on('data', (chunk) => {
      stderr += chunk;
    });
    if (opts.stdin && child.stdin && !child.stdin.destroyed) {
      try {
        child.stdin.write(opts.stdin);
        if (!opts.keepStdinOpen && !child.stdin.destroyed) {
          child.stdin.end();
        }
      } catch {
        /* stdin pipe closed */
      }
    }
    child.on('close', (code, signal) => {
      if (timedOut) {
        logNativeHelperDiagnostic('helper_timeout', {
          error: 'helper_timeout',
          exitCode: code,
          signal,
          rawStderr: stderr
        });
        finish({
          ok: false,
          json: { ok: false, error: 'helper_timeout' },
          stderr: 'helper_timeout',
          exitCode: code
        });
        return;
      }
      const json = parseMacosSpeechHelperStdout(stdout, code, stderr, signal);
      const ok = code === 0 && json?.ok !== false;
      if (!ok) {
        logNativeHelperDiagnostic(`run:${args[0] || 'unknown'}`, {
          error: json?.error,
          detail: json?.detail,
          exitCode: code,
          signal,
          rawStderr: stderr
        });
      }
      finish({
        ok,
        json,
        stderr: boundedStderr(stderr),
        exitCode: code
      });
    });
    child.on('error', (err) => {
      const code = stableHelperErrorCode(err);
      finish({
        ok: false,
        json: { ok: false, error: 'helper_crashed', detail: code },
        stderr: code,
        exitCode: 1
      });
    });
  });
}

/**
 * @param {string} [locale]
 */
export async function probeMacosOnDeviceGate(locale = 'en-US') {
  const key = String(locale || 'en-US');
  const existing = inFlightGateProbes.get(key);
  if (existing) return existing;
  const runPromise = (async () => {
    const result = await runMacosSpeechHelper(['gate', '--locale', locale], {
      timeoutMs: 15_000
    });
    return {
      ...result,
      gatePassed:
        result.ok &&
        result.json?.onDeviceSupported === true &&
        result.json?.recognizerAvailable === true
    };
  })();
  inFlightGateProbes.set(key, runPromise);
  runPromise.finally(() => {
    if (inFlightGateProbes.get(key) === runPromise) {
      inFlightGateProbes.delete(key);
    }
  });
  return runPromise;
}

/**
 * Split helper stdout into complete JSON lines. Level lines are live mic loudness.
 *
 * @param {(json: Record<string, unknown>) => void} onJson
 * @returns {(chunk: string) => void}
 */
export function createSpeechHelperLineReader(onJson) {
  let pending = '';
  return (chunk) => {
    pending += String(chunk || '');
    const parts = pending.split('\n');
    pending = parts.pop() || '';
    for (const part of parts) {
      const line = part.trim();
      if (!line) continue;
      try {
        const json = JSON.parse(line);
        if (isPlainObject(json)) onJson(json);
      } catch {
        // Incomplete or non-JSON noise. The final parser still sees the raw stdout.
      }
    }
  };
}

/**
 * @param {string} [locale]
 * @param {number} [maxSeconds]
 * @param {{
 *   onLevel?: (rms: number) => void,
 *   platform?: string,
 *   ensureBuilt?: () => boolean,
 *   spawn?: typeof spawn
 * }} [hooks]
 */
export function startMacosSpeechTranscribe(locale = 'en-US', maxSeconds = 30, hooks = {}) {
  const platform = hooks.platform ?? process.platform;
  const ensureBuilt = hooks.ensureBuilt ?? ensureMacosSpeechHelperBuilt;
  const spawnFn = hooks.spawn ?? spawn;
  if (platform !== 'darwin') {
    return {
      child: null,
      finished: Promise.resolve({
        ok: false,
        json: { ok: false, error: 'platform_not_darwin' },
        stderr: 'platform_not_darwin',
        exitCode: 1
      })
    };
  }
  const built =
    ensureBuilt === ensureMacosSpeechHelperBuilt
      ? ensureMacosSpeechHelperBuilt({ platform })
      : ensureBuilt();
  if (!built) {
    const reason =
      ensureBuilt === ensureMacosSpeechHelperBuilt
        ? macosSpeechHelperUnavailableReason() || 'helper_build_failed'
        : 'helper_build_failed';
    return {
      child: null,
      finished: Promise.resolve({
        ok: false,
        json: { ok: false, error: reason },
        stderr: reason,
        exitCode: 1
      })
    };
  }

  const safeMaxSeconds =
    typeof maxSeconds === 'number' && Number.isFinite(maxSeconds) && maxSeconds > 0
      ? Math.round(maxSeconds)
      : 30;

  let child;
  try {
    child = spawnFn(
      macosSpeechHelperPath(),
      ['transcribe', '--locale', locale, '--max-seconds', String(safeMaxSeconds)],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );
  } catch (err) {
    // Synchronous spawn failure (e.g. invalid args / EAGAIN) must not escape.
    const code = stableHelperErrorCode(err);
    return {
      child: null,
      finished: Promise.resolve({
        ok: false,
        json: { ok: false, error: 'helper_crashed', detail: code },
        stderr: code,
        exitCode: 1
      })
    };
  }
  watchStdinStop(child);
  let stdout = '';
  let stderr = '';
  const onLevel = typeof hooks.onLevel === 'function' ? hooks.onLevel : null;
  const onReady = typeof hooks.onReady === 'function' ? hooks.onReady : null;
  const readyTimeoutMs =
    typeof hooks.readyTimeoutMs === 'number' &&
    Number.isFinite(hooks.readyTimeoutMs) &&
    hooks.readyTimeoutMs > 0
      ? hooks.readyTimeoutMs
      : TRANSCRIBE_READY_TIMEOUT_MS;
  /** @type {(val: { ready: boolean, result?: any }) => void} */
  let settleReady = () => {};
  let readySettled = false;
  /** @type {NodeJS.Timeout | null} */
  let readyTimer = null;
  const markReady = (val) => {
    if (readySettled) return;
    readySettled = true;
    if (readyTimer) {
      clearTimeout(readyTimer);
      readyTimer = null;
    }
    settleReady(val);
    if (val.ready && onReady) {
      try {
        onReady();
      } catch {
        /* ignore onReady errors */
      }
    }
  };
  const ready = new Promise((resolve) => {
    settleReady = resolve;
  });
  readyTimer = setTimeout(() => {
    markReady({ ready: true });
  }, readyTimeoutMs);
  readyTimer.unref?.();

  const readLines = createSpeechHelperLineReader((json) => {
    if (json.command === 'transcribe' && json.phase === 'listening') {
      markReady({ ready: true });
      return;
    }
    if (!onLevel || json.command !== 'level') return;
    const rms = Number(json.rms);
    if (!Number.isFinite(rms)) return;
    onLevel(rms);
  });
  child.stdin?.on?.('error', () => {});
  child.stdout?.setEncoding?.('utf8');
  child.stderr?.setEncoding?.('utf8');
  child.stdout?.on('data', (chunk) => {
    stdout += chunk;
    readLines(chunk);
  });
  child.stderr?.on('data', (chunk) => {
    stderr += chunk;
  });

  const finished = new Promise((resolve) => {
    let settled = false;
    let timedOut = false;
    /** @type {NodeJS.Timeout | null} */
    let watchdog = null;
    /** @type {NodeJS.Timeout | null} */
    let settleTimer = null;
    const done = (val) => {
      if (settled) return;
      settled = true;
      if (watchdog) clearTimeout(watchdog);
      if (settleTimer) clearTimeout(settleTimer);
      resolve(val);
    };
    // Parent-side bound: the helper is asked to stop after maxSeconds, plus a
    // grace for recognition to finish. A wedged helper is terminated and the
    // session settles with a stable code instead of staying "listening".
    watchdog = setTimeout(() => {
      timedOut = true;
      terminateHelper(child);
      settleTimer = setTimeout(() => {
        done({
          ok: false,
          json: { ok: false, error: 'helper_timeout' },
          stderr: 'helper_timeout',
          exitCode: null
        });
      }, HELPER_KILL_GRACE_MS * 2);
      settleTimer.unref?.();
    }, safeMaxSeconds * 1000 + TRANSCRIBE_FINALIZE_GRACE_MS);
    watchdog.unref?.();
    child.on('close', (code, signal) => {
      if (timedOut) {
        const res = {
          ok: false,
          json: { ok: false, error: 'helper_timeout' },
          stderr: 'helper_timeout',
          exitCode: code
        };
        logNativeHelperDiagnostic('transcribe_timeout', {
          error: 'helper_timeout',
          exitCode: code,
          signal,
          rawStderr: stderr
        });
        markReady({ ready: false, result: res });
        done(res);
        return;
      }
      const json = parseMacosSpeechHelperStdout(stdout, code, stderr, signal);
      const ok = code === 0 && json?.ok !== false;
      const res = {
        ok,
        json,
        stderr: boundedStderr(stderr),
        exitCode: code
      };
      if (!ok) {
        logNativeHelperDiagnostic('transcribe_failed', {
          error: json?.error,
          detail: json?.detail,
          exitCode: code,
          signal,
          rawStderr: stderr
        });
      }
      markReady({ ready: ok, result: res });
      done(res);
    });
    child.on('error', (err) => {
      const code = stableHelperErrorCode(err);
      const res = {
        ok: false,
        json: { ok: false, error: 'helper_crashed', detail: code },
        stderr: code,
        exitCode: 1
      };
      logNativeHelperDiagnostic('transcribe_spawn_error', {
        error: 'helper_crashed',
        detail: code,
        rawStderr: stderr
      });
      markReady({ ready: false, result: res });
      done(res);
    });
  });

  const cancel = () => {
    try {
      if (child.stdin && !child.stdin.destroyed && !child.stdin.writableEnded) {
        child.stdin.write('stop\n');
        child.stdin.end();
      }
    } catch {
      /* ignore */
    }
    terminateHelper(child);
  };

  return { child, finished, ready, cancel };
}

/**
 * @param {string} stdout
 * @returns {Record<string, unknown>[]}
 */
export function parseMacosSpeechHelperJsonLines(stdout) {
  return String(stdout || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        const json = JSON.parse(line);
        return isPlainObject(json) ? json : null;
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

/**
 * @param {string} [locale]
 */
export async function probeMacosTtsGate(locale = 'en-US') {
  const result = await runMacosSpeechHelper(['tts-gate', '--locale', locale], {
    timeoutMs: 10_000
  });
  return {
    ...result,
    gatePassed: result.ok && result.json?.voiceAvailable === true
  };
}

/**
 * @param {string} text
 * @param {string} [locale]
 * @param {number | null} [rate]
 * @param {{
 *   platform?: string,
 *   ensureBuilt?: () => boolean,
 *   spawn?: typeof spawn,
 *   onRange?: (range: {
 *     command?: string,
 *     ok?: boolean,
 *     phase: 'range',
 *     location: number,
 *     length: number,
 *     charCount: number,
 *     elapsedMs: number
 *   }) => void
 * }} [deps]
 */
export function startMacosSpeechSpeak(text, locale = 'en-US', rate = null, deps = {}) {
  const platform = deps.platform ?? process.platform;
  const ensureBuilt = deps.ensureBuilt ?? ensureMacosSpeechHelperBuilt;
  const spawnFn = deps.spawn ?? spawn;
  if (platform !== 'darwin') {
    return {
      child: null,
      started: Promise.resolve({
        ok: false,
        json: { ok: false, error: 'platform_not_darwin' },
        stderr: 'platform_not_darwin',
        exitCode: 1
      }),
      finished: Promise.resolve({
        ok: false,
        json: { ok: false, error: 'platform_not_darwin' },
        stderr: 'platform_not_darwin',
        exitCode: 1
      })
    };
  }
  const built =
    ensureBuilt === ensureMacosSpeechHelperBuilt
      ? ensureMacosSpeechHelperBuilt({ platform })
      : ensureBuilt();
  if (!built) {
    const reason =
      ensureBuilt === ensureMacosSpeechHelperBuilt
        ? macosSpeechHelperUnavailableReason() || 'helper_build_failed'
        : 'helper_build_failed';
    const failed = {
      ok: false,
      json: { ok: false, error: reason },
      stderr: reason,
      exitCode: 1
    };
    return {
      child: null,
      started: Promise.resolve(failed),
      finished: Promise.resolve(failed)
    };
  }

  const args = ['speak', '--locale', locale, '--text', text];
  if (rate != null && Number.isFinite(rate)) {
    args.push('--rate', String(rate));
  }

  let child;
  try {
    child = spawnFn(macosSpeechHelperPath(), args, {
      stdio: ['pipe', 'pipe', 'pipe']
    });
  } catch (err) {
    // Synchronous spawn failure must not escape into the IPC handler.
    const code = stableHelperErrorCode(err);
    const failed = {
      ok: false,
      json: { ok: false, error: 'helper_crashed', detail: code },
      stderr: code,
      exitCode: 1
    };
    return {
      child: null,
      started: Promise.resolve({ ok: false, error: 'helper_crashed', detail: code }),
      finished: Promise.resolve(failed)
    };
  }
  watchStdinStop(child);
  let stdout = '';
  let stderr = '';
  child.stdin?.on?.('error', () => {});
  child.stdout?.setEncoding?.('utf8');
  child.stderr?.setEncoding?.('utf8');
  child.stdout?.on('data', (chunk) => {
    stdout += chunk;
  });
  child.stderr?.on('data', (chunk) => {
    stderr += chunk;
  });

  // Optional lip-sync `range` forwarding. Only armed when a caller passes
  // `onRange`; ranges are forwarded only after the `started` phase and stop
  // once the helper exits or errors. Callback errors are isolated.
  const onRange = typeof deps.onRange === 'function' ? deps.onRange : null;
  let rangeStartedSeen = false;
  let rangeClosed = false;
  /** @type {((chunk: unknown) => void) | null} */
  let onRangeData = null;
  const detachRange = () => {
    rangeClosed = true;
    if (!onRangeData) return;
    child.stdout?.off?.('data', onRangeData);
    onRangeData = null;
  };
  if (onRange) {
    const readRangeLines = createSpeechHelperLineReader((json) => {
      if (rangeClosed) return;
      if (json.phase === 'started') {
        rangeStartedSeen = true;
        return;
      }
      if (!rangeStartedSeen || json.phase !== 'range') return;
      try {
        onRange(json);
      } catch {
        /* range consumer errors must not break started/finished */
      }
    });
    onRangeData = (chunk) => {
      readRangeLines(chunk);
    };
    child.stdout?.on('data', onRangeData);
    child.on('close', detachRange);
    child.on('error', detachRange);
  }

  /** @type {() => void} */
  let onSpeakStarted = () => {};
  /** @type {(val: Record<string, unknown>) => void} */
  let settleStartedExternally = () => {};
  /** @type {Promise<Record<string, unknown>>} */
  const started = new Promise((resolve) => {
    let settled = false;
    const finishStarted = (val) => {
      if (settled) return;
      settled = true;
      if (val && val.phase === 'started') onSpeakStarted();
      child.stdout?.off?.('data', onData);
      resolve(val);
    };
    settleStartedExternally = finishStarted;
    const readStartedLines = createSpeechHelperLineReader((json) => {
      if (json.phase === 'started') {
        finishStarted(json);
      }
    });
    const onData = (chunk) => {
      readStartedLines(chunk);
    };
    child.stdout?.on('data', onData);
    child.on('close', () => {
      const lines = parseMacosSpeechHelperJsonLines(stdout);
      finishStarted(
        lines.find((line) => line.phase === 'started') || {
          ok: false,
          error: 'speak_never_started'
        }
      );
    });
    child.on('error', (err) => {
      finishStarted({
        ok: false,
        error: 'helper_crashed',
        detail: stableHelperErrorCode(err)
      });
    });
  });

  const finished = new Promise((resolve) => {
    let settled = false;
    let timedOut = false;
    /** @type {NodeJS.Timeout | null} */
    let startWatchdog = null;
    /** @type {NodeJS.Timeout | null} */
    let settleTimer = null;
    const done = (val) => {
      if (settled) return;
      settled = true;
      if (startWatchdog) clearTimeout(startWatchdog);
      if (settleTimer) clearTimeout(settleTimer);
      resolve(val);
    };
    // If the helper never reports "started" and never exits, terminate it so
    // speak() cannot hang in the "speaking" state forever.
    startWatchdog = setTimeout(() => {
      timedOut = true;
      settleStartedExternally({ ok: false, error: 'speak_never_started' });
      terminateHelper(child);
      settleTimer = setTimeout(() => {
        done({
          ok: false,
          json: { ok: false, error: 'speak_never_started' },
          stderr: 'helper_timeout',
          exitCode: null,
          lines: []
        });
      }, HELPER_KILL_GRACE_MS * 2);
      settleTimer.unref?.();
    }, SPEAK_START_TIMEOUT_MS);
    startWatchdog.unref?.();
    onSpeakStarted = () => {
      if (startWatchdog) {
        clearTimeout(startWatchdog);
        startWatchdog = null;
      }
    };
    child.on('close', (code) => {
      if (timedOut) {
        done({
          ok: false,
          json: { ok: false, error: 'speak_never_started' },
          stderr: 'helper_timeout',
          exitCode: code,
          lines: []
        });
        return;
      }
      const lines = parseMacosSpeechHelperJsonLines(stdout);
      const finalLine =
        lines.find((line) => line.phase === 'finished' || line.phase === 'stopped') ||
        parseMacosSpeechHelperStdout(stdout, code, stderr);
      done({
        ok: code === 0 && finalLine?.ok !== false,
        json: finalLine,
        stderr: boundedStderr(stderr),
        exitCode: code,
        lines
      });
    });
    child.on('error', (err) => {
      const code = stableHelperErrorCode(err);
      done({
        ok: false,
        json: { ok: false, error: 'helper_crashed', detail: code },
        stderr: code,
        exitCode: 1,
        lines: []
      });
    });
  });

  return { child, started, finished };
}

/**
 * @param {import('node:child_process').ChildProcess | null} child
 */
export function stopMacosSpeechSpeak(child) {
  if (
    !child ||
    child.killed ||
    !child.stdin ||
    child.stdin.destroyed ||
    child.stdin.writableEnded
  ) {
    return false;
  }
  try {
    child.stdin.write('stop\n');
    return true;
  } catch {
    return false;
  }
}
