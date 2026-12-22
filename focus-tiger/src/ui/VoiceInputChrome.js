/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared Speak-to-type chrome for text fields (Slice 1+: Confide, later Arrival / Reflection).
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import {
  applyVoiceTranscriptToField,
  canShowVoiceInputChrome,
  getVoiceInputBridge,
  voiceTranscriptNeedsTruncationNotice,
  voiceInputBridgeLocaleOptions,
  localizeVoiceInputDesktopMessage,
  withVoiceCaptureDiagnostics
} from '../core/voiceInputBridge.js';
import { voiceLevelUnit } from '../core/voiceLevelMeter.js';
import { stopSystemTts } from '../core/systemTtsBridge.js';

const STYLE_ID = 'voice-input-chrome-styles-v1';

/**
 * @typedef {'idle' | 'listening' | 'transcribing' | 'done' | 'error'} VoiceInputChromeState
 */

export class VoiceInputChrome {
  /**
   * @param {{
   *   textarea: HTMLTextAreaElement | HTMLInputElement,
   *   mountParent?: HTMLElement | null,
   *   mountBefore?: HTMLElement | null,
   *   testIdPrefix?: string,
   *   onInputApplied?: () => void
   *   onTranscriptCommitted?: (transcript: string) => void,
   *   clearOnSpeak?: boolean
   * }} opts
   */
  constructor({
    textarea,
    mountParent = null,
    mountBefore = null,
    testIdPrefix = 'voice-input',
    onInputApplied,
    onTranscriptCommitted,
    clearOnSpeak = true
  }) {
    this.textarea = textarea;
    /** When false, Speak keeps the existing text and appends the transcript after it. */
    this.clearOnSpeak = clearOnSpeak !== false;
    this._captureBaseText = '';
    this.onInputApplied = onInputApplied;
    this.onTranscriptCommitted = onTranscriptCommitted;
    this._bridge = getVoiceInputBridge();
    this._unsubStatus = null;
    this._unsubLevel = null;
    this._state = /** @type {VoiceInputChromeState} */ ('idle');
    this._hasTranscript = false;
    this._visible = false;
    this._errorMessage = '';
    this._truncationMessage = '';
    this._gateWarmed = false;

    this.root = document.createElement('div');
    this.root.className = 'voice-input-chrome';
    this.root.dataset.testid = testIdPrefix;
    this.root.hidden = true;

    this.statusEl = document.createElement('p');
    this.statusEl.className = 'voice-input-chrome__status';
    this.statusEl.dataset.testid = `${testIdPrefix}-status`;
    this.statusEl.hidden = true;

    this.errorEl = document.createElement('p');
    this.errorEl.className = 'voice-input-chrome__error';
    this.errorEl.dataset.testid = `${testIdPrefix}-error`;
    this.errorEl.hidden = true;

    this.truncationEl = document.createElement('p');
    this.truncationEl.className = 'voice-input-chrome__truncation';
    this.truncationEl.dataset.testid = `${testIdPrefix}-truncation`;
    this.truncationEl.hidden = true;

    this.actions = document.createElement('div');
    this.actions.className = 'voice-input-chrome__actions';

    this.speakBtn = document.createElement('button');
    this.speakBtn.type = 'button';
    this.speakBtn.className = 'voice-input-chrome__speak';
    this.speakBtn.dataset.testid = `${testIdPrefix}-speak`;
    this.speakBtn.addEventListener('click', () => void this._onSpeak());

    this.stopBtn = document.createElement('button');
    this.stopBtn.type = 'button';
    this.stopBtn.className = 'voice-input-chrome__stop';
    this.stopBtn.dataset.testid = `${testIdPrefix}-stop`;
    this.stopBtn.hidden = true;
    this.stopBtn.addEventListener('click', () => void this._onStop());

    this.meter = document.createElement('span');
    this.meter.className = 'voice-input-chrome__meter';
    this.meter.dataset.testid = `${testIdPrefix}-level`;
    this.meter.setAttribute('aria-hidden', 'true');
    this.meter.hidden = true;
    this.meterBars = [0, 1, 2].map(() => {
      const bar = document.createElement('span');
      bar.className = 'voice-input-chrome__meter-bar';
      this.meter.append(bar);
      return bar;
    });

    this.actions.append(this.meter, this.speakBtn, this.stopBtn);
    this.root.append(this.statusEl, this.errorEl, this.truncationEl, this.actions);

    const parent = mountParent || textarea.parentElement;
    if (parent) {
      if (mountBefore && mountBefore.parentElement === parent) {
        parent.insertBefore(this.root, mountBefore);
      } else {
        parent.append(this.root);
      }
    }

    this._onResize = () => this._syncVisibility();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', this._onResize);
    }
    this._unsubLocale = onLocaleChange(() => this._applyCopy());
    this._injectStyles();
    this._applyCopy();
    this._syncVisibility();
    this._bindStatus();
  }

  destroy() {
    void this._cancelActiveSession();
    if (typeof this._unsubLocale === 'function') this._unsubLocale();
    if (typeof this._unsubStatus === 'function') this._unsubStatus();
    if (typeof this._unsubLevel === 'function') this._unsubLevel();
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('resize', this._onResize);
    }
    this.root.remove();
  }

  reset() {
    void this._cancelActiveSession();
    this._hasTranscript = false;
    this._errorMessage = '';
    this._truncationMessage = '';
    this._setState('idle');
  }

  /** @returns {boolean} */
  isVisible() {
    return this._visible;
  }

  _bindStatus() {
    if (!this._bridge || typeof this._bridge.onStatus !== 'function') return;
    this._unsubStatus = this._bridge.onStatus((snapshot) => {
      if (!snapshot || typeof snapshot !== 'object') return;
      const status = String(snapshot.status || '');
      if (status === 'listening') this._setState('listening', { skipButtons: true });
      else if (status === 'transcribing') this._setState('transcribing', { skipButtons: true });
      else if (status === 'done') {
        // Transcript is applied in _onStop(); status events only sync chrome state.
        this._setState('idle');
      } else if (status === 'error') {
        this._errorMessage = snapshot.error
          ? this._localizeBridgeMessage(snapshot.error)
          : t('VOICE_INPUT_ERROR_GENERIC');
        this._setState('error');
      }
    });
    if (!this._bridge || typeof this._bridge.onLevel !== 'function') return;
    this._unsubLevel = this._bridge.onLevel((payload) => {
      if (this._state !== 'listening') return;
      const rms = payload && typeof payload === 'object' ? payload.rms : 0;
      this._paintLevel(rms);
    });
  }

  /**
   * @param {unknown} rms
   */
  _paintLevel(rms) {
    const unit = voiceLevelUnit(rms);
    const weights = [0.72, 1, 0.84];
    this.meterBars.forEach((bar, index) => {
      const height = 4 + Math.round(unit * 12 * weights[index]);
      bar.style.height = `${height}px`;
    });
  }

  _syncVisibility() {
    const allowed = canShowVoiceInputChrome({
      widthPx: typeof window !== 'undefined' ? window.innerWidth : 0
    });
    this._visible = allowed;
    this.root.hidden = !allowed;
    if (!allowed) void this._cancelActiveSession();
    if (allowed) void this._warmGateOnce();
    this._render();
  }

  async _warmGateOnce() {
    if (!this._bridge || typeof this._bridge.getGate !== 'function') return;
    // Re-probe when the UI language (and so the dictation locale) changed since the last warm-up.
    const locale = this._speechLocaleOptions().locale;
    if (this._gateWarmed && this._gateWarmedLocale === locale) return;
    this._gateWarmed = true;
    this._gateWarmedLocale = locale;
    try {
      await this._bridge.getGate(this._speechLocaleOptions());
    } catch {
      this._gateWarmed = false;
    }
  }

  /**
   * @param {VoiceInputChromeState} state
   * @param {{ skipButtons?: boolean }} [opts]
   */
  _setState(state, opts = {}) {
    this._state = state;
    if (!opts.skipButtons) this._render();
  }

  _render() {
    const listening = this._state === 'listening';
    const transcribing = this._state === 'transcribing';
    const error = this._state === 'error';

    this.speakBtn.hidden = listening || transcribing;
    this.speakBtn.disabled = transcribing;
    this.meter.hidden = !listening;
    if (!listening) this._paintLevel(0);
    this.stopBtn.hidden = !listening;
    this.stopBtn.disabled = transcribing;

    this.statusEl.hidden = !listening && !transcribing;
    if (listening) this.statusEl.textContent = t('VOICE_INPUT_LISTENING');
    if (transcribing) this.statusEl.textContent = t('VOICE_INPUT_TRANSCRIBING');

    this.errorEl.hidden = !error || !this._errorMessage;
    this.errorEl.textContent = error ? formatUserFriendlyError(this._errorMessage, { fallback: t('VOICE_INPUT_ERROR_GENERIC') }) : '';

    this.truncationEl.hidden = !this._truncationMessage || error;
    this.truncationEl.textContent = this._truncationMessage;

    this._applyCopy();
  }

  _applyCopy() {
    const label = this._hasTranscript
      ? t('VOICE_INPUT_SPEAK_AGAIN')
      : t('VOICE_INPUT_SPEAK_TO_TYPE');
    this.speakBtn.textContent = `🎙 ${label}`;
    this.speakBtn.setAttribute(
      'aria-label',
      this._hasTranscript ? t('VOICE_INPUT_SPEAK_AGAIN_ARIA') : t('VOICE_INPUT_SPEAK_TO_TYPE_ARIA')
    );
    this.stopBtn.textContent = t('VOICE_INPUT_STOP');
    this.stopBtn.setAttribute('aria-label', t('VOICE_INPUT_STOP_ARIA'));
  }

  _clearFieldForNewCapture() {
    if (!this.clearOnSpeak) {
      // Keep the prefilled / typed text; remember it as the base for this capture.
      this._captureBaseText = String(this.textarea.value || '');
      return;
    }
    this.textarea.value = '';
    this.textarea.dispatchEvent(new Event('input', { bubbles: true }));
    this.onInputApplied?.();
  }

  /** Dictation locale for the current UI language, resolved when Speak is pressed. */
  _speechLocaleOptions() {
    return voiceInputBridgeLocaleOptions(getLocale());
  }

  /**
   * @param {unknown} message desktop bridge userMessage / status error (English sentences)
   * @returns {string}
   */
  _localizeBridgeMessage(message) {
    const mapped = localizeVoiceInputDesktopMessage(message, getLocale());
    if ('text' in mapped) return mapped.text;
    return withVoiceCaptureDiagnostics(t(mapped.key), mapped.diagnostics);
  }

  async _onSpeak() {
    if (!this._bridge || typeof this._bridge.start !== 'function') return;
    stopSystemTts();
    this._errorMessage = '';
    this._truncationMessage = '';
    this._clearFieldForNewCapture();
    this._setState('listening');
    let result;
    try {
      result = await this._bridge.start(this._speechLocaleOptions());
    } catch {
      this._errorMessage = t('VOICE_INPUT_ERROR_GENERIC');
      this._setState('error');
      return;
    }
    if (!result || result.ok !== true) {
      this._errorMessage =
        result && result.userMessage
          ? this._localizeBridgeMessage(result.userMessage)
          : t('VOICE_INPUT_ERROR_GENERIC');
      this._setState('error');
    }
  }

  async _onStop() {
    if (!this._bridge || typeof this._bridge.stop !== 'function') return;
    this._errorMessage = '';
    this._setState('transcribing');
    try {
      const result = await this._bridge.stop();
      if (!result || result.ok !== true) {
        this._errorMessage =
          result && result.userMessage
            ? this._localizeBridgeMessage(result.userMessage)
            : t('VOICE_INPUT_ERROR_GENERIC');
        this._setState('error');
        return;
      }
      const transcript = String(result.transcript || '').trim();
      if (!transcript) {
        this._errorMessage = withVoiceCaptureDiagnostics(
          t('VOICE_INPUT_ERROR_NO_SPEECH'),
          result.captureDiagnostics
        );
        this._setState('error');
        return;
      }
      const maxLength = this.textarea.maxLength > 0 ? this.textarea.maxLength : Infinity;
      let truncated;
      if (this.clearOnSpeak) {
        ({ truncated } = applyVoiceTranscriptToField(this.textarea, transcript, maxLength));
      } else {
        truncated = this._appendTranscriptToBase(transcript, maxLength);
      }
      this._hasTranscript = true;
      if (
        voiceTranscriptNeedsTruncationNotice({
          truncated,
          hypothesisShrunk: result.hypothesisShrunk === true
        })
      ) {
        this._truncationMessage = t('VOICE_INPUT_TRUNCATED');
      }
      this.onInputApplied?.();
      this.onTranscriptCommitted?.(transcript);
      this._setState('idle');
    } catch {
      this._errorMessage = t('VOICE_INPUT_ERROR_GENERIC');
      this._setState('error');
    }
  }

  /**
   * clearOnSpeak: false — write base text + transcript. Always composed from the
   * base captured at Speak time, so re-applying never duplicates the transcript.
   * @param {string} transcript
   * @param {number} maxLength
   * @returns {boolean} whether the combined text was cut to maxLength
   */
  _appendTranscriptToBase(transcript, maxLength) {
    const base = String(this._captureBaseText ?? '');
    // Reuse the shared lexicon + trim path on a scratch field.
    const scratch = { value: '', dispatchEvent() {} };
    applyVoiceTranscriptToField(scratch, transcript, Infinity);
    const spoken = String(scratch.value || '');
    if (!spoken) return false;
    const combined = joinVoiceBaseAndTranscript(base, spoken);
    const capped =
      Number.isFinite(maxLength) && maxLength > 0 ? combined.slice(0, maxLength) : combined;
    this.textarea.value = capped;
    this.textarea.dispatchEvent(new Event('input', { bubbles: true }));
    return capped.length < combined.length;
  }

  async _cancelActiveSession() {
    if (!this._bridge || typeof this._bridge.snapshot !== 'function') {
      this._setState('idle');
      return;
    }
    try {
      const snapshot = await this._bridge.snapshot();
      if (snapshot && snapshot.status === 'listening' && typeof this._bridge.stop === 'function') {
        await this._bridge.stop();
      }
    } catch {
      // Bridge IPC rejected (e.g. desktop helper gone); still settle chrome to idle.
    }
    this._setState('idle');
  }

  _injectStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .voice-input-chrome {
        margin: 8px 0 12px;
      }
      .voice-input-chrome[hidden] {
        display: none !important;
      }
      .voice-input-chrome__status {
        margin: 0 0 6px;
        font-size: 0.84rem;
        line-height: 1.35;
        color: rgba(44, 31, 20, 0.78);
      }
      .voice-input-chrome__status[hidden] {
        display: none;
      }
      .voice-input-chrome__error {
        margin: 0 0 6px;
        font-size: 0.84rem;
        line-height: 1.35;
        color: #9a3b32;
      }
      .voice-input-chrome__error[hidden] {
        display: none;
      }
      .voice-input-chrome__truncation {
        margin: 0 0 6px;
        font-size: 0.84rem;
        line-height: 1.35;
        color: rgba(122, 84, 24, 0.88);
      }
      .voice-input-chrome__truncation[hidden] {
        display: none;
      }
      .voice-input-chrome__actions {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .voice-input-chrome__speak,
      .voice-input-chrome__stop {
        border: 1px solid rgba(139, 115, 85, 0.28);
        border-radius: 999px;
        padding: 6px 12px;
        font: inherit;
        font-size: 0.84rem;
        cursor: pointer;
        background: rgba(255, 255, 255, 0.42);
        color: inherit;
      }
      .voice-input-chrome__speak:active,
      .voice-input-chrome__stop:active {
        transform: scale(0.98);
      }
      .voice-input-chrome__speak:disabled,
      .voice-input-chrome__stop:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .voice-input-chrome__stop {
        background: rgba(245, 194, 107, 0.35);
      }
      .voice-input-chrome__meter {
        display: inline-flex;
        align-items: flex-end;
        gap: 3px;
        width: 22px;
        height: 18px;
      }
      .voice-input-chrome__meter[hidden] {
        display: none !important;
      }
      .voice-input-chrome__meter-bar {
        display: block;
        width: 4px;
        height: 4px;
        border-radius: 2px;
        background: #8b5a2b;
        transition: height 80ms linear;
      }
      .voice-input-chrome__speak[hidden],
      .voice-input-chrome__stop[hidden] {
        display: none;
      }
    `;
    document.head.appendChild(style);
  }
}

/**
 * Join a kept base text with a new dictation result.
 * - Empty / whitespace-only base: just the transcript.
 * - Base already ending in whitespace / newline: concatenate directly.
 * - Otherwise separate with one space, except when the join is between
 *   Japanese characters / Japanese punctuation (Japanese does not use spaces):
 *   「今日は」+「晴れ」→「今日は晴れ」,「今日は。」+「明日」→「今日は。明日」.
 * @param {string} base
 * @param {string} spoken
 * @returns {string}
 */
export function joinVoiceBaseAndTranscript(base, spoken) {
  const b = String(base || '');
  const s = String(spoken || '');
  if (!s) return b;
  if (!b.trim()) return s;
  if (/\s$/.test(b)) return b + s;
  const last = Array.from(b).pop() || '';
  const first = Array.from(s)[0] || '';
  if (isJapaneseJoinChar(last) && (isJapaneseJoinChar(first) || isJapaneseLeadingPunctuation(first))) {
    return b + s;
  }
  if (isJapaneseTrailingPunctuation(last) && isJapaneseJoinChar(first)) return b + s;
  return b + ' ' + s;
}

/** Hiragana, katakana (incl. prolonged mark), CJK ideographs, half-width katakana. */
const JAPANESE_CHAR_RE = /[\u3040-\u30FF\u3400-\u9FFF\uFF66-\uFF9F]/;
const JAPANESE_TRAILING_PUNCT_RE = /[。、！？!?…‥・」』）)\]】〉》]/;
const JAPANESE_LEADING_PUNCT_RE = /[。、！？…‥・「『（(【〈《]/;

function isJapaneseJoinChar(ch) {
  return JAPANESE_CHAR_RE.test(ch);
}
function isJapaneseTrailingPunctuation(ch) {
  return JAPANESE_TRAILING_PUNCT_RE.test(ch);
}
function isJapaneseLeadingPunctuation(ch) {
  return JAPANESE_LEADING_PUNCT_RE.test(ch);
}

// Imported at end of file so line numbers above stay unchanged.
import { formatUserFriendlyError } from './uiNoticeBox.js';
