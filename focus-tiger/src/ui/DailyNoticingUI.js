/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  buildDailyNoticingPromptOrder,
  pickDailyNoticingClosingId,
  DAILY_NOTICING_PROMPT_IDS
} from '../core/dailyNoticing/dailyNoticingPromptRotation.js';
import {
  readDailyNoticingHistory,
  readDailyNoticingForDate,
  recentDailyNoticingPrimaryPromptIds,
  writeDailyNoticingDayRecord
} from '../core/dailyNoticing/dailyNoticingMemory.js';
import { routeDailyNoticingAnswer } from '../core/dailyNoticing/dailyNoticingAnswerRoute.js';
import { rememberLocalSentence } from '../core/localSentence/localSentencePolicy.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import {
  GLASS_BORDER,
  GLASS_FILL,
  createGlassCard
} from './glassPanelStyles.js';
import {
  OVERLAY_BACKDROP_FADE_MS,
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'daily-noticing-card-styles-v2';
const ROOT_ID = 'daily-noticing-card';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;
/** Double-click window: a second "Another" within this span is treated as a repeat click. */
export const DAILY_NOTICING_ANOTHER_REPEAT_GUARD_MS = 350;

/**
 * 375 phone home v2: #daily-noticing-card lives inside #ui-overlay (z10), below
 * the v2 left column (CLUSTER 12), narrow home CTAs (DOCK 16), and narrow idle
 * shell (NARROW_SHELL 30). Lift #ui-overlay to JOURNEY_LOG_DIM (31) — above
 * home chrome and below the phone top bar (NARROW_STAGE 32) — only while the
 * card is open, and clamp height within the safe phone viewport.
 */
export function dailyNoticingNarrowLayerCss() {
  return `
      .daily-noticing-card[hidden] {
        display: none !important;
      }
      @media (max-width: 479px) {
        body.ft-home-layout-v2.ft-home-v2-phone:has(#${ROOT_ID}:not([hidden])) #ui-overlay {
          z-index: ${Z.JOURNEY_LOG_DIM};
        }
        .daily-noticing-card {
          width: min(94vw, 380px); padding: 14px 14px 12px;
          bottom: calc(env(safe-area-inset-bottom, 0px) + 12vh);
          max-height: calc(
            100dvh - env(safe-area-inset-top, 0px) - var(--ft-v2-topbar-height, 48px) -
              var(--ft-v2-topbar-gap, 8px) - env(safe-area-inset-bottom, 0px) - 24px
          );
          overflow-y: auto;
        }
      }
  `;
}

export class DailyNoticingUI {
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    this._open = false;
    this._step = 'prompt';
    this._promptOrder = [];
    this._promptIndex = 0;
    this._answeredPromptIds = [];
    this._crisisRouted = false;
    this._crisisLineText = '';
    this._helpOpen = false;
    /** Ignore a repeat "Another" activation that lands right after a prompt swap. */
    this._lastAnotherAt = -Infinity;
    this._popEscapeLayer = null;
    /** @type {VoiceInputChrome | null} */
    this._voiceInputChrome = null;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'daily-noticing-backdrop',
      testId: 'daily-noticing-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this.close()
    });

    this.root = createGlassCard({
      id: ROOT_ID,
      className: 'daily-noticing-card',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'daily-noticing-title');
    this.root.dataset.testid = ROOT_ID;

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'daily-noticing-title';
    this.titleEl.className = 'daily-noticing-card__title';
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'daily-noticing-card__body';
    this.bodyEl.dataset.testid = 'daily-noticing-body';
    this.actions = document.createElement('div');
    this.actions.className = 'daily-noticing-card__actions';
    this.root.append(this.titleEl, this.bodyEl, this.actions);
    mountRoot.appendChild(this.root);
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._open) this._renderStep();
    });
  }

  isOpen() {
    return this._open;
  }

  _dateKey() {
    const fromHandler = this.handlers.getLocalDateKey?.();
    if (typeof fromHandler === 'string' && fromHandler) return fromHandler;
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  open() {
    if (this._open) {
      this._renderStep();
      return;
    }
    const dateKey = this._dateKey();
    const history = readDailyNoticingHistory(this._storage);
    const existing = readDailyNoticingForDate(this._storage, dateKey);
    const recent = recentDailyNoticingPrimaryPromptIds(history, dateKey);
    this._promptOrder = buildDailyNoticingPromptOrder(dateKey, recent);
    this._promptIndex = 0;
    this._answeredPromptIds = existing?.promptIds?.length ? [...existing.promptIds] : [];
    if (existing?.promptIds?.[0]) {
      const idx = this._promptOrder.indexOf(existing.promptIds[0]);
      if (idx >= 0) this._promptIndex = idx;
    }
    this._step = 'prompt';
    this._crisisRouted = false;
    this._helpOpen = false;
    this._open = true;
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
    this.handlers.onOpen?.();
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this._voiceInputChrome?.destroy();
    this._voiceInputChrome = null;
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  _currentPromptId() {
    return this._promptOrder[this._promptIndex] || DAILY_NOTICING_PROMPT_IDS[0];
  }

  _persistRecord(patch) {
    writeDailyNoticingDayRecord(this._storage, {
      dateKey: this._dateKey(),
      promptIds: patch.promptIds ?? [...this._answeredPromptIds],
      skipped: patch.skipped,
      crisisRouted: patch.crisisRouted ?? this._crisisRouted
    });
  }

  _btn(labelKey, testId, kind, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `daily-noticing-card__btn daily-noticing-card__btn--${kind}`;
    btn.dataset.testid = testId;
    btn.textContent = t(labelKey);
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      // Fade-out / closed card: a late activation must not persist or advance.
      if (!this._open) return;
      onClick(event);
    });
    return btn;
  }

  _renderStep() {
    this._voiceInputChrome?.destroy();
    this._voiceInputChrome = null;
    this.titleEl.textContent = t('DAILY_NOTICING_CARD_TITLE');
    this.bodyEl.replaceChildren();
    this.actions.replaceChildren();

    if (this._step === 'crisis') {
      const p = document.createElement('p');
      p.className = 'daily-noticing-card__copy';
      p.dataset.testid = 'daily-noticing-crisis-copy';
      p.textContent = this._crisisLineText;
      this.bodyEl.appendChild(p);
      const helpBtn = document.createElement('button');
      helpBtn.type = 'button';
      helpBtn.className = 'daily-noticing-card__link';
      helpBtn.dataset.testid = 'confide-to-yin-help-resources';
      helpBtn.textContent = t('CONFIDE_HELP_RESOURCES_ENTRY');
      helpBtn.addEventListener('click', () => {
        this._helpOpen = !this._helpOpen;
        this._renderStep();
      });
      this.actions.appendChild(helpBtn);
      if (this._helpOpen) {
        const panel = document.createElement('div');
        panel.className = 'daily-noticing-card__help-panel';
        panel.dataset.testid = 'confide-to-yin-help-resources-panel';
        panel.textContent = t('CONFIDE_CONSENT_CRISIS_BODY');
        this.bodyEl.appendChild(panel);
      }
      this.actions.appendChild(
        this._btn('DAILY_NOTICING_DONE', 'daily-noticing-done', 'primary', () =>
          this.close()
        )
      );
      return;
    }

    if (this._step === 'closing') {
      const p = document.createElement('p');
      p.className = 'daily-noticing-card__copy';
      p.dataset.testid = 'daily-noticing-closing';
      p.textContent = t(pickDailyNoticingClosingId(this._dateKey()) );
      this.bodyEl.appendChild(p);
      this.actions.appendChild(
        this._btn('DAILY_NOTICING_DONE', 'daily-noticing-done', 'primary', () =>
          this.close()
        )
      );
      return;
    }

    const q = document.createElement('p');
    q.className = 'daily-noticing-card__prompt';
    q.dataset.testid = 'daily-noticing-prompt';
    q.textContent = t(this._currentPromptId());
    this.bodyEl.appendChild(q);
    const input = document.createElement('textarea');
    input.rows = 3;
    input.className = 'daily-noticing-card__input';
    input.dataset.testid = 'daily-noticing-input';
    input.setAttribute('aria-label', t('DAILY_NOTICING_INPUT_LABEL'));
    input.placeholder = t('DAILY_NOTICING_INPUT_PLACEHOLDER');
    this.bodyEl.appendChild(input);
    // M-30: same VoiceInputChrome mic as Arrival / Confide / Help / Reflection.
    this._voiceInputChrome = new VoiceInputChrome({
      textarea: input,
      mountParent: this.bodyEl,
      testIdPrefix: 'daily-noticing-voice-input'
    });

    this.actions.appendChild(
      this._btn('DAILY_NOTICING_CONTINUE', 'daily-noticing-continue', 'primary', () => {
        // Original sentence: typing then Continue must not land on sit Pause.
        input.blur();
        const text = input.value;
        const route = routeDailyNoticingAnswer({
          text,
          localDate: this._dateKey(),
          locale: getLocale()
        });
        if (route.kind === 'crisis') {
          this._crisisRouted = true;
          this._crisisLineText = route.lineText;
          this._step = 'crisis';
          this._persistRecord({
            promptIds: [...this._answeredPromptIds, this._currentPromptId()],
            crisisRouted: true
          });
        } else {
          const id = this._currentPromptId();
          if (!this._answeredPromptIds.includes(id)) this._answeredPromptIds.push(id);
          this._step = 'closing';
          this._persistRecord({ promptIds: [...this._answeredPromptIds] });
          // 11/27 row 2: the temporary Daily noticing line stays on this device.
          rememberLocalSentence({
            storage: this._storage,
            text,
            source: 'diary'
          });
        }
        this._renderStep();
      })
    );
    if (this._promptIndex < this._promptOrder.length - 1) {
      this.actions.appendChild(
        this._btn('DAILY_NOTICING_ANOTHER', 'daily-noticing-another', 'secondary', () => {
          const now = Date.now();
          if (now - this._lastAnotherAt < DAILY_NOTICING_ANOTHER_REPEAT_GUARD_MS) return;
          this._lastAnotherAt = now;
          this._promptIndex += 1;
          this._renderStep();
        })
      );
    }
    this.actions.appendChild(
      this._btn('DAILY_NOTICING_SKIP', 'daily-noticing-skip', 'ghost', () => {
        this._persistRecord({ skipped: true, promptIds: [] });
        this.close();
      })
    );
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      /* I-22: one glass surface (createGlassCard), no nested actions card; soft focus-visible. */
      .daily-noticing-card {
        position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 16vh);
        transform: translateX(-50%) translateY(12px); width: min(92vw, 380px); z-index: ${Z.GLASS_CARD};
        box-sizing: border-box; padding: 16px 16px 14px;
        background: ${GLASS_FILL};
        opacity: 0; pointer-events: none;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      .daily-noticing-card.is-visible { opacity: 1; pointer-events: auto; transform: translateX(-50%) translateY(0); }
      .daily-noticing-card__title { margin: 0 0 10px; text-align: center; font-size: 1.05rem; font-weight: 600; }
      .daily-noticing-card__prompt, .daily-noticing-card__copy { margin: 0 0 12px; font-size: 1rem; line-height: 1.45; }
      .daily-noticing-card__input {
        width: 100%; box-sizing: border-box; border-radius: 10px; border: ${GLASS_BORDER};
        padding: 10px 12px; font: inherit; resize: vertical; background: rgba(255, 252, 245, 0.94);
        outline: none;
      }
      .daily-noticing-card__actions {
        display: flex; flex-direction: column; gap: 8px; margin-top: 4px; padding: 0;
        background: transparent; border: none; box-shadow: none;
      }
      .daily-noticing-card__btn {
        width: 100%; min-height: 46px; border: 1px solid rgba(44, 31, 20, 0.14);
        border-radius: 12px; font-size: 1rem; cursor: pointer; outline: none;
      }
      .daily-noticing-card__btn:active { transform: scale(0.98); }
      .daily-noticing-card__btn--primary { background: rgba(255, 252, 245, 0.96); }
      .daily-noticing-card__btn--secondary { background: rgba(240, 234, 224, 0.9); }
      .daily-noticing-card__btn--ghost {
        background: transparent; color: var(--ft-text-muted, #6b5f52); border-color: transparent;
      }
      .daily-noticing-card__link {
        background: transparent; border: none; text-decoration: underline; cursor: pointer;
        min-height: 40px; outline: none;
      }
      .daily-noticing-card__btn:focus-visible,
      .daily-noticing-card__link:focus-visible,
      .daily-noticing-card__input:focus-visible {
        outline: 2px solid #5c7a6c;
        outline-offset: 2px;
      }
      .daily-noticing-card__help-panel {
        margin-top: 10px; padding: 10px 12px; border-radius: 10px; font-size: 0.92rem;
        line-height: 1.4; background: rgba(255, 252, 245, 0.72); border: ${GLASS_BORDER};
      }
      ${dailyNoticingNarrowLayerCss()}
    `;
    document.head.appendChild(style);
  }
}