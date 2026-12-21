/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  readPresenceFieldEnabled,
  writePresenceFieldEnabled
} from '../effects/presence-field/presenceFieldStore.js';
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
import { wirePreferenceSheetEmbedClose } from '../core/preferenceSheetEmbed.js';

const STYLE_ID = 'presence-field-preference-styles-v1';

export class PresenceFieldPreferenceUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onEnabledChange]
   * @param {() => void} [handlers.onClose]
   * @param {Storage | null} [handlers.storage]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);
    this._expanded = false;

    this.root = document.createElement('div');
    this.root.id = 'presence-field-preference';
    this.root.className = 'presence-field-pref';
    this.root.hidden = true;
    this.root.dataset.testid = 'presence-field-preference';

    this.panel = document.createElement('div');
    this.panel.className = 'presence-field-pref__panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-labelledby', 'presence-field-pref-title');

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'presence-field-pref-title';
    this.titleEl.className = 'presence-field-pref__title';

    this.toggleLabel = document.createElement('label');
    this.toggleLabel.className = 'presence-field-pref__toggle';
    this.toggleInput = document.createElement('input');
    this.toggleInput.type = 'checkbox';
    this.toggleInput.id = 'presence-field-toggle';
    this.toggleInput.className = 'presence-field-pref__toggle-input';
    this.toggleInput.dataset.testid = 'presence-field-toggle';
    this.toggleInput.addEventListener('change', () => this._onToggle());

    this.copyEl = document.createElement('span');
    this.copyEl.className = 'presence-field-pref__copy';
    this.toggleText = document.createElement('span');
    this.toggleText.className = 'presence-field-pref__toggle-text';
    this.hintEl = document.createElement('p');
    this.hintEl.className = 'presence-field-pref__hint';
    this.copyEl.append(this.toggleText, this.hintEl);
    this.toggleLabel.append(this.toggleInput, this.copyEl);

    this.statusEl = document.createElement('p');
    this.statusEl.className = 'presence-field-pref__status';
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.hidden = true;

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'presence-field-pref__close';
    this.closeBtn.dataset.testid = 'presence-field-close';
    this.closeBtn.addEventListener('click', () => this.closePanel());

    this.panel.append(this.titleEl, this.toggleLabel, this.statusEl, this.closeBtn);
    this.root.append(this.panel);
    mountRoot.appendChild(this.root);
    wirePreferenceSheetEmbedClose(this.root, () => this.closePanel());

    this._onDocPointer = (event) => {
      if (!this._expanded) return;
      if (this.panel.contains(/** @type {Node} */ (event.target))) return;
      if (shouldIgnoreOutsideDismissTarget(event.target)) return;
      this.closePanel();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);

    this._unsubLocale = onLocaleChange(() => this._applyCopy());
    this._applyCopy();
    this._syncToggleFromStorage();
    this._injectStyles();
  }

  openPanel() {
    this._expanded = true;
    this.root.hidden = false;
    this.panel.hidden = false;
    this._syncToggleFromStorage();
    this.statusEl.hidden = true;
  }

  closePanel() {
    this._expanded = false;
    this.panel.hidden = true;
    this.root.hidden = true;
    this.handlers.onClose?.();
  }

  isOpen() {
    return this._expanded;
  }

  _syncToggleFromStorage() {
    this.toggleInput.checked = readPresenceFieldEnabled(this._storage);
  }

  _onToggle() {
    const next = this.toggleInput.checked;
    const ok = writePresenceFieldEnabled(this._storage, next);
    if (!ok) {
      this.toggleInput.checked = !next;
      this.statusEl.hidden = false;
      this.statusEl.textContent = t('PRESENCE_FIELD_SAVE_FAILED');
      return;
    }
    this.statusEl.hidden = true;
    this.handlers.onEnabledChange?.();
  }

  _applyCopy() {
    this.titleEl.textContent = t('PRESENCE_FIELD_PREF_TITLE');
    this.toggleText.textContent = t('PRESENCE_FIELD_PREF_TOGGLE');
    this.hintEl.textContent = t('PRESENCE_FIELD_PREF_HINT');
    this.closeBtn.textContent = t('PRESENCE_FIELD_PREF_CLOSE');
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
.presence-field-pref {
  position: fixed;
  inset: 0;
  z-index: ${Z.GLASS_CARD};
  pointer-events: none;
}
.presence-field-pref__panel {
  pointer-events: auto;
  position: fixed;
  right: max(16px, env(safe-area-inset-right, 0px));
  top: 50%;
  transform: translateY(-50%);
  width: min(320px, calc(100vw - 32px));
  max-height: calc(100vh - 112px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
  max-height: calc(100dvh - 112px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
  overflow-y: auto;
  box-sizing: border-box;
  padding: 18px 18px 14px;
  border-radius: ${GLASS_RADIUS};
  border: ${GLASS_BORDER};
  background: ${GLASS_FILL_STRONG};
  color: #3d3229;
  box-shadow: ${GLASS_SHADOW};
  ${GLASS_BLUR_CSS};
}
@media (max-width: 600px) {
  .presence-field-pref__panel {
    left: 50%;
    right: auto;
    transform: translate(-50%, -50%);
  }
}
.presence-field-pref__title {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
}
.presence-field-pref__toggle {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 10px;
  font-size: 14px;
  line-height: 1.35;
  cursor: pointer;
}
.presence-field-pref__toggle-input {
  margin-top: 3px;
  flex-shrink: 0;
}
.presence-field-pref__copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.presence-field-pref__toggle-text {
  font-size: 14px;
  line-height: 1.35;
}
.presence-field-pref__hint {
  margin: 0;
  font-size: 12px;
  opacity: 0.78;
  line-height: 1.45;
}
.presence-field-pref__status {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--samatia-notice-error-text);
}
.presence-field-pref__close {
  margin-top: 14px;
  width: 100%;
  padding: 10px;
  border-radius: 12px;
  border: ${GLASS_BORDER};
  background: ${GLASS_FILL};
  color: inherit;
  cursor: pointer;
}
.presence-field-pref__close:hover {
  background: ${GLASS_FILL_STRONG};
}
`;
    document.head.appendChild(style);
  }
}
