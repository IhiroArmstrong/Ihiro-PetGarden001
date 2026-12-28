/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * System TTS IPC — macOS AVSpeechSynthesizer (Slice 0 lab only).
 *
 * Slice 2h adds an optional `neuralEngine` passthrough, a read-only neural
 * status query channel and a safe neural audio push helper. When none of the
 * new deps are provided the IPC behaves exactly as before.
 */

import { createTtsProvider } from './ttsProvider.js';

export const SYSTEM_TTS_NEURAL_STATUS_CHANNEL = 'desktop:system-tts-neural-status';
export const SYSTEM_TTS_NEURAL_AUDIO_CHANNEL = 'desktop:system-tts-neural-audio';

const SYSTEM_TTS_CHANNELS = [
  'desktop:system-tts-gate',
  'desktop:system-tts-speak',
  'desktop:system-tts-stop',
  'desktop:system-tts-snapshot',
  SYSTEM_TTS_NEURAL_STATUS_CHANNEL
];

const NEURAL_TTS_PUBLIC_STATES = new Set(['ready', 'preparing', 'offline']);
const NEURAL_TTS_DEFAULT_ENGINE = 'Kokoro-82M';
const NEURAL_TTS_DEFAULT_LICENSE = 'Apache-2.0';
const NEURAL_TTS_LABEL_MAX = 64;

/**
 * Keep only short, plain labels. Anything that looks like a path, a stack
 * trace or an error dump falls back to the default label.
 *
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function safeNeuralLabel(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const label = value.trim();
  if (!label || label.length > NEURAL_TTS_LABEL_MAX) return fallback;
  if (/[\\/\r\n\t]/.test(label)) return fallback;
  if (/\bat\s+\S+\(|\.js:\d+|error:|stack/i.test(label)) return fallback;
  if (!/^[\w .·+()\-]+$/u.test(label)) return fallback;
  return label;
}

/**
 * Reduce an arbitrary status object to the public shape, or null.
 *
 * @param {unknown} raw
 * @returns {{ state: 'ready' | 'preparing' | 'offline', engine: string, license: string } | null}
 */
export function sanitizeNeuralTtsStatus(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = /** @type {Record<string, unknown>} */ (raw);
  const state = record.state;
  if (typeof state !== 'string' || !NEURAL_TTS_PUBLIC_STATES.has(state)) return null;
  return {
    state: /** @type {'ready' | 'preparing' | 'offline'} */ (state),
    engine: safeNeuralLabel(record.engine, NEURAL_TTS_DEFAULT_ENGINE),
    license: safeNeuralLabel(record.license, NEURAL_TTS_DEFAULT_LICENSE)
  };
}

/**
 * @param {import('electron').BrowserWindow | null | undefined} win
 */
function isLiveWindow(win) {
  return Boolean(
    win &&
      !win.isDestroyed?.() &&
      win.webContents &&
      !win.webContents.isDestroyed?.()
  );
}

/**
 * @param {{
 *   ipcMain: import('electron').IpcMain,
 *   getMainWindow: () => import('electron').BrowserWindow | null,
 *   neuralEngine?: object | null,
 *   getNeuralTtsStatus?: () => unknown | Promise<unknown>,
 *   onNeuralAudioReady?: (emit: (payload: unknown) => boolean) => unknown
 * }} deps
 */
export function attachSystemTtsIpc(deps) {
  const emitRange = (range) => {
    const win = deps.getMainWindow?.();
    if (!win || win.isDestroyed?.() || !win.webContents || win.webContents.isDestroyed?.()) return;
    win.webContents.send('desktop:system-tts-range', range);
  };

  const emitStatus = (snapshot) => {
    const win = deps.getMainWindow?.();
    if (!win || win.isDestroyed?.() || !win.webContents || win.webContents.isDestroyed?.()) return;
    const payload =
      snapshot && typeof snapshot === 'object' ? snapshot : provider.snapshot();
    win.webContents.send('desktop:system-tts-status', payload);
  };

  /**
   * Push a neural PCM payload to the renderer. Returns false (never throws)
   * when the window is missing, destroyed, or the send races a destroy.
   *
   * @param {unknown} payload
   * @returns {boolean}
   */
  const emitNeuralAudio = (payload) => {
    try {
      const win = deps.getMainWindow?.();
      if (!isLiveWindow(win)) return false;
      win.webContents.send(SYSTEM_TTS_NEURAL_AUDIO_CHANNEL, payload);
      return true;
    } catch {
      return false;
    }
  };

  // onStatus pushes transitions live (notably 'speaking' before the first
  // range), so the lip-sync controller accepts ranges while Yin is talking.
  const provider =
    deps.neuralEngine === undefined
      ? createTtsProvider({ onRange: emitRange, onStatus: emitStatus })
      : createTtsProvider({
          onRange: emitRange,
          onStatus: emitStatus,
          neuralEngine: deps.neuralEngine
        });

  for (const ch of SYSTEM_TTS_CHANNELS) {
    deps.ipcMain.removeHandler?.(ch);
  }

  deps.ipcMain.handle('desktop:system-tts-gate', async (_event, locale) => {
    const safeLocale =
      typeof locale === 'string' && locale.trim() ? locale.trim() : 'en-US';
    const gate = await provider.probeGate(safeLocale);
    emitStatus();
    return gate;
  });

  deps.ipcMain.handle('desktop:system-tts-speak', async (_event, payload) => {
    const safePayload =
      payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : null;
    const locale =
      safePayload && typeof safePayload.locale === 'string' && safePayload.locale.trim()
        ? safePayload.locale.trim()
        : 'en-US';
    const text =
      safePayload && typeof safePayload.text === 'string'
        ? safePayload.text
        : undefined;
    const result = await provider.speak(locale, text);
    emitStatus();
    return result;
  });

  deps.ipcMain.handle('desktop:system-tts-stop', async () => {
    const result = await provider.stop();
    emitStatus();
    return result;
  });

  deps.ipcMain.handle('desktop:system-tts-snapshot', () => provider.snapshot());

  deps.ipcMain.handle(SYSTEM_TTS_NEURAL_STATUS_CHANNEL, async () => {
    if (typeof deps.getNeuralTtsStatus !== 'function') return null;
    try {
      const raw = await deps.getNeuralTtsStatus();
      return sanitizeNeuralTtsStatus(raw);
    } catch {
      return null;
    }
  });

  if (typeof deps.onNeuralAudioReady === 'function') {
    try {
      const hooked = deps.onNeuralAudioReady(emitNeuralAudio);
      if (hooked && typeof hooked.then === 'function') {
        hooked.then(undefined, () => {});
      }
    } catch {
      /* upstream hook failures must not break system TTS IPC */
    }
  }

  try {
    Object.defineProperty(provider, 'emitNeuralAudio', {
      value: emitNeuralAudio,
      enumerable: false,
      configurable: true,
      writable: false
    });
  } catch {
    /* provider stays usable even if the helper cannot be attached */
  }

  return provider;
}
