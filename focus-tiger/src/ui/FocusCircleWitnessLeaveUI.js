/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Rise leave strip + phrase pickers (leave Tier26 · respond Tier27).
 * Mounted on `document.body` so picker clicks beat `#ui-overlay` / NarrowIdleShell stacking.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  FOCUS_CIRCLE_WITNESS_LEAVE_DELAY_MS,
  FOCUS_CIRCLE_WITNESS_LEAVE_RETRY_MS,
  hasWitnessPromptedThisSession,
  markWitnessPromptedThisSession,
  postFocusCircleWitness,
  shouldDismissWitnessLeavePickerOnSkip,
  witnessSubmitErrorLocaleKey
} from '../core/focusCircleWitness.js';
import {
  FOCUS_CIRCLE_WITNESS_LEAVE_PHRASE_KEYS,
  FOCUS_CIRCLE_WITNESS_RESPOND_PHRASE_KEYS
} from '../core/focusCircleWitnessPhrases.js';
import { homeClearanceBottomCss } from './homeChromeClearance.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';

const LEAVE_ROOT_ID = 'focus-circle-witness-leave';
const PICKER_ROOT_ID = 'focus-circle-witness-picker';
const STYLE_ID = 'focus-circle-witness-leave-styles-v3';
const GOLD_ACCENT = 'rgba(196, 154, 74, 0.38)';
const TEXT_PRIMARY = '#3c3c3c';
const TEXT_SECONDARY = 'rgba(60, 60, 60, 0.72)';

export class FocusCircleWitnessLeaveUI {
  /**
   * @param {HTMLElement} container
   * @param {object} [handlers]
   * @param {Storage | null} [handlers.storage]
   * @param {() => boolean} [handlers.requestLeaveSlot}
   * @param {() => void} [handlers.releaseLeaveSlot}
   * @param {() => boolean} [handlers.requestRespondSlot}
   * @param {() => void} [handlers.releaseRespondSlot}
   * @param {() => void} [handlers.onLeaveComplete}
   * @param {() => void} [handlers.onRespondComplete}
   */
  constructor(container, handlers = {}) {
    this.container = container;
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      safeDefaultLocalStorage();
    /** @type {HTMLElement | null} */
    this._leaveRoot = null;
    /** @type {HTMLElement | null} */
    this._pickerRoot = null;
    /** @type {'leave' | 'respond' | null} */
    this._pickerMode = null;
    /** @type {string | null} */
    this._respondTraceId = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._offerTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._retryTimer = null;
    this._leaveVisible = false;
    this._respondOpen = false;
    this._pickerSlotHeld = false;
    this._submitting = false;
    /** Leave strip is fading out after skip / completion. */
    this._leaveFading = false;
    /** Bumped whenever the leave strip is removed or remounted. */
    this._leaveGen = 0;
    /** One leave-picker acquisition at a time (double click on Leave). */
    this._openingLeavePicker = false;
    /** Picker is fading out after cancel. */
    this._pickerDismissing = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._leaveFadeTimer = null;
    /** Invalidates a pending fade-out removal once the picker DOM changes. */
    this._pickerGen = 0;
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._leaveVisible) this._paintLeaveCopy();
      if (this._pickerRoot) this._paintPickerCopy();
    });
  }

  isLeaveVisible() {
    return this._leaveVisible;
  }

  isRespondOpen() {
    return this._respondOpen;
  }

  isPickerOpen() {
    return this._pickerRoot !== null;
  }

  /**
   * @param {{ delayMs?: number }} [opts]
   */
  scheduleLeaveOffer(opts = {}) {
    if (hasWitnessPromptedThisSession()) return;
    if (this._offerTimer) clearTimeout(this._offerTimer);
    const delayMs = opts.delayMs ?? FOCUS_CIRCLE_WITNESS_LEAVE_DELAY_MS;
    this._offerTimer = setTimeout(() => {
      this._offerTimer = null;
      this._tryShowLeaveStrip();
    }, delayMs);
  }

  cancelScheduledOffer() {
    if (this._offerTimer) clearTimeout(this._offerTimer);
    if (this._retryTimer) clearTimeout(this._retryTimer);
    this._offerTimer = null;
    this._retryTimer = null;
  }

  /**
   * @param {string} traceId
   */
  openRespondPicker(traceId) {
    if (!traceId) return false;
    if (!this.handlers.requestRespondSlot?.()) return false;
    this._pickerSlotHeld = true;
    this.hideLeave({ immediate: true });
    this._respondTraceId = traceId;
    this._respondOpen = true;
    this._showPicker('respond');
    return true;
  }

  /**
   * Escape layers (overlayEscapeStack): the leave strip and the phrase picker
   * are separate layers so Esc only ever dismisses the topmost one.
   * The stack calls dismiss() without popping, so each dismiss path pops.
   * @param {'leave' | 'picker'} kind
   */
  _pushEscapeLayer(kind) {
    this._releaseEscapeLayer(kind);
    ensureOverlayEscapeListener();
    const pop = pushOverlayEscapeLayer({
      id:
        kind === 'picker'
          ? 'focus-circle-witness-picker'
          : 'focus-circle-witness-leave',
      dismiss: () => this._dismissFromEscape(kind)
    });
    if (kind === 'picker') this._popPickerEscapeLayer = pop;
    else this._popLeaveEscapeLayer = pop;
  }

  /** @param {'leave' | 'picker'} kind */
  _releaseEscapeLayer(kind) {
    if (kind === 'picker') {
      this._popPickerEscapeLayer?.();
      this._popPickerEscapeLayer = null;
    } else {
      this._popLeaveEscapeLayer?.();
      this._popLeaveEscapeLayer = null;
    }
  }

  /** @param {'leave' | 'picker'} kind */
  _dismissFromEscape(kind) {
    if (kind === 'picker') {
      if (!this._pickerRoot) {
        this._releaseEscapeLayer('picker');
        return;
      }
      // Same path as the picker's Cancel button.
      this._dismissPicker({ restoreLeave: this._pickerMode === 'leave' });
      return;
    }
    // Leave strip: same as Skip. While its picker is open the strip layer sits
    // underneath, so it is not reached until the picker is gone.
    if (!this._leaveRoot || this._leaveFading || this._pickerRoot) return;
    this.hideLeave();
  }

  hideLeave({ immediate = false } = {}) {
    this.cancelScheduledOffer();
    if (!this._leaveRoot) return;
    this._releaseEscapeLayer('leave');
    const root = this._leaveRoot;
    if (immediate) {
      this._clearLeaveFadeTimer();
      this._leaveGen += 1;
      root.remove();
      this._leaveRoot = null;
      this._leaveVisible = false;
      this._leaveFading = false;
      this.handlers.releaseLeaveSlot?.();
      return;
    }
    if (this._leaveFading) return;
    this._leaveFading = true;
    const gen = this._leaveGen;
    root.classList.remove('is-visible');
    this._leaveFadeTimer = window.setTimeout(() => {
      this._leaveFadeTimer = null;
      root.remove();
      // A newer strip (or an immediate hide) superseded this fade-out.
      if (gen !== this._leaveGen || this._leaveRoot !== root) return;
      this._leaveRoot = null;
      this._leaveVisible = false;
      this._leaveFading = false;
      this.handlers.releaseLeaveSlot?.();
    }, 280);
  }

  _clearLeaveFadeTimer() {
    if (this._leaveFadeTimer) window.clearTimeout(this._leaveFadeTimer);
    this._leaveFadeTimer = null;
  }

  hideRespondPicker({ immediate = false } = {}) {
    if (!this._pickerRoot || this._pickerMode !== 'respond') return;
    this._dismissPicker({ immediate });
  }

  _tryShowLeaveStrip() {
    if (hasWitnessPromptedThisSession()) return;
    if (!this.handlers.requestLeaveSlot?.()) {
      this._retryTimer = setTimeout(() => {
        this._retryTimer = null;
        this._tryShowLeaveStrip();
      }, FOCUS_CIRCLE_WITNESS_LEAVE_RETRY_MS);
      return;
    }
    markWitnessPromptedThisSession();
    this._mountLeaveStrip();
  }

  _mountLeaveStrip() {
    this.hideLeave({ immediate: true });
    this._leaveGen += 1;
    const root = document.createElement('div');
    root.id = LEAVE_ROOT_ID;
    root.className = 'focus-circle-witness-leave';
    root.dataset.testid = 'focus-circle-witness-leave';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-labelledby', 'focus-circle-witness-leave-title');

    const title = document.createElement('p');
    title.id = 'focus-circle-witness-leave-title';
    title.className = 'focus-circle-witness-leave__title';

    const actions = document.createElement('div');
    actions.className = 'focus-circle-witness-leave__actions';

    const leaveBtn = document.createElement('button');
    leaveBtn.type = 'button';
    leaveBtn.className = 'focus-circle-witness-leave__leave';
    leaveBtn.dataset.testid = 'focus-circle-witness-leave-btn';
    leaveBtn.addEventListener('click', () => {
      if (this._leaveFading) return;
      this._openLeavePicker();
    });

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'focus-circle-witness-leave__skip';
    skipBtn.dataset.testid = 'focus-circle-witness-skip-btn';
    skipBtn.addEventListener('click', () => {
      if (this._leaveFading) return;
      this.hideLeave();
    });

    actions.append(leaveBtn, skipBtn);
    root.append(title, actions);
    this.container.appendChild(root);
    this._leaveRoot = root;
    this._leaveVisible = true;
    this._pushEscapeLayer('leave');
    this._paintLeaveCopy();
    requestAnimationFrame(() => {
      if (this._leaveRoot === root && !this._leaveFading) {
        root.classList.add('is-visible');
      }
    });
  }

  _openLeavePicker() {
    if (!this._leaveVisible || this._leaveFading || this._openingLeavePicker) return;
    this._openingLeavePicker = true;
    void this._openLeavePickerAsync().finally(() => {
      this._openingLeavePicker = false;
    });
  }

  async _openLeavePickerAsync() {
    // Tier27 respond picker cannot coexist with Tier26 leave occupancy.
    const gen = this._leaveGen;
    this.handlers.releaseLeaveSlot?.();
    const acquired = await this._acquireRespondSlotWithRetry();
    if (gen !== this._leaveGen || !this._leaveVisible || this._leaveFading) {
      // Strip left / was replaced while waiting for the slot: do not pop a picker.
      if (acquired) this.handlers.releaseRespondSlot?.();
      return;
    }
    if (!acquired) {
      if (!this.handlers.requestLeaveSlot?.()) {
        this.hideLeave({ immediate: true });
        return;
      }
      this._showLeaveStripError(t('FOCUS_CIRCLE_WITNESS_PICKER_BUSY'));
      return;
    }
    this._pickerSlotHeld = true;
    this._showPicker('leave');
  }

  /**
   * Overlay arbitration can lag one frame after leave slot release (e.g. post-Rise
   * sessionComplete). Retry before surfacing PICKER_BUSY.
   *
   * @param {number} [attempts]
   * @param {number} [delayMs]
   */
  async _acquireRespondSlotWithRetry(attempts = 5, delayMs = 80) {
    for (let i = 0; i < attempts; i += 1) {
      if (this.handlers.requestRespondSlot?.()) return true;
      if (i + 1 < attempts) {
        await new Promise((resolve) => window.setTimeout(resolve, delayMs));
      }
    }
    return false;
  }

  /**
   * @param {string} message
   */
  _showLeaveStripError(message) {
    if (!this._leaveRoot || !message) return;
    let status = this._leaveRoot.querySelector(
      '.focus-circle-witness-leave__status'
    );
    if (!status) {
      status = document.createElement('p');
      status.className = 'focus-circle-witness-leave__status';
      status.setAttribute('role', 'alert');
      const title = this._leaveRoot.querySelector(
        '.focus-circle-witness-leave__title'
      );
      title?.after(status);
    }
    status.textContent = message;
    status.hidden = false;
  }

  /**
   * @param {'leave' | 'respond'} mode
   */
  _showPicker(mode) {
    if (mode === 'respond' && !this._respondTraceId) return;
    if (mode === 'leave' && !this._leaveVisible) return;
    this._removePickerDom();

    if (mode === 'leave' && this._leaveRoot) {
      this._leaveRoot.hidden = true;
      this._leaveRoot.setAttribute('aria-hidden', 'true');
    }

    const host = this._mountRespondPickerShell();
    if (!host) return;

    const root = document.createElement('div');
    root.className = 'focus-circle-witness-picker';
    root.id = PICKER_ROOT_ID;
    root.dataset.testid = 'focus-circle-witness-picker';
    root.dataset.mode = mode;

    const title = document.createElement('p');
    title.className = 'focus-circle-witness-picker__title';

    const status = document.createElement('p');
    status.className = 'focus-circle-witness-picker__status';
    status.hidden = true;
    status.setAttribute('role', 'alert');

    const list = document.createElement('div');
    list.className = 'focus-circle-witness-picker__list';

    const keys =
      mode === 'leave'
        ? FOCUS_CIRCLE_WITNESS_LEAVE_PHRASE_KEYS
        : FOCUS_CIRCLE_WITNESS_RESPOND_PHRASE_KEYS;

    for (const key of keys) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'focus-circle-witness-picker__option';
      btn.dataset.phraseKey = key;
      btn.dataset.testid = `focus-circle-witness-picker-${key}`;
      btn.textContent = t(key);
      btn.addEventListener('click', () => {
        void this._submitPhrase(mode, key, btn);
      });
      list.appendChild(btn);
    }

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'focus-circle-witness-picker__cancel';
    cancel.dataset.testid = 'focus-circle-witness-picker-cancel';
    cancel.addEventListener('click', () => {
      this._dismissPicker({ restoreLeave: mode === 'leave' });
    });

    root.append(title, status, list, cancel);
    host.appendChild(root);
    requestAnimationFrame(() => host.classList.add('is-visible'));

    this._pickerRoot = root;
    this._pickerMode = mode;
    this._pushEscapeLayer('picker');
    if (mode === 'respond') this._respondOpen = true;
    this._paintPickerCopy();
    requestAnimationFrame(() => root.classList.add('is-visible'));
  }

  _mountRespondPickerShell() {
    const existing = document.getElementById(`${PICKER_ROOT_ID}-shell`);
    existing?.remove();
    const shell = document.createElement('div');
    shell.id = `${PICKER_ROOT_ID}-shell`;
    shell.className = 'focus-circle-witness-respond-shell';
    shell.dataset.testid = 'focus-circle-witness-respond-shell';
    this.container.appendChild(shell);
    return shell;
  }

  _removePickerDom() {
    this._releaseEscapeLayer('picker');
    this._pickerGen += 1;
    this._pickerDismissing = false;
    this._pickerRoot?.remove();
    this._pickerRoot = null;
    this._pickerMode = null;
    if (this._leaveRoot) {
      this._leaveRoot.classList.remove('is-picker-open');
      this._leaveRoot.hidden = false;
      this._leaveRoot.removeAttribute('aria-hidden');
      const actions = this._leaveRoot.querySelector(
        '.focus-circle-witness-leave__actions'
      );
      if (actions) actions.hidden = false;
      const leaveTitle = this._leaveRoot.querySelector(
        '.focus-circle-witness-leave__title'
      );
      if (leaveTitle) leaveTitle.hidden = false;
    }
    document.getElementById(`${PICKER_ROOT_ID}-shell`)?.remove();
  }

  /**
   * @param {{ immediate?: boolean, restoreLeave?: boolean }} [opts]
   */
  _dismissPicker({ immediate = false, restoreLeave = false } = {}) {
    if (!this._pickerRoot) return;
    const mode = this._pickerMode;
    const root = this._pickerRoot;
    // A respond picker (or a new leave picker) can replace this DOM while the
    // fade-out is pending; the stale removal must not tear the new picker down.
    const gen = this._pickerGen;
    if (!immediate && this._pickerDismissing) return;
    this._pickerDismissing = true;

    const finish = () => {
      if (gen !== this._pickerGen || this._pickerRoot !== root) return;
      this._pickerDismissing = false;
      this._removePickerDom();
      if (mode === 'respond') {
        this._respondOpen = false;
        this._respondTraceId = null;
      }
      this._releasePickerSlot();
      if (restoreLeave && this._leaveRoot) {
        if (!this.handlers.requestLeaveSlot?.()) {
          this.hideLeave({ immediate: true });
          return;
        }
        const status = this._leaveRoot.querySelector(
          '.focus-circle-witness-leave__status'
        );
        if (status) {
          status.textContent = '';
          status.hidden = true;
        }
      }
    };

    if (immediate) {
      finish();
      return;
    }

    root.classList.remove('is-visible');
    window.setTimeout(finish, 280);
  }

  _releasePickerSlot() {
    if (!this._pickerSlotHeld) return;
    this._pickerSlotHeld = false;
    this.handlers.releaseRespondSlot?.();
  }

  /**
   * @param {string} message
   */
  _showPickerError(message) {
    const status = this._pickerRoot?.querySelector(
      '.focus-circle-witness-picker__status'
    );
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
  }

  /**
   * @param {'leave' | 'respond'} mode
   * @param {string} phraseKey
   * @param {HTMLButtonElement} btn
   */
  async _submitPhrase(mode, phraseKey, btn) {
    if (this._submitting || this._pickerDismissing) return;
    if (!this._pickerRoot || !this._pickerRoot.contains(btn)) return;
    this._submitting = true;
    this._showPickerError(t('FOCUS_CIRCLE_WITNESS_SUBMIT_PENDING'));
    const buttons = this._pickerRoot?.querySelectorAll('button') ?? [];
    for (const el of buttons) {
      el.disabled = true;
    }
    btn?.setAttribute('aria-busy', 'true');

    try {
      if (mode === 'leave') {
        const result = await postFocusCircleWitness({
          storage: this._storage,
          action: 'witness_leave',
          phraseKey
        });
        if (result.ok) {
          this._releasePickerSlot();
          this._removePickerDom();
          this.hideLeave();
          this.handlers.onLeaveComplete?.();
          return;
        }
        if (
          result.skipped &&
          shouldDismissWitnessLeavePickerOnSkip(result.reason)
        ) {
          this._releasePickerSlot();
          this._removePickerDom();
          this.hideLeave();
          return;
        }
        this._failPickerSubmit(buttons, btn, result.reason);
        return;
      }

      const traceId = this._respondTraceId;
      const result = await postFocusCircleWitness({
        storage: this._storage,
        action: 'witness_respond',
        traceId,
        phraseKey
      });
      if (result.ok) {
        this.hideRespondPicker();
        this.handlers.onRespondComplete?.(traceId);
        return;
      }
      this._failPickerSubmit(buttons, btn, result.reason);
    } finally {
      this._submitting = false;
    }
  }

  /**
   * Fail stays on the picker: reason-mapped copy, buttons re-enabled.
   * @param {NodeListOf<HTMLButtonElement> | HTMLButtonElement[]} buttons
   * @param {HTMLButtonElement | null | undefined} btn
   * @param {unknown} reason
   */
  _failPickerSubmit(buttons, btn, reason) {
    this._showPickerError(
      t(witnessSubmitErrorLocaleKey(reason) || 'FOCUS_CIRCLE_WITNESS_SUBMIT_ERROR')
    );
    for (const el of buttons) {
      el.disabled = false;
    }
    btn?.removeAttribute('aria-busy');
  }

  _paintLeaveCopy() {
    if (!this._leaveRoot) return;
    const title = this._leaveRoot.querySelector('.focus-circle-witness-leave__title');
    const leaveBtn = this._leaveRoot.querySelector(
      '.focus-circle-witness-leave__leave'
    );
    const skipBtn = this._leaveRoot.querySelector(
      '.focus-circle-witness-leave__skip'
    );
    // T126-K2: the Rise trace offer reads as an optional, gentle one-line echo.
    // Same two choices as before (leave / skip) — no new required step.
    if (title) title.textContent = t('FOCUS_CIRCLE_QUIET_ECHO_PROMPT');
    if (leaveBtn) leaveBtn.textContent = t('FOCUS_CIRCLE_QUIET_ECHO_LEAVE_BTN');
    if (skipBtn) skipBtn.textContent = t('FOCUS_CIRCLE_QUIET_ECHO_SKIP_BTN');
    this._leaveRoot.classList.add('is-quiet-echo');
  }

  _paintPickerCopy() {
    if (!this._pickerRoot) return;
    const title = this._pickerRoot.querySelector(
      '.focus-circle-witness-picker__title'
    );
    const cancel = this._pickerRoot.querySelector(
      '.focus-circle-witness-picker__cancel'
    );
    if (title) {
      title.textContent =
        this._pickerMode === 'respond'
          ? t('FOCUS_CIRCLE_WITNESS_RESPOND_PICKER_TITLE')
          : t('FOCUS_CIRCLE_WITNESS_LEAVE_PICKER_TITLE');
    }
    if (cancel) cancel.textContent = t('FOCUS_CIRCLE_WITNESS_PICKER_CANCEL');
    const options = this._pickerRoot.querySelectorAll(
      '.focus-circle-witness-picker__option'
    );
    for (const btn of options) {
      const key = btn.dataset.phraseKey;
      if (key) btn.textContent = t(key);
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .focus-circle-witness-leave {
        position: fixed;
        left: 50%;
        bottom: calc(${homeClearanceBottomCss()} + 12px);
        transform: translateX(-50%) translateY(8px);
        z-index: ${Z.HINT_BUBBLE};
        pointer-events: auto;
        width: min(92vw, 420px);
        padding: 12px 16px;
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        box-shadow: ${GLASS_SHADOW};
        opacity: 0;
        transition: opacity 280ms ease, transform 280ms ease;
      }
      .focus-circle-witness-leave.is-quiet-echo {
        background: rgba(255, 252, 245, 0.62);
        box-shadow: 0 2px 12px rgba(176, 134, 78, 0.1);
      }
      .focus-circle-witness-leave.is-quiet-echo .focus-circle-witness-leave__title {
        font-size: 11.5px;
        color: ${TEXT_SECONDARY};
      }
      .focus-circle-witness-leave.is-quiet-echo .focus-circle-witness-leave__leave {
        background: rgba(196, 154, 74, 0.62);
        border-color: rgba(196, 154, 74, 0.32);
      }
      .focus-circle-witness-leave.is-visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      .focus-circle-witness-leave.is-picker-open {
        max-height: min(70vh, 520px);
        overflow-y: auto;
        padding-bottom: 10px;
      }
      .focus-circle-witness-leave__title {
        margin: 0 0 10px;
        font-size: 12px;
        line-height: 1.45;
        color: ${TEXT_PRIMARY};
        text-align: center;
      }
      .focus-circle-witness-leave__status {
        margin: 0 0 8px;
        font-size: 11px;
        line-height: 1.4;
        color: #8b3a3a;
        text-align: center;
      }
      .focus-circle-witness-leave__status[hidden] {
        display: none;
      }
      .focus-circle-witness-leave__actions {
        display: flex;
        gap: 8px;
        justify-content: center;
        align-items: center;
      }
      .focus-circle-witness-leave__actions[hidden] {
        display: none;
      }
      .focus-circle-witness-leave__leave,
      .focus-circle-witness-leave__skip {
        padding: 6px 14px;
        border-radius: 999px;
        font-size: 11px;
        cursor: pointer;
        font: inherit;
      }
      .focus-circle-witness-leave__leave {
        border: 1px solid rgba(196, 154, 74, 0.45);
        background: rgba(196, 154, 74, 0.88);
        color: #fff;
      }
      .focus-circle-witness-leave__leave:active {
        opacity: 0.92;
      }
      .focus-circle-witness-leave__skip {
        border: 0;
        background: transparent;
        color: ${TEXT_SECONDARY};
        text-decoration: underline;
        text-underline-offset: 2px;
      }
      .focus-circle-witness-respond-shell {
        position: fixed;
        left: 50%;
        bottom: calc(${homeClearanceBottomCss()} + 12px);
        transform: translateX(-50%) translateY(8px);
        z-index: ${Z.REMINDER_PANEL};
        pointer-events: auto;
        width: min(92vw, 420px);
        max-height: min(70vh, 520px);
        overflow-y: auto;
        padding: 12px 16px 10px;
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        box-shadow: ${GLASS_SHADOW};
        opacity: 0;
        transition: opacity 280ms ease, transform 280ms ease;
      }
      .focus-circle-witness-respond-shell.is-visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      .focus-circle-witness-picker {
        width: 100%;
        color: ${TEXT_PRIMARY};
        opacity: 0;
        transition: opacity 280ms ease;
      }
      .focus-circle-witness-picker.is-visible {
        opacity: 1;
      }
      .focus-circle-witness-picker__title {
        margin: 0 0 8px;
        font-size: 12px;
        font-weight: 560;
        color: ${TEXT_PRIMARY};
        text-align: center;
      }
      .focus-circle-witness-picker__status {
        margin: 0 0 8px;
        font-size: 11px;
        line-height: 1.4;
        color: rgba(122, 64, 48, 0.92);
        text-align: center;
      }
      .focus-circle-witness-picker__status[hidden] {
        display: none;
      }
      .focus-circle-witness-picker__list {
        display: flex;
        flex-direction: column;
        gap: 0;
      }
      .focus-circle-witness-picker__option {
        width: 100%;
        text-align: left;
        padding: 9px 4px;
        margin: 0;
        border: 0;
        border-bottom: 1px solid rgba(209, 172, 141, 0.28);
        border-radius: 0;
        background: transparent;
        color: ${TEXT_PRIMARY};
        font: inherit;
        font-size: 11px;
        line-height: 1.4;
        cursor: pointer;
        transition: background 160ms ease;
      }
      .focus-circle-witness-picker__option:last-child {
        border-bottom: 0;
      }
      .focus-circle-witness-picker__option:hover,
      .focus-circle-witness-picker__option:focus-visible {
        background: ${GOLD_ACCENT};
        outline: none;
      }
      .focus-circle-witness-picker__option:active {
        background: rgba(196, 154, 74, 0.52);
      }
      .focus-circle-witness-picker__option:disabled {
        opacity: 0.55;
        cursor: default;
      }
      .focus-circle-witness-picker__cancel {
        width: 100%;
        margin-top: 10px;
        padding: 8px 10px;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: ${TEXT_SECONDARY};
        font: inherit;
        font-size: 11px;
        text-align: center;
        cursor: pointer;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
    `;
    document.head.appendChild(style);
  }
}

/**
 * Default Web Storage accessor. Reading localStorage itself throws
 * SecurityError when the browser blocks site data, so fall back to null.
 * @returns {Storage | null}
 */
function safeDefaultLocalStorage() {
  try {
    return typeof globalThis !== 'undefined' ? globalThis.localStorage ?? null : null;
  } catch {
    return null;
  }
}
