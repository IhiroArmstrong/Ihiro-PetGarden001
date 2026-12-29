/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle 呼吸练习 UI：入口 → 时长 chip 点选即开 → 呼吸叠层 + 安静离开。
 * 不启 FocusSession；完成反馈文案由 main 经 toast 展示。
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  maybeSpeakBreathPhaseCue,
  maybeSpeakPracticeAnnouncement,
  resetPracticeAnnouncementCue
} from '../core/systemTtsAnnouncements.js';
import {
  MICRO_RITUAL_BREATH_PHASE_MS,
  MICRO_RITUAL_DURATION_OPTIONS_MINUTES,
  MICRO_RITUAL_MS_DEFAULT,
  hasMicroRitualMsOverride,
  isInhalePhase,
  microRitualMinutesToMs,
  normalizeMicroRitualMinutes,
  resolveMicroRitualMs,
  shouldCompleteMicroRitualByWallClock
} from '../core/MicroRitual.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import {
  createFocusCoinsDurationHint,
  readFocusCoinsHintSearch
} from './focusCoinsDurationHint.js';
import { Z } from './zIndexLayers.js';
import {
  createClarityPracticeSession,
  offerClarityBeforePrompt,
  mountClarityAfterInCompletion,
  clarityBreathDoneLabel
} from './clarityMomentsPracticeWiring.js';

const PANEL_CSS = [
  'position:absolute',
  'left:50%',
  'bottom:96px',
  `z-index:${Z.PANEL}`,
  'box-sizing:border-box',
  'width:min(420px,calc(100vw - 48px))',
  'max-width:calc(100vw - 48px)',
  'max-height:calc(100dvh - 48px - 24px - env(safe-area-inset-bottom, 0px))',
  'overflow-y:auto',
  'transform:translate(-50%, 12px)',
  'padding:14px 18px 12px',
  GLASS_BORDER,
  `border-radius:${GLASS_RADIUS}`,
  `background:${GLASS_FILL}`,
  GLASS_BLUR_CSS,
  `box-shadow:${GLASS_SHADOW}`,
  'color:var(--text-primary, #2c1f14)',
  'transition:opacity 240ms ease,transform 240ms ease',
  'opacity:0',
  'pointer-events:auto'
].join(';');

const QUIET_BTN_CSS = [
  'padding:6px 12px',
  'font-size:12px',
  'color:var(--text-secondary, rgba(74,58,40,.78))',
  'background:transparent',
  'border:1px solid var(--color-surface-border, rgba(139,115,85,.28))',
  'border-radius:14px',
  'cursor:pointer'
].join(';');

const CHIP_CSS = [
  'padding:8px 12px',
  'font-size:13px',
  'font-weight:560',
  'color:var(--text-primary, #2c1f14)',
  'background:rgba(255,255,255,.55)',
  'border:1px solid var(--color-surface-border, rgba(139,115,85,.32))',
  'border-radius:16px',
  'cursor:pointer',
  'min-width:2.75rem'
].join(';');

export const MICRO_RITUAL_CLEARANCE_STYLE_ID =
  'micro-ritual-breath-picker-clearance-styles';

/**
 * 768 tablet home v2: the v2 left/right columns (body, z12) paint over
 * #ui-overlay (z10). The 420px breath duration picker / breath phase card
 * (#micro-ritual) is wider than the centre column at tablet widths, so its
 * left and right edges (and the Focus Coins hint line) were covered by the
 * side columns. While the card is mounted on the tablet band, lift
 * #ui-overlay to the panel tier (15), above the side columns (12), the same
 * tier the Messages panel uses. :has() stops matching once the card leaves
 * the DOM, so the overlay returns to z10. Phone and desktop bands are
 * untouched. Kept in this component so shared home v2 stylesheets stay
 * untouched.
 */
export function microRitualBreathPickerClearanceCss() {
  return `
    body.ft-home-layout-v2.ft-home-v2-tablet:has(#micro-ritual) #ui-overlay {
      z-index: ${Z.PANEL};
    }
  `;
}

function ensureMicroRitualClearanceStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(MICRO_RITUAL_CLEARANCE_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = MICRO_RITUAL_CLEARANCE_STYLE_ID;
  style.textContent = microRitualBreathPickerClearanceCss();
  document.head.appendChild(style);
}

export class MicroRitualUI {
  /**
   * @param {HTMLElement} container
   * @param {object} [handlers]
   * @param {() => void} [handlers.onIdleEntryClick]
   * @param {(minutes: number) => void} [handlers.onDurationSelected]
   *   chip 点选后、startBreath 之前（main 可据此开音乐等）
   * @param {(minutes: number) => number | undefined} [handlers.resolveDurationMs]
   *   可选：返回墙钟 ms 覆盖（e2e `?microRitualMs=`）；缺省按分钟换算
   * @param {() => void} [handlers.onBreathStart] 面板已开、呼吸计时开始前
   * @param {() => void} [handlers.onComplete] 墙钟到点（未中途离开）
   * @param {() => void} [handlers.onLeave] 安静退出（不记账）
   */
  constructor(container, handlers = {}) {
    this.container = container;
    this.handlers = handlers;
    /** @type {HTMLButtonElement | null} */
    this.idleEntryBtn = null;
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {'hidden' | 'pick' | 'breath'} */
    this.phase = 'hidden';
    this._breathTimer = null;
    this._breathInterval = null;
    this._durationMs = MICRO_RITUAL_MS_DEFAULT;
    /** @type {number} */
    this._durationMinutes = 1;
    /** @type {number | null} */
    this._startedAt = null;
    this._completionFired = false;
    /** @type {((ev: Event) => void) | null} */
    this._onVisibility = null;
    this._unsubscribeLocale = onLocaleChange(() => this._refreshTexts());
  }

  /** @returns {boolean} */
  isOpen() {
    return this.phase !== 'hidden';
  }

  /** M1 时长板（chip 点选前）是否打开。S11 门闩：与 Sit 互斥。 */
  isDurationPickerOpen() {
    return this.phase === 'pick';
  }

  /** @returns {boolean} */
  isIdleEntryVisible() {
    return Boolean(this.idleEntryBtn && !this.idleEntryBtn.hidden);
  }

  /** 本次练习所选分钟（记账用）。 */
  getDurationMinutes() {
    return this._durationMinutes;
  }

  /** 墙钟已过秒数（夹在 0…时长）；未开仪式 → 0。供 FocusHUD 直播。 */
  getElapsedSeconds() {
    if (this.phase !== 'breath' || this._startedAt == null) return 0;
    const elapsedMs = Date.now() - this._startedAt;
    return Math.min(this._durationMs, Math.max(0, elapsedMs)) / 1000;
  }

  /** 0…1，相对本轮仪式目标时长。 */
  getProgress() {
    if (this.phase !== 'breath') return 0;
    if (!(this._durationMs > 0)) return 0;
    return Math.min(1, this.getElapsedSeconds() / (this._durationMs / 1000));
  }

  showIdleEntry() {
    if (this.phase !== 'hidden') return;
    this._ensureIdleEntry();
    this.idleEntryBtn.hidden = false;
    this.idleEntryBtn.disabled = false;
    this.idleEntryBtn.textContent = t('micro_ritual.button');
  }

  hideIdleEntry() {
    if (!this.idleEntryBtn) return;
    this.idleEntryBtn.hidden = true;
  }

  /** Idle 入口后：展示时长 chip（点选即开）。 */
  openDurationPicker() {
    this.hideIdleEntry();
    this._completionFired = false;
    this._startedAt = null;
    this._clearTimers();
    this._unbindVisibility();
    this._ensureRoot();
    this.phase = 'pick';
    this._render();
    this._fadeIn();
  }

  /**
   * @param {number} [durationMs]
   * @param {{ durationMinutes?: number }} [options]
   */
  startBreath(durationMs = MICRO_RITUAL_MS_DEFAULT, options = {}) {
    if (!options?.clarityBeforeDone && !options?.skipClarityBefore) {
      this.hideIdleEntry();
      this._ensureRoot();
      this.phase = 'clarity-before';
      this.root.replaceChildren();
      this.root.dataset.microRitualPhase = 'clarity-before';
      this._claritySession = createClarityPracticeSession('breathing');
      offerClarityBeforePrompt(this._claritySession, this.root, () => {
        if (this.phase !== 'clarity-before') return;
        this.startBreath(durationMs, { ...options, clarityBeforeDone: true });
      });
      this._fadeIn();
      return;
    }
    this.hideIdleEntry();
    this._completionFired = false;
    this._durationMinutes = normalizeMicroRitualMinutes(
      options.durationMinutes ?? this._durationMinutes
    );
    this._durationMs = Number.isFinite(durationMs)
      ? durationMs
      : microRitualMinutesToMs(this._durationMinutes);
    this._ensureRoot();
    this.phase = 'breath';
    this._render();
    this._fadeIn();
    this.handlers.onBreathStart?.();
    this._runBreathTimer(this._durationMs);
  }

  /**
   * chip 点选：先通知 main，再开练。
   * @param {number} minutes
   * @param {number} [durationMsOverride] e2e `?microRitualMs=` 缩短墙钟
   */
  selectDurationAndStart(minutes, durationMsOverride) {
    const mins = normalizeMicroRitualMinutes(minutes);
    this._durationMinutes = mins;
    this.handlers.onDurationSelected?.(mins);
    const ms = Number.isFinite(durationMsOverride)
      ? durationMsOverride
      : microRitualMinutesToMs(mins);
    this.startBreath(ms, { durationMinutes: mins });
  }

  /** 安静离开：清计时、收面板；由 handler 决定不记账。 */
  leave() {
    if (this.phase === 'hidden') return;
    this._claritySession = null;
    this._unbindVisibility();
    this._clearTimers();
    this._startedAt = null;
    this._completionFired = false;
    this.phase = 'hidden';
    this._teardown();
    this.handlers.onLeave?.();
  }

  hide() {
    this._unbindVisibility();
    this._clearTimers();
    this._startedAt = null;
    this.phase = 'hidden';
    if (!this.root) return;
    this.root.style.opacity = '0';
    this.root.style.transform = 'translate(-50%, 12px)';
    window.setTimeout(() => {
      if (this.phase === 'hidden') this._teardown();
    }, 260);
  }

  dispose() {
    this._unsubscribeLocale();
    this._unbindVisibility();
    this._clearTimers();
    this._startedAt = null;
    this._completionFired = false;
    this.phase = 'hidden';
    this.hideIdleEntry();
    this.idleEntryBtn?.remove();
    this.idleEntryBtn = null;
    this._teardown();
  }

  _ensureIdleEntry() {
    if (this.idleEntryBtn) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'micro-ritual-idle-entry';
    btn.className = 'session-start-dock__micro-ritual-entry';
    btn.hidden = true;
    btn.textContent = t('micro_ritual.button');
    btn.addEventListener('click', () => this.handlers.onIdleEntryClick?.());

    const dock = document.getElementById('session-start-dock');
    if (dock) {
      const honesty = document.getElementById('honesty-idle-entry');
      if (honesty && honesty.parentElement === dock) {
        dock.insertBefore(btn, honesty.nextSibling);
      } else {
        dock.insertBefore(btn, dock.firstChild);
      }
    } else {
      btn.style.cssText = [
        'position:absolute',
        'left:50%',
        'bottom:calc(max(16px, env(safe-area-inset-bottom, 0px)) + 96px)',
        'transform:translateX(-50%)',
        `z-index:${Z.WITNESS}`,
        'pointer-events:auto'
      ].join(';');
      this.container.appendChild(btn);
    }
    this.idleEntryBtn = btn;
  }

  _ensureRoot() {
    if (this.root) return;
    this.root = document.createElement('div');
    ensureMicroRitualClearanceStyles();
    this.root.id = 'micro-ritual';
    this.root.style.cssText = PANEL_CSS;
    this.container.appendChild(this.root);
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
  }

  _clearTimers() {
    window.clearTimeout(this._breathTimer);
    window.clearInterval(this._breathInterval);
    this._breathTimer = null;
    this._breathInterval = null;
  }

  _bindVisibility() {
    this._unbindVisibility();
    this._onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      this._maybeCompleteFromWallClock();
    };
    document.addEventListener('visibilitychange', this._onVisibility);
  }

  _unbindVisibility() {
    if (!this._onVisibility) return;
    document.removeEventListener('visibilitychange', this._onVisibility);
    this._onVisibility = null;
  }

  _maybeCompleteFromWallClock() {
    if (this.phase !== 'breath' || this._completionFired) return;
    if (
      !shouldCompleteMicroRitualByWallClock(
        this._startedAt,
        this._durationMs,
        Date.now()
      )
    ) {
      return;
    }
    this._fireComplete();
  }

  _fireComplete() {
    if (this._completionFired) return;
    this._completionFired = true;
    this._unbindVisibility();
    this._clearTimers();
    this.handlers.onComplete?.();
    if (this._claritySession && this._claritySession.preOutcome !== 'disabled') {
      this._showClarityCompletion();
      return;
    }
    this.phase = 'hidden';
    this.hide();
  }

  _showClarityCompletion() {
    this._ensureRoot();
    this.phase = 'clarity-after';
    this.root.replaceChildren();
    this.root.dataset.microRitualPhase = 'clarity-after';
    this.root.style.opacity = '1';
    this.root.style.transform = 'translate(-50%, 0)';
    mountClarityAfterInCompletion(this._claritySession, this.root);
    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'ft-clarity-breath-done';
    done.dataset.testid = 'clarity-breath-done';
    done.textContent = clarityBreathDoneLabel();
    done.addEventListener('click', () => {
      this.phase = 'hidden';
      this._claritySession = null;
      this.hide();
    });
    this.root.appendChild(done);
  }

  /** @param {number} durationMs */
  _runBreathTimer(durationMs) {
    this._clearTimers();
    this._startedAt = Date.now();
    resetPracticeAnnouncementCue();
    maybeSpeakPracticeAnnouncement({
      text: t('ARRIVAL_BREATH_GUIDE'),
      cueId: 'micro-ritual:guide'
    });
    this._bindVisibility();
    this._breathInterval = window.setInterval(() => {
      if (this._completionFired || this.phase !== 'breath') return;
      const phaseEl = this.root?.querySelector('[data-micro-ritual-breath-phase]');
      if (!phaseEl) return;
      const elapsed = Date.now() - (this._startedAt ?? Date.now());
      const inhale = isInhalePhase(elapsed, MICRO_RITUAL_BREATH_PHASE_MS);
      phaseEl.textContent = t(
        inhale ? 'HONESTY_BREATH_INHALE' : 'HONESTY_BREATH_EXHALE'
      );
      maybeSpeakBreathPhaseCue({
        inhale,
        elapsedMs: elapsed,
        phaseMs: MICRO_RITUAL_BREATH_PHASE_MS,
        scope: 'micro-ritual'
      });
    }, 200);

    this._breathTimer = window.setTimeout(() => {
      this._fireComplete();
    }, durationMs);
  }

  _refreshTexts() {
    if (this.idleEntryBtn && !this.idleEntryBtn.hidden) {
      this.idleEntryBtn.textContent = t('micro_ritual.button');
    }
    if (this.phase === 'pick' || this.phase === 'breath') this._render();
  }

  _render() {
    if (!this.root) return;
    if (this.phase === 'pick') {
      this._renderPicker();
      return;
    }
    if (this.phase !== 'breath') return;
    this.root.replaceChildren();
    this.root.dataset.microRitualPhase = 'breath';

    const title = document.createElement('div');
    title.style.cssText =
      'font-size:15px;line-height:1.5;color:#2c1f14;text-align:center;margin-bottom:6px;font-weight:560;';
    title.textContent = t('ARRIVAL_BREATH_GUIDE');

    const minsLabel = document.createElement('div');
    minsLabel.style.cssText =
      'font-size:12px;color:#8b7355;text-align:center;margin-bottom:10px;';
    minsLabel.dataset.microRitualMinutesLabel = '1';
    minsLabel.textContent = String(t('micro_ritual.duration_label')).replace(
      /\{n\}/g,
      String(this._durationMinutes)
    );

    const phaseEl = document.createElement('div');
    phaseEl.dataset.microRitualBreathPhase = '1';
    phaseEl.style.cssText =
      'font-size:15px;letter-spacing:.06em;color:#6b4a32;text-align:center;font-weight:560;margin-bottom:14px;';
    phaseEl.textContent = t('HONESTY_BREATH_INHALE');

    const leave = document.createElement('button');
    leave.type = 'button';
    leave.style.cssText = `${QUIET_BTN_CSS};display:block;margin:0 auto;`;
    leave.dataset.microRitualLeave = '1';
    leave.textContent = t('micro_ritual.leave');
    leave.addEventListener('click', () => {
      if (this.phase !== 'breath') return;
      this.leave();
    });

    this.root.append(title, minsLabel, phaseEl, leave);
  }

  _renderPicker() {
    if (!this.root) return;
    this.root.replaceChildren();
    this.root.dataset.microRitualPhase = 'pick';

    const title = document.createElement('div');
    title.style.cssText =
      'font-size:15px;line-height:1.5;color:#2c1f14;text-align:center;margin-bottom:12px;font-weight:560;';
    title.textContent = t('micro_ritual.pick_duration');

    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:14px;';

    for (const minutes of MICRO_RITUAL_DURATION_OPTIONS_MINUTES) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.style.cssText = CHIP_CSS;
      chip.dataset.microRitualMinutes = String(minutes);
      chip.textContent = String(t('micro_ritual.minutes_chip')).replace(
        /\{n\}/g,
        String(minutes)
      );
      chip.addEventListener('click', () => {
        // Ignore chips still fading out after hide(), and a second tap on a
        // chip whose picker was already replaced by the breath card.
        if (this.phase !== 'pick') return;
        const fromHandler = this.handlers.resolveDurationMs?.(minutes);
        const fromUrl =
          typeof location !== 'undefined' &&
          hasMicroRitualMsOverride(location.search)
            ? resolveMicroRitualMs(location.search)
            : undefined;
        const override = Number.isFinite(fromHandler)
          ? fromHandler
          : fromUrl;
        this.selectDurationAndStart(minutes, override);
      });
      row.appendChild(chip);
    }

    const leave = document.createElement('button');
    leave.type = 'button';
    leave.style.cssText = `${QUIET_BTN_CSS};display:block;margin:0 auto;`;
    leave.dataset.microRitualLeave = '1';
    leave.textContent = t('micro_ritual.leave');
    leave.addEventListener('click', () => {
      if (this.phase !== 'pick') return;
      this.leave();
    });

    const coinsHint = createFocusCoinsDurationHint({
      search: readFocusCoinsHintSearch()
    });
    const parts = [title, row];
    if (coinsHint) parts.push(coinsHint);
    parts.push(leave);
    this.root.append(...parts);
  }
}
