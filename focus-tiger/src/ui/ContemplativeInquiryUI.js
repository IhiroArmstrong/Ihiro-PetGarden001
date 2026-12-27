/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T79 Sit-with-a-question card — Idle Inspiration menu. Fixed copy only.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID,
  CONTEMPLATIVE_INQUIRY_KOANS,
  getContemplativeInquiryKoan,
  getNextContemplativeInquiryKoan
} from '../core/contemplativeInquiryCatalog.js';
import {
  CONTEMPLATIVE_INQUIRY_SIT_MS,
  contemplativeInquirySideKey,
  disableContemplativeInquiryMenu,
  incrementContemplativeInquiryVisit,
  isContemplativeInquiryMenuVisible,
  markContemplativeInquiryFirewallSeen,
  markContemplativeInquiryQuestionSat,
  readContemplativeInquiryMemory,
  setContemplativeInquiryQuestion
} from '../core/contemplativeInquiryMemory.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import {
  OVERLAY_BACKDROP_FADE_MS,
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { Z } from './zIndexLayers.js';
import { createYinSceneLineSpeech } from '../core/yinSceneLineSpeech.js';
import { createYinVoiceReplayControls } from './yinVoiceReplayControls.js';

const STYLE_ID = 'contemplative-inquiry-card-styles-v3';
const ROOT_ID = 'contemplative-inquiry-card';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;

/**
 * @typedef {'firewall' | 'support-bridge' | 'sit-again' | 'question' | 'browse' | 'invite' | 'sit' | 'after' | 'landing' | 'knowledge'} InquiryStep
 */

export class ContemplativeInquiryUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   * @param {() => void} [handlers.onMenuVisibilityChange]
   * @param {() => void} [handlers.onAcknowledge]
   * @param {() => void} [handlers.onLand]
   * @param {() => void} [handlers.onRequestConfide]
   * @param {() => Promise<boolean> | boolean} [handlers.onSitStart]
   * @param {() => void} [handlers.onSitEnd]
   * @param {() => Promise<boolean> | boolean} [handlers.onToggleSitMusic]
   * @param {Storage | null} [handlers.storage]
   * @param {number} [handlers.sitMs]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      safeDefaultLocalStorage() ??
      BLOCKED_STORAGE_STUB;
    this._sitMs = handlers.sitMs ?? CONTEMPLATIVE_INQUIRY_SIT_MS;
    this._open = false;
    /** @type {InquiryStep} */
    this._step = 'firewall';
    this._exitKind = '';
    this._activeQuestionId = CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID;
    this._sitStartedAt = 0;
    /** @type {ReturnType<typeof setInterval> | null} */
    this._sitTimer = null;
    /** Session music lifecycle active (sit step). */
    this._sitMusicSession = false;
    /** Visual/ARIA pressed state for in-sit music toggle. */
    this._sitMusicOn = false;
    /** @type {HTMLButtonElement | null} */
    this._sitMusicBtn = null;
    /** @type {(() => void) | null} */
    this._popEscapeLayer = null;
    this._yinSceneSpeech =
      handlers.yinSceneSpeech ??
      createYinSceneLineSpeech({ storage: this._storage });
    this._spokenIntroThisOpen = false;
    this._spokenQuestionIdThisOpen = '';

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'contemplative-inquiry-backdrop',
      testId: 'contemplative-inquiry-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this.close()
    });

    this.root = createGlassCard({
      id: ROOT_ID,
      className: 'contemplative-inquiry-card',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'contemplative-inquiry-title');
    this.root.dataset.testid = ROOT_ID;

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'contemplative-inquiry-title';
    this.titleEl.className = 'contemplative-inquiry-card__title';

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'contemplative-inquiry-card__body';
    this.bodyEl.dataset.testid = 'contemplative-inquiry-body';

    this.actions = document.createElement('div');
    this.actions.className = 'contemplative-inquiry-card__actions';

    // Question-stage / invite-stage Close: same dismiss path as Escape (close()). Hidden on other steps.
    this.questionCloseBtn = this._btn(
      t('CI_EX1_CLOSE'),
      'contemplative-inquiry-question-close',
      () => {
        this.close();
      },
      'ghost'
    );
    this.questionCloseBtn.classList.add('contemplative-inquiry-card__question-close');
    this.questionCloseBtn.hidden = true;

    this.root.append(this.questionCloseBtn, this.titleEl, this.bodyEl, this.actions);
    mountRoot.appendChild(this.root);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._open) this._renderStep();
    });
  }

  _getActiveKoan() {
    return getContemplativeInquiryKoan(this._activeQuestionId);
  }

  _selectQuestion(questionId) {
    const koan = getContemplativeInquiryKoan(questionId);
    this._activeQuestionId = koan.id;
    setContemplativeInquiryQuestion(this._storage, koan.id);
    return koan;
  }

  /** Recede the glass card so the sit step matches T45 sitting picture. */
  _syncSitSurface() {
    const sitting = this._step === 'sit';
    const browsing = this._step === 'browse';
    this.root.classList.toggle('is-sitting-picture', sitting);
    this.root.classList.toggle('is-browsing', browsing);
    this.root.dataset.sittingPicture = sitting ? '1' : '0';
    // createGlassCard writes inline surface styles that beat stylesheet rules.
    // Clear or restore them so .is-sitting-picture actually covers (I-23).
    if (sitting) {
      this.root.style.background = 'transparent';
      this.root.style.border = 'none';
      this.root.style.boxShadow = 'none';
      this.root.style.backdropFilter = 'none';
      this.root.style.setProperty('-webkit-backdrop-filter', 'none');
    } else {
      this.root.style.background = GLASS_FILL;
      this.root.style.border = GLASS_BORDER;
      this.root.style.borderRadius = GLASS_RADIUS;
      this.root.style.boxShadow = GLASS_SHADOW;
      this.root.style.backdropFilter = 'blur(8px)';
      this.root.style.setProperty('-webkit-backdrop-filter', 'blur(8px)');
    }
    if (!this._open) return;
    if (sitting) hideOverlayBackdrop(this.backdrop, { fadeMs: 0 });
    else showOverlayBackdrop(this.backdrop);
  }

  isOpen() {
    return this._open;
  }

  /** Sit-phase HUD: independent 5-minute wall clock, not a Focus chip. */
  isSitting() {
    return this._open && this._step === 'sit';
  }

  getElapsedSeconds() {
    if (!this.isSitting() || !this._sitStartedAt) return 0;
    return Math.max(0, (Date.now() - this._sitStartedAt) / 1000);
  }

  getDurationMinutes() {
    return this._sitMs / 60000;
  }

  getProgress() {
    const total = this._sitMs / 1000;
    if (total <= 0) return 0;
    return Math.min(1, this.getElapsedSeconds() / total);
  }

  open() {
    if (!isContemplativeInquiryMenuVisible(this._storage)) return;
    if (this._open) {
      this._renderStep();
      return;
    }
    this._open = true;
    this._spokenIntroThisOpen = false;
    this._spokenQuestionIdThisOpen = '';
    const mem = readContemplativeInquiryMemory(this._storage);
    this._activeQuestionId = getContemplativeInquiryKoan(mem.lastQuestionId).id;
    if (!mem.firewallSeen) this._step = 'firewall';
    else if (mem.visitCount >= 5) this._step = 'sit-again';
    else this._step = 'question';
    this._exitKind = '';
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: ROOT_ID,
      dismiss: () => this.close()
    });
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    this._renderStep();
    this._syncSitSurface();
    this.handlers.onOpen?.();
  }

  close() {
    if (!this._open) return;
    this._yinSceneSpeech?.stop?.();
    this._spokenIntroThisOpen = false;
    this._spokenQuestionIdThisOpen = '';
    this._leaveSitMusic();
    this._clearSitTimer();
    this._open = false;
    this._step = 'firewall';
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  destroy() {
    this._yinSceneSpeech?.destroy?.();
    this._unsubLocale?.();
    this._clearSitTimer();
    this._popEscapeLayer?.();
    this.backdrop.remove();
    this.root.remove();
  }

  _clearSitTimer() {
    if (this._sitTimer) {
      clearInterval(this._sitTimer);
      this._sitTimer = null;
    }
    this._sitStartedAt = 0;
  }

  _goLanding(exitKind = '') {
    this._leaveSitMusic();
    this._clearSitTimer();
    this._exitKind = exitKind;
    markContemplativeInquiryQuestionSat(this._storage, this._getActiveKoan().id);
    incrementContemplativeInquiryVisit(this._storage);
    this._step = 'landing';
    this._renderStep();
  }

  _startSit() {
    this._yinSceneSpeech?.stop?.();
    this._step = 'sit';
    this._clearSitTimer();
    this._sitStartedAt = Date.now();
    this._sitMusicSession = true;
    this._sitMusicOn = false;
    this._sitTimer = window.setInterval(() => {
      if (!this.isSitting()) return;
      if (Date.now() - this._sitStartedAt >= this._sitMs) {
        this._goAfter();
        return;
      }
      this._renderSitClock();
    }, 1000);
    this._renderStep();
    this._syncSitSurface();
    void Promise.resolve(this.handlers.onSitStart?.()).then((started) => {
      if (!this._sitMusicSession) return;
      this._sitMusicOn = Boolean(started);
      this._refreshSitMusicBtn();
    });
  }

  _goAfter() {
    this._leaveSitMusic();
    this._clearSitTimer();
    this._step = 'after';
    this._renderStep();
  }

  _renderSitClock() {
    const clock = this.bodyEl.querySelector('[data-testid="contemplative-inquiry-clock"]');
    if (!clock) return;
    const remain = Math.max(0, this._sitMs / 1000 - this.getElapsedSeconds());
    const m = Math.floor(remain / 60);
    const s = Math.floor(remain % 60);
    clock.textContent = `${m}:${String(s).padStart(2, '0')}`;
  }

  _setBodyText(text) {
    this.bodyEl.textContent = '';
    const p = document.createElement('p');
    p.className = 'contemplative-inquiry-card__copy';
    p.dataset.testid = 'contemplative-inquiry-copy';
    p.textContent = text;
    this.bodyEl.appendChild(p);
  }

  _btn(label, testId, onClick, kind = 'primary') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `contemplative-inquiry-card__btn contemplative-inquiry-card__btn--${kind}`;
    btn.dataset.testid = testId;
    btn.textContent = label;
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      // close() keeps the card mounted (pointer-events:auto) during the fade-out;
      // late clicks / keys must not change steps, write memory or restart the sit timer.
      if (!this._open) return;
      onClick();
    });
    return btn;
  }

  _syncQuestionClose() {
    // Invite step keeps the same visible Close (Escape alone was the only way out).
    const show = this._step === 'question' || this._step === 'invite';
    const label = t('CI_EX1_CLOSE');
    this.questionCloseBtn.hidden = !show;
    this.questionCloseBtn.textContent = label;
    this.questionCloseBtn.setAttribute('aria-label', label);
    this.root.classList.toggle('has-question-close', show);
  }

  _renderStep() {
    this._syncSitSurface();
    this._syncQuestionClose();
    this.titleEl.textContent = t('CI_EX1_MENU_LABEL');
    this.actions.replaceChildren();
    if (this._step !== 'question') {
      this._yinSceneSpeech?.stop?.();
    }
    const mem = readContemplativeInquiryMemory(this._storage);
    const koan = this._getActiveKoan();

    if (this._step === 'firewall') {
      this._setBodyText(t('CI_EX1_FIREWALL_BODY'));
      this.actions.append(
        this._btn(t('CI_EX1_COME_IN'), 'contemplative-inquiry-come-in', () => {
          markContemplativeInquiryFirewallSeen(this._storage);
          this._step = 'question';
          this._renderStep();
        }),
        this._btn(t('CI_EX1_NOT_NOW'), 'contemplative-inquiry-not-now', () => {
          markContemplativeInquiryFirewallSeen(this._storage);
          this.close();
        }, 'ghost'),
        this._btn(t('CI_EX1_TURN_OFF'), 'contemplative-inquiry-turn-off', () => {
          disableContemplativeInquiryMenu(this._storage);
          this.handlers.onMenuVisibilityChange?.();
          this.close();
        }, 'ghost'),
        this._btn(t('CI_EX1_NEED_SUPPORT'), 'contemplative-inquiry-need-support', () => {
          this._step = 'support-bridge';
          this._renderStep();
        }, 'ghost')
      );
      return;
    }

    if (this._step === 'support-bridge') {
      this._setBodyText(t('CI_EX1_SUPPORT_BRIDGE'));
      this.actions.append(
        this._btn(t('CI_EX1_SUPPORT_CONTINUE'), 'contemplative-inquiry-support-continue', () => {
          this.close();
          this.handlers.onRequestConfide?.();
        }),
        this._btn(t('CI_EX1_NOT_NOW'), 'contemplative-inquiry-support-back', () => {
          this._step = 'firewall';
          this._renderStep();
        }, 'ghost')
      );
      return;
    }

    if (this._step === 'sit-again') {
      this._setBodyText(t('CI_EX1_SIT_AGAIN'));
      this.actions.append(
        this._btn(t('CI_EX1_COME_IN'), 'contemplative-inquiry-come-in', () => {
          this._step = 'question';
          this._renderStep();
        }),
        this._btn(t('CI_EX1_NOT_NOW'), 'contemplative-inquiry-not-now', () => {
          this.close();
        }, 'ghost')
      );
      return;
    }

    if (this._step === 'question') {
      const sideKey = contemplativeInquirySideKey(mem.visitCount);
      this.bodyEl.textContent = '';
      if (sideKey) {
        const side = document.createElement('p');
        side.className = 'contemplative-inquiry-card__copy contemplative-inquiry-card__copy--side';
        side.dataset.testid = 'contemplative-inquiry-side';
        side.textContent = t(sideKey);
        this.bodyEl.appendChild(side);
      }
      const meta = document.createElement('p');
      meta.className = 'contemplative-inquiry-card__meta';
      meta.dataset.testid = 'contemplative-inquiry-meta';
      meta.textContent = `${t(koan.titleKey)} · ${t(koan.eraKey)}`;
      this.bodyEl.appendChild(meta);

      const q = document.createElement('p');
      q.className = 'contemplative-inquiry-card__copy';
      q.dataset.testid = 'contemplative-inquiry-question';
      q.dataset.koanId = koan.id;
      q.textContent = t(koan.questionKey);
      this.bodyEl.appendChild(q);

      const voiceControls = createYinVoiceReplayControls({
        testIdPrefix: 'contemplative-inquiry-voice',
        onReplay: () => {
          this._yinSceneSpeech?.start?.(t(this._getActiveKoan().questionKey));
        },
        onStop: () => {
          this._yinSceneSpeech?.stop?.();
        }
      });
      voiceControls.setVisible(true);
      this.bodyEl.appendChild(voiceControls.el);

      if (this._open) {
        if (!this._spokenIntroThisOpen) {
          this._spokenIntroThisOpen = true;
          this._spokenQuestionIdThisOpen = koan.id;
          this._yinSceneSpeech?.startSequence?.([
            t('YIN_SCENE_CI_INTRO'),
            t(koan.questionKey)
          ]);
        } else if (this._spokenQuestionIdThisOpen !== koan.id) {
          this._spokenQuestionIdThisOpen = koan.id;
          this._yinSceneSpeech?.start?.(t(koan.questionKey));
        }
      }

      const switcher = document.createElement('div');
      switcher.className = 'contemplative-inquiry-card__switcher';
      switcher.append(
        this._btn(
          t('CI_KOAN_ANOTHER'),
          'contemplative-inquiry-another',
          () => {
            const next = getNextContemplativeInquiryKoan(this._getActiveKoan().id);
            this._selectQuestion(next.id);
            this._renderStep();
          },
          'subtle'
        ),
        this._btn(
          t('CI_KOAN_BROWSE'),
          'contemplative-inquiry-browse',
          () => {
            this._step = 'browse';
            this._renderStep();
          },
          'subtle'
        )
      );
      this.bodyEl.appendChild(switcher);

      this.actions.append(
        this._btn(t('CI_EX1_BEGIN_SIT'), 'contemplative-inquiry-begin-sit', () => {
          this._step = 'invite';
          this._renderStep();
        }),
        this._btn(t('CI_EX1_ABOUT'), 'contemplative-inquiry-about', () => {
          this._step = 'knowledge';
          this._renderStep();
        }, 'ghost')
      );
      return;
    }

    if (this._step === 'browse') {
      this.titleEl.textContent = t('CI_KOAN_BROWSE_TITLE');
      this.bodyEl.textContent = '';
      const list = document.createElement('div');
      list.className = 'contemplative-inquiry-card__list';
      list.dataset.testid = 'contemplative-inquiry-browse-list';
      const satSet = new Set(mem.satQuestionIds);
      for (const item of CONTEMPLATIVE_INQUIRY_KOANS) {
        const row = document.createElement('button');
        row.type = 'button';
        const isActive = item.id === koan.id;
        row.className = `contemplative-inquiry-card__item${isActive ? ' is-active' : ''}`;
        row.dataset.testid = `contemplative-inquiry-item-${item.id}`;
        if (isActive) row.setAttribute('aria-current', 'true');

        const head = document.createElement('span');
        head.className = 'contemplative-inquiry-card__item-head';
        const name = document.createElement('span');
        name.className = 'contemplative-inquiry-card__item-title';
        name.textContent = t(item.titleKey);
        head.appendChild(name);
        if (satSet.has(item.id)) {
          const badge = document.createElement('span');
          badge.className = 'contemplative-inquiry-card__sat-badge';
          badge.dataset.testid = `contemplative-inquiry-sat-${item.id}`;
          badge.textContent = t('CI_KOAN_SAT_BADGE');
          head.appendChild(badge);
        }

        const era = document.createElement('span');
        era.className = 'contemplative-inquiry-card__item-era';
        era.textContent = t(item.eraKey);

        const prompt = document.createElement('span');
        prompt.className = 'contemplative-inquiry-card__item-prompt';
        prompt.textContent = t(item.promptKey);

        row.append(head, era, prompt);
        row.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (!this._open) return;
          this._selectQuestion(item.id);
          this._step = 'question';
          this._renderStep();
        });
        list.appendChild(row);
      }
      this.bodyEl.appendChild(list);
      this.actions.append(
        this._btn(t('CI_KOAN_BROWSE_BACK'), 'contemplative-inquiry-browse-back', () => {
          this._step = 'question';
          this._renderStep();
        }, 'ghost')
      );
      return;
    }

    if (this._step === 'invite') {
      this._setBodyText(t('CI_EX1_INVITE'));
      // Distinct label from the question step's "Sit for a while": this click
      // actually starts the sit, so the state change is visible.
      this.actions.append(
        this._btn(t('CI_EX1_INVITE_BEGIN'), 'contemplative-inquiry-begin-sit', () => {
          this._startSit();
        })
      );
      return;
    }

    if (this._step === 'sit') {
      this.bodyEl.textContent = '';
      const q = document.createElement('p');
      q.className =
        'contemplative-inquiry-card__copy contemplative-inquiry-card__question-line';
      q.dataset.testid = 'contemplative-inquiry-question';
      q.dataset.koanId = koan.id;
      q.textContent = t(koan.questionKey);
      this.bodyEl.appendChild(q);
      const clock = document.createElement('p');
      clock.className = 'contemplative-inquiry-card__clock';
      clock.dataset.testid = 'contemplative-inquiry-clock';
      clock.setAttribute('aria-hidden', 'true');
      this.bodyEl.appendChild(clock);
      this._renderSitClock();
      const sitRow = document.createElement('div');
      sitRow.className = 'contemplative-inquiry-card__sit-actions';
      sitRow.append(
        this._btn(t('CI_EX1_END_EARLY'), 'contemplative-inquiry-end-early', () => {
          this._goLanding('');
        }, 'ghost'),
        this._buildSitMusicBtn()
      );
      this.actions.append(sitRow);
      this._syncSitSurface();
      return;
    }

    if (this._step === 'after') {
      this._setBodyText(t('CI_EX1_AFTER'));
      this.actions.append(
        this._btn(t('CI_EX1_OPT_MANY'), 'contemplative-inquiry-opt-many', () => {
          this.handlers.onAcknowledge?.();
          this._goLanding('');
        }),
        this._btn(t('CI_EX1_OPT_FEW'), 'contemplative-inquiry-opt-few', () => {
          this.handlers.onAcknowledge?.();
          this._goLanding('');
        }),
        this._btn(t('CI_EX1_OPT_HARD'), 'contemplative-inquiry-opt-hard', () => {
          this.handlers.onAcknowledge?.();
          this._goLanding('');
        }),
        this._btn(t('CI_EX1_OPT_UNCOMFY'), 'contemplative-inquiry-opt-uncomfy', () => {
          this._goLanding('b');
        }, 'ghost')
      );
      return;
    }

    if (this._step === 'landing') {
      this.titleEl.textContent = t('CI_EX1_LANDING_TITLE');
      const parts = [];
      if (this._exitKind === 'b') parts.push(t('CI_EX1_EXIT_B'));
      parts.push(t('CI_EX1_LANDING'));
      if (this._exitKind === 'b') parts.push(t('CI_EX1_TRY_LATER'));
      this._setBodyText(parts.join('\n\n'));
      this.actions.append(
        this._btn(t('CI_EX1_DONE'), 'contemplative-inquiry-done', () => {
          this.close();
        }),
        this._btn(t('CI_EX1_FEEL_GROUND'), 'contemplative-inquiry-land', () => {
          this.close();
          this.handlers.onLand?.();
        }, 'ghost')
      );
      return;
    }

    if (this._step === 'knowledge') {
      this.titleEl.textContent = t('CI_EX1_ABOUT');
      this.bodyEl.textContent = '';
      const meta = document.createElement('p');
      meta.className = 'contemplative-inquiry-card__meta';
      meta.dataset.testid = 'contemplative-inquiry-about-meta';
      meta.textContent = `${t(koan.titleKey)} · ${t(koan.eraKey)}`;
      const p = document.createElement('p');
      p.className = 'contemplative-inquiry-card__copy';
      p.dataset.testid = 'contemplative-inquiry-copy';
      p.dataset.koanId = koan.id;
      p.textContent = t(koan.aboutKey);
      this.bodyEl.append(meta, p);
      this.actions.append(
        this._btn(t('CI_EX1_KNOWLEDGE_CLOSE'), 'contemplative-inquiry-knowledge-close', () => {
          this._step = 'question';
          this._renderStep();
        })
      );
    }
  }

  _leaveSitMusic() {
    if (!this._sitMusicSession) return;
    this._sitMusicSession = false;
    this._sitMusicOn = false;
    this._sitMusicBtn = null;
    this.handlers.onSitEnd?.();
  }

  _buildSitMusicBtn() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'contemplative-inquiry-card__btn contemplative-inquiry-card__music-toggle';
    btn.dataset.testid = 'contemplative-inquiry-sit-music';
    btn.textContent = '♪';
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!this._open) return;
      void this._onSitMusicToggle();
    });
    this._sitMusicBtn = btn;
    this._refreshSitMusicBtn();
    return btn;
  }

  async _onSitMusicToggle() {
    if (!this._sitMusicSession) return;
    const next = await this.handlers.onToggleSitMusic?.();
    this._sitMusicOn = Boolean(next);
    this._refreshSitMusicBtn();
  }

  _refreshSitMusicBtn() {
    const btn = this._sitMusicBtn;
    if (!btn) return;
    const on = Boolean(this._sitMusicOn);
    btn.classList.toggle('is-on', on);
    btn.classList.toggle('is-off', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute(
      'aria-label',
      on ? t('CI_EX1_MUSIC_ON_ARIA') : t('CI_EX1_MUSIC_OFF_ARIA')
    );
  }

  _injectStyles() {
    document.getElementById('contemplative-inquiry-card-styles-v1')?.remove();
    document.getElementById('contemplative-inquiry-card-styles-v2')?.remove();
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .contemplative-inquiry-card {
        position: fixed;
        left: 50%;
        bottom: max(96px, env(safe-area-inset-bottom, 0px) + 72px);
        z-index: ${Z.GLASS_CARD};
        width: min(380px, calc(100vw - 40px));
        transform: translate(-50%, 10px);
        padding: 16px 16px 14px;
        box-sizing: border-box;
        color: #2c1f14;
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        box-shadow: ${GLASS_SHADOW};
        opacity: 0;
        pointer-events: auto;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      .contemplative-inquiry-card.is-browsing {
        width: min(440px, calc(100vw - 40px));
      }
      .contemplative-inquiry-card.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      .contemplative-inquiry-card.is-sitting-picture {
        background: transparent;
        border: none;
        box-shadow: none;
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        width: min(360px, calc(100vw - 40px));
        padding: 0;
        pointer-events: none;
      }
      .contemplative-inquiry-card.is-sitting-picture .contemplative-inquiry-card__title {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
      }
      .contemplative-inquiry-card.is-sitting-picture .contemplative-inquiry-card__clock {
        display: none;
      }
      .contemplative-inquiry-card.is-sitting-picture .contemplative-inquiry-card__question-line {
        margin: 0 auto 12px;
        padding: 12px 16px;
        max-width: min(360px, calc(100vw - 40px));
        box-sizing: border-box;
        text-align: center;
        pointer-events: none;
        color: #2c1f14;
        background: ${GLASS_FILL};
        border: ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        box-shadow: ${GLASS_SHADOW};
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        white-space: pre-wrap;
        line-height: 1.5;
        font-size: 0.92rem;
      }
      .contemplative-inquiry-card.is-sitting-picture .contemplative-inquiry-card__actions {
        pointer-events: auto;
        justify-content: center;
      }
      .contemplative-inquiry-card.is-sitting-picture .contemplative-inquiry-card__btn--ghost {
        opacity: 0.55;
      }
      .contemplative-inquiry-card__question-close {
        position: absolute;
        top: 10px;
        right: 10px;
        padding: 4px 11px;
        font-size: 0.74rem;
        line-height: 1.3;
        background: rgba(255, 252, 246, 0.55);
        border-color: rgba(196, 165, 116, 0.32);
        color: rgba(58, 46, 34, 0.88);
      }
      .contemplative-inquiry-card__question-close[hidden] {
        display: none;
      }
      .contemplative-inquiry-card__question-close:hover {
        background: rgba(255, 252, 246, 0.88);
      }
      .contemplative-inquiry-card__question-close:focus-visible {
        outline: 2px solid rgba(164, 122, 62, 0.7);
        outline-offset: 2px;
      }
      .contemplative-inquiry-card.has-question-close .contemplative-inquiry-card__title {
        padding-right: 64px;
      }
      .contemplative-inquiry-card__title {
        margin: 0 0 8px;
        font-size: 16px;
        font-weight: 650;
        line-height: 1.35;
      }
      .contemplative-inquiry-card__meta {
        margin: 0 0 6px;
        font-size: 0.76rem;
        line-height: 1.4;
        color: rgba(74, 56, 38, 0.72);
      }
      .contemplative-inquiry-card__copy,
      .contemplative-inquiry-card__clock {
        margin: 0 0 8px;
        font-size: 0.88rem;
        line-height: 1.55;
        white-space: pre-wrap;
      }
      .contemplative-inquiry-card__switcher {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 6px 0 4px;
      }
      .contemplative-inquiry-card__list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: min(360px, 52vh);
        overflow-y: auto;
        padding-right: 2px;
        margin-bottom: 4px;
      }
      .contemplative-inquiry-card__item {
        display: flex;
        flex-direction: column;
        gap: 2px;
        width: 100%;
        text-align: left;
        padding: 9px 11px;
        border-radius: 12px;
        border: 1px solid rgba(196, 165, 116, 0.28);
        background: rgba(255, 252, 246, 0.56);
        color: #2c1f14;
        font: inherit;
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease;
      }
      .contemplative-inquiry-card__item:hover {
        background: rgba(255, 252, 246, 0.84);
        border-color: rgba(176, 138, 84, 0.5);
      }
      .contemplative-inquiry-card__item.is-active {
        background: rgba(248, 240, 224, 0.92);
        border-color: rgba(164, 122, 62, 0.58);
      }
      .contemplative-inquiry-card__item-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .contemplative-inquiry-card__item-title {
        font-size: 0.84rem;
        font-weight: 600;
        line-height: 1.35;
      }
      .contemplative-inquiry-card__sat-badge {
        font-size: 0.7rem;
        line-height: 1.2;
        padding: 2px 7px;
        border-radius: 999px;
        color: rgba(88, 70, 50, 0.72);
        background: rgba(196, 165, 116, 0.16);
        flex-shrink: 0;
      }
      .contemplative-inquiry-card__item-era {
        font-size: 0.72rem;
        line-height: 1.35;
        color: rgba(74, 56, 38, 0.68);
      }
      .contemplative-inquiry-card__item-prompt {
        font-size: 0.8rem;
        line-height: 1.45;
        color: rgba(44, 31, 20, 0.9);
      }
      .contemplative-inquiry-card__clock {
        font-variant-numeric: tabular-nums;
        text-align: center;
        font-size: 1.4rem;
      }
      .contemplative-inquiry-card__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 8px;
      }
      .contemplative-inquiry-card__btn {
        border: 1px solid rgba(196, 165, 116, 0.35);
        border-radius: 999px;
        padding: 8px 14px;
        font: inherit;
        font-size: 0.8rem;
        cursor: pointer;
        background: rgba(255, 255, 255, 0.7);
        color: #3a2e22;
      }
      .contemplative-inquiry-card__btn--ghost {
        background: transparent;
      }
      .contemplative-inquiry-card__btn--subtle {
        padding: 5px 11px;
        font-size: 0.76rem;
        background: rgba(255, 252, 246, 0.48);
        border-color: rgba(196, 165, 116, 0.28);
        color: rgba(58, 46, 34, 0.86);
      }
      .contemplative-inquiry-card__btn--subtle:hover {
        background: rgba(255, 252, 246, 0.8);
      }
      .contemplative-inquiry-card__btn:active {
        transform: translateY(1px);
      }
      .contemplative-inquiry-card__sit-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        justify-content: center;
        width: 100%;
      }
      .contemplative-inquiry-card__music-toggle {
        min-width: 44px;
        padding-left: 12px;
        padding-right: 12px;
        font-size: 1rem;
        line-height: 1;
      }
      .contemplative-inquiry-card__music-toggle.is-on {
        background: rgba(196, 154, 92, 0.30);
        border: 1px solid rgba(150, 108, 48, 0.60);
        color: #2c241b;
        opacity: 1;
      }
      .contemplative-inquiry-card__music-toggle.is-off {
        opacity: 1;
        background: rgba(255, 252, 246, 0.65);
        border: 1px solid rgba(74, 58, 42, 0.30);
        color: rgba(62, 48, 34, 0.78);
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
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return BLOCKED_STORAGE_STUB;
  }
}

/**
 * Stand-in passed downstream when site data is blocked: callees treat a null
 * storage as "use the default localStorage" and would re-read it (and throw).
 */
const BLOCKED_STORAGE_STUB = Object.freeze({
  getItem() {
    return null;
  },
  setItem() {},
  removeItem() {}
});
