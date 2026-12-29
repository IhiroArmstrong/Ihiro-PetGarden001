/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K2e — Reflection Collection: private, read-only panel of the
 * reflection moments the user chose to keep.
 *
 * Standalone component. Not mounted into Confide, Where you are or any menu.
 * Data comes from an injected reader (a function, or an object with read()).
 * It does not import any storage adapter and never writes storage.
 *
 * Admission (fail-closed), see filterReflectionCollectionEntries:
 *   - moments: only when the user actively saved or confirmed them
 *     (userSaved === true or userConfirmed === true), with no contradicting
 *     flag (userSaved / userConfirmed / confirmed === false, or a status
 *     other than 'saved' / 'confirmed');
 *   - pattern notes (kind 'observation' or origin
 *     'reflection_companion_pattern'): only when pattern noticing was opted in
 *     and the user confirmed the note;
 *   - deleted / declined / skipped / rejected entries are excluded;
 *   - crisis content is excluded: crisis flags, crisis routes, and the text,
 *     attached context and evidence checked with isInnerMirrorCrisis. A thrown
 *     check or a non-boolean result excludes the entry;
 *   - missing reader, read failure, corrupt data → gentle empty state.
 *
 * Dynamic text is written with textContent only. No share action. Delete, when
 * the caller passes onDelete(id, entry), is handed to the caller; the entry
 * leaves the panel only if the caller does not return false or throw.
 *
 * Esc joins core/overlayEscapeStack (overlay mode); layer Z.SUPPORT_MODAL;
 * backdrop position: absolute; inset: 0. Open-state getter is isShowing.
 */

import slice from '../locales/slices/reflection-collection-panel.json' with { type: 'json' };
import { Z } from './zIndexLayers.js';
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
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';
import {
  isInnerMirrorCrisis,
  isInnerMirrorCrisisRoute
} from '../core/innerMirror/innerMirrorCrisis.js';

export const REFLECTION_COLLECTION_ROOT_CLASS = 'reflection-collection-panel';
export const REFLECTION_COLLECTION_STYLE_ID = 'reflection-collection-panel-styles';
export const REFLECTION_COLLECTION_ESCAPE_ID = 'reflection-collection-panel';
export const REFLECTION_COLLECTION_Z = Z.SUPPORT_MODAL;

const CRISIS_FLAGS = [
  'semanticCrisis',
  'crisis',
  'isCrisis',
  'crisisBlocked',
  'crisisSeen',
  'triggersGenerationLock'
];
const CONTENT_FIELDS = ['text', 'momentText', 'quote', 'observationText'];
const ATTACHED_CONTEXT = ['originalText', 'userText', 'confideText'];
const REMOVED_STATUSES = ['deleted', 'declined', 'rejected', 'skipped', 'pending', 'crisis'];

function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function normalizeReflectionCollectionLocale(locale) {
  const l = clean(locale).toLowerCase();
  if (l.startsWith('ja')) return 'ja';
  if (l.startsWith('zh')) return 'zh';
  return 'en';
}

/** Slice lookup: locale → en → key. */
export function reflectionCollectionText(key, locale = 'en') {
  const loc = normalizeReflectionCollectionLocale(locale);
  const bag = slice && slice[loc];
  if (bag && typeof bag[key] === 'string' && bag[key]) return bag[key];
  if (slice && slice.en && typeof slice.en[key] === 'string' && slice.en[key]) return slice.en[key];
  return key;
}

function readId(row) {
  if (typeof row.id === 'string' && row.id.trim()) return row.id.trim();
  if (typeof row.id === 'number' && Number.isFinite(row.id)) return String(row.id);
  return '';
}

function timeValue(value) {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) {
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? d.toISOString() : '';
  }
  return '';
}

function timeMs(value) {
  if (!value) return NaN;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : NaN;
}

function flaggedCrisis(row) {
  if (!row || typeof row !== 'object') return false;
  return (
    CRISIS_FLAGS.some((flag) => Boolean(row[flag])) ||
    row.verdict === 'late_crisis' ||
    row.status === 'crisis' ||
    isInnerMirrorCrisisRoute(row.route)
  );
}

function removed(row) {
  return (
    row.deleted === true ||
    row.declined === true ||
    row.skipped === true ||
    row.rejected === true ||
    (typeof row.status === 'string' && REMOVED_STATUSES.includes(row.status))
  );
}

function isPatternNote(row) {
  return row.kind === 'observation' || row.origin === 'reflection_companion_pattern';
}

/** User actively saved or confirmed, with no contradicting flag. */
function activelyKept(m) {
  if (m.userSaved !== true && m.userConfirmed !== true) return false;
  if (m.userSaved !== undefined && m.userSaved !== true) return false;
  if (m.userConfirmed !== undefined && m.userConfirmed !== true) return false;
  if (m.confirmed !== undefined && m.confirmed !== true) return false;
  if (m.status !== undefined && m.status !== 'confirmed' && m.status !== 'saved') return false;
  return true;
}

function confirmedNote(o) {
  if (o.confirmed !== undefined && o.confirmed !== true) return false;
  if (o.userConfirmed !== undefined && o.userConfirmed !== true) return false;
  if (o.userSaved !== undefined && o.userSaved !== true) return false;
  if (o.status !== undefined && o.status !== 'confirmed') return false;
  return o.status === 'confirmed' || o.confirmed === true || o.userConfirmed === true;
}

function noteOptedIn(o, optedIn) {
  if (!optedIn) return false;
  if (o.optInEnabled !== undefined && o.optInEnabled !== true) return false;
  if (o.optIn !== undefined && o.optIn !== true) return false;
  return true;
}

/**
 * Normalize whatever the injected reader returned.
 * @returns {{ ok: true, moments: object[], observations: object[], optInEnabled: boolean } | { ok: false }}
 */
export function normalizeReflectionCollectionData(raw) {
  let data = raw;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return { ok: false };
    }
  }
  if (Array.isArray(data)) return { ok: true, moments: data, observations: [], optInEnabled: false };
  if (!isRecord(data)) return { ok: false };
  if (data.moments !== undefined && !Array.isArray(data.moments)) return { ok: false };
  if (data.observations !== undefined && !Array.isArray(data.observations)) return { ok: false };
  if (data.moments === undefined && data.observations === undefined) return { ok: false };
  return {
    ok: true,
    moments: data.moments ?? [],
    observations: data.observations ?? [],
    optInEnabled: data.optInEnabled === true || data.optIn === true
  };
}

/**
 * Strict admission filter. Pure; never mutates the input.
 * @param {unknown} raw array, { moments?, observations?, optInEnabled? } or JSON string
 * @param {{ locale?: string, crisisCheck?: (opts: { text: string, locale: string }) => boolean }} [opts]
 * @returns {{ entries: object[], empty: boolean, rejected: number, corrupt: boolean }}
 */
export function filterReflectionCollectionEntries(raw, opts = {}) {
  const norm = normalizeReflectionCollectionData(raw);
  if (!norm.ok) return { entries: [], empty: true, rejected: 0, corrupt: true };
  const locale = normalizeReflectionCollectionLocale(opts.locale);
  const checker = typeof opts.crisisCheck === 'function' ? opts.crisisCheck : isInnerMirrorCrisis;

  const clear = (text, loc) => {
    const t = clean(text);
    if (!t) return true;
    try {
      return checker({ text: t, locale: loc }) === false;
    } catch {
      return false;
    }
  };

  const safeRow = (row) => {
    if (flaggedCrisis(row)) return false;
    const locs = new Set([locale, normalizeReflectionCollectionLocale(row.locale)]);
    const texts = [...CONTENT_FIELDS, ...ATTACHED_CONTEXT].map((f) => row[f]).filter((v) => typeof v === 'string');
    for (const t of texts) for (const loc of locs) if (!clear(t, loc)) return false;
    if (Array.isArray(row.evidence)) {
      for (const q of row.evidence) {
        if (flaggedCrisis(q)) return false;
        const qt = typeof q === 'string' ? q : isRecord(q) ? q.text : '';
        for (const loc of locs) if (!clear(qt, loc)) return false;
      }
    }
    return true;
  };

  const entries = [];
  const seen = new Set();
  let rejected = 0;

  const consider = (row, note) => {
    try {
      if (!isRecord(row) || removed(row)) { rejected += 1; return; }
      const id = readId(row);
      if (!id || seen.has(id)) { rejected += 1; return; }
      if (note) {
        if (!noteOptedIn(row, norm.optInEnabled) || !confirmedNote(row)) { rejected += 1; return; }
      } else if (!activelyKept(row)) {
        rejected += 1;
        return;
      }
      const text =
        clean(row.text) ||
        clean(row.momentText) ||
        clean(row.quote) ||
        (note ? clean(row.observationText) : '');
      if (!text || !safeRow(row)) { rejected += 1; return; }
      const at =
        timeValue(row.savedAt) ||
        timeValue(row.at) ||
        timeValue(row.confirmedAt) ||
        timeValue(row.createdAt);
      const out = { id, kind: note ? 'note' : 'moment', text };
      if (at) out.at = at;
      entries.push(out);
      seen.add(id);
    } catch {
      rejected += 1;
    }
  };

  for (const m of norm.moments) consider(m, isRecord(m) && isPatternNote(m));
  for (const o of norm.observations) consider(o, true);

  // Newest first; entries without a readable time keep their original order after dated ones.
  const decorated = entries.map((e, i) => ({ e, i, t: timeMs(e.at) }));
  decorated.sort((a, b) => {
    const ad = Number.isFinite(a.t);
    const bd = Number.isFinite(b.t);
    if (ad && bd && a.t !== b.t) return b.t - a.t;
    if (ad !== bd) return ad ? -1 : 1;
    return a.i - b.i;
  });
  const sorted = decorated.map((d) => d.e);
  return { entries: sorted, empty: sorted.length === 0, rejected, corrupt: false };
}

const JA_CLOSING = /^[、。，．！？：；）］｝」』】〉》〕ー…,.!?;:)\]}]+$/u;
const JA_OPENING = /[（［｛「『【〈《(\[{]$/u;
const JA_INDEPENDENT_HIRAGANA =
  /^(あなた|わたし|わたくし|これ|それ|あれ|この|その|あの|ここ|そこ|あそこ|そっと|まだ|または|また|もう|とても|そして|ただ|もっと|ひとつ|ひととき|もしか|もし|すぐに|すべて|だれ|どこ|どう|なぜ)/u;
const JA_ADVERB = /^(まだ|または|また|もう|とても|そして|ただ|もっと|そっと|すべて|あなた|わたし)$/u;

/**
 * Japanese line-break units (bunsetsu): a content word plus its particles and
 * inflections. Joining the result always restores the original text.
 * @param {string} text
 * @returns {string[]}
 */
export function splitReflectionCollectionJapanese(text) {
  const value = String(text ?? '');
  const out = [];
  const Seg = typeof Intl !== 'undefined' ? Intl.Segmenter : undefined;
  let wordSeg = null;
  let graphSeg = null;
  try {
    if (typeof Seg === 'function') {
      wordSeg = new Seg('ja', { granularity: 'word' });
      graphSeg = new Seg('ja', { granularity: 'grapheme' });
    }
  } catch {
    wordSeg = null;
    graphSeg = null;
  }
  for (const line of value.split(/(\r\n|\r|\n)/u)) {
    if (!line) continue;
    if (/^(?:\r\n|\r|\n)$/u.test(line)) {
      out.push(line);
      continue;
    }
    let segments;
    if (wordSeg && graphSeg) {
      // Do not separate emoji sequences or combining characters.
      const boundaries = new Set(Array.from(wordSeg.segment(line), (part) => part.index));
      segments = [];
      let offset = 0;
      for (const { segment: g } of graphSeg.segment(line)) {
        if (!segments.length || boundaries.has(offset)) segments.push(g);
        else segments[segments.length - 1] += g;
        offset += g.length;
      }
    } else {
      segments = line.match(/\s+|[\p{Script=Hiragana}]+|[\p{Script=Han}々〆ヵヶ]+|[\p{Script=Katakana}ー]+|[\p{L}\p{N}\p{M}_]+|[^]/gu) || [];
    }

    let current = '';
    for (const seg of segments) {
      if (!current) {
        current = seg;
        continue;
      }
      let join;
      if (JA_CLOSING.test(seg) || JA_OPENING.test(current) || /^[\p{M}\u200d\ufe0f]/u.test(seg)) {
        join = true;
      } else if (/^[^\S\r\n]+$/u.test(seg)) {
        join = true;
      } else if (/[、。，！？：；,!?;]$/u.test(current) || /\s$/u.test(current)) {
        join = false;
      } else if (/^[\p{Script=Hiragana}]/u.test(seg)) {
        if (JA_INDEPENDENT_HIRAGANA.test(seg)) {
          join = !(/[はがをにへでともやのた]$/u.test(current) || JA_ADVERB.test(current) || /^ここ(?:に|には)$/u.test(current));
        } else {
          join = true;
        }
      } else if (/[\p{Script=Hiragana}]$/u.test(current)) {
        if (/(?:は|が|を|に|へ|で|と|も|の|や|から|まで|より|た|だ)$/u.test(current) || JA_ADVERB.test(current)) {
          join = false;
        } else {
          join = !/[するくぐむぶぬうつい]$/u.test(current);
        }
      } else if (/^[\p{Script=Katakana}]/u.test(seg) && /[\p{Script=Katakana}ー]$/u.test(current)) {
        join = true;
      } else {
        join = false;
      }
      if (join) current += seg;
      else {
        out.push(current);
        current = seg;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

/** Write text safely. Only Japanese text is grouped into phrase spans. */
function writePanelText(el, text, locale) {
  el.textContent = text;
  if (locale !== 'ja' || !text) return;
  const doc = el.ownerDocument;
  if (!doc || typeof doc.createElement !== 'function') return;
  const parts = splitReflectionCollectionJapanese(text);
  el.textContent = '';
  for (const part of parts) {
    const span = doc.createElement('span');
    const newline = /^(?:\r\n|\r|\n)$/u.test(part);
    span.className = REFLECTION_COLLECTION_ROOT_CLASS + (newline ? '__phrase-break' : '__phrase');
    span.textContent = part;
    el.appendChild(span);
  }
}

function formatDate(at, locale) {
  const t = timeMs(at);
  if (!Number.isFinite(t)) return '';
  try {
    const tag = locale === 'ja' ? 'ja-JP' : locale === 'zh' ? 'zh-CN' : 'en-US';
    return new Intl.DateTimeFormat(tag, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(t));
  } catch {
    return '';
  }
}

export function reflectionCollectionCss() {
  const c = REFLECTION_COLLECTION_ROOT_CLASS;
  return `
    .${c} {
      position: absolute;
      inset: 0;
      z-index: ${Z.SUPPORT_MODAL};
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      box-sizing: border-box;
      background: rgba(92, 72, 48, 0.14);
    }
    .${c}--embedded {
      position: relative;
      inset: auto;
      display: block;
      padding: 0;
      background: transparent;
      z-index: auto;
    }
    .${c}__panel {
      position: relative;
      box-sizing: border-box;
      width: min(520px, 100%);
      max-height: calc(100vh - 48px);
      overflow: auto;
      padding: 22px 24px 20px;
      border-radius: 18px;
      border: 1px solid rgba(139, 115, 85, 0.22);
      background: rgba(255, 252, 245, 0.62);
      -webkit-backdrop-filter: blur(18px) saturate(1.1);
      backdrop-filter: blur(18px) saturate(1.1);
      box-shadow: 0 18px 48px rgba(92, 72, 48, 0.16);
      color: #3a2c20;
      font: inherit;
    }
    .${c}--embedded .${c}__panel { width: 100%; max-height: none; }
    .${c}__close {
      position: absolute;
      top: 10px;
      right: 12px;
      width: 30px;
      height: 30px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: #6b5642;
      font-size: 20px;
      line-height: 1;
      cursor: pointer;
    }
    .${c}__title { margin: 0 28px 6px 0; font-size: 18px; font-weight: 600; line-height: 1.4; }
    .${c}__privacy { margin: 0 0 14px; font-size: 12px; line-height: 1.55; color: #8a6f4d; }
    .${c}__list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 10px; }
    .${c}__item {
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(255, 252, 245, 0.7);
      border: 1px solid rgba(139, 115, 85, 0.14);
    }
    .${c}__meta { display: flex; gap: 8px; margin: 0 0 4px; font-size: 12px; color: #8a6f4d; }
    .${c}__item-text { margin: 0; line-height: 1.6; font-size: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .${c}__item-actions { display: flex; justify-content: flex-end; margin-top: 8px; }
    .${c}__empty { margin: 8px 0 4px; font-size: 14px; line-height: 1.6; opacity: 0.84; }
    .${c}__status { min-height: 1.2em; margin: 8px 0 0; font-size: 13px; opacity: 0.86; }
    .${c}__closing {
      margin: 16px 0 0;
      padding-top: 12px;
      border-top: 1px solid rgba(139, 115, 85, 0.16);
      font-size: 14px;
      line-height: 1.6;
      color: #6b5642;
    }
    .${c}__footer { display: flex; justify-content: flex-end; margin-top: 12px; }
    .${c}__btn {
      appearance: none;
      border-radius: 999px;
      padding: 7px 14px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
      transition: background 180ms ease;
    }
    .${c}__btn--primary {
      border: 1px solid ${PRIMARY_BTN_BORDER};
      background: ${PRIMARY_BTN_BG};
      color: ${PRIMARY_BTN_TEXT};
    }
    .${c}__btn--primary:hover { background: ${PRIMARY_BTN_BG_HOVER}; }
    .${c}__btn--secondary {
      border: 1px solid ${SECONDARY_BTN_BORDER};
      background: ${SECONDARY_BTN_BG};
      color: ${SECONDARY_BTN_TEXT};
      -webkit-backdrop-filter: blur(10px);
      backdrop-filter: blur(10px);
    }
    .${c}__btn--secondary:hover { background: ${SECONDARY_BTN_BG_HOVER}; }
    .${c}__btn:focus-visible, .${c}__close:focus-visible {
      outline: 2px solid rgba(165, 130, 46, 0.7);
      outline-offset: 2px;
    }
    .${c}:lang(en), .${c} :lang(en), .${c}:lang(zh), .${c} :lang(zh) {
      overflow-wrap: break-word;
    }
    .${c} :lang(en).${c}__item-text, .${c} :lang(zh).${c}__item-text {
      overflow-wrap: anywhere;
    }
    .${c}:lang(ja), .${c} :lang(ja) {
      word-break: auto-phrase;
      overflow-wrap: normal;
      line-break: strict;
    }
    .${c}:lang(ja) .${c}__phrase {
      display: inline-block;
      max-width: 100%;
      vertical-align: baseline;
      word-break: keep-all;
      overflow-wrap: anywhere;
      line-break: strict;
    }
  `;
}

export class ReflectionCollectionPanelUI {
  /**
   * @param {HTMLElement} [host]
   * @param {{
   *   locale?: string,
   *   readMoments?: (() => unknown) | { read: () => unknown },
   *   onDelete?: (id: string, entry: object) => unknown,
   *   onClose?: (info: { reason: string }) => unknown,
   *   crisisCheck?: (opts: { text: string, locale: string }) => boolean,
   *   doc?: Document
   * }} [opts]
   */
  constructor(host, opts = {}) {
    this.host = host || null;
    this.opts = opts || {};
    this.root = null;
    this.panel = null;
    this._body = null;
    this._status = null;
    this._popEscape = null;
    this._embedded = false;
    this._locale = 'en';
    this._seq = 0;
    this.result = { entries: [], empty: true, rejected: 0, corrupt: false };
  }

  get isShowing() {
    return Boolean(this.root);
  }

  _doc() {
    return this.opts.doc || (typeof document !== 'undefined' ? document : null);
  }

  /** Overlay panel. Resolves after the injected reader has been read. */
  open(source) {
    return this._render(false, source);
  }

  /** Inline panel (no backdrop, no Esc layer). */
  mountEmbedded(source) {
    return this._render(true, source);
  }

  async _read(source) {
    const reader = source !== undefined ? source : this.opts.readMoments;
    try {
      if (typeof reader === 'function') return { ok: true, data: await reader() };
      if (reader && typeof reader === 'object' && typeof reader.read === 'function') {
        return { ok: true, data: await reader.read() };
      }
      if (source !== undefined && (Array.isArray(source) || isRecord(source) || typeof source === 'string')) {
        return { ok: true, data: source };
      }
      return { ok: false };
    } catch {
      return { ok: false };
    }
  }

  async _render(embedded, source) {
    const doc = this._doc();
    if (!doc) return { ok: false, reason: 'no_document' };
    if (this.root) this.close('reopen');
    const seq = ++this._seq;
    this._embedded = embedded;
    this._locale = normalizeReflectionCollectionLocale(this.opts.locale);

    if (!doc.getElementById(REFLECTION_COLLECTION_STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = REFLECTION_COLLECTION_STYLE_ID;
      style.textContent = reflectionCollectionCss();
      (doc.head || doc.body).appendChild(style);
    }

    const c = REFLECTION_COLLECTION_ROOT_CLASS;
    const locale = this._locale;
    const root = doc.createElement('div');
    root.className = embedded ? `${c} ${c}--embedded` : c;
    root.setAttribute('data-reflection-collection', embedded ? 'embedded' : 'overlay');
    root.setAttribute('lang', locale);

    const panel = doc.createElement('div');
    panel.className = `${c}__panel`;
    panel.setAttribute('role', embedded ? 'region' : 'dialog');
    if (!embedded) panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', reflectionCollectionText('REFLECTION_COLLECTION_PANEL_DIALOG_ARIA', locale));

    if (!embedded) {
      const closeBtn = doc.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = `${c}__close`;
      closeBtn.setAttribute('aria-label', reflectionCollectionText('REFLECTION_COLLECTION_PANEL_CLOSE_ARIA', locale));
      closeBtn.textContent = '×';
      closeBtn.addEventListener('click', () => this.close('close'));
      panel.appendChild(closeBtn);
    }

    const title = doc.createElement('h2');
    title.className = `${c}__title`;
    title.setAttribute('data-role', 'title');
    writePanelText(title, reflectionCollectionText('REFLECTION_COLLECTION_PANEL_TITLE', locale), locale);
    panel.appendChild(title);

    const privacy = doc.createElement('p');
    privacy.className = `${c}__privacy`;
    privacy.setAttribute('data-role', 'privacy');
    writePanelText(privacy, reflectionCollectionText('REFLECTION_COLLECTION_PANEL_PRIVACY', locale), locale);
    panel.appendChild(privacy);

    this.root = root;
    this.panel = panel;

    const read = await this._read(source);
    if (seq !== this._seq || this.root !== root) return { ok: false, reason: 'superseded' };
    this.result = read.ok
      ? filterReflectionCollectionEntries(read.data, { locale, crisisCheck: this.opts.crisisCheck })
      : { entries: [], empty: true, rejected: 0, corrupt: true };

    this._buildBody(doc);

    const status = doc.createElement('p');
    status.className = `${c}__status`;
    status.setAttribute('data-role', 'status');
    status.setAttribute('aria-live', 'polite');
    panel.appendChild(status);
    this._status = status;

    const closing = doc.createElement('p');
    closing.className = `${c}__closing`;
    closing.setAttribute('data-role', 'closing');
    writePanelText(closing, reflectionCollectionText('REFLECTION_COLLECTION_PANEL_CLOSING', locale), locale);
    panel.appendChild(closing);

    if (!embedded) {
      const footer = doc.createElement('div');
      footer.className = `${c}__footer`;
      const done = doc.createElement('button');
      done.type = 'button';
      done.className = `${c}__btn ${c}__btn--secondary`;
      done.setAttribute('data-action', 'close');
      done.textContent = reflectionCollectionText('REFLECTION_COLLECTION_PANEL_CLOSE', locale);
      done.addEventListener('click', () => this.close('close'));
      footer.appendChild(done);
      panel.appendChild(footer);
      root.addEventListener('click', (event) => {
        if (event && event.target === root) this.close('backdrop');
      });
    }

    root.appendChild(panel);
    (this.host || doc.body).appendChild(root);

    if (!embedded) {
      ensureOverlayEscapeListener();
      this._popEscape = pushOverlayEscapeLayer({
        id: REFLECTION_COLLECTION_ESCAPE_ID,
        dismiss: () => this.close('escape')
      });
    }
    return {
      ok: true,
      empty: this.result.empty,
      shown: this.result.entries.length,
      rejected: this.result.rejected,
      corrupt: this.result.corrupt
    };
  }

  _buildBody(doc) {
    const c = REFLECTION_COLLECTION_ROOT_CLASS;
    const locale = this._locale;
    if (this._body && this._body.parentNode) this._body.parentNode.removeChild(this._body);
    const body = doc.createElement('div');
    body.className = `${c}__body`;
    body.setAttribute('data-role', 'body');

    if (this.result.empty) {
      const empty = doc.createElement('p');
      empty.className = `${c}__empty`;
      empty.setAttribute('data-role', 'empty');
      writePanelText(empty, reflectionCollectionText('REFLECTION_COLLECTION_PANEL_EMPTY', locale), locale);
      body.appendChild(empty);
    } else {
      const list = doc.createElement('ul');
      list.className = `${c}__list`;
      list.setAttribute('data-role', 'list');
      for (const entry of this.result.entries) {
        const li = doc.createElement('li');
        li.className = `${c}__item`;
        li.setAttribute('data-id', entry.id);
        li.setAttribute('data-kind', entry.kind);

        const meta = doc.createElement('p');
        meta.className = `${c}__meta`;
        const label = doc.createElement('span');
        label.setAttribute('data-role', 'kind');
        label.textContent = reflectionCollectionText(
          entry.kind === 'note' ? 'REFLECTION_COLLECTION_PANEL_NOTE_LABEL' : 'REFLECTION_COLLECTION_PANEL_MOMENT_LABEL',
          locale
        );
        meta.appendChild(label);
        const dateText = formatDate(entry.at, locale);
        if (dateText) {
          const date = doc.createElement('span');
          date.setAttribute('data-role', 'date');
          date.textContent = dateText;
          meta.appendChild(date);
        }
        li.appendChild(meta);

        const text = doc.createElement('p');
        text.className = `${c}__item-text`;
        text.setAttribute('data-role', 'text');
        writePanelText(text, entry.text, locale);
        li.appendChild(text);

        if (typeof this.opts.onDelete === 'function') {
          const actions = doc.createElement('div');
          actions.className = `${c}__item-actions`;
          const del = doc.createElement('button');
          del.type = 'button';
          del.className = `${c}__btn ${c}__btn--secondary`;
          del.setAttribute('data-action', 'delete');
          del.setAttribute('data-id', entry.id);
          del.setAttribute('aria-label', reflectionCollectionText('REFLECTION_COLLECTION_PANEL_DELETE_ARIA', locale));
          del.textContent = reflectionCollectionText('REFLECTION_COLLECTION_PANEL_DELETE', locale);
          del.addEventListener('click', () => { void this.deleteEntry(entry.id); });
          actions.appendChild(del);
          li.appendChild(actions);
        }
        list.appendChild(li);
      }
      body.appendChild(list);
    }

    // Body sits before status / closing / footer.
    const anchor = this._status || Array.from(this.panel.children).find((ch) => ch.className === `${c}__closing`) || null;
    if (anchor && typeof this.panel.insertBefore === 'function') this.panel.insertBefore(body, anchor);
    else this.panel.appendChild(body);
    this._body = body;
  }

  /**
   * Hand a delete to the caller. The component never writes storage.
   * @returns {Promise<{ ok: boolean, reason?: string }>}
   */
  async deleteEntry(id) {
    const entry = this.result.entries.find((e) => e.id === String(id));
    if (!entry) return { ok: false, reason: 'not_found' };
    if (typeof this.opts.onDelete !== 'function') return { ok: false, reason: 'no_handler' };
    let outcome;
    try {
      outcome = await this.opts.onDelete(entry.id, { ...entry });
    } catch {
      outcome = false;
    }
    if (outcome === false) {
      if (this._status) {
        writePanelText(this._status, reflectionCollectionText('REFLECTION_COLLECTION_PANEL_DELETE_FAILED', this._locale), this._locale);
      }
      return { ok: false, reason: 'declined_by_caller' };
    }
    this.result = {
      ...this.result,
      entries: this.result.entries.filter((e) => e.id !== entry.id)
    };
    this.result.empty = this.result.entries.length === 0;
    const doc = this._doc();
    if (doc && this.panel) this._buildBody(doc);
    if (this._status) this._status.textContent = '';
    return { ok: true };
  }

  close(reason = 'close') {
    this._seq += 1;
    if (this._popEscape) {
      this._popEscape();
      this._popEscape = null;
    }
    if (this.root) {
      if (typeof this.root.remove === 'function') this.root.remove();
      else if (this.root.parentNode) this.root.parentNode.removeChild(this.root);
      this.root = null;
    }
    this.panel = null;
    this._body = null;
    this._status = null;
    if (typeof this.opts.onClose === 'function') {
      try {
        this.opts.onClose({ reason });
      } catch {
        /* ignore */
      }
    }
  }

  dispose() {
    this.close('dispose');
  }
}
