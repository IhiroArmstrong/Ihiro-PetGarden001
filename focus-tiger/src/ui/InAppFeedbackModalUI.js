/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #28b — in-app feedback & request form.
 *
 * Opened from the calm "Send feedback" entry at the bottom of the Help Center.
 * Posts { category, message, replyEmail, appVersion, locale, platform } to
 * POST /api/feedback through the shared cloudApiClient (base URL, desktop IPC
 * bridge, 12s timeout, stable error codes). Failures never show raw HTTP,
 * network or stack text: the panel shows a gentle notice plus a one-click
 * "Copy hello@twinsology.com" fallback (no mailto / Mail app dependency).
 */

import { getLocale, t, onLocaleChange } from '../locales/i18n.js';
import { postCloudJson } from '../core/cloudApiClient.js';
import { isDesktopShellRuntime } from '../core/desktopShell.js';
import { LOCAL_APP_VERSION } from '../core/appVersionCheck.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_BORDER_STRONG,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import {
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { Z } from './zIndexLayers.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT
} from './buttonStyles.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';

export const IN_APP_FEEDBACK_PATH = '/api/feedback';
export const IN_APP_FEEDBACK_SUPPORT_EMAIL = 'hello@twinsology.com';
export const IN_APP_FEEDBACK_MAX_MESSAGE = 2000;
export const IN_APP_FEEDBACK_CATEGORIES = Object.freeze(['bug', 'idea', 'question', 'other']);
export const IN_APP_FEEDBACK_DEFAULT_CATEGORY = 'idea';

const CATEGORY_LABEL_KEYS = Object.freeze({
  bug: 'IN_APP_FEEDBACK_CATEGORY_BUG',
  idea: 'IN_APP_FEEDBACK_CATEGORY_IDEA',
  question: 'IN_APP_FEEDBACK_CATEGORY_QUESTION',
  other: 'IN_APP_FEEDBACK_CATEGORY_OTHER'
});

const STYLE_ID = 'in-app-feedback-modal-styles-v1';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** @param {unknown} value */
export function normalizeFeedbackCategory(value) {
  const v = String(value ?? '').trim().toLowerCase();
  return IN_APP_FEEDBACK_CATEGORIES.includes(v) ? v : IN_APP_FEEDBACK_DEFAULT_CATEGORY;
}

/**
 * @param {unknown} message
 * @returns {'empty' | 'too_long' | null}
 */
export function validateFeedbackMessage(message) {
  const text = String(message ?? '').trim();
  if (!text) return 'empty';
  if (String(message ?? '').length > IN_APP_FEEDBACK_MAX_MESSAGE) return 'too_long';
  return null;
}

/**
 * Optional reply email: blank is always fine.
 * @param {unknown} email
 */
export function isFeedbackReplyEmailAcceptable(email) {
  const text = String(email ?? '').trim();
  if (!text) return true;
  return text.length <= 254 && EMAIL_RE.test(text);
}

function safeRead(fn, fallback) {
  try {
    const v = fn();
    return v == null || v === '' ? fallback : v;
  } catch {
    return fallback;
  }
}

/**
 * Build the POST /api/feedback body.
 * @param {{ category?: unknown, message?: unknown, replyEmail?: unknown }} fields
 * @param {{ appVersion?: string, locale?: string, platform?: string }} [meta]
 */
export function buildFeedbackPayload(fields = {}, meta = {}) {
  return {
    category: normalizeFeedbackCategory(fields.category),
    message: String(fields.message ?? '').trim(),
    replyEmail: String(fields.replyEmail ?? '').trim(),
    appVersion: String(meta.appVersion ?? safeRead(() => LOCAL_APP_VERSION, 'unknown')),
    locale: String(meta.locale ?? safeRead(() => getLocale(), 'en')),
    platform: String(
      meta.platform ?? safeRead(() => (isDesktopShellRuntime() ? 'electron' : 'web'), 'web')
    )
  };
}

function focusQuietly(el) {
  if (typeof el?.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    try {
      el.focus();
    } catch {
      /* best effort */
    }
  }
}

export class InAppFeedbackModalUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onClose]
   * @param {typeof postCloudJson} [handlers.postJson] test seam
   * @param {(text: string) => Promise<boolean>} [handlers.copyText] test seam
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this.mountRoot = mountRoot;
    this._open = false;
    this._submitting = false;
    this._sent = false;
    this._category = IN_APP_FEEDBACK_DEFAULT_CATEGORY;
    this._messageTouched = false;
    this._emailTouched = false;
    this._popEscapeLayer = null;
    this._returnFocus = null;
    this._copyResetTimer = null;
    this._copyEpoch = 0;
    const doc = globalThis.document;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'in-app-feedback-backdrop',
      testId: 'in-app-feedback-backdrop',
      zIndex: Z.SUPPORT_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this.close()
    });

    this.root = createGlassCard({ id: 'in-app-feedback', className: 'in-app-feedback' });
    this.root.hidden = true;
    this.root.style.position = 'fixed';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'in-app-feedback-title');
    this.root.dataset.testid = 'in-app-feedback';

    this.header = doc.createElement('div');
    this.header.className = 'in-app-feedback__header';
    this.titleEl = doc.createElement('p');
    this.titleEl.id = 'in-app-feedback-title';
    this.titleEl.className = 'in-app-feedback__title';
    this.closeBtn = doc.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'in-app-feedback__close';
    this.closeBtn.dataset.testid = 'in-app-feedback-close';
    this.closeBtn.textContent = '×';
    this.closeBtn.addEventListener('click', () => this.close());
    this.header.append(this.titleEl, this.closeBtn);

    // Form view
    this.formEl = doc.createElement('form');
    this.formEl.className = 'in-app-feedback__form';
    this.formEl.dataset.testid = 'in-app-feedback-form';
    this.formEl.setAttribute('novalidate', '');
    this.formEl.addEventListener('submit', (event) => {
      event?.preventDefault?.();
      void this.submit();
    });

    this.introEl = doc.createElement('p');
    this.introEl.className = 'in-app-feedback__intro';

    this.categoryLabelEl = doc.createElement('p');
    this.categoryLabelEl.className = 'in-app-feedback__label';
    this.categoryLabelEl.id = 'in-app-feedback-category-label';
    this.categoryRowEl = doc.createElement('div');
    this.categoryRowEl.className = 'in-app-feedback__categories';
    this.categoryRowEl.setAttribute('role', 'radiogroup');
    this.categoryRowEl.setAttribute('aria-labelledby', 'in-app-feedback-category-label');
    this.categoryRowEl.dataset.testid = 'in-app-feedback-categories';
    /** @type {Record<string, HTMLButtonElement>} */
    this.categoryBtns = {};
    for (const cat of IN_APP_FEEDBACK_CATEGORIES) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'in-app-feedback__category';
      btn.dataset.testid = `in-app-feedback-category-${cat}`;
      btn.dataset.category = cat;
      btn.setAttribute('role', 'radio');
      btn.addEventListener('click', () => this.setCategory(cat));
      this.categoryBtns[cat] = btn;
      this.categoryRowEl.append(btn);
    }

    this.messageLabelEl = doc.createElement('label');
    this.messageLabelEl.className = 'in-app-feedback__label';
    this.messageLabelEl.setAttribute('for', 'in-app-feedback-message');
    this.messageEl = doc.createElement('textarea');
    this.messageEl.id = 'in-app-feedback-message';
    this.messageEl.className = 'in-app-feedback__message';
    this.messageEl.rows = 6;
    this.messageEl.dataset.testid = 'in-app-feedback-message';
    this.messageEl.setAttribute('aria-describedby', 'in-app-feedback-counter');
    this.messageEl.addEventListener('input', () => {
      this._messageTouched = true;
      this._syncValidation();
    });

    this.counterEl = doc.createElement('p');
    this.counterEl.id = 'in-app-feedback-counter';
    this.counterEl.className = 'in-app-feedback__counter';
    this.counterEl.dataset.testid = 'in-app-feedback-counter';

    this.messageHintEl = doc.createElement('p');
    this.messageHintEl.className = 'samatia-notice-box samatia-notice-error in-app-feedback__hint';
    this.messageHintEl.dataset.testid = 'in-app-feedback-message-hint';
    this.messageHintEl.setAttribute('role', 'status');
    this.messageHintEl.hidden = true;

    this.emailLabelEl = doc.createElement('label');
    this.emailLabelEl.className = 'in-app-feedback__label';
    this.emailLabelEl.setAttribute('for', 'in-app-feedback-email');
    this.emailEl = doc.createElement('input');
    this.emailEl.id = 'in-app-feedback-email';
    this.emailEl.type = 'email';
    this.emailEl.className = 'in-app-feedback__email';
    this.emailEl.dataset.testid = 'in-app-feedback-email';
    this.emailEl.setAttribute('autocomplete', 'email');
    this.emailEl.addEventListener('input', () => {
      this._syncValidation();
    });
    this.emailEl.addEventListener('blur', () => {
      this._emailTouched = true;
      this._syncValidation();
    });

    this.emailHintEl = doc.createElement('p');
    this.emailHintEl.className = 'samatia-notice-box samatia-notice-error in-app-feedback__hint';
    this.emailHintEl.dataset.testid = 'in-app-feedback-email-hint';
    this.emailHintEl.setAttribute('role', 'status');
    this.emailHintEl.hidden = true;

    this.failEl = doc.createElement('div');
    this.failEl.className = 'samatia-notice-box samatia-notice-error in-app-feedback__fail';
    this.failEl.dataset.testid = 'in-app-feedback-fail';
    this.failEl.setAttribute('role', 'status');
    this.failEl.hidden = true;
    this.failTextEl = doc.createElement('p');
    this.failTextEl.className = 'in-app-feedback__fail-text';
    this.failAddressEl = doc.createElement('p');
    this.failAddressEl.className = 'in-app-feedback__address';
    this.failAddressEl.dataset.testid = 'in-app-feedback-address';
    this.failAddressEl.textContent = IN_APP_FEEDBACK_SUPPORT_EMAIL;
    this.copyBtn = doc.createElement('button');
    this.copyBtn.type = 'button';
    this.copyBtn.className = 'in-app-feedback__copy';
    this.copyBtn.dataset.testid = 'in-app-feedback-copy-email';
    this.copyBtn.addEventListener('click', () => {
      void this.copySupportEmail();
    });
    this.copyStatusEl = doc.createElement('span');
    this.copyStatusEl.className = 'in-app-feedback__copy-status';
    this.copyStatusEl.dataset.testid = 'in-app-feedback-copy-status';
    this.copyStatusEl.setAttribute('role', 'status');
    this.failActionsEl = doc.createElement('div');
    this.failActionsEl.className = 'in-app-feedback__fail-actions';
    this.failActionsEl.append(this.copyBtn, this.copyStatusEl);
    this.failEl.append(this.failTextEl, this.failAddressEl, this.failActionsEl);

    this.actionsEl = doc.createElement('div');
    this.actionsEl.className = 'in-app-feedback__actions';
    this.submitBtn = doc.createElement('button');
    this.submitBtn.type = 'submit';
    this.submitBtn.className = 'in-app-feedback__submit';
    this.submitBtn.dataset.testid = 'in-app-feedback-submit';
    this.actionsEl.append(this.submitBtn);

    // T32 P2-1: fields + notices live in a scrollable body; the Send row stays
    // pinned below it so a failure notice plus the copy status can never push
    // Send past the modal's lower edge.
    this.bodyEl = doc.createElement('div');
    this.bodyEl.className = 'in-app-feedback__body';
    this.bodyEl.dataset.testid = 'in-app-feedback-body';
    this.bodyEl.append(
      this.introEl,
      this.categoryLabelEl,
      this.categoryRowEl,
      this.messageLabelEl,
      this.messageEl,
      this.counterEl,
      this.messageHintEl,
      this.emailLabelEl,
      this.emailEl,
      this.emailHintEl,
      this.failEl
    );

    // SC-10: Speak-to-type mic under the feedback message; a saved draft is kept
    // and the transcript appended (clearOnSpeak: false). Transcript dispatches
    // input, so the counter and validation follow it.
    this._voiceInputChrome = null;
    try {
      this._voiceInputChrome = new VoiceInputChrome({
        textarea: this.messageEl,
        mountParent: this.bodyEl,
        mountBefore: this.counterEl,
        testIdPrefix: 'in-app-feedback-voice-input',
        clearOnSpeak: false
      });
    } catch {
      this._voiceInputChrome = null;
    }
    this.formEl.append(this.bodyEl, this.actionsEl);

    // Success view
    this.successEl = doc.createElement('div');
    this.successEl.className = 'in-app-feedback__success';
    this.successEl.dataset.testid = 'in-app-feedback-success';
    this.successEl.setAttribute('role', 'status');
    this.successEl.hidden = true;
    this.successTitleEl = doc.createElement('p');
    this.successTitleEl.className = 'in-app-feedback__success-title';
    this.successTitleEl.dataset.testid = 'in-app-feedback-success-title';
    this.successBodyEl = doc.createElement('p');
    this.successBodyEl.className = 'in-app-feedback__success-body';
    this.successActionsEl = doc.createElement('div');
    this.successActionsEl.className = 'in-app-feedback__actions';
    this.sendAnotherBtn = doc.createElement('button');
    this.sendAnotherBtn.type = 'button';
    this.sendAnotherBtn.className = 'in-app-feedback__secondary';
    this.sendAnotherBtn.dataset.testid = 'in-app-feedback-send-another';
    this.sendAnotherBtn.addEventListener('click', () => this.resetForAnother());
    this.doneBtn = doc.createElement('button');
    this.doneBtn.type = 'button';
    this.doneBtn.className = 'in-app-feedback__submit';
    this.doneBtn.dataset.testid = 'in-app-feedback-done';
    this.doneBtn.addEventListener('click', () => this.close());
    this.successActionsEl.append(this.sendAnotherBtn, this.doneBtn);
    this.successEl.append(this.successTitleEl, this.successBodyEl, this.successActionsEl);

    this.root.append(this.header, this.formEl, this.successEl);
    mountRoot.append(this.root);

    this._localeOff = onLocaleChange(() => this._renderTexts());
    this._injectStyles();
    this._renderTexts();
    this._syncValidation();
  }

  isFeedbackOpen() {
    return this._open;
  }

  open() {
    if (this._open) return;
    this._open = true;
    this._returnFocus =
      typeof document !== 'undefined' ? document.activeElement ?? null : null;
    if (this._sent) this._resetForm();
    // #2755 T29 P2-1: a fresh open never carries the previous attempt's
    // failure notice / offline fallback / copy status. Draft text is kept.
    this._clearSubmitStatus();
    this._renderTexts();
    this._syncValidation();
    this.root.hidden = false;
    showOverlayBackdrop(this.backdrop);
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'in-app-feedback',
      dismiss: () => this.close()
    });
    focusQuietly(this._sent ? this.doneBtn : this.messageEl);
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this.root.hidden = true;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    hideOverlayBackdrop(this.backdrop);
    const back = this._returnFocus;
    this._returnFocus = null;
    if (back && back.isConnected !== false) focusQuietly(back);
    this.handlers.onClose?.();
  }

  /** @param {string} category */
  setCategory(category) {
    this._category = normalizeFeedbackCategory(category);
    this._syncCategories();
  }

  getCategory() {
    return this._category;
  }

  resetForAnother() {
    this._resetForm();
    this._renderTexts();
    this._syncValidation();
    focusQuietly(this.messageEl);
  }

  /**
   * Hide the submit-failure notice (incl. the offline email fallback) and
   * reset the copy status, so no stale "Copied" survives a reopen or a
   * locale switch. Leaves the user's draft (category, message, email) alone.
   */
  _clearSubmitStatus() {
    if (this._copyResetTimer != null) {
      clearTimeout(this._copyResetTimer);
      this._copyResetTimer = null;
    }
    this._copyEpoch += 1;
    this.failEl.hidden = true;
    this.copyStatusEl.textContent = '';
    delete this.copyStatusEl.dataset.state;
    this.copyBtn.textContent = t('IN_APP_FEEDBACK_COPY_EMAIL');
  }

  _resetForm() {
    this._sent = false;
    this._submitting = false;
    this._category = IN_APP_FEEDBACK_DEFAULT_CATEGORY;
    this._messageTouched = false;
    this._emailTouched = false;
    this.messageEl.value = '';
    this.emailEl.value = '';
    this.failEl.hidden = true;
    this.copyStatusEl.textContent = '';
  }

  _messageValue() {
    return String(this.messageEl.value ?? '');
  }

  _emailValue() {
    return String(this.emailEl.value ?? '');
  }

  _canSubmit() {
    return (
      !this._submitting &&
      validateFeedbackMessage(this._messageValue()) === null &&
      isFeedbackReplyEmailAcceptable(this._emailValue())
    );
  }

  _syncCategories() {
    for (const cat of IN_APP_FEEDBACK_CATEGORIES) {
      const btn = this.categoryBtns[cat];
      const on = cat === this._category;
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.dataset.selected = on ? '1' : '0';
      btn.tabIndex = on ? 0 : -1;
    }
  }

  _syncValidation() {
    const message = this._messageValue();
    const count = message.length;
    this.counterEl.textContent = t('IN_APP_FEEDBACK_COUNTER')
      .replace('{count}', String(count))
      .replace('{max}', String(IN_APP_FEEDBACK_MAX_MESSAGE));
    this.counterEl.dataset.over = count > IN_APP_FEEDBACK_MAX_MESSAGE ? '1' : '0';

    const msgProblem = validateFeedbackMessage(message);
    const showTooLong = msgProblem === 'too_long';
    const showEmpty = msgProblem === 'empty' && this._messageTouched;
    this.messageHintEl.hidden = !(showTooLong || showEmpty);
    this.messageHintEl.textContent = showTooLong
      ? t('IN_APP_FEEDBACK_MESSAGE_TOO_LONG')
      : showEmpty
        ? t('IN_APP_FEEDBACK_MESSAGE_EMPTY')
        : '';
    this.messageEl.setAttribute('aria-invalid', showTooLong || showEmpty ? 'true' : 'false');

    const emailOk = isFeedbackReplyEmailAcceptable(this._emailValue());
    const showEmail = !emailOk && (this._emailTouched || this._emailValue().includes('@'));
    this.emailHintEl.hidden = !showEmail;
    this.emailHintEl.textContent = showEmail ? t('IN_APP_FEEDBACK_EMAIL_INVALID') : '';
    this.emailEl.setAttribute('aria-invalid', showEmail ? 'true' : 'false');

    this.submitBtn.disabled = !this._canSubmit();
    this.submitBtn.textContent = t(this._submitting ? 'IN_APP_FEEDBACK_SENDING' : 'IN_APP_FEEDBACK_SUBMIT');
    this.formEl.hidden = this._sent;
    this.successEl.hidden = !this._sent;
    this._syncCategories();
  }

  _renderTexts() {
    this.titleEl.textContent = t('IN_APP_FEEDBACK_TITLE');
    this.closeBtn.setAttribute('aria-label', t('IN_APP_FEEDBACK_CLOSE'));
    this.introEl.textContent = t('IN_APP_FEEDBACK_INTRO');
    this.categoryLabelEl.textContent = t('IN_APP_FEEDBACK_CATEGORY_LABEL');
    for (const cat of IN_APP_FEEDBACK_CATEGORIES) {
      this.categoryBtns[cat].textContent = t(CATEGORY_LABEL_KEYS[cat]);
    }
    this.messageLabelEl.textContent = t('IN_APP_FEEDBACK_MESSAGE_LABEL');
    this.messageEl.setAttribute('placeholder', t('IN_APP_FEEDBACK_MESSAGE_PLACEHOLDER'));
    this.emailLabelEl.textContent = t('IN_APP_FEEDBACK_EMAIL_LABEL');
    this.emailEl.setAttribute('placeholder', t('IN_APP_FEEDBACK_EMAIL_PLACEHOLDER'));
    this.failTextEl.textContent = t('IN_APP_FEEDBACK_FAIL');
    this.copyBtn.textContent = t('IN_APP_FEEDBACK_COPY_EMAIL');
    // Locale refresh: drop stale failure / copy status instead of leaving
    // the previous locale's "Copied" on screen.
    this._clearSubmitStatus();
    this.successTitleEl.textContent = t('IN_APP_FEEDBACK_SUCCESS_TITLE');
    this.successBodyEl.textContent = t('IN_APP_FEEDBACK_SUCCESS_BODY');
    this.sendAnotherBtn.textContent = t('IN_APP_FEEDBACK_SEND_ANOTHER');
    this.doneBtn.textContent = t('IN_APP_FEEDBACK_DONE');
    this._syncValidation();
  }

  async submit() {
    if (this._submitting || this._sent) return false;
    if (!this._canSubmit()) {
      this._messageTouched = true;
      this._emailTouched = true;
      this._syncValidation();
      return false;
    }
    const payload = buildFeedbackPayload({
      category: this._category,
      message: this._messageValue(),
      replyEmail: this._emailValue()
    });
    this._submitting = true;
    this.failEl.hidden = true;
    this.copyStatusEl.textContent = '';
    this._syncValidation();
    const post = this.handlers.postJson ?? postCloudJson;
    let ok = false;
    try {
      await post(IN_APP_FEEDBACK_PATH, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      ok = true;
    } catch {
      // Offline / timeout / HTTP failure: stable product copy only, never err text.
      ok = false;
    }
    this._submitting = false;
    if (ok) {
      this._sent = true;
      this._syncValidation();
      focusQuietly(this.doneBtn);
    } else {
      this.failEl.hidden = false;
      this._syncValidation();
    }
    return ok;
  }

  async copySupportEmail() {
    const epoch = this._copyEpoch;
    let copied = false;
    try {
      if (typeof this.handlers.copyText === 'function') {
        copied = (await this.handlers.copyText(IN_APP_FEEDBACK_SUPPORT_EMAIL)) !== false;
      } else {
        const clip = globalThis.navigator?.clipboard;
        if (clip && typeof clip.writeText === 'function') {
          await clip.writeText(IN_APP_FEEDBACK_SUPPORT_EMAIL);
          copied = true;
        }
      }
    } catch {
      copied = false;
    }
    // Cleared (reopened / locale switched) while the clipboard write was pending.
    if (epoch !== this._copyEpoch) return copied;
    if (this._copyResetTimer != null) {
      clearTimeout(this._copyResetTimer);
      this._copyResetTimer = null;
    }
    this.copyStatusEl.textContent = t(
      copied ? 'IN_APP_FEEDBACK_COPIED' : 'IN_APP_FEEDBACK_COPY_FAILED'
    );
    this.copyStatusEl.dataset.state = copied ? 'copied' : 'failed';
    return copied;
  }

  _injectStyles() {
    const doc = globalThis.document;
    if (!doc || typeof doc.getElementById !== 'function') return;
    if (doc.getElementById(STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #in-app-feedback {
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        z-index: ${Z.SUPPORT_MODAL};
        pointer-events: auto;
        box-sizing: border-box;
        width: min(460px, calc(100vw - 32px));
        display: flex;
        flex-direction: column;
        max-height: min(86vh, 720px);
        overflow: hidden;
        padding: 20px 22px 18px;
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        box-shadow: ${GLASS_SHADOW};
        color: var(--ft-ink-primary, #2a2520);
        font-family: var(--ft-font-ui, system-ui, sans-serif);
      }
      #in-app-feedback[hidden] { display: none; }
      .in-app-feedback__header {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
      }
      .in-app-feedback__title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 600;
      }
      .in-app-feedback__close {
        border: none;
        background: transparent;
        font: inherit;
        font-size: 1.3rem;
        line-height: 1;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        cursor: pointer;
        color: inherit;
        opacity: 0.75;
      }
      .in-app-feedback__close:hover { background: ${GLASS_FILL_STRONG}; opacity: 1; }
      .in-app-feedback__form {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
      }
      .in-app-feedback__body {
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding-bottom: 4px;
      }
      .in-app-feedback__form[hidden],
      .in-app-feedback__success[hidden] { display: none; }
      .in-app-feedback__intro {
        margin: 0 0 6px;
        font-size: 0.88rem;
        line-height: 1.5;
        opacity: 0.82;
      }
      .in-app-feedback__label {
        margin: 6px 0 0;
        font-size: 0.84rem;
        font-weight: 600;
      }
      .in-app-feedback__categories { display: flex; flex-wrap: wrap; gap: 6px; }
      .in-app-feedback__category {
        font: inherit;
        font-size: 0.84rem;
        padding: 6px 12px;
        border-radius: 999px;
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL_STRONG};
        color: inherit;
        cursor: pointer;
      }
      .in-app-feedback__category[data-selected='1'] {
        border: ${GLASS_BORDER_STRONG};
        background: rgba(139, 115, 85, 0.18);
        font-weight: 600;
      }
      .in-app-feedback__message,
      .in-app-feedback__email {
        box-sizing: border-box;
        width: 100%;
        font: inherit;
        font-size: 0.92rem;
        color: inherit;
        padding: 9px 11px;
        border-radius: 12px;
        border: ${GLASS_BORDER_STRONG};
        background: rgba(255, 252, 245, 0.7);
      }
      .in-app-feedback__message { resize: vertical; min-height: 120px; line-height: 1.5; }
      .in-app-feedback__message:focus,
      .in-app-feedback__email:focus {
        outline: 2px solid rgba(139, 115, 85, 0.35);
        outline-offset: 1px;
      }
      .in-app-feedback__counter {
        margin: 0;
        align-self: flex-end;
        font-size: 0.76rem;
        opacity: 0.7;
        font-variant-numeric: tabular-nums;
      }
      .in-app-feedback__counter[data-over='1'] { color: var(--samatia-notice-error-text, #6e3427); opacity: 1; }
      .in-app-feedback__hint { margin: 0; font-size: 0.84rem; }
      .in-app-feedback__fail { margin-top: 6px; font-size: 0.86rem; }
      .in-app-feedback__fail-text { margin: 0 0 6px; }
      .in-app-feedback__address {
        margin: 0 0 6px;
        font-weight: 600;
        user-select: all;
        -webkit-user-select: all;
      }
      .in-app-feedback__fail-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .in-app-feedback__copy,
      .in-app-feedback__secondary {
        font: inherit;
        font-size: 0.84rem;
        padding: 6px 12px;
        border-radius: 999px;
        border: ${GLASS_BORDER_STRONG};
        background: ${GLASS_FILL_STRONG};
        color: inherit;
        cursor: pointer;
      }
      .in-app-feedback__copy-status { font-size: 0.82rem; }
      .in-app-feedback__actions {
        flex: 0 0 auto;
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 10px;
        padding-bottom: 2px;
      }
      .in-app-feedback__submit {
        font: inherit;
        font-size: 0.9rem;
        font-weight: 600;
        padding: 8px 20px;
        border-radius: 999px;
        border: 1px solid ${PRIMARY_BTN_BORDER};
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        cursor: pointer;
      }
      .in-app-feedback__submit:hover:not(:disabled) {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      .in-app-feedback__submit:disabled { opacity: 0.45; cursor: default; }
      .in-app-feedback__success {
        text-align: center;
        padding: 18px 6px 6px;
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
      }
      .in-app-feedback__success-title { margin: 0 0 8px; font-size: 1.1rem; font-weight: 600; }
      .in-app-feedback__success-body { margin: 0; font-size: 0.92rem; line-height: 1.55; opacity: 0.85; }
      .in-app-feedback__success .in-app-feedback__actions { justify-content: center; margin-top: 18px; }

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
    doc.head.append(style);
  }

  destroy() {
    try {
      this._voiceInputChrome?.destroy();
    } catch {
      /* already torn down */
    }
    this._voiceInputChrome = null;
    this._localeOff?.();
    if (this._copyResetTimer != null) {
      clearTimeout(this._copyResetTimer);
      this._copyResetTimer = null;
    }
    this.close();
    this.root.remove();
    this.backdrop?.remove();
  }
}
