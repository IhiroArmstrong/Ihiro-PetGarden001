/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T70 开桌时间设置 · 独立面板，不写入也不混用 work-end-preference。
 *
 * 偏好形状：`{ hour, minute }` 或 `null`（见 `deskStartPreference.js`）；
 * 勾选开→写入 `{ hour, minute }`；取消勾选→`setDeskStartPreference(null)` 清除。
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  getDeskStartPreference,
  setDeskStartPreference,
  DESK_START_DAILY_BLURB_KEY,
  DESK_START_ENABLE_LABEL_KEY,
  DESK_START_PANEL_TITLE_KEY
} from '../core/deskStartPreference.js';
import { wideSecondaryDockCss } from '../core/wideSecondaryDockCss.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';
import {
  installPreferencePanelDockListener,
  onPreferencePanelOpen,
  syncPreferencePanelDock
} from './preferencePanelWideDock.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';

const SUN_CLOCK_ICON = `<svg class="desk-start-pref__icon-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm.75 3.5h-1.5v5.25l4.25 2.55.75-1.23-3.5-2.1V7.5z"/></svg>`;

const DEFAULT_TIME = { hour: 9, minute: 0 };
const FADE_MS = 260;
const SAVED_FLASH_MS = 2200;
const STYLE_ID = 'desk-start-preference-styles';

/**
 * @param {{ hour: number, minute: number }} pref
 * @returns {string}
 */
function toTimeInputValue(pref) {
  const h = String(pref.hour).padStart(2, '0');
  const m = String(pref.minute).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * @param {string} value
 * @returns {{ hour: number, minute: number } | null}
 */
function parseTimeInputValue(value) {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(value || '').trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return { hour, minute };
}

export class DeskStartPreferenceUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onPreferenceChange]
   * @param {() => void} [handlers.onClose]
   * @param {() => void} [handlers.onOpen]
   * @param {() => Date} [handlers.now]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._expanded = false;
    this._visible = true;
    this._syncingTimeValue = false;

    this.root = document.createElement('div');
    this.root.id = 'desk-start-preference';
    this.root.className = 'desk-start-pref desk-start-pref--stacked';
    this.root.hidden = false;

    this.toggleBtn = document.createElement('button');
    this.toggleBtn.type = 'button';
    this.toggleBtn.id = 'desk-start-preference-toggle';
    this.toggleBtn.className = 'desk-start-pref__toggle';
    this.toggleBtn.innerHTML = SUN_CLOCK_ICON;
    this.toggleBtn.setAttribute('aria-expanded', 'false');
    this.toggleBtn.setAttribute('aria-controls', 'desk-start-preference-panel');
    this.toggleBtn.addEventListener('click', () => {
      this._expanded = !this._expanded;
      if (this._expanded) onPreferencePanelOpen(this.panel, 'desk-start-preference');
      this._render();
      if (this._expanded) this.handlers.onOpen?.();
      else this.handlers.onClose?.();
    });

    this.panel = createGlassCard({
      id: 'desk-start-preference-panel',
      className: 'desk-start-pref__panel',
      deck: true
    });
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-labelledby', 'desk-start-preference-title');

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'desk-start-preference-title';
    this.titleEl.className = 'desk-start-pref__title';
    this.titleEl.setAttribute('data-ft-glass-drag-chrome', '1');

    this.enableRow = document.createElement('label');
    this.enableRow.className = 'desk-start-pref__enable';
    this.enableInput = document.createElement('input');
    this.enableInput.type = 'checkbox';
    this.enableInput.id = 'desk-start-preference-enabled';
    this.enableLabelText = document.createElement('span');
    this.enableRow.append(this.enableInput, this.enableLabelText);
    this.enableInput.addEventListener('change', () => this._onEnableChange());

    this.timeRow = document.createElement('div');
    this.timeRow.className = 'desk-start-pref__time';
    this.timeLabelText = document.createElement('span');
    this.timeLabelText.className = 'desk-start-pref__time-label';

    this.timeControls = document.createElement('div');
    this.timeControls.className = 'desk-start-pref__time-controls';

    this.timeInput = document.createElement('input');
    this.timeInput.type = 'time';
    this.timeInput.id = 'desk-start-preference-time';
    this.timeInput.step = '60';
    this.timeInput.addEventListener('change', () => {
      if (this._syncingTimeValue) return;
      this._commitTime({ flash: false });
    });
    this.timeInput.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      this._commitTime({ flash: true });
    });

    this.confirmBtn = document.createElement('button');
    this.confirmBtn.type = 'button';
    this.confirmBtn.id = 'desk-start-preference-confirm';
    this.confirmBtn.className = 'desk-start-pref__confirm';
    this.confirmBtn.textContent = '→';
    this.confirmBtn.addEventListener('click', () => {
      this._commitTime({ flash: true });
    });

    this.timeControls.append(this.timeInput, this.confirmBtn);

    this.confirmHintEl = document.createElement('p');
    this.confirmHintEl.id = 'desk-start-preference-confirm-hint';
    this.confirmHintEl.className = 'desk-start-pref__confirm-hint';

    this.savedBriefEl = document.createElement('p');
    this.savedBriefEl.id = 'desk-start-preference-saved';
    this.savedBriefEl.className = 'desk-start-pref__saved';
    this.savedBriefEl.setAttribute('role', 'status');
    this.savedBriefEl.setAttribute('aria-live', 'polite');
    this.savedBriefEl.hidden = true;

    this.timeRow.append(
      this.timeLabelText,
      this.timeControls,
      this.confirmHintEl,
      this.savedBriefEl
    );
    this._savedFlashUntil = 0;
    this._savedFlashTimer = null;

    this.blurbEl = document.createElement('p');
    this.blurbEl.id = 'desk-start-preference-daily-blurb';
    this.blurbEl.className = 'desk-start-pref__blurb';

    this.panel.append(
      this.titleEl,
      this.enableRow,
      this.timeRow,
      this.blurbEl
    );

    this.root.append(this.toggleBtn);
    mountRoot.appendChild(this.root);
    const doc = mountRoot.ownerDocument || document;
    (doc.body || mountRoot).appendChild(this.panel);

    this._onDocPointer = (event) => {
      if (!this._expanded) return;
      const target = /** @type {Node} */ (event.target);
      if (this.root.contains(target) || this.panel.contains(target)) return;
      if (shouldIgnoreOutsideDismissTarget(event.target)) return;
      this._expanded = false;
      this._render();
      this.handlers.onClose?.();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);
    this.panel.addEventListener('ft-pref-embed-close', () => this.closePanel());

    this._offDockResize = installPreferencePanelDockListener(this.panel, () =>
      syncPreferencePanelDock(this.panel)
    );
    this._unsubLocale = onLocaleChange(() => this._render());
    this._injectStyles();
    syncPreferencePanelDock(this.panel);
    this._render();
  }

  isPanelOpen() {
    return this._expanded && !this.panel.hidden;
  }

  openPanel() {
    if (!this._visible) this.setVisible(true);
    const wasOpen = this._expanded;
    this._expanded = true;
    onPreferencePanelOpen(this.panel, 'desk-start-preference');
    this._render();
    if (!wasOpen) this.handlers.onOpen?.();
  }

  setVisible(visible) {
    const next = visible === true;
    if (this._visible === next) return;
    this._visible = next;
    if (!next) this._expanded = false;
    this._render();
  }

  refresh() {
    this._render();
  }

  closePanel() {
    if (!this._expanded) return;
    this._expanded = false;
    this._render();
    this.handlers.onClose?.();
  }

  dispose() {
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    this._offDockResize?.();
    window.clearTimeout(this._savedFlashTimer);
    this._unsubLocale();
    this.panel.remove();
    this.root.remove();
  }

  _onEnableChange() {
    if (this.enableInput.checked) {
      const parsed =
        parseTimeInputValue(this.timeInput.value) || DEFAULT_TIME;
      setDeskStartPreference(parsed);
      this._syncTimeInputValue(toTimeInputValue(parsed));
    } else {
      setDeskStartPreference(null);
    }
    this._render();
    this._notifyPreferenceChange();
  }

  /**
   * @param {string} value
   */
  _syncTimeInputValue(value) {
    this._syncingTimeValue = true;
    this.timeInput.value = value;
    this._syncingTimeValue = false;
  }

  _notifyPreferenceChange() {
    const notify = this.handlers.onPreferenceChange;
    if (!notify) return;
    window.requestAnimationFrame(() => notify());
  }

  _commitTime({ flash }) {
    if (!this.enableInput.checked) return;
    const parsed = parseTimeInputValue(this.timeInput.value);
    if (!parsed) {
      // Invalid / cleared time: restore the stored value instead of leaving a blank field.
      this._render();
      return;
    }
    const saved = setDeskStartPreference(parsed);
    if (saved === false) {
      // Persistence failed (e.g. storage quota / blocked): never show the "saved" flash.
      this._savedFlashUntil = 0;
      this._render();
      return;
    }
    if (flash) {
      this._savedFlashUntil = Date.now() + SAVED_FLASH_MS;
    }
    this._syncTimeInputValue(toTimeInputValue(parsed));
    this._render();
    this._notifyPreferenceChange();
  }

  _render() {
    const pref = getDeskStartPreference();
    const enabled = Boolean(pref);
    const displayPref = pref || DEFAULT_TIME;

    this.titleEl.textContent = t(DESK_START_PANEL_TITLE_KEY);
    this.enableLabelText.textContent = t(DESK_START_ENABLE_LABEL_KEY);
    this.timeLabelText.textContent = t('DESK_START_TIME_LABEL');
    this.confirmHintEl.textContent = t('DESK_START_CONFIRM_HINT');
    this.blurbEl.textContent = t(DESK_START_DAILY_BLURB_KEY);
    this.toggleBtn.setAttribute('aria-label', t('DESK_START_SETTINGS_ARIA'));
    this.toggleBtn.setAttribute(
      'aria-expanded',
      this._expanded ? 'true' : 'false'
    );
    this.toggleBtn.classList.toggle('is-armed', enabled);

    this.enableInput.checked = enabled;
    this._syncTimeInputValue(toTimeInputValue(displayPref));
    this.timeInput.disabled = !enabled;
    this.confirmBtn.disabled = !enabled;
    this.timeRow.classList.toggle('is-disabled', !enabled);
    this.confirmHintEl.hidden = !enabled;

    const showSaved = Date.now() < this._savedFlashUntil;
    const savedLabel = showSaved ? t('DESK_START_SAVED_BRIEF') : '';
    this.savedBriefEl.hidden = !showSaved;
    this.savedBriefEl.textContent = savedLabel;
    this.confirmBtn.classList.toggle('is-saved', showSaved);
    this.confirmBtn.textContent = showSaved ? '✓' : '→';
    this.confirmBtn.setAttribute(
      'aria-label',
      showSaved ? savedLabel : t('DESK_START_CONFIRM_ARIA')
    );
    if (showSaved) {
      const remain = this._savedFlashUntil - Date.now();
      window.clearTimeout(this._savedFlashTimer);
      this._savedFlashTimer = window.setTimeout(() => this._render(), remain + 20);
    }

    this.root.hidden = !this._visible;
    const wasPanelHidden = this.panel.hidden;
    this.panel.hidden = !this._visible || !this._expanded;
    if (this._expanded && wasPanelHidden) {
      this.panel.style.opacity = '0';
      this.panel.getBoundingClientRect();
      this.panel.style.opacity = '1';
    }
  }

  _injectStyles() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = `
      .desk-start-pref {
        position: relative;
      }
      .desk-start-pref--stacked {
        margin-left: 6px;
        z-index: ${Z.LOCAL};
        flex: 0 0 auto;
        pointer-events: auto;
        font-family: var(--font-family, system-ui, sans-serif);
      }
      .desk-start-pref__toggle {
        pointer-events: auto;
        width: 40px;
        height: 40px;
        padding: 0;
        border: 1px solid rgba(139, 115, 85, 0.14);
        border-radius: 50%;
        background: rgba(255, 252, 245, 0.4);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: rgba(74, 58, 40, 0.7);
        cursor: pointer;
        box-shadow: none;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 120ms ease, color 160ms ease, opacity 160ms ease, box-shadow 160ms ease;
        opacity: 0.85;
      }
      .desk-start-pref__toggle:hover {
        color: rgba(72, 54, 38, 0.92);
        opacity: 1;
        box-shadow: 0 2px 10px rgba(44, 31, 20, 0.08);
      }
      .desk-start-pref__toggle:active {
        transform: scale(0.96);
      }
      .desk-start-pref__toggle.is-armed {
        color: rgba(139, 90, 46, 0.95);
        opacity: 1;
        box-shadow: 0 0 0 2px rgba(196, 122, 78, 0.22);
      }
      .desk-start-pref__icon-svg {
        width: 22px;
        height: 22px;
        display: block;
      }
      #desk-start-preference-panel {
        position: fixed;
        left: 50%;
        right: auto;
        bottom: max(108px, calc(env(safe-area-inset-bottom, 0px) + 96px));
        transform: translateX(-50%);
        z-index: ${Z.REMINDER_PANEL};
        width: min(260px, calc(100vw - 36px));
        padding: 16px 16px 14px;
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        box-shadow: ${GLASS_SHADOW};
        color: #2c1f14;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: auto;
      }
      #desk-start-preference-panel[hidden] {
        display: none !important;
      }
      .desk-start-pref__title {
        margin: 0 0 12px;
        font-size: 15px;
        letter-spacing: 0.02em;
        color: #4a3a28;
        line-height: 1.5;
        font-weight: 560;
      }
      .desk-start-pref__enable {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        color: #2c1f14;
        cursor: pointer;
        user-select: none;
        line-height: 1.45;
      }
      .desk-start-pref__enable input {
        width: 16px;
        height: 16px;
        accent-color: #9e6b43;
        cursor: pointer;
      }
      .desk-start-pref__time {
        margin-top: 12px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .desk-start-pref__time.is-disabled {
        opacity: 0.5;
      }
      .desk-start-pref__time-label {
        font-size: 12px;
        color: #6b5742;
      }
      .desk-start-pref__time-controls {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      #desk-start-preference-time {
        flex: 1 1 auto;
        min-width: 0;
        padding: 6px 10px;
        border-radius: 10px;
        border: 1px solid rgba(139, 115, 85, 0.25);
        background: rgba(255, 252, 245, 0.85);
        color: #2c1f14;
        font: inherit;
        font-size: 14px;
      }
      .desk-start-pref__confirm {
        flex: 0 0 auto;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        border: 1px solid rgba(139, 115, 85, 0.28);
        background: rgba(255, 252, 245, 0.85);
        color: #4a3a28;
        font-size: 15px;
        cursor: pointer;
      }
      .desk-start-pref__confirm.is-saved {
        border-color: rgba(110, 146, 98, 0.55);
        color: #3d6334;
      }
      .desk-start-pref__confirm-hint {
        margin: 0;
        font-size: 11px;
        color: #7c6752;
      }
      .desk-start-pref__saved {
        margin: 0;
        font-size: 12px;
        color: #3d6334;
        font-weight: 500;
      }
      .desk-start-pref__blurb {
        margin: 12px 0 0;
        font-size: 12px;
        line-height: 1.5;
        color: #6b5742;
        font-style: italic;
      }
      ${wideSecondaryDockCss('#desk-start-preference-panel')}
    `;
  }
}
