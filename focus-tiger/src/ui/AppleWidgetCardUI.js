/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T151-K1c — standalone, embeddable macOS Apple widget preview and sync card.
 * Shows only the four de-identified widget fields (T151-K1a contract):
 * lastPracticeTitle (<= 60), lastPracticeAt, quote (<= 140), dayPhase.
 * The caller owns data and persistence; this component stores nothing,
 * makes no network request, and is not mounted anywhere by this change.
 */

import slice from '../locales/slices/apple-widget-card.json' with { type: 'json' };
import { isInnerMirrorCrisis, isInnerMirrorCrisisRoute } from '../core/innerMirror/innerMirrorCrisis.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

export const APPLE_WIDGET_CARD_ROOT_CLASS = 'apple-widget-card';
const ROOT = APPLE_WIDGET_CARD_ROOT_CLASS;
const K = 'APPLE_WIDGET_CARD_';

export const APPLE_WIDGET_TITLE_MAX_LENGTH = 60;
export const APPLE_WIDGET_QUOTE_MAX_LENGTH = 140;
export const APPLE_WIDGET_DAY_PHASES = Object.freeze(['morning', 'afternoon', 'evening', 'night']);

/** Built-in English copy used when a slice entry is missing. */
export const APPLE_WIDGET_CARD_FALLBACK = Object.freeze({
  APPLE_WIDGET_CARD_TITLE: 'Apple widget',
  APPLE_WIDGET_CARD_INTRO: 'See what your Mac widget will show, and sync it when you like.',
  APPLE_WIDGET_CARD_PREVIEW_TITLE: 'Widget preview',
  APPLE_WIDGET_CARD_FIELD_PRACTICE: 'Recent practice',
  APPLE_WIDGET_CARD_FIELD_TIME: 'Recent practice time',
  APPLE_WIDGET_CARD_FIELD_QUOTE: 'A Quiet Line',
  APPLE_WIDGET_CARD_FIELD_PHASE: 'Time of day',
  APPLE_WIDGET_CARD_EMPTY_PRACTICE: 'No recent practice to show yet.',
  APPLE_WIDGET_CARD_EMPTY_TIME: 'No recent practice time yet.',
  APPLE_WIDGET_CARD_EMPTY_QUOTE: 'No quiet line to show yet.',
  APPLE_WIDGET_CARD_EMPTY_PHASE: 'Time of day is not available yet.',
  APPLE_WIDGET_CARD_PRIVACY: 'The widget never shows your journal or anything you shared privately.',
  APPLE_WIDGET_CARD_SYNC: 'Sync widget snapshot',
  APPLE_WIDGET_CARD_GUIDE: 'See how to add the widget',
  APPLE_WIDGET_CARD_GUIDE_TITLE: 'Add the widget on your Mac',
  APPLE_WIDGET_CARD_GUIDE_STEP1: 'Control-click the desktop and choose Edit Widgets.',
  APPLE_WIDGET_CARD_GUIDE_STEP2: 'Search for Samatia.',
  APPLE_WIDGET_CARD_GUIDE_STEP3: 'Add the small or medium widget.',
  APPLE_WIDGET_CARD_STATUS_SYNCING: 'Syncing the widget…',
  APPLE_WIDGET_CARD_STATUS_SYNCED: 'The widget is up to date.',
  APPLE_WIDGET_CARD_STATUS_FAILED: 'The widget could not be synced just now. Please try again later.',
  APPLE_WIDGET_CARD_STATUS_UNAVAILABLE: 'Widget sync is available in the Mac app. You can still preview it here.',
  APPLE_WIDGET_CARD_PHASE_MORNING: 'Morning',
  APPLE_WIDGET_CARD_PHASE_AFTERNOON: 'Afternoon',
  APPLE_WIDGET_CARD_PHASE_EVENING: 'Evening',
  APPLE_WIDGET_CARD_PHASE_NIGHT: 'Night'
});

let instanceCount = 0;

/** @param {unknown} locale @returns {'en' | 'ja' | 'zh'} */
export function normalizeAppleWidgetCardLocale(locale) {
  if (typeof locale !== 'string') return 'en';
  const lower = locale.toLowerCase().split(/[-_]/)[0];
  if (lower === 'ja' || lower === 'zh') return lower;
  return 'en';
}

function ownText(bag, key) {
  if (!bag || typeof bag !== 'object' || !Object.prototype.hasOwnProperty.call(bag, key)) return '';
  const value = bag[key];
  return typeof value === 'string' && value.trim() ? value : '';
}

/**
 * Locale → English slice → built-in English copy.
 * @param {string} key
 * @param {string} [locale]
 * @param {any} [source]
 */
export function appleWidgetCardText(key, locale = 'en', source = slice) {
  const loc = normalizeAppleWidgetCardLocale(locale);
  const data = source && typeof source === 'object' ? source : {};
  return ownText(data[loc], key) || ownText(data.en, key) || ownText(APPLE_WIDGET_CARD_FALLBACK, key) || key;
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function own(obj, key) {
  try {
    return isObject(obj) && Object.hasOwn(obj, key) ? obj[key] : undefined;
  } catch {
    return undefined;
  }
}

function graphemes(text) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/** Clean control characters and gently shorten to maxLength (same bounds as T151-K1a). */
export function sanitizeAppleWidgetText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const cleaned = value
    .replace(/[\t\n\v\f\r\u0085\u2028\u2029]/g, ' ')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/gu, ' ')
    .trim();
  if (!cleaned) return null;
  const parts = graphemes(cleaned);
  if (parts.length <= maxLength) return cleaned;
  let out = parts.slice(0, Math.max(1, maxLength - 1)).join('');
  const boundary = out.lastIndexOf(' ');
  if (boundary > 0 && Array.from(out.slice(0, boundary)).length >= Math.floor(maxLength * 0.7)) {
    out = out.slice(0, boundary);
  }
  return out.trimEnd() + '…';
}

const PRIVATE_FLAGS = [
  'containsPrivateText', 'isPrivate', 'private', 'isCrisis', 'crisis', 'crisisSignal',
  'crisisDetected', 'hasCrisisSignal', 'isJournal', 'isConfide', 'deleted', 'isDeleted'
];
const PRIVATE_TAGS = ['journal', 'diary', 'confide', 'confession', 'innermirror', 'crisis', 'private', 'sensitive'];
const TAG_FIELDS = ['source', 'kind', 'type', 'category', 'origin', 'visibility', 'tags', 'labels'];
const PRIVATE_TEXT_FIELDS = [
  'journal', 'journalText', 'journalEntry', 'diary', 'diaryText', 'confide', 'confideText',
  'innerMirror', 'innerMirrorText', 'crisisText', 'privateText'
];

function flagActive(value) {
  if (value === undefined || value === null || value === false || value === 0 || value === '') return false;
  if (typeof value === 'string' && ['false', '0', 'no', 'none'].includes(value.trim().toLowerCase())) return false;
  return true;
}

function tagIsPrivate(value, depth = 0) {
  if (Array.isArray(value)) return depth < 3 && value.some((item) => tagIsPrivate(item, depth + 1));
  if (typeof value !== 'string') return false;
  const tag = value.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
  if (['日记', '日記', '倾诉', '傾訴', '危機', '危机'].some((word) => tag.includes(word))) return true;
  return PRIVATE_TAGS.some((word) => tag.includes(word));
}

function markedPrivate(value) {
  if (!isObject(value)) return false;
  if (PRIVATE_FLAGS.some((key) => flagActive(own(value, key)))) return true;
  if (TAG_FIELDS.some((key) => tagIsPrivate(own(value, key)))) return true;
  const route = own(value, 'route');
  if (route !== undefined && crisisRoute(route)) return true;
  return false;
}

/** Crisis route check; a throw or a non-boolean answer counts as crisis. */
function crisisRoute(route) {
  try {
    const result = isInnerMirrorCrisisRoute(route);
    return typeof result === 'boolean' ? result : true;
  } catch {
    return true;
  }
}

/** Crisis text check; a throw or a non-boolean answer counts as crisis. */
function crisisText(text, locale) {
  if (typeof text !== 'string' || !text.trim()) return false;
  try {
    const result = isInnerMirrorCrisis({ text, locale });
    return typeof result === 'boolean' ? result : true;
  } catch {
    return true;
  }
}

function comparable(text) {
  return typeof text === 'string' ? (sanitizeAppleWidgetText(text, Number.MAX_SAFE_INTEGER - 1) || '').toLowerCase() : '';
}

function textOf(value) {
  if (typeof value === 'string') return value;
  if (isObject(value)) {
    for (const sub of ['text', 'content', 'title']) {
      const v = own(value, sub);
      if (typeof v === 'string') return v;
    }
  }
  return '';
}

function collectPrivateTexts(input) {
  const found = [];
  for (const key of PRIVATE_TEXT_FIELDS) {
    const c = comparable(textOf(own(input, key)));
    if (c) found.push(c);
  }
  for (const field of ['lastPracticeTitle', 'quote']) {
    const value = own(input, field);
    if (isObject(value) && markedPrivate(value)) {
      const c = comparable(textOf(value));
      if (c) found.push(c);
    }
  }
  return found;
}

function duplicatesPrivate(text, privateTexts) {
  const c = comparable(text);
  if (!c) return false;
  return privateTexts.some((secret) => c.includes(secret) || (c.length >= 12 && secret.includes(c)));
}

function safeFieldText(input, field, maxLength, locale, privateTexts) {
  const raw = own(input, field);
  if (isObject(raw) && markedPrivate(raw)) return null;
  const route = own(input, field + 'Route');
  if (route !== undefined && crisisRoute(route)) return null;
  if (flagActive(own(input, field + 'IsPrivate')) || flagActive(own(input, field + 'ContainsPrivateText'))) return null;
  const text = sanitizeAppleWidgetText(textOf(raw), maxLength);
  if (!text) return null;
  if (crisisText(text, locale) || duplicatesPrivate(textOf(raw), privateTexts)) return null;
  return text;
}

function normalizeTime(value) {
  let date = null;
  if (value instanceof Date) date = value;
  else if (typeof value === 'number' && Number.isFinite(value)) date = new Date(value);
  else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    date = new Date(value);
  }
  if (!date || Number.isNaN(date.getTime())) return null;
  const iso = date.toISOString();
  return /^\d{4}-/.test(iso) ? iso : null;
}

/**
 * Build the de-identified four-field preview. Missing, private or crisis
 * content becomes null and is shown as a gentle placeholder.
 * @param {unknown} snapshot
 * @param {string} [locale]
 */
export function buildAppleWidgetPreview(snapshot, locale = 'en') {
  const empty = { lastPracticeTitle: null, lastPracticeAt: null, quote: null, dayPhase: null };
  let input;
  try {
    input = typeof snapshot === 'function' ? snapshot() : snapshot;
  } catch {
    return empty;
  }
  try {
    if (!isObject(input)) return empty;
    if (markedPrivate(input)) return { ...empty, dayPhase: safePhase(input) };
    const privateTexts = collectPrivateTexts(input);
    const lastPracticeAt = flagActive(own(input, 'lastPracticeAtIsPrivate'))
      ? null
      : normalizeTime(own(input, 'lastPracticeAt'));
    return {
      lastPracticeTitle: safeFieldText(input, 'lastPracticeTitle', APPLE_WIDGET_TITLE_MAX_LENGTH, locale, privateTexts),
      lastPracticeAt,
      quote: safeFieldText(input, 'quote', APPLE_WIDGET_QUOTE_MAX_LENGTH, locale, privateTexts),
      dayPhase: safePhase(input)
    };
  } catch {
    return empty;
  }
}

function safePhase(input) {
  const phase = own(input, 'dayPhase');
  return typeof phase === 'string' && APPLE_WIDGET_DAY_PHASES.includes(phase) ? phase : null;
}

/** Localized display of an ISO time; empty string when unavailable. */
export function formatAppleWidgetTime(iso, locale = 'en') {
  if (typeof iso !== 'string') return '';
  const loc = normalizeAppleWidgetCardLocale(locale);
  const tag = loc === 'ja' ? 'ja-JP' : loc === 'zh' ? 'zh-CN' : 'en-US';
  try {
    return new Intl.DateTimeFormat(tag, {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

const JA_CLOSING = /^[、。，．！？：；）\]｝」』】〉》〕ー…,.!?;:)\]}]+$/u;
const JA_OPENING = /[（［｛「『【〈《(\[{]$/u;
const JA_INDEPENDENT_HIRAGANA =
  /^(あなた|わたし|わたくし|これ|それ|あれ|この|その|あの|ここ|そこ|あそこ|そっと|まだ|または|また|もう|とても|そして|ただ|もっと|ひとつ|ひととき|もしか|もし|すぐに|すべて|だれ|どこ|どう|なぜ)/u;
const JA_ADVERB = /^(まだ|または|また|もう|とても|そして|ただ|もっと|そっと|すべて|あなた|わたし)$/u;

/**
 * Japanese line-break units (bunsetsu). Joining the result restores the text.
 * @param {string} text
 * @returns {string[]}
 */
export function splitAppleWidgetCardJapanese(text) {
  const value = String(text ?? '');
  if (!value) return [];
  let segments;
  try {
    const Seg = Intl.Segmenter;
    const wordSeg = new Seg('ja', { granularity: 'word' });
    const graphSeg = new Seg('ja', { granularity: 'grapheme' });
    const boundaries = new Set(Array.from(wordSeg.segment(value), (part) => part.index));
    segments = [];
    let offset = 0;
    for (const { segment: g } of graphSeg.segment(value)) {
      if (!segments.length || boundaries.has(offset)) segments.push(g);
      else segments[segments.length - 1] += g;
      offset += g.length;
    }
  } catch {
    segments = value.match(/\s+|[\p{Script=Hiragana}]+|[\p{Script=Han}々〆ヵヶ]+|[\p{Script=Katakana}ー]+|[\p{L}\p{N}\p{M}_]+|[^]/gu) || [];
  }
  const out = [];
  let current = '';
  for (const seg of segments) {
    if (!current) {
      current = seg;
      continue;
    }
    let join;
    if (JA_CLOSING.test(seg) || JA_OPENING.test(current) || /^[\p{M}\u200d\ufe0f]/u.test(seg)) join = true;
    else if (/^[^\S\r\n]+$/u.test(seg)) join = true;
    else if (/[、。，！？：；,!?;]$/u.test(current) || /\s$/u.test(current)) join = false;
    else if (/^[\p{Script=Hiragana}]/u.test(seg)) {
      if (JA_INDEPENDENT_HIRAGANA.test(seg)) {
        join = !(/[はがをにへでともやのた]$/u.test(current) || JA_ADVERB.test(current) || /^ここ(?:に|には)$/u.test(current));
      } else join = true;
    } else if (/[\p{Script=Hiragana}]$/u.test(current)) {
      if (/(?:は|が|を|に|へ|で|と|も|の|や|から|まで|より|た|だ)$/u.test(current) || JA_ADVERB.test(current)) join = false;
      else join = !/[するくぐむぶぬうつい]$/u.test(current);
    } else if (/^[\p{Script=Katakana}]/u.test(seg) && /[\p{Script=Katakana}ー]$/u.test(current)) join = true;
    else join = false;
    if (join) current += seg;
    else {
      out.push(current);
      current = seg;
    }
  }
  if (current) out.push(current);
  return out;
}

export function appleWidgetCardCss() {
  const c = '.' + ROOT;
  return `
${c} {
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  margin: 12px 0;
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid rgba(139, 115, 85, 0.22);
  background: rgba(255, 252, 245, 0.62);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  color: #3a2f24;
  font-size: 13px;
  line-height: 1.55;
}
${c} p, ${c} h3, ${c} h4, ${c} ol, ${c} dl, ${c} dd, ${c} dt { margin: 0; }
${c} h3 { font-size: 15px; font-weight: 600; }
${c} h4 { font-size: 13px; font-weight: 600; }
${c}__intro, ${c}__privacy { color: #5c4a38; font-size: 12px; }
${c}__preview {
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(139, 115, 85, 0.16);
  background: rgba(255, 253, 248, 0.7);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
${c}__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
  gap: 8px 14px;
}
${c}__field { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
${c} dt { font-size: 12px; font-weight: 600; color: #6b5642; }
${c} dd { font-size: 13px; }
${c} dd[data-empty="true"] { color: #8a6f4d; font-style: italic; }
${c}__guide {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(139, 115, 85, 0.16);
  background: rgba(255, 253, 248, 0.64);
}
${c}__guide[hidden] { display: none !important; }
${c}__steps { padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
${c}__actions { display: flex; flex-wrap: wrap; gap: 8px; }
${c}__status { min-height: 1.2em; font-size: 12px; color: #5c4a38; }
${c} button {
  flex: 0 0 auto;
  min-height: 32px;
  padding: 5px 15px;
  border-radius: 999px;
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
}
${c} button:hover { background: ${SECONDARY_BTN_BG_HOVER}; }
${c} button[data-variant="primary"] {
  background: ${PRIMARY_BTN_BG};
  color: ${PRIMARY_BTN_TEXT};
  border-color: ${PRIMARY_BTN_BORDER};
}
${c} button[data-variant="primary"]:hover { background: ${PRIMARY_BTN_BG_HOVER}; }
${c} button:disabled { opacity: 0.7; cursor: default; }
${c} button:focus-visible { outline: 2px solid rgb(165, 130, 46); outline-offset: 2px; }
${c}:lang(en), ${c} :lang(en), ${c}:lang(zh), ${c} :lang(zh) { overflow-wrap: break-word; }
${c}:lang(ja), ${c} :lang(ja) {
  word-break: auto-phrase;
  overflow-wrap: normal;
  line-break: strict;
}
${c}:lang(ja) .${c}__phrase {
  display: inline-block;
  max-width: 100%;
  vertical-align: baseline;
  word-break: keep-all;
  line-break: strict;
}
`;
}

function resultFailed(result) {
  if (result === false) return true;
  if (isObject(result)) {
    if (own(result, 'ok') === false || own(result, 'success') === false) return true;
    const status = own(result, 'status');
    if (typeof status === 'string' && /^(error|failed|failure|unavailable|rejected)$/i.test(status)) return true;
  }
  return false;
}

/**
 * @param {{
 *   container?: any,
 *   doc?: any,
 *   locale?: string,
 *   snapshot?: any,
 *   getSnapshot?: () => any,
 *   onSyncWidget?: (payload: object) => any,
 *   desktopShell?: any,
 *   windowObj?: any
 * }} [options]
 */
export function createAppleWidgetCardUI(options = {}) {
  const container = options.container;
  const doc = options.doc || container?.ownerDocument || globalThis.document;
  if (!doc || !container) {
    throw new TypeError('createAppleWidgetCardUI requires a container and a document');
  }

  let locale = normalizeAppleWidgetCardLocale(options.locale ?? doc.documentElement?.lang);
  let snapshotSource = typeof options.getSnapshot === 'function' ? options.getSnapshot : options.snapshot;
  let preview = buildAppleWidgetPreview(snapshotSource, locale);
  let guideShown = false;
  let statusKey = '';
  let syncing = false;
  let destroyed = false;
  let syncToken = 0;
  instanceCount += 1;
  const uid = ROOT + '-' + instanceCount;

  /** Static copy: element + key suffix. */
  const translations = [];
  /** Dynamic text writers re-run on locale change. */
  const dynamicWriters = [];

  function writeText(el, text) {
    el.textContent = text == null ? '' : String(text);
    if (locale !== 'ja' || !el.textContent) return;
    if (typeof doc.createElement !== 'function') return;
    const parts = splitAppleWidgetCardJapanese(el.textContent);
    if (parts.length < 2) return;
    el.textContent = '';
    for (const part of parts) {
      const span = doc.createElement('span');
      span.className = ROOT + '__phrase';
      span.textContent = part;
      el.appendChild(span);
    }
  }

  function make(tag, suffix = '', key = '') {
    const el = doc.createElement(tag);
    if (suffix) el.className = ROOT + '__' + suffix;
    if (key) translations.push(() => writeText(el, appleWidgetCardText(K + key, locale)));
    return el;
  }

  const root = make('section');
  root.className = ROOT;
  root.setAttribute('data-testid', 'apple-widget-card');
  const style = make('style');
  style.textContent = appleWidgetCardCss();
  root.appendChild(style);

  const title = make('h3', '', 'TITLE');
  title.setAttribute('id', uid + '-title');
  root.setAttribute('aria-labelledby', uid + '-title');
  root.appendChild(title);
  root.appendChild(make('p', 'intro', 'INTRO'));

  const previewBox = make('div', 'preview');
  previewBox.setAttribute('data-testid', 'apple-widget-card-preview');
  previewBox.appendChild(make('h4', '', 'PREVIEW_TITLE'));
  const fields = make('dl', 'fields');
  const FIELDS = [
    ['practice', 'lastPracticeTitle', 'FIELD_PRACTICE', 'EMPTY_PRACTICE'],
    ['time', 'lastPracticeAt', 'FIELD_TIME', 'EMPTY_TIME'],
    ['quote', 'quote', 'FIELD_QUOTE', 'EMPTY_QUOTE'],
    ['phase', 'dayPhase', 'FIELD_PHASE', 'EMPTY_PHASE']
  ];
  const valueEls = {};
  for (const [name, field, labelKey] of FIELDS) {
    const item = make('div', 'field');
    item.setAttribute('data-widget-field', field);
    const dt = make('dt', '', labelKey);
    const dd = make('dd');
    dd.setAttribute('data-testid', 'apple-widget-card-' + name);
    valueEls[name] = dd;
    item.appendChild(dt);
    item.appendChild(dd);
    fields.appendChild(item);
  }
  previewBox.appendChild(fields);
  const privacy = make('p', 'privacy', 'PRIVACY');
  privacy.setAttribute('data-testid', 'apple-widget-card-privacy');
  previewBox.appendChild(privacy);
  root.appendChild(previewBox);

  function renderPreview() {
    for (const [name, , , emptyKey] of FIELDS) {
      const dd = valueEls[name];
      let text = '';
      if (name === 'practice') text = preview.lastPracticeTitle || '';
      else if (name === 'time') text = formatAppleWidgetTime(preview.lastPracticeAt, locale);
      else if (name === 'quote') text = preview.quote || '';
      else if (name === 'phase') {
        text = preview.dayPhase ? appleWidgetCardText(K + 'PHASE_' + preview.dayPhase.toUpperCase(), locale) : '';
      }
      const empty = !text;
      dd.setAttribute('data-empty', empty ? 'true' : 'false');
      writeText(dd, empty ? appleWidgetCardText(K + emptyKey, locale) : text);
    }
  }
  dynamicWriters.push(renderPreview);

  const actions = make('div', 'actions');
  const syncBtn = make('button', 'sync', 'SYNC');
  syncBtn.setAttribute('type', 'button');
  syncBtn.setAttribute('data-variant', 'primary');
  syncBtn.setAttribute('data-testid', 'apple-widget-card-sync');
  const guideBtn = make('button', 'guide-toggle', 'GUIDE');
  guideBtn.setAttribute('type', 'button');
  guideBtn.setAttribute('data-variant', 'secondary');
  guideBtn.setAttribute('data-testid', 'apple-widget-card-guide-toggle');
  guideBtn.setAttribute('aria-controls', uid + '-guide');
  actions.appendChild(syncBtn);
  actions.appendChild(guideBtn);
  root.appendChild(actions);

  function applyButton(button) {
    const primary = button.getAttribute('data-variant') === 'primary';
    button.style.background = primary ? PRIMARY_BTN_BG : SECONDARY_BTN_BG;
    button.style.color = primary ? PRIMARY_BTN_TEXT : SECONDARY_BTN_TEXT;
    button.style.borderColor = primary ? PRIMARY_BTN_BORDER : SECONDARY_BTN_BORDER;
  }
  applyButton(syncBtn);
  applyButton(guideBtn);

  const guide = make('div', 'guide');
  guide.setAttribute('id', uid + '-guide');
  guide.setAttribute('data-testid', 'apple-widget-card-guide');
  guide.appendChild(make('h4', '', 'GUIDE_TITLE'));
  const steps = make('ol', 'steps');
  for (const step of ['GUIDE_STEP1', 'GUIDE_STEP2', 'GUIDE_STEP3']) steps.appendChild(make('li', '', step));
  guide.appendChild(steps);
  root.appendChild(guide);

  const status = make('p', 'status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('data-testid', 'apple-widget-card-status');
  root.appendChild(status);

  function renderStatus() {
    status.setAttribute('data-status', statusKey ? statusKey.toLowerCase().replace('status_', '') : '');
    writeText(status, statusKey ? appleWidgetCardText(K + statusKey, locale) : '');
  }
  dynamicWriters.push(renderStatus);

  function renderGuide() {
    guideBtn.setAttribute('aria-expanded', guideShown ? 'true' : 'false');
    if (guideShown) guide.removeAttribute('hidden');
    else guide.setAttribute('hidden', '');
    guide.hidden = !guideShown;
  }

  function renderLocale() {
    root.setAttribute('lang', locale);
    for (const update of translations) update();
    for (const update of dynamicWriters) update();
    renderGuide();
  }

  function resolveWriter() {
    if (typeof options.onSyncWidget === 'function') return (payload) => options.onSyncWidget(payload);
    const shells = [];
    if (options.desktopShell) shells.push(options.desktopShell);
    const win = options.windowObj || globalThis.window;
    try {
      if (win && win.desktopShell) shells.push(win.desktopShell);
    } catch {
      // A hostile window getter is treated as unavailable.
    }
    for (const shell of shells) {
      try {
        const fn = shell?.writeWidgetSnapshot;
        if (typeof fn === 'function') return (payload) => fn.call(shell, payload);
      } catch {
        // Fall through to the next candidate.
      }
    }
    return null;
  }

  function syncPayload() {
    return {
      lastPracticeTitle: preview.lastPracticeTitle,
      lastPracticeAt: preview.lastPracticeAt,
      quote: preview.quote,
      dayPhase: preview.dayPhase
    };
  }

  async function sync() {
    if (destroyed || syncing) return { status: 'skipped' };
    const writer = resolveWriter();
    if (!writer) {
      statusKey = 'STATUS_UNAVAILABLE';
      renderStatus();
      return { status: 'unavailable' };
    }
    syncing = true;
    const token = ++syncToken;
    syncBtn.disabled = true;
    statusKey = 'STATUS_SYNCING';
    renderStatus();
    let outcome = 'synced';
    try {
      const result = await writer(syncPayload());
      if (resultFailed(result)) outcome = 'failed';
    } catch {
      outcome = 'failed';
    }
    if (destroyed || token !== syncToken) return { status: outcome };
    syncing = false;
    syncBtn.disabled = false;
    statusKey = outcome === 'synced' ? 'STATUS_SYNCED' : 'STATUS_FAILED';
    renderStatus();
    return { status: outcome };
  }

  function onSyncClick() { void sync(); }
  function onGuideClick() {
    if (destroyed) return;
    guideShown = !guideShown;
    renderGuide();
  }
  function onEnter(event) {
    if (destroyed) return;
    const button = event?.currentTarget;
    if (!button) return;
    button.style.background = button.getAttribute('data-variant') === 'primary' ? PRIMARY_BTN_BG_HOVER : SECONDARY_BTN_BG_HOVER;
  }
  function onLeave(event) {
    if (destroyed) return;
    const button = event?.currentTarget;
    if (button) applyButton(button);
  }

  for (const button of [syncBtn, guideBtn]) {
    button.addEventListener('pointerenter', onEnter);
    button.addEventListener('pointerleave', onLeave);
  }
  syncBtn.addEventListener('click', onSyncClick);
  guideBtn.addEventListener('click', onGuideClick);
  renderLocale();
  container.appendChild(root);

  function refresh(nextSnapshot) {
    if (destroyed) return preview;
    if (arguments.length > 0) snapshotSource = nextSnapshot;
    preview = buildAppleWidgetPreview(snapshotSource, locale);
    renderPreview();
    return { ...preview };
  }

  return {
    element: root,
    /** De-identified four-field preview currently shown. */
    getPreview() { return { ...preview }; },
    refresh,
    update: refresh,
    sync,
    setLocale(value) {
      if (destroyed) return;
      locale = normalizeAppleWidgetCardLocale(value);
      // Re-run crisis checks in the new locale.
      preview = buildAppleWidgetPreview(snapshotSource, locale);
      renderLocale();
    },
    getLocale() { return locale; },
    isGuideShown() { return guideShown; },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      syncToken += 1;
      for (const button of [syncBtn, guideBtn]) {
        button.removeEventListener('pointerenter', onEnter);
        button.removeEventListener('pointerleave', onLeave);
      }
      syncBtn.removeEventListener('click', onSyncClick);
      guideBtn.removeEventListener('click', onGuideClick);
      root.remove();
    }
  };
}
