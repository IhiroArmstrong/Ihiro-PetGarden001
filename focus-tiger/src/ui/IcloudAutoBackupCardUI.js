/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T159 — Optional auto-backup to the user's own iCloud Drive folder (or chosen
 * local folder). Mounted inside LocalPracticeDataUI so Preferences → Backup &
 * restore stays cohesive with zero additions to src/main.js.
 */

import { getLocale, onLocaleChange } from '../locales/i18n.js';
import t159Slice from '../locales/slices/t159-backup-polish-and-icloud.json' with { type: 'json' };
import {
  createIcloudBackupRendererBridge,
  formatIcloudBackupTimestamp,
  readIcloudAutoBackupState,
  writeIcloudAutoBackupState
} from '../core/practiceBackup/icloudBackupRendererBridge.js';
import { createIcloudAutoBackupController } from '../core/practiceBackup/icloudBackupAutoController.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

const STYLE_ID = 'icloud-auto-backup-card-ui-v1';

/**
 * Read localized T159 copy straight from the dedicated slice so the generated
 * locale index is never required.
 * @param {string} key
 * @param {Record<string, string | number>} [vars]
 * @param {string} [locale]
 * @returns {string}
 */
export function t159Copy(key, vars = {}, locale = getLocale()) {
  const pack = /** @type {Record<string, Record<string, string>>} */ (t159Slice);
  const dict = pack[locale] || pack.en;
  let text = (dict && typeof dict[key] === 'string' ? dict[key] : pack.en[key]) || key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

export class IcloudAutoBackupCardUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {{
   *   storage?: Storage | null,
   *   desktopShell?: any,
   *   onRestoreJson?: (json: string, filename: string) => void,
   *   timeZone?: string,
   *   now?: () => Date
   * }} [opts]
   */
  constructor(mountRoot, opts = {}) {
    this._storage = opts.storage ?? null;
    this._onRestoreJson = opts.onRestoreJson;
    this._timeZone = opts.timeZone;
    this._locale = getLocale();
    this._bridge = createIcloudBackupRendererBridge({ desktopShell: opts.desktopShell });
    this._controller = createIcloudAutoBackupController({
      storage: this._storage,
      bridge: this._bridge,
      now: opts.now
    });
    this._desktopStatus = null;
    this._backups = [];
    this._destroyed = false;

    this.root = document.createElement('section');
    this.root.className = 'icloud-auto-backup-card';
    this.root.dataset.testid = 'icloud-auto-backup-card';

    this.titleEl = document.createElement('h3');
    this.titleEl.className = 'icloud-auto-backup-card__title';

    this.privacyEl = document.createElement('p');
    this.privacyEl.className = 'icloud-auto-backup-card__privacy';

    this.webNoteEl = document.createElement('p');
    this.webNoteEl.className = 'icloud-auto-backup-card__web-note';
    this.webNoteEl.dataset.testid = 'icloud-auto-backup-web-note';

    this.controlsWrap = document.createElement('div');
    this.controlsWrap.className = 'icloud-auto-backup-card__controls';
    this.controlsWrap.dataset.testid = 'icloud-auto-backup-controls';

    this.toggleRow = document.createElement('label');
    this.toggleRow.className = 'icloud-auto-backup-card__toggle-row';
    this.toggleInput = document.createElement('input');
    this.toggleInput.type = 'checkbox';
    this.toggleInput.dataset.testid = 'icloud-auto-backup-toggle';
    this.toggleInput.addEventListener('change', () => void this._onToggleChanged());
    this.toggleText = document.createElement('span');
    this.toggleRow.append(this.toggleInput, this.toggleText);

    this.folderEl = document.createElement('p');
    this.folderEl.className = 'icloud-auto-backup-card__meta';
    this.folderEl.dataset.testid = 'icloud-auto-backup-folder';

    this.lastBackupEl = document.createElement('p');
    this.lastBackupEl.className = 'icloud-auto-backup-card__meta';
    this.lastBackupEl.dataset.testid = 'icloud-auto-backup-last';

    this.selectRow = document.createElement('div');
    this.selectRow.className = 'icloud-auto-backup-card__select-row';
    this.selectRow.hidden = true;
    this.selectLabel = document.createElement('label');
    this.selectLabel.className = 'icloud-auto-backup-card__select-label';
    this.backupSelect = document.createElement('select');
    this.backupSelect.className = 'icloud-auto-backup-card__select';
    this.backupSelect.dataset.testid = 'icloud-auto-backup-select';
    this.selectRow.append(this.selectLabel, this.backupSelect);

    this.actionsEl = document.createElement('div');
    this.actionsEl.className = 'icloud-auto-backup-card__actions';

    this.backupNowBtn = document.createElement('button');
    this.backupNowBtn.type = 'button';
    this.backupNowBtn.className = 'icloud-auto-backup-card__btn icloud-auto-backup-card__btn--primary';
    this.backupNowBtn.dataset.testid = 'icloud-auto-backup-now';
    this.backupNowBtn.addEventListener('click', () => void this._onBackupNow());

    this.restoreBtn = document.createElement('button');
    this.restoreBtn.type = 'button';
    this.restoreBtn.className = 'icloud-auto-backup-card__btn icloud-auto-backup-card__btn--secondary';
    this.restoreBtn.dataset.testid = 'icloud-auto-backup-restore';
    this.restoreBtn.addEventListener('click', () => void this._onRestore());

    this.chooseFolderBtn = document.createElement('button');
    this.chooseFolderBtn.type = 'button';
    this.chooseFolderBtn.className = 'icloud-auto-backup-card__btn icloud-auto-backup-card__btn--secondary';
    this.chooseFolderBtn.dataset.testid = 'icloud-auto-backup-choose-folder';
    this.chooseFolderBtn.addEventListener('click', () => void this._onChooseFolder());

    this.revealBtn = document.createElement('button');
    this.revealBtn.type = 'button';
    this.revealBtn.className = 'icloud-auto-backup-card__btn icloud-auto-backup-card__btn--secondary';
    this.revealBtn.dataset.testid = 'icloud-auto-backup-reveal';
    this.revealBtn.addEventListener('click', () => void this._onRevealFolder());

    this.actionsEl.append(this.backupNowBtn, this.restoreBtn, this.chooseFolderBtn, this.revealBtn);

    this.statusEl = document.createElement('p');
    this.statusEl.className = 'icloud-auto-backup-card__status';
    this.statusEl.dataset.testid = 'icloud-auto-backup-status';
    this.statusEl.hidden = true;

    this.controlsWrap.append(
      this.toggleRow,
      this.folderEl,
      this.lastBackupEl,
      this.selectRow,
      this.actionsEl,
      this.statusEl
    );

    this.root.append(this.titleEl, this.privacyEl, this.webNoteEl, this.controlsWrap);
    mountRoot.appendChild(this.root);

    this._injectStyles();
    this._unsubLocale = onLocaleChange((nextLocale) => {
      this._locale = nextLocale || getLocale();
      this._renderCopy();
    });

    this._syncMode();
    this._renderCopy();
    if (this._bridge.isAvailable()) {
      void this.refreshStatus();
    }
  }

  /**
   * Explicitly update locale (useful in unit tests and panel language switches).
   * @param {string} locale
   */
  setLocale(locale) {
    this._locale = locale || getLocale();
    this._renderCopy();
  }

  /**
   * Trigger a quiet throttled auto-backup when enabled.
   */
  maybeAutoBackup() {
    return this._controller.maybeAutoBackup();
  }

  async refreshStatus() {
    if (!this._bridge.isAvailable() || this._destroyed) return null;
    const [status, listed] = await Promise.all([
      this._bridge.getStatus(),
      this._bridge.listBackups()
    ]);
    if (this._destroyed) return null;
    this._desktopStatus = status;
    this._backups = Array.isArray(listed?.backups) ? listed.backups : [];
    this._renderBackupList();
    this._renderCopy();
    return status;
  }

  destroy() {
    this._destroyed = true;
    this._unsubLocale?.();
    this._unsubLocale = null;
    this.root.remove();
  }

  _t(key, vars = {}) {
    return t159Copy(key, vars, this._locale);
  }

  _syncMode() {
    const desktopAvailable = this._bridge.isAvailable();
    this.webNoteEl.hidden = desktopAvailable;
    this.controlsWrap.hidden = !desktopAvailable;
    const state = readIcloudAutoBackupState(this._storage);
    this.toggleInput.checked = state.enabled === true;
  }

  _renderBackupList() {
    this.backupSelect.replaceChildren();
    if (this._backups.length <= 1) {
      this.selectRow.hidden = true;
      return;
    }
    this.selectRow.hidden = false;
    for (const item of this._backups) {
      const opt = document.createElement('option');
      opt.value = item.filename;
      const ts = formatIcloudBackupTimestamp(item.mtimeIso, { timeZone: this._timeZone });
      opt.textContent = ts ? `${item.filename} (${ts})` : item.filename;
      this.backupSelect.appendChild(opt);
    }
  }

  _renderCopy() {
    this.titleEl.textContent = this._t('T159_ICLOUD_CARD_TITLE');
    this.privacyEl.textContent = this._t('T159_ICLOUD_PRIVACY_NOTE');
    this.webNoteEl.textContent = this._t('T159_ICLOUD_WEB_NOTE');
    this.toggleText.textContent = this._t('T159_ICLOUD_TOGGLE_LABEL');
    this.selectLabel.textContent = this._t('T159_ICLOUD_SELECT_LABEL');
    this.backupNowBtn.textContent = this._t('T159_ICLOUD_BTN_BACKUP_NOW');
    this.restoreBtn.textContent = this._t('T159_ICLOUD_BTN_RESTORE');
    this.chooseFolderBtn.textContent = this._t('T159_ICLOUD_BTN_CHOOSE_FOLDER');
    this.revealBtn.textContent = this._t('T159_ICLOUD_BTN_REVEAL');

    const status = this._desktopStatus;
    if (status && status.ok && status.available) {
      this.folderEl.textContent = status.isCustomDir
        ? this._t('T159_ICLOUD_FOLDER_CUSTOM', { folder: status.activeFolderLabel || '' })
        : this._t('T159_ICLOUD_FOLDER_DEFAULT');
    } else if (status && status.ok && !status.available) {
      this.folderEl.textContent = this._t('T159_ICLOUD_UNAVAILABLE');
    } else {
      this.folderEl.textContent = this._t('T159_ICLOUD_FOLDER_DEFAULT');
    }

    const state = readIcloudAutoBackupState(this._storage);
    this.toggleInput.checked = state.enabled === true;
    const latestIso = state.lastBackupAt || status?.latestBackup?.mtimeIso || null;
    if (latestIso) {
      const formatted = formatIcloudBackupTimestamp(latestIso, { timeZone: this._timeZone });
      this.lastBackupEl.textContent = this._t('T159_ICLOUD_LAST_BACKUP', {
        time: formatted,
        count: state.lastRecordCount
      });
    } else {
      this.lastBackupEl.textContent = this._t('T159_ICLOUD_NEVER_BACKED_UP');
    }
  }

  _setStatus(message, kind = 'ok') {
    this.statusEl.hidden = !message;
    this.statusEl.dataset.kind = kind;
    this.statusEl.textContent = message;
  }

  async _onToggleChanged() {
    const enabled = this.toggleInput.checked === true;
    if (enabled && this._desktopStatus && this._desktopStatus.ok && !this._desktopStatus.available) {
      this.toggleInput.checked = false;
      writeIcloudAutoBackupState(this._storage, { enabled: false });
      this._setStatus(this._t('T159_ICLOUD_ERR_UNAVAILABLE'), 'error');
      return;
    }
    writeIcloudAutoBackupState(this._storage, { enabled });
    if (enabled) {
      await this._onBackupNow();
    }
  }

  async _onBackupNow() {
    this._setStatus(this._t('T159_ICLOUD_STATUS_BACKING_UP'), 'info');
    const res = await this._controller.runNow();
    if (this._destroyed) return;
    if (!res.ok) {
      const key =
        res.reason === 'folder_unavailable'
          ? 'T159_ICLOUD_ERR_UNAVAILABLE'
          : 'T159_ICLOUD_ERR_WRITE';
      this._setStatus(this._t(key), 'error');
      return;
    }
    const time = formatIcloudBackupTimestamp(res.savedAtIso, { timeZone: this._timeZone });
    this._setStatus(
      this._t('T159_ICLOUD_STATUS_SAVED', { count: res.recordCount ?? 0, time }),
      'ok'
    );
    await this.refreshStatus();
  }

  async _onRestore() {
    const selected = this.backupSelect.value || undefined;
    const res = await this._bridge.readBackup(selected);
    if (this._destroyed) return;
    if (!res.ok) {
      const key =
        res.reason === 'no_backups'
          ? 'T159_ICLOUD_STATUS_NO_BACKUPS'
          : res.reason === 'folder_unavailable'
            ? 'T159_ICLOUD_ERR_UNAVAILABLE'
            : 'T159_ICLOUD_ERR_READ';
      this._setStatus(this._t(key), res.reason === 'no_backups' ? 'info' : 'error');
      return;
    }
    if (typeof this._onRestoreJson === 'function') {
      this._onRestoreJson(res.json, res.filename || '');
      this._setStatus(this._t('T159_ICLOUD_STATUS_LOADED_FOR_REVIEW'), 'ok');
    }
  }

  async _onChooseFolder() {
    const res = await this._bridge.chooseFolder();
    if (this._destroyed) return;
    if (res.canceled) return;
    if (!res.ok) {
      this._setStatus(this._t('T159_ICLOUD_ERR_UNAVAILABLE'), 'error');
      return;
    }
    this._desktopStatus = res;
    this._setStatus(
      this._t('T159_ICLOUD_STATUS_FOLDER_UPDATED', { folder: res.activeFolderLabel || '' }),
      'ok'
    );
    await this.refreshStatus();
  }

  async _onRevealFolder() {
    const res = await this._bridge.revealFolder();
    if (this._destroyed) return;
    if (!res.ok) {
      this._setStatus(this._t('T159_ICLOUD_ERR_UNAVAILABLE'), 'error');
    }
  }

  _injectStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .icloud-auto-backup-card {
        margin-top: 10px;
        padding: 12px 13px;
        border-radius: 12px;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.72);
        color: #4a3a28;
      }
      .icloud-auto-backup-card__title {
        margin: 0 0 4px;
        font-size: 13.5px;
        font-weight: 650;
      }
      .icloud-auto-backup-card__privacy,
      .icloud-auto-backup-card__web-note,
      .icloud-auto-backup-card__meta {
        margin: 0 0 6px;
        font-size: 12px;
        line-height: 1.45;
        color: rgba(74, 58, 40, 0.84);
      }
      .icloud-auto-backup-card__toggle-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 8px 0 6px;
        font-size: 12.5px;
        font-weight: 550;
        cursor: pointer;
      }
      .icloud-auto-backup-card__select-row {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin: 6px 0 8px;
      }
      .icloud-auto-backup-card__select-label {
        font-size: 11.5px;
        color: rgba(74, 58, 40, 0.8);
      }
      .icloud-auto-backup-card__select {
        font: inherit;
        font-size: 12px;
        padding: 6px 8px;
        border-radius: 8px;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
      }
      .icloud-auto-backup-card__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 8px;
      }
      .icloud-auto-backup-card__btn {
        font: inherit;
        font-size: 12px;
        font-weight: 550;
        padding: 7px 11px;
        border-radius: 10px;
        cursor: pointer;
      }
      .icloud-auto-backup-card__btn--primary {
        border: 1px solid ${PRIMARY_BTN_BORDER};
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
      }
      .icloud-auto-backup-card__btn--primary:hover {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      .icloud-auto-backup-card__btn--secondary {
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
      }
      .icloud-auto-backup-card__btn--secondary:hover {
        background: ${SECONDARY_BTN_BG_HOVER};
      }
      .icloud-auto-backup-card__status {
        margin: 8px 0 0;
        font-size: 12px;
        line-height: 1.45;
      }
      .icloud-auto-backup-card__status[data-kind="error"] {
        color: #8b3a2b;
      }
      :lang(ja) .icloud-auto-backup-card__privacy,
      :lang(ja) .icloud-auto-backup-card__web-note,
      :lang(ja) .icloud-auto-backup-card__status {
        word-break: keep-all;
        overflow-wrap: anywhere;
      }
    `;
    document.head.appendChild(style);
  }
}
