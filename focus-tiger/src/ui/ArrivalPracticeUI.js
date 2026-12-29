/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Arrival Practice UI —— Sit 之后的 Welcome / Notice / Breath / Choose。
 *
 * 设计对齐 `ARRIVE_MOMENT_DESIGN.md` v2：轻量观察式气泡 / 字幕，**不是**重型模态卡片。
 * 无每步 Skip / Skip — begin；快速开表改走 dock 旁 ⚡ Quick Start（`skipToBegin`）。
 *
 * 结束经 `onReady({ skipped, chose })` 交给 `main.js` / `SessionUiGate`：
 * - `skipped: true` → Quick Start → 立刻开计时
 * - `chose: true` 且无预选自动模式 → 开门闩；点头后展开 Companion 点选开表
 * - 预选 Here & Now / Flow 再走完 → onReady 可直接 beginFocus（suppress Companion）
 *
 * 状态机纯函数在 `ArrivalPractice.js`；本类只负责 DOM 与定时器。
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  maybeSpeakBreathPhaseCue,
  maybeSpeakPracticeAnnouncement,
  resetPracticeAnnouncementCue
} from '../core/systemTtsAnnouncements.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';
import {
  ARRIVAL_BREATH_MS,
  ARRIVAL_NOTICE_REPLY_MS,
  ARRIVAL_NOTICE_DISCLOSURE_EXTRA_MS,
  arrivalNoticeReplyDwellMs,
  ARRIVAL_STEPS,
  ARRIVAL_WELCOME_MS,
  CHOOSE_OPTIONS,
  NOTICE_OPTIONS,
  advanceArrivalStep,
  createArrivalPracticeState,
  getChooseOption,
  getNoticeOption,
  selectArrivalChoose,
  selectArrivalNotice,
  skipArrivalChoose,
  skipArrivalPracticeEntirely
} from '../core/ArrivalPractice.js';
import {
  MICRO_RITUAL_BREATH_PHASE_MS,
  isInhalePhase
} from '../core/MicroRitual.js';
import { Z } from './zIndexLayers.js';
import {
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

/**
 * @typedef {object} ArrivalReadyInfo
 * @property {boolean} [skipped] Quick Start / 整体跳过 → 应直接开计时
 * @property {boolean} [chose] 走完 Choose → 应展开 Companion（点头可并行）
 */

/**
 * @typedef {object} ArrivalPracticeUIHandlers
 * @property {(info?: ArrivalReadyInfo) => void} [onReady] 流程结束（面板已 hide）
 * @property {() => void} [onWelcome] 欢迎 beat 开始（可播 smiling）
 * @property {() => string | null} [getWelcomeLocaleKey] Ritual recipe A1c welcome override
 * @property {() => void} [onCancel]
 *   Notice / Choose 选择框点外侧空白取消（回 Idle；不开表、不 Skip begin）
 * @property {() => void} [onBegin] Arrival 开始（光影冷灰氛围）
 * @property {(noticeId: string) => boolean | void} [onNoticeSelected]
 *   Notice 点选后（背景微暖 + 入账）；返回 true 时显示一次性披露行
 * @property {() => void} [onBreath] 呼吸 beat（推近 + 光环）
 * @property {() => void} [onAfterBreath] 离开呼吸进入 Choose
 * @property {() => void} [onChooseConfirmed] Choose 确认（坐垫光晕等）
 * @property {(done: () => void) => void} [onIntentionSetPlay]
 *   Choose 确认后播点头；调用 `done` 后再 `onReady`。缺省则立即 onReady。
 * @property {() => void} [onClearLight] 结束/跳过时清氛围
 */

const ROOT_CSS = [
  'position:absolute',
  'left:50%',
  // 须高于 dock（⚡ + How shall we sit?）；Sit 在 Arrival 中会隐藏，仍给足余量防重叠
  'bottom:max(148px, calc(env(safe-area-inset-bottom, 0px) + 132px))',
  `z-index:${Z.PANEL}`,
  'width:min(420px,calc(100vw - 40px))',
  'transform:translate(-50%, 8px)',
  'padding:0',
  'border:none',
  'border-radius:0',
  'background:transparent',
  'box-shadow:none',
  'color:var(--text-primary, #2c1f14)',
  'transition:opacity 240ms ease,transform 240ms ease',
  'opacity:0',
  'pointer-events:auto',
  'display:flex',
  'flex-direction:column',
  'align-items:center',
  'gap:12px'
].join(';');

export const ARRIVAL_TABLET_LAYER_STYLE_ID = 'arrival-practice-tablet-layer-styles';

/**
 * 768 tablet home v2 (480–899px): `#ft-home-v2-left` and `#ft-home-v2-right`
 * sit at `Z.CLUSTER` (12) and home CTAs at `Z.DOCK` (16), painting above
 * `#ui-overlay` (10) and clipping the centered Arrival bubble. While
 * `#arrival-practice` is mounted on tablet, lift `#ui-overlay` to
 * `Z.JOURNEY_LOG_DIM` (31) and constrain max-height so the bubble stays below
 * the 48px top bar; once removed on hide, `:has()` stops matching and the
 * overlay returns to its default tier.
 */
export function arrivalTabletLayerCss() {
  return `
    @media (min-width: 480px) and (max-width: 899px) {
      body.ft-home-layout-v2.ft-home-v2-tablet:has(#arrival-practice) #ui-overlay {
        z-index: ${Z.JOURNEY_LOG_DIM};
      }
      body.ft-home-layout-v2.ft-home-v2-tablet #arrival-practice {
        max-height: calc(100vh - var(--ft-v2-topbar-height, 48px) - 168px);
        max-height: calc(100dvh - var(--ft-v2-topbar-height, 48px) - 168px);
        overflow-y: auto;
        box-sizing: border-box;
      }
    }
    /* 5173 #16: Back to options sits over the dark cushion while typing. */
    #arrival-practice button.arrival-practice__back-to-options {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
      box-sizing: border-box;
      max-width: 100%;
      min-height: 32px;
      padding: 7px 16px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 500;
      line-height: 1.4;
      text-align: center;
      white-space: normal;
      color: ${SECONDARY_BTN_TEXT};
      background: ${SECONDARY_BTN_BG};
      border: 1px solid ${SECONDARY_BTN_BORDER};
      border-radius: 999px;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: 0 2px 8px rgba(74, 58, 40, 0.08);
      cursor: pointer;
      opacity: 1;
    }
    #arrival-practice button.arrival-practice__back-to-options:hover {
      background: ${SECONDARY_BTN_BG_HOVER};
      border-color: rgba(139, 115, 85, 0.55);
      color: ${SECONDARY_BTN_TEXT};
    }
    #arrival-practice button.arrival-practice__back-to-options:focus-visible {
      outline: 2px solid #fff8e8;
      outline-offset: 2px;
      box-shadow: 0 0 0 2px #8b7355, 0 0 0 4px #fff8e8;
    }
    /* #ui-overlay is pointer-events:none. The stepped hint sits inside it and
       never opts back in, so "Don't show again" cannot be clicked during Arrival.
       Re-enable hits only while Arrival is mounted; do not move or restyle the strip. */
    body:has(#arrival-practice) .ft-cold-start-stepped-hint,
    body:has(#arrival-practice) .ft-cold-start-stepped-hint button {
      pointer-events: auto;
    }
  `;
}

function ensureArrivalTabletLayerStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(ARRIVAL_TABLET_LAYER_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = ARRIVAL_TABLET_LAYER_STYLE_ID;
  style.textContent = arrivalTabletLayerCss();
  document.head.appendChild(style);
}

const SUBTITLE_CSS = [
  'max-width:100%',
  'padding:10px 16px',
  'border-radius:18px',
  'background:rgba(255,252,245,0.72)',
  'backdrop-filter:blur(8px)',
  '-webkit-backdrop-filter:blur(8px)',
  'border:1px solid rgba(139,115,85,0.14)',
  'box-shadow:0 4px 18px rgba(44,31,20,0.06)',
  'font-size:15px',
  'line-height:1.55',
  'color:#4a3a28',
  'text-align:center'
].join(';');

const CHIP_CSS = [
  'display:flex',
  'flex-direction:column',
  'align-items:center',
  'gap:4px',
  'padding:8px 4px',
  'border-radius:14px',
  'border:1px solid rgba(139,115,85,0.16)',
  'background:rgba(255,252,245,0.55)',
  'cursor:pointer',
  'color:var(--text-primary, #2c1f14)',
  'font-size:11px',
  'line-height:1.3',
  'min-width:0'
].join(';');

const QUIET_BTN_CSS = [
  'padding:6px 12px',
  'font-size:12px',
  'color:var(--text-secondary, rgba(74,58,40,.78))',
  'background:transparent',
  'border:1px solid rgba(139,115,85,0.22)',
  'border-radius:14px',
  'cursor:pointer'
].join(';');

export class ArrivalPracticeUI {
  /**
   * @param {HTMLElement} container 通常为 `#ui-overlay`
   * @param {ArrivalPracticeUIHandlers} [handlers]
   */
  constructor(container, handlers = {}) {
    this.container = container;
    /** @type {ArrivalPracticeUIHandlers} */
    this.handlers = handlers;
    /** @type {HTMLElement | null} */
    this.root = null;
    this.state = createArrivalPracticeState();
    /** @type {string} Notice 观察式短句（展示用） */
    this._noticeReply = '';
    /** @type {boolean} 首次入账时展示披露行 */
    this._showPresenceDisclosure = false;
    /** @type {boolean} Choose 是否显示自由输入 */
    this._showTyped = false;
    /** @type {VoiceInputChrome | null} */
    this._voiceInputChrome = null;
    /** @type {number | null} */
    this._timer = null;
    /** @type {number | null} */
    this._breathInterval = null;
    this._unsubLocale = onLocaleChange(() => this._render());

    // Notice / Choose 选择格：点框外空白取消（对齐 Companion / Honesty 轻量框本能）
    // tip / ? / 用途卡 ≠ 空白（§8 N18：点 tip 只关 tip，不关面板）
    this._onDocPointer = (event) => {
      if (!this._canDismissSelectionOnOutside()) return;
      const target = /** @type {Node} */ (event.target);
      if (this.root?.contains(target)) return;
      if (shouldIgnoreOutsideDismissTarget(event.target)) return;
      // stepped hint is a real control, not blank space; pointerdown must not cancel Notice
      if (target instanceof Element && target.closest(".ft-cold-start-stepped-hint")) return;
      // 首页左球（Breath practice）：须走 onQuickStart，勿先被外侧取消吃掉
      // （窄屏宿主是 #ft-narrow-home-quickstart，dock #quick-start-focus 可能已 park）
      if (
        target instanceof Element &&
        (target.closest('#quick-start-focus') ||
          target.closest('#ft-narrow-home-quickstart') ||
          target.closest('#ft-wide-home-quickstart'))
      ) {
        return;
      }
      this._cancelFromOutside();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);
  }

  /**
   * Notice 图标格 / Choose 图标格可点外侧取消；Welcome / 短句 / Breath 不可。
   * @returns {boolean}
   */
  _canDismissSelectionOnOutside() {
    if (!this.root) return false;
    if (this.state.step === ARRIVAL_STEPS.CHOOSE) return true;
    if (this.state.step === ARRIVAL_STEPS.NOTICE && !this._noticeReply) {
      return true;
    }
    return false;
  }

  /**
   * 点外侧取消本轮 Arrival（不开表）。
   * @returns {void}
   */
  _cancelFromOutside() {
    if (!this.root) return;
    this.hide({ clearLight: true });
    this.handlers.onCancel?.();
  }

  /**
   * @returns {boolean}
   */
  isOpen() {
    return Boolean(this.root);
  }

  /**
   * @returns {'welcome' | 'notice' | 'breath' | 'choose' | 'ready' | null}
   */
  getStep() {
    return this.state?.step ?? null;
  }

  /**
   * @returns {{ text: string, source: 'icon' | 'typed' } | null}
   */
  getChooseResult() {
    if (!this.state.chooseText) return null;
    return {
      text: this.state.chooseText,
      source: this.state.chooseSource === 'icon' ? 'icon' : 'typed'
    };
  }

  /**
   * 从 Welcome 开始一轮 Arrival（含 Notice → Breath → Choose）。
   * @returns {void}
   */
  start() {
    this._clearTimers();
    this.state = createArrivalPracticeState();
    this._noticeReply = '';
    this._showTyped = false;
    this._ensureRoot();
    this._render();
    this._fadeIn();
    this.handlers.onBegin?.();
    this.handlers.onWelcome?.();
    this._timer = window.setTimeout(() => {
      if (this.state.step === ARRIVAL_STEPS.WELCOME) {
        this.state = advanceArrivalStep(this.state);
        this._render();
      }
    }, ARRIVAL_WELCOME_MS);
  }

  /**
   * @param {object} [options]
   * @param {boolean} [options.clearLight=true]
   * @returns {void}
   */
  hide({ clearLight = true } = {}) {
    this._clearTimers();
    this._voiceInputChrome?.destroy();
    this._voiceInputChrome = null;
    if (clearLight) this.handlers.onClearLight?.();
    if (this.root) {
      this.root.remove();
      this.root = null;
    }
  }

  /**
   * Quick Start：整体跳过仪式并 `onReady({ skipped: true })`。
   * @returns {void}
   */
  skipToBegin() {
    if (!this.root) return;
    this._skipEntirely();
  }

  /**
   * @returns {void}
   */
  dispose() {
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    this._unsubLocale();
    this.hide();
  }

  _finishReady({ chose = false, skipped = false } = {}) {
    if (chose) this.handlers.onChooseConfirmed?.();
    this.hide({ clearLight: !chose });
    const payload = { chose: Boolean(chose), skipped: Boolean(skipped) };
    if (chose && typeof this.handlers.onIntentionSetPlay === 'function') {
      this.handlers.onIntentionSetPlay(() => this.handlers.onReady?.(payload));
      return;
    }
    this.handlers.onReady?.(payload);
  }

  _skipEntirely() {
    this.state = skipArrivalPracticeEntirely(this.state);
    this._finishReady({ chose: false, skipped: true });
  }

  _ensureRoot() {
    if (this.root) return;
    ensureArrivalTabletLayerStyles();
    this.root = document.createElement('div');
    this.root.id = 'arrival-practice';
    this.root.className = 'arrival-practice arrival-practice--bubble';
    this.root.style.cssText = ROOT_CSS;
    this.container.appendChild(this.root);
  }

  _fadeIn() {
    if (!this.root) return;
    this.root.getBoundingClientRect();
    this.root.style.opacity = '1';
    this.root.style.transform = 'translate(-50%, 0)';
  }

  _clearTimers() {
    window.clearTimeout(this._timer);
    window.clearInterval(this._breathInterval);
    this._timer = null;
    this._breathInterval = null;
  }

  _subtitle(text) {
    const el = document.createElement('div');
    el.className = 'arrival-practice__subtitle';
    el.style.cssText = SUBTITLE_CSS;
    el.textContent = text;
    return el;
  }

  _startBreath() {
    this._clearTimers();
    const startedAt = Date.now();
    this._breathInterval = window.setInterval(() => {
      const phaseEl = this.root?.querySelector('[data-arrival-breath-phase]');
      if (!phaseEl) return;
      const elapsed = Date.now() - startedAt;
      const inhale = isInhalePhase(elapsed, MICRO_RITUAL_BREATH_PHASE_MS);
      phaseEl.textContent = t(
        inhale ? 'HONESTY_BREATH_INHALE' : 'HONESTY_BREATH_EXHALE'
      );
      maybeSpeakBreathPhaseCue({
        inhale,
        elapsedMs: elapsed,
        phaseMs: MICRO_RITUAL_BREATH_PHASE_MS,
        scope: 'arrival'
      });
    }, 200);
    this._timer = window.setTimeout(() => {
      this._clearTimers();
      if (this.state.step === ARRIVAL_STEPS.BREATH) {
        this.state = advanceArrivalStep(this.state);
        this._render();
      }
    }, ARRIVAL_BREATH_MS);
  }

  _render() {
    if (!this.root) return;
    this._voiceInputChrome?.destroy();
    this._voiceInputChrome = null;
    this.root.replaceChildren();

    if (this.state.step === ARRIVAL_STEPS.WELCOME) {
      const welcomeKey =
        this.handlers.getWelcomeLocaleKey?.() ?? 'ARRIVAL_WELCOME';
      const welcomeText = t(welcomeKey);
      this.root.append(this._subtitle(welcomeText));
      maybeSpeakPracticeAnnouncement({
        text: welcomeText,
        cueId: 'arrival:welcome'
      });
      return;
    }

    if (this.state.step === ARRIVAL_STEPS.NOTICE) {
      if (this._noticeReply) {
        this.root.append(this._subtitle(this._noticeReply));
        maybeSpeakPracticeAnnouncement({
          text: this._noticeReply,
          cueId: `arrival:notice:${this._noticeReply}`
        });
        if (this._showPresenceDisclosure) {
          const hint = document.createElement('p');
          hint.className = 'arrival-practice__presence-disclosure';
          hint.dataset.testid = 'presence-signals-disclosure';
          hint.style.cssText =
            'margin:0;max-width:100%;padding:0 8px;font-size:12px;line-height:1.45;color:rgba(74,58,40,.72);text-align:center;';
          hint.textContent = t('PRESENCE_SIGNALS_DISCLOSURE');
          this.root.append(hint);
        }
        return;
      }

      this.root.append(this._subtitle(t('ARRIVAL_NOTICE_PROMPT')));
      const grid = this._iconGrid(NOTICE_OPTIONS, (opt) => {
        this.state = selectArrivalNotice(this.state, opt.id);
        const option = getNoticeOption(opt.id);
        this._noticeReply = option ? t(option.replyKey) : '';
        this._showPresenceDisclosure =
          this.handlers.onNoticeSelected?.(opt.id) === true;
        this._renderNoticeReplyThenAdvance();
      });
      this.root.append(grid);
      return;
    }

    if (this.state.step === ARRIVAL_STEPS.BREATH) {
      this.root.append(this._subtitle(t('ARRIVAL_BREATH_GUIDE')));
      resetPracticeAnnouncementCue();
      maybeSpeakPracticeAnnouncement({
        text: t('ARRIVAL_BREATH_GUIDE'),
        cueId: 'arrival:breath-guide'
      });
      const phaseEl = document.createElement('div');
      phaseEl.dataset.arrivalBreathPhase = '1';
      phaseEl.className = 'arrival-practice__breath-phase';
      phaseEl.style.cssText =
        'font-size:14px;letter-spacing:.06em;color:rgba(107,74,50,0.88);text-align:center;font-weight:520;';
      phaseEl.textContent = t('HONESTY_BREATH_INHALE');
      this.root.append(phaseEl);
      this.handlers.onBreath?.();
      this._startBreath();
      return;
    }

    if (this.state.step === ARRIVAL_STEPS.CHOOSE) {
      this.handlers.onAfterBreath?.();
      this.root.append(this._subtitle(t('ARRIVAL_CHOOSE_PROMPT')));

      // F-16: when writing your own, hide the 6-option grid so input does not overlap icons/Tiger.
      if (!this._showTyped) {
        const grid = this._iconGrid(CHOOSE_OPTIONS, (opt) => {
          const option = getChooseOption(opt.id);
          const label = option
            ? `${option.emoji} ${t(option.labelKey)}`
            : t(opt.labelKey);
          this.state = selectArrivalChoose(this.state, {
            text: label,
            source: 'icon'
          });
          this._finishReady({ chose: true });
        });
        grid.dataset.testid = 'arrival-choose-icon-grid';
        this.root.append(grid);
      }

      const typedToggle = document.createElement('button');
      typedToggle.type = 'button';
      if (this._showTyped) {
        typedToggle.className = 'arrival-practice__back-to-options';
      } else {
        typedToggle.style.cssText = QUIET_BTN_CSS;
      }
      typedToggle.dataset.testid = 'arrival-choose-typed-toggle';
      typedToggle.textContent = this._showTyped
        ? t('ARRIVAL_CHOOSE_BACK_TO_OPTIONS')
        : t('ARRIVAL_CHOOSE_WRITE_OWN');
      typedToggle.addEventListener('click', () => {
        this._showTyped = !this._showTyped;
        this._render();
      });
      this.root.append(typedToggle);

      if (this._showTyped) {
        const row = document.createElement('div');
        row.className = 'arrival-practice__typed-row';
        row.style.cssText =
          'display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;';

        const input = document.createElement('input');
        input.type = 'text';
        input.id = 'arrival-choose-typed-input';
        input.style.cssText =
          'flex:1 1 auto;min-width:0;box-sizing:border-box;padding:9px 12px;font-size:14px;border-radius:12px;border:1px solid rgba(139,115,85,.28);background:rgba(255,252,245,.8);color:#2c1f14;outline:none;';
        input.placeholder = t('SESSION_INTENTION_PLACEHOLDER');

        const commitTyped = ({ allowEmptySkip }) => {
          const text = input.value.trim();
          if (!text) {
            if (!allowEmptySkip) return;
            this.state = skipArrivalChoose(this.state);
            this._finishReady({ chose: false });
            return;
          }
          this.state = selectArrivalChoose(this.state, {
            text,
            source: 'typed'
          });
          this._finishReady({ chose: true });
        };

        input.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          // Empty Enter keeps skip→Companion latch path (e2e / Quick path).
          commitTyped({ allowEmptySkip: true });
        });

        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.id = 'arrival-choose-typed-confirm';
        confirmBtn.className = 'arrival-practice__typed-confirm';
        confirmBtn.textContent = '→';
        confirmBtn.setAttribute('aria-label', t('ARRIVAL_CHOOSE_CONFIRM_ARIA'));
        confirmBtn.style.cssText =
          'flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:12px;border:1px solid rgba(139,115,85,.28);background:rgba(255,252,245,.92);color:#4a3a28;font-size:20px;line-height:1;cursor:pointer;box-shadow:0 1px 0 rgba(255,255,255,.7) inset;';
        confirmBtn.addEventListener('click', () => {
          commitTyped({ allowEmptySkip: false });
        });

        const hint = document.createElement('p');
        hint.id = 'arrival-choose-typed-hint';
        hint.className = 'arrival-practice__typed-hint';
        hint.style.cssText =
          'margin:8px 0 0;width:100%;font-size:12px;line-height:1.45;color:rgba(44,31,20,.62);text-align:left;';
        hint.textContent = t('ARRIVAL_CHOOSE_CONFIRM_HINT');

        row.append(input, confirmBtn);
        this.root.append(row);
        // Hint must already be a child before VoiceInputChrome insertBefore.
        // Otherwise insertBefore throws and this hint never mounts.
        this.root.append(hint);
        this._voiceInputChrome = new VoiceInputChrome({
          textarea: input,
          mountParent: this.root,
          mountBefore: hint,
          testIdPrefix: 'arrival-voice-input'
        });
        window.setTimeout(() => input.focus({ preventScroll: true }), 30);
      }
    }
  }

  _renderNoticeReplyThenAdvance() {
    this._render();
    this._clearTimers();
    this._timer = window.setTimeout(() => {
      this.state = advanceArrivalStep(this.state);
      this._noticeReply = '';
      this._showPresenceDisclosure = false;
      this._render();
    }, arrivalNoticeReplyDwellMs({ hasDisclosure: this._showPresenceDisclosure }));
  }

  /**
   * @param {readonly { id: string, emoji: string, labelKey: string }[]} options
   * @param {(opt: { id: string, emoji: string, labelKey: string }) => void} onPick
   */
  _iconGrid(options, onPick) {
    const grid = document.createElement('div');
    grid.className = 'arrival-practice__icons';
    grid.style.cssText =
      'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:100%;';
    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = CHIP_CSS;
      const emoji = document.createElement('span');
      emoji.style.fontSize = '22px';
      emoji.textContent = opt.emoji;
      const label = document.createElement('span');
      label.textContent = t(opt.labelKey);
      btn.append(emoji, label);
      btn.addEventListener('click', () => onPick(opt));
      grid.appendChild(btn);
    }
    return grid;
  }
}
