/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T162-K2 · Global Voice OS floating washi bar.
 *
 * Dual input (macOS native STT via `getVoiceInputBridge()` + typing),
 * `⌘K` / `Ctrl+K` global toggle, `Esc` close, `Thinking...` transition,
 * Help knowledge fallback card, and 3-second warm-gold confirm highlight.
 *
 * Parallel zero-conflict runtime contract:
 * - Resolves `window.__SAMATIA_VOICE_OS_ROUTER__` & `window.__SAMATIA_APP_COMMANDS__`
 *   dynamically (no static imports of K1/K3), or accepts injected test doubles.
 * - Dispatches `CustomEvent('samatia:voice-os-event', { detail })` on `window`.
 */

import { t, getLocale, setLocale as setAppLocale, onLocaleChange } from '../locales/i18n.js';
import {
  getVoiceInputBridge,
  voiceInputBridgeLocaleOptions,
  localizeVoiceInputDesktopMessage,
  foldVoiceRecognitionHypothesis
} from '../core/voiceInputBridge.js';
import {
  isOfficeGlobalMuteEnabled,
  resolveYinSpeechStorage
} from '../core/yinSpeaksWithYouPreference.js';
import {
  VOICE_OS_EVENT_NAME,
  dispatchVoiceOsEvent,
  highlightVoiceOsConfirmTarget,
  clearVoiceOsConfirmHighlight
} from './globalVoiceOsHighlight.js';

if (import.meta.env) {
  void import('../styles/t162-voice-os.css');
}

export const GLOBAL_VOICE_OS_BAR_ID = 'ft-global-voice-os-bar';
export const VOICE_OS_DEFAULT_MIN_THINKING_MS = 420;
export { VOICE_OS_EVENT_NAME };

const MIC_ICON_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M12 18v3M9 21h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;

/**
 * @typedef {'idle' | 'listening' | 'transcribing' | 'thinking' | 'understood' | 'executed' | 'confirm-guided' | 'maintenance-completed' | 'help-answered' | 'error'} VoiceOsBarState
 */

/**
 * @param {HTMLElement} parent
 * @param {...HTMLElement} nodes
 */
function appendNodes(parent, ...nodes) {
  if (typeof parent.append === 'function') parent.append(...nodes);
  else for (const n of nodes) parent.appendChild(n);
}

/**
 * Call the dynamically mounted Voice OS router using its supported method shape.
 *
 * @param {unknown} router
 * @param {string} text
 * @param {{ locale: string, source: 'voice' | 'text', appCommands: unknown }} context
 * @returns {Promise<unknown>}
 */
async function invokeVoiceOsRouter(router, text, context) {
  if (typeof router === 'function') {
    return await router(text, context);
  }
  if (router && typeof router === 'object') {
    if (typeof router.route === 'function') return await router.route(text, context);
    if (typeof router.handle === 'function') return await router.handle(text, context);
    if (typeof router.dispatch === 'function') return await router.dispatch(text, context);
    if (typeof router.execute === 'function') return await router.execute(text, context);
  }
  throw new Error('router_invalid');
}

export class GlobalVoiceOsBarUI {
  /**
   * @param {{
   *   mountParent?: HTMLElement | null,
   *   router?: unknown,
   *   appCommands?: unknown,
   *   getVoiceBridge?: (() => ReturnType<typeof getVoiceInputBridge>) | null,
   *   win?: Window | typeof globalThis | null,
   *   doc?: Document | null,
   *   highlightTarget?: typeof highlightVoiceOsConfirmTarget,
   *   onOpenChange?: ((open: boolean) => void) | null
   * }} [options]
   */
  constructor(options = {}) {
    this._doc = options.doc ?? globalThis.document ?? null;
    this._win = options.win ?? globalThis.window ?? null;
    this._mountParent = options.mountParent ?? this._doc?.body ?? null;
    this._injectedRouter = options.router ?? null;
    this._injectedAppCommands = options.appCommands ?? null;
    this._getVoiceBridge = options.getVoiceBridge ?? null;
    this._highlightTarget = options.highlightTarget ?? highlightVoiceOsConfirmTarget;
    this._onOpenChange = typeof options.onOpenChange === 'function' ? options.onOpenChange : null;
    this._minThinkingMsOption = options.minThinkingMs;

    this._open = false;
    this._destroyed = false;
    /** @type {VoiceOsBarState} */
    this._state = 'idle';
    this._statusKey = '';
    this._statusCustomText = '';
    this._transcript = '';
    this._helpAnswer = '';
    this._helpJumpLabel = '';
    /** @type {(() => void) | null} */
    this._helpJumpHandler = null;
    this._voiceSessionSeq = 0;
    this._routeSeq = 0;
    /** @type {(() => void) | null} */
    this._unsubVoiceStatus = null;
    /** @type {(() => void) | null} */
    this._unsubVoicePartial = null;
    /** @type {(() => void) | null} */
    this._unsubVoiceFinal = null;
    /** @type {{ cancel: () => void } | null} */
    this._highlightHandle = null;

    this.root = null;
    this.micBtn = null;
    this.inputEl = null;
    this.sendBtn = null;
    this.closeBtn = null;
    this.transcriptEl = null;
    this.statusEl = null;
    this.statusTextEl = null;
    this.thinkingDotsEl = null;
    this.helpCardEl = null;
    this.helpAnswerEl = null;
    this.helpJumpBtn = null;

    if (this._doc && this._mountParent) {
      this._buildDom();
    }

    this._onKeyDown = (event) => this._handleGlobalKeyDown(event);
    this._win?.addEventListener?.('keydown', this._onKeyDown);
    // T163 global shortcut: the desktop bridge dispatches { type: 'summon' }.
    this._onVoiceOsSummon = (event) => {
      const detail = event?.detail;
      if (!detail || detail.type !== 'summon') return;
      try {
        this.handleSummon(detail);
      } catch {
        // Never throw out of a window event listener.
      }
    };
    this._win?.addEventListener?.(VOICE_OS_EVENT_NAME, this._onVoiceOsSummon);
    this._unsubLocale = onLocaleChange(() => this._applyCopy());
    this._applyCopy();
    this._render();
  }

  _buildDom() {
    const doc = this._doc;
    const root = doc.createElement('div');
    root.id = GLOBAL_VOICE_OS_BAR_ID;
    root.className = 'ft-voice-os-bar samatia-washi-panel samatia-wood-frame';
    root.dataset.testid = GLOBAL_VOICE_OS_BAR_ID;
    root.dataset.voiceOsState = 'idle';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'false');
    root.hidden = true;

    const row = doc.createElement('div');
    row.className = 'ft-voice-os-bar__row';

    const micBtn = doc.createElement('button');
    micBtn.type = 'button';
    micBtn.className = 'ft-voice-os-bar__mic';
    micBtn.dataset.testid = 'ft-voice-os-mic-btn';
    micBtn.setAttribute('aria-pressed', 'false');
    micBtn.innerHTML = MIC_ICON_SVG;
    micBtn.addEventListener?.('click', () => {
      void this._toggleVoiceListening();
    });

    const inputEl = doc.createElement('input');
    inputEl.type = 'text';
    inputEl.className = 'ft-voice-os-bar__input';
    inputEl.dataset.testid = 'ft-voice-os-input';
    inputEl.setAttribute('autocomplete', 'off');
    inputEl.setAttribute('spellcheck', 'false');
    inputEl.addEventListener?.('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault?.();
        void this.submitText(inputEl.value, 'text');
      }
    });

    const sendBtn = doc.createElement('button');
    sendBtn.type = 'button';
    sendBtn.className = 'ft-voice-os-bar__send';
    sendBtn.dataset.testid = 'ft-voice-os-send-btn';
    sendBtn.addEventListener?.('click', () => {
      void this.submitText(inputEl.value, 'text');
    });

    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ft-voice-os-bar__close';
    closeBtn.dataset.testid = 'ft-voice-os-close-btn';
    closeBtn.textContent = '×';
    closeBtn.addEventListener?.('click', () => this.close());

    appendNodes(row, micBtn, inputEl, sendBtn, closeBtn);

    const transcriptEl = doc.createElement('p');
    transcriptEl.className = 'ft-voice-os-bar__transcript';
    transcriptEl.dataset.testid = 'ft-voice-os-transcript';
    transcriptEl.hidden = true;

    const statusEl = doc.createElement('div');
    statusEl.className = 'ft-voice-os-bar__status';
    statusEl.dataset.testid = 'ft-voice-os-status';
    statusEl.setAttribute('role', 'status');
    statusEl.setAttribute('aria-live', 'polite');
    statusEl.hidden = true;

    const thinkingDotsEl = doc.createElement('span');
    thinkingDotsEl.className = 'ft-voice-os-bar__thinking-dots';
    thinkingDotsEl.setAttribute('aria-hidden', 'true');
    thinkingDotsEl.hidden = true;
    for (let i = 0; i < 3; i += 1) {
      const dot = doc.createElement('span');
      appendNodes(thinkingDotsEl, dot);
    }

    const statusTextEl = doc.createElement('span');
    statusTextEl.className = 'ft-voice-os-bar__status-text';
    statusTextEl.dataset.testid = 'ft-voice-os-status-text';
    appendNodes(statusEl, thinkingDotsEl, statusTextEl);

    const helpCardEl = doc.createElement('div');
    helpCardEl.className = 'ft-voice-os-bar__help-card';
    helpCardEl.dataset.testid = 'ft-voice-os-help-card';
    helpCardEl.hidden = true;

    const helpAnswerEl = doc.createElement('p');
    helpAnswerEl.className = 'ft-voice-os-bar__help-answer';
    helpAnswerEl.dataset.testid = 'ft-voice-os-help-answer';

    const helpActions = doc.createElement('div');
    helpActions.className = 'ft-voice-os-bar__help-actions';

    const helpJumpBtn = doc.createElement('button');
    helpJumpBtn.type = 'button';
    helpJumpBtn.className = 'ft-voice-os-bar__help-jump';
    helpJumpBtn.dataset.testid = 'ft-voice-os-help-jump-btn';
    helpJumpBtn.hidden = true;
    helpJumpBtn.addEventListener?.('click', () => {
      if (typeof this._helpJumpHandler === 'function') {
        this._helpJumpHandler();
      }
    });

    appendNodes(helpActions, helpJumpBtn);
    appendNodes(helpCardEl, helpAnswerEl, helpActions);

    appendNodes(root, row, transcriptEl, statusEl, helpCardEl);
    appendNodes(this._mountParent, root);

    this.root = root;
    this.micBtn = micBtn;
    this.inputEl = inputEl;
    this.sendBtn = sendBtn;
    this.closeBtn = closeBtn;
    this.transcriptEl = transcriptEl;
    this.statusEl = statusEl;
    this.statusTextEl = statusTextEl;
    this.thinkingDotsEl = thinkingDotsEl;
    this.helpCardEl = helpCardEl;
    this.helpAnswerEl = helpAnswerEl;
    this.helpJumpBtn = helpJumpBtn;
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  focusInput() {
    if (this._destroyed) return;
    this.inputEl?.focus?.();
  }

  open() {
    if (this._destroyed || !this.root) return;
    if (!this._open) {
      this._open = true;
      this.root.hidden = false;
      this._onOpenChange?.(true);
    }
    this.focusInput();
  }

  close() {
    if (this._destroyed || !this.root) return;
    const wasOpen = this._open;
    this._open = false;
    this.root.hidden = true;
    void this._cancelVoiceSession();
    if (wasOpen) {
      this._onOpenChange?.(false);
    }
  }

  toggle() {
    if (this._open) this.close();
    else this.open();
  }

  _isOfficeMuted() {
    try {
      const storage = resolveYinSpeechStorage(undefined, this._win ?? globalThis);
      return isOfficeGlobalMuteEnabled(storage) === true;
    } catch {
      return false;
    }
  }

  /**
   * T163 summon (global shortcut). Always opens the bar and keeps it open —
   * never toggles it closed. Starts listening only when autoListen is set,
   * the office true-mute (T139) is off, and a desktop voice bridge exists.
   * Otherwise (or if capture fails) shows the calm notice inside the open bar
   * and focuses the text input so the user can type right away.
   *
   * @param {{ autoListen?: boolean }} [detail]
   */
  handleSummon(detail = {}) {
    if (this._destroyed || !this.root) return;
    this.open();
    const autoListen = detail?.autoListen !== false;
    if (!autoListen || this._isOfficeMuted()) {
      this.inputEl?.focus?.();
      return;
    }
    if (this._state === 'listening' || this._state === 'transcribing' || this._state === 'thinking') {
      return;
    }
    const bridge = this._resolveVoiceBridge();
    if (!bridge || typeof bridge.start !== 'function') {
      this._setState('error', { statusKey: 'VOICE_OS_VOICE_UNAVAILABLE' });
      this.open();
      this.inputEl?.focus?.();
      return;
    }
    void Promise.resolve(this._startVoiceListening()).then(
      () => this._keepOpenAfterSummonListen(),
      () => this._keepOpenAfterSummonListen()
    );
  }

  _keepOpenAfterSummonListen() {
    if (this._destroyed) return;
    this.open();
    if (this._state !== 'listening') this.inputEl?.focus?.();
  }

  /**
   * Update locale and re-render localized UI strings.
   *
   * @param {string} [locale]
   */
  setLocale(locale) {
    if (typeof locale === 'string' && locale.trim()) {
      try {
        setAppLocale(locale.trim());
      } catch {
        // Ignore unknown locale values and repaint with current i18n locale.
      }
    }
    this._applyCopy();
    this._render();
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this._open = false;
    void this._cancelVoiceSession();
    this._clearHighlight();
    this._win?.removeEventListener?.('keydown', this._onKeyDown);
    if (this._onVoiceOsSummon) {
      this._win?.removeEventListener?.(VOICE_OS_EVENT_NAME, this._onVoiceOsSummon);
      this._onVoiceOsSummon = null;
    }
    if (typeof this._unsubLocale === 'function') {
      this._unsubLocale();
      this._unsubLocale = null;
    }
    this.root?.remove?.();
    this.root = null;
  }

  /**
   * @param {KeyboardEvent} event
   */
  _handleGlobalKeyDown(event) {
    if (this._destroyed || !event) return;
    if (event.isComposing) return;
    const key = String(event.key || '');
    if (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      key.toLowerCase() === 'k'
    ) {
      event.preventDefault?.();
      this.toggle();
      return;
    }
    if (key === 'Escape' && this._open) {
      event.preventDefault?.();
      event.stopPropagation?.();
      this.close();
    }
  }

  _resolveRouter() {
    return this._injectedRouter ?? this._win?.__SAMATIA_VOICE_OS_ROUTER__ ?? null;
  }

  _resolveAppCommands() {
    return this._injectedAppCommands ?? this._win?.__SAMATIA_APP_COMMANDS__ ?? null;
  }

  _resolveVoiceBridge() {
    if (typeof this._getVoiceBridge === 'function') {
      return this._getVoiceBridge();
    }
    return getVoiceInputBridge(this._win ?? globalThis);
  }

  _clearVoiceSubscriptions() {
    if (typeof this._unsubVoiceStatus === 'function') {
      this._unsubVoiceStatus();
      this._unsubVoiceStatus = null;
    }
    if (typeof this._unsubVoicePartial === 'function') {
      this._unsubVoicePartial();
      this._unsubVoicePartial = null;
    }
    if (typeof this._unsubVoiceFinal === 'function') {
      this._unsubVoiceFinal();
      this._unsubVoiceFinal = null;
    }
  }

  async _cancelVoiceSession() {
    const wasActive = this._state === 'listening' || this._state === 'transcribing';
    this._voiceSessionSeq += 1;
    this._clearVoiceSubscriptions();
    if (!wasActive) return;
    const bridge = this._resolveVoiceBridge();
    if (bridge && typeof bridge.stop === 'function') {
      try {
        await bridge.stop();
      } catch {
        // Ignore stop errors during cancel/close.
      }
    }
    if (!this._destroyed && (this._state === 'listening' || this._state === 'transcribing')) {
      this._setState('idle', { statusKey: '', customText: '' });
    }
  }

  async _toggleVoiceListening() {
    if (this._destroyed) return;
    if (this._state === 'listening') {
      await this._stopVoiceListening();
      return;
    }
    if (this._state === 'transcribing' || this._state === 'thinking') return;
    await this._startVoiceListening();
  }

  async _startVoiceListening() {
    const bridge = this._resolveVoiceBridge();
    if (!bridge || typeof bridge.start !== 'function') {
      this._setState('error', { statusKey: 'VOICE_OS_VOICE_UNAVAILABLE' });
      this.inputEl?.focus?.();
      return;
    }

    const sessionId = ++this._voiceSessionSeq;
    this._clearHelpCard();
    this._transcript = '';
    this._setState('listening', { statusKey: 'VOICE_OS_STATUS_LISTENING' });
    this._bindVoiceBridgeEvents(bridge, sessionId);

    try {
      const result = await bridge.start(voiceInputBridgeLocaleOptions(getLocale()));
      if (this._destroyed || sessionId !== this._voiceSessionSeq) return;
      if (result && result.ok === false) {
        this._clearVoiceSubscriptions();
        const msg = this._localizeVoiceError(result.userMessage || result.error);
        this._setState('error', { customText: msg });
        this.inputEl?.focus?.();
        dispatchVoiceOsEvent(
          { type: 'error', source: 'voice', code: 'voice_start_failed' },
          this._win
        );
      }
    } catch {
      if (this._destroyed || sessionId !== this._voiceSessionSeq) return;
      this._clearVoiceSubscriptions();
      this._setState('error', { statusKey: 'VOICE_OS_ERROR_GENERIC' });
      this.inputEl?.focus?.();
      dispatchVoiceOsEvent(
        { type: 'error', source: 'voice', code: 'voice_start_exception' },
        this._win
      );
    }
  }

  async _stopVoiceListening() {
    const bridge = this._resolveVoiceBridge();
    const sessionId = this._voiceSessionSeq;
    this._clearVoiceSubscriptions();
    if (!bridge || typeof bridge.stop !== 'function') {
      this._setState('idle', { statusKey: '', customText: '' });
      return;
    }

    this._setState('transcribing', { statusKey: 'VOICE_OS_STATUS_TRANSCRIBING' });
    try {
      const result = await bridge.stop();
      if (this._destroyed || sessionId !== this._voiceSessionSeq) return;
      if (result && result.ok === false) {
        const msg = this._localizeVoiceError(result.userMessage || result.error);
        this._setState('error', { customText: msg });
        dispatchVoiceOsEvent(
          { type: 'error', source: 'voice', code: 'voice_stop_failed' },
          this._win
        );
        return;
      }
      const finalTranscript = String(
        (result && (result.transcript || result.text)) || this._transcript || ''
      ).trim();
      if (!finalTranscript) {
        this._setState('error', { statusKey: 'VOICE_OS_VOICE_NO_SPEECH' });
        return;
      }
      this._updateLiveTranscript(finalTranscript);
      await this.submitText(finalTranscript, 'voice');
    } catch {
      if (this._destroyed || sessionId !== this._voiceSessionSeq) return;
      this._setState('error', { statusKey: 'VOICE_OS_ERROR_GENERIC' });
      dispatchVoiceOsEvent(
        { type: 'error', source: 'voice', code: 'voice_stop_exception' },
        this._win
      );
    }
  }

  /**
   * @param {ReturnType<typeof getVoiceInputBridge>} bridge
   * @param {number} sessionId
   */
  _bindVoiceBridgeEvents(bridge, sessionId) {
    this._clearVoiceSubscriptions();
    if (!bridge) return;

    if (typeof bridge.onStatus === 'function') {
      this._unsubVoiceStatus = bridge.onStatus((snapshot) => {
        if (this._destroyed || sessionId !== this._voiceSessionSeq) return;
        if (!snapshot || typeof snapshot !== 'object') return;
        const partial = snapshot.partial ?? snapshot.transcript ?? snapshot.hypothesis;
        if (typeof partial === 'string' && partial.trim()) {
          const folded = foldVoiceRecognitionHypothesis(this._transcript, partial);
          this._updateLiveTranscript(folded.text);
        }
        const status = String(snapshot.status || '');
        if (status === 'transcribing') {
          this._setState('transcribing', { statusKey: 'VOICE_OS_STATUS_TRANSCRIBING' });
        } else if (status === 'error') {
          this._clearVoiceSubscriptions();
          const msg = this._localizeVoiceError(snapshot.error);
          this._setState('error', { customText: msg });
          dispatchVoiceOsEvent(
            { type: 'error', source: 'voice', code: 'voice_status_error' },
            this._win
          );
        }
      });
    }

    if (typeof bridge.onPartial === 'function') {
      this._unsubVoicePartial = bridge.onPartial((text) => {
        if (this._destroyed || sessionId !== this._voiceSessionSeq) return;
        const incoming = typeof text === 'string' ? text : String(text?.transcript || text?.text || '');
        if (incoming.trim()) {
          const folded = foldVoiceRecognitionHypothesis(this._transcript, incoming);
          this._updateLiveTranscript(folded.text);
        }
      });
    }

    if (typeof bridge.onFinal === 'function') {
      this._unsubVoiceFinal = bridge.onFinal((text) => {
        if (this._destroyed || sessionId !== this._voiceSessionSeq) return;
        const finalText = (
          typeof text === 'string' ? text : String(text?.transcript || text?.text || '')
        ).trim();
        if (!finalText) return;
        this._clearVoiceSubscriptions();
        this._updateLiveTranscript(finalText);
        void this.submitText(finalText, 'voice');
      });
    }
  }

  /**
   * @param {string} text
   */
  _updateLiveTranscript(text) {
    this._transcript = String(text || '').trim();
    if (this.inputEl) {
      this.inputEl.value = this._transcript;
    }
    this._render();
  }

  /**
   * @param {unknown} rawMessage
   * @returns {string}
   */
  _localizeVoiceError(rawMessage) {
    const localized = localizeVoiceInputDesktopMessage(rawMessage, getLocale());
    if ('key' in localized && localized.key) {
      return t(localized.key);
    }
    return localized.text || t('VOICE_OS_ERROR_GENERIC');
  }

  /**
   * Submit a text or voice transcript to the mounted Voice OS router.
   *
   * @param {string} rawText
   * @param {'voice' | 'text'} [source]
   * @returns {Promise<void>}
   */
  _getMinThinkingMs() {
    if (typeof this._minThinkingMsOption === 'number' && Number.isFinite(this._minThinkingMsOption)) {
      return Math.max(0, this._minThinkingMsOption);
    }
    try {
      if (this._win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true) {
        return 0;
      }
    } catch {
      // ignore
    }
    return VOICE_OS_DEFAULT_MIN_THINKING_MS;
  }

  /**
   * Run an async function while recording any Voice OS event types already
   * emitted on `this._win` (e.g. by K1's `voiceOsRuntimeInstall`), so K2
   * never double-emits events to K3's speech loop.
   *
   * @template T
   * @param {() => Promise<T>} fn
   * @returns {Promise<{ value: T, emitted: Set<string> }>}
   */
  async _captureVoiceOsEvents(fn) {
    const emitted = new Set();
    const win = this._win;
    const listener = (event) => {
      const type = event?.detail?.type;
      if (typeof type === 'string' && type) emitted.add(type);
    };
    win?.addEventListener?.(VOICE_OS_EVENT_NAME, listener);
    try {
      const value = await fn();
      return { value, emitted };
    } finally {
      win?.removeEventListener?.(VOICE_OS_EVENT_NAME, listener);
    }
  }

  async _awaitMinThinkingWindow(startMs, reqId) {
    const minMs = this._getMinThinkingMs();
    if (minMs <= 0) return true;
    const remaining = minMs - (Date.now() - startMs);
    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }
    return !this._destroyed && reqId === this._routeSeq;
  }

  async _executeCommand(commandId, params = {}) {
    const router = this._resolveRouter();
    const commands = this._resolveAppCommands();
    if (router && typeof router === 'object' && typeof router.execute === 'function') {
      return await this._captureVoiceOsEvents(() => router.execute(commandId, params));
    }
    if (commands && typeof commands === 'object') {
      if (typeof commands.execute === 'function') {
        return await this._captureVoiceOsEvents(() => commands.execute(commandId, params));
      }
      if (typeof commands[commandId] === 'function') {
        return await this._captureVoiceOsEvents(async () => {
          const out = await commands[commandId](params);
          return out && typeof out === 'object' ? out : { ok: out !== false, commandId, params };
        });
      }
      if (typeof commands.run === 'function') {
        return await this._captureVoiceOsEvents(async () => {
          const out = await commands.run(commandId, params);
          return out && typeof out === 'object' ? out : { ok: out !== false, commandId, params };
        });
      }
    }
    return { value: null, emitted: new Set() };
  }

  async submitText(rawText, source = 'text') {
    if (this._destroyed) return;
    const text = String(rawText || '').trim();
    if (!text) return;

    this._clearHelpCard();
    this._clearHighlight();
    const router = this._resolveRouter();
    if (!router) {
      this._setState('error', { statusKey: 'VOICE_OS_ROUTER_UNAVAILABLE' });
      dispatchVoiceOsEvent(
        { type: 'error', text, source, code: 'router_unavailable' },
        this._win
      );
      return;
    }

    const reqId = ++this._routeSeq;
    const thinkingStartMs = Date.now();
    this._setState('thinking', { statusKey: 'VOICE_OS_STATUS_THINKING' });

    let result;
    let emittedDuringRoute = new Set();
    try {
      const captured = await this._captureVoiceOsEvents(() =>
        invokeVoiceOsRouter(router, text, {
          locale: getLocale(),
          source,
          appCommands: this._resolveAppCommands()
        })
      );
      result = captured.value;
      emittedDuringRoute = captured.emitted;
    } catch {
      if (!(await this._awaitMinThinkingWindow(thinkingStartMs, reqId))) return;
      this._setState('error', { statusKey: 'VOICE_OS_ERROR_GENERIC' });
      dispatchVoiceOsEvent(
        { type: 'error', text, source, code: 'router_exception' },
        this._win
      );
      return;
    }

    if (!(await this._awaitMinThinkingWindow(thinkingStartMs, reqId))) return;
    await this._applyRouterResult(result, text, source, emittedDuringRoute, reqId);
  }

  /**
   * @param {unknown} rawResult
   * @param {string} text
   * @param {'voice' | 'text'} source
   */
  _applyConfirmHighlight(target, commandId, label) {
    if (!target) return;
    this._highlightHandle = this._highlightTarget(target, {
      commandId,
      actionId: commandId,
      command: commandId,
      label: String(label || ''),
      doc: this._doc,
      win: this._win,
      onCompleted: () => {
        if (!this._destroyed) {
          this._setState('maintenance-completed', {
            statusKey: 'VOICE_OS_STATUS_MAINTENANCE_DONE'
          });
        }
      }
    });
  }

  async _applyRouterResult(rawResult, text, source, emittedDuringRoute = new Set(), reqId = this._routeSeq) {
    const res = rawResult && typeof rawResult === 'object' ? /** @type {Record<string, any>} */ (rawResult) : {};
    const kind = String(res.type || res.status || res.kind || '').trim();
    const command = String(res.commandId || res.command || res.actionId || res.intent || '').trim();
    const params = res.params && typeof res.params === 'object' ? res.params : {};

    // K1 canonical command contract: { kind: 'command', commandId, params, safety, requiresConfirmation, targetSelector }
    if (res.kind === 'command' && command) {
      const isConfirmGuided =
        res.safety === 'confirm-guided' ||
        res.requiresConfirmation === true ||
        res.confirmGuided === true ||
        res.requiresConfirm === true;

      let execResult = null;
      let emittedDuringExec = new Set();
      try {
        const execCaptured = await this._executeCommand(command, params);
        execResult = execCaptured.value;
        emittedDuringExec = execCaptured.emitted;
      } catch {
        if (this._destroyed || reqId !== this._routeSeq) return;
        if (!emittedDuringExec.has('error')) {
          dispatchVoiceOsEvent(
            { type: 'error', text, source, commandId: command, command, code: 'execute_exception' },
            this._win
          );
        }
        this._setState('error', { statusKey: 'VOICE_OS_ERROR_GENERIC' });
        return;
      }

      if (this._destroyed || reqId !== this._routeSeq) return;

      if (execResult && execResult.ok === false) {
        if (!emittedDuringExec.has('error')) {
          dispatchVoiceOsEvent(
            {
              type: 'error',
              text,
              source,
              commandId: command,
              command,
              reason: String(execResult.reason || 'execute_failed'),
              result: execResult
            },
            this._win
          );
        }
        this._setState('error', {
          statusKey: execResult.userMessage ? '' : 'VOICE_OS_ERROR_GENERIC',
          customText: execResult.userMessage ? String(execResult.userMessage) : ''
        });
        return;
      }

      if (isConfirmGuided || execResult?.safety === 'confirm-guided') {
        const target =
          execResult?.targetElement ||
          execResult?.targetSelector ||
          res.targetElement ||
          res.targetSelector ||
          res.confirmSelector ||
          res.target ||
          null;
        if (!emittedDuringExec.has('confirm-guided')) {
          dispatchVoiceOsEvent(
            {
              type: 'confirm-guided',
              text,
              source,
              commandId: command,
              command,
              actionId: String(res.actionId || command),
              safety: 'confirm-guided',
              targetSelector: typeof target === 'string' ? target : String(target?.dataset?.testid || ''),
              panelSelector: execResult?.panelSelector ?? null,
              params,
              result: execResult
            },
            this._win
          );
        }
        this._applyConfirmHighlight(target, command, res.label);
        this._setState('confirm-guided', {
          statusKey: res.message ? '' : 'VOICE_OS_STATUS_CONFIRM_GUIDED',
          customText: res.message ? String(res.message) : ''
        });
        this.close();
        return;
      }

      if (!emittedDuringRoute.has('understood') && res.emitUnderstood !== false) {
        dispatchVoiceOsEvent(
          { type: 'understood', text, source, commandId: command, command, params, safety: 'safe' },
          this._win
        );
      }
      if (!emittedDuringExec.has('executed')) {
        dispatchVoiceOsEvent(
          {
            type: 'executed',
            text,
            source,
            commandId: command,
            command,
            params,
            safety: 'safe',
            message: String(res.message || ''),
            result: execResult
          },
          this._win
        );
      }
      this._setState('executed', {
        statusKey: res.message ? '' : 'VOICE_OS_STATUS_EXECUTED',
        customText: res.message ? String(res.message) : ''
      });
      this.close();
      return;
    }

    // Legacy / direct confirm-guided mock shape
    if (
      kind === 'confirm-guided' ||
      res.confirmGuided === true ||
      res.requiresConfirm === true ||
      res.requiresConfirmation === true
    ) {
      const target = res.targetElement || res.targetSelector || res.confirmSelector || res.target || null;
      dispatchVoiceOsEvent(
        {
          type: 'confirm-guided',
          text,
          source,
          commandId: command,
          command,
          actionId: String(res.actionId || command),
          safety: 'confirm-guided',
          targetSelector: typeof target === 'string' ? target : String(target?.dataset?.testid || '')
        },
        this._win
      );
      this._applyConfirmHighlight(target, String(res.actionId || command), res.label);
      this._setState('confirm-guided', {
        statusKey: res.message ? '' : 'VOICE_OS_STATUS_CONFIRM_GUIDED',
        customText: res.message ? String(res.message) : ''
      });
      this.close();
      return;
    }

    // K1 canonical answer contract ({ kind: 'answer', answerText, actionCommandId, actionLabel, actionTargetSelector })
    // plus legacy help-answered shape.
    if (
      kind === 'answer' ||
      kind === 'help-answered' ||
      typeof res.answerText === 'string' ||
      typeof res.answer === 'string' ||
      typeof res.helpAnswer === 'string'
    ) {
      const answer = String(res.answerText || res.answer || res.helpAnswer || '').trim();
      const jumpLabel = String(res.actionLabel || res.jumpLabel || '');
      const actionCommandId = String(res.actionCommandId || res.jumpCommand || res.actionId || '').trim();
      this._helpAnswer = answer;
      this._helpJumpLabel = jumpLabel;
      this._helpJumpHandler = this._buildHelpJumpHandler(res);

      if (!emittedDuringRoute.has('help-answered')) {
        dispatchVoiceOsEvent(
          {
            type: 'help-answered',
            text,
            source,
            answer,
            answerText: answer,
            actionId: actionCommandId,
            actionCommandId
          },
          this._win
        );
      }
      this._setState('help-answered', {
        statusKey: 'VOICE_OS_STATUS_HELP_ANSWERED'
      });
      return;
    }

    if (kind === 'error' || res.ok === false) {
      if (!emittedDuringRoute.has('error')) {
        dispatchVoiceOsEvent(
          {
            type: 'error',
            text,
            source,
            code: String(res.code || res.error || 'router_error')
          },
          this._win
        );
      }
      this._setState('error', {
        statusKey: res.userMessage ? '' : 'VOICE_OS_ERROR_GENERIC',
        customText: res.userMessage ? String(res.userMessage) : ''
      });
      return;
    }

    if (kind === 'understood') {
      if (!emittedDuringRoute.has('understood')) {
        dispatchVoiceOsEvent(
          {
            type: 'understood',
            text,
            source,
            commandId: command,
            command,
            message: String(res.message || '')
          },
          this._win
        );
      }
      this._setState('understood', {
        statusKey: res.message ? '' : 'VOICE_OS_STATUS_UNDERSTOOD',
        customText: res.message ? String(res.message) : ''
      });
      return;
    }

    if (command && res.emitUnderstood !== false && !emittedDuringRoute.has('understood')) {
      dispatchVoiceOsEvent(
        { type: 'understood', text, source, commandId: command, command },
        this._win
      );
    }
    dispatchVoiceOsEvent(
      {
        type: 'executed',
        text,
        source,
        commandId: command,
        command,
        message: String(res.message || '')
      },
      this._win
    );
    this._setState('executed', {
      statusKey: res.message ? '' : 'VOICE_OS_STATUS_EXECUTED',
      customText: res.message ? String(res.message) : ''
    });
    this.close();
  }

  /**
   * @param {Record<string, any>} res
   * @returns {(() => void) | null}
   */
  _buildHelpJumpHandler(res) {
    if (typeof res.onJump === 'function') {
      return () => {
        res.onJump();
        this.close();
      };
    }
    if (typeof res.action === 'function') {
      return () => {
        res.action();
        this.close();
      };
    }
    const actionId = String(res.actionCommandId || res.jumpCommand || res.actionId || '').trim();
    const actionTargetSelector = String(res.actionTargetSelector || res.targetSelector || '').trim();
    if (actionId) {
      return () => {
        void (async () => {
          const { value: execRes } = await this._executeCommand(actionId, {});
          if (this._destroyed) return;
          if (execRes && execRes.ok === false) {
            this._setState('error', {
              statusKey: execRes.userMessage ? '' : 'VOICE_OS_ERROR_GENERIC',
              customText: execRes.userMessage ? String(execRes.userMessage) : ''
            });
            return;
          }
          const highlightSelector =
            execRes?.targetSelector || (execRes?.safety === 'confirm-guided' ? actionTargetSelector : actionTargetSelector);
          if (highlightSelector && (execRes?.safety === 'confirm-guided' || res.actionTargetSelector)) {
            this._applyConfirmHighlight(highlightSelector, actionId, res.actionLabel || res.jumpLabel || '');
            this._setState('confirm-guided', {
              statusKey: 'VOICE_OS_STATUS_CONFIRM_GUIDED'
            });
            this.close();
          } else if (execRes && execRes.ok !== false) {
            this._setState('executed', {
              statusKey: 'VOICE_OS_STATUS_EXECUTED'
            });
            this.close();
          }
        })();
      };
    }
    const selector = String(res.targetSelector || '').trim();
    if (selector && this._doc && typeof this._doc.querySelector === 'function') {
      return () => {
        const el = this._doc.querySelector(selector);
        el?.click?.();
        this.close();
      };
    }
    return null;
  }

  _clearHelpCard() {
    this._helpAnswer = '';
    this._helpJumpLabel = '';
    this._helpJumpHandler = null;
  }

  _clearHighlight() {
    if (this._highlightHandle) {
      this._highlightHandle.cancel();
      this._highlightHandle = null;
    } else {
      clearVoiceOsConfirmHighlight();
    }
  }

  /**
   * @param {VoiceOsBarState} state
   * @param {{ statusKey?: string, customText?: string }} [opts]
   */
  _setState(state, opts = {}) {
    this._state = state;
    if ('statusKey' in opts) this._statusKey = opts.statusKey || '';
    if ('customText' in opts) this._statusCustomText = opts.customText || '';
    this._render();
  }

  _applyCopy() {
    if (!this.root) return;
    this.root.setAttribute('aria-label', t('VOICE_OS_BAR_DIALOG_ARIA'));
    if (this.inputEl) {
      this.inputEl.placeholder = t('VOICE_OS_INPUT_PLACEHOLDER');
      this.inputEl.setAttribute('aria-label', t('VOICE_OS_INPUT_ARIA'));
    }
    if (this.sendBtn) {
      this.sendBtn.textContent = t('VOICE_OS_SEND_LABEL');
      this.sendBtn.setAttribute('aria-label', t('VOICE_OS_SEND_ARIA'));
    }
    if (this.closeBtn) {
      this.closeBtn.setAttribute('aria-label', t('VOICE_OS_CLOSE_ARIA'));
    }
    if (this.micBtn) {
      const listening = this._state === 'listening';
      this.micBtn.setAttribute(
        'aria-label',
        t(listening ? 'VOICE_OS_MIC_STOP_ARIA' : 'VOICE_OS_MIC_START_ARIA')
      );
    }
    if (this.helpJumpBtn) {
      this.helpJumpBtn.textContent = this._helpJumpLabel || t('VOICE_OS_HELP_JUMP_DEFAULT');
    }
  }

  _render() {
    if (!this.root) return;
    const listening = this._state === 'listening';
    const thinking = this._state === 'thinking';
    const busy = thinking || this._state === 'transcribing';

    this.root.dataset.voiceOsState = this._state;

    if (this.micBtn) {
      this.micBtn.classList?.toggle?.('is-listening', listening);
      this.micBtn.setAttribute('aria-pressed', listening ? 'true' : 'false');
      this.micBtn.setAttribute(
        'aria-label',
        t(listening ? 'VOICE_OS_MIC_STOP_ARIA' : 'VOICE_OS_MIC_START_ARIA')
      );
    }

    if (this.sendBtn) {
      this.sendBtn.disabled = busy;
    }

    if (this.transcriptEl) {
      const showTranscript = Boolean(this._transcript) && (listening || this._state === 'transcribing');
      this.transcriptEl.hidden = !showTranscript;
      this.transcriptEl.textContent = showTranscript ? this._transcript : '';
    }

    const statusText = this._statusCustomText || (this._statusKey ? t(this._statusKey) : '');
    if (this.statusEl && this.statusTextEl) {
      this.statusEl.hidden = !statusText;
      this.statusTextEl.textContent = statusText;
    }
    if (this.thinkingDotsEl) {
      this.thinkingDotsEl.hidden = !thinking;
    }

    if (this.helpCardEl && this.helpAnswerEl && this.helpJumpBtn) {
      const showHelp = this._state === 'help-answered' && Boolean(this._helpAnswer);
      this.helpCardEl.hidden = !showHelp;
      this.helpAnswerEl.textContent = showHelp ? this._helpAnswer : '';
      const hasJump = showHelp && typeof this._helpJumpHandler === 'function';
      this.helpJumpBtn.hidden = !hasJump;
      this.helpJumpBtn.textContent = this._helpJumpLabel || t('VOICE_OS_HELP_JUMP_DEFAULT');
    }
  }
}
