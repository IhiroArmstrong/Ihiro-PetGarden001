/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus 开表前时长 chip（10/15/25/45）。点选即开表；Leave 取消回 Idle chrome。
 * 与 Breath practice（1/3/5/10/20）档位刻意差异化。
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  FOCUS_DURATION_MODE_OPEN,
  FOCUS_DURATION_OPTIONS_MINUTES,
  normalizeFocusDurationMinutes
} from '../core/focusDuration.js';
import { resolvePrefStateReadModel } from '../core/prefStateResolver.js';
import {
  readPersistedOrientationChoice,
  resolveOrientationDefaultFocusMinutes
} from '../core/orientationHomeDefaults.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import {
  FOCUS_COINS_DURATION_HINT_ID,
  createFocusCoinsDurationHint,
  readFocusCoinsHintSearch
} from './focusCoinsDurationHint.js';
import { VoiceCommandChrome } from './VoiceCommandChrome.js';
import { Z } from './zIndexLayers.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';

const PANEL_CSS = [
  'position:absolute',
  'left:50%',
  'bottom:96px',
  `z-index:${Z.PANEL}`,
  'width:min(420px,calc(100vw - 48px))',
  'transform:translate(-50%, 12px)',
  'opacity:0',
  'transition:opacity .26s ease,transform .26s ease',
  'pointer-events:auto',
  `padding:18px 16px 14px`,
  `border-radius:${GLASS_RADIUS}`,
  `background:${GLASS_FILL}`,
  `border:${GLASS_BORDER}`,
  `box-shadow:${GLASS_SHADOW}`,
  `backdrop-filter:${GLASS_BLUR_CSS}`,
  `-webkit-backdrop-filter:${GLASS_BLUR_CSS}`,
  "font-family:var(--font-family,system-ui,sans-serif)"
].join(';');

const CHIP_CSS = [
  'appearance:none',
  'border:1px solid rgba(139,115,85,.35)',
  'border-radius:999px',
  'padding:10px 14px',
  'min-width:4.5rem',
  'background:rgba(255,252,247,.92)',
  'color:#4a3728',
  'font:560 14px/1.2 var(--font-family,system-ui,sans-serif)',
  'cursor:pointer',
  'box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 2px 6px rgba(44,31,20,.08)'
].join(';');

const QUIET_BTN_CSS = [
  'appearance:none',
  'border:0',
  'background:transparent',
  'color:#8b7355',
  'font:500 13px/1.4 var(--font-family,system-ui,sans-serif)',
  'cursor:pointer',
  'padding:6px 10px'
].join(';');

export const FOCUS_DURATION_SAME_AS_LAST_HINT_ID = 'focus-duration-same-as-last-hint';

const V2_OVERLAY_LIFT_STYLE_ID = 'focus-duration-picker-v2-overlay-lift';

/**
 * Home Layout v2 tablet / desktop: the picker mounts inside `#ui-overlay`
 * (z10), a stacking context below the v2 side columns (`#ft-home-v2-left` /
 * `#ft-home-v2-right`, body, z12). At 768x1024 the 420px card is wider than the
 * centre column, so both rails paint over the card edges and clip its copy.
 * While the picker is in the DOM, lift `#ui-overlay` to the panel tier (15),
 * above the columns (12) and the v2 top bar (14) but below the centre dock /
 * modals (16+). `:has()` stops matching once the picker leaves the DOM, so the
 * overlay returns to z10 by itself. Phone band keeps its current stacking.
 * Same approach as the Messages panel and the flower-blow welcome bubble.
 */
function injectV2OverlayLiftStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(V2_OVERLAY_LIFT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = V2_OVERLAY_LIFT_STYLE_ID;
  style.textContent = `
    body.ft-home-layout-v2.ft-home-v2-tablet:has(#focus-duration-picker) #ui-overlay,
    body.ft-home-layout-v2.ft-home-v2-desktop:has(#focus-duration-picker) #ui-overlay {
      z-index: ${Z.PANEL};
    }
  `;
  document.head.appendChild(style);
}


/**
 * Orientation preselection for the chip highlight.
 * Applies only when the read door says the highlight is still the product
 * default (no stored duration pref, no tired / stable / habitual override)
 * and the incoming preferred value is that same highlight. An injected
 * preferredMinutes that differs from the read model is left alone.
 * Never writes the duration preference.
 *
 * @param {number} preferredMinutes
 * @returns {number}
 */
function applyOrientationDefaultHighlight(preferredMinutes) {
  try {
    const model = resolvePrefStateReadModel();
    if (!model?.highlightUsesProductDefault) return preferredMinutes;
    if (preferredMinutes !== model.highlightFocusMinutes) return preferredMinutes;
    const local =
      typeof localStorage !== 'undefined' ? localStorage : null;
    const session =
      typeof sessionStorage !== 'undefined' ? sessionStorage : null;
    return resolveOrientationDefaultFocusMinutes(
      readPersistedOrientationChoice(local, session),
      preferredMinutes
    );
  } catch {
    return preferredMinutes;
  }
}

/** @type {FocusDurationPickerUI | null} */
let activeFocusDurationPicker = null;

/** Duration picker constructed by main.js (production-safe; window handle is DEV-only). */
export function getActiveFocusDurationPicker() {
  return activeFocusDurationPicker;
}

export class FocusDurationPickerUI {
  /**
   * @param {{
   *   onDurationSelected?: (minutes: number) => void,
   *   onOpenEndedSelected?: () => void,
   *   onVoiceStartFixed?: (minutes: number) => void,
   *   onVoiceStartOpen?: () => void,
   *   onLeave?: () => void,
   *   preferredMinutes?: () => number,
   *   preferredMode?: () => 'fixed' | 'open',
   *   showOpenEnded?: () => boolean,
   *   showSameAsLastHint?: () => boolean
   * }} [handlers]
   */
  constructor(handlers = {}) {
    this.handlers = handlers;
    activeFocusDurationPicker = this;
    /** @type {VoiceCommandChrome | null} */
    this.voiceCommandChrome = null;
    /** @type {'hidden' | 'pick'} */
    this.phase = 'hidden';
    /** @type {HTMLElement | null} */
    this.root = null;
    this._sameAsLastSuppressed = false;
    injectV2OverlayLiftStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this.phase === 'pick') this._render();
    });
  }

  isOpen() {
    return this.phase !== 'hidden';
  }

  open() {
    this._ensureRoot();
    this._sameAsLastSuppressed = false;
    this.phase = 'pick';
    this._render();
    this._fadeIn();
    this._pushEscapeLayer();
  }

  /** Esc during the pick phase leaves quietly, same as the Leave button. */
  _pushEscapeLayer() {
    this._releaseEscapeLayer();
    ensureOverlayEscapeListener();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'focus-duration-picker',
      dismiss: () => this.leave()
    });
  }

  _releaseEscapeLayer() {
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
  }

  /** 安静离开：不写偏好、不开表。 */
  leave() {
    if (this.phase === 'hidden') return;
    this._releaseEscapeLayer();
    this.phase = 'hidden';
    this._teardown();
    this.handlers.onLeave?.();
  }

  hide() {
    if (this.phase === 'hidden') return;
    this._releaseEscapeLayer();
    this.phase = 'hidden';
    if (!this.root) return;
    this.root.style.opacity = '0';
    this.root.style.transform = 'translate(-50%, 12px)';
    window.setTimeout(() => {
      if (this.phase === 'hidden') this._teardown();
    }, 260);
  }

  dispose() {
    this._releaseEscapeLayer();
    this._unsubLocale?.();
    this.voiceCommandChrome?.destroy();
    this.voiceCommandChrome = null;
    this._teardown();
  }

  /**
   * @param {number} minutes
   */
  selectDuration(minutes) {
    // hide() leaves the chips mounted for the 260ms fade-out; a click landing
    // then must not start a session the caller already dismissed. Once the
    // picker has torn down (root === null) there is no fade-out chip left, so
    // programmatic selectDuration / selectOpenEnded stay callable.
    if (this.phase !== 'pick' && this.root) return;
    const mins = normalizeFocusDurationMinutes(minutes);
    this._releaseEscapeLayer();
    this.phase = 'hidden';
    this._teardown();
    this.handlers.onDurationSelected?.(mins);
  }

  selectOpenEnded() {
    if (this.phase !== 'pick' && this.root) return;
    this._releaseEscapeLayer();
    this.phase = 'hidden';
    this._teardown();
    this.handlers.onOpenEndedSelected?.();
  }

  _ensureRoot() {
    if (this.root) return;
    const overlay = document.getElementById('ui-overlay') || document.body;
    const root = document.createElement('div');
    root.id = 'focus-duration-picker';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.style.cssText = PANEL_CSS;
    overlay.appendChild(root);
    this.root = root;
  }

  _fadeIn() {
    if (!this.root) return;
    requestAnimationFrame(() => {
      if (!this.root || this.phase !== 'pick') return;
      this.root.style.opacity = '1';
      this.root.style.transform = 'translate(-50%, 0)';
    });
  }

  _teardown() {
    this.voiceCommandChrome?.destroy();
    this.voiceCommandChrome = null;
    this.root?.remove();
    this.root = null;
  }

  _render() {
    if (!this.root) return;
    this.root.replaceChildren();
    this.root.dataset.focusDurationPhase = 'pick';
    this.root.setAttribute('aria-labelledby', 'focus-duration-picker-title');
    const coinsHint = createFocusCoinsDurationHint({
      search: readFocusCoinsHintSearch()
    });
    this.root.setAttribute(
      'aria-describedby',
      coinsHint
        ? `focus-duration-floor-hint ${FOCUS_COINS_DURATION_HINT_ID}`
        : 'focus-duration-floor-hint'
    );

    const titleBlock = document.createElement('div');
    titleBlock.style.cssText = 'margin-bottom:6px;';

    const titleRow = document.createElement('div');
    titleRow.style.cssText =
      'display:flex;align-items:flex-start;justify-content:center;gap:10px;';

    const title = document.createElement('div');
    title.id = 'focus-duration-picker-title';
    title.style.cssText =
      'font-size:15px;line-height:1.5;color:#2c1f14;text-align:center;font-weight:560;flex:1 1 auto;';
    title.textContent = t('focus_duration.pick');
    titleRow.append(title);

    const voiceAskSlot = document.createElement('div');
    voiceAskSlot.dataset.testid = 'voice-command-ask-slot';
    titleBlock.append(titleRow, voiceAskSlot);

    this.voiceCommandChrome?.destroy();
    this.voiceCommandChrome = new VoiceCommandChrome({
      mountParent: titleRow,
      askMountParent: voiceAskSlot,
      showOpenEnded: () => this.handlers.showOpenEnded?.() === true,
      onOutcome: (outcome) => {
        if (outcome.kind === 'start_fixed' && typeof outcome.minutes === 'number') {
          this.handlers.onVoiceStartFixed?.(outcome.minutes);
          return;
        }
        if (outcome.kind === 'start_open') {
          this.handlers.onVoiceStartOpen?.();
        }
      }
    });

    const hint = document.createElement('p');
    hint.id = 'focus-duration-floor-hint';
    hint.className = 'focus-duration-picker__hint';
    hint.dataset.focusDurationHint = '1';
    hint.style.cssText =
      'margin:0 0 12px;font-size:12px;line-height:1.45;color:#6b5a4a;text-align:center;font-weight:450;';
    hint.textContent = t('focus_duration.hint');

    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;margin-bottom:14px;';

    const preferred = applyOrientationDefaultHighlight(
      normalizeFocusDurationMinutes(
        this.handlers.preferredMinutes?.() ?? 25
      )
    );
    const preferredMode = this.handlers.preferredMode?.() ?? 'fixed';
    const showOpenEnded = this.handlers.showOpenEnded?.() === true;
    const showSameAsLast =
      !this._sameAsLastSuppressed && this.handlers.showSameAsLastHint?.() === true;

    if (showSameAsLast) {
      const sameAsLast = document.createElement('span');
      sameAsLast.id = FOCUS_DURATION_SAME_AS_LAST_HINT_ID;
      sameAsLast.className = 'focus-duration-picker__same-as-last';
      sameAsLast.dataset.focusDurationSameAsLast = '1';
      sameAsLast.style.cssText =
        'flex:0 1 100%;font-size:11px;line-height:1.4;color:#8a7a6a;text-align:center;font-weight:450;margin:0 0 2px;';
      sameAsLast.textContent = t('FOCUS_DURATION_SAME_AS_LAST');
      row.appendChild(sameAsLast);
    }

    for (const minutes of FOCUS_DURATION_OPTIONS_MINUTES) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.style.cssText = CHIP_CSS;
      chip.dataset.focusDurationMinutes = String(minutes);
      if (preferredMode !== FOCUS_DURATION_MODE_OPEN && minutes === preferred) {
        chip.dataset.focusDurationPreferred = '1';
        chip.style.borderColor = 'rgba(107,58,46,.55)';
        chip.style.fontWeight = '650';
      }
      chip.textContent = String(t('focus_duration.minutes_chip')).replace(
        /\{n\}/g,
        String(minutes)
      );
      chip.addEventListener('click', () => {
        if (
          preferredMode !== FOCUS_DURATION_MODE_OPEN &&
          minutes !== preferred
        ) {
          this._sameAsLastSuppressed = true;
        }
        this.selectDuration(minutes);
      });
      row.appendChild(chip);
    }

    if (showOpenEnded) {
      const openChip = document.createElement('button');
      openChip.type = 'button';
      openChip.style.cssText = CHIP_CSS;
      openChip.dataset.focusDurationMode = FOCUS_DURATION_MODE_OPEN;
      if (preferredMode === FOCUS_DURATION_MODE_OPEN) {
        openChip.dataset.focusDurationPreferred = '1';
        openChip.style.borderColor = 'rgba(107,58,46,.55)';
        openChip.style.fontWeight = '650';
      }
      openChip.textContent = t('focus_duration.open_chip');
      openChip.addEventListener('click', () => {
        if (preferredMode !== FOCUS_DURATION_MODE_OPEN) {
          this._sameAsLastSuppressed = true;
        }
        this.selectOpenEnded();
      });
      row.appendChild(openChip);
    }

    const leave = document.createElement('button');
    leave.type = 'button';
    leave.style.cssText = `${QUIET_BTN_CSS};display:block;margin:0 auto;`;
    leave.dataset.focusDurationLeave = '1';
    leave.textContent = t('focus_duration.leave');
    leave.addEventListener('click', () => this.leave());

    const parts = [titleBlock, hint, row];
    if (coinsHint) parts.push(coinsHint);
    parts.push(leave);
    this.root.append(...parts);
  }
}
