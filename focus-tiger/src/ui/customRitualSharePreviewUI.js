/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Custom-ritual share preview + explicit save (T119 knife 2c).
 * Preview never writes the library. Production path — not DEV-gated.
 */

import { t } from '../locales/i18n.js';
import { AMBIENT_TRACKS } from '../audio/AmbientSoundscapeController.js';
import { CUSTOM_RITUAL_REJECT } from '../core/customRitual/customRitualSchema.js';
import { rejectReasonToMessageKey } from '../core/customRitual/customRitualsLibraryEditorLogic.js';
import {
  loadCustomRitualSharePreview,
  parseCustomRitualShareInput,
  saveCustomRitualShareToLibrary
} from '../core/customRitual/customRitualShareReceive.js';
import { downloadQuietRoomPostcardPng } from './quietRoomPostcardExport.js';

function ambientLabel(id) {
  if (!id) return t('CUSTOM_RITUALS_AMBIENT_NONE');
  const track = AMBIENT_TRACKS.find((item) => item.id === id);
  return track ? t(track.labelKey) : t('CUSTOM_RITUALS_AMBIENT_NONE');
}

function bellRoleLabel(role) {
  if (role === 'open') return t('CUSTOM_RITUALS_BELL_ROLE_OPEN');
  if (role === 'interval') return t('CUSTOM_RITUALS_BELL_ROLE_INTERVAL');
  return t('CUSTOM_RITUALS_BELL_ROLE_CLOSE');
}

function stepSummary(step) {
  if (step.kind === 'breath') {
    return t('CUSTOM_RITUALS_PREVIEW_STEP_BREATH')
      .replace('{inhale}', String(step.inhaleSec))
      .replace('{hold}', String(step.holdSec))
      .replace('{exhale}', String(step.exhaleSec))
      .replace('{wait}', String(step.waitSec))
      .replace('{rounds}', String(step.rounds));
  }
  if (step.kind === 'silence') {
    if (step.intervalBellSec) {
      return t('CUSTOM_RITUALS_PREVIEW_STEP_SILENCE_BELL')
        .replace('{sec}', String(step.durationSec))
        .replace('{bell}', String(step.intervalBellSec));
    }
    return t('CUSTOM_RITUALS_PREVIEW_STEP_SILENCE').replace(
      '{sec}',
      String(step.durationSec)
    );
  }
  if (step.kind === 'bell') {
    return t('CUSTOM_RITUALS_PREVIEW_STEP_BELL').replace(
      '{role}',
      bellRoleLabel(step.role)
    );
  }
  return t('CUSTOM_RITUALS_PREVIEW_STEP_PROMPT').replace(
    '{text}',
    String(step.text || '')
  );
}

/**
 * Gentle, non-technical preview hint: the localized "Ignored unknown field: {field}"
 * template without the internal field name (and its trailing separator).
 */
function droppedFieldWarningCopy() {
  return t('CUSTOM_RITUALS_PREVIEW_WARN_DROPPED_FIELD')
    .replace(/\s*[:：]?\s*\{field\}\s*/, '')
    .trim();
}

function warningCopy(code) {
  if (code === 'stripped_user_ambient') {
    return t('CUSTOM_RITUALS_PREVIEW_WARN_STRIPPED_USER');
  }
  if (code === 'stripped_unknown_ambient') {
    return t('CUSTOM_RITUALS_PREVIEW_WARN_STRIPPED_UNKNOWN');
  }
  if (
    String(code).startsWith('dropped_unknown_field:') ||
    String(code).startsWith('dropped_unknown_ritual_field:')
  ) {
    return droppedFieldWarningCopy();
  }
  return code;
}

function receiveErrorCopy(errorKind) {
  if (errorKind === 'not_found') return t('CUSTOM_RITUALS_SHARE_RECEIVE_ERR_NOT_FOUND');
  if (errorKind === 'rate_limited') return t('CUSTOM_RITUALS_SHARE_RECEIVE_ERR_RATE_LIMIT');
  if (errorKind === 'network') return t('CUSTOM_RITUALS_SHARE_RECEIVE_ERR_NETWORK');
  if (errorKind === 'unconfigured') return t('CUSTOM_RITUALS_SHARE_RECEIVE_ERR_UNCONFIGURED');
  if (errorKind === 'invalid') return t('CUSTOM_RITUALS_SHARE_RECEIVE_ERR_INVALID');
  return t('CUSTOM_RITUALS_SHARE_RECEIVE_ERR_INVALID');
}

export class CustomRitualSharePreviewUI {
  /**
   * @param {HTMLElement} hostEl
   * @param {object} [handlers]
   * @param {Storage | null} [handlers.storage]
   * @param {() => boolean} [handlers.blockIfLocked]
   * @param {() => boolean} [handlers.blockImportIfLocked] true when a pasted import must stop before fetching
   * @param {() => void} [handlers.onClose]
   * @param {() => void} [handlers.onSaved]
   * @param {typeof loadCustomRitualSharePreview} [handlers.loadShare]
   * @param {typeof saveCustomRitualShareToLibrary} [handlers.saveShare]
   * @param {Function} [handlers.getJson]
   */
  constructor(hostEl, handlers = {}) {
    this.host = hostEl;
    this.handlers = handlers;
    this._payload = null;
    this._warnings = [];
    this._busy = false;
    this._loadShare = handlers.loadShare ?? loadCustomRitualSharePreview;
    this._saveShare = handlers.saveShare ?? saveCustomRitualShareToLibrary;

    hostEl.classList.add('custom-rituals-share-preview');
    hostEl.dataset.testid = 'custom-rituals-share-preview';

    this.headingEl = document.createElement('p');
    this.headingEl.className = 'custom-rituals-library-panel__subheading';
    this.headingEl.dataset.testid = 'custom-rituals-share-preview-heading';

    this.statusEl = document.createElement('p');
    this.statusEl.className = 'custom-rituals-library-panel__share-status';
    this.statusEl.hidden = true;
    this.statusEl.dataset.testid = 'custom-rituals-share-preview-status';

    this.pasteRow = document.createElement('div');
    this.pasteRow.className =
      'custom-rituals-library-panel__share-url-row custom-rituals-share-preview__paste-row';
    this.pasteRow.dataset.testid = 'custom-rituals-share-import-row';

    this.pasteInput = document.createElement('input');
    this.pasteInput.type = 'text';
    this.pasteInput.className = 'custom-rituals-library-panel__input';
    this.pasteInput.dataset.testid = 'custom-rituals-share-import-input';

    this.pasteOpenBtn = document.createElement('button');
    this.pasteOpenBtn.type = 'button';
    this.pasteOpenBtn.className = 'custom-rituals-library-panel__primary-btn';
    this.pasteOpenBtn.dataset.testid = 'custom-rituals-share-import-open';
    this.pasteOpenBtn.addEventListener('click', () => {
      void this.openFromInput(this.pasteInput.value);
    });
    this.pasteRow.append(this.pasteInput, this.pasteOpenBtn);

    this.titleEl = document.createElement('p');
    this.titleEl.className = 'custom-rituals-library-panel__title';
    this.titleEl.dataset.testid = 'custom-rituals-share-preview-title';
    this.titleEl.hidden = true;

    this.ambientEl = document.createElement('p');
    this.ambientEl.className = 'custom-rituals-library-panel__share-hint';
    this.ambientEl.dataset.testid = 'custom-rituals-share-preview-ambient';
    this.ambientEl.hidden = true;

    this.stepsHeading = document.createElement('p');
    this.stepsHeading.className = 'custom-rituals-library-panel__subheading';
    this.stepsHeading.hidden = true;

    this.stepsEl = document.createElement('ol');
    this.stepsEl.className = 'custom-rituals-share-preview__steps';
    this.stepsEl.dataset.testid = 'custom-rituals-share-preview-steps';
    this.stepsEl.hidden = true;

    this.warningsEl = document.createElement('ul');
    this.warningsEl.className = 'custom-rituals-share-preview__warnings';
    this.warningsEl.dataset.testid = 'custom-rituals-share-preview-warnings';
    this.warningsEl.hidden = true;

    this.siteBacklinkEl = document.createElement('p');
    this.siteBacklinkEl.className = 'custom-rituals-library-panel__share-hint';
    this.siteBacklinkEl.dataset.testid = 'custom-rituals-share-preview-site-backlink';
    this.siteBacklinkEl.hidden = true;

    this.actionsEl = document.createElement('div');
    this.actionsEl.className = 'custom-rituals-library-panel__editor-actions';

    this.saveBtn = document.createElement('button');
    this.saveBtn.type = 'button';
    this.saveBtn.className = 'custom-rituals-library-panel__primary-btn';
    this.saveBtn.dataset.testid = 'custom-rituals-share-preview-save';
    this.saveBtn.hidden = true;
    this.saveBtn.addEventListener('click', () => this._save());

    this.cancelBtn = document.createElement('button');
    this.cancelBtn.type = 'button';
    this.cancelBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.cancelBtn.dataset.testid = 'custom-rituals-share-preview-cancel';
    this.cancelBtn.addEventListener('click', () => this.close());
    // T131: lightweight quiet room postcard entry (independent of the share payload).
    this.postcardBtn = document.createElement('button');
    this.postcardBtn.type = 'button';
    this.postcardBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.postcardBtn.dataset.testid = 'custom-rituals-share-preview-quiet-room-postcard';
    this.postcardBtn.addEventListener('click', () => {
      void this._saveQuietRoomPostcard();
    });

    this.actionsEl.append(this.saveBtn, this.postcardBtn, this.cancelBtn);

    hostEl.append(
      this.headingEl,
      this.statusEl,
      this.pasteRow,
      this.titleEl,
      this.ambientEl,
      this.stepsHeading,
      this.stepsEl,
      this.warningsEl,
      this.siteBacklinkEl,
      this.actionsEl
    );
    this.refreshTexts();
    this.showPasteForm();
  }

  refreshTexts() {
    this.headingEl.textContent = t('CUSTOM_RITUALS_PREVIEW_HEADING');
    this.pasteInput.placeholder = t('CUSTOM_RITUALS_IMPORT_PLACEHOLDER');
    this.pasteInput.setAttribute('aria-label', t('CUSTOM_RITUALS_IMPORT_PLACEHOLDER'));
    this.pasteOpenBtn.textContent = t('CUSTOM_RITUALS_IMPORT_OPEN');
    this.stepsHeading.textContent = t('CUSTOM_RITUALS_PREVIEW_STEPS');
    this.saveBtn.textContent = t('CUSTOM_RITUALS_SAVE_TO_LIBRARY');
    this.siteBacklinkEl.textContent = t('CUSTOM_RITUALS_SHARE_SITE_BACKLINK');
    this.cancelBtn.textContent = t('CUSTOM_RITUALS_PREVIEW_CLOSE');
    this.postcardBtn.textContent = t('T131_QUIET_ROOM_POSTCARD_SAVE');
    if (this._payload) this._renderPayload();
  }

  reset() {
    this._payload = null;
    this._warnings = [];
    this._busy = false;
    this.showPasteForm();
  }

  showPasteForm() {
    this._payload = null;
    this._setStatus('', '');
    this.pasteRow.hidden = false;
    this.titleEl.hidden = true;
    this.ambientEl.hidden = true;
    this.stepsHeading.hidden = true;
    this.stepsEl.hidden = true;
    this.warningsEl.hidden = true;
    this.siteBacklinkEl.hidden = true;
    this.saveBtn.hidden = true;
  }

  close() {
    this.reset();
    this.handlers.onClose?.();
  }

  /**
   * @param {string} shareId
   */
  async openByShareId(shareId) {
    this.pasteRow.hidden = true;
    await this._load({ shareId });
  }

  /**
   * @param {string} raw
   */
  async openFromInput(raw) {
    const parsed = parseCustomRitualShareInput(raw);
    if (!parsed.ok) {
      this._setStatus('error', t('CUSTOM_RITUALS_SHARE_RECEIVE_ERR_CODE'));
      this.saveBtn.hidden = true;
      this.titleEl.hidden = true;
      this.ambientEl.hidden = true;
      this.stepsHeading.hidden = true;
      this.stepsEl.hidden = true;
      this.warningsEl.hidden = true;
      this.siteBacklinkEl.hidden = true;
      return;
    }
    // Free users are gated before the cloud GET and before any preview paints,
    // matching the deep-link practiceShare entry (PO 2026-12-21 / queue #05).
    if (this.handlers.blockImportIfLocked?.()) return;
    await this._load({ shareId: parsed.shareId });
  }

  /**
   * @param {{ shareId: string }} opts
   */
  async _load(opts) {
    if (this._busy) return;
    this._busy = true;
    this._payload = null;
    this._setStatus('pending', t('CUSTOM_RITUALS_SHARE_RECEIVE_LOADING'));
    this.saveBtn.hidden = true;
    try {
      const result = await this._loadShare({
        shareId: opts.shareId,
        getJson: this.handlers.getJson
      });
      if (!result.ok) {
        this._setStatus('error', receiveErrorCopy(result.errorKind));
        this.titleEl.hidden = true;
        this.ambientEl.hidden = true;
        this.stepsHeading.hidden = true;
        this.stepsEl.hidden = true;
        this.warningsEl.hidden = true;
        this.siteBacklinkEl.hidden = true;
        return;
      }
      this._payload = result.payload;
      this._warnings = result.warnings || [];
      this._setStatus('', '');
      this._renderPayload();
    } finally {
      this._busy = false;
    }
  }

  _renderPayload() {
    this.siteBacklinkEl.textContent = t('CUSTOM_RITUALS_SHARE_SITE_BACKLINK');
    this.siteBacklinkEl.hidden = false;
    const ritual = this._payload?.ritual;
    if (!ritual) return;
    this.pasteRow.hidden = true;
    this.titleEl.hidden = false;
    this.titleEl.textContent = ritual.title;
    this.ambientEl.hidden = false;
    this.ambientEl.textContent = `${t('CUSTOM_RITUALS_FIELD_AMBIENT')}: ${ambientLabel(
      ritual.ambientSoundId
    )}`;
    this.stepsHeading.hidden = false;
    this.stepsEl.hidden = false;
    this.stepsEl.replaceChildren();
    for (const step of ritual.steps || []) {
      const li = document.createElement('li');
      li.textContent = stepSummary(step);
      this.stepsEl.append(li);
    }
    this.warningsEl.replaceChildren();
    if (this._warnings.length) {
      this.warningsEl.hidden = false;
      const shown = new Set();
      for (const code of this._warnings) {
        const text = warningCopy(code);
        if (shown.has(text)) continue;
        shown.add(text);
        const li = document.createElement('li');
        li.textContent = text;
        this.warningsEl.append(li);
      }
    } else {
      this.warningsEl.hidden = true;
    }
    this.saveBtn.hidden = false;
  }

  _save() {
    if (!this._payload || this._busy) return;
    if (this.handlers.blockIfLocked?.()) return;
    this._busy = true;
    try {
      const result = this._saveShare(this._payload, this.handlers.storage);
      if (!result.ok) {
        const key =
          result.reason === CUSTOM_RITUAL_REJECT.LIBRARY_LIMIT
            ? 'CUSTOM_RITUALS_ERR_LIBRARY_LIMIT'
            : rejectReasonToMessageKey(result.reason) ?? 'CUSTOM_RITUALS_ERR_GENERIC';
        this._setStatus('error', t(key));
        return;
      }
      this._setStatus('ok', t('CUSTOM_RITUALS_PREVIEW_SAVED'));
      this.handlers.onSaved?.();
      this.reset();
    } finally {
      this._busy = false;
    }
  }

  /**
   * T131: save the current day/night quiet room as a vermilion-seal PNG postcard.
   * Non-blocking; never touches the share preview payload or its busy state.
   */
  async _saveQuietRoomPostcard() {
    if (this._postcardBusy) return;
    this._postcardBusy = true;
    this.postcardBtn.disabled = true;
    try {
      const exportPostcard = this.handlers.exportQuietRoomPostcard ?? downloadQuietRoomPostcardPng;
      const result = await exportPostcard(
        'storage' in this.handlers ? { storage: this.handlers.storage } : {}
      );
      if (result && result.ok) {
        this._setStatus('ok', t('T131_QUIET_ROOM_POSTCARD_SAVED'));
      } else {
        this._setStatus('error', t('T131_QUIET_ROOM_POSTCARD_UNAVAILABLE'));
      }
    } catch {
      this._setStatus('error', t('T131_QUIET_ROOM_POSTCARD_UNAVAILABLE'));
    } finally {
      this._postcardBusy = false;
      this.postcardBtn.disabled = false;
    }
  }

  /**
   * @param {string} kind
   * @param {string} text
   */
  _setStatus(kind, text) {
    if (!text) {
      this.statusEl.hidden = true;
      this.statusEl.textContent = '';
      delete this.statusEl.dataset.shareState;
      return;
    }
    this.statusEl.hidden = false;
    this.statusEl.textContent = text;
    this.statusEl.dataset.shareState = kind;
  }
}
