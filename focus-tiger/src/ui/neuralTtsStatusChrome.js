/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Kokoro-82M neural TTS · Slice 2g.
 * Gentle offline voice engine status + minimal Apache-2.0 attribution,
 * mounted inside the Soundscape Voice block (AmbientSoundscapeUI).
 *
 * Reads the desktop bridge directly (window.desktopShell.getNeuralTtsStatus or
 * window.desktopShell.systemTts.getNeuralTtsStatus). Web builds, missing
 * bridges, null / invalid payloads and thrown errors all leave the chrome
 * fully hidden (hidden + display:none), with no empty row and no layout shift.
 * Raw error text, stacks and paths are never rendered.
 */

import { getLocale } from '../locales/i18n.js';

export const NEURAL_TTS_STATUS_CHROME_STATES = Object.freeze(['ready', 'preparing', 'offline']);

export const NEURAL_TTS_STATUS_CHROME_DEFAULT_ENGINE = 'Kokoro-82M';
export const NEURAL_TTS_STATUS_CHROME_DEFAULT_LICENSE = 'Apache-2.0';
export const NEURAL_TTS_STATUS_CHROME_ATTRIBUTION = 'Kokoro-82M · Apache-2.0';

/** Inline EN / ZH / JA copy (no locale slice, so localeSliceModules.js stays untouched). */
export const NEURAL_TTS_STATUS_CHROME_COPY = Object.freeze({
  en: Object.freeze({
    ready: 'Offline neural voice is ready.',
    preparing:
      'Preparing quietly in the background for the first time. The system voice is used for now.',
    offline:
      'You are offline for now. The system voice is used, and setup will retry automatically once you are back online.'
  }),
  zh: Object.freeze({
    ready: '离线神经语音已就绪。',
    preparing: '首次准备正在后台静默进行，当前已自动使用系统语音。',
    offline: '当前离线，暂用系统语音，连网后将自动重试。'
  }),
  ja: Object.freeze({
    ready: 'オフラインのニューラル音声の準備ができました。',
    preparing:
      '初回の準備をバックグラウンドで静かに進めています。いまはシステムの音声を使っています。',
    offline: 'いまはオフラインです。システムの音声を使い、オンラインに戻ると自動で再試行します。'
  })
});

const DOT_COLOR = Object.freeze({
  ready: 'rgba(122, 146, 106, 0.85)',
  preparing: 'rgba(184, 150, 96, 0.8)',
  offline: 'rgba(139, 115, 85, 0.55)'
});

/**
 * @param {unknown} locale
 * @returns {'en' | 'zh' | 'ja'}
 */
export function normalizeNeuralTtsStatusLocale(locale) {
  const raw = typeof locale === 'string' ? locale.trim().toLowerCase() : '';
  if (raw.startsWith('ja')) return 'ja';
  if (raw.startsWith('zh')) return 'zh';
  return 'en';
}

/**
 * Reduce a bridge payload to { state, engine, license } or null (hidden).
 * Only the three gentle states are accepted.
 *
 * @param {unknown} raw
 * @returns {{ state: 'ready' | 'preparing' | 'offline', engine: string, license: string } | null}
 */
export function normalizeNeuralTtsStatusForChrome(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const record = /** @type {Record<string, unknown>} */ (raw);
  const state = typeof record.state === 'string' ? record.state.trim().toLowerCase() : '';
  if (!NEURAL_TTS_STATUS_CHROME_STATES.includes(state)) return null;
  const engine =
    typeof record.engine === 'string' && record.engine.trim()
      ? record.engine.trim()
      : NEURAL_TTS_STATUS_CHROME_DEFAULT_ENGINE;
  const license =
    typeof record.license === 'string' && record.license.trim()
      ? record.license.trim()
      : NEURAL_TTS_STATUS_CHROME_DEFAULT_LICENSE;
  return { state: /** @type {'ready' | 'preparing' | 'offline'} */ (state), engine, license };
}

function displayEngine(engine) {
  const value = String(engine || '').trim();
  if (!value || /^kokoro[-_ ]?82m$/i.test(value)) return NEURAL_TTS_STATUS_CHROME_DEFAULT_ENGINE;
  // Only short, plain labels are shown; anything odd falls back to the default.
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,31}$/.test(value)) {
    return NEURAL_TTS_STATUS_CHROME_DEFAULT_ENGINE;
  }
  return value;
}

function displayLicense(license) {
  const value = String(license || '').trim();
  if (!value || !/^[A-Za-z0-9][A-Za-z0-9 .+_-]{0,31}$/.test(value)) {
    return NEURAL_TTS_STATUS_CHROME_DEFAULT_LICENSE;
  }
  return value;
}

/**
 * @param {{ engine?: string, license?: string } | null | undefined} status
 * @returns {string}
 */
export function formatNeuralTtsAttribution(status) {
  if (!status) return NEURAL_TTS_STATUS_CHROME_ATTRIBUTION;
  return `${displayEngine(status.engine)} · ${displayLicense(status.license)}`;
}

/**
 * @param {'ready' | 'preparing' | 'offline' | string} state
 * @param {string} [locale]
 * @returns {string} localized status line, or '' for unknown states
 */
export function resolveNeuralTtsStatusCopy(state, locale) {
  const lang = normalizeNeuralTtsStatusLocale(locale);
  const table = NEURAL_TTS_STATUS_CHROME_COPY[lang] || NEURAL_TTS_STATUS_CHROME_COPY.en;
  return table[state] || '';
}

function findDefaultReader(globalObj) {
  const win = globalObj && globalObj.window ? globalObj.window : globalObj;
  const shell =
    (globalObj && globalObj.desktopShell) || (win && win.desktopShell) || null;
  if (!shell || typeof shell !== 'object') return null;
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
 * Default bridge reader. Returns null when no bridge exists; may return a
 * sync value or a Promise. Never throws.
 *
 * @param {object} [globalObj]
 * @returns {unknown}
 */
export function readDefaultNeuralTtsStatus(globalObj = globalThis) {
  try {
    const reader = findDefaultReader(globalObj);
    if (!reader) return null;
    return reader.read.call(reader.owner);
  } catch {
    return null;
  }
}

function hideRoot(root) {
  root.hidden = true;
  root.style.display = 'none';
}

function showRoot(root) {
  root.hidden = false;
  root.style.display = '';
}

/**
 * @param {HTMLElement} container
 * @param {{
 *   getNeuralTtsStatus?: () => unknown,
 *   locale?: string,
 *   globalObj?: object,
 *   autoRefresh?: boolean
 * }} [options]
 * @returns {{
 *   element: HTMLElement,
 *   refresh: () => Promise<void>,
 *   setLocale: (locale?: string) => void,
 *   destroy: () => void
 * }}
 */
export function mountNeuralTtsStatusChrome(container, options = {}) {
  const doc = container?.ownerDocument || globalThis.document;
  const globalObj = options.globalObj || globalThis;
  const getter =
    typeof options.getNeuralTtsStatus === 'function'
      ? options.getNeuralTtsStatus
      : () => readDefaultNeuralTtsStatus(globalObj);

  const root = doc.createElement('div');
  root.className = 'ambient-soundscape__neural-tts-status neural-tts-status-chrome';
  root.dataset.testid = 'neural-tts-status-chrome';
  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'polite');
  root.style.cssText =
    'margin: 6px 0 0 24px; font-size: 11px; line-height: 1.45; color: rgba(44, 31, 20, 0.62);';
  hideRoot(root);

  const line = doc.createElement('p');
  line.className = 'neural-tts-status-chrome__line';
  line.style.cssText = 'display: flex; align-items: flex-start; gap: 6px; margin: 0;';

  const dot = doc.createElement('span');
  dot.className = 'neural-tts-status-chrome__dot';
  dot.setAttribute('aria-hidden', 'true');
  dot.style.cssText =
    'flex: 0 0 auto; width: 6px; height: 6px; margin-top: 5px; border-radius: 50%; background: rgba(139, 115, 85, 0.55);';

  const text = doc.createElement('span');
  text.className = 'neural-tts-status-chrome__text';
  text.dataset.testid = 'neural-tts-status-text';

  const attribution = doc.createElement('p');
  attribution.className = 'neural-tts-status-chrome__attribution';
  attribution.dataset.testid = 'neural-tts-status-attribution';
  attribution.style.cssText =
    'margin: 2px 0 0 12px; font-size: 10px; letter-spacing: 0.02em; color: rgba(44, 31, 20, 0.46);';

  line.append(dot, text);
  root.append(line, attribution);
  container.appendChild(root);

  let locale = normalizeNeuralTtsStatusLocale(
    options.locale ?? safeGetLocale()
  );
  /** @type {{ state: string, engine: string, license: string } | null} */
  let lastValid = null;
  let requestSeq = 0;
  let destroyed = false;

  function paint() {
    if (destroyed) return;
    if (!lastValid) {
      hideRoot(root);
      root.dataset.state = 'hidden';
      text.textContent = '';
      attribution.textContent = '';
      return;
    }
    text.textContent = resolveNeuralTtsStatusCopy(lastValid.state, locale);
    attribution.textContent = formatNeuralTtsAttribution(lastValid);
    dot.style.background = DOT_COLOR[lastValid.state] || DOT_COLOR.offline;
    root.dataset.state = lastValid.state;
    showRoot(root);
  }

  async function refresh() {
    if (destroyed) return;
    const seq = ++requestSeq;
    let raw;
    try {
      raw = await Promise.resolve().then(() => getter());
    } catch {
      raw = null;
    }
    if (destroyed || seq !== requestSeq) return;
    lastValid = normalizeNeuralTtsStatusForChrome(raw);
    paint();
  }

  function setLocale(next) {
    if (destroyed) return;
    locale = normalizeNeuralTtsStatusLocale(next ?? safeGetLocale());
    // Repaint from the cached status right away: no flicker, no refetch.
    paint();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    requestSeq += 1;
    lastValid = null;
    try {
      root.remove();
    } catch {
      /* already detached */
    }
  }

  paint();
  if (options.autoRefresh !== false) void refresh();

  return {
    element: root,
    refresh,
    setLocale,
    destroy
  };
}

function safeGetLocale() {
  try {
    return getLocale();
  } catch {
    return 'en';
  }
}
