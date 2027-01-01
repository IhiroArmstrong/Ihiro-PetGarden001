/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K2a — "Your Reflection Moments" in-conversation save prompt card.
 *
 * A light question shown when a conversation holds a meaningful
 * self-discovery: "Would you like to save this as a reflection moment?"
 * The user's own words are shown in an editable field; the user may keep
 * them or rewrite them before saving.
 *
 * Write boundary: nothing is saved on open, render, edit, Esc, backdrop,
 * close button or "Not now". Only an explicit click on "Save" (with
 * non-empty, non-crisis text) calls onSaveMoment. "Create Wisdom Card"
 * calls onOpenWisdomCard (T153) only when that callback is provided and the
 * text is valid and non-crisis; it never saves a moment by itself.
 *
 * Fail-closed: the initial text and the edited text are both checked with
 * isInnerMirrorCrisis. A hit, a thrown error or a non-boolean result blocks:
 * before opening → the card refuses to open and renders no DOM; on save /
 * wisdom card → the callback is not called and a gentle note is shown.
 *
 * Esc joins core/overlayEscapeStack; layer Z.SUPPORT_MODAL; backdrop is
 * position: absolute; inset: 0 (absolutely positioned within its host, Z_INDEX.md untouched).
 * Open-state getter is isShowing.
 * Copy comes straight from locales/slices/reflection-moments-ui.json, so it
 * does not depend on localeSliceModules.js.
 */

import slice from '../locales/slices/reflection-moments-ui.json' with { type: 'json' };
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
import { isInnerMirrorCrisis } from '../core/innerMirror/innerMirrorCrisis.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';

export const REFLECTION_MOMENT_SAVE_CARD_ROOT_CLASS = 'reflection-moment-save-card';
export const REFLECTION_MOMENT_SAVE_CARD_STYLE_ID = 'reflection-moment-save-card-styles';
export const REFLECTION_MOMENT_SAVE_CARD_ESCAPE_ID = 'reflection-moment-save-card';
export const REFLECTION_MOMENT_SAVE_CARD_Z = Z.SUPPORT_MODAL;
export const REFLECTION_MOMENT_TEXT_MAX_CHARS = 600;

export function normalizeReflectionMomentsUiLocale(locale) {
  const l = String(locale || 'en').toLowerCase();
  if (l.startsWith('ja')) return 'ja';
  if (l.startsWith('zh')) return 'zh';
  return 'en';
}

/** Slice lookup: locale → en → key. */
export function reflectionMomentsUiText(key, locale = 'en') {
  const loc = normalizeReflectionMomentsUiLocale(locale);
  const bag = slice && slice[loc];
  if (bag && typeof bag[key] === 'string' && bag[key]) return bag[key];
  if (slice && slice.en && typeof slice.en[key] === 'string' && slice.en[key]) return slice.en[key];
  return key;
}

/**
 * Fail-closed crisis check reusing isInnerMirrorCrisis.
 * @returns {'clear' | 'hit' | 'error'}
 */
export function checkReflectionMomentsCrisis(text, locale = 'en', checker = isInnerMirrorCrisis) {
  const fn = typeof checker === 'function' ? checker : isInnerMirrorCrisis;
  let result;
  try {
    result = fn({ text: String(text ?? ''), locale: normalizeReflectionMomentsUiLocale(locale) });
  } catch {
    return 'error';
  }
  if (result === true) return 'hit';
  if (result === false) return 'clear';
  return 'error';
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Validate the text a card would open with.
 * @returns {{ ok: true, text: string, locale: string } | { ok: false, reason: string }}
 */
export function validateReflectionMomentForSaveCard(input, locale = 'en') {
  const raw = typeof input === 'string' ? { text: input } : input;
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'invalid_input' };
  const text = cleanText(raw.text);
  if (!text) return { ok: false, reason: 'empty_text' };
  const loc = normalizeReflectionMomentsUiLocale(raw.locale ?? locale);
  const verdict = checkReflectionMomentsCrisis(text, loc, raw.crisisCheck);
  if (verdict === 'error') return { ok: false, reason: 'crisis_check_error' };
  if (verdict === 'hit') return { ok: false, reason: 'crisis_blocked' };
  return { ok: true, text, locale: loc };
}

export function reflectionMomentSaveCardCss() {
  const c = REFLECTION_MOMENT_SAVE_CARD_ROOT_CLASS;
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
    .${c}__panel {
      position: relative;
      box-sizing: border-box;
      width: min(440px, 100%);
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
    .${c}__eyebrow {
      margin: 0 28px 4px 0;
      font-size: 12px;
      letter-spacing: 0.04em;
      color: #8a6f4d;
    }
    .${c}__title {
      margin: 0 28px 14px 0;
      font-size: 17px;
      font-weight: 600;
      line-height: 1.4;
    }
    .${c}__label {
      display: block;
      font-size: 12px;
      color: #8a6f4d;
      margin-bottom: 4px;
    }
    .${c}__input {
      box-sizing: border-box;
      width: 100%;
      min-height: 84px;
      resize: vertical;
      padding: 10px 12px;
      border-radius: 12px;
      border: 1px solid rgba(139, 115, 85, 0.28);
      background: rgba(255, 252, 245, 0.85);
      color: inherit;
      font: inherit;
      font-size: 14px;
      line-height: 1.55;
    }
    .${c}__hint { margin: 6px 0 0; font-size: 12px; opacity: 0.72; }
    .${c}__status { min-height: 1.2em; margin: 8px 0 10px; font-size: 13px; opacity: 0.86; }
    .${c}__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      justify-content: flex-end;
    }
    .${c}__btn {
      appearance: none;
      border-radius: 999px;
      padding: 9px 18px;
      font: inherit;
      font-size: 14px;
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
    .${c}--inline {
      position: relative;
      inset: auto;
      z-index: auto;
      display: block;
      padding: 0;
      background: transparent;
    }
    .${c}--inline .${c}__panel {
      width: 100%;
      padding: 16px;
      border-radius: 14px;
      box-shadow: none;
    }
    .${c}--inline .${c}__title { font-size: 15px; margin-bottom: 10px; }
    .${c}--inline .${c}__actions { justify-content: flex-start; gap: 8px; }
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

export class ReflectionMomentSaveCardUI {
  /**
   * @param {HTMLElement} [host] container (defaults to document.body)
   * @param {{ locale?: string, onSaveMoment?: (payload: object) => unknown, onOpenWisdomCard?: (payload: object) => unknown, onSkip?: (info: { reason: string }) => unknown, onClose?: (info: { reason: string }) => unknown, now?: string | (() => string), crisisCheck?: (opts: object) => boolean, doc?: Document }} [opts]
   */
  constructor(host, opts = {}) {
    this.host = host || null;
    this.opts = opts || {};
    this.root = null;
    this.input = null;
    this.status = null;
    this._popEscape = null;
    this._original = '';
    this._capabilityId = undefined;
    this._locale = 'en';
    this._settled = false;
    this.lastSaveResult = null;
  }

  get isShowing() {
    return Boolean(this.root);
  }

  _doc() {
    return this.opts.doc || (typeof document !== 'undefined' ? document : null);
  }

  _now() {
    const n = this.opts.now;
    if (typeof n === 'function') return String(n());
    if (typeof n === 'string' && n) return n;
    return new Date().toISOString();
  }

  /**
   * @param {{ text: string, capabilityId?: string, locale?: string } | string} input
   * @returns {{ ok: boolean, reason?: string }}
   */
  open(input) {
    const raw = typeof input === 'string' ? { text: input } : input || {};
    const verdict = validateReflectionMomentForSaveCard(
      { ...raw, crisisCheck: this.opts.crisisCheck },
      this.opts.locale
    );
    if (!verdict.ok) return { ok: false, reason: verdict.reason };
    const doc = this._doc();
    if (!doc) return { ok: false, reason: 'no_document' };
    if (this.root) this.close('reopen');

    const locale = this.opts.locale ? normalizeReflectionMomentsUiLocale(this.opts.locale) : verdict.locale;
    const c = REFLECTION_MOMENT_SAVE_CARD_ROOT_CLASS;
    this._locale = locale;
    this._original = verdict.text;
    this._capabilityId = typeof raw.capabilityId === 'string' && raw.capabilityId ? raw.capabilityId : undefined;
    this._settled = false;
    this.lastSaveResult = null;

    if (!doc.getElementById(REFLECTION_MOMENT_SAVE_CARD_STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = REFLECTION_MOMENT_SAVE_CARD_STYLE_ID;
      style.textContent = reflectionMomentSaveCardCss();
      (doc.head || doc.body).appendChild(style);
    }

    const root = doc.createElement('div');
    root.className = c;
    root.setAttribute('data-reflection-moment-save', 'card');
    root.setAttribute('lang', locale);

    const panel = doc.createElement('div');
    panel.className = `${c}__panel`;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', reflectionMomentsUiText('REFLECTION_MOMENTS_UI_DIALOG_ARIA', locale));

    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = `${c}__close`;
    closeBtn.setAttribute('aria-label', reflectionMomentsUiText('REFLECTION_MOMENTS_UI_CLOSE_ARIA', locale));
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => this.skip('close'));

    const eyebrow = doc.createElement('p');
    eyebrow.className = `${c}__eyebrow`;
    eyebrow.textContent = reflectionMomentsUiText('REFLECTION_MOMENTS_UI_SAVE_TITLE', locale);

    const title = doc.createElement('h2');
    title.className = `${c}__title`;
    title.textContent = reflectionMomentsUiText('REFLECTION_MOMENTS_UI_SAVE_PROMPT', locale);

    const label = doc.createElement('label');
    label.className = `${c}__label`;
    label.textContent = reflectionMomentsUiText('REFLECTION_MOMENTS_UI_YOUR_WORDS_LABEL', locale);

    const field = doc.createElement('textarea');
    field.className = `${c}__input`;
    field.setAttribute('data-field', 'moment-text');
    field.setAttribute('maxlength', String(REFLECTION_MOMENT_TEXT_MAX_CHARS));
    field.value = verdict.text;

    const hint = doc.createElement('p');
    hint.className = `${c}__hint`;
    hint.textContent = reflectionMomentsUiText('REFLECTION_MOMENTS_UI_EDIT_HINT', locale);

    const status = doc.createElement('p');
    status.className = `${c}__status`;
    status.setAttribute('data-role', 'status');
    status.setAttribute('role', 'status');
    status.textContent = '';

    const actions = doc.createElement('div');
    actions.className = `${c}__actions`;
    const mkBtn = (kind, action, key, handler) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = `${c}__btn ${c}__btn--${kind}`;
      b.setAttribute('data-action', action);
      b.textContent = reflectionMomentsUiText(key, locale);
      b.addEventListener('click', handler);
      return b;
    };
    actions.appendChild(mkBtn('secondary', 'not-now', 'REFLECTION_MOMENTS_UI_NOT_NOW', () => this.skip('not_now')));
    if (!(this.opts.inline === true && typeof this.opts.onOpenWisdomCard !== 'function')) {
      actions.appendChild(
        mkBtn('secondary', 'wisdom-card', 'REFLECTION_MOMENTS_UI_WISDOM_CARD', () => this.openWisdomCard())
      );
    }
    const save = mkBtn('primary', 'save', 'REFLECTION_MOMENTS_UI_SAVE', () => this.save());
    actions.appendChild(save);

    panel.appendChild(closeBtn);
    panel.appendChild(eyebrow);
    panel.appendChild(title);
    panel.appendChild(label);
    panel.appendChild(field);
    // SC-10: Speak-to-type mic under the moment text. The box is prefilled with
    // the moment, so Speak keeps it and appends (clearOnSpeak: false).
    this._voiceInputChrome = null;
    try {
      this._voiceInputChrome = new VoiceInputChrome({
        textarea: field,
        mountParent: panel,
        mountBefore: hint,
        testIdPrefix: 'reflection-moment-save-voice-input',
        clearOnSpeak: false
      });
    } catch {
      this._voiceInputChrome = null;
    }
    panel.appendChild(hint);
    panel.appendChild(status);
    panel.appendChild(actions);
    root.appendChild(panel);
    root.addEventListener('click', (event) => {
      if (event && event.target === root) this.skip('backdrop');
    });

    if (this.opts.inline === true) {
      root.className += ' ' + c + '--inline';
      panel.setAttribute('role', 'group');
      panel.setAttribute('aria-modal', 'false');
      this._inlineCopy = { root, panel, closeBtn, eyebrow, title, label, hint, actions };
    }

    (this.host || doc.body).appendChild(root);
    this.root = root;
    this.input = field;
    this.status = status;

    ensureOverlayEscapeListener();
    this._popEscape = pushOverlayEscapeLayer({
      id: REFLECTION_MOMENT_SAVE_CARD_ESCAPE_ID,
      dismiss: () => this.skip('escape')
    });
    if (this.opts.inline !== true) field.focus?.({ preventScroll: true });
    return { ok: true };
  }

  /** Update an inline card in place, preserving any unsaved edits. */
  setInlineLocale(locale) {
    if (!this.root || this.opts.inline !== true || !this._inlineCopy) return;
    const loc = normalizeReflectionMomentsUiLocale(locale);
    this._locale = loc;
    const e = this._inlineCopy;
    const tx = (key) => reflectionMomentsUiText(key, loc);
    e.root.setAttribute('lang', loc);
    e.panel.setAttribute('aria-label', tx('REFLECTION_MOMENTS_UI_DIALOG_ARIA'));
    e.closeBtn.setAttribute('aria-label', tx('REFLECTION_MOMENTS_UI_CLOSE_ARIA'));
    e.eyebrow.textContent = tx('REFLECTION_MOMENTS_UI_SAVE_TITLE');
    e.title.textContent = tx('REFLECTION_MOMENTS_UI_SAVE_PROMPT');
    e.label.textContent = tx('REFLECTION_MOMENTS_UI_YOUR_WORDS_LABEL');
    e.hint.textContent = tx('REFLECTION_MOMENTS_UI_EDIT_HINT');
    const keys = {
      'not-now': 'REFLECTION_MOMENTS_UI_NOT_NOW',
      'wisdom-card': 'REFLECTION_MOMENTS_UI_WISDOM_CARD',
      save: 'REFLECTION_MOMENTS_UI_SAVE'
    };
    for (const b of e.actions.children) {
      const key = keys[b.getAttribute('data-action')];
      if (key) b.textContent = tx(key);
    }
    if (this.status) this.status.textContent = '';
  }

  /** Current (possibly edited) text in the field. */
  currentText() {
    if (!this.input) return '';
    return cleanText(this.input.value);
  }

  _setStatus(key) {
    if (this.status) this.status.textContent = key ? reflectionMomentsUiText(key, this._locale) : '';
  }

  /**
   * Check the current text before any outward callback. Fail-closed.
   * @returns {{ ok: true, payload: object } | { ok: false, reason: string }}
   */
  _validatedPayload() {
    const text = this.currentText();
    if (!text) return { ok: false, reason: 'empty_text' };
    const verdict = checkReflectionMomentsCrisis(text, this._locale, this.opts.crisisCheck);
    if (verdict === 'error') return { ok: false, reason: 'crisis_check_error' };
    if (verdict === 'hit') return { ok: false, reason: 'crisis_blocked' };
    const payload = {
      text,
      edited: text !== this._original,
      originalText: this._original
    };
    if (this._capabilityId) payload.capabilityId = this._capabilityId;
    return { ok: true, payload };
  }

  /** Explicit "Save" — the only path that calls onSaveMoment. */
  async save() {
    if (!this.root || this._settled) return { ok: false, reason: 'not_open' };
    const checked = this._validatedPayload();
    if (!checked.ok) {
      this._setStatus(checked.reason === 'empty_text' ? 'REFLECTION_MOMENTS_UI_EMPTY_TEXT' : 'REFLECTION_MOMENTS_UI_CANNOT_SAVE');
      this.lastSaveResult = checked;
      return checked;
    }
    const payload = { ...checked.payload, savedAt: this._now() };
    this._settled = true;
    let result;
    try {
      if (typeof this.opts.onSaveMoment === 'function') {
        result = await this.opts.onSaveMoment(payload);
      } else {
        result = { ok: false, reason: 'no_save_handler' };
      }
    } catch (err) {
      result = { ok: false, reason: 'save_error', error: err };
    }
    this.lastSaveResult = result;
    this.close('saved');
    return { ok: true, payload, result };
  }

  /** Optional "Create Wisdom Card" → T153. Never saves a moment. */
  async openWisdomCard() {
    if (!this.root || this._settled) return { ok: false, reason: 'not_open' };
    if (typeof this.opts.onOpenWisdomCard !== 'function') return { ok: false, reason: 'no_wisdom_card_handler' };
    const checked = this._validatedPayload();
    if (!checked.ok) {
      this._setStatus(checked.reason === 'empty_text' ? 'REFLECTION_MOMENTS_UI_EMPTY_TEXT' : 'REFLECTION_MOMENTS_UI_CANNOT_SAVE');
      return checked;
    }
    try {
      const result = await this.opts.onOpenWisdomCard(checked.payload);
      return { ok: true, payload: checked.payload, result };
    } catch (err) {
      return { ok: false, reason: 'wisdom_card_error', error: err };
    }
  }

  /** "Not now", close button, Esc or backdrop. Never saves. */
  skip(reason = 'not_now') {
    if (!this.root) return;
    const wasSettled = this._settled;
    this._settled = true;
    this.close(reason);
    if (!wasSettled && typeof this.opts.onSkip === 'function') {
      try {
        this.opts.onSkip({ reason });
      } catch {
        /* ignore */
      }
    }
  }

  close(reason = 'close') {
    if (this._popEscape) {
      this._popEscape();
      this._popEscape = null;
    }
    try {
      this._voiceInputChrome?.destroy();
    } catch {
      /* already torn down */
    }
    this._voiceInputChrome = null;
    if (this.root) {
      this.root.remove?.();
      if (!this.root.remove && this.root.parentNode) this.root.parentNode.removeChild(this.root);
      this.root = null;
    }
    this.input = null;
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
