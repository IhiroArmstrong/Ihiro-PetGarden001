/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Honesty Check-in 轻量 UI：可忽略提示 → 时长选择 → 10s 呼吸引导 → 完成文案。
 * 非阻断弹窗；不占用共享提醒池。
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  maybeSpeakBreathPhaseCue,
  maybeSpeakPracticeAnnouncement,
  resetPracticeAnnouncementCue
} from '../core/systemTtsAnnouncements.js';
import { HONESTY_BREATH_MS } from '../core/HonestyCheckInController.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_BORDER_STRONG,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';

export { HONESTY_BREATH_MS };

/** 30+ mins 按 30 分钟记账（已拍板）。 */
export const HONESTY_DURATION_OPTIONS = Object.freeze([
  { minutes: 10, labelKey: 'HONESTY_DURATION_10' },
  { minutes: 20, labelKey: 'HONESTY_DURATION_20' },
  { minutes: 30, labelKey: 'HONESTY_DURATION_30_PLUS' }
]);

const PANEL_CSS = [
  'position:absolute',
  'left:50%',
  /* 抬高以免盖住 Sit dock（bottom≈28–80px）；Sit z-index 已抬到 16，几何上也要让开 */
  'bottom:168px',
  'width:min(420px,calc(100vw - 48px))',
  'transform:translate(-50%, 12px)',
  'padding:14px 18px 12px',
  `border:${GLASS_BORDER}`,
  `border-radius:${GLASS_RADIUS}`,
  `background:${GLASS_FILL}`,
  GLASS_BLUR_CSS,
  `box-shadow:${GLASS_SHADOW}`,
  'color:#2c1f14',
  'transition:opacity 260ms ease,transform 260ms ease',
  'opacity:0',
  'pointer-events:auto',
  `z-index:${Z.PANEL}`
].join(';');

export const HONESTY_NARROW_LAYER_STYLE_ID = 'honesty-check-in-narrow-layer-styles';
export const HONESTY_BACKDROP_ID = 'honesty-check-in-backdrop';

/**
 * 375 phone home v2: the v2 left column (`#ft-home-v2-left`, body, z12) paints
 * over `#ui-overlay` (z10), covering the top of the Honesty panel (feature
 * label / panel top edge) and leaving the narrow home quick buttons exposed
 * underneath. While the panel is mounted on phone, lift `#ui-overlay` to the
 * journey-log dim tier (31) — above the left column (12) and the narrow idle shell (30) that hosts the home docks
 * (16) — and show a full-viewport backdrop just below the panel. `:has()`
 * stops matching once the panel leaves the DOM, so the overlay returns to z10.
 * Same approach as the FlowerBlow welcome bubble (panel tier) — kept in this
 * component so shared home v2 stylesheets stay untouched.
 */
export function honestyNarrowLayerCss() {
  return `
    #${HONESTY_BACKDROP_ID} {
      display: none;
    }
    @media (max-width: 479px) {
      body.ft-home-layout-v2.ft-home-v2-phone:has(#honesty-check-in) #ui-overlay {
        z-index: ${Z.JOURNEY_LOG_DIM};
      }
      body.ft-home-layout-v2.ft-home-v2-phone #${HONESTY_BACKDROP_ID} {
        display: block;
        position: fixed;
        inset: 0;
        z-index: ${Z.WITNESS};
        pointer-events: auto;
        background: rgba(44, 31, 20, 0.18);
      }
    }
    @media (min-width: 480px) and (max-width: 899px) {
      body.ft-home-layout-v2.ft-home-v2-tablet:has(#honesty-check-in) #ui-overlay {
        z-index: ${Z.JOURNEY_LOG_DIM};
      }
      body.ft-home-layout-v2.ft-home-v2-tablet #${HONESTY_BACKDROP_ID} {
        display: block;
        position: fixed;
        top: var(--ft-v2-topbar-height, 48px);
        left: 0;
        right: 0;
        bottom: 0;
        z-index: ${Z.WITNESS};
        pointer-events: auto;
        background: rgba(44, 31, 20, 0.18);
      }
      body.ft-home-layout-v2.ft-home-v2-tablet #honesty-check-in {
        max-height: calc(100vh - var(--ft-v2-topbar-height, 48px) - 184px);
        max-height: calc(100dvh - var(--ft-v2-topbar-height, 48px) - 184px);
        overflow-y: auto;
        box-sizing: border-box;
      }
    }
  `;
}

function ensureHonestyNarrowLayerStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(HONESTY_NARROW_LAYER_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = HONESTY_NARROW_LAYER_STYLE_ID;
  style.textContent = honestyNarrowLayerCss();
  document.head.appendChild(style);
}

/**
 * Testie T41 observation: explicit, restrained close (×) for mouse users who
 * would otherwise need Escape or an outside click. Absolutely positioned in
 * the panel's top-right corner (the root is `position:absolute`, so it is the
 * containing block) — out of flow, so the existing layout is unchanged.
 */
export const HONESTY_CLOSE_BUTTON_TESTID = 'honesty-check-in-close';
/**
 * Shared Close label (Close / 关闭 / 閉じる). There is no generic `CLOSE` key;
 * TIP_CLOSE is the existing shared label used by other × close buttons.
 */
export const HONESTY_CLOSE_LABEL_KEY = 'TIP_CLOSE';

const CLOSE_BTN_CSS = [
  'appearance:none',
  '-webkit-appearance:none',
  'position:absolute',
  'top:6px',
  'right:8px',
  'width:28px',
  'height:28px',
  'padding:0',
  'margin:0',
  'display:flex',
  'align-items:center',
  'justify-content:center',
  'font-size:18px',
  'line-height:1',
  'font-weight:400',
  'color:rgba(74,58,40,.62)',
  'background:transparent',
  'border:none',
  'border-radius:999px',
  'cursor:pointer',
  'pointer-events:auto'
].join(';');

const CHOICE_BTN_CSS = [
  'appearance:none',
  '-webkit-appearance:none',
  'width:100%',
  'padding:12px 14px',
  'font-size:14px',
  'line-height:1.4',
  'font-weight:560',
  'color:#3a2a1c',
  `background:${GLASS_FILL_STRONG}`,
  `border:${GLASS_BORDER_STRONG}`,
  'border-radius:14px',
  'cursor:pointer',
  'text-align:center',
  'box-shadow:0 1px 0 rgba(255,255,255,.7) inset',
  'transition:transform 120ms ease,box-shadow 120ms ease'
].join(';');

export class HonestyCheckInUI {
  /**
   * @param {HTMLElement} container
   * @param {object} [handlers]
   * @param {() => void} [handlers.onPromptClick]
   * @param {(minutes: number) => void} [handlers.onDurationSelect]
   * @param {() => void} [handlers.onBreathComplete]
   * @param {() => void} [handlers.onIdleEntryClick] 同日再补登入口
   */
  constructor(container, handlers = {}) {
    this.container = container;
    this.handlers = handlers;
    this.root = null;
    this.backdrop = null;
    this.idleEntryBtn = null;
    this.phase = 'hidden';
    this._breathTimer = null;
    this._breathInterval = null;
    this._unsubscribeLocale = onLocaleChange(() => this._refreshTexts());

    // prompt / 时长三选一：点框外收起（呼吸引导进行中不关）；tip / ? 不算空白（§8 N18）
    this._onDocPointer = (event) => {
      if (this.phase !== 'prompt' && this.phase !== 'duration') return;
      const target = /** @type {Node} */ (event.target);
      if (this.root?.contains(target)) return;
      if (this.idleEntryBtn?.contains(target)) return;
      if (shouldIgnoreOutsideDismissTarget(event.target)) return;
      this.hide();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);
  }

  showPrompt() {
    this.hideIdleEntry();
    this._ensureRoot();
    this.phase = 'prompt';
    this._render();
    this._fadeIn();
  }

  hide() {
    window.clearTimeout(this._breathTimer);
    window.clearInterval(this._breathInterval);
    this._breathTimer = null;
    this._breathInterval = null;
    this.phase = 'hidden';
    if (!this.root) return;
    this.root.style.opacity = '0';
    this.root.style.transform = 'translate(-50%, 12px)';
    window.setTimeout(() => {
      if (this.phase === 'hidden') this._teardown();
    }, 280);
  }

  /** 当日已有完成后的安静再补登入口（非 DORMANT 自动提示）。 */
  showIdleEntry() {
    if (this.phase !== 'hidden') return;
    this._ensureIdleEntry();
    this.idleEntryBtn.hidden = false;
    this.idleEntryBtn.textContent = t('HONESTY_IDLE_ENTRY');
  }

  hideIdleEntry() {
    if (!this.idleEntryBtn) return;
    this.idleEntryBtn.hidden = true;
  }

  showDurationChoices() {
    this.hideIdleEntry();
    this._ensureRoot();
    this.phase = 'duration';
    this._render();
    this._fadeIn();
  }

  /**
   * @param {number} [durationMs]
   */
  startBreathGuide(durationMs = HONESTY_BREATH_MS) {
    this.hideIdleEntry();
    this._ensureRoot();
    this.phase = 'breath';
    this._render();
    this._fadeIn();

    const startedAt = Date.now();
    const totalSec = Math.ceil(durationMs / 1000);
    const countdownEl = this.root?.querySelector('[data-honesty-countdown]');
    const phaseEl = this.root?.querySelector('[data-honesty-breath-phase]');

    window.clearInterval(this._breathInterval);
    this._breathInterval = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const left = Math.max(0, totalSec - Math.floor(elapsed / 1000));
      if (countdownEl) countdownEl.textContent = String(left);
      // ~4s inhale / ~4s exhale within the 10s sync
      if (phaseEl) {
        const inhale = Math.floor(elapsed / 4000) % 2 === 0;
        phaseEl.textContent = t(
          inhale ? 'HONESTY_BREATH_INHALE' : 'HONESTY_BREATH_EXHALE'
        );
        maybeSpeakBreathPhaseCue({
          inhale,
          elapsedMs: elapsed,
          phaseMs: 4000,
          scope: 'honesty'
        });
      }
    }, 200);

    window.clearTimeout(this._breathTimer);
    this._breathTimer = window.setTimeout(() => {
      window.clearInterval(this._breathInterval);
      this.handlers.onBreathComplete?.();
    }, durationMs);
  }

  showThanks() {
    this.hideIdleEntry();
    this._ensureRoot();
    this.phase = 'thanks';
    this._render();
    this._fadeIn();
    window.clearTimeout(this._breathTimer);
    // 时长历史：曾与桥接延迟对齐；现补登结束后立刻让位桥接，此方法仅保留兼容。
    this._breathTimer = window.setTimeout(() => this.hide(), 3200);
  }

  dispose() {
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    this._unsubscribeLocale();
    window.clearTimeout(this._breathTimer);
    window.clearInterval(this._breathInterval);
    this.hideIdleEntry();
    this.idleEntryBtn?.remove();
    this.idleEntryBtn = null;
    this._teardown();
  }

  _ensureIdleEntry() {
    if (this.idleEntryBtn) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'honesty-idle-entry';
    btn.hidden = true;
    const dock = document.getElementById('session-start-dock');
    if (dock) {
      btn.className = 'session-start-dock__honesty-entry';
      dock.insertBefore(btn, dock.firstChild);
    } else {
      btn.style.cssText = [
        'position:absolute',
        'left:50%',
        'bottom:calc(max(16px, env(safe-area-inset-bottom, 0px)) + 120px)',
        'transform:translateX(-50%)',
        'padding:6px 12px',
        'font-size:12px',
        'font-weight:500',
        'color:rgba(74,58,40,.72)',
        'background:transparent',
        'border:none',
        'border-radius:10px',
        'cursor:pointer',
        'text-decoration:underline',
        'text-underline-offset:3px',
        `z-index:${Z.WITNESS}`,
        'pointer-events:auto',
        'max-width:calc(100vw - 48px)',
        'white-space:normal',
        'text-align:center'
      ].join(';');
      this.container.appendChild(btn);
    }
    btn.addEventListener('click', () => this.handlers.onIdleEntryClick?.());
    this.idleEntryBtn = btn;
  }

  _ensureRoot() {
    if (this.root) return;
    ensureHonestyNarrowLayerStyles();
    this._ensureBackdrop();
    this.root = document.createElement('div');
    this.root.id = 'honesty-check-in';
    this.root.style.cssText = PANEL_CSS;
    this.container.appendChild(this.root);
  }

  _ensureBackdrop() {
    if (this.backdrop?.isConnected) return;
    const backdrop = document.createElement('div');
    backdrop.id = HONESTY_BACKDROP_ID;
    backdrop.setAttribute('aria-hidden', 'true');
    this.container.appendChild(backdrop);
    this.backdrop = backdrop;
  }

  _fadeIn() {
    if (!this.root) return;
    this.root.getBoundingClientRect();
    this.root.style.opacity = '1';
    this.root.style.transform = 'translate(-50%, 0)';
  }

  _teardown() {
    this.root?.remove();
    this.root = null;
    this.backdrop?.remove();
    this.backdrop = null;
  }

  _refreshTexts() {
    if (this.idleEntryBtn && !this.idleEntryBtn.hidden) {
      this.idleEntryBtn.textContent = t('HONESTY_IDLE_ENTRY');
    }
    if (!this.root || this.phase === 'hidden') return;
    this._render();
  }

  /**
   * Explicit close: same cleanup path as outside-click / programmatic hide()
   * (clears breath timers, fades out, tears down root + backdrop). Appended
   * last so existing "first button" lookups keep pointing at the prompt /
   * duration choices.
   */
  _appendCloseButton() {
    if (!this.root) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'honesty-check-in__close';
    btn.dataset.testid = HONESTY_CLOSE_BUTTON_TESTID;
    btn.dataset.honestyClose = '1';
    btn.style.cssText = CLOSE_BTN_CSS;
    btn.textContent = '×';
    const label = t(HONESTY_CLOSE_LABEL_KEY);
    btn.setAttribute('aria-label', label);
    btn.addEventListener('click', (event) => {
      event?.stopPropagation?.();
      // Ignore taps while the panel is already fading out after hide().
      if (this.phase === 'hidden') return;
      this.hide();
    });
    this.root.appendChild(btn);
  }

  _render() {
    if (!this.root) return;
    this.root.replaceChildren();

    if (this.phase === 'prompt') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = [
        'width:100%',
        'padding:12px 14px',
        'font-size:15px',
        'line-height:1.55',
        'font-weight:500',
        'color:#3a2a1c',
        'background:transparent',
        'border:none',
        'cursor:pointer',
        'text-align:center'
      ].join(';');
      btn.textContent = t('HONESTY_CHECKIN_PROMPT');
      btn.style.whiteSpace = 'normal';
      btn.addEventListener('click', () => {
        // Ignore taps on the panel while it is fading out after hide().
        if (this.phase !== 'prompt') return;
        this.handlers.onPromptClick?.();
      });
      this.root.appendChild(btn);
      this._appendCloseButton();
      return;
    }

    if (this.phase === 'duration') {
      const feature = document.createElement('div');
      feature.style.cssText =
        'font-size:15px;letter-spacing:.12em;text-transform:uppercase;color:#6b3a2e;text-align:center;margin-bottom:10px;font-weight:700;';
      feature.textContent = t('HONESTY_FEATURE_TITLE');

      const title = document.createElement('div');
      title.className = 'honesty-check-in__title';
      title.style.cssText =
        'font-size:18px;line-height:1.4;color:#2c1f14;margin-bottom:6px;text-align:center;font-weight:700;';
      title.textContent = t('HONESTY_DURATION_TITLE');

      const subtitle = document.createElement('div');
      subtitle.style.cssText =
        'font-size:13px;line-height:1.5;color:rgba(44,31,20,.72);margin-bottom:16px;text-align:center;';
      subtitle.textContent = t('HONESTY_DURATION_SUBTITLE');

      this.root.append(feature, title, subtitle);

      const row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-direction:column;gap:10px;';
      HONESTY_DURATION_OPTIONS.forEach(({ minutes, labelKey }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.style.cssText = CHOICE_BTN_CSS;
        btn.textContent = t(labelKey);
        btn.addEventListener('mousedown', () => {
          btn.style.transform = 'translateY(1px)';
          btn.style.boxShadow =
            '0 1px 0 rgba(255,255,255,.55) inset,0 1px 3px rgba(44,31,20,.1)';
        });
        btn.addEventListener('mouseup', () => {
          btn.style.transform = '';
          btn.style.boxShadow = '';
        });
        btn.addEventListener('mouseleave', () => {
          btn.style.transform = '';
          btn.style.boxShadow = '';
        });
        btn.addEventListener('click', () => {
          // Ignore taps on choices still fading out after hide().
          if (this.phase !== 'duration') return;
          this.handlers.onDurationSelect?.(minutes);
        });
        row.appendChild(btn);
      });
      this.root.appendChild(row);
      this._appendCloseButton();
      return;
    }

    if (this.phase === 'breath') {
      const title = document.createElement('div');
      title.style.cssText =
        'font-size:17px;line-height:1.45;color:#2c1f14;text-align:center;margin-bottom:10px;font-weight:650;';
      title.textContent = t('HONESTY_BREATH_GUIDE');
      resetPracticeAnnouncementCue();
      maybeSpeakPracticeAnnouncement({
        text: t('HONESTY_BREATH_GUIDE'),
        cueId: 'honesty:breath-guide'
      });

      const phaseEl = document.createElement('div');
      phaseEl.dataset.honestyBreathPhase = '1';
      phaseEl.style.cssText =
        'font-size:15px;letter-spacing:.06em;color:#6b4a32;text-align:center;margin-bottom:8px;font-weight:560;';
      phaseEl.textContent = t('HONESTY_BREATH_INHALE');

      const countdown = document.createElement('div');
      countdown.dataset.honestyCountdown = '1';
      countdown.style.cssText =
        'font-size:40px;letter-spacing:.04em;color:#8b2e2e;text-align:center;font-weight:700;text-shadow:0 1px 0 rgba(255,255,255,.55);';
      countdown.textContent = String(Math.ceil(HONESTY_BREATH_MS / 1000));

      this.root.append(title, phaseEl, countdown);
      this._appendCloseButton();
      return;
    }

    if (this.phase === 'thanks') {
      const msg = document.createElement('div');
      msg.style.cssText =
        'font-size:16px;line-height:1.6;color:#2c1f14;text-align:center;font-weight:600;';
      msg.textContent = t('HONESTY_CHECKIN_THANKS');
      maybeSpeakPracticeAnnouncement({
        text: t('HONESTY_CHECKIN_THANKS'),
        cueId: 'honesty:thanks'
      });
      this.root.appendChild(msg);
      this._appendCloseButton();
    }
  }
}
