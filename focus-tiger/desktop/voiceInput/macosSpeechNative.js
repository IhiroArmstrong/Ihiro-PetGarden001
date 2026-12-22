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
const SWIFT_SOURCE = path.join(__dirname, '..', 'native', 'macos-speech-helper.swift');
const OBJC_TRAP_SOURCE = path.join(__dirname, '..', 'native', 'macos-speech-exception-trap.m');
const OBJC_TRAP_HEADER = path.join(__dirname, '..', 'native', 'macos-speech-exception-trap.h');
const PLIST_SOURCE = path.join(__dirname, '..', 'native', 'macos-speech-helper-Info.plist');
const ENTITLEMENTS_SOURCE = path.join(__dirname, '..', 'entitlements.mac.plist');
const LAB_DIR = '/tmp/ft-l0-lab';
const MAX_TIMEOUT_MS = 2_147_483_647;

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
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
  const appDir = path.join(labDir, 'FocusTigerSpeechHelper.app');
  return {
    appDir,
    macosDir: path.join(appDir, 'Contents', 'MacOS'),
    plistPath: path.join(appDir, 'Contents', 'Info.plist'),
    binPath: path.join(appDir, 'Contents', 'MacOS', 'macos-speech-helper')
  };
}

/**
 * @returns {string}
 */
export function macosSpeechHelperPath() {
  return macosSpeechHelperLayout().binPath;
}

/**
 * @param {string[]} files
 * @returns {number}
 */
function newestMtimeMs(files) {
  return Math.max(
    0,
    ...files.filter((file) => fs.existsSync(file)).map((file) => fs.statSync(file).mtimeMs)
  );
}

/**
 * @returns {boolean}
 */
export function ensureMacosSpeechHelperBuilt() {
  if (process.platform !== 'darwin') return false;
  if (!fs.existsSync(SWIFT_SOURCE) || !fs.existsSync(PLIST_SOURCE) || !fs.existsSync(OBJC_TRAP_SOURCE)) {
    return false;
  }
  fs.mkdirSync(LAB_DIR, { recursive: true });
  const layout = macosSpeechHelperLayout();
  const sourceMtime = newestMtimeMs([
    SWIFT_SOURCE,
    PLIST_SOURCE,
    ENTITLEMENTS_SOURCE,
    OBJC_TRAP_SOURCE,
    OBJC_TRAP_HEADER
  ]);
  if (fs.existsSync(layout.binPath) && fs.statSync(layout.binPath).mtimeMs >= sourceMtime) {
    return true;
  }
  fs.mkdirSync(layout.macosDir, { recursive: true });
  fs.copyFileSync(PLIST_SOURCE, layout.plistPath);
  const compile = spawnSync(
    'swiftc',
    [
      '-O',
      '-import-objc-header',
      OBJC_TRAP_HEADER,
      '-o',
      layout.binPath,
      SWIFT_SOURCE,
      OBJC_TRAP_SOURCE,
      '-Xlinker',
      '-sectcreate',
      '-Xlinker',
      '__TEXT',
      '-Xlinker',
      '__info_plist',
      '-Xlinker',
      PLIST_SOURCE
    ],
    { encoding: 'utf8', timeout: 60_000 }
  );
  if (compile.status !== 0) {
    throw new Error(
      compile.stderr?.trim() || compile.stdout?.trim() || 'swiftc_failed'
    );
  }
  if (fs.existsSync(ENTITLEMENTS_SOURCE)) {
    spawnSync(
      'codesign',
      [
        '--force',
        '--sign',
        '-',
        '--identifier',
        'com.twinsology.focus-tiger.speech-helper',
        '--entitlements',
        ENTITLEMENTS_SOURCE,
        layout.appDir
      ],
      { encoding: 'utf8', timeout: 30_000 }
    );
  }
  return fs.existsSync(layout.binPath);
}

/**
 * @param {string} stdout
 * @param {number | null} code
 * @param {string} [stderr]
 * @returns {Record<string, unknown>}
 */
export function parseMacosSpeechHelperStdout(stdout, code, stderr = '') {
  const lines = String(stdout || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const line =
    [...lines].reverse().find((entry) => {
      try {
        const json = JSON.parse(entry);
        return !(isPlainObject(json) && json.command === 'level');
      } catch {
        return true;
      }
    }) || '';
  /** @type {Record<string, unknown> | null} */
  let json = null;
  try {
    json = line ? JSON.parse(line) : null;
  } catch {
    return { ok: false, error: 'invalid_json', raw: line || String(stdout || '').trim() };
  }
  if (isPlainObject(json)) {
    return json;
  }
  return {
    ok: false,
    error: 'helper_crashed',
    detail: String(stderr || '').trim() || `exit_${code ?? 'null'}`,
    exitCode: code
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
  if (!ensureBuilt()) {
    return Promise.resolve({
      ok: false,
      json: { ok: false, error: 'helper_build_failed' },
      stderr: 'helper_build_failed',
      exitCode: 1
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    /** @type {NodeJS.Timeout | null} */
    let timer = null;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      resolve(result);
    };

    let child;
    try {
      child = spawnFn(macosSpeechHelperPath(), args, {
        stdio: ['pipe', 'pipe', 'pipe']
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || 'spawn_failed');
      finish({
        ok: false,
        json: { ok: false, error: msg },
        stderr: msg,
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
        try {
          child.kill('SIGTERM');
        } catch {
          /* ignore kill errors */
        }
      }, safeTimeout);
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
    child.on('close', (code) => {
      const json = parseMacosSpeechHelperStdout(stdout, code, stderr);
      finish({
        ok: code === 0 && json?.ok !== false,
        json,
        stderr: stderr.trim(),
        exitCode: code
      });
    });
    child.on('error', (err) => {
      const msg = err instanceof Error ? err.message : String(err || 'helper_error');
      finish({
        ok: false,
        json: { ok: false, error: msg },
        stderr: msg,
        exitCode: 1
      });
    });
  });
}

/**
 * @param {string} [locale]
 */
export async function probeMacosOnDeviceGate(locale = 'en-US') {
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
  if (!ensureBuilt()) {
    return {
      child: null,
      finished: Promise.resolve({
        ok: false,
        json: { ok: false, error: 'helper_build_failed' },
        stderr: 'helper_build_failed',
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
    const msg = err instanceof Error ? err.message : String(err || 'spawn_failed');
    return {
      child: null,
      finished: Promise.resolve({
        ok: false,
        json: { ok: false, error: 'helper_crashed', detail: msg },
        stderr: msg,
        exitCode: 1
      })
    };
  }
  let stdout = '';
  let stderr = '';
  const onLevel = typeof hooks.onLevel === 'function' ? hooks.onLevel : null;
  const readLines = createSpeechHelperLineReader((json) => {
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
    const done = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    child.on('close', (code) => {
      const json = parseMacosSpeechHelperStdout(stdout, code, stderr);
      done({
        ok: code === 0 && json?.ok !== false,
        json,
        stderr: stderr.trim(),
        exitCode: code
      });
    });
    child.on('error', (err) => {
      const msg = err instanceof Error ? err.message : String(err || 'helper_error');
      done({
        ok: false,
        json: { ok: false, error: msg },
        stderr: msg,
        exitCode: 1
      });
    });
  });

  return { child, finished };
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
  if (!ensureBuilt()) {
    const failed = {
      ok: false,
      json: { ok: false, error: 'helper_build_failed' },
      stderr: 'helper_build_failed',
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
    const msg = err instanceof Error ? err.message : String(err || 'spawn_failed');
    const failed = {
      ok: false,
      json: { ok: false, error: 'helper_crashed', detail: msg },
      stderr: msg,
      exitCode: 1
    };
    return {
      child: null,
      started: Promise.resolve({ ok: false, error: 'helper_crashed', detail: msg }),
      finished: Promise.resolve(failed)
    };
  }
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

  /** @type {Promise<Record<string, unknown>>} */
  const started = new Promise((resolve) => {
    let settled = false;
    const finishStarted = (val) => {
      if (settled) return;
      settled = true;
      child.stdout?.off?.('data', onData);
      resolve(val);
    };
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
      const msg = err instanceof Error ? err.message : String(err || 'helper_error');
      finishStarted({
        ok: false,
        error: msg
      });
    });
  });

  const finished = new Promise((resolve) => {
    let settled = false;
    const done = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    child.on('close', (code) => {
      const lines = parseMacosSpeechHelperJsonLines(stdout);
      const finalLine =
        lines.find((line) => line.phase === 'finished' || line.phase === 'stopped') ||
        parseMacosSpeechHelperStdout(stdout, code, stderr);
      done({
        ok: code === 0 && finalLine?.ok !== false,
        json: finalLine,
        stderr: stderr.trim(),
        exitCode: code,
        lines
      });
    });
    child.on('error', (err) => {
      const msg = err instanceof Error ? err.message : String(err || 'helper_error');
      done({
        ok: false,
        json: { ok: false, error: msg },
        stderr: msg,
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
