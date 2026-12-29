/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Public, read-only Custom Ritual share landing page (marketing-site/share.html).
 *
 * A friend who received a shared practice link can preview the ritual here,
 * open it in Samatia, or copy the share code for "Import shared practice".
 * Pure helpers are exported for Node unit tests; the DOM boot only runs in a browser.
 *
 * Keep in sync with:
 * - focus-tiger/src/core/customRitual/customRitualSharePayload.js (CUSTOM_RITUAL_SHARE_ID_RE)
 * - focus-tiger/src/core/cloudApiClient.js (DEFAULT_CLOUD_API_BASE_URL)
 * - focus-tiger/cloud/src/routes/customRitualShare.ts (GET response shape)
 */

export const SHARE_ID_RE = /^[A-Za-z0-9]{10,32}$/;
export const SHARE_QUERY_PARAM = 'practiceShare';
export const SHARE_QUERY_PARAM_FALLBACK = 'id';
export const DEFAULT_SHARE_API_ORIGIN = 'https://focus-tiger-cloud.ihiro.workers.dev';
export const SHARE_COLLECTION_PATH = '/api/custom-ritual-shares';
export const SHARE_FETCH_TIMEOUT_MS = 12000;
export const SHARE_MAX_RESPONSE_CHARS = 64 * 1024;

/** Production API origins a `?api=` override may point at. */
export const SHARE_API_ORIGIN_ALLOWLIST = Object.freeze([DEFAULT_SHARE_API_ORIGIN]);

export const SHARE_TITLE_MAX = 40;
export const SHARE_PROMPT_TEXT_MAX = 120;
export const SHARE_MAX_STEPS = 12;

const STEP_KINDS = new Set(['breath', 'silence', 'bell', 'prompt', 'grounding', 'reflection']);

/** Copy for the T152-K1 steps. The original four step kinds keep their existing display. */
const NEW_STEP_COPY = Object.freeze({
  en: Object.freeze({
    grounding: 'Grounding',
    reflection: 'One-line reflection',
    skippable: 'Optional · you can skip this step'
  }),
  ja: Object.freeze({
    grounding: 'グラウンディング',
    reflection: 'ひとこと振り返り',
    skippable: '任意・スキップできます'
  }),
  zh: Object.freeze({
    grounding: '安定身心',
    reflection: '一句话回顾',
    skippable: '可选 · 可随时跳过'
  })
});
const BELL_ROLES = new Set(['open', 'interval', 'close']);

/** Calm product copy for every failure. Never includes raw errors, status codes or URLs. */
export const SHARE_ERROR_COPY = Object.freeze({
  missing: Object.freeze({
    title: 'No shared practice in this link',
    body: 'This link does not include a share code. Ask your friend to send the full link again.'
  }),
  invalid_id: Object.freeze({
    title: 'This share link does not look right',
    body: 'The share code in this link seems incomplete or mistyped. Ask your friend to send the link again.'
  }),
  not_found: Object.freeze({
    title: 'This shared practice is no longer available',
    body: 'It may have been withdrawn by the person who shared it, or the link may have expired.'
  }),
  rate_limited: Object.freeze({
    title: 'Please try again in a moment',
    body: 'This shared practice is getting a lot of visits right now. Wait a little, then reload this page.'
  }),
  unavailable: Object.freeze({
    title: 'We could not load this shared practice',
    body: 'Something went quiet on our side. Please try again in a little while.'
  }),
  offline: Object.freeze({
    title: 'We could not reach this shared practice',
    body: 'Check your internet connection, then reload this page.'
  }),
  timeout: Object.freeze({
    title: 'This is taking longer than usual',
    body: 'The shared practice did not load in time. Please reload this page in a moment.'
  }),
  malformed: Object.freeze({
    title: 'This shared practice could not be shown',
    body: 'The shared content could not be read. Ask your friend to share the practice again.'
  })
});

/**
 * @param {unknown} kind
 * @returns {{ kind: string, title: string, body: string }}
 */
export function shareErrorCopy(kind) {
  const key = typeof kind === 'string' && Object.prototype.hasOwnProperty.call(SHARE_ERROR_COPY, kind)
    ? kind
    : 'unavailable';
  const copy = SHARE_ERROR_COPY[key];
  return { kind: key, title: copy.title, body: copy.body };
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isShareId(value) {
  return typeof value === 'string' && SHARE_ID_RE.test(value);
}

/**
 * Read the share id from a query string. `practiceShare` wins over `id`.
 * @param {unknown} search e.g. window.location.search
 * @returns {{ status: 'ok', shareId: string } | { status: 'missing' | 'invalid_id', shareId: null }}
 */
export function readShareIdFromSearch(search) {
  let params;
  try {
    params = new URLSearchParams(typeof search === 'string' ? search : '');
  } catch {
    return { status: 'missing', shareId: null };
  }
  let raw = params.get(SHARE_QUERY_PARAM);
  if (raw == null || raw.trim() === '') raw = params.get(SHARE_QUERY_PARAM_FALLBACK);
  if (raw == null || raw.trim() === '') return { status: 'missing', shareId: null };
  const id = raw.trim();
  if (!SHARE_ID_RE.test(id)) return { status: 'invalid_id', shareId: null };
  return { status: 'ok', shareId: id };
}

function isLocalTestHost(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

/**
 * Resolve the API origin. `?api=` is honored only for the page's own origin,
 * the production allowlist, or http://localhost / http://127.0.0.1 (local tests).
 * Anything else falls back to the production origin.
 *
 * @param {unknown} search
 * @param {unknown} pageOrigin window.location.origin
 * @returns {{ origin: string, overridden: boolean }}
 */
export function resolveShareApiOrigin(search, pageOrigin) {
  const fallback = { origin: DEFAULT_SHARE_API_ORIGIN, overridden: false };
  let raw;
  try {
    raw = new URLSearchParams(typeof search === 'string' ? search : '').get('api');
  } catch {
    return fallback;
  }
  if (raw == null || raw.trim() === '') return fallback;
  const candidate = raw.trim();
  // Only absolute http(s) URLs; rejects javascript:, data:, relative paths, etc.
  if (!/^https?:\/\//i.test(candidate)) return fallback;
  let url;
  try {
    url = new URL(candidate);
  } catch {
    return fallback;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return fallback;
  if (url.username || url.password) return fallback;
  const origin = url.origin;
  if (!origin || origin === 'null') return fallback;

  if (SHARE_API_ORIGIN_ALLOWLIST.includes(origin)) return { origin, overridden: true };

  const page = typeof pageOrigin === 'string' ? pageOrigin : '';
  if (page && origin === page && /^https?:\/\//i.test(page)) {
    return { origin, overridden: true };
  }

  if (url.protocol === 'http:' && isLocalTestHost(url.hostname)) {
    return { origin, overridden: true };
  }
  return fallback;
}

/**
 * @param {string} apiOrigin
 * @param {string} shareId
 * @returns {string}
 */
export function buildShareApiUrl(apiOrigin, shareId) {
  const base = String(apiOrigin || DEFAULT_SHARE_API_ORIGIN).replace(/\/+$/, '');
  return base + SHARE_COLLECTION_PATH + '/' + encodeURIComponent(String(shareId || ''));
}

/**
 * @param {string} shareId
 * @returns {string}
 */
export function buildShareDeepLink(shareId) {
  return 'focus-tiger://app/?' + SHARE_QUERY_PARAM + '=' + encodeURIComponent(String(shareId || ''));
}

function own(obj, key) {
  return obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, key)
    ? obj[key]
    : undefined;
}

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function positiveInt(value, min, fallback) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < min) return fallback;
  return n;
}

function nonNegativeInt(value, fallback) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

/** Defensive ceiling so absurd stored numbers cannot render as nonsense durations. */
const MAX_STEP_SECONDS = 24 * 60 * 60;

/**
 * @param {number} totalSec
 * @returns {string}
 */
export function formatShareDuration(totalSec) {
  const s = Math.max(0, Math.round(Number(totalSec) || 0));
  if (s < 60) return s + ' sec';
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m < 60) return rest ? m + ' min ' + rest + ' sec' : m + ' min';
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? h + ' hr ' + mm + ' min' : h + ' hr';
}

function normalizeShareDisplayLocale(value) {
  if (typeof value !== 'string') return null;
  const base = value.trim().toLowerCase().split(/[-_]/)[0];
  return base === 'en' || base === 'ja' || base === 'zh' ? base : null;
}

function newStepDuration(seconds, locale) {
  if (locale === 'en') return formatShareDuration(seconds);
  const s = Math.max(0, Math.round(seconds));
  const zh = locale === 'zh';
  const sec = '秒';
  const min = zh ? '分钟' : '分';
  const hr = zh ? '小时' : '時間';
  if (s < 60) return s + sec;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m < 60) return m + min + (rest ? rest + sec : '');
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h + hr + (mm ? mm + min : '');
}

function plural(n, word) {
  return n + ' ' + word + (n === 1 ? '' : 's');
}

/**
 * Normalize one step for display. Returns null for steps that cannot be shown.
 * @param {unknown} raw
 */
function displayStep(raw, locale = 'en') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const kind = own(raw, 'kind');
  if (typeof kind !== 'string' || !STEP_KINDS.has(kind)) return null;
  if (kind === 'breath') {
    const inhale = positiveInt(own(raw, 'inhaleSec'), 1, 4);
    const hold = nonNegativeInt(own(raw, 'holdSec'), 0);
    const exhale = positiveInt(own(raw, 'exhaleSec'), 1, 4);
    const wait = nonNegativeInt(own(raw, 'waitSec'), 0);
    const rounds = positiveInt(own(raw, 'rounds'), 1, 1);
    const perRound = inhale + hold + exhale + wait;
    const seconds = Math.min(MAX_STEP_SECONDS, perRound * Math.min(rounds, 1000));
    const parts = ['in ' + inhale + 's'];
    if (hold > 0) parts.push('hold ' + hold + 's');
    parts.push('out ' + exhale + 's');
    if (wait > 0) parts.push('rest ' + wait + 's');
    return {
      kind,
      label: 'Breathing',
      detail: parts.join(' · ') + ' · ' + plural(Math.min(rounds, 1000), 'round'),
      seconds
    };
  }
  if (kind === 'silence') {
    const seconds = Math.min(MAX_STEP_SECONDS, positiveInt(own(raw, 'durationSec'), 1, 60));
    return { kind, label: 'Quiet sitting', detail: formatShareDuration(seconds), seconds };
  }
  if (kind === 'bell') {
    const roleRaw = own(raw, 'role');
    const role = typeof roleRaw === 'string' && BELL_ROLES.has(roleRaw) ? roleRaw : 'open';
    const label = role === 'close' ? 'Closing bell' : role === 'interval' ? 'Interval bell' : 'Opening bell';
    return { kind, label, detail: '', seconds: 0 };
  }
  if (kind === 'grounding' || kind === 'reflection') {
    const copy = NEW_STEP_COPY[locale] || NEW_STEP_COPY.en;
    const cue = cleanText(own(raw, 'text'), SHARE_PROMPT_TEXT_MAX);
    if (kind === 'grounding') {
      const seconds = Math.min(MAX_STEP_SECONDS, positiveInt(own(raw, 'durationSec'), 1, 60));
      const duration = newStepDuration(seconds, locale);
      return { kind, label: copy.grounding, detail: cue ? duration + ' · ' + cue : duration, seconds };
    }
    // Reflection is optional and adds no practice time, even when an auto-skip countdown is present.
    return {
      kind,
      label: copy.reflection,
      detail: cue ? copy.skippable + ' · ' + cue : copy.skippable,
      seconds: 0
    };
  }
  const text = cleanText(own(raw, 'text'), SHARE_PROMPT_TEXT_MAX);
  if (!text) return null;
  return { kind, label: 'Reflection', detail: text, seconds: 0 };
}

/**
 * Build the display model from a GET response body.
 * @param {unknown} body parsed JSON
 * @param {string} [viewerLanguage] browser language; Chinese viewers see the new steps in Chinese,
 *   because the shared payload contract currently carries only en and ja.
 * @returns {{ ok: true, model: object } | { ok: false, reason: 'malformed' }}
 */
export function buildShareDisplayModel(body, viewerLanguage = undefined) {
  const bad = { ok: false, reason: 'malformed' };
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad;
  if (own(body, 'kind') !== 'custom-ritual-share') return bad;
  if (own(body, 'shareVersion') !== 1) return bad;
  const ritual = own(body, 'ritual');
  if (!ritual || typeof ritual !== 'object' || Array.isArray(ritual)) return bad;
  if (own(ritual, 'schemaVersion') !== 1) return bad;
  const title = cleanText(own(ritual, 'title'), SHARE_TITLE_MAX);
  if (!title) return bad;
  const localeRaw = own(ritual, 'locale');
  const locale = localeRaw === 'ja' ? 'ja' : localeRaw === 'en' ? 'en' : localeRaw === 'zh' ? 'zh' : null;
  if (!locale) return bad;
  const stepLocale = normalizeShareDisplayLocale(viewerLanguage) === 'zh' ? 'zh' : locale;
  const stepsRaw = own(ritual, 'steps');
  if (!Array.isArray(stepsRaw) || stepsRaw.length < 1 || stepsRaw.length > SHARE_MAX_STEPS) return bad;
  const steps = [];
  for (const raw of stepsRaw) {
    const step = displayStep(raw, stepLocale);
    if (!step) return bad;
    steps.push(step);
  }
  const totalSeconds = steps.reduce((sum, s) => sum + s.seconds, 0);
  return {
    ok: true,
    model: {
      title,
      locale,
      localeLabel: locale === 'ja' ? '日本語' : locale === 'zh' ? '中文' : 'English',
      stepCount: steps.length,
      stepCountLabel: plural(steps.length, 'step'),
      totalSeconds,
      totalDurationLabel: totalSeconds > 0 ? formatShareDuration(totalSeconds) : 'A short practice',
      steps
    }
  };
}

/**
 * Map an HTTP status to an error kind.
 * @param {number} status
 */
export function errorKindForStatus(status) {
  const s = Number(status);
  if (s === 404 || s === 410 || s === 400) return 'not_found';
  if (s === 429) return 'rate_limited';
  return 'unavailable';
}

/**
 * Read-only fetch of a shared practice. Never throws; returns a controlled result.
 *
 * @param {object} opts
 * @param {string} opts.shareId
 * @param {string} opts.apiOrigin
 * @param {typeof fetch} [opts.fetchImpl]
 * @param {number} [opts.timeoutMs]
 * @returns {Promise<{ ok: true, model: object } | { ok: false, errorKind: string }>}
 */
export async function fetchSharedPractice(opts) {
  const shareId = String(opts?.shareId || '').trim();
  if (!SHARE_ID_RE.test(shareId)) return { ok: false, errorKind: 'invalid_id' };
  const fetchImpl = opts.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!fetchImpl) return { ok: false, errorKind: 'unavailable' };
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : SHARE_FETCH_TIMEOUT_MS;
  const url = buildShareApiUrl(opts.apiOrigin, shareId);

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    try {
      controller?.abort();
    } catch {
      /* ignore */
    }
  }, timeoutMs);

  try {
    let res;
    try {
      res = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
    } catch {
      return { ok: false, errorKind: timedOut ? 'timeout' : 'offline' };
    }
    if (!res || typeof res !== 'object') return { ok: false, errorKind: 'unavailable' };
    if (!res.ok) return { ok: false, errorKind: errorKindForStatus(res.status) };

    let text;
    try {
      text = await res.text();
    } catch {
      return { ok: false, errorKind: timedOut ? 'timeout' : 'offline' };
    }
    if (typeof text !== 'string' || text.trim() === '' || text.length > SHARE_MAX_RESPONSE_CHARS) {
      return { ok: false, errorKind: 'malformed' };
    }
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return { ok: false, errorKind: 'malformed' };
    }
    const built = opts.viewerLanguage === undefined
      ? buildShareDisplayModel(body)
      : buildShareDisplayModel(body, opts.viewerLanguage);
    if (!built.ok) return { ok: false, errorKind: 'malformed' };
    return { ok: true, model: built.model };
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* DOM rendering (browser only). User data is written via textContent.  */
/* ------------------------------------------------------------------ */

function el(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}

function setHidden(node, hidden) {
  if (!node) return;
  node.hidden = Boolean(hidden);
}

/**
 * Render a loaded ritual into the page.
 */
export function renderShareModel(doc, model, shareId) {
  const loading = doc.getElementById('share-loading');
  const error = doc.getElementById('share-error');
  const content = doc.getElementById('share-content');
  setHidden(loading, true);
  setHidden(error, true);
  setHidden(content, false);

  const title = doc.getElementById('share-title');
  if (title) title.textContent = model.title;
  const meta = doc.getElementById('share-meta');
  if (meta) {
    meta.textContent = [model.totalDurationLabel, model.stepCountLabel, model.localeLabel].join(' · ');
  }
  const list = doc.getElementById('share-steps');
  if (list) {
    while (list.firstChild) list.removeChild(list.firstChild);
    model.steps.forEach((step, index) => {
      const li = el(doc, 'li', 'share-step');
      li.appendChild(el(doc, 'span', 'share-step-index', String(index + 1)));
      const body = el(doc, 'div', 'share-step-body');
      body.appendChild(el(doc, 'p', 'share-step-label', step.label));
      if (step.detail) body.appendChild(el(doc, 'p', 'share-step-detail', step.detail));
      li.appendChild(body);
      list.appendChild(li);
    });
  }
  wireActions(doc, shareId);
}

/**
 * Render a gentle error state.
 */
export function renderShareError(doc, errorKind, shareId) {
  const copy = shareErrorCopy(errorKind);
  setHidden(doc.getElementById('share-loading'), true);
  setHidden(doc.getElementById('share-content'), true);
  const error = doc.getElementById('share-error');
  setHidden(error, false);
  const t = doc.getElementById('share-error-title');
  if (t) t.textContent = copy.title;
  const b = doc.getElementById('share-error-body');
  if (b) b.textContent = copy.body;
  // A valid code can still be copied / opened when the failure is temporary.
  const keepActions = Boolean(shareId) && ['offline', 'timeout', 'unavailable', 'rate_limited'].includes(copy.kind);
  wireActions(doc, keepActions ? shareId : null);
}

function wireActions(doc, shareId) {
  const actions = doc.getElementById('share-actions');
  const open = doc.getElementById('share-open');
  const copy = doc.getElementById('share-copy');
  const code = doc.getElementById('share-code');
  const valid = isShareId(shareId);
  setHidden(actions, !valid);
  setHidden(doc.getElementById('share-code-line'), !valid);
  if (!valid) {
    if (open) open.removeAttribute('href');
    if (code) code.textContent = '';
    return;
  }
  if (open) open.setAttribute('href', buildShareDeepLink(shareId));
  if (code) code.textContent = shareId;
  if (copy) copy.disabled = false;
}

async function copyText(win, text) {
  try {
    if (win.navigator?.clipboard?.writeText) {
      await win.navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy copy */
  }
  try {
    const doc = win.document;
    const area = doc.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    doc.body.appendChild(area);
    area.select();
    const ok = typeof doc.execCommand === 'function' ? doc.execCommand('copy') : false;
    doc.body.removeChild(area);
    return Boolean(ok);
  } catch {
    return false;
  }
}

/**
 * Boot the landing page.
 * @param {Window} win
 */
export async function bootSharePage(win) {
  const doc = win.document;
  const search = win.location?.search || '';
  const parsed = readShareIdFromSearch(search);
  if (parsed.status !== 'ok') {
    renderShareError(doc, parsed.status, null);
    return { ok: false, errorKind: parsed.status };
  }
  const shareId = parsed.shareId;
  const { origin } = resolveShareApiOrigin(search, win.location?.origin || '');

  const copyBtn = doc.getElementById('share-copy');
  const feedback = doc.getElementById('share-copy-feedback');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(win, shareId);
      if (feedback) {
        feedback.textContent = ok
          ? 'Copied. Paste this code into “Import shared practice” in Samatia.'
          : 'Copy did not work here. Select the code above and copy it by hand.';
      }
    });
  }

  const viewerLanguage = win.navigator?.language;
  const result = await fetchSharedPractice({
    shareId,
    apiOrigin: origin,
    fetchImpl: typeof win.fetch === 'function' ? win.fetch.bind(win) : undefined,
    ...(normalizeShareDisplayLocale(viewerLanguage) === 'zh' ? { viewerLanguage } : {})
  });
  if (result.ok) {
    renderShareModel(doc, result.model, shareId);
  } else {
    renderShareError(doc, result.errorKind, shareId);
  }
  return result;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.getElementById('share-page')) {
  const start = () => {
    bootSharePage(window).catch(() => {
      try {
        renderShareError(document, 'unavailable', null);
      } catch {
        /* never surface raw errors */
      }
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
