/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Kokoro-82M neural TTS: Mac real-device self-check probe (first-pack Mac
 * acceptance #09). Short-lived, self-cleaning CLI: it inspects the model
 * directory, probes `onnxruntime-node`, optionally runs one short EN
 * (`bf_emma`) and one short JA (`jf_alpha`) synthesis benchmark, writes an
 * optional summary JSON, prints a 3–5 line receipt and exits. It never starts
 * a resident process and never throws an uncaught error.
 *
 *   node desktop/scripts/neural-tts-mac-probe.js --dry-run [--models-dir <path>] [--out <summary.json>]
 *   node desktop/scripts/neural-tts-mac-probe.js [--models-dir <path>] [--out <summary.json>]
 *
 * --dry-run only performs the static model/manifest checks and the runtime
 * probe (no ONNX inference) and always exits 0.
 *
 * Slice 2b (`systemTts/kokoroOnnxEngine.js`) is loaded lazily with a dynamic
 * import, so this script works before that slice lands: a missing engine is
 * reported as the structured reason `kokoro_engine_unavailable`.
 * Zero GPL: no `kokoro-js`, no espeak-ng.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

import { NEURAL_TTS_DEFAULT_VOICES } from '../systemTts/neuralTtsConfig.js';
import {
  NEURAL_TTS_MANIFEST_FILE,
  NEURAL_TTS_REQUIRED_ASSETS
} from '../systemTts/neuralTtsModelStore.js';

export const PROBE_NAME = 'neural-tts-mac-probe';
export const KOKORO_SAMPLE_RATE = 24000;

/** Structured reasons reported by the probe. */
export const PROBE_REASON = Object.freeze({
  MODELS_DIR_MISSING: 'models_dir_missing',
  MODELS_INCOMPLETE: 'models_incomplete',
  MANIFEST_INVALID: 'manifest_invalid',
  ONNX_RUNTIME_UNAVAILABLE: 'onnx_runtime_unavailable',
  ENGINE_UNAVAILABLE: 'kokoro_engine_unavailable',
  ENGINE_CREATE_FAILED: 'engine_create_failed',
  SYNTHESIS_FAILED: 'synthesis_failed',
  DRY_RUN: 'dry_run'
});

/** Default model directory on macOS: ~/Library/Application Support/Samatia/models/tts */
export function defaultNeuralTtsModelsDir(homeDir = os.homedir()) {
  return path.join(homeDir, 'Library', 'Application Support', 'Samatia', 'models', 'tts');
}

/** Short benchmark sentences, one per default voice. */
export const PROBE_BENCHMARKS = Object.freeze([
  Object.freeze({
    lang: 'en',
    voiceId: NEURAL_TTS_DEFAULT_VOICES.en.voiceId,
    text: 'Welcome back. Let us begin.'
  }),
  Object.freeze({
    lang: 'ja',
    voiceId: NEURAL_TTS_DEFAULT_VOICES.ja.voiceId,
    text: 'おかえりなさい。はじめましょう。'
  })
]);

export class ProbeArgError extends Error {}

/**
 * @param {string[]} argv
 * @returns {{ dryRun: boolean, modelsDir: string, out: string | null, help: boolean }}
 */
export function parseProbeArgs(argv = []) {
  const opts = { dryRun: false, modelsDir: defaultNeuralTtsModelsDir(), out: null, help: false };
  const args = Array.isArray(argv) ? argv : [];
  for (let i = 0; i < args.length; i += 1) {
    const raw = String(args[i]);
    const eq = raw.indexOf('=');
    const name = raw.startsWith('--') && eq > 0 ? raw.slice(0, eq) : raw;
    const inline = raw.startsWith('--') && eq > 0 ? raw.slice(eq + 1) : null;
    const takeValue = () => {
      const value = inline !== null ? inline : args[i + 1];
      if (inline === null) i += 1;
      if (typeof value !== 'string' || !value.trim() || value.startsWith('--')) {
        throw new ProbeArgError(`${name} requires a non-empty path`);
      }
      return value;
    };
    if (name === '--dry-run') opts.dryRun = true;
    else if (name === '--models-dir') opts.modelsDir = path.resolve(takeValue());
    else if (name === '--out') opts.out = path.resolve(takeValue());
    else if (name === '--help' || name === '-h') opts.help = true;
    else throw new ProbeArgError(`unknown argument: ${raw}`);
  }
  return opts;
}

function errorText(err) {
  if (err && typeof err === 'object' && typeof err.message === 'string') return err.message;
  return String(err ?? 'unknown error');
}

function round(value, digits = 3) {
  if (!Number.isFinite(value)) return null;
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

function statSafe(p) {
  try {
    return fs.statSync(p);
  } catch {
    return null;
  }
}

/**
 * Static model asset check: directory, required assets and manifest.json
 * exist and are non-empty, manifest parses as JSON.
 *
 * @param {string} modelsDir
 */
export function inspectModelAssets(modelsDir) {
  const dirStat = statSafe(modelsDir);
  const dirExists = Boolean(dirStat && dirStat.isDirectory());
  const expected = [...NEURAL_TTS_REQUIRED_ASSETS, NEURAL_TTS_MANIFEST_FILE];
  const files = expected.map((relativePath) => {
    const st = dirExists ? statSafe(path.join(modelsDir, relativePath)) : null;
    const exists = Boolean(st && st.isFile());
    const bytes = exists ? st.size : 0;
    return { relativePath, exists, bytes, nonEmpty: exists && bytes > 0 };
  });
  const missing = files.filter((f) => !f.nonEmpty).map((f) => f.relativePath);

  let manifestParsed = false;
  let manifestValid = false;
  let manifestVersion = null;
  let manifestReason = null;
  const manifestEntry = files.find((f) => f.relativePath === NEURAL_TTS_MANIFEST_FILE);
  if (manifestEntry && manifestEntry.nonEmpty) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(modelsDir, NEURAL_TTS_MANIFEST_FILE), 'utf8'));
      manifestParsed = true;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        manifestValid = true;
        manifestVersion = typeof parsed.version === 'string' ? parsed.version : null;
      } else {
        manifestReason = 'manifest.json must contain a JSON object';
      }
    } catch {
      manifestReason = 'manifest.json is not valid JSON';
    }
  } else {
    manifestReason = 'manifest.json is missing or empty';
  }

  const modelsReady = dirExists && missing.length === 0 && manifestValid;
  let reason = null;
  if (!dirExists) reason = PROBE_REASON.MODELS_DIR_MISSING;
  else if (missing.length) reason = PROBE_REASON.MODELS_INCOMPLETE;
  else if (!manifestValid) reason = PROBE_REASON.MANIFEST_INVALID;

  return {
    modelsDir,
    dirExists,
    files,
    missing,
    manifestParsed,
    manifestValid,
    manifestVersion,
    manifestReason,
    modelsReady,
    reason
  };
}

/** Default runtime probe: dynamic import, never throws. */
export async function defaultCheckOnnxRuntime() {
  try {
    const mod = await import('onnxruntime-node');
    const runtime = mod && (mod.InferenceSession ? mod : mod.default);
    if (!runtime || !runtime.InferenceSession) {
      return { available: false, reason: PROBE_REASON.ONNX_RUNTIME_UNAVAILABLE, message: 'onnxruntime-node loaded without InferenceSession' };
    }
    return { available: true, reason: null };
  } catch (err) {
    return { available: false, reason: PROBE_REASON.ONNX_RUNTIME_UNAVAILABLE, message: errorText(err) };
  }
}

/** Default engine loader: lazy dynamic import of Slice 2b, never throws. */
export async function defaultCreateEngine(options = {}) {
  let mod;
  try {
    mod = await import('../systemTts/kokoroOnnxEngine.js');
  } catch (err) {
    return { ok: false, reason: PROBE_REASON.ENGINE_UNAVAILABLE, message: `kokoroOnnxEngine.js could not be loaded: ${errorText(err)}` };
  }
  if (!mod || typeof mod.createKokoroOnnxEngine !== 'function') {
    return { ok: false, reason: PROBE_REASON.ENGINE_UNAVAILABLE, message: 'kokoroOnnxEngine.js does not export createKokoroOnnxEngine' };
  }
  try {
    const engine = mod.createKokoroOnnxEngine(options);
    if (!engine || typeof engine.synthesize !== 'function') {
      return { ok: false, reason: PROBE_REASON.ENGINE_CREATE_FAILED, message: 'engine has no synthesize()' };
    }
    return { ok: true, engine };
  } catch (err) {
    return { ok: false, reason: PROBE_REASON.ENGINE_CREATE_FAILED, message: errorText(err) };
  }
}

function pcmLength(pcm) {
  if (!pcm) return 0;
  if (typeof pcm.length === 'number') return pcm.length;
  return 0;
}

function rmsPeakOf(result) {
  const env = result?.rmsEnvelope;
  let peak = null;
  if (Array.isArray(env) && env.length) {
    for (const frame of env) {
      const v = typeof frame === 'number' ? frame : Number(frame?.rms);
      if (Number.isFinite(v) && (peak === null || v > peak)) peak = v;
    }
  }
  if (peak === null && result?.pcm && typeof result.pcm.length === 'number') {
    let sumPeak = 0;
    const pcm = result.pcm;
    // Windowed RMS (25 ms at the reported sample rate) as a fallback.
    const rate = Number(result.sampleRate) > 0 ? Number(result.sampleRate) : KOKORO_SAMPLE_RATE;
    const win = Math.max(1, Math.round(rate * 0.025));
    for (let start = 0; start < pcm.length; start += win) {
      const end = Math.min(pcm.length, start + win);
      let acc = 0;
      for (let i = start; i < end; i += 1) acc += Number(pcm[i]) ** 2;
      const rms = Math.sqrt(acc / Math.max(1, end - start));
      if (rms > sumPeak) sumPeak = rms;
    }
    peak = sumPeak;
  }
  return peak === null ? null : round(peak, 4);
}

async function runBenchmark(engine, bench, now) {
  const started = now();
  let result;
  try {
    result = await engine.synthesize(bench.text, { locale: bench.lang, voiceId: bench.voiceId });
  } catch (err) {
    return {
      lang: bench.lang,
      voiceId: bench.voiceId,
      ok: false,
      reason: PROBE_REASON.SYNTHESIS_FAILED,
      message: errorText(err),
      latencyMs: round(now() - started, 1)
    };
  }
  const latencyMs = round(now() - started, 1);
  if (!result || result.ok !== true) {
    return {
      lang: bench.lang,
      voiceId: bench.voiceId,
      ok: false,
      reason: typeof result?.reason === 'string' ? result.reason : PROBE_REASON.SYNTHESIS_FAILED,
      message: typeof result?.message === 'string' ? result.message : 'synthesis did not return audio',
      latencyMs
    };
  }
  const count = pcmLength(result.pcm);
  const sampleRate = Number(result.sampleRate) > 0 ? Number(result.sampleRate) : null;
  const firstChunk = Number(result.firstChunkLatencyMs);
  return {
    lang: bench.lang,
    voiceId: typeof result.voiceId === 'string' ? result.voiceId : bench.voiceId,
    ok: count > 0,
    reason: count > 0 ? null : 'invalid_audio_output',
    latencyMs,
    firstChunkLatencyMs: Number.isFinite(firstChunk) ? round(firstChunk, 1) : latencyMs,
    sampleRate,
    pcmSampleCount: count,
    durationMs: sampleRate ? round((count / sampleRate) * 1000, 1) : null,
    rmsPeak: rmsPeakOf(result)
  };
}

/**
 * Run the probe. Always resolves to a structured result.
 *
 * @param {{
 *   dryRun?: boolean,
 *   modelsDir?: string,
 *   out?: string | null,
 *   checkOnnxRuntime?: () => Promise<any> | any,
 *   createEngine?: (options: { modelsDir: string }) => Promise<any> | any,
 *   now?: () => number
 * }} [options]
 */
export async function runNeuralTtsMacProbe(options = {}) {
  const dryRun = options.dryRun === true;
  const modelsDir = typeof options.modelsDir === 'string' && options.modelsDir.trim()
    ? path.resolve(options.modelsDir)
    : defaultNeuralTtsModelsDir();
  const now = typeof options.now === 'function' ? options.now : () => performance.now();
  const checkRuntime = typeof options.checkOnnxRuntime === 'function' ? options.checkOnnxRuntime : defaultCheckOnnxRuntime;
  const createEngine = typeof options.createEngine === 'function' ? options.createEngine : defaultCreateEngine;

  const result = {
    probe: PROBE_NAME,
    generatedAt: new Date().toISOString(),
    platform: process.platform,
    node: process.version,
    dryRun,
    modelsDir,
    models: null,
    modelsReady: false,
    onnxRuntime: null,
    synthesis: { ran: false, skippedReason: null, benchmarks: [] },
    ok: false,
    reason: null,
    exitCode: 0
  };

  try {
    result.models = inspectModelAssets(modelsDir);
    result.modelsReady = result.models.modelsReady;

    let runtime;
    try {
      runtime = await checkRuntime();
    } catch (err) {
      runtime = { available: false, reason: PROBE_REASON.ONNX_RUNTIME_UNAVAILABLE, message: errorText(err) };
    }
    const available = runtime === true || runtime?.available === true;
    result.onnxRuntime = {
      available,
      reason: available ? null : (typeof runtime?.reason === 'string' ? runtime.reason : PROBE_REASON.ONNX_RUNTIME_UNAVAILABLE),
      message: available ? null : (typeof runtime?.message === 'string' ? runtime.message : null)
    };

    if (dryRun) {
      result.synthesis.skippedReason = PROBE_REASON.DRY_RUN;
      result.ok = result.modelsReady && available;
      result.reason = result.modelsReady ? (available ? null : result.onnxRuntime.reason) : result.models.reason;
      result.exitCode = 0;
    } else if (!result.modelsReady) {
      result.synthesis.skippedReason = result.models.reason;
      result.reason = result.models.reason;
      result.exitCode = 1;
    } else if (!available) {
      result.synthesis.skippedReason = result.onnxRuntime.reason;
      result.reason = result.onnxRuntime.reason;
      result.exitCode = 1;
    } else {
      let engine = null;
      try {
        let created;
        try {
          created = await createEngine({ modelsDir });
        } catch (err) {
          created = { ok: false, reason: PROBE_REASON.ENGINE_CREATE_FAILED, message: errorText(err) };
        }
        // Accept either an engine object or a structured { ok, engine } wrapper.
        if (created && typeof created.synthesize === 'function') engine = created;
        else if (created && created.ok === true && created.engine && typeof created.engine.synthesize === 'function') engine = created.engine;
        if (!engine) {
          const reason = typeof created?.reason === 'string' ? created.reason : PROBE_REASON.ENGINE_UNAVAILABLE;
          result.synthesis.skippedReason = reason;
          result.reason = reason;
          result.synthesis.message = typeof created?.message === 'string' ? created.message : null;
          result.exitCode = 1;
        } else {
          result.synthesis.ran = true;
          for (const bench of PROBE_BENCHMARKS) {
            result.synthesis.benchmarks.push(await runBenchmark(engine, bench, now));
          }
          const failed = result.synthesis.benchmarks.find((b) => !b.ok);
          result.ok = !failed;
          result.reason = failed ? failed.reason : null;
          result.exitCode = failed ? 1 : 0;
        }
      } finally {
        if (engine && typeof engine.dispose === 'function') {
          try {
            await engine.dispose();
            result.synthesis.disposed = true;
          } catch {
            result.synthesis.disposed = false;
          }
        }
      }
    }
  } catch (err) {
    result.ok = false;
    result.reason = 'probe_error';
    result.message = errorText(err);
    result.exitCode = dryRun ? 0 : 1;
  }

  if (typeof options.out === 'string' && options.out.trim()) {
    const outPath = path.resolve(options.out);
    try {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, `${JSON.stringify(result, null, 2)}\n`);
      result.outPath = outPath;
    } catch (err) {
      result.outError = errorText(err);
    }
  }
  return result;
}

/**
 * 3–5 line human receipt.
 * @param {Record<string, any>} r
 * @returns {string}
 */
export function formatProbeSummary(r) {
  const lines = [];
  lines.push(`[${PROBE_NAME}] ${r.dryRun ? 'dry-run' : 'live'} · ${r.ok ? 'OK' : 'NOT READY'} · reason=${r.reason ?? 'none'} · exit=${r.exitCode}`);
  const m = r.models;
  if (m) {
    const present = m.files.filter((f) => f.nonEmpty).length;
    lines.push(`models: ${m.modelsReady ? 'ready' : 'not ready'} (${present}/${m.files.length} files, manifest ${m.manifestValid ? 'valid' : 'invalid'}) · ${m.modelsDir}${m.missing.length ? ` · missing: ${m.missing.join(', ')}` : ''}`);
  } else {
    lines.push('models: not inspected');
  }
  lines.push(`onnxruntime-node: ${r.onnxRuntime?.available ? 'available' : `unavailable (${r.onnxRuntime?.reason ?? PROBE_REASON.ONNX_RUNTIME_UNAVAILABLE})`}`);
  const s = r.synthesis || { ran: false, benchmarks: [] };
  if (s.ran) {
    const parts = s.benchmarks.map((b) => b.ok
      ? `${b.lang}/${b.voiceId} ${b.latencyMs}ms ${b.sampleRate ?? '?'}Hz ${b.pcmSampleCount} samples rmsPeak=${b.rmsPeak ?? 'n/a'}`
      : `${b.lang}/${b.voiceId} failed (${b.reason})`);
    lines.push(`synthesis: ${parts.join(' · ')}`);
  } else {
    lines.push(`synthesis: skipped (${s.skippedReason ?? 'not run'})`);
  }
  if (r.outPath) lines.push(`summary: ${r.outPath}`);
  else if (r.outError) lines.push(`summary: not written (${r.outError})`);
  return lines.join('\n');
}

export const PROBE_USAGE = 'usage: neural-tts-mac-probe.js [--dry-run] [--models-dir <path>] [--out <summary.json>]';

export async function main(argv = process.argv.slice(2), io = {}) {
  const write = typeof io.write === 'function' ? io.write : (text) => process.stdout.write(text);
  let opts;
  try {
    opts = parseProbeArgs(argv);
  } catch (err) {
    write(`[${PROBE_NAME}] argument error: ${errorText(err)}\n${PROBE_USAGE}\n`);
    return 2;
  }
  if (opts.help) {
    write(`${PROBE_USAGE}\n`);
    return 0;
  }
  const result = await runNeuralTtsMacProbe(opts);
  write(`${formatProbeSummary(result)}\n`);
  return result.exitCode;
}

function isDirectRun() {
  try {
    return Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isDirectRun()) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      process.stdout.write(`[${PROBE_NAME}] unexpected error: ${errorText(err)}\n`);
      process.exitCode = 1;
    }
  );
}
