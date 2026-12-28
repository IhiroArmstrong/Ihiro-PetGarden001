/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Companion Mode 三选一：Sit 旁「How shall we sit?」hint + 向上展开面板。
 *
 * - Here & Now / Flow State：门闩就绪后选中即 `onModeSelected` → Focus+计时
 * - Offline Space：跳过 Arrival，选中即开表（别处练习，无 Notice/Choose）
 * - 门闩未就绪时 Here & Now / Flow 点选 → `onAutoStartNeedsArrival`（禁止 HUD 静默）
 * - Offline 门闩未就绪 → 仍直接 begin（`shouldSkipArrivalOnModeSelect`）
 * - Choose / Session Intention 在 Arrival Practice（见 ARRIVE_MOMENT_DESIGN v2）
 *
 * 权威门闩：`SessionUiGate`（经 handlers 注入真裁决）。本类 `_arrivalReady` /
 * `_postSessionOverlay` 仅为 UI 投影，由 `main.js` `resyncSessionChrome` 对齐。
 * **硬性**：点选未通过 Gate → **不**写 `companion-mode` storage。
 * @see docs/SHARED_RESOURCES.md §4
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';
import {
  COMPANION_MODE_STAY,
  COMPANION_MODE_STEP_AWAY,
  COMPANION_MODE_ACROSS_TOOLS,
  COMPANION_MODE_STORAGE_KEY,
  isValidCompanionMode,
  resolveCompanionHintClick
} from '../core/FocusSession.js';
import { resolveCompanionModeSelectCommit } from '../core/SessionUiGate.js';
import { Z } from './zIndexLayers.js';
import { COMPANION_MODE_PANEL_TITLE_ID } from './companionModePanelHelpIds.js'; import { PRIMARY_BTN_BG, PRIMARY_BTN_BG_HOVER, PRIMARY_BTN_TEXT, PRIMARY_BTN_BORDER } from './buttonStyles.js';

/**
 * @typedef {object} CompanionModePickerHandlers
 * @property {(mode: import('../core/FocusSession.js').CompanionMode) => boolean} [canBeginFocus]
 *   真门闩：是否允许开表（须含 completionPending / arrivalOpen / isFocusing）
 * @property {(mode: import('../core/FocusSession.js').CompanionMode) => 'ignore' | 'start-arrival'} [resolveNeedsArrival]
 *   真门闩：未就绪时是否应启动 Arrival
 * @property {(mode: import('../core/FocusSession.js').CompanionMode) => void} [onModeSelected]
 *   Gate 已通过且已 commit storage 后调用 → beginFocus
 * @property {(mode: import('../core/FocusSession.js').CompanionMode) => boolean} [onAutoStartNeedsArrival]
 *   Gate 允许开 Arrival 时调用；返回 true 表示已启动（Picker 再 commit storage）
 * @property {(expanded: boolean) => void} [onExpandedChange]
 *   面板展开/收起（驱动 companion-mode 气泡等）
 * @property {() => void} [onSelectRejected]
 *   点选被门闩拒绝（禁止静默）
 */

/** @returns {import('../core/FocusSession.js').CompanionMode} */
function readStoredMode() {
  try {
    const raw = localStorage.getItem(COMPANION_MODE_STORAGE_KEY);
    if (isValidCompanionMode(raw)) return raw;
  } catch {
    /* ignore */
  }
  return COMPANION_MODE_STAY;
}

/** @param {import('../core/FocusSession.js').CompanionMode} mode */
function writeStoredMode(mode) {
  try {
    localStorage.setItem(COMPANION_MODE_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}

export class CompanionModePicker {
  /**
   * 将 Sit 按钮包入 dock，并在其下挂 hint / 三选一面板。
   * @param {HTMLElement} overlayRoot 现保留入参；dock 挂在 `focusButton` 父节点
   * @param {HTMLElement} focusButton Sit / Rise 主按钮
   * @param {CompanionModePickerHandlers} [handlers]
   */
  constructor(overlayRoot, focusButton, handlers = {}) {
    this.overlayRoot = overlayRoot;
    this.focusButton = focusButton;
    /** @type {CompanionModePickerHandlers} */
    this.handlers = handlers;
    /** @type {import('../core/FocusSession.js').CompanionMode} */
    this.selected = readStoredMode();
    /** @type {boolean} 三选一面板是否展开 */
    this._expanded = false;
    /** @type {boolean} 空闲 chrome：显示 hint；专注中隐藏 */
    this._idleVisible = true;
    /**
     * Reflection / Arrival 等叠层占用（与 SessionUiGate.postSessionOverlayActive 对齐）。
     * 为 true 时 hint 禁用且不可展开。
     * @type {boolean}
     */
    this._postSessionOverlay = false;
    /**
     * Arrival 门闩 UI 副本（与 SessionUiGate.arrivalGateReady 对齐）。
     * 未就绪：hint 仍可展开看三选一；点选裁决走 handlers 真门闩。
     * @type {boolean}
     */
    this._arrivalReady = false;
    /**
     * 选项是否可点（叠层 / 完成中时禁用，禁止可点却静默）。
     * @type {boolean}
     */
    this._optionSelectEnabled = true;
    /** Arrival 进行中：隐藏 Sit，避免盖住 Notice/Choose（⚡ 保留） */
    this._arrivalActive = false;
    /** 一分钟呼吸进行中：隐藏 Sit（与 Arrival 同契约；窄屏 focusing 布局会否则把禁用 Sit 露出来） */
    this._microRitualActive = false;
    /** Rise 后优先显示提问文案；用户再选模式后改为模式名 */
    this._preferQuestionHint = true;
    /** @type {(() => void) | null} */
    this._panelRenderedListener = null;

    this.dock = document.createElement('div');
    this.dock.id = 'session-start-dock';
    this.dock.className = 'session-start-dock';

    this.panel = document.createElement('div');
    this.panel.className = 'session-start-dock__panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'radiogroup');
    this.panel.setAttribute('aria-label', t('COMPANION_MODE_TITLE'));

    this.hintBtn = document.createElement('button');
    this.hintBtn.type = 'button';
    this.hintBtn.className = 'session-start-dock__hint';
    this.hintBtn.setAttribute('aria-expanded', 'false');
    this.hintBtn.addEventListener('click', () => this._onHintClick());

    /** ⚡ Quick Start：跳过 Arrival，用记忆 Companion 模式立刻 Focusing */
    this.quickStartBtn = document.createElement('button');
    this.quickStartBtn.type = 'button';
    this.quickStartBtn.id = 'quick-start-focus';
    this.quickStartBtn.className = 'session-start-dock__quick-start';
    this.quickStartBtn.textContent = '⚡';
    this.quickStartBtn.addEventListener('click', () => {
      this.handlers.onQuickStart?.();
    });

    const parent = focusButton.parentElement;
    if (parent) {
      parent.insertBefore(this.dock, focusButton);
      this.dock.appendChild(this.panel);
      this.dock.appendChild(focusButton);
      this.dock.appendChild(this.quickStartBtn);
      this.dock.appendChild(this.hintBtn);
    }

    this._unsubLocale = onLocaleChange(() => {
      this._render();
      this._syncQuickStartLabel();
    });
    this._injectStyles();
    this._render();
    this._syncQuickStartLabel();
    this._syncHintAvailability();

    // 轻量功能框：点面板外空白收起（本能预期）；tip / ? 不算空白（§8 N18）
    this._onDocPointer = (event) => {
      if (!this._expanded) return;
      const target = /** @type {Node} */ (event.target);
      if (this.dock?.contains(target)) return;
      if (shouldIgnoreOutsideDismissTarget(event.target)) return;
      this.hide();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);
  }

  /**
   * 当前预选 / 已选 Companion 模式（持久化 key：`COMPANION_MODE_STORAGE_KEY`）。
   * @returns {import('../core/FocusSession.js').CompanionMode}
   */
  getSelectedMode() {
    return this.selected;
  }

  /**
   * Fired after each `_render()` (locale changes, etc.) for hover-help remount.
   * @param {(() => void) | null | undefined} listener
   */
  setPanelRenderedListener(listener) {
    this._panelRenderedListener = typeof listener === 'function' ? listener : null;
  }

  /**
   * 空闲态：显示 hint；专注中：只保留 Sit/Rise，隐藏 hint 与三选一面板。
   * @param {boolean} visible
   * @returns {void}
   */
  setIdleChromeVisible(visible) {
    this._idleVisible = Boolean(visible);
    if (!this._idleVisible) {
      if (this._expanded) {
        this._expanded = false;
        this._syncExpanded();
      }
    } else {
      this._preferQuestionHint = true;
    }
    this.hintBtn.hidden = !this._idleVisible;
    if (this.quickStartBtn) this.quickStartBtn.hidden = !this._idleVisible;
    this._syncHintAvailability();
    this._syncHintLabel();
    this._syncQuickStartLabel();
    this._syncSitVisibility();
  }

  /**
   * Arrival Practice 打开时隐藏 Sit 主钮（z16 dock 会盖住 z15 气泡图标格）。
   * Focusing 时 `_idleVisible=false`，Sit/Rise 仍显示。
   * @param {boolean} active
   * @returns {void}
   */
  setArrivalActive(active) {
    this._arrivalActive = Boolean(active);
    this._syncSitVisibility();
  }

  /**
   * 一分钟呼吸进行中隐藏 Sit（复用 Arrival 文案叠层时不得仍见主 CTA）。
   * 正式 Focusing 仍走 `_idleVisible=false` + Rise 可见。
   * @param {boolean} active
   * @returns {void}
   */
  setMicroRitualActive(active) {
    this._microRitualActive = Boolean(active);
    this._syncSitVisibility();
    // Hide empty dock (Sit alone remains after idle chrome off); Arrival keeps dock for ⚡
    if (this.dock) this.dock.hidden = this._microRitualActive;
  }

  /** @returns {boolean} */
  isMicroRitualActive() {
    return this._microRitualActive;
  }

  _syncSitVisibility() {
    if (!this.focusButton) return;
    const hideForArrival = this._arrivalActive && this._idleVisible;
    const hideSit = hideForArrival || this._microRitualActive;
    this.focusButton.hidden = hideSit;
  }

  /**
   * Honesty 桥接 CTA 可见时：CSS 强制隐藏 Honesty / 微仪式入口，避免盖住 Yes/No。
   * @param {boolean} active
   * @returns {void}
   */
  setHonestyBridgeActive(active) {
    this.dock?.classList.toggle('is-honesty-bridge-active', Boolean(active));
  }

  /**
   * Reflection / Arrival 等底部叠层打开时：收起三选一，并禁用 hint（禁止可点却静默）。
   * Honesty 气泡期间通常不挡 hint（由 `main.js` sync 决定是否传入 true）。
   * @param {boolean} active
   * @returns {void}
   */
  setPostSessionOverlayActive(active) {
    this._postSessionOverlay = Boolean(active);
    if (this._postSessionOverlay && this._expanded) {
      this._expanded = false;
      this._syncExpanded();
    }
    this._syncHintAvailability();
  }

  /**
   * 同步 Arrival 门闩 UI 副本。未就绪时收起面板；hint 仍可展开看三选一。
   * @param {boolean} ready
   * @returns {void}
   */
  setArrivalReady(ready) {
    this._arrivalReady = Boolean(ready);
    if (!this._arrivalReady) {
      this._expanded = false;
      this._syncExpanded();
    }
    this._syncHintAvailability();
  }

  /**
   * 叠层 / 完成中等：禁用三选一选项（禁止可点却静默）。
   * @param {boolean} enabled
   * @returns {void}
   */
  setOptionSelectEnabled(enabled) {
    const next = Boolean(enabled);
    if (next === this._optionSelectEnabled) return;
    this._optionSelectEnabled = next;
    this._render();
  }

  _syncHintAvailability() {
    const allowHint = this._idleVisible && !this._postSessionOverlay;
    this.hintBtn.disabled = !allowHint;
    this.hintBtn.setAttribute('aria-disabled', allowHint ? 'false' : 'true');
    this.hintBtn.classList.toggle('is-gated', !allowHint);
    this.hintBtn.style.opacity = '';
    this.hintBtn.style.pointerEvents = '';
  }

  _onHintClick() {
    const action = resolveCompanionHintClick({
      idleVisible: this._idleVisible,
      postSessionOverlay: this._postSessionOverlay
    });
    if (action === 'ignore') return;
    this._expanded = !this._expanded;
    this._syncExpanded();
    this._syncHintLabel();
  }

  /**
   * 展开三选一面板（叠层占用中则 no-op）。会先恢复空闲 chrome。
   * @param {{ afterArrivalChoose?: boolean }} [opts]
   *   Choose→nod 后须展开三选一；首卡/growth 叠层不得挡住该握手。
   * @returns {void}
   */
  open(opts = {}) {
    this.setIdleChromeVisible(true);
    if (this._postSessionOverlay && !opts.afterArrivalChoose) return;
    this._expanded = true;
    this._syncExpanded();
    this._syncHintLabel();
  }

  /**
   * 仅收起三选一面板（不改 idle chrome / 门闩）。
   * @returns {void}
   */
  hide() {
    // Idempotent: Idle chrome clearStage → onClearStage → hide() on every
    // suppress resync; re-firing onExpandedChange(false) → resync loops.
    if (!this._expanded) {
      this._releaseEscapeLayer();
      return;
    }
    this._expanded = false;
    this._syncExpanded();
  }

  /** Esc closes the "How Shall We Sit?" picker only (never starts practice). */
  _pushEscapeLayer() {
    this._popEscapeLayer?.();
    ensureOverlayEscapeListener();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'companion-mode-picker',
      dismiss: () => this.hide()
    });
  }

  _releaseEscapeLayer() {
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
  }

  /**
   * 三选一面板是否展开（非「门闩是否就绪」）。
   * @returns {boolean}
   */
  isOpen() {
    return this._expanded;
  }

  /**
   * 取消 locale 订阅。不移除已挂入的 dock DOM。
   * @returns {void}
   */
  dispose() {
    this._releaseEscapeLayer();
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    this._unsubLocale();
  }

  _syncExpanded() {
    this.panel.hidden = !this._expanded;
    this.hintBtn.setAttribute(
      'aria-expanded',
      this._expanded ? 'true' : 'false'
    );
    this.hintBtn.classList.toggle('is-expanded', this._expanded);
    if (this._expanded) this._pushEscapeLayer();
    else this._releaseEscapeLayer();
    this.handlers.onExpandedChange?.(this._expanded);
  }

  _syncHintLabel() {
    if (!this._idleVisible) return;
    if (this._expanded || this._preferQuestionHint) {
      this.hintBtn.textContent = t('COMPANION_MODE_HINT');
      return;
    }
    this.hintBtn.textContent = t(this._hintLabelKey());
  }

  _syncQuickStartLabel() {
    if (!this.quickStartBtn) return;
    this.quickStartBtn.textContent = '⚡';
    this.quickStartBtn.setAttribute('aria-label', t('QUICK_START_ARIA'));
    // Residual title after mint pulse; home CTAs also set title from QUICK_START_ARIA.
    this.quickStartBtn.setAttribute('title', t('QUICK_START_ARIA'));
  }

  _hintLabelKey() {
    if (this.selected === COMPANION_MODE_STEP_AWAY) {
      return 'COMPANION_MODE_STEP_AWAY';
    }
    if (this.selected === COMPANION_MODE_ACROSS_TOOLS) {
      return 'COMPANION_MODE_ACROSS_TOOLS';
    }
    return 'COMPANION_MODE_STAY';
  }

  /**
   * Gate 已通过后才写入 selected + storage。
   * @param {import('../core/FocusSession.js').CompanionMode} mode
   */
  _commitMode(mode) {
    this.selected = mode;
    writeStoredMode(mode);
    this._preferQuestionHint = false;
    this._expanded = false;
    this._render();
  }

  /**
   * Write a mode without opening Arrival. Used by the cold-start direct sit.
   * @param {import('../core/FocusSession.js').CompanionMode} mode
   */
  commitStoredMode(mode) {
    if (
      mode !== COMPANION_MODE_STAY &&
      mode !== COMPANION_MODE_STEP_AWAY &&
      mode !== COMPANION_MODE_ACROSS_TOOLS
    ) {
      return;
    }
    this._commitMode(mode);
  }

  /**
   * @param {import('../core/FocusSession.js').CompanionMode} mode
   */
  _selectMode(mode) {
    if (!isValidCompanionMode(mode)) return;
    if (this._postSessionOverlay || !this._optionSelectEnabled) {
      this.handlers.onSelectRejected?.();
      return;
    }

    const canBegin = Boolean(this.handlers.canBeginFocus?.(mode));
    const needsArrivalAction =
      this.handlers.resolveNeedsArrival?.(mode) ?? 'ignore';
    const commit = resolveCompanionModeSelectCommit({
      canBegin,
      needsArrivalAction
    });

    if (commit === 'commit-begin') {
      this._commitMode(mode);
      this.handlers.onModeSelected?.(mode);
      return;
    }

    if (commit === 'commit-arrival') {
      // 先开 Arrival（传入 mode）；仅当 handler 确认启动成功后再写 storage
      const started = this.handlers.onAutoStartNeedsArrival?.(mode);
      if (started) {
        this._commitMode(mode);
      } else {
        this.handlers.onSelectRejected?.();
      }
      return;
    }

    this.handlers.onSelectRejected?.();
  }

  _render() {
    this._syncHintLabel();
    this.panel.setAttribute('aria-label', t('COMPANION_MODE_TITLE'));
    this.panel.replaceChildren();

    const header = document.createElement('div');
    header.className = 'session-start-dock__panel-header';
    const panelTitle = document.createElement('div');
    panelTitle.id = COMPANION_MODE_PANEL_TITLE_ID;
    panelTitle.className = 'session-start-dock__panel-title';
    panelTitle.textContent = t('COMPANION_MODE_TITLE');
    header.appendChild(panelTitle);

    const optionsWrap = document.createElement('div');
    optionsWrap.className = 'session-start-dock__panel-body';

    const options = [
      {
        mode: COMPANION_MODE_STAY,
        labelKey: 'COMPANION_MODE_STAY',
        hintKey: 'COMPANION_MODE_STAY_HINT'
      },
      {
        mode: COMPANION_MODE_STEP_AWAY,
        labelKey: 'COMPANION_MODE_STEP_AWAY',
        hintKey: 'COMPANION_MODE_STEP_AWAY_HINT'
      },
      {
        mode: COMPANION_MODE_ACROSS_TOOLS,
        labelKey: 'COMPANION_MODE_ACROSS_TOOLS',
        hintKey: 'COMPANION_MODE_ACROSS_TOOLS_HINT'
      }
    ];

    const optionsEnabled =
      this._optionSelectEnabled && !this._postSessionOverlay;

    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'session-start-dock__option';
      btn.setAttribute('role', 'radio');
      const selected = this.selected === opt.mode;
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
      if (selected) btn.classList.add('is-selected');
      btn.disabled = !optionsEnabled;
      btn.setAttribute('aria-disabled', optionsEnabled ? 'false' : 'true');

      const label = t(opt.labelKey);
      const description = t(opt.hintKey);
      btn.title = description;

      const title = document.createElement('div');
      title.className = 'session-start-dock__option-title';
      title.textContent = label;
      const hint = document.createElement('div');
      hint.className = 'session-start-dock__option-hint';
      hint.textContent = description;
      btn.append(title, hint);
      btn.addEventListener('click', () => this._selectMode(opt.mode));
      optionsWrap.appendChild(btn);
    }

    this.panel.append(header, optionsWrap);
    this._syncExpanded();
    this._panelRenderedListener?.();
  }

  _injectStyles() {
    const css = `
      .session-start-dock {
        position: absolute;
        left: 50%;
        /* 与蒲团解耦：再下移主操作带，避免三球压住蒲团下缘 */
        bottom: max(36px, calc(28px + env(safe-area-inset-bottom, 0px)));
        transform: translateX(-50%);
        /* 须高于 Honesty 面板(z15) / 再补登入口(z14)，否则点击 Sit 会被抢走打开 Mindful Check-in */
        z-index: ${Z.DOCK};
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 20px;
        pointer-events: none;
        /* 左右留 ? / Sound；勿过窄以致 Sit 文案被裁 */
        width: min(400px, calc(100vw - 112px));
        box-sizing: border-box;
        padding-inline: 4px;
      }
      /* display:flex above beats the UA [hidden] rule; keep hide real. */
      .session-start-dock[hidden] {
        display: none !important;
        pointer-events: none !important;
      }
      .session-start-dock > * {
        pointer-events: auto;
      }
      #honesty-idle-entry[hidden],
      #micro-ritual-idle-entry[hidden] {
        display: none !important;
      }
      /* 桥接 Yes/No 期间强制收起会叠层的次要入口（防漏 sync） */
      .session-start-dock.is-honesty-bridge-active #honesty-idle-entry,
      .session-start-dock.is-honesty-bridge-active #micro-ritual-idle-entry,
      .session-start-dock.is-honesty-bridge-active #quick-start-focus {
        display: none !important;
      }
      .session-start-dock__quick-start {
        pointer-events: auto;
        flex: 0 0 auto;
        align-self: center;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        padding: 0;
        border-radius: 50%;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.72);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: rgba(92, 72, 52, 0.88);
        font-size: 18px;
        line-height: 1;
        text-align: center;
        cursor: pointer;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.75) inset,
          0 4px 12px rgba(44, 31, 20, 0.1);
      }
      .session-start-dock__quick-start:hover {
        color: rgba(72, 54, 38, 0.95);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.8) inset,
          0 6px 16px rgba(44, 31, 20, 0.14);
      }
      .session-start-dock__quick-start:active {
        transform: scale(0.96);
      }
      .session-start-dock__quick-start[hidden] {
        display: none !important;
      }
      /* 次级立体 pill 共用质感（尺寸/描边/内高光/底边）；色相可不同 */
      .session-start-dock__honesty-entry,
      .session-start-dock__micro-ritual-entry {
        align-self: center;
        flex-shrink: 0;
        box-sizing: border-box;
        border-radius: 999px;
        border: 1px solid rgba(139, 115, 85, 0.36);
        padding: 9px 20px;
        font-size: 13px;
        font-weight: 650;
        letter-spacing: 0.02em;
        line-height: 1.35;
        text-align: center;
        white-space: normal;
        max-width: 100%;
        cursor: pointer;
        text-decoration: none;
        color: var(--color-ink, #2c1f14);
        background: linear-gradient(
          180deg,
          rgba(255, 252, 245, 0.78) 0%,
          rgba(255, 252, 245, 0.68) 100%
        );
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.9) inset,
          0 2px 0 rgba(165, 130, 85, 0.22),
          0 3px 8px rgba(44, 31, 20, 0.08);
        transition: transform 120ms ease, box-shadow 120ms ease, background 120ms ease, opacity 120ms ease;
      }
      .session-start-dock__hint {
        align-self: center;
        flex-shrink: 0;
        box-sizing: border-box;
        border-radius: 18px;
        border: 1px solid rgba(139, 115, 85, 0.14);
        padding: 9px 16px;
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.01em;
        line-height: 1.45;
        text-align: center;
        white-space: normal;
        max-width: 100%;
        cursor: pointer;
        text-decoration: none;
        color: rgba(74, 58, 40, 0.82);
        background: rgba(255, 252, 245, 0.62);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 4px 18px rgba(44, 31, 20, 0.06);
        transition: transform 120ms ease, box-shadow 120ms ease, background 120ms ease, opacity 120ms ease;
      }
      .session-start-dock__honesty-entry:hover,
      .session-start-dock__micro-ritual-entry:hover,
      .session-start-dock__hint:hover,
      .session-start-dock__hint.is-expanded {
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.92) inset,
          0 2px 0 rgba(165, 130, 85, 0.28),
          0 4px 10px rgba(44, 31, 20, 0.12);
      }
      .session-start-dock__honesty-entry:active,
      .session-start-dock__micro-ritual-entry:active,
      .session-start-dock__hint:active:not(:disabled) {
        transform: translateY(1px) scale(0.98);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.7) inset,
          0 1px 0 rgba(165, 130, 85, 0.18),
          0 1px 3px rgba(44, 31, 20, 0.1);
      }
      .session-start-dock__micro-ritual-entry {
        order: -1;
        border-color: rgba(110, 140, 118, 0.42);
        background: rgba(232, 242, 234, 0.72);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: #2a352c;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.7) inset,
          0 3px 8px rgba(44, 31, 20, 0.06);
      }
      .session-start-dock__micro-ritual-entry:hover {
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.92) inset,
          0 2px 0 rgba(110, 140, 118, 0.28),
          0 4px 10px rgba(44, 31, 20, 0.12);
      }
      .session-start-dock__honesty-entry {
        order: -2;
      }
      .session-start-dock__hint:hover,
      .session-start-dock__hint.is-expanded {
        background: rgba(255, 252, 245, 0.72);
        box-shadow: 0 6px 20px rgba(44, 31, 20, 0.08);
        filter: none;
      }
      /* Sit 主 CTA：同族立体语言，略大一档，不抢成另一套材质 */
      #btn-focus {
        position: static !important;
        left: auto !important;
        bottom: auto !important;
        transform: none !important;
        box-sizing: border-box;
        align-self: center;
        width: auto;
        max-width: 100%;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        text-align: center;
        line-height: 1.35;
        padding: 11px 28px;
        font-size: 15px;
        font-weight: 650;
        letter-spacing: 0.02em;
        border-radius: 999px;
        border: 1px solid ${PRIMARY_BTN_BORDER};
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.32) inset,
          0 2px 0 var(--color-cta-edge, #7a3f24),
          0 3px 8px rgba(44, 31, 20, 0.14);
        word-break: normal;
        transition: transform 120ms ease, box-shadow 120ms ease, filter 120ms ease;
      }
      #btn-focus:hover {
        background: ${PRIMARY_BTN_BG_HOVER};
        filter: brightness(1.04);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.36) inset,
          0 2px 0 var(--color-cta-edge, #7a3f24),
          0 4px 10px rgba(44, 31, 20, 0.16);
      }
      #btn-focus:active {
        transform: translateY(1px) scale(0.98) !important;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.2) inset,
          0 1px 0 var(--color-cta-edge, #7a3f24),
          0 1px 3px rgba(44, 31, 20, 0.12);
      }
      .session-start-dock__hint.is-awaiting-arrival {
        border-color: var(--color-accent, #b5623a);
      }
      .session-start-dock__hint.is-gated,
      .session-start-dock__hint:disabled {
        cursor: default;
        filter: none;
        opacity: 0.4;
        box-shadow: none;
      }
      .session-start-dock__hint[hidden] {
        display: none !important;
      }
      .session-start-dock__panel {
        order: -1;
        width: 100%;
        padding: 14px;
        border-radius: 18px;
        background: rgba(255, 252, 245, 0.62);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgba(139, 115, 85, 0.14);
        box-shadow: 0 4px 18px rgba(44, 31, 20, 0.06);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .session-start-dock__panel-header {
        display: flex;
        align-items: center;
        gap: 6px;
        width: 100%;
        min-width: 0;
      }
      .session-start-dock__panel-title {
        flex: 1 1 auto;
        min-width: 0;
        margin: 0;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.04em;
        line-height: 1.35;
        color: rgba(74, 58, 40, 0.82);
      }
      .session-start-dock__panel-body {
        display: flex;
        flex-direction: column;
        gap: 10px;
        width: 100%;
      }
      .session-start-dock__panel[hidden] {
        display: none !important;
      }
      /* 桌面：底部横排三选一（矮条），勿用右侧竖栏盖住 Yin 半身/鞠躬 */
      @media (min-width: 900px) {
        .session-start-dock {
          width: min(640px, calc(100vw - 160px));
        }
        .session-start-dock__panel {
          position: static;
          order: -1;
          width: 100%;
          max-height: none;
          overflow: visible;
          flex-direction: column;
          align-items: stretch;
          gap: 8px;
          padding: 10px;
        }
        .session-start-dock__panel-body {
          flex-direction: row;
          gap: 8px;
        }
        .session-start-dock__option {
          flex: 1 1 0;
          min-width: 0;
          padding: 10px 8px;
        }
        .session-start-dock__option-title {
          font-size: 12px;
        }
        .session-start-dock__option-hint {
          /* P1 UI polish: no 2-line clamp - descriptions must stay fully readable (EN/JA). */
          display: block;
          overflow: visible;
          white-space: normal;
          overflow-wrap: anywhere;
          font-size: 10px;
          line-height: 1.35;
        }
      }
      .session-start-dock__option {
        text-align: left;
        padding: 12px 14px;
        border-radius: 12px;
        border: 1px solid var(--color-surface-border, rgba(139, 115, 85, 0.22));
        background: rgba(255, 252, 245, 0.72);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        color: var(--text-primary, #2c1f14);
        cursor: pointer;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.9) inset,
          0 2px 0 rgba(180, 150, 110, 0.2),
          0 3px 8px rgba(44, 31, 20, 0.08);
        transition: transform 120ms ease, box-shadow 120ms ease, background 120ms ease;
      }
      .session-start-dock__option:active {
        transform: translateY(1px);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.7) inset,
          0 1px 0 rgba(180, 150, 110, 0.18),
          0 1px 3px rgba(44, 31, 20, 0.1);
      }
      .session-start-dock__option.is-selected {
        border-color: var(--color-surface-border-strong, rgba(139, 115, 85, 0.48));
        background: linear-gradient(
          180deg,
          var(--color-surface-warm-selected-top, #fff6e6) 0%,
          var(--color-surface-warm-selected-end, rgba(224, 185, 121, 0.34)) 100%
        );
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.85) inset,
          0 2px 0 rgba(160, 120, 70, 0.28),
          0 4px 10px rgba(44, 31, 20, 0.1);
      }
      .session-start-dock__option-title {
        font-size: 13px;
        font-weight: 600;
        line-height: 1.4;
        color: var(--text-primary, #2c1f14);
      }
      .session-start-dock__option-hint {
        margin-top: 4px;
        font-size: 11px;
        line-height: 1.45;
        color: var(--text-secondary, rgba(74, 58, 40, 0.78));
      }
      /* 窄屏 P1：主 CTA 完整可读；钮间距加大；胶囊限宽以免压住左簇 / 右 Sound */
      @media (max-width: 479px) {
        .session-start-dock {
          width: min(400px, calc(100vw - 120px));
          gap: 16px;
        }
        #btn-focus {
          font-size: 14px;
          padding: 10px 14px;
          letter-spacing: 0.01em;
          white-space: normal;
          max-width: min(100%, 120px);
        }
        .session-start-dock__honesty-entry,
        .session-start-dock__micro-ritual-entry,
        .session-start-dock__hint {
          font-size: 12px;
          padding: 8px 10px;
          max-width: min(100%, 120px);
        }
      }
    `;
    let style = document.getElementById('session-start-dock-styles');
    if (!style) {
      style = document.createElement('style');
      style.id = 'session-start-dock-styles';
      document.head.appendChild(style);
    }
    // 始终写入最新 CSS，避免 Vite HMR 留下旧「扁平弱化」样式
    style.textContent = css;
  }
}
