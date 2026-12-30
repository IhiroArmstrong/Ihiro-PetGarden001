/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import rollbackNoticeSlice from '../locales/slices/practice-backup-rollback-notice.json' with { type: 'json' };
import {
  downloadPracticeExport,
  validatePracticeImportPayload,
  summarizePracticeSnapshot,
  hasLocalPracticeData,
  comparePracticeImportCounts,
  importPracticeSnapshotAtomic,
  importHasDataLossRisk,
  importHasDataGain,
  formatPracticeImportSavedAt,
  PRACTICE_DATA_CATEGORY_DEFS
} from '../core/practiceBackup/practiceBackupLocalIo.js';
import { PRACTICE_BACKUP_STORAGE_FULL_REASON } from '../core/practiceBackup/practiceBackupGentleErrors.js';
import { exportSanitizedRetentionTelemetryJson } from '../core/RetentionTelemetry.js';
import { formatIcloudBackupTimestamp } from '../core/practiceBackup/icloudBackupRendererBridge.js';
import { IcloudAutoBackupCardUI, t159Copy } from './IcloudAutoBackupCardUI.js';
import {
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';


export const PRACTICE_BACKUP_ROLLBACK_INCOMPLETE_REASON = 'rollback_incomplete';

/**
 * Gentle localized notice when an import failed and the rollback could not
 * put every earlier value back. Read straight from the dedicated slice so the
 * generated locale index is not required.
 * @param {string} [locale]
 * @returns {string}
 */
export function practiceBackupRollbackIncompleteCopy(locale = getLocale()) {
  const pack = rollbackNoticeSlice?.[locale];
  const value = pack && typeof pack.PRACTICE_BACKUP_ROLLBACK_INCOMPLETE === 'string'
    ? pack.PRACTICE_BACKUP_ROLLBACK_INCOMPLETE
    : rollbackNoticeSlice.en.PRACTICE_BACKUP_ROLLBACK_INCOMPLETE;
  return value;
}

const STYLE_ID = 'local-practice-data-ui-v1';

/**
 * Preferences · backup & restore — two collapsible cards (export / import).
 * Import confirmation stays inside the import card body.
 */
export class LocalPracticeDataUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [opts]
   * @param {Storage | null} [opts.storage]
   * @param {() => void} [opts.onImported]
   */
  constructor(mountRoot, opts = {}) {
    this._storage =
      opts.storage ??
      defaultLocalStorageOrNull();
    this._onImported = opts.onImported;
    this._exportExpanded = false;
    this._importExpanded = false;

    this.root = document.createElement('div');
    this.root.className = 'local-practice-data';
    this.root.dataset.testid = 'local-practice-data';

    this.fileInput = document.createElement('input');
    this.fileInput.type = 'file';
    this.fileInput.accept = 'application/json,.json';
    this.fileInput.hidden = true;
    this.fileInput.dataset.testid = 'local-practice-data-file';
    this.fileInput.addEventListener('change', () => void this._onFileSelected());

    this.exportCard = document.createElement('div');
    this.exportCard.className =
      'local-practice-data__card local-practice-data__card--export';
    this.exportCard.dataset.testid = 'local-practice-data-export-card';

    this.exportHeadBtn = document.createElement('button');
    this.exportHeadBtn.type = 'button';
    this.exportHeadBtn.className = 'local-practice-data__card-head';
    this.exportHeadBtn.dataset.testid = 'local-practice-data-export-head';
    this.exportHeadBtn.addEventListener('click', () => this._toggleExportCard());

    this.exportBody = document.createElement('div');
    this.exportBody.className = 'local-practice-data__card-body';
    this.exportBody.hidden = true;
    this.exportBody.dataset.testid = 'local-practice-data-export-body';

    this.exportBtn = document.createElement('button');
    this.exportBtn.type = 'button';
    this.exportBtn.className = 'local-practice-data__btn';
    this.exportBtn.dataset.testid = 'local-practice-data-export';
    this.exportBtn.addEventListener('click', () => this._onExport());

    this.exportStatusEl = document.createElement('p');
    this.exportStatusEl.className = 'local-practice-data__status';
    this.exportStatusEl.dataset.testid = 'local-practice-data-export-status';
    this.exportStatusEl.hidden = true;

    // T142: optional one-click local export of anonymized practice stats.
    this.statsExportBtn = document.createElement('button');
    this.statsExportBtn.type = 'button';
    this.statsExportBtn.className =
      'local-practice-data__btn local-practice-data__btn--stats-export';
    this.statsExportBtn.dataset.testid = 'local-practice-data-stats-export';
    this.statsExportBtn.addEventListener('click', () => this._onStatsExport());

    this.statsExportStatusEl = document.createElement('p');
    this.statsExportStatusEl.className = 'local-practice-data__status';
    this.statsExportStatusEl.dataset.testid = 'local-practice-data-stats-export-status';
    this.statsExportStatusEl.setAttribute('role', 'status');
    this.statsExportStatusEl.hidden = true;

    this.exportBody.append(
      this.exportBtn,
      this.exportStatusEl,
      this.statsExportBtn,
      this.statsExportStatusEl
    );
    this.exportCard.append(this.exportHeadBtn, this.exportBody);

    this.importCard = document.createElement('div');
    this.importCard.className =
      'local-practice-data__card local-practice-data__card--import';
    this.importCard.dataset.testid = 'local-practice-data-import-card';

    this.importHeadBtn = document.createElement('button');
    this.importHeadBtn.type = 'button';
    this.importHeadBtn.className = 'local-practice-data__card-head';
    this.importHeadBtn.dataset.testid = 'local-practice-data-import-head';
    this.importHeadBtn.addEventListener('click', () => this._toggleImportCard());

    this.importBody = document.createElement('div');
    this.importBody.className = 'local-practice-data__card-body';
    this.importBody.hidden = true;
    this.importBody.dataset.testid = 'local-practice-data-import-body';

    this.importBtn = document.createElement('button');
    this.importBtn.type = 'button';
    this.importBtn.className = 'local-practice-data__btn';
    this.importBtn.dataset.testid = 'local-practice-data-import';
    this.importBtn.addEventListener('click', () => this._onPickFile());

    this.headingEl = document.createElement('p');
    this.headingEl.className = 'local-practice-data__heading';
    this.headingEl.hidden = true;
    this.headingEl.dataset.testid = 'local-practice-data-overwrite-heading';
    this.headingIcon = document.createElement('span');
    this.headingIcon.className = 'local-practice-data__heading-icon';
    this.headingIcon.setAttribute('aria-hidden', 'true');
    this.headingIcon.textContent = '⚠';
    this.headingText = document.createElement('span');
    this.headingEl.append(this.headingIcon, this.headingText);

    this.leadEl = document.createElement('p');
    this.leadEl.className = 'local-practice-data__lead';
    this.leadEl.hidden = true;
    this.leadEl.dataset.testid = 'local-practice-data-overwrite-lead';

    this.previewEl = document.createElement('div');
    this.previewEl.className = 'local-practice-data__preview';
    this.previewEl.hidden = true;

    this.warningEl = document.createElement('p');
    this.warningEl.className = 'local-practice-data__warning';
    this.warningEl.hidden = true;

    this.infoEl = document.createElement('p');
    this.infoEl.className = 'local-practice-data__info';
    this.infoEl.hidden = true;
    this.infoEl.dataset.testid = 'local-practice-data-gain-info';

    this.confirmRow = document.createElement('label');
    this.confirmRow.className = 'local-practice-data__confirm';
    this.confirmRow.hidden = true;
    this.confirmCheck = document.createElement('input');
    this.confirmCheck.type = 'checkbox';
    this.confirmCheck.dataset.testid = 'local-practice-data-confirm-check';
    this.confirmCheck.addEventListener('change', () => this._syncConfirmBtn());
    this.confirmText = document.createElement('span');
    this.confirmRow.append(this.confirmCheck, this.confirmText);

    this.confirmActions = document.createElement('div');
    this.confirmActions.className = 'local-practice-data__confirm-actions';
    this.confirmActions.hidden = true;

    this.cancelBtn = document.createElement('button');
    this.cancelBtn.type = 'button';
    this.cancelBtn.className = 'local-practice-data__btn local-practice-data__btn--ghost';
    this.cancelBtn.dataset.testid = 'local-practice-data-cancel';
    this.cancelBtn.addEventListener('click', () => this._resetImportPreview());

    this.confirmBtn = document.createElement('button');
    this.confirmBtn.type = 'button';
    this.confirmBtn.className =
      'local-practice-data__btn local-practice-data__btn--danger';
    this.confirmBtn.dataset.testid = 'local-practice-data-confirm';
    this.confirmBtn.disabled = true;
    this.confirmBtn.addEventListener('click', () => void this._onConfirmImport());

    this.retryBtn = document.createElement('button');
    this.retryBtn.type = 'button';
    this.retryBtn.className = 'local-practice-data__btn local-practice-data__btn--ghost';
    this.retryBtn.dataset.testid = 'local-practice-data-retry';
    this.retryBtn.hidden = true;
    this.retryBtn.addEventListener('click', () => this._onPickFile());

    this.importStatusEl = document.createElement('p');
    this.importStatusEl.className = 'local-practice-data__status';
    this.importStatusEl.dataset.testid = 'local-practice-data-import-status';
    this.importStatusEl.hidden = true;

    this.confirmActions.append(this.cancelBtn, this.confirmBtn);
    this.importBody.append(
      this.importBtn,
      this.importStatusEl,
      this.headingEl,
      this.leadEl,
      this.previewEl,
      this.warningEl,
      this.infoEl,
      this.confirmRow,
      this.confirmActions,
      this.retryBtn
    );
    this.importCard.append(this.importHeadBtn, this.importBody);

    this.root.append(this.exportCard, this.importCard, this.fileInput);
    this._icloudAutoBackupCardUI = new IcloudAutoBackupCardUI(this.root, {
      storage: this._storage,
      desktopShell: opts.desktopShell,
      onRestoreJson: (json) => this.loadBackupTextForRestore(json)
    });
    mountRoot.appendChild(this.root);

    /** @type {import('../core/practiceBackup/practiceBackupSnapshot.js').PracticeBackupSnapshot | null} */
    this._pendingSnapshot = null;
    this._needsOverwriteConfirm = false;
    this._importInFlight = false;
    this._destroyed = false;

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshStaticCopy());
    this._refreshStaticCopy();
  }

  destroy() {
    this._destroyed = true;
    this._unsubLocale?.();
    this._icloudAutoBackupCardUI?.destroy();
    this.root.remove();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .local-practice-data { margin: 12px 0 4px; display: flex; flex-direction: column; gap: 8px; }
      .local-practice-data__btn {
        font: inherit; font-size: 13px; padding: 8px 12px; border-radius: 12px;
        border: 1px solid rgba(139,115,85,.22); background: rgba(255,252,245,.85);
        color: #4a3a28; cursor: pointer;
      }
      .local-practice-data__btn:hover { background: rgba(255,252,245,1); }
      .local-practice-data__btn--ghost { background: transparent; }
      .local-practice-data__btn--stats-export {
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        border-color: ${SECONDARY_BTN_BORDER};
      }
      .local-practice-data__btn--stats-export:hover { background: ${SECONDARY_BTN_BG_HOVER}; }
      .local-practice-data__btn--stats-export:lang(ja),
      .local-practice-data__status:lang(ja) {
        word-break: auto-phrase; overflow-wrap: anywhere; line-break: strict;
      }
      .local-practice-data__btn--danger {
        border-color: rgba(160,64,48,.35); background: rgba(160,64,48,.12); color: #6b2e24;
      }
      .local-practice-data__btn--danger:disabled { opacity: .45; cursor: not-allowed; }
      .local-practice-data__card {
        border-radius: 12px;
        border: 1px solid rgba(139,115,85,.14); background: rgba(255,252,245,.55);
        font-size: 13px; line-height: 1.45; color: #4a3a28;
        overflow: hidden;
      }
      .local-practice-data__card-head {
        display: flex; align-items: center; justify-content: space-between;
        width: 100%; padding: 10px 12px; border: none; background: transparent;
        font: inherit; font-size: 13px; font-weight: 650; color: #4a3a28;
        cursor: pointer; text-align: left;
      }
      .local-practice-data__card-head::after {
        content: '▾'; font-size: 11px; opacity: .55; transition: transform 160ms ease;
      }
      .local-practice-data__card.is-expanded .local-practice-data__card-head::after {
        transform: rotate(180deg);
      }
      .local-practice-data__card-body {
        padding: 0 12px 12px; display: flex; flex-direction: column; gap: 8px;
      }
      .local-practice-data__status[data-kind="error"] { color: #6b2e24; }
      .local-practice-data__heading {
        display: flex; gap: 8px; align-items: flex-start;
        margin: 0; font-weight: 650; color: var(--samatia-notice-error-text);
      }
      .local-practice-data__heading-icon { flex: none; }
      .local-practice-data__lead { margin: 0; }
      .local-practice-data__warning {
        margin: 0; padding: 8px 10px; border-radius: 10px;
        background: rgba(200,140,40,.12); border: 1px solid rgba(200,140,40,.25);
      }
      .local-practice-data__info {
        margin: 0; padding: 8px 10px; border-radius: 10px;
        background: rgba(90,120,150,.08); border: 1px solid rgba(90,120,150,.18);
      }
      .local-practice-data__preview table { width: 100%; border-collapse: collapse; margin: 0; font-size: 12px; }
      .local-practice-data__preview th, .local-practice-data__preview td {
        text-align: left; padding: 4px 6px; border-bottom: 1px solid rgba(139,115,85,.12);
      }
      .local-practice-data__preview td.import-accent { font-weight: 600; color: #5a4028; }
      .local-practice-data__confirm { display: flex; gap: 8px; align-items: flex-start; margin: 0; }
      .local-practice-data__confirm-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    `;
    document.head.appendChild(style);
  }

  _refreshStaticCopy() {
    this.exportHeadBtn.textContent = t('LOCAL_DATA_EXPORT_BTN');
    this.importHeadBtn.textContent = t('LOCAL_DATA_IMPORT_BTN');
    this.exportBtn.textContent = t('LOCAL_DATA_EXPORT_BTN');
    this.statsExportBtn.textContent = t('T142_STATS_EXPORT_BTN');
    this.importBtn.textContent = t('LOCAL_DATA_IMPORT_BTN');
    this.cancelBtn.textContent = t('LOCAL_DATA_IMPORT_CANCEL');
    this.confirmBtn.textContent = this._needsOverwriteConfirm
      ? t('LOCAL_DATA_IMPORT_CONFIRM_OVERWRITE')
      : t('LOCAL_DATA_IMPORT_CONFIRM');
    this.confirmText.textContent = t('LOCAL_DATA_IMPORT_ACK');
    this.headingText.textContent = t('LOCAL_DATA_IMPORT_OVERWRITE_TITLE');
    this.leadEl.textContent = t('LOCAL_DATA_IMPORT_OVERWRITE_LEAD');
    this.retryBtn.textContent = t('LOCAL_DATA_IMPORT_RETRY');
  }

  _setExportExpanded(expanded) {
    this._exportExpanded = expanded;
    this.exportBody.hidden = !expanded;
    this.exportCard.classList.toggle('is-expanded', expanded);
    this.exportHeadBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  }

  _setImportExpanded(expanded) {
    this._importExpanded = expanded;
    this.importBody.hidden = !expanded;
    this.importCard.classList.toggle('is-expanded', expanded);
    this.importHeadBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  }

  _toggleExportCard() {
    this._setExportExpanded(!this._exportExpanded);
  }

  _toggleImportCard() {
    this._setImportExpanded(!this._importExpanded);
  }

  _clearExportStatus() {
    this.exportStatusEl.hidden = true;
    this.exportStatusEl.textContent = '';
    this.exportStatusEl.dataset.kind = '';
  }

  _showExportStatus(message, kind = 'ok') {
    this._resetImportPreview();
    this._setExportExpanded(true);
    this.exportStatusEl.hidden = false;
    this.exportStatusEl.dataset.kind = kind;
    this.exportStatusEl.textContent = message;
  }

  _onExport() {
    void (async () => {
      try {
        const exported = await downloadPracticeExport(this._storage);
        const count = exported?.recordSummary?.totalItems ?? 0;
        const time = formatIcloudBackupTimestamp(exported?.savedAt || new Date());
        const msg = count > 0
          ? t159Copy('T159_EXPORT_DONE_COUNT', { count, time })
          : t159Copy('T159_EXPORT_DONE_EMPTY', { time });
        this._showExportStatus(msg);
      } catch {
        this._showExportStatus(t('LOCAL_DATA_EXPORT_ERR'), 'error');
      }
    })();
  }

  _onStatsExport() {
    let ok = false;
    try {
      ok = exportSanitizedRetentionTelemetryJson(this._storage).ok === true;
    } catch {
      ok = false;
    }
    this.statsExportStatusEl.textContent = ok
      ? t('T142_STATS_EXPORT_DONE')
      : t('T142_STATS_EXPORT_ERR');
    this.statsExportStatusEl.hidden = false;
  }

  _onPickFile() {
    this._setImportExpanded(true);
    this._clearExportStatus();
    this.fileInput.value = '';
    this.fileInput.click();
  }

  async _onFileSelected() {
    const file = this.fileInput.files?.[0];
    if (!file) return;
    this._setImportExpanded(true);
    this._clearExportStatus();
    let text = '';
    try {
      text = await file.text();
    } catch {
      this._showImportError(t('LOCAL_DATA_IMPORT_ERR_READ'));
      return;
    }
    this.loadBackupTextForRestore(text);
  }

  /**
   * Load raw backup JSON text (from file picker or iCloud Drive folder) through
   * full integrity validation and overwrite confirmation preview.
   * @param {string} text
   */
  loadBackupTextForRestore(text) {
    this._setImportExpanded(true);
    this._clearExportStatus();
    const validated = validatePracticeImportPayload(text);
    if (!validated.ok) {
      const msg =
        validated.messageKey === 'LOCAL_DATA_IMPORT_ERR_INTEGRITY' ||
        validated.messageKey === 'LOCAL_DATA_IMPORT_ERR_TOO_LARGE'
          ? t159Copy(validated.messageKey)
          : t(validated.messageKey);
      this._showImportError(msg);
      return false;
    }
    this._pendingSnapshot = validated.snapshot;
    this._needsOverwriteConfirm = hasLocalPracticeData(this._storage, validated.snapshot);
    this._showPreview(validated.snapshot);
    return true;
  }

  /**
   * @param {import('../core/practiceBackup/practiceBackupSnapshot.js').PracticeBackupSnapshot} snapshot
   */
  _showPreview(snapshot) {
    this._setImportExpanded(true);
    this.importStatusEl.hidden = true;
    this.retryBtn.hidden = true;
    this.previewEl.hidden = false;
    this.previewEl.replaceChildren();

    const overwrite = this._needsOverwriteConfirm;
    this.headingEl.hidden = !overwrite;
    this.leadEl.hidden = !overwrite;

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const label of [
      t('LOCAL_DATA_IMPORT_COL_CATEGORY'),
      ...(this._needsOverwriteConfirm
        ? [t('LOCAL_DATA_IMPORT_COL_LOCAL'), t('LOCAL_DATA_IMPORT_COL_FILE')]
        : [t('LOCAL_DATA_IMPORT_COL_COUNT')])
    ]) {
      const th = document.createElement('th');
      th.textContent = label;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    const summary = summarizePracticeSnapshot(snapshot);
    const compare = this._needsOverwriteConfirm
      ? comparePracticeImportCounts(this._storage, snapshot)
      : null;

    summary.forEach((row, i) => {
      const tr = document.createElement('tr');
      const name = document.createElement('td');
      name.textContent = t(`LOCAL_DATA_CAT_${row.id.toUpperCase()}`);
      tr.appendChild(name);

      if (compare) {
        const localTd = document.createElement('td');
        localTd.textContent = this._formatCount(compare[i].localCount);
        tr.appendChild(localTd);
        const importTd = document.createElement('td');
        importTd.className = 'import-accent';
        importTd.textContent = this._formatCount(compare[i].importCount);
        tr.appendChild(importTd);
      } else {
        const countTd = document.createElement('td');
        countTd.textContent = this._formatCount(row.count);
        tr.appendChild(countTd);
      }
      tbody.appendChild(tr);
    });
    const savedTr = document.createElement('tr');
    const savedName = document.createElement('td');
    savedName.textContent = t('LOCAL_DATA_IMPORT_COL_SAVED_AT');
    savedTr.appendChild(savedName);
    const savedValue = document.createElement('td');
    savedValue.colSpan = compare ? 2 : 1;
    savedValue.className = 'import-accent';
    savedValue.textContent = formatPracticeImportSavedAt(
      snapshot.savedAt,
      () => new Date(),
      t
    );
    savedTr.appendChild(savedValue);
    tbody.appendChild(savedTr);
    table.appendChild(tbody);
    this.previewEl.appendChild(table);

    const lossRisk = importHasDataLossRisk(this._storage, snapshot);
    this.warningEl.hidden = !lossRisk;
    if (lossRisk) {
      this.warningEl.textContent = t('LOCAL_DATA_IMPORT_LOSS_WARNING');
    }
    const gain = importHasDataGain(this._storage, snapshot);
    this.infoEl.hidden = !gain;
    if (gain) {
      this.infoEl.textContent = t('LOCAL_DATA_IMPORT_GAIN_INFO');
    }

    this.confirmRow.hidden = !this._needsOverwriteConfirm;
    this.confirmCheck.checked = false;
    this.confirmActions.hidden = false;
    this.confirmBtn.disabled = this._needsOverwriteConfirm;
    this._refreshStaticCopy();
  }

  /**
   * @param {number | null} count
   */
  _formatCount(count) {
    if (count == null) return t('LOCAL_DATA_COUNT_INCLUDED');
    return String(count);
  }

  _showImportError(message) {
    this._setImportExpanded(true);
    this.previewEl.hidden = true;
    this.headingEl.hidden = true;
    this.leadEl.hidden = true;
    this.warningEl.hidden = true;
    this.infoEl.hidden = true;
    this.confirmRow.hidden = true;
    this.confirmActions.hidden = true;
    this.importStatusEl.hidden = false;
    this.importStatusEl.dataset.kind = 'error';
    this.importStatusEl.textContent = message;
    this.retryBtn.hidden = false;
    this._pendingSnapshot = null;
  }

  _resetImportPreview() {
    this._pendingSnapshot = null;
    this._needsOverwriteConfirm = false;
    this.confirmCheck.checked = false;
    this.confirmBtn.disabled = true;
    this.previewEl.replaceChildren();
    this.previewEl.hidden = true;
    this.headingEl.hidden = true;
    this.leadEl.hidden = true;
    this.warningEl.hidden = true;
    this.infoEl.hidden = true;
    this.importStatusEl.hidden = true;
    this.retryBtn.hidden = true;
    this.confirmActions.hidden = true;
    this.confirmRow.hidden = true;
  }

  _syncConfirmBtn() {
    if (!this._needsOverwriteConfirm) {
      this.confirmBtn.disabled = false;
      return;
    }
    this.confirmBtn.disabled = !this.confirmCheck.checked;
  }

  async _onConfirmImport() {
    if (!this._pendingSnapshot || this._importInFlight || this._destroyed) return;
    // In-flight lock: a double click (or Enter repeat) must not import twice
    // or fire onImported twice while the atomic restore is still running.
    this._importInFlight = true;
    this.confirmBtn.disabled = true;
    this.cancelBtn.disabled = true;
    let result;
    try {
      result = await importPracticeSnapshotAtomic(
        this._storage,
        this._pendingSnapshot
      );
    } catch {
      result = { ok: false };
    } finally {
      this._importInFlight = false;
      this.cancelBtn.disabled = false;
      this._syncConfirmBtn();
    }
    if (this._destroyed) return;
    if (!result.ok) {
      // storage_full already reaches here as a controlled reason from
      // importPracticeSnapshotAtomic (QuotaExceededError is mapped upstream and
      // the prior data is rolled back). Show the dedicated gentle notice
      // instead of the generic write-failure copy.
      this._showImportError(
        result.reason === PRACTICE_BACKUP_ROLLBACK_INCOMPLETE_REASON
          ? practiceBackupRollbackIncompleteCopy()
          : result.reason === PRACTICE_BACKUP_STORAGE_FULL_REASON
            ? t('LOCAL_DATA_IMPORT_ERR_STORAGE_FULL')
            : t('LOCAL_DATA_IMPORT_ERR_WRITE')
      );
      return;
    }
    this._resetImportPreview();
    this._setImportExpanded(true);
    this.importStatusEl.hidden = false;
    this.importStatusEl.dataset.kind = 'ok';
    this.importStatusEl.textContent = t('LOCAL_DATA_IMPORT_DONE');
    const restoredCount = result?.recordSummary?.totalItems ?? 0;
    this.importStatusEl.dataset.restoredCount = String(restoredCount);
    this._onImported?.();
  }
}

export { PRACTICE_DATA_CATEGORY_DEFS };

/**
 * Default localStorage, or null when the browser blocks site data (reading the
 * localStorage property itself throws SecurityError) or it is unavailable.
 * @returns {Storage | null}
 */
function defaultLocalStorageOrNull() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}
