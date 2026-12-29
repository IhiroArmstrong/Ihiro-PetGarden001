/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T145-K2a — Inner Capability echo confirmation card.
 *
 * Warm rice-paper frosted glass card: capability name, the user's own earlier
 * and later words (with optional dates), and Yin's 2–3 sentence echo.
 *
 * Write boundary: nothing is written to innerCapabilityStore on open, render,
 * close, Esc, backdrop click or "Not this time". Only an explicit click on
 * "Keep in my capability archive" calls the injected onConfirm (or, when a
 * storage is passed and no onConfirm is given, confirmInnerCapabilityMoment).
 *
 * Fail-closed: refuses to open when the echo result is not ok, or when either
 * quoted line hits isInnerMirrorCrisis (or the check throws).
 *
 * T139: muted → text only, never calls speak.
 * Esc joins core/overlayEscapeStack; layer Z.SUPPORT_MODAL.
 * Copy comes straight from locales/slices/inner-capability-echo.json with
 * built-in fallbacks, so it does not depend on localeSliceModules.js.
 */

import slice from '../locales/slices/inner-capability-echo.json' with { type: 'json' };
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
import { isInnerCapabilityId } from '../core/innerCapability/innerCapabilityCatalog.js';
import { confirmInnerCapabilityMoment } from '../core/innerCapability/innerCapabilityCandidates.js';
import {
  normalizeInnerCapabilityEchoLocale,
  checkInnerCapabilityEchoCrisis
} from '../core/innerCapability/innerCapabilityEchoBuilder.js';
import { shouldAllowYinSpeech } from '../core/yinSpeaksWithYouPreference.js';

export const INNER_CAPABILITY_ECHO_CARD_ROOT_CLASS = 'inner-capability-echo-card';
export const INNER_CAPABILITY_ECHO_CARD_STYLE_ID = 'inner-capability-echo-card-styles';
export const INNER_CAPABILITY_ECHO_CARD_ESCAPE_ID = 'inner-capability-echo-card';
export const INNER_CAPABILITY_ECHO_CARD_Z = Z.SUPPORT_MODAL;

const CAP_KEY = Object.freeze({
  awareness: 'INNER_CAPABILITY_ECHO_CAP_AWARENESS',
  emotional_balance: 'INNER_CAPABILITY_ECHO_CAP_EMOTIONAL_BALANCE',
  mental_clarity: 'INNER_CAPABILITY_ECHO_CAP_MENTAL_CLARITY',
  self_regulation: 'INNER_CAPABILITY_ECHO_CAP_SELF_REGULATION',
  presence: 'INNER_CAPABILITY_ECHO_CAP_PRESENCE'
});

/**
 * Slice lookup with graceful fallback: locale → en → built-in en → key.
 */
export function innerCapabilityEchoText(key, locale = 'en') {
  const loc = normalizeInnerCapabilityEchoLocale(locale);
  const bag = slice && slice[loc];
  if (bag && typeof bag[key] === 'string' && bag[key]) return bag[key];
  if (slice && slice.en && typeof slice.en[key] === 'string' && slice.en[key]) return slice.en[key];
  return key;
}

export function innerCapabilityEchoCardCss() {
  const c = INNER_CAPABILITY_ECHO_CARD_ROOT_CLASS;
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
    .${c}__quote {
      margin: 0 0 10px;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(255, 252, 245, 0.7);
      border: 1px solid rgba(139, 115, 85, 0.14);
    }
    .${c}__quote-label {
      display: block;
      font-size: 12px;
      color: #8a6f4d;
      margin-bottom: 4px;
    }
    .${c}__quote-date { opacity: 0.8; }
    .${c}__quote-text { margin: 0; line-height: 1.55; }
    .${c}__echo {
      margin: 14px 0 18px;
      line-height: 1.65;
    }
    .${c}__echo p { margin: 0 0 6px; }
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
    .${c}__btn:focus-visible, .${c}__close:focus-visible {
      outline: 2px solid rgba(165, 130, 46, 0.7);
      outline-offset: 2px;
    }
  `;
}

function formatDate(at, locale) {
  if (typeof at !== 'string' || !at) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(at);
  if (!m) return '';
  if (locale === 'ja' || locale === 'zh') return `${m[1]}/${m[2]}/${m[3]}`;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function resolveMuted(opts) {
  try {
    if (typeof opts.isGlobalMuted === 'function') return opts.isGlobalMuted() === true;
    if (typeof opts.isGlobalMuted === 'boolean') return opts.isGlobalMuted;
    return shouldAllowYinSpeech(opts.storage) !== true;
  } catch {
    return true;
  }
}

/**
 * Validate an echo result before opening. Fail-closed.
 * @returns {{ ok: true, card: object } | { ok: false, reason: string }}
 */
export function validateInnerCapabilityEchoForCard(echo) {
  if (!echo || typeof echo !== 'object' || echo.ok !== true || !echo.card || typeof echo.card !== 'object') {
    return { ok: false, reason: 'echo_not_ok' };
  }
  const card = echo.card;
  if (!isInnerCapabilityId(card.capabilityId)) return { ok: false, reason: 'unknown_capability' };
  const earlier = typeof card.earlier?.text === 'string' ? card.earlier.text.trim() : '';
  const later = typeof card.later?.text === 'string' ? card.later.text.trim() : '';
  if (!earlier || !later) return { ok: false, reason: 'invalid_input' };
  const locale = normalizeInnerCapabilityEchoLocale(card.locale);
  const a = checkInnerCapabilityEchoCrisis(earlier, locale);
  const b = checkInnerCapabilityEchoCrisis(later, locale);
  if (a === 'error' || b === 'error') return { ok: false, reason: 'crisis_check_error' };
  if (a === 'hit' || b === 'hit') return { ok: false, reason: 'crisis_blocked' };
  const sentences = Array.isArray(card.sentences) ? card.sentences.filter((s) => typeof s === 'string' && s.trim()) : [];
  if (!sentences.length && !(typeof card.echoText === 'string' && card.echoText.trim())) {
    return { ok: false, reason: 'invalid_input' };
  }
  return { ok: true, card };
}

export class InnerCapabilityEchoCardUI {
  /**
   * @param {HTMLElement} [host] container to append into (defaults to document.body)
   * @param {{ locale?: string, onConfirm?: (payload: object) => unknown, onDismiss?: (info: { reason: string }) => unknown, onClose?: (info: { reason: string }) => unknown, storage?: object, now?: string, isGlobalMuted?: boolean | (() => boolean), speak?: (text: string) => unknown, doc?: Document }} [opts]
   */
  constructor(host, opts = {}) {
    this.host = host || null;
    this.opts = opts || {};
    this.root = null;
    this._popEscape = null;
    this._echo = null;
    this._settled = false;
    this.lastConfirmResult = null;
  }

  get isShowing() {
    return Boolean(this.root);
  }

  _doc() {
    return this.opts.doc || (typeof document !== 'undefined' ? document : null);
  }

  /**
   * @param {object} echo result of buildInnerCapabilityEcho
   * @returns {{ ok: boolean, reason?: string, muted?: boolean, spoke?: boolean }}
   */
  open(echo) {
    const verdict = validateInnerCapabilityEchoForCard(echo);
    if (!verdict.ok) return { ok: false, reason: verdict.reason };
    const doc = this._doc();
    if (!doc) return { ok: false, reason: 'no_document' };
    if (this.root) this.close('reopen');

    const card = verdict.card;
    const locale = normalizeInnerCapabilityEchoLocale(this.opts.locale ?? card.locale);
    const c = INNER_CAPABILITY_ECHO_CARD_ROOT_CLASS;
    this._echo = echo;
    this._settled = false;

    if (!doc.getElementById(INNER_CAPABILITY_ECHO_CARD_STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = INNER_CAPABILITY_ECHO_CARD_STYLE_ID;
      style.textContent = innerCapabilityEchoCardCss();
      (doc.head || doc.body).appendChild(style);
    }

    const root = doc.createElement('div');
    root.className = c;
    root.setAttribute('data-inner-capability-echo', card.capabilityId);

    const panel = doc.createElement('div');
    panel.className = `${c}__panel`;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', innerCapabilityEchoText('INNER_CAPABILITY_ECHO_DIALOG_ARIA', locale));

    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = `${c}__close`;
    closeBtn.setAttribute('aria-label', innerCapabilityEchoText('INNER_CAPABILITY_ECHO_CLOSE_ARIA', locale));
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => this.dismiss('close'));

    const eyebrow = doc.createElement('p');
    eyebrow.className = `${c}__eyebrow`;
    eyebrow.textContent = innerCapabilityEchoText(CAP_KEY[card.capabilityId], locale);

    const title = doc.createElement('h2');
    title.className = `${c}__title`;
    title.textContent = innerCapabilityEchoText('INNER_CAPABILITY_ECHO_TITLE', locale);

    const mkQuote = (kind, labelKey, quote) => {
      const box = doc.createElement('figure');
      box.className = `${c}__quote`;
      box.setAttribute('data-quote', kind);
      const label = doc.createElement('figcaption');
      label.className = `${c}__quote-label`;
      label.textContent = innerCapabilityEchoText(labelKey, locale);
      const date = formatDate(quote.at, locale);
      if (date) {
        const d = doc.createElement('span');
        d.className = `${c}__quote-date`;
        d.textContent = ` · ${date}`;
        label.appendChild(d);
      }
      const p = doc.createElement('blockquote');
      p.className = `${c}__quote-text`;
      p.textContent = quote.text;
      box.appendChild(label);
      box.appendChild(p);
      return box;
    };

    const echoBox = doc.createElement('div');
    echoBox.className = `${c}__echo`;
    echoBox.setAttribute('data-echo-source', card.source || '');
    const sentences = Array.isArray(card.sentences) && card.sentences.length ? card.sentences : [card.echoText];
    for (const s of sentences) {
      const p = doc.createElement('p');
      p.textContent = s;
      echoBox.appendChild(p);
    }

    const actions = doc.createElement('div');
    actions.className = `${c}__actions`;
    const later = doc.createElement('button');
    later.type = 'button';
    later.className = `${c}__btn ${c}__btn--secondary`;
    later.setAttribute('data-action', 'not-this-time');
    later.textContent = innerCapabilityEchoText('INNER_CAPABILITY_ECHO_NOT_THIS_TIME', locale);
    later.addEventListener('click', () => this.dismiss('not_this_time'));
    const keep = doc.createElement('button');
    keep.type = 'button';
    keep.className = `${c}__btn ${c}__btn--primary`;
    keep.setAttribute('data-action', 'keep');
    keep.textContent = innerCapabilityEchoText('INNER_CAPABILITY_ECHO_KEEP', locale);
    keep.addEventListener('click', () => this.confirm());
    actions.appendChild(later);
    actions.appendChild(keep);

    panel.appendChild(closeBtn);
    panel.appendChild(eyebrow);
    panel.appendChild(title);
    panel.appendChild(mkQuote('earlier', 'INNER_CAPABILITY_ECHO_EARLIER_LABEL', card.earlier));
    panel.appendChild(mkQuote('later', 'INNER_CAPABILITY_ECHO_LATER_LABEL', card.later));
    panel.appendChild(echoBox);
    panel.appendChild(actions);
    root.appendChild(panel);
    root.addEventListener('click', (event) => {
      if (event && event.target === root) this.dismiss('backdrop');
    });

    (this.host || doc.body).appendChild(root);
    this.root = root;

    ensureOverlayEscapeListener();
    this._popEscape = pushOverlayEscapeLayer({
      id: INNER_CAPABILITY_ECHO_CARD_ESCAPE_ID,
      dismiss: () => this.dismiss('escape')
    });
    keep.focus?.({ preventScroll: true });

    const muted = resolveMuted(this.opts);
    let spoke = false;
    if (!muted && typeof this.opts.speak === 'function') {
      try {
        this.opts.speak(card.echoText || sentences.join(' '), { locale, capabilityId: card.capabilityId });
        spoke = true;
      } catch {
        spoke = false;
      }
    }
    return { ok: true, muted, spoke };
  }

  _confirmPayload() {
    const card = this._echo.card;
    const cand = card.candidate && typeof card.candidate === 'object' ? card.candidate : null;
    const payload = {
      origin: 'paired_quotes',
      capabilityId: card.capabilityId,
      confirmed: true
    };
    const candidateId = card.candidateId || cand?.id;
    if (typeof candidateId === 'string' && candidateId) payload.candidateId = candidateId;
    if (cand?.earlier) payload.earlier = cand.earlier;
    if (cand?.recent) payload.recent = cand.recent;
    return payload;
  }

  /**
   * Explicit user confirmation — the only path that may write.
   */
  async confirm() {
    if (!this.root || this._settled || !this._echo) return { ok: false, reason: 'not_open' };
    this._settled = true;
    const payload = this._confirmPayload();
    let result;
    try {
      if (typeof this.opts.onConfirm === 'function') {
        result = await this.opts.onConfirm(payload, this._echo);
      } else if (this.opts.storage) {
        result = confirmInnerCapabilityMoment(
          this.opts.storage,
          payload,
          this.opts.now ? { now: this.opts.now } : {}
        );
      } else {
        result = { ok: false, reason: 'no_confirm_handler' };
      }
    } catch (err) {
      result = { ok: false, reason: 'confirm_error', error: err };
    }
    this.lastConfirmResult = result;
    this.close('confirmed');
    return result;
  }

  /**
   * "Not this time", close button, Esc or backdrop. Never writes.
   */
  dismiss(reason = 'not_this_time') {
    if (!this.root) return;
    const wasSettled = this._settled;
    this._settled = true;
    this.close(reason);
    if (!wasSettled && typeof this.opts.onDismiss === 'function') {
      try {
        this.opts.onDismiss({ reason });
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
    if (this.root) {
      this.root.remove?.();
      if (!this.root.remove && this.root.parentNode) this.root.parentNode.removeChild(this.root);
      this.root = null;
    }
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
