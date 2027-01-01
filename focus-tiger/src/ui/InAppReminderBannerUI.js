/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 应用内提醒横幅：#ui-overlay 顶部居中，非模态、可关闭。
 * 淡入淡出节奏供人工验收；状态流转由 inAppReminderBannerSession 单测覆盖。
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  REMINDER_GENTLE_WAITING_MESSAGE_KEY,
  noteInAppReminderBannerDisplayed,
  shouldNoteInAppReminderBannerDisplayed,
  isInAppReminderBannerPaintedVisible
} from '../core/reminderPreference.js';
import { Z } from './zIndexLayers.js';
import { RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY } from '../core/returnAfterGapWelcome.js';
import { createYinRequiredLineSpeech } from '../core/yinRequiredLineSpeech.js';
import {
  RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY
} from '../core/returnAfterGapWelcome.js';
import {
  isColdStartFirstCardVisible,
  shouldHoldHomeYinGreetingForColdStart
} from '../core/homeYinGreetingColdStartHold.js';

const FADE_MS = 280;
/**
 * Cold-start cards still unseen but none on screen this long → stop waiting
 * (a card that never opens must not silence the greeting for the whole visit).
 */
export const HOME_YIN_GREETING_COLD_START_WAIT_MS = 8000;
const COLD_START_POLL_MS = 250;
const SEASONAL_WHISPER_POLL_MS = 250;
const EMAIL_PROMPT_POLL_MS = 250;
const SEASONAL_WHISPER_ID = 'seasonal-theme-whisper';

/**
 * Mac widescreen (>= 900px): while the seasonal line (#seasonal-theme-whisper,
 * ~9.5s hold) is on screen, its CSS sets #in-app-reminder-banner to
 * visibility:hidden. The line only hides the banner visually; it never
 * dismisses it. Detect the line so a banner that tries to show meanwhile can
 * wait for it instead of being retracted for good.
 *
 * @param {Document | null | undefined} [doc]
 * @param {{ matchMedia?: Function, innerWidth?: number } | null | undefined} [win]
 * @returns {boolean}
 */
export function isSeasonalWhisperCoveringReminderBanner(
  doc = globalThis.document,
  win = globalThis.window
) {
  try {
    const el = doc?.getElementById?.(SEASONAL_WHISPER_ID);
    if (!el || el.hidden || el.isConnected === false) return false;
    if (el.classList?.contains('is-visible') !== true) return false;
    if (typeof win?.matchMedia === 'function') {
      return win.matchMedia('(min-width: 900px)').matches === true;
    }
    return Number(win?.innerWidth) >= 900;
  } catch {
    return false;
  }
}

/**
 * Visible email sit-complete prompt covers the reminder strip (wide or narrow).
 * Treat as covering so `shown` is not written while the prompt is on screen.
 *
 * @param {Document | null | undefined} [doc]
 * @returns {boolean}
 */
export function isEmailJourneySitCompletePromptCoveringReminder(
  doc = globalThis.document
) {
  try {
    const el = doc?.getElementById?.('email-journey-sit-complete-prompt');
    if (!el || el.hidden) return false;
    return el.classList?.contains('is-visible') === true;
  } catch {
    return false;
  }
}

export class InAppReminderBannerUI {
  /**
   * @param {HTMLElement} overlayRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onDismiss]
   */
  constructor(overlayRoot, handlers = {}) {
    this.handlers = handlers;
    this._visible = false;
    this._messageKey = REMINDER_GENTLE_WAITING_MESSAGE_KEY;
    this._hideTimer = null;
    /** Yin speaks the home greeting / return-after-gap welcome while shown. */
    this._yinSpeech = handlers.yinSpeech ?? createYinRequiredLineSpeech();
    /** Text already spoken for the current visible stretch (no repeats). */
    this._yinSpokenText = null;
    this._yinSpeakQueued = false;
    /** Greeting deferred until cold-start first cards are gone. */
    this._coldStartHoldTimer = null;
    this._coldStartHoldIdleSince = null;
    /** Visit marker written when the greeting was displayed (to undo if covered). */
    this._greetingShownMarker = null;
    /** Wait for unseen cards expired: only an on-screen card holds now. */
    this._coldStartWaitExpired = false;
    /** Banner kept owed while the seasonal line hides it (wide screens). */
    this._seasonalWhisperHoldTimer = null;
    this._seasonalWhisperHoldKey = null;
    this._retractingForSeasonalWhisper = false;
    /** Banner kept owed while the email sit-complete (backup) prompt covers it. */
    this._emailPromptHoldTimer = null;
    this._emailPromptHoldKey = null;
    /** True while this banner hides itself because the backup prompt covers it. */
    this._retractingForEmailPrompt = false;

    this.element = document.createElement('div');
    this.element.id = 'in-app-reminder-banner';
    this.element.className = 'in-app-reminder-banner';
    this.element.setAttribute('role', 'status');
    this.element.setAttribute('aria-live', 'polite');
    this.element.hidden = true;

    this.messageEl = document.createElement('p');
    this.messageEl.className = 'in-app-reminder-banner__message';

    this.dismissBtn = document.createElement('button');
    this.dismissBtn.type = 'button';
    this.dismissBtn.id = 'in-app-reminder-banner-dismiss';
    this.dismissBtn.className = 'in-app-reminder-banner__dismiss';
    this.dismissBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.handlers.onDismiss?.();
    });

    this.element.append(this.messageEl, this.dismissBtn);
    overlayRoot.appendChild(this.element);

    this._unsubLocale = onLocaleChange(() => this._refreshCopy());
    this._injectStyles();
    this._refreshCopy();
  }

  isVisible() {
    return this._visible;
  }

  /**
   * @param {string} [messageKey]
   */
  show(messageKey = REMINDER_GENTLE_WAITING_MESSAGE_KEY) {
    const key = messageKey || REMINDER_GENTLE_WAITING_MESSAGE_KEY;
    // SC-03: no automatic idle or startup greeting bubble over Yin.
    if (
      key === REMINDER_GENTLE_WAITING_MESSAGE_KEY ||
      key === RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY
    ) {
      this._stopSeasonalWhisperHold();
      this._stopEmailPromptHold();
      this._stopColdStartHold();
      if (this._visible) this.hide({ immediate: true });
      this.element.hidden = true;
      this.element.classList.remove('is-visible');
      this.messageEl.textContent = '';
      return;
    }
    this._stopSeasonalWhisperHold();
    this._stopEmailPromptHold();
    if (
      key === RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY &&
      this._coldStartGreetingHeld()
    ) {
      // Cold-start cover / first cards still up or still due: do not show,
      // do not speak, do not mark shown. Released by the hold poll.
      this._messageKey = key;
      this._startColdStartHold();
      return;
    }
    this._stopColdStartHold();
    window.clearTimeout(this._hideTimer);
    this._hideTimer = null;
    const wasVisible = this._visible;
    this._messageKey = key;
    try {
      globalThis.__inAppReminderBannerMessageKey = this._messageKey;
    } catch {
      // ignore
    }
    this._refreshCopy();
    this.element.hidden = false;
    this._visible = true;
    requestAnimationFrame(() => {
      this.element.classList.add('is-visible');
      if (
        !shouldNoteInAppReminderBannerDisplayed(this.element) ||
        isEmailJourneySitCompletePromptCoveringReminder()
      ) {
        // Covered only by the seasonal line (CSS visibility:hidden on wide
        // screens): keep it owed and show it once the line leaves.
        const whisperOnly =
          isSeasonalWhisperCoveringReminderBanner(this.element.ownerDocument) &&
          !isInAppReminderBannerPaintedVisible(this.element) &&
          !isEmailJourneySitCompletePromptCoveringReminder();
        this._retractingForSeasonalWhisper = whisperOnly;
        try {
          this.hide({ silent: true });
        } finally {
          this._retractingForSeasonalWhisper = false;
        }
        if (whisperOnly) this._startSeasonalWhisperHold(key);
        // Covered by the backup prompt: keep it owed and show it once the
        // prompt closes / yields (the prompt's own resync may find the
        // greeting no longer eligible, so the banner re-shows it itself).
        if (isEmailJourneySitCompletePromptCoveringReminder(this.element.ownerDocument)) {
          this._startEmailPromptHold(key);
          if (key === RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY) {
            this._clearGreetingShownMarkerIfOwn();
          }
        }
        return;
      }
      if (!wasVisible) {
        noteInAppReminderBannerDisplayed(null, this._messageKey);
        if (this._messageKey === RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY) {
          this._greetingShownMarker = readGreetingShownMarker();
        }
      }
      if (
        this._messageKey === RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY &&
        this._coldStartGreetingHeld()
      ) {
        // A cold-start card landed in the same frame: take the greeting back.
        this._retractGreetingForColdStart();
        return;
      }
      this._maybeSpeakHomeYinGreeting();
    });
  }

  /**
   * PO 2026-12-21: the four-tier home Yin greeting (tier 4 = return-after-gap
   * welcome) all ride this one banner and this one message key, so one hook
   * speaks each shown line exactly once. Other reminder banners stay silent.
   */
  _maybeSpeakHomeYinGreeting() {
    try {
      if (!this._visible || this.element.hidden) return;
      if (this._messageKey !== RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY) return;
      if (!this.element.classList.contains('is-visible')) return;
      const text = String(this.messageEl.textContent || '').trim();
      if (!text || text === this._yinSpokenText) return;
      this._yinSpokenText = text;
      this._yinSpeech?.start?.(text);
    } catch {
      /* speech is optional */
    }
  }

  _stopYinSpeech() {
    this._yinSpokenText = null;
    try {
      this._yinSpeech?.stop?.();
    } catch {
      /* speech is optional */
    }
  }

  _coldStartGreetingHeld() {
    if (isColdStartFirstCardVisible()) {
      // A card is on screen: it will be closed, so a later wait starts fresh.
      this._coldStartWaitExpired = false;
      return true;
    }
    if (this._coldStartWaitExpired) return false;
    return shouldHoldHomeYinGreetingForColdStart();
  }

  _startColdStartHold() {
    if (this._coldStartHoldTimer != null) return;
    this._coldStartHoldIdleSince = null;
    this._coldStartHoldTimer = window.setInterval(
      () => this._pollColdStartHold(),
      COLD_START_POLL_MS
    );
  }

  _stopColdStartHold() {
    if (this._coldStartHoldTimer != null) {
      window.clearInterval(this._coldStartHoldTimer);
      this._coldStartHoldTimer = null;
    }
    this._coldStartHoldIdleSince = null;
  }

  _pollColdStartHold() {
    try {
      if (isColdStartFirstCardVisible()) {
        this._coldStartHoldIdleSince = null;
        return;
      }
      if (shouldHoldHomeYinGreetingForColdStart()) {
        // Cards unseen but not on screen yet (may still be about to open).
        const now = Date.now();
        if (this._coldStartHoldIdleSince == null) {
          this._coldStartHoldIdleSince = now;
          return;
        }
        if (now - this._coldStartHoldIdleSince < HOME_YIN_GREETING_COLD_START_WAIT_MS) {
          return;
        }
        this._coldStartWaitExpired = true;
      }
      this._stopColdStartHold();
      this.show(RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY);
    } catch {
      this._stopColdStartHold();
    }
  }

  /** Greeting was painted but a cold-start card covers it: undo "shown". */
  _retractGreetingForColdStart() {
    this.hide({ silent: true });
    try {
      const storage = globalThis.localStorage ?? null;
      if (
        storage &&
        this._greetingShownMarker &&
        storage.getItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY) ===
          this._greetingShownMarker
      ) {
        storage.removeItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
    this._greetingShownMarker = null;
    this._startColdStartHold();
  }

  /**
   * @param {{ immediate?: boolean, silent?: boolean }} [opts]
   *   `silent` 与 `immediate` 同义（忙时/状态切走时不播淡出）。
   */
  hide({ immediate = false, silent = false } = {}) {
    if (
      !this._retractingForEmailPrompt &&
      isEmailJourneySitCompletePromptCoveringReminder(this.element.ownerDocument) &&
      (this._visible || this._seasonalWhisperHoldKey || this._emailPromptHoldKey)
    ) {
      // The backup prompt mounted over a shown banner (it calls
      // banner.hide) or a sync hid it while the prompt is up: keep it owed.
      const owedKey =
        this._emailPromptHoldKey ||
        (this._visible ? this._messageKey : null) ||
        this._seasonalWhisperHoldKey;
      this._retractingForEmailPrompt = true;
      try {
        this.hide({ immediate, silent });
      } finally {
        this._retractingForEmailPrompt = false;
      }
      if (owedKey) {
        this._startEmailPromptHold(owedKey);
        // Release the "shown" marker now so the reminder sync that runs when
        // the prompt closes still finds the greeting eligible.
        if (owedKey === RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY) {
          this._clearGreetingShownMarkerIfOwn();
        }
      }
      return;
    }
    if (!this._retractingForEmailPrompt) this._stopEmailPromptHold();
    if (!this._retractingForSeasonalWhisper) this._stopSeasonalWhisperHold();
    if (
      this._visible &&
      this._messageKey === RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY &&
      isColdStartFirstCardVisible()
    ) {
      // Hidden only because a cold-start card covers home: keep it owed.
      window.clearTimeout(this._hideTimer);
      this._hideTimer = null;
      this._visible = false;
      try {
        delete globalThis.__inAppReminderBannerMessageKey;
      } catch {
        // ignore
      }
      this.element.classList.remove('is-visible');
      this.element.hidden = true;
      this._stopYinSpeech();
      try {
        const storage = globalThis.localStorage ?? null;
        if (
          storage &&
          this._greetingShownMarker &&
          storage.getItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY) ===
            this._greetingShownMarker
        ) {
          storage.removeItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY);
        }
      } catch {
        // ignore
      }
      this._greetingShownMarker = null;
      this._startColdStartHold();
      return;
    }
    window.clearTimeout(this._hideTimer);
    this._hideTimer = null;
    this._visible = false;
    try {
      delete globalThis.__inAppReminderBannerMessageKey;
    } catch {
      // ignore
    }
    this.element.classList.remove('is-visible');
    this._stopYinSpeech();
    if (immediate || silent) {
      this.element.hidden = true;
      return;
    }
    this._hideTimer = window.setTimeout(() => {
      if (!this._visible) this.element.hidden = true;
      this._hideTimer = null;
    }, FADE_MS);
  }

  _startSeasonalWhisperHold(key) {
    this._seasonalWhisperHoldKey = key;
    if (this._seasonalWhisperHoldTimer != null) return;
    this._seasonalWhisperHoldTimer = window.setInterval(
      () => this._pollSeasonalWhisperHold(),
      SEASONAL_WHISPER_POLL_MS
    );
  }

  _stopSeasonalWhisperHold() {
    if (this._seasonalWhisperHoldTimer != null) {
      window.clearInterval(this._seasonalWhisperHoldTimer);
      this._seasonalWhisperHoldTimer = null;
    }
    this._seasonalWhisperHoldKey = null;
  }

  _startEmailPromptHold(key) {
    this._emailPromptHoldKey = key;
    if (this._emailPromptHoldTimer != null) return;
    this._emailPromptHoldTimer = window.setInterval(
      () => this._pollEmailPromptHold(),
      EMAIL_PROMPT_POLL_MS
    );
  }

  _stopEmailPromptHold() {
    if (this._emailPromptHoldTimer != null) {
      window.clearInterval(this._emailPromptHoldTimer);
      this._emailPromptHoldTimer = null;
    }
    this._emailPromptHoldKey = null;
  }

  _pollEmailPromptHold() {
    try {
      const doc = this.element.ownerDocument;
      if (isEmailJourneySitCompletePromptCoveringReminder(doc)) return;
      const key = this._emailPromptHoldKey;
      this._stopEmailPromptHold();
      if (!key || this._visible) return;
      // Greeting already recorded as shown (it was on screen before the
      // prompt covered it): undo that marker so the replay is a real show,
      // not immediately re-hidden by the next reminder sync.
      if (key === RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY) {
        this._clearGreetingShownMarkerIfOwn();
      }
      this.show(key);
    } catch {
      this._stopEmailPromptHold();
    }
  }

  _clearGreetingShownMarkerIfOwn() {
    try {
      const storage = globalThis.localStorage ?? null;
      if (
        storage &&
        this._greetingShownMarker &&
        storage.getItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY) ===
          this._greetingShownMarker
      ) {
        storage.removeItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }

  _pollSeasonalWhisperHold() {
    try {
      if (isSeasonalWhisperCoveringReminderBanner(this.element.ownerDocument)) {
        return;
      }
      const key = this._seasonalWhisperHoldKey;
      this._stopSeasonalWhisperHold();
      if (key) this.show(key);
    } catch {
      this._stopSeasonalWhisperHold();
    }
  }

  dispose() {
    this._stopEmailPromptHold();
    this._stopSeasonalWhisperHold();
    this._stopColdStartHold();
    this._stopYinSpeech();
    window.clearTimeout(this._hideTimer);
    this._unsubLocale();
    this.element.remove();
  }

  _refreshCopy() {
    const before = this.messageEl.textContent;
    this.messageEl.textContent = t(this._messageKey);
    // Locale switched while the greeting is on screen: speak the new text once.
    if (before && before !== this.messageEl.textContent && this._yinSpokenText) {
      this._stopYinSpeech();
      this._maybeSpeakHomeYinGreeting();
    }
    this.dismissBtn.setAttribute('aria-label', t('reminder.banner_dismiss_aria'));
    this.dismissBtn.textContent = '×';
  }

  _injectStyles() {
    let style = document.getElementById('in-app-reminder-banner-styles');
    if (!style) {
      style = document.createElement('style');
      style.id = 'in-app-reminder-banner-styles';
      document.head.appendChild(style);
    }
    style.textContent = `
      .in-app-reminder-banner {
        position: absolute;
        top: max(16px, env(safe-area-inset-top, 0px));
        left: 50%;
        z-index: ${Z.DOCK};
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: min(360px, calc(100vw - 140px));
        padding: 10px 12px 10px 16px;
        border-radius: 18px;
        border: 1px solid rgba(139, 115, 85, 0.14);
        background: rgba(255, 252, 245, 0.62);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 4px 18px rgba(44, 31, 20, 0.06);
        color: #4a3a28;
        font-family: var(--font-family, system-ui, sans-serif);
        font-size: 14px;
        line-height: 1.45;
        pointer-events: auto;
        transform: translate(-50%, -6px);
        opacity: 0;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      /* 窄屏 Idle：横幅须在 ActionBar 下方，禁止贴顶被裁（图11） */
      body.ft-narrow-shell.ft-narrow-idle .in-app-reminder-banner,
      body.ft-narrow-shell.ft-narrow-park .in-app-reminder-banner {
        top: calc(env(safe-area-inset-top, 0px) + 58px);
        z-index: ${Z.HINT_BUBBLE};
        max-width: min(340px, calc(100vw - 24px));
      }
      body.ft-narrow-shell.ft-narrow-idle:has(.today-direction-options-banner.is-visible)
        #in-app-reminder-banner.is-visible,
      body.ft-narrow-shell.ft-narrow-park:has(.today-direction-options-banner.is-visible)
        #in-app-reminder-banner.is-visible,
      body.ft-narrow-shell.ft-narrow-idle:has(.practice-study-first-sit-invite.is-visible)
        #in-app-reminder-banner.is-visible,
      body.ft-narrow-shell.ft-narrow-park:has(.practice-study-first-sit-invite.is-visible)
        #in-app-reminder-banner.is-visible {
        opacity: 0;
        pointer-events: none;
        visibility: hidden;
      }
      body.ft-narrow-shell.ft-narrow-idle .in-app-reminder-banner.is-visible
        ~ .today-direction-options-banner.is-visible,
      body.ft-narrow-shell.ft-narrow-park .in-app-reminder-banner.is-visible
        ~ .today-direction-options-banner.is-visible {
        top: calc(env(safe-area-inset-top, 0px) + 118px);
      }
      .in-app-reminder-banner.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      .in-app-reminder-banner[hidden] {
        display: none !important;
      }
      .in-app-reminder-banner__message {
        margin: 0;
        flex: 1;
        text-align: center;
      }
      .in-app-reminder-banner__dismiss {
        flex: 0 0 auto;
        width: 28px;
        height: 28px;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: rgba(139, 115, 85, 0.1);
        color: rgba(74, 58, 40, 0.72);
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
      }
      .in-app-reminder-banner__dismiss:hover {
        background: rgba(139, 115, 85, 0.18);
      }
      body.ft-home-layout-v2:has(#in-app-reminder-banner.is-visible) #ui-overlay {
        z-index: ${Z.OVERLAY_DIM};
      }
      body.ft-home-layout-v2 .in-app-reminder-banner {
        top: calc(env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) + 12px);
        max-width: min(320px, calc(100vw - 32px));
      }
    `;
  }
}

function readGreetingShownMarker() {
  try {
    const raw = globalThis.localStorage?.getItem(
      RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY
    );
    return typeof raw === 'string' && raw ? raw : null;
  } catch {
    return null;
  }
}
