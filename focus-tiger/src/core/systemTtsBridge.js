/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Renderer bridge for Electron System TTS (macOS AVSpeechSynthesizer).
 * Web builds have no bridge; helpers must no-op.
 */

import { getDesktopShellBridge, isDesktopShellRuntime } from './desktopShell.js';
import {
  DESKTOP_COMPANION_WIDE_MIN_PX,
  isDesktopCompanionViewportAllowed
} from './desktopCompanionGate.js';
import {
  registerYinSpeechStopper,
  resolveYinSpeechStorage,
  shouldAllowYinSpeech
} from './yinSpeaksWithYouPreference.js';

try {
  registerYinSpeechStopper((g) => stopSystemTts(g));
} catch {
  /* silent */
}

/**
 * @param {string} locale
 * @returns {'en-US' | 'ja-JP'}
 */
export function mapLocaleToTtsLocale(locale) {
  const id = String(locale || 'en').toLowerCase();
  if (id.startsWith('ja')) return 'ja-JP';
  return 'en-US';
}

/**
 * Speak whenever Confide shows a reply body (Brief T34).
 * Route id is not a mute switch: crisis, aggression, Help Center redirect,
 * and unrecognised ids all speak the on-screen text. Empty body stays silent.
 * Stop/close/newest-wins remain the user's quiet path — this function does
 * not remove them.
 *
 * @param {string | null | undefined} [_route]
 * @param {string | null | undefined} [text]
 * @returns {boolean}
 */
export function shouldSpeakConfideReply(_route, text) {
  if (text !== undefined) return String(text || '').trim().length > 0;
  return true;
}

/**
 * @param {object} [globalObj]
 * @returns {null | {
 *   getGate?: (locale?: string) => Promise<unknown>,
 *   speak?: (payload: { text?: string, locale?: string }) => Promise<unknown>,
 *   stop?: () => Promise<unknown>,
 *   snapshot?: () => Promise<unknown>,
 *   onStatus?: (cb: (payload: object) => void) => () => void,
 *   onRange?: (cb: (payload: {
 *     command?: string,
 *     ok?: boolean,
 *     phase?: 'range',
 *     location?: number,
 *     length?: number,
 *     charCount?: number,
 *     elapsedMs?: number
 *   }) => void) => () => void
 * }}
 */
export function getSystemTtsBridge(globalObj = globalThis) {
  const shell = getDesktopShellBridge(globalObj);
  const systemTts = shell && shell.systemTts;
  return systemTts && typeof systemTts === 'object' ? systemTts : null;
}

/**
 * @param {object} [globalObj]
 * @returns {boolean}
 */
export function hasSystemTtsBridge(globalObj = globalThis) {
  return getSystemTtsBridge(globalObj) != null;
}

export function canUseWebSpeech(globalObj = globalThis) {
  return Boolean(
    globalObj &&
      globalObj.speechSynthesis &&
      typeof globalObj.SpeechSynthesisUtterance === 'function'
  );
}

/**
 * Note-panel Voice + practice/guided announcements (11/27 rows 5, 8).
 * Confide reply speech stays on {@link canUseSystemTts} (desktop wide only).
 *
 * @param {{ widthPx?: number, globalObj?: object }} [opts]
 * @returns {boolean}
 */
export function canOfferPracticeVoice({
  widthPx: _widthPx = 0,
  globalObj = globalThis
} = {}) {
  if (isDesktopShellRuntime(globalObj) && hasSystemTtsBridge(globalObj)) {
    return true;
  }
  return canUseWebSpeech(globalObj);
}


/**
 * Renderer-side speech lifecycle (lip-sync fallback).
 *
 * Every product line goes through {@link speakSystemTts}, so this module emits
 * active lifecycle events itself instead of relying only on the Electron
 * bridge's `onStatus('speaking')` (which can be missed or arrive late) or on
 * word `onRange` events (absent on Web `speechSynthesis`). Events:
 *   { type: 'speaking' | 'done' | 'error' | 'stopped', utteranceId, source }
 * `utteranceId` is monotonic; a newer speak (newest-wins) or `stopSystemTts`
 * ends the previous utterance as `stopped`, and any late settlement of that
 * older utterance is ignored.
 */

/** @type {Set<(event: { type: string, utteranceId: number, source: string }) => void>} */
const lifecycleListeners = new Set();
let utteranceSeq = 0;
/** @type {{ id: number, source: 'electron' | 'web', active: boolean } | null} */
let currentUtterance = null;

/**
 * @param {(event: { type: 'speaking' | 'done' | 'error' | 'stopped', utteranceId: number, source: 'electron' | 'web' }) => void} listener
 * @returns {() => void} unsubscribe
 */
export function subscribeSystemTtsLifecycle(listener) {
  if (typeof listener !== 'function') return () => {};
  lifecycleListeners.add(listener);
  return () => {
    lifecycleListeners.delete(listener);
  };
}

/** Current active utterance id, or null when nothing dispatched is speaking. */
export function getActiveSystemTtsUtteranceId() {
  return currentUtterance && currentUtterance.active ? currentUtterance.id : null;
}

function emitLifecycle(type, utterance) {
  const event = { type, utteranceId: utterance.id, source: utterance.source };
  for (const listener of [...lifecycleListeners]) {
    try {
      listener(event);
    } catch {
      /* listener errors must not break speech */
    }
  }
}

/** @param {'done' | 'error' | 'stopped'} type */
function endUtterance(utterance, type) {
  if (!utterance || !utterance.active) return false;
  utterance.active = false;
  // A newer utterance already took over: never tear it down.
  if (!currentUtterance || currentUtterance.id !== utterance.id) return false;
  emitLifecycle(type, utterance);
  return true;
}

/** @param {'electron' | 'web'} source */
function beginUtterance(source) {
  if (currentUtterance && currentUtterance.active) {
    endUtterance(currentUtterance, 'stopped');
  }
  utteranceSeq += 1;
  currentUtterance = { id: utteranceSeq, source, active: true };
  emitLifecycle('speaking', currentUtterance);
  return currentUtterance;
}

export function resetSystemTtsLifecycleForTests() {
  lifecycleListeners.clear();
  currentUtterance = null;
  utteranceSeq = 0;
}

/**
 * Single dispatch point for every product speech request.
 *
 * There are two independent speakers — Confide replies and the focus-end
 * announcement — and the platform synthesizer will happily run both at once.
 * Routing everything through here makes the newest request win: stop first,
 * then speak.
 *
 * "Newest wins" is not a new product call. `task-confide-tts-v1` locks speech
 * to within 0–1s of the text appearing, which rules out queueing; and letting
 * the previous line finish while new text is already on screen would read the
 * wrong thing aloud.
 *
 * Returns synchronously so callers keep their "did we dispatch" contract, while
 * the stop→speak order is still guaranteed by chaining.
 *
 * @param {{ text?: string, locale?: string, globalObj?: object, onFinished?: () => void, rate?: number }} payload
 * @returns {boolean} true when a speak request was dispatched
 */
export function speakSystemTts({
  text,
  locale,
  globalObj = globalThis,
  onFinished,
  rate: _rate
} = {}) {
  const body = String(text || '').trim();
  if (!body) return false;

  // T139 office global true-mute: every product speech request passes here, so
  // Confide replies, Help Center read-aloud, guided meditation, announcements
  // and the offline whisper cannot bypass the mute or the cold-start choice.
  try {
    if (!shouldAllowYinSpeech(resolveYinSpeechStorage(undefined, globalObj))) {
      return false;
    }
  } catch {
    /* gate errors never block speech */
  }

  const finish =
    typeof onFinished === 'function'
      ? () => {
          try {
            onFinished();
          } catch {
            /* product callback */
          }
        }
      : null;

  const bridge = getSystemTtsBridge(globalObj);
  if (bridge && typeof bridge.speak === 'function') {
    const utterance = beginUtterance('electron');

    const stopped =
      typeof bridge.stop === 'function'
        ? Promise.resolve()
            .then(() => bridge.stop())
            .catch(() => {})
        : Promise.resolve();
    void stopped
      .then(() => bridge.speak({ text: body, locale }))
      .then(
        (result) => {
          finish?.();
          const res = result && typeof result === 'object' ? result : null;
          if (res && res.superseded) endUtterance(utterance, 'stopped');
          else if (res && res.ok === false) endUtterance(utterance, 'error');
          else endUtterance(utterance, 'done');
        },
        () => {
          finish?.();
          endUtterance(utterance, 'error');
        }
      );
    return true;
  }

  if (!canUseWebSpeech(globalObj)) return false;
  let lifecycleUtterance = null;
  try {
    globalObj.speechSynthesis.cancel();
    const utterance = new globalObj.SpeechSynthesisUtterance(body);
    utterance.lang = mapLocaleToTtsLocale(locale);
    if (typeof _rate === 'number' && Number.isFinite(_rate)) {
      utterance.rate = _rate;
    }
    lifecycleUtterance = beginUtterance('web');
    const mine = lifecycleUtterance;
    utterance.onend = () => {
      finish?.();
      endUtterance(mine, 'done');
    };
    utterance.onerror = () => {
      finish?.();
      endUtterance(mine, 'error');
    };
    globalObj.speechSynthesis.speak(utterance);
    return true;
  } catch {
    if (lifecycleUtterance) endUtterance(lifecycleUtterance, 'error');
    return false;
  }
}

/**
 * Stop whatever is currently speaking, from any source.
 *
 * @param {object} [globalObj]
 * @returns {boolean} true when a stop request was dispatched
 */
export function stopSystemTts(globalObj = globalThis) {
  if (currentUtterance && currentUtterance.active) {
    endUtterance(currentUtterance, 'stopped');
  }
  const bridge = getSystemTtsBridge(globalObj);
  let dispatched = false;
  if (bridge && typeof bridge.stop === 'function') {
    void Promise.resolve()
      .then(() => bridge.stop())
      .catch(() => {});
    dispatched = true;
  }
  if (canUseWebSpeech(globalObj)) {
    try {
      globalObj.speechSynthesis.cancel();
      dispatched = true;
    } catch {
      /* ignore */
    }
  }
  return dispatched;
}

/**
 * Product chrome: Electron macOS wide viewport only (Brief task-confide-tts-v1).
 *
 * @param {{ widthPx?: number, globalObj?: object }} [opts]
 * @returns {boolean}
 */
export function canUseSystemTts({ widthPx = 0, globalObj = globalThis } = {}) {
  if (!isDesktopShellRuntime(globalObj)) return false;
  if (!hasSystemTtsBridge(globalObj)) return false;
  return isDesktopCompanionViewportAllowed(widthPx);
}

export { DESKTOP_COMPANION_WIDE_MIN_PX };

/**
 * Read-only local offline (Kokoro) voice status for the settings UI.
 *
 * The desktop preload may expose `getNeuralTtsStatus` on `desktopShell` or on
 * `desktopShell.systemTts`. Web builds, older desktop builds, and any failure
 * resolve to `null` so the UI renders nothing. The result is reduced to one of
 * three gentle states; raw error text, stacks, and paths are never forwarded.
 */

export const NEURAL_TTS_UI_STATE = Object.freeze({
  READY: 'ready',
  PREPARING: 'preparing',
  OFFLINE: 'offline'
});

export const NEURAL_TTS_ATTRIBUTION = 'Kokoro-82M · Apache-2.0';

const NEURAL_READY_TOKENS = new Set(['ready', 'available', 'loaded']);
const NEURAL_PREPARING_TOKENS = new Set([
  'preparing',
  'downloading',
  'loading',
  'initializing',
  'verifying',
  'not_downloaded',
  'not-downloaded',
  'incomplete',
  'pending',
  'starting',
  'warming'
]);
const NEURAL_OFFLINE_TOKENS = new Set([
  'offline',
  'retry',
  'retrying',
  'error',
  'failed',
  'failure',
  'unavailable',
  'fallback',
  'corrupt',
  'invalid_manifest',
  'invalid_asset_path',
  'checksum_mismatch',
  'disk_full',
  'storage_unavailable',
  'network_unavailable',
  'disabled',
  'unsupported'
]);

function neuralToken(value) {
  return typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, '_') : '';
}

/**
 * Reduce any bridge payload to `{ state, engine, license }` or `null`.
 * Accepts a status string, a boolean, or an object with `state` / `status` /
 * `phase` / `ready`. A `ready` claim with `sha256Verified: false` is
 * treated as still preparing.
 *
 * @param {unknown} raw
 * @returns {{ state: 'ready' | 'preparing' | 'offline', engine: string, license: string } | null}
 */
export function normalizeNeuralTtsStatus(raw) {
  let token = '';
  let readyFlag;
  let unverified = false;
  if (typeof raw === 'string') {
    token = neuralToken(raw);
  } else if (typeof raw === 'boolean') {
    readyFlag = raw;
  } else if (raw && typeof raw === 'object') {
    const record = /** @type {Record<string, unknown>} */ (raw);
    token = neuralToken(record.state) || neuralToken(record.status) || neuralToken(record.phase);
    if (typeof record.ready === 'boolean') readyFlag = record.ready;
    unverified = record.sha256Verified === false;
  } else {
    return null;
  }

  let state = null;
  if (token) {
    if (NEURAL_READY_TOKENS.has(token)) state = unverified ? 'preparing' : 'ready';
    else if (NEURAL_PREPARING_TOKENS.has(token)) state = 'preparing';
    else if (NEURAL_OFFLINE_TOKENS.has(token)) state = 'offline';
  }
  if (!state && readyFlag === true) state = unverified ? 'preparing' : 'ready';
  if (!state && readyFlag === false) state = 'preparing';
  if (!state) return null;
  return Object.freeze({ state, engine: 'kokoro-82m', license: 'Apache-2.0' });
}

function findNeuralTtsStatusReader(globalObj) {
  const shell = getDesktopShellBridge(globalObj);
  if (!shell) return null;
  if (typeof shell.getNeuralTtsStatus === 'function') {
    return { owner: shell, read: shell.getNeuralTtsStatus };
  }
  const nested = shell.systemTts;
  if (nested && typeof nested === 'object' && typeof nested.getNeuralTtsStatus === 'function') {
    return { owner: nested, read: nested.getNeuralTtsStatus };
  }
  return null;
}

/**
 * @param {object} [globalObj]
 * @returns {Promise<{ state: 'ready' | 'preparing' | 'offline', engine: string, license: string } | null>}
 */
export async function getNeuralTtsStatus(globalObj = globalThis) {
  try {
    const reader = findNeuralTtsStatusReader(globalObj);
    if (!reader) return null;
    const raw = await Promise.resolve(reader.read.call(reader.owner));
    return normalizeNeuralTtsStatus(raw);
  } catch {
    return null;
  }
}
