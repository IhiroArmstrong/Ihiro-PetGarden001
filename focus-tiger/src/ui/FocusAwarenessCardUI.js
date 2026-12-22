/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Mid-session awareness card — soft observational line at Focusing bottom.
 * Repeatable every interval beat; does NOT touch Moment Whisper seen store.
 */

import { COPY_POOLS, t, onLocaleChange } from '../locales/i18n.js';
import { homeClearanceBottomCss } from './homeChromeClearance.js';
import { createGlassCard } from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';

const ROOT_ID = 'focus-awareness-card';
const STYLE_ID = 'focus-awareness-card-styles-v4';
const HOLD_MS = 4000;
const FADE_MS = 380;
const POOL_KEY = 'FOCUS_AWARENESS';

/**
 * Show the one-microphone note. Focus the sit-adjust mic when that control
 * is already on screen. Does not start a second capture.
 * @param {ParentNode | null | undefined} root
 * @param {ParentNode | null | undefined} doc
 * @returns {'focused-sit-mic' | 'note-only' | 'missing'}
 */
export function revealAwarenessMicrophoneNote(root, doc) {
  const note = root?.querySelector?.('[data-testid="focus-awareness-mic-note"]');
  const mic = root?.querySelector?.('[data-testid="focus-awareness-mic"]');
  if (!note) return 'missing';
  note.hidden = false;
  mic?.setAttribute?.('aria-expanded', 'true');
  const chrome = doc?.querySelector?.(
    '[data-testid="focus-sit-adjust-voice"] [data-testid="voice-command-adjust-chrome"]'
  );
  const speak = chrome?.querySelector?.('[data-testid="voice-command-speak"]');
  if (chrome && chrome.hidden !== true && typeof speak?.focus === 'function') {
    speak.focus();
    return 'focused-sit-mic';
  }
  return 'note-only';
}

export class FocusAwarenessCardUI {
  /**
   * @param {HTMLElement} container typically `#ui-overlay`
   */
  constructor(container) {
    this.container = container;
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._holdTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fadeTimer = null;
    this._visible = false;
    /** @type {string | null} */
    this._activeCopyKey = null;
    /** Session-local rotation (not lifetime seen). */
    this._poolIndex = 0;
    /** @type {keyof typeof COPY_POOLS | null} */
    this._sessionPoolKey = null;
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (!this._visible || !this.root || !this._activeCopyKey) return;
      const line = this.root.querySelector('[data-testid="focus-awareness-card-dismiss"]');
      if (line) line.textContent = t(this._activeCopyKey);
      const mic = this.root.querySelector('[data-testid="focus-awareness-mic"]');
      if (mic) mic.textContent = t('FOCUS_AWARENESS_MIC_LABEL');
      const note = this.root.querySelector('[data-testid="focus-awareness-mic-note"]');
      if (note) note.textContent = t('FOCUS_AWARENESS_MIC_NOTE');
    });
  }

  /** @returns {boolean} */
  isVisible() {
    return this._visible;
  }

  /** Reset pool cursor between Focus sessions. */
  resetSession() {
    this._poolIndex = 0;
    this._sessionPoolKey = null;
    this.hide({ immediate: true });
  }

  /**
   * @param {keyof typeof COPY_POOLS | null} poolKey
   */
  setSessionPoolKey(poolKey) {
    this._sessionPoolKey = poolKey;
    this._poolIndex = 0;
  }

  /**
   * @param {{ busy?: boolean }} [opts]
   * @returns {boolean} true if shown
   */
  tryShow(opts = {}) {
    if (opts.busy === true) return false;

    const poolName = this._sessionPoolKey ?? POOL_KEY;
    const keys = COPY_POOLS[poolName];
    if (!keys || keys.length === 0) return false;
    const copyKey = keys[this._poolIndex % keys.length];
    this._poolIndex += 1;
    const text = t(copyKey);
    if (!text) return false;

    this.hide({ immediate: true });

    const root = createGlassCard({
      id: ROOT_ID,
      className: 'focus-awareness-card',
      deck: false,
      doc: this.container.ownerDocument
    });
    root.dataset.testid = 'focus-awareness-card';
    root.setAttribute('aria-live', 'polite');

    const line = document.createElement('button');
    line.type = 'button';
    line.className = 'focus-awareness-card__line';
    line.dataset.testid = 'focus-awareness-card-dismiss';
    line.textContent = text;
    line.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!this._isLiveCard(root)) return;
      this.hide();
    });

    const mic = document.createElement('button');
    mic.type = 'button';
    mic.className = 'focus-awareness-card__mic';
    mic.dataset.testid = 'focus-awareness-mic';
    mic.setAttribute('aria-expanded', 'false');
    mic.setAttribute('aria-controls', 'focus-awareness-mic-note');
    mic.textContent = t('FOCUS_AWARENESS_MIC_LABEL');
    mic.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!this._isLiveCard(root)) return;
      revealAwarenessMicrophoneNote(root, root.ownerDocument);
      this._restartHold();
    });

    const note = document.createElement('p');
    note.id = 'focus-awareness-mic-note';
    note.className = 'focus-awareness-card__mic-note';
    note.dataset.testid = 'focus-awareness-mic-note';
    note.hidden = true;
    note.textContent = t('FOCUS_AWARENESS_MIC_NOTE');

    root.append(line, mic, note);
    root.addEventListener('click', (ev) => {
      const target = ev.target;
      if (target?.closest?.('[data-testid="focus-awareness-mic"]')) return;
      if (target?.closest?.('[data-testid="focus-awareness-mic-note"]')) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (!this._isLiveCard(root)) return;
      this.hide();
    });

    root.style.bottom = homeClearanceBottomCss();
    root.style.top = 'auto';

    this.container.appendChild(root);
    this.root = root;
    this._visible = true;
    this._activeCopyKey = copyKey;

    root.getBoundingClientRect();
    root.classList.add('is-visible');

    this._restartHold();
    return true;
  }

  /** @param {HTMLElement} root */
  _isLiveCard(root) {
    return this._visible && this.root === root;
  }

  _restartHold() {
    if (this._holdTimer) clearTimeout(this._holdTimer);
    this._holdTimer = window.setTimeout(() => this.hide(), HOLD_MS);
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  hide(opts = {}) {
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
    if (this._fadeTimer) {
      clearTimeout(this._fadeTimer);
      this._fadeTimer = null;
    }
    const root = this.root;
    if (opts.immediate || !root) this.root = null;
    this._visible = false;
    this._activeCopyKey = null;
    if (!root) return;
    if (opts.immediate) {
      root.remove();
      return;
    }
    root.classList.remove('is-visible');
    this._fadeTimer = window.setTimeout(() => {
      root.remove();
      if (this.root === root) this.root = null;
    }, FADE_MS + 40);
  }

  destroy() {
    this._unsubLocale?.();
    this.hide({ immediate: true });
  }

  _injectStyles() {
    for (const staleId of [
      'focus-awareness-card-styles-v1',
      'focus-awareness-card-styles-v2',
      'focus-awareness-card-styles-v3'
    ]) {
      document.getElementById(staleId)?.remove();
    }
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .focus-awareness-card {
        position: absolute;
        left: 50%;
        bottom: 88px;
        top: auto;
        z-index: ${Z.OVERLAY_DIM};
        max-width: min(320px, calc(100vw - 48px));
        margin: 0;
        padding: 10px 16px;
        color: #3a2e22;
        font: inherit;
        font-size: 0.84rem;
        font-weight: 450;
        letter-spacing: 0.02em;
        line-height: 1.45;
        text-align: center;
        cursor: pointer;
        opacity: 0;
        transform: translate(-50%, 10px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: auto;
      }
      .focus-awareness-card__line,
      .focus-awareness-card__mic {
        display: block;
        width: 100%;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        letter-spacing: inherit;
        cursor: pointer;
      }
      .focus-awareness-card__mic {
        margin-top: 6px;
        font-size: 0.78rem;
      }
      .focus-awareness-card__mic-note {
        margin: 6px 0 0;
        font-size: 0.78rem;
        line-height: 1.4;
      }
      .focus-awareness-card.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
    `;
    document.head.appendChild(style);
  }
}
