/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unified notice / error box helper + user-facing error translation layer.
 *
 * Product rule: underlying errors (err.message, raw HTTP status, OS/network English,
 * desktop helper diagnostics) must pass through `formatUserFriendlyError` before
 * reaching user-visible DOM. Visual styling comes from
 * `src/styles/samatia-notice-box.css` (`.samatia-notice-box` + tone classes).
 */

import { getLocale } from '../locales/i18n.js';

export const NOTICE_BOX_CLASS = 'samatia-notice-box';
export const NOTICE_TONE_CLASSES = Object.freeze({
  error: 'samatia-notice-error',
  info: 'samatia-notice-info',
  success: 'samatia-notice-success'
});

/** Calm fallback copy per bucket and locale (en / zh / ja; others fall back to en). */
export const NOTICE_ERROR_COPY = Object.freeze({
  network: {
    en: 'Couldn’t connect right now. Check your connection and try again.',
    zh: '暂时无法连接，请检查网络后再试。',
    ja: 'いま接続できませんでした。通信環境を確かめて、もう一度お試しください。'
  },
  timeout: {
    en: 'That took too long. Please try again in a moment.',
    zh: '等待时间过长，请稍后再试。',
    ja: '時間がかかりすぎました。少し待ってから、もう一度お試しください。'
  },
  permission: {
    en: 'Microphone or speech access isn’t available. You can allow it in system settings, or type instead.',
    zh: '麦克风或语音识别权限不可用。可在系统设置中允许，或改为输入文字。',
    ja: 'マイクまたは音声認識の許可がありません。システム設定で許可するか、入力でお試しください。'
  },
  voice: {
    en: 'Voice input didn’t work. Try again or type instead.',
    zh: '语音输入没有成功，请再试一次或改为输入文字。',
    ja: '音声入力がうまくいきませんでした。もう一度お試しいただくか、入力でお試しください。'
  },
  generic: {
    en: 'Something didn’t go through. Please try again.',
    zh: '这次没有成功，请再试一次。',
    ja: 'うまくいきませんでした。もう一度お試しください。'
  }
});

/** Trailing desktop capture diagnostics, e.g. " (buffers=12, peak=1.20e-3, 16000Hz)". */
const CAPTURE_DIAGNOSTICS_RE = /\s*\((?=[^)]*(?:buffers=|peak=|\d+Hz))[^)]*\)\s*$/i;

const BUCKET_PATTERNS = [
  ['permission', /(permission (was )?denied|not[- ]allowed|authorization_denied|NotAllowedError)/i],
  ['timeout', /(timed?\s*out|timeout|ETIMEDOUT|AbortError|aborted)/i],
  [
    'network',
    /(failed to fetch|network\s*error|networkerror|load failed|ECONN\w*|ENOTFOUND|EAI_AGAIN|ERR_INTERNET|ERR_NETWORK|offline|HTTP[ \/]?5\d\d|\b5\d\d\s+(internal|bad|service|gateway))/i
  ],
  [
    'voice',
    /(speech|microphone|voice input|recognizer|helper crashed|helper_\w+|audio (format|engine|tap)|not listening|tap speak first|already listening|probe requires)/i
  ]
];

const TECHNICAL_RE = new RegExp(
  [
    'failed to fetch',
    'network\\s*error',
    'networkerror',
    'load failed',
    '\\b(type|syntax|reference|range|security|eval|uri)error\\b',
    'aborterror',
    'timed?\\s*out',
    'timeout',
    'HTTP[ /]?\\d{3}',
    '\\b[45]\\d{2}\\s+(internal|bad|not|forbidden|unauthorized|service|gateway)',
    '\\bE(CONN\\w*|NOENT|ACCES|TIMEDOUT|NOTFOUND|AI_AGAIN|PIPE)\\b',
    'JSON\\.parse',
    'unexpected token',
    'is not a function',
    'cannot read propert',
    'undefined is not',
    '^\\s*\\[object \\w+\\]\\s*$',
    '^\\s*[a-z][a-z0-9]*(_[a-z0-9]+)+\\s*(:|$)',
    '\\n\\s*at \\S+',
    'speech helper',
    'permission (was )?denied',
    'authorization_denied',
    'helper crashed',
    'speech input failed',
    'probe requires',
    '^(not listening|tap speak first|already listening)\\.?$',
    // Desktop voice helper fixed English failure sentences (speechProvider mapSpeechFailureReason):
    // on_device_not_supported / recognizer_unavailable / audio_format_invalid /
    // audio_tap_empty / audio_engine_start_failed (with or without detail).
    'on-device [\\w-]+ speech recognition is not available',
    'speech recognition is unavailable',
    'the microphone audio format could not be opened',
    'the microphone opened,? but no audio reached speech recognition',
    'the microphone engine could not start'
  ].join('|'),
  'i'
);

function pickLocale(lang) {
  const raw = String(lang || safeLocale() || 'en').toLowerCase();
  const base = raw.split(/[-_]/)[0];
  return base === 'zh' || base === 'ja' ? base : 'en';
}

function safeLocale() {
  try {
    return getLocale();
  } catch {
    return 'en';
  }
}

function rawTextOf(err) {
  if (err == null) return '';
  if (typeof err === 'string') return err;
  if (typeof err === 'number') return String(err);
  if (typeof err === 'object') {
    const name = /** @type {any} */ (err).name;
    if (name === 'AbortError' || name === 'TimeoutError') return 'AbortError: timed out';
    const msg = /** @type {any} */ (err).message;
    if (typeof msg === 'string' && msg) return msg;
    const um = /** @type {any} */ (err).userMessage;
    if (typeof um === 'string' && um) return um;
    return '';
  }
  return String(err);
}

function statusOf(err) {
  if (err && typeof err === 'object') {
    const s = Number(/** @type {any} */ (err).status);
    if (Number.isFinite(s)) return s;
  }
  return 0;
}

/**
 * True when text looks like an underlying technical error rather than product copy.
 * @param {unknown} text
 */
export function isTechnicalErrorText(text) {
  const s = String(text ?? '').trim();
  if (!s) return false;
  return TECHNICAL_RE.test(s);
}

/**
 * Translate any error (Error, string, HTTP-ish object) into calm localized product copy.
 * Already-friendly product copy is returned unchanged (capture diagnostics stripped).
 *
 * @param {unknown} err
 * @param {{ fallback?: string, lang?: string }} [opts]
 * @returns {string}
 */
export function formatUserFriendlyError(err, { fallback, lang } = {}) {
  const locale = pickLocale(lang);
  const status = statusOf(err);
  let text = rawTextOf(err).replace(CAPTURE_DIAGNOSTICS_RE, '').trim();
  const calm = (bucket) =>
    fallback && bucket === 'generic' ? fallback : NOTICE_ERROR_COPY[bucket][locale];

  if (!text) {
    if (status === 408 || status === 504) return NOTICE_ERROR_COPY.timeout[locale];
    if (status === 429 || status >= 500) return NOTICE_ERROR_COPY.network[locale];
    return fallback || (status >= 400 ? NOTICE_ERROR_COPY.generic[locale] : '');
  }

  const technical = isTechnicalErrorText(text) || status >= 400;
  if (!technical) return text;

  for (const [bucket, re] of BUCKET_PATTERNS) {
    if (re.test(text)) return NOTICE_ERROR_COPY[bucket][locale];
  }
  if (status === 408 || status === 504) return NOTICE_ERROR_COPY.timeout[locale];
  if (status === 429 || status >= 500) return NOTICE_ERROR_COPY.network[locale];
  return calm('generic');
}

/**
 * Apply unified notice-box styling + a11y to an element.
 * Empty message hides the element and clears text so no empty bordered box shows.
 * Pass `message: undefined` to keep existing text and only (re)style.
 *
 * @param {HTMLElement | null | undefined} el
 * @param {{ tone?: 'error' | 'info' | 'success' | 'none', message?: string }} [opts]
 */
export function applyNoticeBoxState(el, { tone = 'error', message } = {}) {
  if (!el || !el.classList) return;
  const allTone = Object.values(NOTICE_TONE_CLASSES);
  if (tone === 'none') {
    el.classList.remove(NOTICE_BOX_CLASS, ...allTone);
    if (message !== undefined) el.textContent = message;
    return;
  }
  if (message !== undefined) {
    const text = String(message ?? '').trim();
    el.textContent = text;
    if (!text) {
      el.hidden = true;
      el.classList.remove(NOTICE_BOX_CLASS, ...allTone);
      return;
    }
    el.hidden = false;
  }
  el.classList.add(NOTICE_BOX_CLASS);
  for (const cls of allTone) el.classList.toggle(cls, cls === NOTICE_TONE_CLASSES[tone]);
  if (tone === 'error') {
    el.setAttribute('role', 'alert');
    el.setAttribute('aria-live', 'polite');
  } else {
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
  }
}

/**
 * Error elements upgraded purely via CSS selectors (see samatia-notice-box.css).
 * The boot below only adds missing alert semantics; it never changes text or layout.
 */
export const CSS_UPGRADED_ERROR_SELECTOR = [
  '.custom-rituals-library-panel__error',
  '.yin-tip-jar__feedback.is-error',
  ".journey-log__backup-status[data-kind='error']",
  ".email-journey-restore-panel__status[data-kind='error']",
  '.yin-support-card__checkout-status',
  '.voice-command-chrome__error',
  '.voice-input-chrome__error',
  '.ambient-soundscape__upload-err',
  ".local-practice-data__status[data-kind='error']",
  ".newsletter-capture__feedback[data-kind='error']",
  ".focus-circle-panel__identity-status[data-error='1']",
  ".focus-circle-panel__traces-status[data-error='1']",
  '.focus-circle-witness-leave__status',
  '.focus-circle-witness-picker__status',
  '.confide-to-yin__chat-consent-error'
].join(',');

/**
 * Give CSS-upgraded error elements `role="alert"` + `aria-live="polite"` when they
 * have no live-region semantics yet. Existing roles (e.g. role="status") are kept.
 * @param {ParentNode | Document} root
 */
export function ensureNoticeA11y(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return 0;
  let n = 0;
  for (const el of root.querySelectorAll(CSS_UPGRADED_ERROR_SELECTOR)) {
    if (el.hasAttribute('role') || el.hasAttribute('aria-live')) continue;
    el.setAttribute('role', 'alert');
    el.setAttribute('aria-live', 'polite');
    n += 1;
  }
  return n;
}

function bootNoticeA11y() {
  const doc = globalThis.document;
  if (!doc || typeof globalThis.MutationObserver !== 'function') return;
  let queued = false;
  const run = () => {
    queued = false;
    ensureNoticeA11y(doc);
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    (globalThis.requestAnimationFrame || globalThis.setTimeout)(run);
  };
  const start = () => {
    run();
    new globalThis.MutationObserver(schedule).observe(doc.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'data-kind', 'data-error', 'hidden']
    });
  };
  if (doc.body) start();
  else doc.addEventListener('DOMContentLoaded', start, { once: true });
}

bootNoticeA11y();
