/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K2a — "A Little Something I've Noticed About You" periodic look-back card.
 *
 * Standalone component for T155-K2b to fold into the T136 weekly / monthly
 * look-back and the T145-K2 growth view. It can open as an overlay card or be
 * embedded inline (mountEmbedded).
 *
 * Admission (fail-closed), see filterReflectionLookbackEntries:
 *   - moments: only Reflection Moments the user saved on purpose
 *     (userSaved !== false, non-empty text, not crisis);
 *   - observations: only when pattern noticing was explicitly opted in
 *     (optInEnabled === true / optIn === true, on the entry or on the input)
 *     AND the user confirmed it (confirmed === true or status === 'confirmed',
 *     with no contradicting flag), non-empty text, not crisis;
 *   - any crisis hit, thrown check or non-boolean check result → excluded;
 *   - nothing admissible → gentle empty state, nothing is invented.
 *
 * User sovereignty: onConfirm(id) / onCorrect(id, correctedText) /
 * onDecline(id) / onDelete(id). A correction is crisis-checked (fail-closed)
 * before onCorrect is called. Decline / delete remove the entry from the card.
 *
 * The closing line is fixed:
 * "You don't have to become someone else. Just notice how far you've come."
 *
 * Esc joins core/overlayEscapeStack (overlay mode); layer Z.SUPPORT_MODAL;
 * backdrop position: absolute; inset: 0. Open-state getter is isShowing.
 */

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
  checkReflectionMomentsCrisis,
  normalizeReflectionMomentsUiLocale,
  reflectionMomentsUiText
} from './ReflectionMomentSaveCardUI.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';

export const REFLECTION_LOOKBACK_ROOT_CLASS = 'reflection-periodic-lookback';
export const REFLECTION_LOOKBACK_STYLE_ID = 'reflection-periodic-lookback-styles';
export const REFLECTION_LOOKBACK_ESCAPE_ID = 'reflection-periodic-lookback';
export const REFLECTION_LOOKBACK_Z = Z.SUPPORT_MODAL;

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function momentText(m) {
  return cleanText(m.text) || cleanText(m.momentText) || cleanText(m.quote);
}

function observationText(o) {
  return cleanText(o.observationText) || cleanText(o.text);
}

function entryId(e, fallback) {
  if (e.id != null && String(e.id).trim() !== '') return String(e.id);
  return fallback;
}

function optedIn(o, input) {
  if (o.optInEnabled === false || o.optIn === false) return false;
  if (o.optInEnabled === true || o.optIn === true) return true;
  if (o.optInEnabled !== undefined || o.optIn !== undefined) return false;
  return input.optInEnabled === true || input.optIn === true;
}

function confirmed(o) {
  if (o.confirmed === false) return false;
  if (o.status !== undefined && o.status !== 'confirmed') return false;
  return o.confirmed === true || o.status === 'confirmed';
}

function evidenceTexts(o) {
  if (!Array.isArray(o.evidence)) return [];
  return o.evidence
    .map((q) => (typeof q === 'string' ? cleanText(q) : q && typeof q === 'object' ? cleanText(q.text) : ''))
    .filter(Boolean);
}

/**
 * Strict admission filter. Pure; never mutates the input.
 * @param {{ moments?: object[], observations?: object[], optInEnabled?: boolean, optIn?: boolean, locale?: string }} input
 * @param {{ crisisCheck?: (opts: object) => boolean }} [opts]
 * @returns {{ moments: object[], observations: object[], empty: boolean, rejected: { moments: number, observations: number } }}
 */
export function filterReflectionLookbackEntries(input = {}, opts = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const locale = normalizeReflectionMomentsUiLocale(src.locale);
  const safe = (text) => checkReflectionMomentsCrisis(text, locale, opts.crisisCheck) === 'clear';

  const moments = [];
  let rejectedMoments = 0;
  for (const [i, m] of (Array.isArray(src.moments) ? src.moments : []).entries()) {
    if (!m || typeof m !== 'object') { rejectedMoments += 1; continue; }
    const text = momentText(m);
    if (m.userSaved === false || !text || !safe(text)) { rejectedMoments += 1; continue; }
    const row = { id: entryId(m, `moment-${i + 1}`), kind: 'moment', text };
    if (typeof m.savedAt === 'string' && m.savedAt) row.at = m.savedAt;
    else if (typeof m.at === 'string' && m.at) row.at = m.at;
    if (typeof m.capabilityId === 'string' && m.capabilityId) row.capabilityId = m.capabilityId;
    moments.push(row);
  }

  const observations = [];
  let rejectedObservations = 0;
  for (const [i, o] of (Array.isArray(src.observations) ? src.observations : []).entries()) {
    if (!o || typeof o !== 'object') { rejectedObservations += 1; continue; }
    const text = observationText(o);
    if (!optedIn(o, src) || !confirmed(o) || !text || !safe(text)) { rejectedObservations += 1; continue; }
    if (evidenceTexts(o).some((t) => !safe(t))) { rejectedObservations += 1; continue; }
    const row = { id: entryId(o, `observation-${i + 1}`), kind: 'observation', text, evidence: evidenceTexts(o) };
    if (typeof o.capabilityId === 'string' && o.capabilityId) row.capabilityId = o.capabilityId;
    if (o.corrected === true) row.corrected = true;
    observations.push(row);
  }

  return {
    moments,
    observations,
    empty: moments.length === 0 && observations.length === 0,
    rejected: { moments: rejectedMoments, observations: rejectedObservations }
  };
}

export function reflectionLookbackCss() {
  const c = REFLECTION_LOOKBACK_ROOT_CLASS;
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
      width: min(480px, 100%);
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
    .${c}__period { margin: 0 28px 4px 0; font-size: 12px; letter-spacing: 0.04em; color: #8a6f4d; }
    .${c}__title { margin: 0 28px 14px 0; font-size: 17px; font-weight: 600; line-height: 1.4; }
    .${c}__section-label { margin: 12px 0 6px; font-size: 12px; color: #8a6f4d; }
    .${c}__list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 10px; }
    .${c}__item {
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(255, 252, 245, 0.7);
      border: 1px solid rgba(139, 115, 85, 0.14);
    }
    .${c}__item-text { margin: 0; line-height: 1.55; font-size: 14px; }
    .${c}__evidence { margin: 6px 0 0; padding: 0 0 0 12px; list-style: none; border-left: 2px solid rgba(165, 130, 46, 0.28); }
    .${c}__evidence li { font-size: 13px; line-height: 1.5; opacity: 0.82; font-style: italic; }
    .${c}__item-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; justify-content: flex-end; }
    .${c}__correct { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
    .${c}__correct[hidden] { display: none; }
    .${c}__input {
      box-sizing: border-box;
      width: 100%;
      min-height: 64px;
      resize: vertical;
      padding: 9px 12px;
      border-radius: 12px;
      border: 1px solid rgba(139, 115, 85, 0.28);
      background: rgba(255, 252, 245, 0.85);
      color: inherit;
      font: inherit;
      font-size: 14px;
    }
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
    .${c}__btn:focus-visible, .${c}__close:focus-visible, .${c}__input:focus-visible {
      outline: 2px solid rgba(165, 130, 46, 0.7);
      outline-offset: 2px;
    }
    .${c}:lang(ja), .${c} :lang(ja) {
      word-break: auto-phrase;
      overflow-wrap: anywhere;
      line-break: strict;
    }

      /* SC-10: Speak-to-type mic uses the warm-paper frosted secondary look. */
      .voice-input-chrome__speak,
      .voice-input-chrome__stop {
        background: rgba(255, 252, 245, 0.78);
        color: #2c1f14;
        border-color: rgba(139, 115, 85, 0.28);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
  `;
}

export class ReflectionPeriodicLookbackUI {
  /**
   * @param {HTMLElement} [host]
   * @param {{ locale?: string, onConfirm?: (id: string) => unknown, onCorrect?: (id: string, correctedText: string) => unknown, onDecline?: (id: string) => unknown, onDelete?: (id: string) => unknown, onClose?: (info: { reason: string }) => unknown, crisisCheck?: (opts: object) => boolean, doc?: Document }} [opts]
   */
  constructor(host, opts = {}) {
    this.host = host || null;
    this.opts = opts || {};
    this.root = null;
    this.panel = null;
    this.status = null;
    this._popEscape = null;
    this._embedded = false;
    this._locale = 'en';
    /** @type {VoiceInputChrome[]} */
    this._correctVoiceInputChromes = [];
    this._data = null;
    this.entries = { moments: [], observations: [], empty: true, rejected: { moments: 0, observations: 0 } };
  }

  get isShowing() {
    return Boolean(this.root);
  }

  _doc() {
    return this.opts.doc || (typeof document !== 'undefined' ? document : null);
  }

  /** Overlay card. */
  open(data = {}) {
    return this._render(data, false);
  }

  /** Inline card for T155-K2b hosts (no backdrop, no Esc layer). */
  mountEmbedded(data = {}) {
    return this._render(data, true);
  }

  _render(data, embedded) {
    const doc = this._doc();
    if (!doc) return { ok: false, reason: 'no_document' };
    if (this.root) this.close('reopen');
    const src = data && typeof data === 'object' ? data : {};
    this._data = src;
    this._embedded = embedded;
    this._locale = normalizeReflectionMomentsUiLocale(this.opts.locale ?? src.locale);
    this.entries = filterReflectionLookbackEntries(
      { ...src, locale: this._locale },
      { crisisCheck: this.opts.crisisCheck }
    );

    if (!doc.getElementById(REFLECTION_LOOKBACK_STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = REFLECTION_LOOKBACK_STYLE_ID;
      style.textContent = reflectionLookbackCss();
      (doc.head || doc.body).appendChild(style);
    }

    const c = REFLECTION_LOOKBACK_ROOT_CLASS;
    const locale = this._locale;
    const root = doc.createElement('div');
    root.className = embedded ? `${c} ${c}--embedded` : c;
    root.setAttribute('data-reflection-lookback', embedded ? 'embedded' : 'overlay');
    root.setAttribute('lang', locale);

    const panel = doc.createElement('div');
    panel.className = `${c}__panel`;
    if (!embedded) {
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
    } else {
      panel.setAttribute('role', 'region');
    }
    panel.setAttribute('aria-label', reflectionMomentsUiText('REFLECTION_MOMENTS_UI_LOOKBACK_DIALOG_ARIA', locale));

    if (!embedded) {
      const closeBtn = doc.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = `${c}__close`;
      closeBtn.setAttribute('aria-label', reflectionMomentsUiText('REFLECTION_MOMENTS_UI_LOOKBACK_CLOSE_ARIA', locale));
      closeBtn.textContent = '×';
      closeBtn.addEventListener('click', () => this.close('close'));
      panel.appendChild(closeBtn);
    }

    if (typeof src.periodLabel === 'string' && src.periodLabel.trim()) {
      const period = doc.createElement('p');
      period.className = `${c}__period`;
      period.setAttribute('data-role', 'period');
      period.textContent = src.periodLabel.trim();
      panel.appendChild(period);
    }

    const title = doc.createElement('h2');
    title.className = `${c}__title`;
    title.textContent = reflectionMomentsUiText('REFLECTION_MOMENTS_UI_LOOKBACK_TITLE', locale);
    panel.appendChild(title);

    this.root = root;
    this.panel = panel;
    this._buildBody(doc, panel);

    const closing = doc.createElement('p');
    closing.className = `${c}__closing`;
    closing.setAttribute('data-role', 'closing');
    closing.textContent = reflectionMomentsUiText('REFLECTION_MOMENTS_UI_CLOSING', locale);
    panel.appendChild(closing);

    if (!embedded) {
      const footer = doc.createElement('div');
      footer.className = `${c}__footer`;
      const done = doc.createElement('button');
      done.type = 'button';
      done.className = `${c}__btn ${c}__btn--secondary`;
      done.setAttribute('data-action', 'close');
      done.textContent = reflectionMomentsUiText('REFLECTION_MOMENTS_UI_LOOKBACK_CLOSE', locale);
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
        id: REFLECTION_LOOKBACK_ESCAPE_ID,
        dismiss: () => this.close('escape')
      });
    }
    return {
      ok: true,
      empty: this.entries.empty,
      shownMoments: this.entries.moments.length,
      shownObservations: this.entries.observations.length,
      rejected: this.entries.rejected
    };
  }

  _btn(doc, kind, action, key, handler, id) {
    const c = REFLECTION_LOOKBACK_ROOT_CLASS;
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = `${c}__btn ${c}__btn--${kind}`;
    b.setAttribute('data-action', action);
    if (id != null) b.setAttribute('data-id', String(id));
    b.textContent = reflectionMomentsUiText(key, this._locale);
    b.addEventListener('click', handler);
    return b;
  }

  _buildBody(doc, panel) {
    const c = REFLECTION_LOOKBACK_ROOT_CLASS;
    const locale = this._locale;
    this._destroyCorrectVoiceInputChromes();
    if (this._body && this._body.parentNode) this._body.parentNode.removeChild(this._body);
    const body = doc.createElement('div');
    body.className = `${c}__body`;
    body.setAttribute('data-role', 'body');

    if (this.entries.empty) {
      const empty = doc.createElement('p');
      empty.className = `${c}__empty`;
      empty.setAttribute('data-role', 'empty');
      empty.textContent = reflectionMomentsUiText('REFLECTION_MOMENTS_UI_LOOKBACK_EMPTY', locale);
      body.appendChild(empty);
    }

    const section = (labelKey, rows, kind) => {
      if (!rows.length) return;
      const label = doc.createElement('p');
      label.className = `${c}__section-label`;
      label.textContent = reflectionMomentsUiText(labelKey, locale);
      body.appendChild(label);
      const list = doc.createElement('ul');
      list.className = `${c}__list`;
      list.setAttribute('data-list', kind);
      for (const row of rows) list.appendChild(this._item(doc, row));
      body.appendChild(list);
    };
    section('REFLECTION_MOMENTS_UI_LOOKBACK_MOMENTS_LABEL', this.entries.moments, 'moments');
    section('REFLECTION_MOMENTS_UI_LOOKBACK_OBSERVATIONS_LABEL', this.entries.observations, 'observations');

    const status = doc.createElement('p');
    status.className = `${c}__status`;
    status.setAttribute('data-role', 'status');
    status.setAttribute('role', 'status');
    body.appendChild(status);
    this.status = status;

    const closing = panel.querySelector?.(`.${c}__closing`);
    if (closing) panel.insertBefore?.(body, closing);
    else panel.appendChild(body);
    if (closing && !panel.insertBefore) {
      // minimal DOMs without insertBefore: keep order by re-appending closing
      panel.removeChild?.(closing);
      panel.appendChild(closing);
    }
    this._body = body;
  }

  _item(doc, row) {
    const c = REFLECTION_LOOKBACK_ROOT_CLASS;
    const li = doc.createElement('li');
    li.className = `${c}__item`;
    li.setAttribute('data-kind', row.kind);
    li.setAttribute('data-id', row.id);

    const p = doc.createElement('p');
    p.className = `${c}__item-text`;
    p.setAttribute('data-role', 'text');
    p.textContent = row.kind === 'moment' ? `“${row.text}”` : row.text;
    li.appendChild(p);

    if (row.kind === 'observation' && row.evidence.length) {
      const ev = doc.createElement('ul');
      ev.className = `${c}__evidence`;
      ev.setAttribute('data-role', 'evidence');
      for (const t of row.evidence) {
        const e = doc.createElement('li');
        e.textContent = `“${t}”`;
        ev.appendChild(e);
      }
      li.appendChild(ev);
    }

    const actions = doc.createElement('div');
    actions.className = `${c}__item-actions`;
    if (row.kind === 'observation') {
      actions.appendChild(this._btn(doc, 'secondary', 'decline', 'REFLECTION_MOMENTS_UI_DECLINE', () => this.decline(row.id), row.id));
      actions.appendChild(this._btn(doc, 'secondary', 'correct', 'REFLECTION_MOMENTS_UI_CORRECT', () => this.beginCorrect(row.id), row.id));
      actions.appendChild(this._btn(doc, 'primary', 'confirm', 'REFLECTION_MOMENTS_UI_CONFIRM', () => this.confirm(row.id), row.id));
    }
    actions.appendChild(this._btn(doc, 'secondary', 'delete', 'REFLECTION_MOMENTS_UI_DELETE', () => this.delete(row.id), row.id));
    li.appendChild(actions);

    if (row.kind === 'observation') {
      const box = doc.createElement('div');
      box.className = `${c}__correct`;
      box.setAttribute('data-role', 'correct-box');
      box.hidden = true;
      const input = doc.createElement('textarea');
      input.className = `${c}__input`;
      input.setAttribute('data-field', 'correct-text');
      input.value = row.text;
      const row2 = doc.createElement('div');
      row2.className = `${c}__item-actions`;
      row2.appendChild(this._btn(doc, 'secondary', 'correct-cancel', 'REFLECTION_MOMENTS_UI_CORRECT_CANCEL', () => { box.hidden = true; }, row.id));
      row2.appendChild(this._btn(doc, 'primary', 'correct-save', 'REFLECTION_MOMENTS_UI_CORRECT_SAVE', () => this.correct(row.id, input.value), row.id));
      box.appendChild(input);
      // SC-10: Speak-to-type mic under the correction box (prefilled, so append).
      try {
        this._correctVoiceInputChromes.push(
          new VoiceInputChrome({
            textarea: input,
            mountParent: box,
            mountBefore: row2,
            testIdPrefix: 'reflection-lookback-correct-voice-input',
            clearOnSpeak: false
          })
        );
      } catch {
        /* mic is progressive enhancement */
      }
      box.appendChild(row2);
      li.appendChild(box);
    }
    return li;
  }

  _find(id) {
    const key = String(id);
    const o = this.entries.observations.find((r) => r.id === key);
    if (o) return o;
    return this.entries.moments.find((r) => r.id === key) || null;
  }

  _itemEl(id) {
    if (!this.root) return null;
    return this.root.querySelector(`[data-id="${String(id)}"]`);
  }

  _notify(name, ...args) {
    const fn = this.opts[name];
    if (typeof fn !== 'function') return undefined;
    try {
      return fn(...args);
    } catch {
      return undefined;
    }
  }

  _rerenderBody() {
    const doc = this._doc();
    if (!doc || !this.panel) return;
    this.entries.empty = this.entries.moments.length === 0 && this.entries.observations.length === 0;
    this._buildBody(doc, this.panel);
  }

  confirm(id) {
    const row = this._find(id);
    if (!row || row.kind !== 'observation') return { ok: false, reason: 'not_found' };
    this._notify('onConfirm', row.id);
    return { ok: true, id: row.id };
  }

  beginCorrect(id) {
    const li = this._itemEl(id);
    const box = li && li.querySelector('[data-role="correct-box"]');
    if (!box) return { ok: false, reason: 'not_found' };
    box.hidden = false;
    const input = box.querySelector('[data-field="correct-text"]');
    input?.focus?.({ preventScroll: true });
    return { ok: true };
  }

  /** Correction: crisis-checked fail-closed before onCorrect. */
  correct(id, correctedText) {
    const row = this._find(id);
    if (!row || row.kind !== 'observation') return { ok: false, reason: 'not_found' };
    const text = cleanText(correctedText);
    if (!text) return { ok: false, reason: 'empty_text' };
    const verdict = checkReflectionMomentsCrisis(text, this._locale, this.opts.crisisCheck);
    if (verdict !== 'clear') {
      if (this.status) this.status.textContent = reflectionMomentsUiText('REFLECTION_MOMENTS_UI_CANNOT_CORRECT', this._locale);
      return { ok: false, reason: verdict === 'hit' ? 'crisis_blocked' : 'crisis_check_error' };
    }
    row.text = text;
    row.corrected = true;
    this._notify('onCorrect', row.id, text);
    this._rerenderBody();
    return { ok: true, id: row.id, text };
  }

  _remove(id) {
    const key = String(id);
    const before = this.entries.observations.length + this.entries.moments.length;
    this.entries.observations = this.entries.observations.filter((r) => r.id !== key);
    this.entries.moments = this.entries.moments.filter((r) => r.id !== key);
    return before !== this.entries.observations.length + this.entries.moments.length;
  }

  decline(id) {
    const row = this._find(id);
    if (!row || row.kind !== 'observation') return { ok: false, reason: 'not_found' };
    this._remove(row.id);
    this._notify('onDecline', row.id);
    this._rerenderBody();
    return { ok: true, id: row.id };
  }

  delete(id) {
    const row = this._find(id);
    if (!row) return { ok: false, reason: 'not_found' };
    this._remove(row.id);
    this._notify('onDelete', row.id, row.kind);
    this._rerenderBody();
    return { ok: true, id: row.id, kind: row.kind };
  }

  _destroyCorrectVoiceInputChromes() {
    for (const chrome of this._correctVoiceInputChromes || []) {
      try {
        chrome.destroy();
      } catch {
        /* already torn down */
      }
    }
    this._correctVoiceInputChromes = [];
  }

  close(reason = 'close') {
    this._destroyCorrectVoiceInputChromes();
    if (this._popEscape) {
      this._popEscape();
      this._popEscape = null;
    }
    if (this.root) {
      this.root.remove?.();
      if (!this.root.remove && this.root.parentNode) this.root.parentNode.removeChild(this.root);
      this.root = null;
    }
    this.panel = null;
    this._body = null;
    this.status = null;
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
