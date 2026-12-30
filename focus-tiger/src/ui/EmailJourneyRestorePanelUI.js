/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * ⋯ top-row Sign in / account card (T93 D6, T121 zero-knowledge passphrase). Journey log corner stays unused.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';
import { wirePreferenceSheetEmbedClose } from '../core/preferenceSheetEmbed.js';
import {
  clearPracticeBackupOptIn,
  readPracticeBackupOptIn
} from '../core/practiceBackup/practiceBackupOptIn.js';
import {
  disablePracticeBackupAndDeleteCloud,
  enablePracticeBackupOptIn,
  flushPracticeBackupUpload,
  pullAndMergePracticeBackup,
  requestPracticeBackupOtp,
  verifyPracticeBackupOtp
} from '../core/practiceBackup/practiceBackupSync.js';
import {
  emailJourneyStatusKeyForError,
  isEmailJourneyAddressValid
} from '../core/practiceBackup/emailJourneyRestoreStatus.js';
import {
  generateSuggestedPassphrase,
  validatePassphrase
} from '../core/practiceBackup/practiceBackupCryptoEnvelope.js';
import {
  clearPracticeBackupKeySession,
  hasPracticeBackupKeySession,
  onPracticeBackupKeySessionChange,
  unlockPracticeBackupKeySessionWithPassphrase
} from '../core/practiceBackup/practiceBackupKeySession.js';
import { maskEmailForAccount } from '../core/practiceBackup/maskEmailForAccount.js';
import { notifyPracticeAccountChanged } from './homeLayoutV2TopBar.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';
import { getLocale } from '../locales/i18n.js';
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
import { AccountFocusCircleBindingCardUI, t160Copy } from './AccountFocusCircleBindingCardUI.js';
import {
  createAccountHubBackupSection,
  createAccountHubMembershipRow
} from './accountHubSections.js';

const STYLE_ID = 'email-journey-restore-panel-ui-v1';
const FADE_MS = 220;

export class EmailJourneyRestorePanelUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   * @param {Storage | null} [handlers.storage]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    this._open = false;
    this._busy = false;
    /** @type {'email' | 'code' | 'setup-passphrase' | 'restore-passphrase' | 'forgot-passphrase' | 'account'} */
    this._step = 'email';
    /** @type {boolean} show code field on Account only while Delete cloud copy waits for a fresh OTP */
    this._awaitingDeleteCode = false;
    /** @type {unknown} */
    this._pendingRestoreEnvelope = null;

    this.root = createGlassCard({
      id: 'email-journey-restore-panel',
      className: 'email-journey-restore-panel',
      deck: true
    });
    this.root.hidden = true;
    this.root.dataset.testid = 'email-journey-restore-panel';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');

    this.titleEl = document.createElement('p');
    this.titleEl.className = 'email-journey-restore-panel__title';

    this.blurbEl = document.createElement('p');
    this.blurbEl.className = 'email-journey-restore-panel__blurb';

    this.privacyEl = document.createElement('p');
    this.privacyEl.className = 'email-journey-restore-panel__privacy';

    this.deviceVsBackupEl = document.createElement('p');
    this.deviceVsBackupEl.className = 'email-journey-restore-panel__device-vs-backup';
    this.deviceVsBackupEl.dataset.testid = 'email-journey-restore-device-vs-backup';

    this.accountBlurbEl = document.createElement('p');
    this.accountBlurbEl.className = 'email-journey-restore-panel__account-blurb';
    this.accountBlurbEl.dataset.testid = 'email-journey-restore-account-blurb';

    this.passphraseBlurbEl = document.createElement('p');
    this.passphraseBlurbEl.className = 'email-journey-restore-panel__passphrase-blurb';
    this.passphraseBlurbEl.dataset.testid = 'email-journey-restore-passphrase-blurb';
    this.passphraseBlurbEl.hidden = true;

    this.lockedHintEl = document.createElement('p');
    this.lockedHintEl.className = 'email-journey-restore-panel__locked-hint';
    this.lockedHintEl.dataset.testid = 'email-journey-restore-locked-hint';
    this.lockedHintEl.hidden = true;

    this.signOutHintEl = document.createElement('p');
    this.signOutHintEl.className = 'email-journey-restore-panel__sign-out-hint';
    this.signOutHintEl.dataset.testid = 'email-journey-restore-sign-out-hint';

    this.boundEl = document.createElement('p');
    this.boundEl.className = 'email-journey-restore-panel__bound';
    this.boundEl.hidden = true;

    this.emailInput = document.createElement('input');
    this.emailInput.type = 'email';
    this.emailInput.autocomplete = 'email';
    this.emailInput.className = 'email-journey-restore-panel__input';
    this.emailInput.dataset.testid = 'email-journey-restore-email';

    this.codeInput = document.createElement('input');
    this.codeInput.type = 'text';
    this.codeInput.inputMode = 'numeric';
    this.codeInput.autocomplete = 'one-time-code';
    this.codeInput.className = 'email-journey-restore-panel__input';
    this.codeInput.dataset.testid = 'email-journey-restore-code';

    this.passphraseInput = document.createElement('input');
    this.passphraseInput.type = 'password';
    this.passphraseInput.autocomplete = 'new-password';
    this.passphraseInput.className = 'email-journey-restore-panel__input';
    this.passphraseInput.dataset.testid = 'email-journey-restore-passphrase';
    this.passphraseInput.hidden = true;

    this.passphraseConfirmInput = document.createElement('input');
    this.passphraseConfirmInput.type = 'password';
    this.passphraseConfirmInput.autocomplete = 'new-password';
    this.passphraseConfirmInput.className = 'email-journey-restore-panel__input';
    this.passphraseConfirmInput.dataset.testid = 'email-journey-restore-passphrase-confirm';
    this.passphraseConfirmInput.hidden = true;

    this.generatedHintEl = document.createElement('p');
    this.generatedHintEl.className = 'email-journey-restore-panel__generated-hint';
    this.generatedHintEl.dataset.testid = 'email-journey-restore-generated-hint';
    this.generatedHintEl.hidden = true;

    this.generatePassphraseBtn = document.createElement('button');
    this.generatePassphraseBtn.type = 'button';
    this.generatePassphraseBtn.className = 'email-journey-restore-panel__btn is-quiet';
    this.generatePassphraseBtn.dataset.testid = 'email-journey-restore-generate-passphrase';
    this.generatePassphraseBtn.hidden = true;
    this.generatePassphraseBtn.addEventListener('click', () => this._onGeneratePassphrase());

    this.setPassphraseBtn = document.createElement('button');
    this.setPassphraseBtn.type = 'button';
    this.setPassphraseBtn.className = 'email-journey-restore-panel__btn is-primary';
    this.setPassphraseBtn.dataset.testid = 'email-journey-restore-set-passphrase';
    this.setPassphraseBtn.hidden = true;
    this.setPassphraseBtn.addEventListener('click', () => {
      void this._onSetPassphrase();
    });

    this.decryptBtn = document.createElement('button');
    this.decryptBtn.type = 'button';
    this.decryptBtn.className = 'email-journey-restore-panel__btn is-primary';
    this.decryptBtn.dataset.testid = 'email-journey-restore-decrypt';
    this.decryptBtn.hidden = true;
    this.decryptBtn.addEventListener('click', () => {
      void this._onDecryptRestore();
    });

    this.unlockBtn = document.createElement('button');
    this.unlockBtn.type = 'button';
    this.unlockBtn.className = 'email-journey-restore-panel__btn is-primary';
    this.unlockBtn.dataset.testid = 'email-journey-restore-unlock';
    this.unlockBtn.hidden = true;
    this.unlockBtn.addEventListener('click', () => {
      void this._onUnlockAccount();
    });

    this.forgotPassphraseBtn = document.createElement('button');
    this.forgotPassphraseBtn.type = 'button';
    this.forgotPassphraseBtn.className = 'email-journey-restore-panel__btn is-quiet';
    this.forgotPassphraseBtn.dataset.testid = 'email-journey-restore-forgot-passphrase';
    this.forgotPassphraseBtn.hidden = true;
    this.forgotPassphraseBtn.addEventListener('click', () => {
      void this._onStartForgotPassphrase();
    });

    this.confirmResetBtn = document.createElement('button');
    this.confirmResetBtn.type = 'button';
    this.confirmResetBtn.className = 'email-journey-restore-panel__btn is-primary';
    this.confirmResetBtn.dataset.testid = 'email-journey-restore-confirm-reset';
    this.confirmResetBtn.hidden = true;
    this.confirmResetBtn.addEventListener('click', () => {
      void this._onConfirmForgotReset();
    });

    this.footConsentEl = document.createElement('p');
    this.footConsentEl.className = 'email-journey-restore-panel__foot-consent';
    this.footConsentEl.dataset.testid = 'email-journey-restore-foot-consent';

    this.changeEmailBtn = document.createElement('button');
    this.changeEmailBtn.type = 'button';
    this.changeEmailBtn.className = 'email-journey-restore-panel__btn is-quiet';
    this.changeEmailBtn.dataset.testid = 'email-journey-restore-change-email';
    this.changeEmailBtn.addEventListener('click', () => this._onChangeEmail());

    this.retryBtn = document.createElement('button');
    this.retryBtn.type = 'button';
    this.retryBtn.className = 'email-journey-restore-panel__btn';
    this.retryBtn.dataset.testid = 'email-journey-restore-retry';
    this.retryBtn.addEventListener('click', () => {
      void this._onRetryBackup();
    });

    this.statusEl = document.createElement('p');
    this.statusEl.className = 'email-journey-restore-panel__status';
    this.statusEl.dataset.testid = 'email-journey-restore-status';
    this.statusEl.hidden = true;

    this.sendCodeBtn = document.createElement('button');
    this.sendCodeBtn.type = 'button';
    this.sendCodeBtn.className = 'email-journey-restore-panel__btn is-primary';
    this.sendCodeBtn.dataset.testid = 'email-journey-restore-send';
    this.sendCodeBtn.addEventListener('click', () => {
      void this._onSendCode();
    });

    this.verifyBtn = document.createElement('button');
    this.verifyBtn.type = 'button';
    this.verifyBtn.className = 'email-journey-restore-panel__btn is-primary';
    this.verifyBtn.dataset.testid = 'email-journey-restore-verify';
    this.verifyBtn.addEventListener('click', () => {
      void this._onVerify();
    });

    this.signOutBtn = document.createElement('button');
    this.signOutBtn.type = 'button';
    this.signOutBtn.className = 'email-journey-restore-panel__btn';
    this.signOutBtn.dataset.testid = 'email-journey-restore-sign-out';
    this.signOutBtn.addEventListener('click', () => this._onSignOut());

    this.deleteBtn = document.createElement('button');
    this.deleteBtn.type = 'button';
    this.deleteBtn.className = 'email-journey-restore-panel__btn';
    this.deleteBtn.dataset.testid = 'email-journey-restore-delete';
    this.deleteBtn.addEventListener('click', () => {
      void this._onDeleteCloud();
    });

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'email-journey-restore-panel__close';
    this.closeBtn.addEventListener('click', () => this.closePanel());

    this.actions = document.createElement('div');
    this.actions.className = 'email-journey-restore-panel__actions';
    this.actions.append(
      this.sendCodeBtn,
      this.changeEmailBtn,
      this.verifyBtn,
      this.setPassphraseBtn,
      this.generatePassphraseBtn,
      this.decryptBtn,
      this.unlockBtn,
      this.confirmResetBtn,
      this.forgotPassphraseBtn,
      this.retryBtn,
      this.signOutBtn,
      this.deleteBtn
    );

    // Unified Account Hub (T160-K2): 3 structured sections
    this.hubSubtitleEl = document.createElement('p');
    this.hubSubtitleEl.className = 'account-hub__subtitle';
    this.hubSubtitleEl.dataset.testid = 'account-hub-subtitle';

    // Section 1: Account & Membership
    this.accountSectionEl = document.createElement('section');
    this.accountSectionEl.className = 'account-hub__section';
    this.accountSectionEl.dataset.testid = 'account-hub-section-account';
    this.accountSectionTitleEl = document.createElement('h3');
    this.accountSectionTitleEl.className = 'account-hub__section-title';
    this.accountSectionEl.append(
      this.accountSectionTitleEl,
      this.blurbEl,
      this.deviceVsBackupEl,
      this.accountBlurbEl,
      this.passphraseBlurbEl,
      this.lockedHintEl,
      this.privacyEl,
      this.boundEl,
      this.emailInput,
      this.codeInput,
      this.passphraseInput,
      this.passphraseConfirmInput,
      this.generatedHintEl,
      this.statusEl,
      this.actions,
      this.signOutHintEl,
      this.footConsentEl
    );
    this._membershipRow = createAccountHubMembershipRow(this.accountSectionEl, {
      storage: this._storage,
      onOpenMembership: handlers.onOpenMembership
    });

    // Section 2: Practice Data Safety & Backup (connected to T159)
    this.backupSectionEl = document.createElement('section');
    this.backupSectionEl.className = 'account-hub__section';
    this.backupSectionEl.dataset.testid = 'account-hub-section-backup';
    this.backupSectionTitleEl = document.createElement('h3');
    this.backupSectionTitleEl.className = 'account-hub__section-title';
    this.backupSectionSubEl = document.createElement('p');
    this.backupSectionSubEl.className = 'account-hub__section-sub';
    this.backupSectionEl.append(this.backupSectionTitleEl, this.backupSectionSubEl);
    this._backupSection = createAccountHubBackupSection(this.backupSectionEl, {
      storage: this._storage,
      desktopShell: handlers.desktopShell,
      onImported: handlers.onImported
    });

    // Section 3: Focus Circle Identity Binding (connected to T160-K1)
    this.circleSectionEl = document.createElement('section');
    this.circleSectionEl.className = 'account-hub__section';
    this.circleSectionEl.dataset.testid = 'account-hub-section-circle';
    this.circleSectionTitleEl = document.createElement('h3');
    this.circleSectionTitleEl.className = 'account-hub__section-title';
    this.circleSectionEl.append(this.circleSectionTitleEl);
    this.circleBindingCardUI = new AccountFocusCircleBindingCardUI(this.circleSectionEl, {
      storage: this._storage,
      cloudBaseUrl: handlers.cloudBaseUrl,
      fetchImpl: handlers.fetchImpl,
      timeZone: handlers.timeZone,
      onRestored: handlers.onFocusCircleRestored
    });

    this.root.append(
      this.titleEl,
      this.hubSubtitleEl,
      this.accountSectionEl,
      this.backupSectionEl,
      this.circleSectionEl,
      this.closeBtn
    );
    mountRoot.appendChild(this.root);
    wirePreferenceSheetEmbedClose(this.root, () => this.closePanel({ immediate: true }));

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._unsubKeySession = onPracticeBackupKeySessionChange(() => this._refreshBound());
    this._refreshTexts();
    this._refreshBound();
  }

  destroy() {
    this._unsubLocale?.();
    this._unsubKeySession?.();
    this._membershipRow?.destroy();
    this._backupSection?.destroy();
    this.circleBindingCardUI?.destroy();
    this._releaseEscapeLayer();
    this.root.remove();
  }

  isOpen() {
    return this._open;
  }

  openPanel() {
    if (this._open) return;
    this._open = true;
    this._step = this._isBound() ? 'account' : 'email';
    this._refreshBound();
    this._membershipRow?.refresh();
    void this.circleBindingCardUI?.refresh();
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.style.opacity = '1';
    this.root.style.transform = 'translate(-50%, 0)';
    this._pushEscapeLayer();
    focusPanelOpenTarget(this.closeBtn);
    this.handlers.onOpen?.();
  }

  /** TD-03 SC-09 L515: Esc closes the Sign in / account card (topmost layer only). */
  _pushEscapeLayer() {
    this._popEscapeLayer?.();
    ensureOverlayEscapeListener();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'email-journey-restore-panel',
      dismiss: () => this.closePanel()
    });
  }

  _releaseEscapeLayer() {
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  closePanel(opts = {}) {
    if (!this._open) return;
    this._open = false;
    this._releaseEscapeLayer();
    if (opts.immediate) {
      this.root.hidden = true;
      this.root.style.opacity = '0';
      this.root.style.transform = 'translate(-50%, 8px)';
      this.handlers.onClose?.();
      return;
    }
    this.root.style.opacity = '0';
    this.root.style.transform = 'translate(-50%, 8px)';
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS);
    this.handlers.onClose?.();
  }

  _refreshTexts() {
    this.blurbEl.textContent = t('EMAIL_JOURNEY_PANEL_BLURB');
    this.deviceVsBackupEl.textContent = t('EMAIL_JOURNEY_DEVICE_VS_BACKUP');
    this.accountBlurbEl.textContent = t('EMAIL_JOURNEY_ACCOUNT_BLURB');
    this.lockedHintEl.textContent = t('EMAIL_JOURNEY_LOCKED_HINT');
    this.signOutHintEl.textContent = t('EMAIL_JOURNEY_SIGN_OUT_HINT');
    this.privacyEl.textContent = t('EMAIL_JOURNEY_PRIVACY');
    this.emailInput.placeholder = t('EMAIL_JOURNEY_EMAIL');
    this.codeInput.placeholder = t('EMAIL_JOURNEY_CODE');
    this.passphraseInput.placeholder = t('EMAIL_JOURNEY_PASSPHRASE_PLACEHOLDER');
    this.passphraseConfirmInput.placeholder = t('EMAIL_JOURNEY_PASSPHRASE_CONFIRM_PLACEHOLDER');
    this.footConsentEl.textContent = t('EMAIL_JOURNEY_FOOT_CONSENT');
    this.sendCodeBtn.textContent = t('EMAIL_JOURNEY_CONTINUE');
    this.changeEmailBtn.textContent = t('EMAIL_JOURNEY_CHANGE_EMAIL');
    this.verifyBtn.textContent = t('EMAIL_JOURNEY_VERIFY');
    this.generatePassphraseBtn.textContent = t('EMAIL_JOURNEY_PASSPHRASE_GENERATE');
    this.setPassphraseBtn.textContent = t('EMAIL_JOURNEY_PASSPHRASE_SET_BTN');
    this.decryptBtn.textContent = t('EMAIL_JOURNEY_RESTORE_PASSPHRASE_BTN');
    this.unlockBtn.textContent = t('EMAIL_JOURNEY_UNLOCK_BTN');
    this.forgotPassphraseBtn.textContent = t('EMAIL_JOURNEY_FORGOT_PASSPHRASE');
    this.confirmResetBtn.textContent = t('EMAIL_JOURNEY_FORGOT_CONFIRM_BTN');
    this.retryBtn.textContent = t('EMAIL_JOURNEY_BACKUP_RETRY');
    this.signOutBtn.textContent = t('EMAIL_JOURNEY_SIGN_OUT');
    this.deleteBtn.textContent = t('EMAIL_JOURNEY_DELETE_CLOUD');
    this.closeBtn.textContent = t('EMAIL_JOURNEY_CLOSE');
    const loc = getLocale();
    this.hubSubtitleEl.textContent = t160Copy('ACCOUNT_HUB_SUBTITLE', {}, loc);
    this.accountSectionTitleEl.textContent = t160Copy('ACCOUNT_HUB_SECTION_ACCOUNT_TITLE', {}, loc);
    this.backupSectionTitleEl.textContent = t160Copy('ACCOUNT_HUB_SECTION_BACKUP_TITLE', {}, loc);
    this.backupSectionSubEl.textContent = t160Copy('ACCOUNT_HUB_SECTION_BACKUP_SUBTITLE', {}, loc);
    this.circleSectionTitleEl.textContent = t160Copy('ACCOUNT_HUB_SECTION_CIRCLE_TITLE', {}, loc);
    this._membershipRow?.setLocale(loc);
    this._backupSection?.setLocale(loc);
    this.circleBindingCardUI?.setLocale(loc);
    this._refreshBound();
  }

  _isBound() {
    const opt = readPracticeBackupOptIn(this._storage);
    return Boolean(opt.enabled && opt.deviceToken && opt.email);
  }

  _refreshBound() {
    const opt = readPracticeBackupOptIn(this._storage);
    const on = Boolean(opt.enabled && opt.deviceToken && opt.email);
    if (on && (this._step === 'email' || this._step === 'code')) {
      this._step = 'account';
    }
    const step = this._step;
    const emailStep = step === 'email';
    const codeStep = step === 'code';
    const setupStep = step === 'setup-passphrase';
    const restoreStep = step === 'restore-passphrase';
    const forgotStep = step === 'forgot-passphrase';
    const accountStep = step === 'account';
    const lockedAccount = accountStep && on && !hasPracticeBackupKeySession(opt.email);

    if (setupStep) {
      this.titleEl.textContent = t('EMAIL_JOURNEY_PASSPHRASE_TITLE');
      this.passphraseBlurbEl.textContent = t('EMAIL_JOURNEY_PASSPHRASE_BLURB');
    } else if (restoreStep) {
      this.titleEl.textContent = t('EMAIL_JOURNEY_RESTORE_PASSPHRASE_TITLE');
      this.passphraseBlurbEl.textContent = t('EMAIL_JOURNEY_RESTORE_PASSPHRASE_BLURB');
    } else if (forgotStep) {
      this.titleEl.textContent = t('EMAIL_JOURNEY_FORGOT_TITLE');
      this.passphraseBlurbEl.textContent = t('EMAIL_JOURNEY_FORGOT_WARNING');
    } else {
      this.titleEl.textContent = accountStep
        ? t('EMAIL_JOURNEY_ACCOUNT_TITLE')
        : t('EMAIL_JOURNEY_PANEL_TITLE');
    }

    const introStep = emailStep || codeStep;
    this.blurbEl.hidden = !introStep;
    this.deviceVsBackupEl.hidden = !introStep;
    this.accountBlurbEl.hidden = !accountStep;
    this.passphraseBlurbEl.hidden = !(setupStep || restoreStep || forgotStep);
    this.lockedHintEl.hidden = !lockedAccount;
    this.signOutHintEl.hidden = !accountStep;
    this.privacyEl.hidden = true;
    this.emailInput.hidden = !introStep;
    this.emailInput.readOnly = codeStep;
    const showCode = codeStep || (accountStep && this._awaitingDeleteCode) || forgotStep;
    this.codeInput.hidden = !showCode;
    if (accountStep && !this._awaitingDeleteCode) {
      this.codeInput.value = '';
    }
    const showPassphrase = setupStep || restoreStep || lockedAccount;
    this.passphraseInput.hidden = !showPassphrase;
    this.passphraseConfirmInput.hidden = !setupStep;
    if (!showPassphrase) {
      this.passphraseInput.value = '';
      this.passphraseConfirmInput.value = '';
    }
    if (!setupStep) {
      this.generatedHintEl.hidden = true;
      this.generatedHintEl.textContent = '';
    }
    this.footConsentEl.hidden = !emailStep;
    this.sendCodeBtn.hidden = !emailStep;
    this.changeEmailBtn.hidden = !codeStep;
    this.verifyBtn.hidden = !codeStep;
    this.setPassphraseBtn.hidden = !setupStep;
    this.generatePassphraseBtn.hidden = !setupStep;
    this.decryptBtn.hidden = !restoreStep;
    this.unlockBtn.hidden = !lockedAccount;
    this.forgotPassphraseBtn.hidden = !(restoreStep || lockedAccount);
    this.confirmResetBtn.hidden = !forgotStep;
    this.signOutBtn.hidden = !accountStep;
    this.deleteBtn.hidden = !accountStep;
    const backupLocked = Boolean(accountStep && (lockedAccount || opt.lastUploadError === 'locked'));
    const backupFailed = Boolean(
      accountStep && opt.lastUploadError && opt.lastUploadError !== 'locked'
    );
    this.retryBtn.hidden = !(backupFailed && !lockedAccount);
    if (accountStep || setupStep || restoreStep || forgotStep) {
      this.boundEl.hidden = !opt.email;
      this.boundEl.textContent = opt.email ? maskEmailForAccount(opt.email) : '';
      this.emailInput.value = opt.email || '';
    } else {
      this.boundEl.hidden = true;
    }
    if (accountStep) {
      this.statusEl.hidden = false;
      if (backupLocked) {
        this.statusEl.dataset.kind = 'pending';
        this.statusEl.textContent = t('EMAIL_JOURNEY_BACKUP_LOCKED');
      } else if (backupFailed) {
        this.statusEl.dataset.kind = 'error';
        this.statusEl.textContent = t('EMAIL_JOURNEY_BACKUP_FAIL');
      } else {
        this.statusEl.dataset.kind = 'ok';
        this.statusEl.textContent = t('EMAIL_JOURNEY_BACKUP_OK');
      }
    }
  }

  /**
   * @param {string} key
   * @param {'ok' | 'pending' | 'error'} [kind]
   */
  _setFormStatus(key, kind = 'ok') {
    this.statusEl.hidden = false;
    this.statusEl.textContent = t(key);
    this.statusEl.dataset.kind = kind;
  }

  _setBusy(busy) {
    this._busy = Boolean(busy);
    this.sendCodeBtn.disabled = this._busy;
    this.changeEmailBtn.disabled = this._busy;
    this.verifyBtn.disabled = this._busy;
    this.setPassphraseBtn.disabled = this._busy;
    this.generatePassphraseBtn.disabled = this._busy;
    this.decryptBtn.disabled = this._busy;
    this.unlockBtn.disabled = this._busy;
    this.forgotPassphraseBtn.disabled = this._busy;
    this.confirmResetBtn.disabled = this._busy;
    this.retryBtn.disabled = this._busy;
    this.signOutBtn.disabled = this._busy;
    this.deleteBtn.disabled = this._busy;
  }

  _onChangeEmail() {
    if (this._busy) return;
    this._step = 'email';
    this._awaitingDeleteCode = false;
    this._pendingRestoreEnvelope = null;
    this.codeInput.value = '';
    this.emailInput.readOnly = false;
    this._refreshBound();
  }

  _onGeneratePassphrase() {
    if (this._busy) return;
    const suggested = generateSuggestedPassphrase();
    this.passphraseInput.value = suggested;
    this.passphraseConfirmInput.value = suggested;
    this.generatedHintEl.hidden = false;
    this.generatedHintEl.textContent = `${t('EMAIL_JOURNEY_PASSPHRASE_GENERATED_HINT')} ${suggested}`;
    // A freshly generated passphrase replaces whatever the user typed, so a
    // previous validation error (e.g. "at least 8 characters") no longer applies.
    this._clearFormStatus();
  }

  _clearFormStatus() {
    this.statusEl.hidden = true;
    this.statusEl.textContent = '';
    delete this.statusEl.dataset.kind;
  }

  async _onSetPassphrase() {
    if (this._busy) return;
    const pass = this.passphraseInput.value;
    const confirm = this.passphraseConfirmInput.value;
    const check = validatePassphrase(pass);
    if (!check.ok) {
      this._setFormStatus('EMAIL_JOURNEY_STATUS_PASSPHRASE_SHORT', 'error');
      return;
    }
    if (pass !== confirm) {
      this._setFormStatus('EMAIL_JOURNEY_STATUS_PASSPHRASE_MISMATCH', 'error');
      return;
    }
    const opt = readPracticeBackupOptIn(this._storage);
    if (!opt.email) {
      this._setFormStatus('EMAIL_JOURNEY_STATUS_INVALID', 'error');
      return;
    }
    this._setBusy(true);
    this._setFormStatus('EMAIL_JOURNEY_STATUS_SENDING', 'pending');
    try {
      await unlockPracticeBackupKeySessionWithPassphrase(opt.email, pass);
      const uploaded = await flushPracticeBackupUpload({
        storage: this._storage,
        force: true
      });
      this.passphraseInput.value = '';
      this.passphraseConfirmInput.value = '';
      this.generatedHintEl.hidden = true;
      this.generatedHintEl.textContent = '';
      this._step = 'account';
      this._refreshBound();
      if (uploaded.ok) {
        this._setFormStatus('EMAIL_JOURNEY_STATUS_ENABLED', 'ok');
      } else {
        this._setFormStatus(
          emailJourneyStatusKeyForError({ reason: uploaded.reason }),
          'error'
        );
      }
      notifyPracticeAccountChanged();
    } catch (err) {
      this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
    } finally {
      this._setBusy(false);
    }
  }

  async _onDecryptRestore() {
    if (this._busy) return;
    const pass = this.passphraseInput.value;
    if (!pass) {
      this._setFormStatus('EMAIL_JOURNEY_STATUS_WRONG_PASSPHRASE', 'error');
      return;
    }
    this._setBusy(true);
    this._setFormStatus('EMAIL_JOURNEY_STATUS_SENDING', 'pending');
    try {
      const pulled = await pullAndMergePracticeBackup({
        storage: this._storage,
        passphrase: pass,
        envelope: this._pendingRestoreEnvelope
      });
      if (!pulled.ok) {
        this._setFormStatus(
          emailJourneyStatusKeyForError({ reason: pulled.reason }),
          'error'
        );
        return;
      }
      this._pendingRestoreEnvelope = null;
      this.passphraseInput.value = '';
      await flushPracticeBackupUpload({ storage: this._storage, force: true });
      this._step = 'account';
      this._refreshBound();
      this._setFormStatus('EMAIL_JOURNEY_STATUS_MERGED', 'ok');
      notifyPracticeAccountChanged();
    } catch (err) {
      this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
    } finally {
      this._setBusy(false);
    }
  }

  async _onUnlockAccount() {
    if (this._busy) return;
    const pass = this.passphraseInput.value;
    const check = validatePassphrase(pass);
    if (!check.ok) {
      this._setFormStatus('EMAIL_JOURNEY_STATUS_PASSPHRASE_SHORT', 'error');
      return;
    }
    const opt = readPracticeBackupOptIn(this._storage);
    if (!opt.email) return;
    this._setBusy(true);
    this._setFormStatus('EMAIL_JOURNEY_STATUS_SENDING', 'pending');
    try {
      // Verify passphrase against existing encrypted cloud copy when present.
      const pulled = await pullAndMergePracticeBackup({
        storage: this._storage,
        passphrase: pass
      });
      if (!pulled.ok && pulled.reason === 'wrong_passphrase') {
        this._setFormStatus('EMAIL_JOURNEY_STATUS_WRONG_PASSPHRASE', 'error');
        return;
      }
      if (!hasPracticeBackupKeySession(opt.email)) {
        await unlockPracticeBackupKeySessionWithPassphrase(opt.email, pass);
      }
      this.passphraseInput.value = '';
      await flushPracticeBackupUpload({ storage: this._storage, force: true });
      this._refreshBound();
      this._setFormStatus('EMAIL_JOURNEY_STATUS_UNLOCKED', 'ok');
    } catch (err) {
      this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
    } finally {
      this._setBusy(false);
    }
  }

  async _onStartForgotPassphrase() {
    if (this._busy) return;
    const email =
      this.emailInput.value.trim() ||
      readPracticeBackupOptIn(this._storage).email ||
      '';
    if (!email) return;
    this._setBusy(true);
    this._setFormStatus('EMAIL_JOURNEY_STATUS_SENDING', 'pending');
    try {
      await requestPracticeBackupOtp(email);
      this._step = 'forgot-passphrase';
      this.codeInput.value = '';
      this._refreshBound();
      this._setFormStatus('EMAIL_JOURNEY_STATUS_SENT', 'ok');
    } catch (err) {
      this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
    } finally {
      this._setBusy(false);
    }
  }

  async _onConfirmForgotReset() {
    if (this._busy) return;
    const code = this.codeInput.value.trim();
    if (!code) {
      this._setFormStatus('EMAIL_JOURNEY_STATUS_INVALID', 'error');
      return;
    }
    this._setBusy(true);
    try {
      const result = await disablePracticeBackupAndDeleteCloud({
        storage: this._storage,
        code
      });
      if (!result.ok) {
        throw Object.assign(new Error(result.reason || 'fail'), {
          reason: result.reason
        });
      }
      this._pendingRestoreEnvelope = null;
      this._awaitingDeleteCode = false;
      this.codeInput.value = '';
      this.passphraseInput.value = '';
      this._step = 'email';
      this.emailInput.readOnly = false;
      this._refreshBound();
      this._setFormStatus('EMAIL_JOURNEY_STATUS_RESET_READY', 'ok');
      notifyPracticeAccountChanged();
    } catch (err) {
      this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
    } finally {
      this._setBusy(false);
    }
  }

  async _onRetryBackup() {
    if (this._busy) return;
    this._setBusy(true);
    this._setFormStatus('EMAIL_JOURNEY_STATUS_SENDING', 'pending');
    try {
      await flushPracticeBackupUpload({ storage: this._storage, force: true });
      this._refreshBound();
    } catch (err) {
      this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
    } finally {
      this._setBusy(false);
    }
  }

  async _onSendCode() {
    if (this._busy) return;
    const email = this.emailInput.value.trim();
    if (!isEmailJourneyAddressValid(email)) {
      this._setFormStatus('EMAIL_JOURNEY_STATUS_INVALID', 'error');
      return;
    }
    this._setBusy(true);
    this._setFormStatus('EMAIL_JOURNEY_STATUS_SENDING', 'pending');
    try {
      await requestPracticeBackupOtp(email);
      this._step = 'code';
      this._refreshBound();
      this._setFormStatus('EMAIL_JOURNEY_STATUS_SENT', 'ok');
    } catch (err) {
      this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
    } finally {
      this._setBusy(false);
    }
  }

  async _onVerify() {
    if (this._busy) return;
    const email = this.emailInput.value.trim();
    if (!isEmailJourneyAddressValid(email)) {
      this._setFormStatus('EMAIL_JOURNEY_STATUS_INVALID', 'error');
      return;
    }
    this._setBusy(true);
    try {
      const res = await verifyPracticeBackupOtp(email, this.codeInput.value.trim());
      const resolvedEmail =
        res && typeof res === 'object' && typeof res.email === 'string'
          ? res.email
          : email;
      const deviceToken =
        res && typeof res === 'object' && typeof res.deviceToken === 'string'
          ? res.deviceToken
          : '';
      if (!deviceToken) throw new Error('no_token');
      enablePracticeBackupOptIn(this._storage, {
        email: resolvedEmail,
        deviceToken
      });
      void this.circleBindingCardUI?.refresh();
      const pulled = await pullAndMergePracticeBackup({
        storage: this._storage
      });
      if (pulled.reason === 'practice_backup_disabled') {
        this._setFormStatus('EMAIL_JOURNEY_STATUS_UNAVAILABLE', 'error');
        this._refreshBound();
        return;
      }
      this._awaitingDeleteCode = false;
      this.codeInput.value = '';
      if (pulled.needsPassphrase && pulled.envelope) {
        this._pendingRestoreEnvelope = pulled.envelope;
        this._step = 'restore-passphrase';
        this._refreshBound();
        notifyPracticeAccountChanged();
        return;
      }
      if (!hasPracticeBackupKeySession(resolvedEmail)) {
        this._step = 'setup-passphrase';
        this._refreshBound();
        notifyPracticeAccountChanged();
        return;
      }
      await flushPracticeBackupUpload({ storage: this._storage, force: true });
      this._setFormStatus(
        pulled.merged
          ? 'EMAIL_JOURNEY_STATUS_MERGED'
          : 'EMAIL_JOURNEY_STATUS_ENABLED',
        'ok'
      );
      this._refreshBound();
      notifyPracticeAccountChanged();
    } catch (err) {
      this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
    } finally {
      this._setBusy(false);
    }
  }

  _onSignOut() {
    if (this._busy) return;
    const opt = readPracticeBackupOptIn(this._storage);
    clearPracticeBackupKeySession(opt.email);
    clearPracticeBackupOptIn(this._storage);
    this._step = 'email';
    this._awaitingDeleteCode = false;
    this._pendingRestoreEnvelope = null;
    this.codeInput.value = '';
    this.passphraseInput.value = '';
    this.passphraseConfirmInput.value = '';
    this.emailInput.readOnly = false;
    this._refreshBound();
    this.circleBindingCardUI?.syncSignedOutState();
    this._setFormStatus('EMAIL_JOURNEY_STATUS_SIGNED_OUT', 'ok');
    notifyPracticeAccountChanged();
  }

  async _onDeleteCloud() {
    if (this._busy) return;
    const code = this.codeInput.value.trim();
    if (!code) {
      this._setFormStatus('EMAIL_JOURNEY_STATUS_SENDING', 'pending');
      this._setBusy(true);
      try {
        const email =
          this.emailInput.value.trim() ||
          readPracticeBackupOptIn(this._storage).email ||
          '';
        await requestPracticeBackupOtp(email);
        this._awaitingDeleteCode = true;
        this._refreshBound();
        this._setFormStatus('EMAIL_JOURNEY_STATUS_SENT', 'ok');
      } catch (err) {
        this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
      } finally {
        this._setBusy(false);
      }
      return;
    }
    this._setBusy(true);
    try {
      const result = await disablePracticeBackupAndDeleteCloud({
        storage: this._storage,
        code
      });
      if (!result.ok) throw Object.assign(new Error(result.reason || 'fail'), {
        reason: result.reason
      });
      this._awaitingDeleteCode = false;
      this._pendingRestoreEnvelope = null;
      this.codeInput.value = '';
      this._step = 'email';
      this._setFormStatus('EMAIL_JOURNEY_STATUS_DELETED', 'ok');
      this._refreshBound();
      notifyPracticeAccountChanged();
    } catch (err) {
      this._setFormStatus(emailJourneyStatusKeyForError(err), 'error');
    } finally {
      this._setBusy(false);
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .email-journey-restore-panel {
        position: fixed;
        left: 50%;
        bottom: 18%;
        z-index: ${Z.DOCK};
        width: min(480px, calc(100vw - 32px));
        padding: 16px 18px;
        ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        box-shadow: ${GLASS_SHADOW};
        transform: translate(-50%, 8px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        opacity: 0;
        max-height: min(78vh, calc(100dvh - 120px));
        overflow: auto;
        color: #4a3a28;
      }
      @media (min-width: 900px) {
        .email-journey-restore-panel {
          bottom: 10%;
          width: min(540px, calc(100vw - 32px));
          max-height: min(82vh, calc(100dvh - 96px));
        }
      }
      .account-hub__subtitle {
        margin: 0 0 12px;
        font-size: 12.5px;
        line-height: 1.45;
        color: rgba(74, 58, 40, 0.8);
      }
      .account-hub__section {
        padding: 12px 14px;
        margin: 0 0 12px;
        border-radius: 14px;
        background: rgba(255, 252, 245, 0.56);
        border: 1px solid rgba(139, 115, 85, 0.18);
      }
      .account-hub__section-title {
        margin: 0 0 8px;
        font-size: 13.5px;
        font-weight: 650;
        color: #3a2b1c;
      }
      .account-hub__section-sub {
        margin: 0 0 10px;
        font-size: 12.5px;
        line-height: 1.45;
        color: rgba(74, 58, 40, 0.82);
      }
      .account-hub__membership {
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px solid rgba(139, 115, 85, 0.16);
        display: flex;
        flex-direction: column;
        gap: 6px;
        align-items: flex-start;
      }
      .account-hub__membership-label {
        margin: 0;
        font-size: 12px;
        font-weight: 600;
        color: rgba(74, 58, 40, 0.78);
      }
      .account-hub__membership-status {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.45;
        color: #4a3a28;
      }
      :lang(ja) .account-hub__subtitle,
      :lang(ja) .account-hub__section-sub,
      :lang(ja) .account-hub__membership-status {
        line-break: strict;
        overflow-wrap: anywhere;
      }
      .email-journey-restore-panel__title {
        margin: 0 0 6px;
        font-weight: 650;
        font-size: 15px;
      }
      .email-journey-restore-panel__blurb,
      .email-journey-restore-panel__device-vs-backup,
      .email-journey-restore-panel__account-blurb,
      .email-journey-restore-panel__passphrase-blurb,
      .email-journey-restore-panel__locked-hint,
      .email-journey-restore-panel__generated-hint,
      .email-journey-restore-panel__sign-out-hint,
      .email-journey-restore-panel__privacy,
      .email-journey-restore-panel__bound,
      .email-journey-restore-panel__status {
        margin: 0 0 10px;
        font-size: 13px;
        line-height: 1.45;
      }
      .email-journey-restore-panel__generated-hint {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 12px;
        word-break: break-all;
      }
      .email-journey-restore-panel__input {
        display: block;
        width: 100%;
        box-sizing: border-box;
        margin: 0 0 8px;
        padding: 8px 10px;
        font: inherit;
        border-radius: 10px;
        border: 1px solid rgba(139,115,85,.22);
        background: rgba(255,252,245,.9);
        color: #4a3a28;
      }
      .email-journey-restore-panel__input[hidden] {
        display: none;
      }
      .email-journey-restore-panel__foot-consent {
        margin: 10px 0 0;
        font-size: 12px;
        line-height: 1.4;
        opacity: 0.82;
      }
      .email-journey-restore-panel__btn.is-quiet {
        background: transparent;
      }
      .email-journey-restore-panel__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .email-journey-restore-panel__btn,
      .email-journey-restore-panel__close {
        font: inherit;
        font-size: 13px;
        padding: 8px 12px;
        border-radius: 12px;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        cursor: pointer;
        transition: background 140ms ease, transform 120ms ease;
      }
      .email-journey-restore-panel__btn:hover:not(:disabled),
      .email-journey-restore-panel__close:hover:not(:disabled) {
        background: ${SECONDARY_BTN_BG_HOVER};
      }
      .email-journey-restore-panel__btn.is-primary {
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        border-color: ${PRIMARY_BTN_BORDER};
      }
      .email-journey-restore-panel__btn.is-primary:hover:not(:disabled) {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      .email-journey-restore-panel__btn:active:not(:disabled),
      .email-journey-restore-panel__close:active:not(:disabled) {
        transform: translateY(1px);
      }
      .email-journey-restore-panel__close {
        margin-top: 12px;
      }
      body.ft-wide-stage-email-journey .email-journey-restore-panel,
      body.ft-narrow-stage-email-journey .email-journey-restore-panel {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      /* 375 narrow home: the panel is a BODY child, but the glass-card deck
         writes an inline z-index (GLASS_CARD 18 / GLASS_CARD_FRONT 19) that
         beats the stylesheet. #ft-narrow-idle-shell (NARROW_SHELL 30) hosts
         Begin Practice and the bottom home icons, so they painted over the
         lower part of this panel. Lift the standalone (not sheet-embedded)
         panel to the body-mounted preference tier (REMINDER_PANEL 35), which
         clears the shell (30) and staged home chrome (NARROW_STAGE 32) and
         stays below toasts. !important is required to beat the inline value. */
      body > .email-journey-restore-panel:not([data-pref-sheet-embed='1']) {
        z-index: ${Z.REMINDER_PANEL} !important;
      }
    `;
    document.head.appendChild(style);
  }
}

/**
 * Move keyboard focus into an aria-modal panel when it opens (same convention as
 * JourneyLogUI / SupportYinModalUI). Null-safe for minimal DOM stubs.
 * @param {{ focus?: (opts?: object) => void } | null | undefined} el
 */
function focusPanelOpenTarget(el) {
  if (typeof el?.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    try {
      el.focus();
    } catch {
      /* focus is best-effort */
    }
  }
}
