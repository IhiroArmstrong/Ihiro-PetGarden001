/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { focusLevelToHaloVars } from './focusHudHalo.js';
import { sharedSittingProgressPercent } from './sharedSittingProgress.js';
import {
  resolveFocusHudLiveView,
  sittingBarLiveMinutes,
  shouldHideSittingPictureDigits,
  shouldShowFocusLevelPercent
} from './focusHudLive.js';
import { FOCUS_SESSION_DEFAULT_MINUTES } from '../utils/Constants.js';
import { syncFocusHudTimerHeartbeat } from './focusHudTimerHeartbeat.js';
import {
  PRACTICE_STREAK_RING_TOTAL
} from '../core/PracticeDaysStore.js';
import {
  ProgressBar,
  PROGRESS_BAR_TAG
} from '../../ui-kit/components/progress-bar.js';
import {
  StreakMeter,
  STREAK_METER_TAG
} from '../../ui-kit/components/streak-meter.js';

export { focusLevelToHaloVars };
export {
  resolveFocusHudLiveView,
  sittingBarLiveMinutes,
  shouldHideSittingPictureDigits
} from './focusHudLive.js';

if (!customElements.get(PROGRESS_BAR_TAG)) {
  customElements.define(PROGRESS_BAR_TAG, ProgressBar);
}
if (!customElements.get(STREAK_METER_TAG)) {
  customElements.define(STREAK_METER_TAG, StreakMeter);
}

/**
 * Soft chrome HUD: gold ring + shared-sitting bar + soft 7-dot practice ring.
 * Idle digits muted until hover. Official Focusing hides ticking digits (T45).
 * Keeps #hud-state / #hud-time / #hud-level in the DOM for e2e / elapsed.
 */
export class FocusHUD {
  constructor(rootElement) {
    this.root = rootElement;
    this._ensureElements();
    onLocaleChange(() => this._ensureElements());
  }

  _ensureElements() {
    if (!this.root) return;
    this.root.innerHTML = `
      <div class="ft-hud" tabindex="0" aria-label="${t('HUD_ARIA_LABEL')}">
        <div class="ft-hud__row">
          <div class="ft-hud__gauge" aria-hidden="true">
            <div class="ft-hud__ring-track"></div>
            <div class="ft-hud__ring"></div>
            <div class="ft-hud__core"></div>
          </div>
          <div class="ft-hud__meta">
            <span id="hud-state" class="ft-hud__state">${t('STATE_IDLE')}</span>
            <span id="hud-time" class="ft-hud__time">00:00</span>
            <span id="hud-session-target" class="ft-hud__session-target" hidden></span>
          </div>
          <${STREAK_METER_TAG}
            class="ft-hud__streak"
            mode="calm"
            total="${PRACTICE_STREAK_RING_TOTAL}"
            filled="0"
            label="${t('HUD_STREAK_HOVER')}"
          ></${STREAK_METER_TAG}>
        </div>
        <${PROGRESS_BAR_TAG}
          class="ft-hud__bar"
          mode="daily"
          value="0"
          label="${t('HUD_PROGRESS_SHARED_SITTING')}"
        ></${PROGRESS_BAR_TAG}>
        <div class="ft-hud__detail" role="status">
          <span class="ft-hud__detail-line">
            ${t('HUD_LABEL_LEVEL')}: <span id="hud-level">0%</span>
          </span>
        </div>
      </div>
    `;
    this.wrapEl = this.root.querySelector('.ft-hud');
    this.ringEl = this.root.querySelector('.ft-hud__ring');
    this.coreEl = this.root.querySelector('.ft-hud__core');
    this.barEl = this.root.querySelector(PROGRESS_BAR_TAG);
    this.streakEl = this.root.querySelector(STREAK_METER_TAG);
    this.stateEl = this.root.querySelector('#hud-state');
    this.levelEl = this.root.querySelector('#hud-level');
    this.timeEl = this.root.querySelector('#hud-time');
    this.targetEl = this.root.querySelector('#hud-session-target');
  }

  _formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  _stateLabel(state) {
    const labelKeys = {
      IDLE: 'STATE_IDLE',
      FOCUSING: 'STATE_FOCUSING',
      CELEBRATE: 'STATE_CELEBRATE',
      DORMANT: 'STATE_DORMANT'
    };
    return labelKeys[state] ? t(labelKeys[state]) : state;
  }

  /**
   * @param {import('../core/FocusSession.js').FocusSession} focusSession
   * @param {import('../core/StateManager.js').StateManager} stateManager
   * @param {{
   *   todayCompletedMinutes?: number,
   *   softTargetMinutes?: number,
   *   practiceRingFilled?: number,
   *   practiceRingTotal?: number,
   *   liveElapsedSeconds?: number | null,
   *   treatAsFocusing?: boolean,
   *   focusLevelOverride?: number | null,
   *   sessionTargetMinutes?: number | null,
   *   sessionOpenEnded?: boolean
   * }} [opts]
   */
  render(focusSession, stateManager, opts = {}) {
    if (!this.root || !this.stateEl) return;

    const live = resolveFocusHudLiveView({
      state: stateManager.state,
      sessionElapsedSeconds: focusSession.getElapsedSeconds(),
      sessionFocusLevel: focusSession.getFocusLevel(),
      liveElapsedSeconds: opts.liveElapsedSeconds,
      treatAsFocusing: opts.treatAsFocusing,
      focusLevelOverride: opts.focusLevelOverride
    });
    const vars = focusLevelToHaloVars(live.level);
    const softTarget =
      opts.softTargetMinutes ?? FOCUS_SESSION_DEFAULT_MINUTES;
    const barValue = sharedSittingProgressPercent({
      completedMinutes: opts.todayCompletedMinutes ?? 0,
      liveSessionMinutes: sittingBarLiveMinutes({
        liveSessionMinutes: live.liveSessionMinutes,
        countLiveSessionMinutes: opts.countLiveSessionMinutes
      }),
      softTargetMinutes: softTarget
    });
    const ringTotal = opts.practiceRingTotal ?? PRACTICE_STREAK_RING_TOTAL;
    const ringFilled = Math.min(
      ringTotal,
      Math.max(0, opts.practiceRingFilled ?? 0)
    );

    const overlayHud =
      opts.treatAsFocusing === true && opts.liveClockOverlay !== false;
    const hideDigits = shouldHideSittingPictureDigits({
      focusing: live.focusing,
      overlayHud
    });
    this.levelEl.textContent = `${Math.round(live.level * 100)}%`;
    this.levelEl.setAttribute('aria-hidden', hideDigits ? 'true' : 'false');
    const detail = this.root.querySelector('.ft-hud__detail');
    if (detail) {
      detail.hidden = !shouldShowFocusLevelPercent({
        focusing: live.focusing,
        openEnded: opts.sessionOpenEnded === true,
        overlayHud
      });
    }
    this.timeEl.textContent = this._formatTime(live.elapsedSeconds);
    this.timeEl.setAttribute('aria-hidden', hideDigits ? 'true' : 'false');
    this.stateEl.textContent = this._stateLabel(live.displayState);
    this._renderSessionTarget(
      live.focusing,
      opts.sessionTargetMinutes,
      opts.sessionOpenEnded === true,
      hideDigits
    );

    if (this.wrapEl) {
      this.wrapEl.dataset.focusing = live.focusing ? '1' : '0';
      this.wrapEl.dataset.sittingPicture = hideDigits ? '1' : '0';
      this.wrapEl.style.setProperty('--ft-hud-fill', String(vars.fill));
    }
    if (this.ringEl) {
      this.ringEl.style.setProperty('--ft-hud-fill', String(vars.fill));
      this.ringEl.style.opacity = String(vars.ringOpacity);
    }
    if (this.coreEl) {
      this.coreEl.style.opacity = String(vars.coreOpacity);
      this.coreEl.style.setProperty('--ft-hud-fill', String(vars.fill));
    }
    if (this.barEl) {
      this.barEl.setAttribute('mode', live.focusing ? 'quest' : 'daily');
      this.barEl.setAttribute('value', String(barValue));
      this.barEl.setAttribute('label', t('HUD_PROGRESS_SHARED_SITTING'));
    }
    // Wall-clock fallback: keep #hud-time moving while Focusing even if rAF stalls.
    // Official Focusing only (overlay micro-ritual / inquiry clocks stay rAF-driven).
    syncFocusHudTimerHeartbeat({
      focusing:
        stateManager.state === 'FOCUSING' &&
        focusSession.isRunning === true &&
        opts.treatAsFocusing !== true,
      root: this.root,
      getState: () => stateManager.state,
      getElapsedSeconds: () => focusSession.getElapsedSeconds(),
      isPaused: () => focusSession.isPaused?.() === true,
      isRunning: () => focusSession.isRunning === true
    });

    if (this.streakEl) {
      this.streakEl.setAttribute('total', String(ringTotal));
      this.streakEl.setAttribute('filled', String(ringFilled));
      this.streakEl.setAttribute('label', t('HUD_STREAK_HOVER'));
    }
    if (typeof document !== 'undefined') {
      document.dispatchEvent(
        new CustomEvent('focus-tiger:focus-hud-rendered', {
          detail: {
            state: stateManager.state,
            sessionElapsedSeconds: focusSession.getElapsedSeconds(),
            sessionFocusLevel: focusSession.getFocusLevel(),
            liveElapsedSeconds: opts.liveElapsedSeconds,
            treatAsFocusing: opts.treatAsFocusing,
            focusLevelOverride: opts.focusLevelOverride,
            countLiveSessionMinutes: opts.countLiveSessionMinutes
          }
        })
      );
    }
  }

  /**
   * Option A: whisper target under elapsed (Focusing / micro-ritual only).
   * @param {boolean} focusing
   * @param {number | null | undefined} minutes
   */
  _renderSessionTarget(focusing, minutes, openEnded = false, hideDigits = false) {
    if (!this.targetEl) return;
    this.targetEl.setAttribute('aria-hidden', hideDigits ? 'true' : 'false');
    if (!focusing) {
      this.targetEl.hidden = true;
      this.targetEl.textContent = '';
      return;
    }
    if (openEnded) {
      this.targetEl.hidden = false;
      this.targetEl.textContent = t('focus_duration.open_hud');
      return;
    }
    const n = Number(minutes);
    const show = Number.isFinite(n) && n > 0;
    if (!show) {
      this.targetEl.hidden = true;
      this.targetEl.textContent = '';
      return;
    }
    this.targetEl.hidden = false;
    this.targetEl.textContent = String(t('focus_duration.minutes_chip')).replace(
      /\{n\}/g,
      String(Math.round(n))
    );
  }
}
