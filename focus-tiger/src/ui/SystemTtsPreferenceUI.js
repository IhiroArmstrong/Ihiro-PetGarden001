/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Global System TTS switch — macOS Electron wide only (Brief task-system-tts-v1).
 * Does not gate Confide reply speech.
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import {
  getNeuralTtsStatus,
  NEURAL_TTS_ATTRIBUTION
} from '../core/systemTtsBridge.js';
import {
  isSystemTtsAnnouncementsEnabled,
  setSystemTtsAnnouncementsEnabled
} from '../core/systemTtsPreference.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'system-tts-preference-styles-v1';

/**
 * Gentle in-component copy for the local offline voice status (Kokoro Slice 2d).
 * Kept here on purpose so no locale catalog or slice index has to change.
 * Other ready locales fall back to English.
 */
export const NEURAL_TTS_STATUS_COPY = Object.freeze({
  en: Object.freeze({
    ready: 'Kokoro offline voice ready',
    preparing:
      'Preparing offline voice quietly in the background — using system voice for now.',
    offline:
      'Offline voice is resting right now — using system voice until it is ready again.'
  }),
  zh: Object.freeze({
    ready: 'Kokoro 本地离线语音已就绪',
    preparing: '正在后台静默准备本地离线语音，当前自动使用系统语音。',
    offline: '本地离线语音暂不可用，当前自动使用系统语音，稍后会自动重试。'
  }),
  ja: Object.freeze({
    ready: 'Kokoro ローカル音声の準備ができました',
    preparing:
      'ローカル音声をバックグラウンドで静かに準備中です。今はシステム音声で読み上げます。',
    offline:
      'ローカル音声は現在お休み中です。準備できるまでシステム音声で読み上げます。'
  })
});

/**
 * @param {unknown} state
 * @param {unknown} [locale]
 * @returns {string} empty string when there is no status to show
 */
export function neuralTtsStatusCopy(state, locale = getLocale()) {
  if (state !== 'ready' && state !== 'preparing' && state !== 'offline') return '';
  const table =
    typeof locale === 'string' && Object.hasOwn(NEURAL_TTS_STATUS_COPY, locale)
      ? NEURAL_TTS_STATUS_COPY[locale]
      : NEURAL_TTS_STATUS_COPY.en;
  return table[state];
}

export class SystemTtsPreferenceUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onClose]
   * @param {() => void} [handlers.onOpen]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._expanded = false;
    /** @type {'ready' | 'preparing' | 'offline' | null} */
    this._neuralState = null;
    this._neuralEpoch = 0;
    this._destroyed = false;

    this.root = document.createElement('div');
    this.root.id = 'system-tts-preference';
    this.root.className = 'system-tts-pref';
    this.root.hidden = true;

    this.panel = document.createElement('div');
    this.panel.className = 'system-tts-pref__panel';
    this.panel.id = 'system-tts-preference-panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-labelledby', 'system-tts-preference-title');

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'system-tts-preference-title';
    this.titleEl.className = 'system-tts-pref__title';

    this.toggleLabel = document.createElement('label');
    this.toggleLabel.className = 'system-tts-pref__toggle';
    this.toggleInput = document.createElement('input');
    this.toggleInput.type = 'checkbox';
    this.toggleInput.id = 'system-tts-announcements-toggle';
    this.toggleInput.className = 'system-tts-pref__toggle-input';
    this.toggleInput.addEventListener('change', () => this._onToggleChange());

    this.toggleText = document.createElement('span');
    this.toggleText.className = 'system-tts-pref__toggle-text';

    this.hintEl = document.createElement('p');
    this.hintEl.id = 'system-tts-preference-hint';
    this.hintEl.className = 'system-tts-pref__hint';

    this.statusEl = document.createElement('p');
    this.statusEl.id = 'system-tts-preference-status';
    this.statusEl.className = 'system-tts-pref__status';
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.setAttribute('aria-live', 'polite');

    // Local offline voice status + attribution. Stays hidden (no row, no
    // attribution) until the desktop bridge reports a usable status.
    this.neuralBlock = document.createElement('div');
    this.neuralBlock.id = 'system-tts-neural-status';
    this.neuralBlock.className = 'system-tts-pref__neural';
    this.neuralBlock.hidden = true;
    this.neuralBlock.setAttribute('role', 'status');
    this.neuralBlock.setAttribute('aria-live', 'polite');

    this.neuralStatusEl = document.createElement('p');
    this.neuralStatusEl.className = 'system-tts-pref__neural-text';

    this.neuralAttributionEl = document.createElement('p');
    this.neuralAttributionEl.className = 'system-tts-pref__neural-attribution';

    this.neuralBlock.append(this.neuralStatusEl, this.neuralAttributionEl);

    const copyWrap = document.createElement('span');
    copyWrap.className = 'system-tts-pref__copy';
    copyWrap.append(this.toggleText, this.hintEl);
    this.toggleLabel.append(this.toggleInput, copyWrap);

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'system-tts-pref__close';
    this.closeBtn.id = 'system-tts-preference-close';
    this.closeBtn.addEventListener('click', () => this.closePanel());

    this.panel.append(
      this.titleEl,
      this.toggleLabel,
      this.statusEl,
      this.neuralBlock,
      this.closeBtn
    );
    this.root.appendChild(this.panel);
    mountRoot.appendChild(this.root);

    this._onDocPointer = (event) => {
      if (!this._expanded) return;
      const target = /** @type {Node} */ (event.target);
      if (this.root.contains(target)) return;
      if (shouldIgnoreOutsideDismissTarget(target)) return;
      this.closePanel();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._render());
    this._render();
  }

  openPanel() {
    this._expanded = true;
    this.root.hidden = false;
    this.panel.hidden = false;
    this._render();
    void this._refreshNeuralStatus();
    this.handlers.onOpen?.();
    this.toggleInput.focus({ preventScroll: true });
  }

  closePanel() {
    if (!this._expanded) return;
    this._expanded = false;
    // Drop any status read still in flight, and start the next open clean.
    this._neuralEpoch += 1;
    this._applyNeuralState(null);
    this.panel.hidden = true;
    this.root.hidden = true;
    this.handlers.onClose?.();
  }

  refresh() {
    this._render();
    if (this._expanded) void this._refreshNeuralStatus();
  }

  destroy() {
    this._destroyed = true;
    this._neuralEpoch += 1;
    this.closePanel();
    this._unsubLocale?.();
    this._unsubLocale = null;
  }

  async _refreshNeuralStatus() {
    const epoch = ++this._neuralEpoch;
    let status = null;
    try {
      status = await getNeuralTtsStatus();
    } catch {
      status = null;
    }
    if (this._destroyed || epoch !== this._neuralEpoch || !this._expanded) return;
    const state = status && typeof status === 'object' ? status.state : null;
    this._applyNeuralState(
      state === 'ready' || state === 'preparing' || state === 'offline' ? state : null
    );
  }

  /** @param {'ready' | 'preparing' | 'offline' | null} state */
  _applyNeuralState(state) {
    this._neuralState = state;
    this._renderNeuralStatus();
  }

  _renderNeuralStatus() {
    const copy = neuralTtsStatusCopy(this._neuralState);
    if (!copy) {
      this.neuralBlock.hidden = true;
      this.neuralStatusEl.textContent = '';
      this.neuralAttributionEl.textContent = '';
      delete this.neuralBlock.dataset.state;
      return;
    }
    this.neuralBlock.hidden = false;
    this.neuralBlock.dataset.state = this._neuralState;
    this.neuralStatusEl.textContent = copy;
    this.neuralAttributionEl.textContent = NEURAL_TTS_ATTRIBUTION;
  }

  _onToggleChange() {
    const enabled = this.toggleInput.checked;
    const result = setSystemTtsAnnouncementsEnabled(undefined, enabled);
    // The switch used to snap back with nothing said, which reads as the app
    // ignoring the tap rather than failing to write.
    this._saveFailed = !result.saved;
    if (this._saveFailed) {
      this.toggleInput.checked = !enabled;
    }
    this._render();
  }

  _render() {
    const enabled = isSystemTtsAnnouncementsEnabled();
    this.titleEl.textContent = t('system_tts.panel_title');
    this.toggleText.textContent = t('SYSTEM_TTS_TOGGLE_LABEL');
    this.hintEl.textContent = t('SYSTEM_TTS_TOGGLE_HINT');
    this.closeBtn.textContent = t('system_tts.close');
    this.toggleInput.checked = enabled;
    this.statusEl.textContent = this._saveFailed
      ? t('system_tts.save_failed')
      : enabled
        ? t('system_tts.status_on')
        : t('system_tts.status_off');
    this.statusEl.dataset.state = this._saveFailed ? 'save-failed' : 'ok';
    // Save failure: unified warm notice-box tokens; normal status stays plain.
    // classList may be absent on minimal test doubles.
    this.statusEl.classList?.toggle?.('samatia-notice-box', this._saveFailed === true);
    this.statusEl.classList?.toggle?.('samatia-notice-error', this._saveFailed === true);
    this.toggleInput.setAttribute('aria-invalid', this._saveFailed ? 'true' : 'false');
    this.toggleInput.setAttribute(
      'aria-describedby',
      `${this.hintEl.id} ${this.statusEl.id}`
    );
    this._renderNeuralStatus();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .system-tts-pref__panel {
        position: fixed;
        right: max(16px, env(safe-area-inset-right));
        bottom: max(16px, env(safe-area-inset-bottom));
        z-index: ${Z.TTS_OUTLIER};
        width: min(320px, calc(100vw - 32px));
        padding: 16px 16px 12px;
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        color: #3d3229;
        box-shadow: ${GLASS_SHADOW};
        border: ${GLASS_BORDER};
      }
      .system-tts-pref__title {
        margin: 0 0 12px;
        font-size: 15px;
        font-weight: 600;
      }
      .system-tts-pref__toggle {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        cursor: pointer;
        margin: 0 0 10px;
      }
      .system-tts-pref__toggle-input {
        margin-top: 3px;
        flex-shrink: 0;
      }
      .system-tts-pref__copy {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .system-tts-pref__toggle-text {
        font-size: 14px;
        line-height: 1.35;
      }
      .system-tts-pref__hint {
        margin: 0;
        font-size: 12px;
        line-height: 1.4;
        opacity: 0.78;
      }
      .system-tts-pref__status {
        margin: 0 0 12px;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.02em;
        opacity: 0.9;
      }
      .system-tts-pref__neural {
        margin: 0 0 12px;
        padding: 8px 12px;
        border-radius: 10px;
        border: 1px solid rgba(139, 115, 85, 0.24);
        background: rgba(255, 252, 245, 0.72);
        color: #4a3a28;
      }
      .system-tts-pref__neural[hidden] {
        display: none;
      }
      .system-tts-pref__neural-text {
        margin: 0;
        font-size: 12px;
        line-height: 1.45;
      }
      .system-tts-pref__neural-attribution {
        margin: 4px 0 0;
        font-size: 11px;
        line-height: 1.4;
        opacity: 0.68;
      }
      .system-tts-pref__close {
        width: 100%;
        padding: 8px 12px;
        border-radius: 10px;
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL_STRONG};
        color: inherit;
        font-size: 13px;
        cursor: pointer;
      }
      .system-tts-pref__close:hover {
        background: rgba(255, 252, 245, 0.9);
      }
    `;
    document.head.appendChild(style);
  }
}
