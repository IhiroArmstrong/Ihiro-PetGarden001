/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Yin local neural TTS (Slice 1a): default model + voice contract.
 *
 * Decision (Armstrong, 2026-12-27 12:57 UTC+8):
 * - Model: Kokoro-82M v1.0, `model_q8f16.onnx` (~82 MB).
 * - EN default voice `bf_emma`, which MUST be phonemized with British
 *   English (`en-gb`) G2P. JA default voice `jf_alpha`.
 * - Distribution strategy A: silent first download into
 *   `Application Support/Samatia/models/tts/`. Until the file is downloaded
 *   AND its SHA256 is verified, speech stays on `macos-speech-helper`;
 *   once verified, new utterances hot-switch to the neural engine.
 *
 * Zero-GPL pipeline: Kokoro-82M weights are Apache-2.0. Do NOT bundle
 * `kokoro-js` (it pulls `phonemizer` / espeak-ng WASM, GPLv3) or
 * sherpa-onnx < 2.0 (statically links espeak-ng / piper-phonemize).
 * English G2P must use a BSD/Apache dictionary + rules path with no
 * espeak-ng fallback; Japanese G2P must use OpenJTalk (Modified BSD) or
 * kuromoji (Apache-2.0) with UniDic under its BSD terms.
 *
 * This module is a pure contract: it does not download, hash, or synthesize.
 */

import path from 'node:path';

/** Model family identifier. */
export const NEURAL_TTS_MODEL_ID = 'kokoro-82m-v1.0';

/** On-disk model file (q8f16 quantization, ~82 MB). */
export const NEURAL_TTS_MODEL_FILENAME = 'model_q8f16.onnx';

/** Approximate model size in megabytes, for download planning only. */
export const NEURAL_TTS_MODEL_APPROX_MB = 82;

/**
 * Directory segments under the Electron `userData` dir
 * (`Application Support/Samatia`), i.e. `Application Support/Samatia/models/tts/`.
 */
export const NEURAL_TTS_MODELS_SUBDIR = 'models/tts';

/**
 * Model lifecycle. `'ready'` is only valid after the downloaded file has
 * passed SHA256 verification.
 *
 * @readonly
 */
export const NEURAL_TTS_MODEL_STATUS = Object.freeze({
  NOT_DOWNLOADED: 'not_downloaded',
  DOWNLOADING: 'downloading',
  VERIFYING: 'verifying',
  READY: 'ready',
  FAILED: 'failed'
});

/**
 * Default voices. EN is pinned to British English G2P.
 *
 * @readonly
 */
export const NEURAL_TTS_DEFAULT_VOICES = Object.freeze({
  en: Object.freeze({ voiceId: 'bf_emma', g2pLocale: 'en-gb' }),
  ja: Object.freeze({ voiceId: 'jf_alpha', g2pLocale: 'ja' })
});

/**
 * @param {unknown} userDataDir Electron `app.getPath('userData')`
 * @returns {string | null}
 */
export function resolveNeuralTtsModelDir(userDataDir) {
  if (typeof userDataDir !== 'string' || !userDataDir.trim()) return null;
  return path.join(userDataDir, 'models', 'tts');
}

/**
 * @param {unknown} userDataDir
 * @returns {string | null}
 */
export function resolveNeuralTtsModelPath(userDataDir) {
  const dir = resolveNeuralTtsModelDir(userDataDir);
  return dir ? path.join(dir, NEURAL_TTS_MODEL_FILENAME) : null;
}

/**
 * Map a speech locale to the default neural voice.
 * `en` / `en-*` → `bf_emma` + `en-gb`; `ja` / `ja-*` → `jf_alpha` + `ja`.
 * Any other locale returns `null` (caller stays on macos-speech-helper).
 *
 * @param {unknown} locale
 * @returns {{ voiceId: string, g2pLocale: string } | null}
 */
export function resolveNeuralTtsVoiceForLocale(locale) {
  if (typeof locale !== 'string') return null;
  const normalized = locale.trim().toLowerCase().replace(/_/g, '-');
  if (!normalized) return null;
  const primary = normalized.split('-')[0];
  if (primary === 'en') return { ...NEURAL_TTS_DEFAULT_VOICES.en };
  if (primary === 'ja') return { ...NEURAL_TTS_DEFAULT_VOICES.ja };
  return null;
}

/**
 * True only when the model is `'ready'` and SHA256 verification has not
 * been reported as failed. Accepts a status string, `true`, or a state
 * object `{ status | state, sha256Verified }`.
 *
 * A bare `'ready'` string is trusted because the status contract says
 * `'ready'` is assigned only after SHA256 verification. An object that
 * says `'ready'` but carries `sha256Verified: false` is not ready.
 *
 * @param {unknown} state
 * @returns {boolean}
 */
export function isNeuralTtsModelReady(state) {
  if (state === true) return true;
  if (typeof state === 'string') return state === NEURAL_TTS_MODEL_STATUS.READY;
  if (!state || typeof state !== 'object') return false;
  const record = /** @type {Record<string, unknown>} */ (state);
  if (record.sha256Verified === false) return false;
  const status = record.status ?? record.state;
  if (status === NEURAL_TTS_MODEL_STATUS.READY) return true;
  return record.ready === true && record.sha256Verified === true;
}
