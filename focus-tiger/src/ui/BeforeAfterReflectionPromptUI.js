/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T146-K1 — Before & After Reflection prompt (Clarity Moments), very light.
 *
 * - One single-line input: before = "What is on your mind?",
 *   after = "What feels clearer now?". A prominent Skip.
 * - Zero blocking, zero validation: Escape (shared overlay Escape stack),
 *   Skip, or submitting an empty line all pass straight through via onSkip().
 *   Non-empty submit / Enter calls onSubmit(trimmedText).
 * - Optional quiet "Don't ask again" turns the default-on preference off
 *   (clarityMomentsStore) and passes through.
 * - Buttons reuse the shared tokens in buttonStyles.js: warm ochre-gold
 *   primary, warm-cream frosted-glass secondary.
 * - Overlay uses position:absolute + viewport size (same trick as the T140
 *   postcard sheet) with the registered Z.SUPPORT_MODAL tier, so no new
 *   viewport-filling layer and no docs/Z_INDEX.md row is needed.
 * - Not wired into any practice flow in K1 (wiring is T146-K2).
 */

import { getLocale } from '../locales/i18n.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_TEXT,
  PRIMARY_BTN_BORDER,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { Z } from './zIndexLayers.js';
import {
  getBeforeAfterPromptEnabled,
  setBeforeAfterPromptEnabled
} from '../core/clarityMoments/clarityMomentsStore.js';
import slice from '../locales/slices/clarity-moments-prompt.json' with { type: 'json' };
import { VoiceInputChrome } from './VoiceInputChrome.js';

export const BEFORE_AFTER_PROMPT_ID = 'ft-before-after-reflection-prompt';
const STYLE_ID = 'ft-before-after-reflection-prompt-styles-v1';

export const CLARITY_PROMPT_KEYS = Object.freeze({
  before: 'CLARITY_MOMENTS_BEFORE_PROMPT',
  after: 'CLARITY_MOMENTS_AFTER_PROMPT',
  placeholder: 'CLARITY_MOMENTS_PLACEHOLDER',
  continue: 'CLARITY_MOMENTS_CONTINUE',
  save: 'CLARITY_MOMENTS_SAVE',
  skip: 'CLARITY_MOMENTS_SKIP',
  prefLabel: 'CLARITY_MOMENTS_PROMPT_PREF_LABEL',
  turnOff: 'CLARITY_MOMENTS_TURN_OFF'
});

function safeLocale() {
  try {
    return getLocale();
  } catch {
    return 'en';
  }
}

/**
 * Slice text for a key in en / zh / ja (falls back to en).
 * @param {string} key
 * @param {string} [locale]
 */
export function clarityPromptSliceText(key, locale = safeLocale()) {
  const tag = String(locale || 'en').toLowerCase();
  const lang = tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
  const table = slice[lang] || slice.en;
  return table[key] ?? slice.en[key] ?? '';
}

export const BEFORE_AFTER_PROMPT_STYLE_TEXT = [
  '#' + BEFORE_AFTER_PROMPT_ID + ' {',
  '  position: absolute;',
  '  inset: 0;',
  '  width: 100vw;',
  '  height: 100dvh;',
  '  z-index: ' + Z.SUPPORT_MODAL + ';',
  '  display: flex;',
  '  align-items: center;',
  '  justify-content: center;',
  '  padding: 16px;',
  '  box-sizing: border-box;',
  '  background: rgba(44, 31, 20, 0.12);',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + '[data-inline="true"] {',
  '  position: relative;',
  '  inset: auto;',
  '  width: auto;',
  '  height: auto;',
  '  padding: 0;',
  '  background: transparent;',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' .ft-clarity-prompt__card {',
  '  width: min(420px, calc(100vw - 32px));',
  '  box-sizing: border-box;',
  '  padding: 16px 18px;',
  '  border-radius: 16px;',
  '  border: 1px solid rgba(139, 115, 85, 0.22);',
  '  background: rgba(255, 252, 245, 0.9);',
  '  backdrop-filter: blur(12px);',
  '  -webkit-backdrop-filter: blur(12px);',
  '  box-shadow: 0 8px 28px rgba(44, 31, 20, 0.08);',
  '  color: #3b2a1c;',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' .ft-clarity-prompt__label {',
  '  display: block;',
  '  margin: 0 0 10px;',
  '  font-size: 15px;',
  '  font-weight: 600;',
  '  line-height: 1.45;',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' .ft-clarity-prompt__input {',
  '  display: block;',
  '  width: 100%;',
  '  box-sizing: border-box;',
  '  padding: 9px 12px;',
  '  font-size: 14px;',
  '  color: #3b2a1c;',
  '  background: rgba(255, 252, 245, 0.96);',
  '  border: 1px solid rgba(139, 115, 85, 0.28);',
  '  border-radius: 12px;',
  '  outline: none;',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' .ft-clarity-prompt__actions {',
  '  display: flex;',
  '  justify-content: flex-end;',
  '  align-items: center;',
  '  gap: 10px;',
  '  margin-top: 12px;',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' .ft-clarity-prompt__btn {',
  '  padding: 8px 16px;',
  '  font-size: 13px;',
  '  line-height: 1.4;',
  '  border-radius: 12px;',
  '  cursor: pointer;',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' .ft-clarity-prompt__primary {',
  '  font-weight: 600;',
  '  color: ' + PRIMARY_BTN_TEXT + ';',
  '  background: ' + PRIMARY_BTN_BG + ';',
  '  border: 1px solid ' + PRIMARY_BTN_BORDER + ';',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' .ft-clarity-prompt__secondary {',
  '  font-weight: 500;',
  '  color: ' + SECONDARY_BTN_TEXT + ';',
  '  background: ' + SECONDARY_BTN_BG + ';',
  '  border: 1px solid ' + SECONDARY_BTN_BORDER + ';',
  '  backdrop-filter: blur(10px);',
  '  -webkit-backdrop-filter: blur(10px);',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' .ft-clarity-prompt__skip {',
  '  min-width: 84px;',
  '  font-weight: 600;',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' .ft-clarity-prompt__off {',
  '  display: inline-block;',
  '  margin-top: 10px;',
  '  padding: 0;',
  '  font-size: 12px;',
  '  color: rgba(74, 58, 40, 0.78);',
  '  background: transparent;',
  '  border: 0;',
  '  text-decoration: underline;',
  '  cursor: pointer;',
  '}',
  '#' + BEFORE_AFTER_PROMPT_ID + ' :lang(ja),',
  '#' + BEFORE_AFTER_PROMPT_ID + '[lang|="ja"] .ft-clarity-prompt__label,',
  '#' + BEFORE_AFTER_PROMPT_ID + '[lang|="ja"] .ft-clarity-prompt__btn,',
  '#' + BEFORE_AFTER_PROMPT_ID + '[lang|="ja"] .ft-clarity-prompt__off {',
  '  word-break: auto-phrase;',
  '  line-break: strict;',
  '}',
  '',
    '.voice-input-chrome__speak, .voice-input-chrome__stop {',
    '  background: rgba(255, 252, 245, 0.78);',
    '  color: #2c1f14;',
    '  border-color: rgba(139, 115, 85, 0.28);',
    '  backdrop-filter: blur(8px);',
    '  -webkit-backdrop-filter: blur(8px);',
    '}',
].join('\n');

/**
 * Mount the prompt.
 *
 * @param {{
 *   mode?: 'before' | 'after',
 *   practiceType?: 'breathing' | 'sit' | 'grounding',
 *   onSubmit?: (text: string) => void,
 *   onSkip?: (reason: 'skip' | 'escape' | 'empty' | 'disabled') => void,
 *   onDisablePrompt?: () => void,
 *   showTurnOff?: boolean,
 *   respectPreference?: boolean,
 *   storage?: Storage | null,
 *   t?: (key: string) => string,
 *   locale?: string,
 *   doc?: Document,
 *   container?: HTMLElement
 * }} [opts]
 * @returns {{ root: HTMLElement | null, input: HTMLElement | null, close: () => void, isPromptOpen: () => boolean, skippedByPreference: boolean }}
 */
export function mountBeforeAfterReflectionPrompt(opts = {}) {
  const doc = opts.doc ?? (typeof document !== 'undefined' ? document : null);
  const mode = opts.mode === 'after' ? 'after' : 'before';
  const noop = { root: null, input: null, close() {}, isPromptOpen: () => false, skippedByPreference: false };

  const callSkip = (reason) => {
    try {
      opts.onSkip?.(reason);
    } catch {
      /* caller errors never block the practice */
    }
  };

  if (opts.respectPreference !== false) {
    let enabled = true;
    try {
      enabled = getBeforeAfterPromptEnabled({ storage: opts.storage });
    } catch {
      enabled = true;
    }
    if (!enabled) {
      callSkip('disabled');
      return { ...noop, skippedByPreference: true };
    }
  }

  if (!doc || typeof doc.createElement !== 'function') {
    callSkip('skip');
    return noop;
  }
  const host = opts.container ?? doc.body;
  if (!host || typeof host.appendChild !== 'function') {
    callSkip('skip');
    return noop;
  }

  const locale = opts.locale ?? safeLocale();
  const text = (key) => {
    if (typeof opts.t === 'function') {
      try {
        const v = opts.t(key);
        if (typeof v === 'string' && v && v !== key) return v;
      } catch {
        /* fall back to slice */
      }
    }
    return clarityPromptSliceText(key, locale);
  };

  if (!doc.getElementById?.(STYLE_ID)) {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = BEFORE_AFTER_PROMPT_STYLE_TEXT;
    (doc.head || doc.body || host).appendChild(style);
  }

  const root = doc.createElement('div');
  root.id = BEFORE_AFTER_PROMPT_ID;
  root.className = 'ft-clarity-prompt';
  root.dataset.testid = 'before-after-reflection-prompt';
  root.dataset.mode = mode;
  if (opts.practiceType) root.dataset.practiceType = String(opts.practiceType);
  if (opts.container) root.dataset.inline = 'true';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('lang', locale);
  root.style.zIndex = String(Z.SUPPORT_MODAL);

  const card = doc.createElement('div');
  card.className = 'ft-clarity-prompt__card';

  const label = doc.createElement('label');
  label.className = 'ft-clarity-prompt__label';
  label.id = BEFORE_AFTER_PROMPT_ID + '-label';
  label.setAttribute('for', BEFORE_AFTER_PROMPT_ID + '-input');
  label.textContent = text(mode === 'after' ? CLARITY_PROMPT_KEYS.after : CLARITY_PROMPT_KEYS.before);
  root.setAttribute('aria-labelledby', label.id);

  const input = doc.createElement('input');
  input.type = 'text';
  input.id = BEFORE_AFTER_PROMPT_ID + '-input';
  input.className = 'ft-clarity-prompt__input';
  input.dataset.testid = 'before-after-reflection-input';
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('maxlength', '280');
  const placeholder = text(CLARITY_PROMPT_KEYS.placeholder);
  input.setAttribute('placeholder', placeholder);
  input.placeholder = placeholder;

  const actions = doc.createElement('div');
  actions.className = 'ft-clarity-prompt__actions';

  const skipBtn = doc.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'ft-clarity-prompt__btn ft-clarity-prompt__secondary ft-clarity-prompt__skip';
  skipBtn.dataset.testid = 'before-after-reflection-skip';
  const skipText = text(CLARITY_PROMPT_KEYS.skip);
  skipBtn.textContent = skipText;
  skipBtn.setAttribute('aria-label', skipText);

  const primaryBtn = doc.createElement('button');
  primaryBtn.type = 'button';
  primaryBtn.className = 'ft-clarity-prompt__btn ft-clarity-prompt__primary';
  primaryBtn.dataset.testid = 'before-after-reflection-submit';
  primaryBtn.textContent = text(mode === 'after' ? CLARITY_PROMPT_KEYS.save : CLARITY_PROMPT_KEYS.continue);

  actions.append(skipBtn, primaryBtn);
  card.append(label, input);
  // SC-10: Speak-to-type mic under the before / after reflection input.
  let voiceInputChrome = null;
  try {
    voiceInputChrome = new VoiceInputChrome({
      textarea: input,
      mountParent: card,
      testIdPrefix: 'before-after-reflection-voice-input'
    });
  } catch {
    voiceInputChrome = null;
  }
  card.append(actions);

  let offBtn = null;
  if (opts.showTurnOff !== false) {
    offBtn = doc.createElement('button');
    offBtn.type = 'button';
    offBtn.className = 'ft-clarity-prompt__off';
    offBtn.dataset.testid = 'before-after-reflection-turn-off';
    const offText = text(CLARITY_PROMPT_KEYS.turnOff);
    offBtn.textContent = offText;
    offBtn.setAttribute('aria-label', text(CLARITY_PROMPT_KEYS.prefLabel) + ' — ' + offText);
    card.append(offBtn);
  }

  root.appendChild(card);

  let closed = false;
  let popEscape = () => {};

  function close() {
    if (closed) return;
    closed = true;
    try {
      voiceInputChrome?.destroy();
    } catch {
      /* already torn down */
    }
    voiceInputChrome = null;
    try {
      popEscape?.();
    } catch {
      /* ignore */
    }
    popEscape = () => {};
    root.remove?.();
  }

  function skip(reason) {
    if (closed) return;
    close();
    callSkip(reason);
  }

  function submit() {
    if (closed) return;
    const value = typeof input.value === 'string' ? input.value.trim() : '';
    if (!value) {
      skip('empty');
      return;
    }
    close();
    try {
      opts.onSubmit?.(value);
    } catch {
      /* caller errors never block the practice */
    }
  }

  skipBtn.addEventListener('click', () => skip('skip'));
  primaryBtn.addEventListener('click', () => submit());
  input.addEventListener('keydown', (ev) => {
    if (!ev) return;
    if (ev.key === 'Enter') {
      ev.preventDefault?.();
      submit();
    } else if (ev.key === 'Escape') {
      // Fallback when the shared capture listener is not bound (e.g. tests).
      ev.preventDefault?.();
      skip('escape');
    }
  });
  if (offBtn) {
    offBtn.addEventListener('click', () => {
      if (closed) return;
      try {
        setBeforeAfterPromptEnabled(false, { storage: opts.storage });
      } catch {
        /* ignore */
      }
      close();
      try {
        opts.onDisablePrompt?.();
      } catch {
        /* ignore */
      }
      callSkip('disabled');
    });
  }

  host.appendChild(root);
  popEscape = pushOverlayEscapeLayer({
    id: BEFORE_AFTER_PROMPT_ID,
    dismiss: () => skip('escape')
  });
  try {
    input.focus?.({ preventScroll: true });
  } catch {
    /* ignore */
  }

  return { root, input, close, isPromptOpen: () => !closed, skippedByPreference: false };
}

export class BeforeAfterReflectionPromptUI {
  constructor(opts = {}) {
    this.opts = opts;
    this.handle = null;
  }
  open(extra = {}) {
    this.destroy();
    this.handle = mountBeforeAfterReflectionPrompt({ ...this.opts, ...extra });
    return this.handle;
  }
  close() {
    this.handle?.close();
  }
  destroy() {
    this.handle?.close();
    this.handle = null;
  }
  isPromptOpen() {
    return Boolean(this.handle?.isPromptOpen());
  }
}
