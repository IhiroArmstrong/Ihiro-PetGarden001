/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t } from '../locales/i18n.js';
import { readCustomRitualLibrary } from '../core/customRitual/customRitualStore.js';
import { startRejectToMessageKey } from '../core/customRitual/customRitualsLibraryEditorLogic.js';
import { CustomRitualsLibraryPanelUI } from './CustomRitualsLibraryPanelUI.js';

/**
 * Adds「开始练」on the P1b library/editor without rewriting the panel file.
 */
export class CustomRitualsLibraryPanelWithPlayback extends CustomRitualsLibraryPanelUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   */
  constructor(mountRoot, handlers = {}) {
    super(mountRoot, handlers);
    this.startEditorBtn = document.createElement('button');
    this.startEditorBtn.type = 'button';
    this.startEditorBtn.className = 'custom-rituals-library-panel__primary-btn';
    this.startEditorBtn.dataset.testid = 'custom-rituals-editor-start';
    this.startEditorBtn.addEventListener('click', () => this._startFromEditor());
    // Editor actions are docked in the panel footer (outside the scroll body).
    // Append to the footer container itself: the share preview reuses the
    // editor-actions class, so a class query would land "Begin practice"
    // inside the share preview / paste import / revoked views.
    this.editorActionsEl?.append(this.startEditorBtn);
    this.startEditorBtn.textContent = t('CUSTOM_RITUALS_START');
  }

  _refreshTexts() {
    super._refreshTexts();
    if (this.startEditorBtn) {
      this.startEditorBtn.textContent = t('CUSTOM_RITUALS_START');
    }
  }

  _renderList() {
    super._renderList();
    const library = readCustomRitualLibrary(this._storage);
    for (const ritual of library.rituals) {
      const titleEl = this.listEl.querySelector(
        `[data-testid="custom-rituals-list-item-${ritual.id}"]`
      );
      const li = titleEl?.closest('li');
      if (!li) continue;
      const existing = li.querySelector(
        `[data-testid="custom-rituals-start-${ritual.id}"]`
      );
      if (existing) {
        existing.textContent = t('CUSTOM_RITUALS_START');
        continue;
      }
      const startBtn = document.createElement('button');
      startBtn.type = 'button';
      startBtn.className = 'custom-rituals-library-panel__secondary-btn';
      startBtn.dataset.testid = `custom-rituals-start-${ritual.id}`;
      startBtn.textContent = t('CUSTOM_RITUALS_START');
      startBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this._startSaved(ritual);
      });
      const actions = li.querySelector(
        '.custom-rituals-library-panel__list-actions'
      );
      if (actions) {
        actions.insertBefore(startBtn, actions.firstChild);
      } else {
        titleEl.after(startBtn);
      }
    }
  }

  /**
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitual} ritual
   */
  _startSaved(ritual) {
    this.startSavedRitualFromDeepLink(ritual);
  }

  /**
   * Same start and access gate as the library's Start button.
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitual} ritual
   * @returns {'started' | 'locked' | 'failed'}
   */
  startSavedRitualFromDeepLink(ritual) {
    if (this._blockIfLocked()) return 'locked';
    this._clearError();
    const result = this.handlers.onStartPractice?.(ritual, { draft: false });
    if (!result?.ok) {
      this._showStartError(result?.reason ?? 'missing');
      return 'failed';
    }
    return 'started';
  }

  _startFromEditor() {
    if (this._blockIfLocked()) return;
    this._clearError();
    if (!this._editingId) {
      this._showStartError('unsaved');
      return;
    }
    const ritual = readCustomRitualLibrary(this._storage).rituals.find(
      (item) => item.id === this._editingId
    );
    if (!ritual) {
      this._showStartError('unsaved');
      return;
    }
    const result = this.handlers.onStartPractice?.(ritual, { draft: false });
    if (!result?.ok) {
      this._showStartError(result?.reason ?? 'missing');
    }
  }

  /**
   * @param {string} reason
   */
  _showStartError(reason) {
    const key = startRejectToMessageKey(reason);
    this.errorEl.hidden = false;
    this.errorEl.textContent = t(key || 'CUSTOM_RITUALS_ERR_GENERIC');
  }
}
