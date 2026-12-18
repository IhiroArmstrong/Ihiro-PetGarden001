/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Sitting-shell HUD for custom ritual (same dock as RitualFlow / MicroRitual).
 * CSS inlined so this file does not import src/ui (core→ui gate).
 * Occupancy: `OVERLAY_SOURCES.CUSTOM_RITUAL` / snapshot `customRitualOpen`.
 */

import { t, onLocaleChange } from '../../locales/i18n.js';

const PANEL_CSS = [
  'position:absolute',
  'left:50%',
  'bottom:96px',
  'width:min(420px,calc(100vw - 48px))',
  'transform:translate(-50%, 0)',
  'padding:14px 18px 12px',
  'border:1px solid rgba(139,115,85,.28)',
  'border-radius:18px',
  'background:rgba(255,248,238,.82)',
  'backdrop-filter:blur(16px)',
  'box-shadow:0 8px 28px rgba(80,56,28,.12)',
  'color:var(--text-primary, #2c1f14)',
  'pointer-events:auto',
  'z-index:var(--z-glass-card)'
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

const PRIMARY_BTN_CSS = [
  'padding:8px 14px',
  'font-size:13px',
  'font-weight:560',
  'color:var(--text-primary, #2c1f14)',
  'background:rgba(255,255,255,.55)',
  'border:1px solid var(--color-surface-border, rgba(139,115,85,.32))',
  'border-radius:16px',
  'cursor:pointer'
].join(';');

export class CustomRitualPlaybackHud {
  /**
   * @param {HTMLElement} container
   * @param {object} [handlers]
   * @param {() => void} [handlers.onLeave]
   * @param {() => void} [handlers.onContinuePrompt]
   */
  constructor(container, handlers = {}) {
    this.container = container;
    this.handlers = handlers;
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {object | null} */
    this._view = null;
    this._disposed = false;
    this._unsubscribeLocale = onLocaleChange(() => {
      if (this._view) this.show(this._view);
    });
  }

  isOpen() {
    return Boolean(this.root);
  }

  /**
   * @param {object} view
   */
  show(view) {
    if (this._disposed) return;
    if (!view || typeof view !== 'object') return;
    this._view = view;
    if (view?.completed || view?.leftEarly) {
      this.hide();
      return;
    }
    this._ensureRoot();
    if (!this.root) return;
    this.root.hidden = false;
    this.titleEl.textContent = view.title || t('CUSTOM_RITUALS_PANEL_TITLE');
    this.stepEl.textContent = this._stepLabel(view);
    this.bodyEl.textContent = this._bodyText(view);
    this.continueBtn.hidden = view.kind !== 'prompt';
    this.leaveBtn.textContent = t('CUSTOM_RITUALS_PLAYBACK_LEAVE');
    this.continueBtn.textContent = t('CUSTOM_RITUALS_PLAYBACK_CONTINUE');
  }

  hide() {
    this._view = null;
    this.root?.remove();
    this.root = null;
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    const unsubscribe = this._unsubscribeLocale;
    this._unsubscribeLocale = null;
    if (typeof unsubscribe === 'function') unsubscribe();
    this.hide();
  }

  _ensureRoot() {
    if (this.root) return;
    if (!this.container) return;
    this.root = document.createElement('div');
    this.root.id = 'custom-ritual-playback';
    this.root.dataset.testid = 'custom-ritual-playback';
    this.root.style.cssText = PANEL_CSS;

    this.titleEl = document.createElement('p');
    this.titleEl.style.cssText =
      'margin:0 0 6px;font-size:15px;font-weight:600;text-align:center';

    this.stepEl = document.createElement('p');
    this.stepEl.dataset.testid = 'custom-ritual-playback-step';
    this.stepEl.style.cssText =
      'margin:0 0 8px;font-size:12px;text-align:center;opacity:.78';

    this.bodyEl = document.createElement('p');
    this.bodyEl.dataset.testid = 'custom-ritual-playback-body';
    this.bodyEl.style.cssText =
      'margin:0 0 12px;font-size:14px;line-height:1.45;text-align:center';

    this.continueBtn = document.createElement('button');
    this.continueBtn.type = 'button';
    this.continueBtn.style.cssText = PRIMARY_BTN_CSS;
    this.continueBtn.dataset.testid = 'custom-ritual-playback-continue';
    this.continueBtn.addEventListener('click', () => {
      try {
        this.handlers.onContinuePrompt?.();
      } catch {
        /* a failing handler must not break the HUD click path */
      }
    });

    this.leaveBtn = document.createElement('button');
    this.leaveBtn.type = 'button';
    this.leaveBtn.style.cssText = QUIET_BTN_CSS;
    this.leaveBtn.dataset.testid = 'custom-ritual-playback-leave';
    this.leaveBtn.addEventListener('click', () => {
      try {
        this.handlers.onLeave?.();
      } catch {
        /* a failing handler must not break the HUD click path */
      }
    });

    const actions = document.createElement('div');
    actions.style.cssText =
      'display:flex;gap:8px;justify-content:center;flex-wrap:wrap';
    actions.append(this.continueBtn, this.leaveBtn);

    this.root.append(this.titleEl, this.stepEl, this.bodyEl, actions);
    this.container.appendChild(this.root);
  }

  /**
   * @param {object} view
   */
  _stepLabel(view) {
    const n = (view.stepIndex ?? 0) + 1;
    const total = view.stepCount ?? 0;
    const kindKey =
      view.kind === 'breath'
        ? 'CUSTOM_RITUALS_STEP_KIND_BREATH'
        : view.kind === 'silence'
          ? 'CUSTOM_RITUALS_STEP_KIND_SILENCE'
          : view.kind === 'bell'
            ? 'CUSTOM_RITUALS_STEP_KIND_BELL'
            : view.kind === 'prompt'
              ? 'CUSTOM_RITUALS_STEP_KIND_PROMPT'
              : '';
    const kind = kindKey ? t(kindKey) : '';
    return t('CUSTOM_RITUALS_PLAYBACK_STEP_INDEX')
      .replace('{n}', String(n))
      .replace('{total}', String(total))
      .replace('{kind}', kind);
  }

  /**
   * @param {object} view
   */
  _bodyText(view) {
    if (view.kind === 'prompt') return view.promptText || '';
    if (view.kind === 'breath') {
      const phaseKey =
        view.breathPhase === 'hold'
          ? 'CUSTOM_RITUALS_PLAYBACK_PHASE_HOLD'
          : view.breathPhase === 'exhale'
            ? 'CUSTOM_RITUALS_PLAYBACK_PHASE_EXHALE'
            : view.breathPhase === 'wait'
              ? 'CUSTOM_RITUALS_PLAYBACK_PHASE_WAIT'
              : 'CUSTOM_RITUALS_PLAYBACK_PHASE_INHALE';
      return t(phaseKey)
        .replace('{round}', String(view.breathRound || 1))
        .replace('{rounds}', String(view.breathRounds || 1))
        .replace('{sec}', String(Math.ceil(view.remainingSec || 0)));
    }
    if (view.kind === 'silence') {
      return t('CUSTOM_RITUALS_PLAYBACK_SILENCE').replace(
        '{sec}',
        String(Math.ceil(view.remainingSec || 0))
      );
    }
    return '';
  }
}
