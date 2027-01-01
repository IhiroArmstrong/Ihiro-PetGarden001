/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import { showFreeUserPaidFeatureNotice } from './freeUserPaidFeatureNotice.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import {
  AMBIENT_TRACK_OFF,
  AMBIENT_TRACKS
} from '../audio/AmbientSoundscapeController.js';
import {
  createCustomRitual,
  deleteCustomRitual,
  lastCustomRitualLoadWarnings,
  readCustomRitualLibrary,
  updateCustomRitual
} from '../core/customRitual/customRitualStore.js';
import { CUSTOM_RITUAL_REJECT } from '../core/customRitual/customRitualSchema.js';
import {
  CUSTOM_RITUAL_FILE_ERROR,
  MAX_SINGLE_RITUAL_FILE_BYTES,
  parseSingleCustomRitualFile,
  serializeSingleCustomRitualFile,
  sortCustomRituals
} from '../core/customRitual/customRitualFileIoAndSort.js';
import {
  normalizeCustomRitualSortMode,
  sortCustomRitualLibraryItems
} from '../core/customRitualSort.js';
import { hasCustomRitualAccess } from '../core/customRitual/customRitualAccess.js';
import {
  buildPersonalRitualBuilderTemplates,
  buildPersonalRitualScenePresets,
  ensureCustomRitualStarters
} from '../core/customRitual/customRitualStarters.js';
import {
  consumePaidFeatureTrial,
  getPaidFeatureTrialState
} from '../core/paidFeatureTrialCounter.js';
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
import {
  createCustomRitualCloudShare,
  getCustomRitualShareRecord,
  revokeCustomRitualCloudShare
} from '../core/customRitual/customRitualShareClient.js';
import { CustomRitualSharePreviewUI } from './customRitualSharePreviewUI.js';
import { openSocialShareSheet } from './SocialShareSheetUI.js';
import {
  CUSTOM_RITUAL_SHARE_CARD_FILENAME,
  buildCustomRitualShareCardCanvas,
  publicCustomRitualShareUrl,
  socialShareK3Text
} from './socialShareK3Surfaces.js';
import { buildCustomRitualShareClipboardText } from '../core/customRitual/customRitualShareSiteBacklink.js';
import shareClipboardFallbackSlice from '../locales/slices/custom-ritual-share-clipboard-fallback.json' with { type: 'json' };
import personalRitualBuilderSlice from '../locales/slices/personal-ritual-builder-ui.json' with { type: 'json' };
import {
  buildCustomRitualCircleShareCard,
  validateCustomRitualCircleShareSteps
} from '../core/customRitualCircleBridge.js';
import {
  buildUserCopyFromRitual,
  customRitualLocaleFromUiLocale,
  defaultStepForKind,
  buildCustomRitualDirectLink,
  moveStepInList,
  rejectReasonToMessageKey,
  removeStepInList,
  CUSTOM_RITUAL_EDITOR_MAX_STEPS,
  CUSTOM_RITUAL_EDITOR_STEP_KINDS
} from '../core/customRitual/customRitualsLibraryEditorLogic.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { Z } from './zIndexLayers.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';

const STYLE_ID = 'custom-rituals-library-panel-styles-v1';
const FADE_MS = 220;
/** Ignore a repeat "Copy as mine" click on the same starter within this window. */
const COPY_STARTER_DOUBLE_CLICK_MS = 800;
/** Queue #16: hidden file input accepts the single-practice file and plain .json. */
const PRACTICE_FILE_ACCEPT = '.samatia-practice.json,.json,application/json';
/** T134-K4: free-trial feature id for My Personal Rituals (T134-K2 counter). */
export const PERSONAL_RITUALS_TRIAL_FEATURE_ID = 'personal_rituals';

/**
 * Library sort choices (view only). Recent is the session default; Most used and
 * Name (A–Z) come from core/customRitualSort.js. My order / Duration stay
 * available from the earlier queue #16 wiring.
 */
const LIBRARY_SORT_UI_MODES = Object.freeze([
  'recent',
  'most_used',
  'title',
  'duration',
  'manual'
]);
const LIBRARY_SORT_DEFAULT = 'recent';

const SORT_OPTION_KEYS = Object.freeze({
  manual: 'CUSTOM_RITUAL_FILE_SORT_MANUAL',
  recent: 'CUSTOM_RITUALS_LIBRARY_SORT_RECENT',
  most_used: 'CUSTOM_RITUALS_LIBRARY_SORT_MOST_USED',
  title: 'CUSTOM_RITUALS_LIBRARY_SORT_NAME',
  duration: 'CUSTOM_RITUAL_FILE_SORT_DURATION'
});

/**
 * @param {unknown[]} rituals
 * @param {string} mode
 * @param {string} locale
 */
function orderLibraryRituals(rituals, mode, locale) {
  if (mode === 'manual' || mode === 'duration') {
    return sortCustomRituals(rituals, mode);
  }
  return sortCustomRitualLibraryItems(
    rituals,
    mode === 'title' ? 'name' : normalizeCustomRitualSortMode(mode),
    { locale }
  );
}

/**
 * Queue #16: every parseSingleCustomRitualFile rejection maps to gentle copy.
 * Unknown codes fall back to the invalid-file line; raw errors never surface.
 */
const FILE_IMPORT_ERROR_KEYS = Object.freeze({
  [CUSTOM_RITUAL_FILE_ERROR.TOO_LARGE]: 'CUSTOM_RITUAL_FILE_ERR_TOO_LARGE',
  [CUSTOM_RITUAL_FILE_ERROR.AUDIO_BYTES]: 'CUSTOM_RITUAL_FILE_ERR_AUDIO',
  [CUSTOM_RITUAL_FILE_ERROR.EMPTY_STEPS]: 'CUSTOM_RITUAL_FILE_ERR_EMPTY_STEPS',
  [CUSTOM_RITUAL_FILE_ERROR.TOO_MANY_STEPS]: 'CUSTOM_RITUAL_FILE_ERR_TOO_MANY_STEPS',
  [CUSTOM_RITUAL_FILE_ERROR.NOT_STRING]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.EMPTY]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.PARSE]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.STRUCTURE]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.KIND]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.SCHEMA_VERSION]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.RITUAL_SCHEMA_VERSION]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.TITLE]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.LOCALE]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.STEPS]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.INVALID_STEP_KIND]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.INVALID_DURATION]: 'CUSTOM_RITUAL_FILE_ERR_INVALID',
  [CUSTOM_RITUAL_FILE_ERROR.INVALID_STEP]: 'CUSTOM_RITUAL_FILE_ERR_INVALID'
});

/**
 * @param {unknown} errorCode
 * @returns {string}
 */
export function customRitualFileImportErrorKey(errorCode) {
  if (typeof errorCode !== 'string') return 'CUSTOM_RITUAL_FILE_ERR_INVALID';
  return FILE_IMPORT_ERROR_KEYS[errorCode] ?? 'CUSTOM_RITUAL_FILE_ERR_INVALID';
}

/**
 * Default browser download: Blob + object URL + temporary anchor click.
 * @param {{ filename: string, json: string }} file
 */
function downloadPracticeFileInBrowser(file) {
  const blob = new Blob([file.json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body?.appendChild?.(anchor);
    anchor.click();
    anchor.remove?.();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/**
 * @typedef {'list' | 'editor'} CustomRitualsView
 */

/**
 * Testie T51 P2-1: the share link exists, only the automatic clipboard write
 * failed. Read straight from the dedicated slice so the copy resolves even
 * when the generated locale slice index has not been regenerated.
 * @returns {string}
 */
function shareClipboardFallbackCopy() {
  const key = 'CUSTOM_RITUALS_SHARE_CLIPBOARD_FALLBACK';
  const locale = getLocale();
  const pack =
    shareClipboardFallbackSlice[locale] && typeof shareClipboardFallbackSlice[locale] === 'object'
      ? shareClipboardFallbackSlice[locale]
      : shareClipboardFallbackSlice.en;
  const text = pack?.[key];
  if (typeof text === 'string' && text) return text;
  return shareClipboardFallbackSlice.en[key];
}

/**
 * T152-K2: lookup Personal Ritual Builder UI copy from its independent slice.
 * @param {string} key
 * @returns {string}
 */
function tBuilder(key) {
  const locale = getLocale();
  const table =
    personalRitualBuilderSlice[locale] && typeof personalRitualBuilderSlice[locale] === 'object'
      ? personalRitualBuilderSlice[locale]
      : personalRitualBuilderSlice.en;
  if (typeof table?.[key] === 'string') return table[key];
  return personalRitualBuilderSlice.en[key] ?? key;
}

export class CustomRitualsLibraryPanelUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {Storage | null} [handlers.storage]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    this._open = false;
    /** @type {CustomRitualsView} */
    this._view = 'list';
    /** @type {string | null} */
    this._editingId = null;
    /** @type {import('../core/customRitual/customRitualSchema.js').CustomRitualStep[]} */
    this._draftSteps = [];
    this._pendingDelete = false;
    this._shareBusy = false;
    /** @type {VoiceInputChrome | null} */
    this._titleVoiceInputChrome = null;
    /** @type {VoiceInputChrome[]} */
    this._stepVoiceInputChromes = [];
    this._createShare = handlers.createShare ?? createCustomRitualCloudShare;
    /** In-memory session choice; resets to Recent on reload. */
    /** @type {'recent' | 'most_used' | 'title' | 'duration' | 'manual'} */
    this._sortMode = LIBRARY_SORT_DEFAULT;
    /** @type {{ key: string, kind: 'ok' | 'error' } | null} */
    this._fileIoStatus = null;
    this._downloadPracticeFile =
      handlers.downloadPracticeFile ?? downloadPracticeFileInBrowser;
    this._revokeShare = handlers.revokeShare ?? revokeCustomRitualCloudShare;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      testId: 'custom-rituals-library-backdrop',
      zIndex: Z.PANEL,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this.close()
    });

    this.root = createGlassCard({
      id: 'custom-rituals-library-panel',
      className: 'custom-rituals-library-panel',
      deck: true
    });
    this.root.hidden = true;
    this.root.dataset.testid = 'custom-rituals-library-panel';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'custom-rituals-library-title');

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'custom-rituals-library-title';
    this.titleEl.className = 'custom-rituals-library-panel__title';

    this.errorEl = document.createElement('p');
    this.errorEl.className = 'custom-rituals-library-panel__error';
    this.errorEl.hidden = true;
    this.errorEl.dataset.testid = 'custom-rituals-library-error';

    this.unlockBtn = document.createElement('button');
    this.unlockBtn.type = 'button';
    this.unlockBtn.className = 'custom-rituals-library-panel__primary-btn';
    this.unlockBtn.dataset.testid = 'custom-rituals-unlock-membership';
    this.unlockBtn.hidden = true;
    this.unlockBtn.addEventListener('click', () => this._openMembership());

    this.listView = document.createElement('div');
    this.listView.className = 'custom-rituals-library-panel__list-view';
    this.listView.dataset.testid = 'custom-rituals-library-list-view';

    this.listEl = document.createElement('ul');
    this.listEl.className = 'custom-rituals-library-panel__list';
    this.listEl.dataset.testid = 'custom-rituals-library-list';

    this.emptyEl = document.createElement('p');
    this.emptyEl.className = 'custom-rituals-library-panel__empty';
    this.emptyEl.dataset.testid = 'custom-rituals-library-empty';

    this.newBtn = document.createElement('button');
    this.newBtn.type = 'button';
    this.newBtn.className = 'custom-rituals-library-panel__primary-btn';
    this.newBtn.dataset.testid = 'custom-rituals-library-new';
    this.newBtn.addEventListener('click', () => {
      if (this._blockIfLocked()) return;
      this._openNewEditor();
    });

    this.importBtn = document.createElement('button');
    this.importBtn.type = 'button';
    this.importBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.importBtn.dataset.testid = 'custom-rituals-library-import';
    this.importBtn.addEventListener('click', () => this._showShareImport());

    this.listActionsEl = document.createElement('div');
    this.listActionsEl.className = 'custom-rituals-library-panel__list-actions-bar';
    // Queue #16: import one .samatia-practice.json file into the local library.
    this.importFileBtn = document.createElement('button');
    this.importFileBtn.type = 'button';
    this.importFileBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.importFileBtn.dataset.testid = 'custom-rituals-library-import-file';
    this.importFileBtn.addEventListener('click', () => this._choosePracticeFile());

    this.importFileInput = document.createElement('input');
    this.importFileInput.type = 'file';
    this.importFileInput.accept = PRACTICE_FILE_ACCEPT;
    this.importFileInput.hidden = true;
    this.importFileInput.dataset.testid = 'custom-rituals-library-import-file-input';
    this.importFileInput.addEventListener('change', () => {
      void this._onPracticeFileChosen();
    });

    this.listActionsEl.append(
      this.newBtn,
      this.importBtn,
      this.importFileBtn,
      this.importFileInput
    );

    // Queue #16: restrained list sort (view only; stored manual order is untouched).
    this.sortRowEl = document.createElement('div');
    this.sortRowEl.className = 'custom-rituals-library-panel__sort-row';
    this.sortRowEl.dataset.testid = 'custom-rituals-library-sort-row';
    this.sortLabelEl = document.createElement('label');
    this.sortLabelEl.className = 'custom-rituals-library-panel__sort-label';
    this.sortLabelEl.setAttribute('for', 'custom-rituals-library-sort');
    this.sortSelect = document.createElement('select');
    this.sortSelect.id = 'custom-rituals-library-sort';
    this.sortSelect.className = 'custom-rituals-library-panel__select';
    this.sortSelect.dataset.testid = 'custom-rituals-sort';
    this._sortOptions = LIBRARY_SORT_UI_MODES.map((mode) => {
      const opt = document.createElement('option');
      opt.value = mode;
      this.sortSelect.append(opt);
      return { mode, opt };
    });
    this.sortSelect.value = this._sortMode;
    this.sortSelect.addEventListener('change', () => {
      this._setSortMode(this.sortSelect.value);
    });
    this.sortRowEl.append(this.sortLabelEl, this.sortSelect);

    this.fileIoStatusEl = document.createElement('p');
    this.fileIoStatusEl.className = 'custom-rituals-library-panel__file-io-status';
    this.fileIoStatusEl.hidden = true;
    this.fileIoStatusEl.setAttribute('role', 'status');
    this.fileIoStatusEl.setAttribute('aria-live', 'polite');
    this.fileIoStatusEl.dataset.testid = 'custom-rituals-library-file-io-status';

    this.previewHost = document.createElement('div');
    this.previewHost.className = 'custom-rituals-library-panel__preview-host';
    this.previewHost.hidden = true;
    this.previewHost.dataset.testid = 'custom-rituals-library-preview-host';

    this.editorView = document.createElement('div');
    this.editorView.className = 'custom-rituals-library-panel__editor-view';
    this.editorView.dataset.testid = 'custom-rituals-library-editor-view';
    this.editorView.hidden = true;

    this.titleField = document.createElement('input');
    this.titleField.type = 'text';
    this.titleField.className = 'custom-rituals-library-panel__input';
    this.titleField.maxLength = 40;
    this.titleField.dataset.testid = 'custom-rituals-editor-title';

    this.titleHintEl = document.createElement('p');
    this.titleHintEl.className = 'custom-rituals-library-panel__title-hint';
    this.titleHintEl.dataset.testid = 'custom-rituals-editor-title-hint';

    this.ambientSelect = document.createElement('select');
    this.ambientSelect.className = 'custom-rituals-library-panel__select';
    this.ambientSelect.dataset.testid = 'custom-rituals-editor-ambient';

    this.stepsHeading = document.createElement('p');
    this.stepsHeading.className = 'custom-rituals-library-panel__subheading';

    this.stepsEl = document.createElement('div');
    this.stepsEl.className = 'custom-rituals-library-panel__steps';
    this.stepsEl.dataset.testid = 'custom-rituals-editor-steps';

    this.addStepKindSelect = document.createElement('select');
    this.addStepKindSelect.className = 'custom-rituals-library-panel__select';

    this.addStepBtn = document.createElement('button');
    this.addStepBtn.type = 'button';
    this.addStepBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.addStepBtn.dataset.testid = 'custom-rituals-editor-add-step';
    this.addStepBtn.addEventListener('click', () => this._addStep());

    this.deleteBar = document.createElement('div');
    this.deleteBar.className = 'custom-rituals-library-panel__delete-bar';
    this.deleteBar.hidden = true;
    this.deleteBar.dataset.testid = 'custom-rituals-delete-confirm';

    this.deleteConfirmText = document.createElement('p');
    this.deleteConfirmText.className = 'custom-rituals-library-panel__delete-text';

    this.deleteConfirmBtn = document.createElement('button');
    this.deleteConfirmBtn.type = 'button';
    this.deleteConfirmBtn.className = 'custom-rituals-library-panel__danger-btn';
    this.deleteConfirmBtn.dataset.testid = 'custom-rituals-delete-confirm-btn';
    this.deleteConfirmBtn.addEventListener('click', () => this._confirmDelete());

    this.deleteCancelBtn = document.createElement('button');
    this.deleteCancelBtn.type = 'button';
    this.deleteCancelBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.deleteCancelBtn.addEventListener('click', () => {
      this._pendingDelete = false;
      this.deleteBar.hidden = true;
    });

    this.deleteBtn = document.createElement('button');
    this.deleteBtn.type = 'button';
    this.deleteBtn.className = 'custom-rituals-library-panel__danger-btn';
    this.deleteBtn.dataset.testid = 'custom-rituals-editor-delete';
    this.deleteBtn.addEventListener('click', () => {
      if (!this._editingId) return;
      this._pendingDelete = true;
      this.deleteBar.hidden = false;
    });

    this.backBtn = document.createElement('button');
    this.backBtn.type = 'button';
    this.backBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.backBtn.dataset.testid = 'custom-rituals-editor-back';
    this.backBtn.addEventListener('click', () => this._showList());

    this.saveBtn = document.createElement('button');
    this.saveBtn.type = 'button';
    this.saveBtn.className = 'custom-rituals-library-panel__primary-btn';
    this.saveBtn.dataset.testid = 'custom-rituals-editor-save';
    this.saveBtn.addEventListener('click', () => this._saveEditor());

    this.copyDirectLinkEditorBtn = document.createElement('button');
    this.copyDirectLinkEditorBtn.type = 'button';
    this.copyDirectLinkEditorBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.copyDirectLinkEditorBtn.dataset.testid = 'custom-rituals-editor-direct-link';
    this.copyDirectLinkEditorBtn.hidden = true;
    this.copyDirectLinkEditorBtn.addEventListener('click', () => {
      if (this._editingId) void this._copyDirectLink(this._editingId, this.copyDirectLinkEditorBtn);
    });

    this.shareBtn = document.createElement('button');
    this.shareBtn.type = 'button';
    this.shareBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.shareBtn.dataset.testid = 'custom-rituals-editor-share';
    this.shareBtn.addEventListener('click', () => {
      if (this._editingId) this._shareRitualById(this._editingId);
    });

    this.revokeShareBtn = document.createElement('button');
    this.revokeShareBtn.type = 'button';
    this.revokeShareBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.revokeShareBtn.dataset.testid = 'custom-rituals-editor-revoke-share';
    this.revokeShareBtn.addEventListener('click', () => {
      if (this._editingId) this._revokeRitualById(this._editingId);
    });

    // Queue #15: share the saved practice into a Focus Circle as a short card sentence.
    this.circleShareBtn = document.createElement('button');
    this.circleShareBtn.type = 'button';
    this.circleShareBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.circleShareBtn.dataset.testid = 'custom-rituals-editor-circle-share';
    this.circleShareBtn.addEventListener('click', () => {
      if (this._editingId) void this._shareRitualToCircleById(this._editingId);
    });

    this.shareStatusEl = document.createElement('p');
    this.shareStatusEl.className = 'custom-rituals-library-panel__share-status';
    this.shareStatusEl.hidden = true;
    this.shareStatusEl.dataset.testid = 'custom-rituals-share-status';

    this.shareHintEl = document.createElement('p');
    this.shareHintEl.className = 'custom-rituals-library-panel__share-hint';
    this.shareHintEl.hidden = true;
    this.shareHintEl.dataset.testid = 'custom-rituals-share-user-ambient-hint';

    this.shareUrlRow = document.createElement('div');
    this.shareUrlRow.className = 'custom-rituals-library-panel__share-url-row';
    this.shareUrlRow.hidden = true;
    this._socialShareTarget = null;
    this._syncSocialShareButton();
    this.shareUrlRow.dataset.testid = 'custom-rituals-share-url-row';

    // Readonly textarea so the full share URL, including practiceShare=, wraps
    // into view instead of clipping inside a single-line input.
    this.shareUrlInput = document.createElement('textarea');
    this.shareUrlInput.rows = 2;
    this.shareUrlInput.readOnly = true;
    this.shareUrlInput.className =
      'custom-rituals-library-panel__input custom-rituals-library-panel__share-url';
    this.shareUrlInput.dataset.testid = 'custom-rituals-share-url';
    this.shareUrlInput.setAttribute('aria-label', 'Share link');
    this.shareUrlInput.setAttribute('spellcheck', 'false');
    this.shareUrlInput.addEventListener('click', () => this.shareUrlInput.select());
    this.shareUrlInput.addEventListener('focus', () => this.shareUrlInput.select());

    this.copyShareBtn = document.createElement('button');
    this.copyShareBtn.type = 'button';
    this.copyShareBtn.className = 'custom-rituals-library-panel__primary-btn';
    this.copyShareBtn.dataset.testid = 'custom-rituals-share-copy';
    this.copyShareBtn.addEventListener('click', () => this._copyShareUrl());
    // #30 K3: post the public https share link + a clean practice card via the
    // unified offline share sheet. Only shown for link shares (never for the
    // Focus Circle sentence, never for the private .samatia-practice.json file).
    this.socialShareBtn = document.createElement('button');
    this.socialShareBtn.type = 'button';
    this.socialShareBtn.className = 'custom-rituals-library-panel__secondary-btn';
    this.socialShareBtn.dataset.testid = 'custom-rituals-share-social';
    this.socialShareBtn.hidden = true;
    this.socialShareBtn.addEventListener('click', () => this._openSocialShare());
    this._socialShareTarget = null;
    this.shareUrlRow.append(this.shareUrlInput, this.copyShareBtn, this.socialShareBtn);

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'custom-rituals-library-panel__close';
    this.closeBtn.dataset.testid = 'custom-rituals-library-close';
    this.closeBtn.addEventListener('click', () => this.close());

    this.deleteBar.append(
      this.deleteConfirmText,
      this.deleteConfirmBtn,
      this.deleteCancelBtn
    );

    const addStepRow = document.createElement('div');
    addStepRow.className = 'custom-rituals-library-panel__add-step-row';
    addStepRow.append(this.addStepKindSelect, this.addStepBtn);

    const editorActions = document.createElement('div');
    editorActions.className = 'custom-rituals-library-panel__editor-actions';
    this.editorActionsEl = editorActions;
    editorActions.append(
      this.backBtn,
      this.saveBtn,
      this.copyDirectLinkEditorBtn,
      this.shareBtn,
      this.circleShareBtn,
      this.revokeShareBtn,
      this.deleteBtn
    );

    this.editorView.append(
      this.titleField,
      this.ambientSelect,
      this.titleHintEl,
      this.stepsHeading,
      this.stepsEl,
      addStepRow,
      this.deleteBar
    );

    // T134-K4: four scene presets (built on demand, never stored as starters).
    this.sceneSectionEl = document.createElement('section');
    this.sceneSectionEl.className = 'custom-rituals-library-panel__scenes';
    this.sceneSectionEl.dataset.testid = 'custom-rituals-scene-presets';
    this.sceneHeadingEl = document.createElement('p');
    this.sceneHeadingEl.className =
      'custom-rituals-library-panel__subheading custom-rituals-library-panel__scenes-heading';
    this.sceneTrialEl = document.createElement('p');
    this.sceneTrialEl.className = 'custom-rituals-library-panel__scene-trial';
    this.sceneTrialEl.dataset.testid = 'custom-rituals-scene-trial';
    this.sceneTrialEl.setAttribute('role', 'status');
    this.sceneTrialEl.setAttribute('aria-live', 'polite');
    this.sceneListEl = document.createElement('ul');
    this.sceneListEl.className = 'custom-rituals-library-panel__scene-list';
    this.sceneSectionEl.append(
      this.sceneHeadingEl,
      this.sceneTrialEl,
      this.sceneListEl
    );

    // T152-K2: five curated starter templates for the visual ritual builder.
    this.templatesSectionEl = document.createElement('section');
    this.templatesSectionEl.className = 'custom-rituals-library-panel__templates';
    this.templatesSectionEl.dataset.testid = 'custom-rituals-builder-templates';
    this.templatesHeadingEl = document.createElement('p');
    this.templatesHeadingEl.className =
      'custom-rituals-library-panel__subheading custom-rituals-library-panel__templates-heading';
    this.templatesSubtitleEl = document.createElement('p');
    this.templatesSubtitleEl.className = 'custom-rituals-library-panel__templates-subtitle';
    this.templatesListEl = document.createElement('ul');
    this.templatesListEl.className = 'custom-rituals-library-panel__templates-list';
    this.templatesSectionEl.append(
      this.templatesHeadingEl,
      this.templatesSubtitleEl,
      this.templatesListEl
    );

    this.listView.append(
      this.sceneSectionEl,
      this.templatesSectionEl,
      this.sortRowEl,
      this.fileIoStatusEl,
      this.listEl,
      this.emptyEl,
      this.listActionsEl
    );

    this.headerEl = document.createElement('div');
    this.headerEl.className = 'custom-rituals-library-panel__header';
    this.headerEl.dataset.testid = 'custom-rituals-library-header';
    this.headerEl.append(
      this.titleEl,
      this.errorEl,
      this.shareStatusEl,
      this.shareHintEl,
      this.shareUrlRow,
      this.unlockBtn
    );

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'custom-rituals-library-panel__body';
    this.bodyEl.dataset.testid = 'custom-rituals-library-body';
    this.bodyEl.append(this.listView, this.editorView, this.previewHost);
    this.sharePreview = new CustomRitualSharePreviewUI(this.previewHost, {
      storage: this._storage,
      blockIfLocked: () => this._blockIfLocked(),
      blockImportIfLocked: () => this._blockPasteImportIfLocked(),
      onClose: () => this._showList(),
      onSaved: () => {
        this._setShareFeedback('ok', t('CUSTOM_RITUALS_PREVIEW_SAVED'));
        this._showList();
      }
    });

    this.footerEl = document.createElement('div');
    this.footerEl.className = 'custom-rituals-library-panel__footer';
    this.footerEl.dataset.testid = 'custom-rituals-library-footer';
    this.editorActionsEl.hidden = true;
    this.footerEl.append(this.closeBtn);
    this.footerEl.insertBefore(this.editorActionsEl, this.closeBtn);

    this.root.append(this.headerEl, this.bodyEl, this.footerEl);
    mountRoot.appendChild(this.root);

    // Voice input Batch 2 (B3): same Speak-to-type mic as Confide / Arrival.
    // VoiceInputChrome self-gates via canShowVoiceInputChrome (Electron macOS
    // wide only) and keeps en-US dictation; hidden chrome takes no layout.
    this._titleVoiceInputChrome = new VoiceInputChrome({
      textarea: this.titleField,
      mountParent: this.editorView,
      mountBefore: this.ambientSelect,
      testIdPrefix: 'custom-rituals-title-voice-input'
    });

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._buildAmbientOptions();
    this._buildAddStepKindOptions();
    this._refreshTexts();
  }

  isOpen() {
    return this._open;
  }

  open() {
    if (this._open) return;
    this._open = true;
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'custom-rituals-library-panel',
      dismiss: () => this.close()
    });
    this._ensureStarters();
    this._showList();
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    focusPanelOpenTarget(this.closeBtn);
    this.handlers.onOpen?.();
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS);
    // Stop any in-flight dictation; step mics are torn down, the persistent
    // title mic is only reset (it is reused when the editor reopens).
    this._titleVoiceInputChrome?.reset();
    this._destroyStepVoiceInputChromes();
    this.handlers.onClose?.();
  }

  /**
   * SC-10: mic for a grounding / reflection step text box. The box is prefilled
   * with the saved text, so Speak keeps it and appends (clearOnSpeak: false).
   * Tracked in _stepVoiceInputChromes for destroy on re-render / close / destroy.
   */
  _mountStepTextVoiceInputChrome(parent, textarea, index, kind) {
    const chrome = new VoiceInputChrome({
      textarea,
      mountParent: parent,
      testIdPrefix: 'custom-rituals-step-' + kind + '-voice-input-' + index,
      clearOnSpeak: false
    });
    this._stepVoiceInputChromes.push(chrome);
    return chrome;
  }

  /** Destroy every step-prompt VoiceInputChrome from the previous step render. */
  _destroyStepVoiceInputChromes() {
    for (const chrome of this._stepVoiceInputChromes) {
      chrome.destroy();
    }
    this._stepVoiceInputChromes = [];
  }

  _hasAccess() {
    return hasCustomRitualAccess({ storage: this._storage });
  }

  _openMembership() {
    try {
      showFreeUserPaidFeatureNotice();
    } catch {
      this.handlers.onMembership?.();
    }
  }

  /**
   * Unpaid / expired: soft Support Yin notice (not Membership card). Never silent.
   * @returns {boolean} true when the write/play action must stop
   */
  _blockIfLocked() {
    if (this._hasAccess()) {
      this.unlockBtn.hidden = true;
      return false;
    }
    this.errorEl.hidden = true;
    this.errorEl.textContent = '';
    this.unlockBtn.hidden = true;
    try {
      showFreeUserPaidFeatureNotice();
    } catch {
      /* notice is best-effort */
    }
    return true;
  }

  /** Scroll list/editor back and surface membership hint after a locked action. */
  _revealLockedMembershipFeedback() {
    if (this.bodyEl) this.bodyEl.scrollTop = 0;
    this.root.scrollTop = 0;
    this.errorEl.scrollIntoView({ block: 'nearest' });
    this.unlockBtn.scrollIntoView({ block: 'nearest' });
    try {
      this.unlockBtn.focus({ preventScroll: true });
    } catch {
      this.unlockBtn.focus();
    }
  }

  _clearError() {
    this.errorEl.hidden = true;
    this.errorEl.textContent = '';
    if (this._hasAccess()) this.unlockBtn.hidden = true;
  }

  _showError(reason) {
    const key = rejectReasonToMessageKey(reason) ?? 'CUSTOM_RITUALS_ERR_GENERIC';
    this.errorEl.textContent = t(key);
    this.errorEl.hidden = false;
  }

  _ensureStarters() {
    ensureCustomRitualStarters(
      this._storage,
      (key) => t(key),
      customRitualLocaleFromUiLocale(getLocale())
    );
  }

  _showList() {
    this._ensureStarters();
    this._view = 'list';
    this._editingId = null;
    this._draftSteps = [];
    this._destroyStepVoiceInputChromes();
    this._titleVoiceInputChrome?.reset();
    this._pendingDelete = false;
    this.deleteBar.hidden = true;
    this._clearError();
    this._clearFileIoStatus();
    this.listView.hidden = false;
    this.editorView.hidden = true;
    this.editorActionsEl.hidden = true;
    if (this.previewHost) this.previewHost.hidden = true;
    this._renderList();
  }

  _showSharePreviewHost() {
    this._destroyStepVoiceInputChromes();
    this._clearShareContext();
    this._view = 'preview';
    this.listView.hidden = true;
    this.editorView.hidden = true;
    this.editorActionsEl.hidden = true;
    this.previewHost.hidden = false;
  }

  /**
   * Deep-link / Electron `practiceShare` entry. Opens the library then loads preview.
   * Unpaid: never show title/steps/ambient — soft Support Yin notice only (PO 2026-12-21).
   * @param {string} shareId
   */
  openPracticeShare(shareId) {
    if (!this._open) this.open();
    if (!this._hasAccess()) {
      this._showList();
      try {
        showFreeUserPaidFeatureNotice();
      } catch {
        /* notice is best-effort */
      }
      return;
    }
    this._showSharePreviewHost();
    void this.sharePreview.openByShareId(shareId);
  }

  _showShareImport() {
    if (!this._open) this.open();
    this._showSharePreviewHost();
    this.sharePreview.showPasteForm();
  }

  /**
   * Pasted link / code import: unpaid users stop before the cloud GET and before
   * the preview card, with the same soft notice as the deep-link entry.
   * @returns {boolean} true when the import must stop
   */
  _blockPasteImportIfLocked() {
    if (this._hasAccess()) return false;
    this._showList();
    try {
      showFreeUserPaidFeatureNotice();
    } catch {
      /* notice is best-effort */
    }
    return true;
  }

  _openNewEditor() {
    if (this._blockIfLocked()) return;
    this._view = 'editor';
    this._editingId = null;
    this._draftSteps = [];
    this._pendingDelete = false;
    this.deleteBar.hidden = true;
    this._clearError();
    this.titleField.value = t('CUSTOM_RITUALS_NEW_DEFAULT_TITLE');
    this.ambientSelect.value = AMBIENT_TRACK_OFF;
    this.listView.hidden = true;
    this.editorView.hidden = false;
    this.editorActionsEl.hidden = false;
    if (this.previewHost) this.previewHost.hidden = true;
    this.deleteBtn.hidden = true;
    this.copyDirectLinkEditorBtn.hidden = true;
    this.shareBtn.hidden = true;
    this.circleShareBtn.hidden = true;
    this.revokeShareBtn.hidden = true;
    this._renderStepsEditor();
  }

  /**
   * T152-K2: Load one of the five curated starter templates into the visual
   * builder so the user can freely rename it and adjust any step before saving.
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitual} template
   */
  _openTemplateEditor(template) {
    if (this._blockIfLocked()) return;
    if (!template || !Array.isArray(template.steps)) return;
    this._view = 'editor';
    this._editingId = null;
    this._draftSteps = template.steps.map((s) => ({ ...s }));
    this._pendingDelete = false;
    this.deleteBar.hidden = true;
    this._clearError();
    this.titleField.value = template.title || t('CUSTOM_RITUALS_NEW_DEFAULT_TITLE');
    this.ambientSelect.value = template.ambientSoundId ?? AMBIENT_TRACK_OFF;
    this.listView.hidden = true;
    this.editorView.hidden = false;
    this.editorActionsEl.hidden = false;
    if (this.previewHost) this.previewHost.hidden = true;
    this.deleteBtn.hidden = true;
    this.copyDirectLinkEditorBtn.hidden = true;
    this.shareBtn.hidden = true;
    this.circleShareBtn.hidden = true;
    this.revokeShareBtn.hidden = true;
    this._renderStepsEditor();
  }

  /**
   * @param {string} id
   */
  _openEditEditor(id) {
    if (this._blockIfLocked()) return;
    const library = readCustomRitualLibrary(this._storage);
    const ritual = library.rituals.find((r) => r.id === id);
    if (!ritual) return;
    this._view = 'editor';
    this._editingId = id;
    this._draftSteps = ritual.steps.map((s) => ({ ...s }));
    this._pendingDelete = false;
    this.deleteBar.hidden = true;
    this._clearError();
    this.titleField.value = ritual.title;
    this.ambientSelect.value = ritual.ambientSoundId ?? AMBIENT_TRACK_OFF;
    this.listView.hidden = true;
    this.editorView.hidden = false;
    this.editorActionsEl.hidden = false;
    if (this.previewHost) this.previewHost.hidden = true;
    this.deleteBtn.hidden = ritual.origin === 'starter';
    this._syncEditorShareButtons();
    this._renderStepsEditor();
  }

  /**
   * T134-K4 trial access for scene presets only. Paid users always pass;
   * unpaid users pass while free tries remain (T134-K2 counter). The existing
   * entitlement gate for the rest of the library is unchanged.
   */
  _scenePresetAccess() {
    if (this._hasAccess()) return { allowed: true, paid: true, state: null };
    const state = getPaidFeatureTrialState(PERSONAL_RITUALS_TRIAL_FEATURE_ID, {
      storage: this._storage
    });
    return { allowed: state.remaining > 0, paid: false, state };
  }

  _sceneTrialHintText() {
    if (this._hasAccess()) return '';
    const state = getPaidFeatureTrialState(PERSONAL_RITUALS_TRIAL_FEATURE_ID, {
      storage: this._storage
    });
    if (state.remaining <= 0) return t('PAID_FEATURE_TRIAL_UNLOCK_BODY');
    if (state.remaining === 1) return t('PAID_FEATURE_TRIAL_REMAINING_ONE');
    return t('PAID_FEATURE_TRIAL_REMAINING_MANY')
      .replace('{remaining}', String(state.remaining))
      .replace('{limit}', String(state.limit));
  }

  _renderScenePresets() {
    if (!this.sceneListEl) return;
    const locale = customRitualLocaleFromUiLocale(getLocale());
    const presets = buildPersonalRitualScenePresets((key) => t(key), locale);
    this.sceneHeadingEl.textContent = t('T134_K4_SCENE_PRESETS_HEADING');
    const hint = this._sceneTrialHintText();
    this.sceneTrialEl.textContent = hint;
    this.sceneTrialEl.hidden = !hint;
    this.sceneListEl.replaceChildren();
    for (const preset of presets) {
      const li = document.createElement('li');
      li.className = 'custom-rituals-library-panel__scene-item';
      li.dataset.testid = `custom-rituals-scene-item-${preset.id}`;

      const title = document.createElement('p');
      title.className = 'custom-rituals-library-panel__scene-title';
      title.dataset.testid = `custom-rituals-scene-title-${preset.id}`;
      title.textContent = preset.title;

      const summary = document.createElement('p');
      summary.className = 'custom-rituals-library-panel__scene-summary';
      summary.textContent = preset.summary;

      const actions = document.createElement('div');
      actions.className = 'custom-rituals-library-panel__list-actions';

      const startBtn = document.createElement('button');
      startBtn.type = 'button';
      startBtn.className =
        'custom-rituals-library-panel__primary-btn custom-rituals-library-panel__scene-start';
      startBtn.dataset.testid = `custom-rituals-scene-start-${preset.id}`;
      startBtn.textContent = t('T134_K4_SCENE_START');
      startBtn.addEventListener('click', () => this._startScenePreset(preset));

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className =
        'custom-rituals-library-panel__secondary-btn custom-rituals-library-panel__scene-copy';
      copyBtn.dataset.testid = `custom-rituals-scene-customize-${preset.id}`;
      copyBtn.textContent = t('T134_K4_SCENE_CUSTOMIZE');
      copyBtn.addEventListener('click', () => this._customizeScenePreset(preset));

      actions.append(startBtn, copyBtn);
      li.append(title, summary, actions);
      this.sceneListEl.append(li);
    }
  }

  _renderBuilderTemplates() {
    if (!this.templatesListEl) return;
    const locale = customRitualLocaleFromUiLocale(getLocale());
    const templates = buildPersonalRitualBuilderTemplates((key) => tBuilder(key), locale);
    this.templatesHeadingEl.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_TEMPLATES_HEADING');
    this.templatesSubtitleEl.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_TEMPLATES_SUBTITLE');
    this.templatesListEl.replaceChildren();
    for (const tpl of templates) {
      const li = document.createElement('li');
      li.className = 'custom-rituals-library-panel__template-item';
      li.dataset.testid = `custom-rituals-template-item-${tpl.templateKey}`;

      const title = document.createElement('p');
      title.className = 'custom-rituals-library-panel__scene-title';
      title.dataset.testid = `custom-rituals-template-title-${tpl.templateKey}`;
      title.textContent = tpl.title;

      const summary = document.createElement('p');
      summary.className = 'custom-rituals-library-panel__scene-summary';
      summary.textContent = tpl.summary;

      const actions = document.createElement('div');
      actions.className = 'custom-rituals-library-panel__list-actions';

      const useBtn = document.createElement('button');
      useBtn.type = 'button';
      useBtn.className = 'custom-rituals-library-panel__secondary-btn';
      useBtn.dataset.testid = `custom-rituals-template-use-${tpl.templateKey}`;
      useBtn.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_TEMPLATE_USE');
      useBtn.addEventListener('click', () => this._openTemplateEditor(tpl));

      actions.append(useBtn);
      li.append(title, summary, actions);
      this.templatesListEl.append(li);
    }
  }

  /**
   * Unpaid and out of free tries: gentle unlock invitation, never silent.
   */
  _showSceneTrialEnded() {
    this.errorEl.textContent = `${t('PAID_FEATURE_TRIAL_UNLOCK_TITLE')} ${t(
      'PAID_FEATURE_TRIAL_UNLOCK_BODY'
    )}`;
    this.errorEl.hidden = false;
    try {
      showFreeUserPaidFeatureNotice();
    } catch {
      /* notice is best-effort */
    }
  }

  /**
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitual} preset
   */
  /**
   * Public entry for Apple Shortcuts / deep links (`morning-arrival`, `evening-unwind`).
   * Uses the same scene-preset builder and entitlement/trial gate as clicking the card.
   * @param {string} sceneKey
   * @returns {boolean}
   */
  startScenePresetByKey(sceneKey) {
    const locale = customRitualLocaleFromUiLocale(getLocale());
    const presets = buildPersonalRitualScenePresets((key) => t(key), locale);
    const preset = presets.find((item) => item.sceneKey === sceneKey);
    if (!preset) return false;
    this._startScenePreset(preset);
    return true;
  }

  _startScenePreset(preset) {
    const access = this._scenePresetAccess();
    if (!access.allowed) {
      this._showSceneTrialEnded();
      return;
    }
    this._clearError();
    const ritual = { ...preset, steps: preset.steps.map((step) => ({ ...step })) };
    const result = this.handlers.onStartPractice?.(ritual, {
      draft: false,
      scenePreset: true
    });
    if (!result?.ok) {
      const key = rejectReasonToMessageKey(result?.reason) ?? 'CUSTOM_RITUALS_ERR_GENERIC';
      this.errorEl.hidden = false;
      this.errorEl.textContent = t(key);
      return;
    }
    if (!access.paid) {
      consumePaidFeatureTrial(PERSONAL_RITUALS_TRIAL_FEATURE_ID, {
        storage: this._storage
      });
    }
  }

  /**
   * Copy a scene preset into the library as an editable origin:user ritual.
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitual} preset
   */
  _customizeScenePreset(preset) {
    const access = this._scenePresetAccess();
    if (!access.allowed) {
      this._showSceneTrialEnded();
      return;
    }
    const now = Date.now();
    if (
      this._lastCopyStarterId === preset.id &&
      now - (this._lastCopyAt ?? 0) < COPY_STARTER_DOUBLE_CLICK_MS
    ) {
      return;
    }
    this._lastCopyStarterId = preset.id;
    this._lastCopyAt = now;
    this._clearError();
    const locale = customRitualLocaleFromUiLocale(getLocale());
    const copyTitle = `${preset.title}${t('CUSTOM_RITUALS_COPY_TITLE_SUFFIX')}`;
    const payload = buildUserCopyFromRitual(preset, copyTitle, locale);
    const result = createCustomRitual(payload, this._storage);
    if (!result.ok) {
      this._showError(result.reason);
      return;
    }
    this._renderList();
  }

  _renderList() {
    const library = readCustomRitualLibrary(this._storage);
    this.titleEl.textContent = t('CUSTOM_RITUALS_PANEL_TITLE');
    this.listEl.replaceChildren();
    const orderedRituals = orderLibraryRituals(
      library.rituals,
      this._sortMode,
      getLocale()
    );
    this.sortRowEl.hidden = library.rituals.length < 2;
    for (const ritual of orderedRituals) {
      const li = document.createElement('li');
      li.className = 'custom-rituals-library-panel__list-item';

      const isStarter = ritual.origin === 'starter';
      const canEdit = !isStarter && this._hasAccess();
      const originLabel = isStarter
        ? t('CUSTOM_RITUALS_ORIGIN_STARTER')
        : t('CUSTOM_RITUALS_ORIGIN_USER');
      const titleEl = document.createElement(canEdit ? 'button' : 'div');
      titleEl.className = canEdit
        ? 'custom-rituals-library-panel__list-btn'
        : 'custom-rituals-library-panel__list-title';
      titleEl.dataset.testid = `custom-rituals-list-item-${ritual.id}`;
      titleEl.textContent = `${ritual.title} · ${originLabel}`;
      if (canEdit) {
        titleEl.type = 'button';
        titleEl.addEventListener('click', () => {
          this._openEditEditor(ritual.id);
        });
      }

      const actions = document.createElement('div');
      actions.className = 'custom-rituals-library-panel__list-actions';

      li.append(titleEl, actions);

      if (isStarter) {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'custom-rituals-library-panel__secondary-btn';
        copyBtn.dataset.testid = `custom-rituals-copy-${ritual.id}`;
        copyBtn.textContent = t('CUSTOM_RITUALS_COPY_AS_MINE');
        copyBtn.addEventListener('click', () => this._copyStarter(ritual));
        actions.append(copyBtn);
      } else if (!this._hasAccess()) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'custom-rituals-library-panel__danger-btn';
        delBtn.dataset.testid = `custom-rituals-list-delete-${ritual.id}`;
        delBtn.textContent = t('CUSTOM_RITUALS_DELETE');
        delBtn.addEventListener('click', () => {
          this._clearError();
          const result = deleteCustomRitual(ritual.id, this._storage);
          if (!result.ok) {
            this._showError(result.reason);
            return;
          }
          this._renderList();
        });
        actions.append(delBtn);
      } else {
        this._appendShareActions(actions, ritual);
      }
      if (!isStarter) {
        this._appendDirectLinkAction(actions, ritual);
        this._appendExportFileAction(actions, ritual);
      }

      this.listEl.append(li);
    }
    this._renderScenePresets();
    this._renderBuilderTemplates();
    const hasItems = library.rituals.length > 0;
    this.listEl.hidden = !hasItems;
    this.emptyEl.hidden = hasItems;
    const dropped = lastCustomRitualLoadWarnings.some(
      (w) =>
        w.includes('dropped_unknown') ||
        w.includes('dropped_ambient') ||
        w.includes('dropped_invalid')
    );
    if (dropped) {
      this.errorEl.textContent = t('CUSTOM_RITUALS_COMPAT_HINT');
      this.errorEl.hidden = false;
    }
    if (!this._hasAccess()) {
      this.errorEl.hidden = false;
      if (!dropped) this.errorEl.textContent = t('CUSTOM_RITUALS_LOCKED_HINT');
      this.unlockBtn.hidden = false;
      this.unlockBtn.textContent = t('CUSTOM_RITUALS_UNLOCK_CTA');
    } else {
      this.unlockBtn.hidden = true;
    }
  }

  /**
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitual} starter
   */
  _copyStarter(starter) {
    if (this._blockIfLocked()) return;
    // Double-click guard: the copy button stays in the re-rendered list, so a
    // second click would otherwise create a duplicate copy.
    const now = Date.now();
    if (
      this._lastCopyStarterId === starter.id &&
      now - (this._lastCopyAt ?? 0) < COPY_STARTER_DOUBLE_CLICK_MS
    ) {
      return;
    }
    this._lastCopyStarterId = starter.id;
    this._lastCopyAt = now;
    this._clearError();
    const locale = customRitualLocaleFromUiLocale(getLocale());
    const copyTitle = `${starter.title}${t('CUSTOM_RITUALS_COPY_TITLE_SUFFIX')}`;
    const payload = buildUserCopyFromRitual(starter, copyTitle, locale);
    const result = createCustomRitual(payload, this._storage);
    if (!result.ok) {
      this._showError(result.reason);
      return;
    }
    this._renderList();
  }

  _saveEditor() {
    // A second click after the first save already returned to the list must
    // not create a new ritual from the stale editor fields.
    if (this._view !== 'editor') return;
    if (this._blockIfLocked()) return;
    this._clearError();
    const title = this.titleField.value.trim();
    const ambientRaw = this.ambientSelect.value;
    const ambientSoundId =
      ambientRaw === AMBIENT_TRACK_OFF || !ambientRaw ? null : ambientRaw;
    const locale = customRitualLocaleFromUiLocale(getLocale());
    const payload = {
      title,
      locale,
      origin: 'user',
      ambientSoundId,
      steps: this._draftSteps
    };
    const result = this._editingId
      ? updateCustomRitual(this._editingId, payload, this._storage)
      : createCustomRitual(payload, this._storage);
    if (!result.ok) {
      this._showError(result.reason);
      return;
    }
    this._showList();
  }

  _confirmDelete() {
    if (!this._editingId) return;
    const result = deleteCustomRitual(this._editingId, this._storage);
    if (!result.ok) {
      this._showError(result.reason);
      return;
    }
    this._pendingDelete = false;
    this._showList();
  }

  /**
   * @param {HTMLElement} actions
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitual} ritual
   */
  _appendShareActions(actions, ritual) {
    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className = 'custom-rituals-library-panel__secondary-btn';
    shareBtn.dataset.testid = `custom-rituals-share-${ritual.id}`;
    shareBtn.textContent = t('CUSTOM_RITUALS_SHARE');
    shareBtn.addEventListener('click', () => this._shareRitualById(ritual.id));
    actions.append(shareBtn);
    const circleShareBtn = document.createElement('button');
    circleShareBtn.type = 'button';
    circleShareBtn.className = 'custom-rituals-library-panel__secondary-btn';
    circleShareBtn.dataset.testid = `custom-rituals-circle-share-${ritual.id}`;
    circleShareBtn.textContent = t('CUSTOM_RITUAL_CIRCLE_SHARE_ACTION');
    circleShareBtn.addEventListener('click', () => {
      void this._shareRitualToCircleById(ritual.id);
    });
    actions.append(circleShareBtn);
    if (getCustomRitualShareRecord(ritual.id, this._storage)) {
      const revokeBtn = document.createElement('button');
      revokeBtn.type = 'button';
      revokeBtn.className = 'custom-rituals-library-panel__secondary-btn';
      revokeBtn.dataset.testid = `custom-rituals-revoke-${ritual.id}`;
      revokeBtn.textContent = t('CUSTOM_RITUALS_REVOKE_SHARE');
      revokeBtn.addEventListener('click', () => this._revokeRitualById(ritual.id));
      actions.append(revokeBtn);
    }
  }

  /**
   * Queue #16: quiet per-row export of one user practice as a .samatia-practice.json file.
   * Reading your own practice stays available when membership lapsed.
   * @param {HTMLElement} actions
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitual} ritual
   */
  /**
   * T152-K2: One-click copy samatia://practice?start=ritual&id=<id> direct link.
   * @param {HTMLElement} actions
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitual} ritual
   */
  _appendDirectLinkAction(actions, ritual) {
    if (!buildCustomRitualDirectLink(ritual?.id)) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'custom-rituals-library-panel__secondary-btn';
    btn.dataset.testid = `custom-rituals-direct-link-${ritual.id}`;
    btn.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_COPY_DIRECT_LINK');
    btn.setAttribute('aria-label', tBuilder('PERSONAL_RITUAL_BUILDER_COPY_DIRECT_LINK_ARIA'));
    btn.addEventListener('click', () => {
      void this._copyDirectLink(ritual.id, btn);
    });
    actions.append(btn);
  }

  /**
   * Copy a T149-K1b compatible samatia:// direct link with clipboard + fallback.
   * @param {string} ritualId
   * @param {HTMLButtonElement | null} [btnEl]
   * @returns {Promise<boolean>}
   */
  async _copyDirectLink(ritualId, btnEl = null) {
    const directLink = buildCustomRitualDirectLink(ritualId);
    if (!directLink) return false;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(directLink);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        this._copyShareTextFallback(directLink);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (copied && btnEl) {
      btnEl.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_COPIED_DIRECT_LINK');
      btnEl.dataset.copied = 'true';
      setTimeout(() => {
        if (!btnEl.isConnected) return;
        btnEl.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_COPY_DIRECT_LINK');
        delete btnEl.dataset.copied;
      }, 1800);
    }
    return copied;
  }

  _appendExportFileAction(actions, ritual) {
    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'custom-rituals-library-panel__secondary-btn';
    exportBtn.dataset.testid = 'custom-rituals-export-file-' + ritual.id;
    exportBtn.textContent = t('CUSTOM_RITUAL_FILE_EXPORT');
    exportBtn.addEventListener('click', () => this._exportRitualFile(ritual.id));
    actions.append(exportBtn);
  }

  /**
   * @param {string} ritualId
   * @returns {{ ok: true, filename: string, json: string } | { ok: false, errorCode: string }}
   */
  _exportRitualFile(ritualId) {
    const ritual = readCustomRitualLibrary(this._storage).rituals.find(
      (r) => r.id === ritualId
    );
    const serialized = ritual
      ? serializeSingleCustomRitualFile(ritual)
      : { ok: false, errorCode: CUSTOM_RITUAL_FILE_ERROR.STRUCTURE };
    if (!serialized.ok) {
      this._setFileIoStatus('CUSTOM_RITUAL_FILE_EXPORT_FAILED', 'error');
      return { ok: false, errorCode: serialized.errorCode };
    }
    try {
      this._downloadPracticeFile({
        filename: serialized.filename,
        json: serialized.json
      });
    } catch {
      this._setFileIoStatus('CUSTOM_RITUAL_FILE_EXPORT_FAILED', 'error');
      return { ok: false, errorCode: 'download_failed' };
    }
    this._setFileIoStatus('CUSTOM_RITUAL_FILE_EXPORT_OK', 'ok');
    return { ok: true, filename: serialized.filename, json: serialized.json };
  }

  /** Open the hidden file picker. Creating a practice needs membership, like New. */
  _choosePracticeFile() {
    if (this._blockIfLocked()) return;
    this._clearFileIoStatus();
    try {
      this.importFileInput.value = '';
    } catch {
      /* some engines refuse programmatic reset */
    }
    this.importFileInput.click();
  }

  async _onPracticeFileChosen() {
    const files = this.importFileInput.files;
    const file = files && files.length > 0 ? files[0] : null;
    if (!file) return;
    await this._importPracticeFile(file);
    try {
      this.importFileInput.value = '';
    } catch {
      /* ignore */
    }
  }

  /**
   * Validate one selected practice file and add it to the local library.
   * Never shows raw errors: every failure maps to localized copy.
   * @param {{ size?: number, text?: () => Promise<string> } | null | undefined} file
   * @returns {Promise<{ ok: boolean, errorKey: string | null, ritualId: string | null }>}
   */
  async _importPracticeFile(file) {
    if (this._blockIfLocked()) {
      return { ok: false, errorKey: null, ritualId: null };
    }
    const failWith = (key) => {
      this._setFileIoStatus(key, 'error');
      return { ok: false, errorKey: key, ritualId: null };
    };
    if (!file || typeof file.text !== 'function') {
      return failWith('CUSTOM_RITUAL_FILE_ERR_READ');
    }
    if (typeof file.size === 'number' && file.size > MAX_SINGLE_RITUAL_FILE_BYTES) {
      return failWith('CUSTOM_RITUAL_FILE_ERR_TOO_LARGE');
    }
    let text;
    try {
      text = await file.text();
    } catch {
      return failWith('CUSTOM_RITUAL_FILE_ERR_READ');
    }
    const parsed = parseSingleCustomRitualFile(text);
    if (!parsed.ok) return failWith(customRitualFileImportErrorKey(parsed.errorCode));

    let result;
    try {
      result = createCustomRitual(
        { ...parsed.ritual, origin: 'user' },
        this._storage
      );
    } catch {
      return failWith('CUSTOM_RITUAL_FILE_ERR_SAVE');
    }
    if (!result.ok || !result.ritual) {
      return failWith(
        result.reason === CUSTOM_RITUAL_REJECT.LIBRARY_LIMIT
          ? 'CUSTOM_RITUAL_FILE_ERR_LIBRARY_LIMIT'
          : 'CUSTOM_RITUAL_FILE_ERR_SAVE'
      );
    }
    this._renderList();
    this._setFileIoStatus('CUSTOM_RITUAL_FILE_IMPORT_OK', 'ok');
    return { ok: true, errorKey: null, ritualId: result.ritual.id };
  }

  /**
   * @param {unknown} mode
   */
  _setSortMode(mode) {
    this._sortMode = LIBRARY_SORT_UI_MODES.includes(mode)
      ? mode
      : LIBRARY_SORT_DEFAULT;
    this.sortSelect.value = this._sortMode;
    if (this._view === 'list') this._renderList();
  }

  /**
   * @param {string} key
   * @param {'ok' | 'error'} kind
   */
  _setFileIoStatus(key, kind) {
    this._fileIoStatus = { key, kind };
    this.fileIoStatusEl.textContent = t(key);
    this.fileIoStatusEl.dataset.fileIoState = kind;
    this.fileIoStatusEl.hidden = false;
  }

  _clearFileIoStatus() {
    this._fileIoStatus = null;
    if (!this.fileIoStatusEl) return;
    this.fileIoStatusEl.textContent = '';
    this.fileIoStatusEl.hidden = true;
  }

  _syncEditorShareButtons() {
    const canShare = Boolean(this._editingId) && this._hasAccess();
    this.copyDirectLinkEditorBtn.hidden = !Boolean(buildCustomRitualDirectLink(this._editingId));
    this.shareBtn.hidden = !canShare;
    this.circleShareBtn.hidden = !canShare;
    const rec = canShare
      ? getCustomRitualShareRecord(this._editingId, this._storage)
      : null;
    this.revokeShareBtn.hidden = !rec;
  }

  /** Drop share-only feedback and the share link row (import / preview context). */
  _clearShareContext() {
    this._setShareFeedback('clear');
    delete this.shareStatusEl.dataset.shareState;
    this.shareUrlRow.hidden = true;
    this._socialShareTarget = null;
    this._syncSocialShareButton();
    this.shareUrlInput.value = '';
    this.shareHintEl.hidden = true;
  }

  /**
   * @param {'pending' | 'success' | 'error' | 'clear'} kind
   * @param {string} [text]
   */
  _setShareFeedback(kind, text = '') {
    if (kind === 'clear') {
      this.shareStatusEl.hidden = true;
      this.shareStatusEl.textContent = '';
      return;
    }
    this.shareStatusEl.hidden = false;
    this.shareStatusEl.textContent = text;
    this.shareStatusEl.dataset.shareState = kind;
  }

  /**
   * @param {string} ritualId
   */
  async _shareRitualById(ritualId) {
    if (this._shareBusy || this._blockIfLocked()) return;
    const library = readCustomRitualLibrary(this._storage);
    const ritual = library.rituals.find((row) => row.id === ritualId);
    if (!ritual || ritual.origin === 'starter') return;
    if (this._blockShareIfNoSteps(ritual)) return;
    this._shareBusy = true;
    this.shareBtn.disabled = true;
    this._setShareFeedback('pending', t('CUSTOM_RITUALS_SHARING'));
    this.shareHintEl.hidden = true;
    try {
      const result = await this._createShare({
        ritual,
        ritualId,
        storage: this._storage,
        pageOrigin:
          typeof globalThis.location?.origin === 'string'
            ? globalThis.location.origin
            : ''
      });
      if (!result.ok) {
        if (this._view !== 'preview') {
          this._setShareFeedback(
            'error',
            this._shareErrorCopy(result.errorKind)
          );
        }
        return;
      }
      this.shareUrlInput.value = result.url;
      this._socialShareTarget = {
        ritualId,
        title: ritual.title,
        url: publicCustomRitualShareUrl(result.shareId || result.url)
      };
      this._syncSocialShareButton();
      // A share that finishes after the user opened Import must not paint
      // the share link or "Link copied." back onto the import view.
      if (this._view !== 'preview') {
        this.shareUrlRow.hidden = false;
        this.shareHintEl.hidden = !result.strippedUserAmbient;
        if (result.strippedUserAmbient) {
          this.shareHintEl.textContent = t('CUSTOM_RITUALS_SHARE_USER_AMBIENT_HINT');
        }
        this._setShareFeedback('success', t('CUSTOM_RITUALS_SHARE_COPY'));
        await this._copyShareUrl(true);
      }
      this._syncEditorShareButtons();
      if (this._view === 'list') this._renderList();
    } finally {
      this._shareBusy = false;
      this.shareBtn.disabled = false;
    }
  }

  /**
   * Queue #15: a practice with no usable step cannot be shared. Shows the gentle
   * slice hint and returns true so the caller stops before any cloud request.
   * @param {unknown} ritual
   * @returns {boolean}
   */
  _blockShareIfNoSteps(ritual) {
    const check = validateCustomRitualCircleShareSteps(ritual);
    if (check.ok || check.code !== 'empty_steps') return false;
    this.shareUrlRow.hidden = true;
    this._socialShareTarget = null;
    this._syncSocialShareButton();
    this.shareUrlInput.value = '';
    this.shareHintEl.hidden = true;
    if (this._view !== 'preview') {
      this._setShareFeedback(
        'error',
        t(check.localeKey || 'CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS')
      );
    }
    return true;
  }

  /**
   * Queue #15: copy a lightweight Focus Circle card sentence for a saved
   * custom ritual. Local only (no cloud request); an existing share code is
   * included when this practice was already shared by link.
   * @param {string} ritualId
   */
  async _shareRitualToCircleById(ritualId) {
    if (this._shareBusy || this._blockIfLocked()) return;
    const library = readCustomRitualLibrary(this._storage);
    const ritual = library.rituals.find((row) => row.id === ritualId);
    if (!ritual || ritual.origin === 'starter') return;
    if (this._blockShareIfNoSteps(ritual)) return;
    const record = getCustomRitualShareRecord(ritual.id, this._storage);
    let built = buildCustomRitualCircleShareCard(ritual, {
      locale: getLocale(),
      shareCode: record?.shareId
    });
    if (!built.ok && built.code === 'invalid_share_code') {
      built = buildCustomRitualCircleShareCard(ritual, { locale: getLocale() });
    }
    if (!built.ok) {
      if (built.code === 'empty_steps') this._blockShareIfNoSteps({ steps: [] });
      else if (this._view !== 'preview') {
        this._setShareFeedback('error', t('CUSTOM_RITUALS_SHARE_ERR_GENERIC'));
      }
      return;
    }
    if (this._view === 'preview') return;
    this.shareHintEl.hidden = true;
    this.shareUrlInput.value = built.text;
    this._socialShareTarget = null;
    this._syncSocialShareButton();
    this.shareUrlRow.hidden = false;
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(built.text);
      } else {
        this._copyShareTextFallback(built.text);
      }
      this._setShareFeedback('success', t('CUSTOM_RITUAL_CIRCLE_SHARE_COPIED'));
    } catch {
      // Clipboard blocked: the sentence stays visible and selectable above.
      this._setShareFeedback('success', t('CUSTOM_RITUAL_CIRCLE_SHARE_ACTION'));
    }
  }

  /**
   * @param {string} ritualId
   */
  async _revokeRitualById(ritualId) {
    if (this._shareBusy || this._blockIfLocked()) return;
    this._shareBusy = true;
    this.revokeShareBtn.disabled = true;
    this._setShareFeedback('pending', t('CUSTOM_RITUALS_REVOKING'));
    try {
      const result = await this._revokeShare({
        ritualId,
        storage: this._storage
      });
      if (!result.ok) {
        if (this._view !== 'preview') {
          this._setShareFeedback(
            'error',
            this._shareErrorCopy(result.errorKind)
          );
        }
        return;
      }
      if (this._view === 'preview') {
        this._syncEditorShareButtons();
        return;
      }
      this.shareUrlRow.hidden = true;
      this._socialShareTarget = null;
      this._syncSocialShareButton();
      this.shareUrlInput.value = '';
      this.shareHintEl.hidden = true;
      this._setShareFeedback('success', t('CUSTOM_RITUALS_REVOKE_OK'));
      this._syncEditorShareButtons();
      if (this._view === 'list') this._renderList();
    } finally {
      this._shareBusy = false;
      this.revokeShareBtn.disabled = false;
    }
  }

  /**
   * @param {string | undefined} errorKind
   */
  _shareErrorCopy(errorKind) {
    if (errorKind === 'rate_limited') return t('CUSTOM_RITUALS_SHARE_ERR_RATE_LIMIT');
    if (errorKind === 'network') return t('CUSTOM_RITUALS_SHARE_ERR_NETWORK');
    if (errorKind === 'invalid') return t('CUSTOM_RITUALS_SHARE_ERR_INVALID');
    if (errorKind === 'unconfigured') return t('CUSTOM_RITUALS_SHARE_ERR_UNCONFIGURED');
    return t('CUSTOM_RITUALS_SHARE_ERR_GENERIC');
  }

  /**
   * Legacy copy path: a readonly input cannot hold a line break, so copy the
   * multi-line share text from a temporary offscreen textarea instead.
   *
   * @param {string} text
   */
  _copyShareTextFallback(text) {
    if (!text.includes('\n')) {
      this.shareUrlInput.select();
      document.execCommand?.('copy');
      return;
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    try {
      area.select();
      document.execCommand?.('copy');
    } finally {
      area.remove();
    }
  }

  _syncSocialShareButton() {
    if (!this.socialShareBtn) return;
    const target = this._socialShareTarget;
    const show = Boolean(target && target.url);
    this.socialShareBtn.hidden = !show;
    this.socialShareBtn.textContent = socialShareK3Text('SOCIAL_SHARE_K3_RITUAL_SHARE');
  }

  /** #30 K3: open the unified share sheet with the public practice link + card. */
  _openSocialShare() {
    const target = this._socialShareTarget;
    if (!target || !target.url || this._view === 'preview') return null;
    const openSheet = this.handlers.openShareSheet || openSocialShareSheet;
    const title = String(target.title || '');
    return openSheet({
      title: socialShareK3Text('SOCIAL_SHARE_K3_RITUAL_TITLE'),
      text: [title, socialShareK3Text('SOCIAL_SHARE_K3_RITUAL_TEXT')]
        .filter(Boolean)
        .join(' · '),
      url: target.url,
      filename: CUSTOM_RITUAL_SHARE_CARD_FILENAME,
      defaultIncludeFooter: false,
      renderCanvas: ({ includeFooter }) =>
        buildCustomRitualShareCardCanvas({
          includeFooter,
          title,
          url: target.url,
          locale: getLocale()
        })
    });
  }

  /**
   * @param {boolean} [announce]
   */
  async _copyShareUrl(announce = true) {
    const url = this.shareUrlInput.value.trim();
    if (!url) return;
    const text = buildCustomRitualShareClipboardText(
      url,
      t('CUSTOM_RITUALS_SHARE_SITE_BACKLINK')
    );
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(text);
      } else {
        this._copyShareTextFallback(text);
      }
      if (announce && this._view !== 'preview') {
        this._setShareFeedback('success', t('CUSTOM_RITUALS_SHARE_COPIED'));
      }
    } catch {
      // Link is already in the read-only box. Clipboard failure is not a
      // link-creation failure, so never reuse CUSTOM_RITUALS_SHARE_ERR_GENERIC.
      if (announce && this._view !== 'preview') {
        this._setShareFeedback('success', shareClipboardFallbackCopy());
      }
    }
  }

  _addStep() {
    if (this._draftSteps.length >= CUSTOM_RITUAL_EDITOR_MAX_STEPS) {
      this._showError(CUSTOM_RITUAL_REJECT.TOO_MANY_STEPS);
      return;
    }
    const kind = /** @type {import('../core/customRitual/customRitualSchema.js').CustomRitualStepKind} */ (
      this.addStepKindSelect.value
    );
    this._draftSteps = [...this._draftSteps, defaultStepForKind(kind)];
    this._clearError();
    this._renderStepsEditor();
  }

  _renderStepsEditor() {
    // Tear down mics bound to the old step textareas before the rows go away
    // (add / move / locale refresh / reopen all funnel through here).
    this._destroyStepVoiceInputChromes();
    this.stepsHeading.textContent = t('CUSTOM_RITUALS_STEPS_HEADING');
    this.stepsEl.replaceChildren();
    this._draftSteps.forEach((step, index) => {
      this.stepsEl.append(this._buildStepEditorRow(step, index));
    });
    const atMax = this._draftSteps.length >= CUSTOM_RITUAL_EDITOR_MAX_STEPS;
    this.addStepBtn.disabled = atMax;
    this.addStepKindSelect.disabled = atMax;
  }

  /**
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitualStep} step
   * @param {number} index
   */
  _buildStepEditorRow(step, index) {
    const row = document.createElement('div');
    row.className = 'custom-rituals-library-panel__step-row';
    row.dataset.testid = `custom-rituals-step-${index}`;

    const kindLabel = document.createElement('span');
    kindLabel.className = 'custom-rituals-library-panel__step-kind';
    kindLabel.dataset.stepKind = step.kind;
    kindLabel.textContent = `${index + 1}. ${this._stepKindLabel(step.kind)}`;

    const fields = document.createElement('div');
    fields.className = 'custom-rituals-library-panel__step-fields';
    fields.append(...this._stepFieldControls(step, index));

    const moveUp = document.createElement('button');
    moveUp.type = 'button';
    moveUp.className = 'custom-rituals-library-panel__icon-btn';
    moveUp.dataset.testid = `custom-rituals-step-up-${index}`;
    moveUp.textContent = '↑';
    moveUp.setAttribute('aria-label', t('CUSTOM_RITUALS_STEP_MOVE_UP'));
    moveUp.disabled = index === 0;
    moveUp.addEventListener('click', () => {
      this._draftSteps = moveStepInList(this._draftSteps, index, -1);
      this._renderStepsEditor();
    });

    const moveDown = document.createElement('button');
    moveDown.type = 'button';
    moveDown.className = 'custom-rituals-library-panel__icon-btn';
    moveDown.dataset.testid = `custom-rituals-step-down-${index}`;
    moveDown.textContent = '↓';
    moveDown.setAttribute('aria-label', t('CUSTOM_RITUALS_STEP_MOVE_DOWN'));
    moveDown.disabled = index === this._draftSteps.length - 1;
    moveDown.addEventListener('click', () => {
      this._draftSteps = moveStepInList(this._draftSteps, index, 1);
      this._renderStepsEditor();
    });

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'custom-rituals-library-panel__icon-btn custom-rituals-library-panel__step-remove';
    removeBtn.dataset.testid = `custom-rituals-step-remove-${index}`;
    removeBtn.textContent = '×';
    removeBtn.setAttribute('aria-label', tBuilder('PERSONAL_RITUAL_BUILDER_STEP_REMOVE'));
    removeBtn.addEventListener('click', () => {
      this._draftSteps = removeStepInList(this._draftSteps, index);
      this._renderStepsEditor();
    });

    const moveCol = document.createElement('div');
    moveCol.className = 'custom-rituals-library-panel__step-moves';
    moveCol.append(moveUp, moveDown, removeBtn);

    row.append(kindLabel, fields, moveCol);
    return row;
  }

  /**
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitualStepKind} kind
   */
  _stepKindLabel(kind) {
    if (kind === 'grounding') {
      return tBuilder('PERSONAL_RITUAL_BUILDER_STEP_KIND_GROUNDING');
    }
    if (kind === 'reflection') {
      return tBuilder('PERSONAL_RITUAL_BUILDER_STEP_KIND_REFLECTION');
    }
    const key = `CUSTOM_RITUALS_STEP_KIND_${kind.toUpperCase()}`;
    return t(key);
  }

  /**
   * @param {string} name
   */
  _stepFieldLabelKey(name) {
    const keys = {
      inhale: 'CUSTOM_RITUALS_FIELD_INHALE',
      hold: 'CUSTOM_RITUALS_FIELD_HOLD',
      exhale: 'CUSTOM_RITUALS_FIELD_EXHALE',
      wait: 'CUSTOM_RITUALS_FIELD_WAIT',
      rounds: 'CUSTOM_RITUALS_FIELD_ROUNDS',
      durationSec: 'CUSTOM_RITUALS_FIELD_DURATION',
      intervalBellSec: 'CUSTOM_RITUALS_FIELD_INTERVAL_BELL'
    };
    return keys[name] ?? 'CUSTOM_RITUALS_FIELD_TITLE';
  }


  /**
   * @param {import('../core/customRitual/customRitualSchema.js').CustomRitualStep} step
   * @param {number} index
   * @returns {HTMLElement[]}
   */
  _stepFieldControls(step, index) {
    /** @type {HTMLElement[]} */
    const nodes = [];
    if (step.kind === 'breath') {
      nodes.push(
        this._numberField('inhale', step.inhaleSec, (v) => {
          this._draftSteps[index] = { ...step, inhaleSec: v };
        }),
        this._numberField('hold', step.holdSec, (v) => {
          this._draftSteps[index] = { ...step, holdSec: v };
        }),
        this._numberField('exhale', step.exhaleSec, (v) => {
          this._draftSteps[index] = { ...step, exhaleSec: v };
        }),
        this._numberField('wait', step.waitSec, (v) => {
          this._draftSteps[index] = { ...step, waitSec: v };
        }),
        this._numberField('rounds', step.rounds, (v) => {
          this._draftSteps[index] = { ...step, rounds: v };
        })
      );
    } else if (step.kind === 'silence') {
      nodes.push(
        this._numberField('durationSec', step.durationSec, (v) => {
          this._draftSteps[index] = { ...step, durationSec: v };
        })
      );
      const interval = step.intervalBellSec ?? 0;
      nodes.push(
        this._numberField('intervalBellSec', interval, (v) => {
          const next = { ...step, durationSec: step.durationSec };
          if (v > 0) next.intervalBellSec = v;
          else delete next.intervalBellSec;
          this._draftSteps[index] = next;
        })
      );
    } else if (step.kind === 'bell') {
      const sel = document.createElement('select');
      sel.className = 'custom-rituals-library-panel__select';
      for (const role of ['open', 'interval', 'close']) {
        const opt = document.createElement('option');
        opt.value = role;
        opt.textContent = t(`CUSTOM_RITUALS_BELL_ROLE_${role.toUpperCase()}`);
        opt.selected = step.role === role;
        sel.append(opt);
      }
      sel.addEventListener('change', () => {
        this._draftSteps[index] = {
          kind: 'bell',
          role: /** @type {'open' | 'interval' | 'close'} */ (sel.value)
        };
      });
      nodes.push(sel);
    } else if (step.kind === 'grounding') {
      nodes.push(
        this._numberField('durationSec', step.durationSec ?? 60, (v) => {
          const cur = this._draftSteps[index];
          const next = { kind: 'grounding', durationSec: Math.max(1, v || 60) };
          if (cur && typeof cur.text === 'string' && cur.text.trim()) {
            next.text = cur.text;
          }
          this._draftSteps[index] = next;
        })
      );
      const guideLabel = document.createElement('label');
      guideLabel.className = 'custom-rituals-library-panel__text-field';
      guideLabel.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_FIELD_GROUNDING_GUIDE');
      const guideTa = document.createElement('textarea');
      guideTa.className = 'custom-rituals-library-panel__textarea';
      guideTa.maxLength = 120;
      guideTa.rows = 2;
      guideTa.dataset.testid = `custom-rituals-step-grounding-text-${index}`;
      guideTa.placeholder = tBuilder('PERSONAL_RITUAL_BUILDER_FIELD_GROUNDING_GUIDE_PLACEHOLDER');
      guideTa.value = typeof step.text === 'string' ? step.text : '';
      guideTa.addEventListener('input', () => {
        const cur = this._draftSteps[index];
        const durationSec = Number(cur?.durationSec) > 0 ? cur.durationSec : 60;
        const val = guideTa.value;
        this._draftSteps[index] = val.trim()
          ? { kind: 'grounding', durationSec, text: val }
          : { kind: 'grounding', durationSec };
      });
      guideLabel.append(guideTa);
      // SC-10: grounding guide text is free text too, same mic as prompt steps.
      this._mountStepTextVoiceInputChrome(guideLabel, guideTa, index, 'grounding');
      nodes.push(guideLabel);
    } else if (step.kind === 'reflection') {
      const promptLabel = document.createElement('label');
      promptLabel.className = 'custom-rituals-library-panel__text-field';
      promptLabel.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_FIELD_REFLECTION_PROMPT');
      const promptTa = document.createElement('textarea');
      promptTa.className = 'custom-rituals-library-panel__textarea';
      promptTa.maxLength = 120;
      promptTa.rows = 2;
      promptTa.dataset.testid = `custom-rituals-step-reflection-text-${index}`;
      promptTa.placeholder = tBuilder('PERSONAL_RITUAL_BUILDER_FIELD_REFLECTION_PROMPT_PLACEHOLDER');
      promptTa.value = typeof step.text === 'string' ? step.text : '';
      promptTa.addEventListener('input', () => {
        const cur = this._draftSteps[index];
        /** @type {{ kind: 'reflection', text?: string, durationSec?: number }} */
        const next = { kind: 'reflection' };
        if (promptTa.value.trim()) next.text = promptTa.value;
        if (Number(cur?.durationSec) > 0) next.durationSec = cur.durationSec;
        this._draftSteps[index] = next;
      });
      promptLabel.append(promptTa);
      // SC-10: reflection prompt text is free text too, same mic as prompt steps.
      this._mountStepTextVoiceInputChrome(promptLabel, promptTa, index, 'reflection');
      nodes.push(promptLabel);

      const timerWrap = document.createElement('label');
      timerWrap.className = 'custom-rituals-library-panel__num-field';
      timerWrap.textContent = `${tBuilder('PERSONAL_RITUAL_BUILDER_FIELD_REFLECTION_TIMER')}: `;
      const timerInput = document.createElement('input');
      timerInput.type = 'number';
      timerInput.min = '0';
      timerInput.max = '3600';
      timerInput.step = '1';
      timerInput.className = 'custom-rituals-library-panel__input custom-rituals-library-panel__input--num';
      timerInput.dataset.testid = `custom-rituals-step-reflection-duration-${index}`;
      timerInput.value = Number(step.durationSec) > 0 ? String(step.durationSec) : '0';
      timerInput.addEventListener('change', () => {
        const n = Math.floor(Number(timerInput.value));
        const cur = this._draftSteps[index];
        /** @type {{ kind: 'reflection', text?: string, durationSec?: number }} */
        const next = { kind: 'reflection' };
        if (cur && typeof cur.text === 'string' && cur.text.trim()) next.text = cur.text;
        if (Number.isFinite(n) && n > 0) next.durationSec = Math.min(3600, n);
        this._draftSteps[index] = next;
      });
      timerWrap.append(timerInput);
      nodes.push(timerWrap);
    } else {
      const ta = document.createElement('textarea');
      ta.className = 'custom-rituals-library-panel__textarea';
      ta.maxLength = 120;
      ta.rows = 2;
      ta.value = step.text;
      ta.addEventListener('input', () => {
        this._draftSteps[index] = { kind: 'prompt', text: ta.value };
      });
      // Voice input Batch 2 (B4): mic under each prompt textarea. The chrome
      // writes the transcript and dispatches input, so the listener above
      // syncs _draftSteps. Tracked for destroy on re-render / close / destroy.
      const promptWrap = document.createElement('div');
      promptWrap.className = 'custom-rituals-library-panel__step-prompt';
      promptWrap.append(ta);
      const stepChrome = new VoiceInputChrome({
        textarea: ta,
        mountParent: promptWrap,
        testIdPrefix: 'custom-rituals-step-voice-input-' + index
      });
      this._stepVoiceInputChromes.push(stepChrome);
      nodes.push(promptWrap);
    }
    return nodes;
  }

  /**
   * @param {string} name
   * @param {number} value
   * @param {(n: number) => void} onChange
   */
  _numberField(name, value, onChange) {
    const wrap = document.createElement('label');
    wrap.className = 'custom-rituals-library-panel__num-field';
    wrap.textContent = `${t(this._stepFieldLabelKey(name))}: `;
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.className = 'custom-rituals-library-panel__input custom-rituals-library-panel__input--num';
    input.value = String(value);
    input.addEventListener('change', () => {
      const n = Math.floor(Number(input.value));
      onChange(Number.isFinite(n) ? n : 0);
    });
    wrap.append(input);
    return wrap;
  }

  _buildAmbientOptions() {
    this.ambientSelect.replaceChildren();
    const none = document.createElement('option');
    none.value = AMBIENT_TRACK_OFF;
    none.textContent = t('CUSTOM_RITUALS_AMBIENT_NONE');
    this.ambientSelect.append(none);
    for (const track of AMBIENT_TRACKS) {
      const opt = document.createElement('option');
      opt.value = track.id;
      opt.textContent = t(track.labelKey);
      this.ambientSelect.append(opt);
    }
  }

  _buildAddStepKindOptions() {
    this.addStepKindSelect.replaceChildren();
    for (const kind of CUSTOM_RITUAL_EDITOR_STEP_KINDS) {
      const opt = document.createElement('option');
      opt.value = kind;
      opt.textContent = this._stepKindLabel(kind);
      this.addStepKindSelect.append(opt);
    }
  }

  _refreshTexts() {
    this.emptyEl.textContent = t('CUSTOM_RITUALS_PANEL_EMPTY');
    this.newBtn.textContent = t('T134_K4_CREATE_OWN_RITUAL');
    if (this.sceneHeadingEl) {
      this.sceneHeadingEl.textContent = t('T134_K4_SCENE_PRESETS_HEADING');
    }
    if (this._view === 'list' && this.sceneListEl) this._renderScenePresets();
    if (this._view === 'list' && this.templatesListEl) this._renderBuilderTemplates();
    this.importBtn.textContent = t('CUSTOM_RITUALS_IMPORT');
    this.importFileBtn.textContent = t('CUSTOM_RITUAL_FILE_IMPORT');
    this.sortLabelEl.textContent = t('CUSTOM_RITUAL_FILE_SORT_LABEL');
    this.sortSelect.setAttribute('aria-label', t('CUSTOM_RITUAL_FILE_SORT_LABEL'));
    for (const { mode, opt } of this._sortOptions) {
      opt.textContent = t(SORT_OPTION_KEYS[mode]);
    }
    if (this._fileIoStatus) {
      this.fileIoStatusEl.textContent = t(this._fileIoStatus.key);
    }
    this.unlockBtn.textContent = t('CUSTOM_RITUALS_UNLOCK_CTA');
    this.closeBtn.textContent = t('CUSTOM_RITUALS_CLOSE');
    this.backBtn.textContent = t('CUSTOM_RITUALS_BACK');
    this.saveBtn.textContent = t('CUSTOM_RITUALS_SAVE');
    this.deleteBtn.textContent = t('CUSTOM_RITUALS_DELETE');
    this.addStepBtn.textContent = t('CUSTOM_RITUALS_ADD_STEP');
    this.deleteConfirmText.textContent = t('CUSTOM_RITUALS_DELETE_CONFIRM');
    this.deleteConfirmBtn.textContent = t('CUSTOM_RITUALS_DELETE_CONFIRM_BTN');
    this.deleteCancelBtn.textContent = t('CUSTOM_RITUALS_DELETE_CANCEL_BTN');
    this.shareBtn.textContent = t('CUSTOM_RITUALS_SHARE');
    this.revokeShareBtn.textContent = t('CUSTOM_RITUALS_REVOKE_SHARE');
    this.circleShareBtn.textContent = t('CUSTOM_RITUAL_CIRCLE_SHARE_ACTION');
    this.copyShareBtn.textContent = t('CUSTOM_RITUALS_SHARE_COPY');
    this.shareUrlInput.setAttribute('aria-label', t('CUSTOM_RITUALS_SHARE_LINK_LABEL'));
    this.shareHintEl.textContent = t('CUSTOM_RITUALS_SHARE_USER_AMBIENT_HINT');
    this.titleField.placeholder = t('CUSTOM_RITUALS_FIELD_TITLE');
    if (this.titleHintEl) {
      this.titleHintEl.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_TITLE_HINT');
    }
    if (this.copyDirectLinkEditorBtn) {
      this.copyDirectLinkEditorBtn.textContent = tBuilder('PERSONAL_RITUAL_BUILDER_COPY_DIRECT_LINK');
      this.copyDirectLinkEditorBtn.setAttribute(
        'aria-label',
        tBuilder('PERSONAL_RITUAL_BUILDER_COPY_DIRECT_LINK_ARIA')
      );
    }
    this._buildAmbientOptions();
    this._buildAddStepKindOptions();
    this.sharePreview?.refreshTexts();
    if (this._open) {
      this._ensureStarters();
      if (this._view === 'list') this._renderList();
      else if (this._view === 'preview') this.sharePreview?.refreshTexts();
      else this._renderStepsEditor();
    }
  }

  destroy() {
    this._titleVoiceInputChrome?.destroy();
    this._titleVoiceInputChrome = null;
    this._destroyStepVoiceInputChromes();
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this._unsubLocale?.();
    this.backdrop.remove();
    this.root.remove();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .custom-rituals-library-panel {
        position: fixed;
        z-index: ${Z.PANEL + 1};
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: min(420px, calc(100vw - 40px));
        max-height: min(88vh, 640px);
        overflow: hidden;
        padding: 20px 18px 14px;
        border-radius: ${GLASS_RADIUS};
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        box-shadow: ${GLASS_SHADOW};
        color: #4a3426;
        opacity: 0;
        pointer-events: none;
        transition: opacity ${FADE_MS}ms ease;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .custom-rituals-library-panel.is-visible {
        opacity: 1;
        pointer-events: auto;
      }
      .custom-rituals-library-panel__header,
      .custom-rituals-library-panel__footer {
        flex-shrink: 0;
      }
      .custom-rituals-library-panel__header {
        min-width: 0;
        padding-bottom: 12px;
        border-bottom: 1px solid rgba(180, 152, 108, 0.24);
      }
      .custom-rituals-library-panel [data-testid="custom-rituals-unlock-membership"] {
        margin-top: 10px;
      }
      .custom-rituals-library-panel__body {
        flex: 1 1 auto;
        min-height: 0;
        min-width: 0;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        display: flex;
        flex-direction: column;
        gap: 12px;
        box-sizing: border-box;
        padding-top: 16px;
        padding-bottom: 16px;
        padding-left: 10px;
        padding-right: 10px;
        scroll-padding-block: 16px;
        overscroll-behavior: contain;
        border: 1px solid rgba(180, 152, 108, 0.18);
        border-radius: 12px;
        background: rgba(255, 252, 245, 0.24);
        box-shadow: inset 0 1px 3px rgba(139, 115, 85, 0.08);
        scrollbar-width: thin;
        scrollbar-color: rgba(180, 152, 108, 0.45) transparent;
        -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%);
        mask-image: linear-gradient(to bottom, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%);
      }
      .custom-rituals-library-panel__body > * {
        flex-shrink: 0;
        min-width: 0;
        max-width: 100%;
        box-sizing: border-box;
      }
      .custom-rituals-library-panel__scenes > .custom-rituals-library-panel__scenes-heading {
        margin-top: 0;
      }
      .custom-rituals-library-panel__footer {
        padding-top: 12px;
        border-top: 1px solid rgba(180, 152, 108, 0.24);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .custom-rituals-library-panel__editor-actions[hidden] {
        display: none !important;
      }
      .custom-rituals-library-panel__title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 600;
      }
      .custom-rituals-library-panel__error {
        margin: 0;
        color: #8b2e2e;
        font-size: 0.9rem;
      }
      .custom-rituals-library-panel__share-status,
      .custom-rituals-library-panel__share-hint {
        margin: 0;
        font-size: 0.9rem;
      }
      .custom-rituals-library-panel__share-status[data-share-state="pending"] {
        opacity: 0.85;
      }
      .custom-rituals-library-panel__share-status[data-share-state="error"] {
        color: #8b2e2e;
      }
      .custom-rituals-library-panel__share-url-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .custom-rituals-library-panel__share-url-row[hidden] {
        display: none !important;
      }
      .custom-rituals-library-panel__share-url-row .custom-rituals-library-panel__input {
        flex: 1 1 12rem;
      }
      .custom-rituals-library-panel__share-url-row:not(.custom-rituals-share-preview__paste-row) {
        flex-direction: column;
        align-items: stretch;
      }
      .custom-rituals-library-panel__share-url {
        flex: 1 1 auto;
        width: 100%;
        min-height: 3.4em;
        resize: none;
        line-height: 1.45;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        word-break: break-all;
      }
      .custom-rituals-library-panel__share-url-row:not(.custom-rituals-share-preview__paste-row) .custom-rituals-share-copy,
      .custom-rituals-library-panel__share-url-row:not(.custom-rituals-share-preview__paste-row) [data-testid="custom-rituals-share-copy"] {
        align-self: flex-end;
      }
      .custom-rituals-share-preview__paste-row .custom-rituals-library-panel__input {
        flex: 1 1 100%;
      }
      .custom-rituals-library-panel__list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .custom-rituals-library-panel__list-item {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 8px;
      }
      .custom-rituals-library-panel__list-title,
      .custom-rituals-library-panel__list-btn {
        display: block;
        width: 100%;
        box-sizing: border-box;
        text-align: left;
        font: inherit;
        padding: 10px 12px;
        border-radius: 10px;
      }
      .custom-rituals-library-panel__list-title {
        border: 1px solid transparent;
        background: transparent;
        color: inherit;
        cursor: default;
        pointer-events: none;
      }
      .custom-rituals-library-panel__list-btn {
        appearance: none;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        cursor: pointer;
      }
      .custom-rituals-library-panel__list-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        width: 100%;
      }
      .custom-rituals-library-panel__empty {
        margin: 0;
        opacity: 0.85;
        font-size: 0.95rem;
      }
      .custom-rituals-library-panel__primary-btn,
      .custom-rituals-library-panel__secondary-btn,
      .custom-rituals-library-panel__danger-btn,
      .custom-rituals-library-panel__close {
        appearance: none;
        font: inherit;
        cursor: pointer;
        border-radius: 10px;
        padding: 8px 14px;
        border: 1px solid ${SECONDARY_BTN_BORDER};
      }
      .custom-rituals-library-panel__primary-btn {
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        border-color: ${PRIMARY_BTN_BORDER};
        font-weight: 600;
      }
      /* All primary actions use the shared warm ochre gold. */
      .custom-rituals-library-panel .custom-rituals-library-panel__primary-btn,
      .custom-rituals-library-panel [data-testid="custom-rituals-library-new"],
      .custom-rituals-library-panel .custom-rituals-library-panel__scene-start {
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        border-color: ${PRIMARY_BTN_BORDER};
        font-weight: 600;
      }
      .custom-rituals-library-panel .custom-rituals-library-panel__primary-btn:hover,
      .custom-rituals-library-panel [data-testid="custom-rituals-library-new"]:hover,
      .custom-rituals-library-panel .custom-rituals-library-panel__scene-start:hover {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      /* All secondary actions use the shared warm cream frosted glass. */
      .custom-rituals-library-panel .custom-rituals-library-panel__secondary-btn,
      .custom-rituals-library-panel .custom-rituals-library-panel__close,
      .custom-rituals-library-panel .custom-rituals-library-panel__list-btn,
      .custom-rituals-library-panel .custom-rituals-library-panel__icon-btn,
      .custom-rituals-library-panel .custom-rituals-library-panel__danger-btn,
      .custom-rituals-library-panel .voice-input-chrome__speak,
      .custom-rituals-library-panel .voice-input-chrome__stop,
      .custom-rituals-library-panel #free-user-paid-feature-notice .free-user-paid-feature-notice__link {
        appearance: none;
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        border-color: ${SECONDARY_BTN_BORDER};
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
      .custom-rituals-library-panel .custom-rituals-library-panel__secondary-btn:hover:not(:disabled),
      .custom-rituals-library-panel .custom-rituals-library-panel__close:hover:not(:disabled),
      .custom-rituals-library-panel .custom-rituals-library-panel__list-btn:hover:not(:disabled),
      .custom-rituals-library-panel .custom-rituals-library-panel__icon-btn:hover:not(:disabled),
      .custom-rituals-library-panel .custom-rituals-library-panel__danger-btn:hover:not(:disabled),
      .custom-rituals-library-panel .voice-input-chrome__speak:hover:not(:disabled),
      .custom-rituals-library-panel .voice-input-chrome__stop:hover:not(:disabled),
      .custom-rituals-library-panel #free-user-paid-feature-notice .free-user-paid-feature-notice__link:hover:not(:disabled) {
        background: ${SECONDARY_BTN_BG_HOVER};
      }
      .custom-rituals-library-panel #free-user-paid-feature-notice .free-user-paid-feature-notice__link {
        appearance: none;
        display: inline-block;
        margin: 6px 0 0;
        padding: 4px 10px;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        border-radius: 10px;
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        text-decoration: none;
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        max-width: 100%;
        box-sizing: border-box;
      }
      .custom-rituals-library-panel #free-user-paid-feature-notice .free-user-paid-feature-notice__link:hover {
        background: ${SECONDARY_BTN_BG_HOVER};
        color: ${SECONDARY_BTN_TEXT};
      }
      .custom-rituals-library-panel button {
        max-width: 100%;
        box-sizing: border-box;
        white-space: normal;
      }
      .custom-rituals-library-panel button:focus-visible {
        outline: 2px solid rgba(165, 130, 46, 0.8);
        outline-offset: 2px;
      }
      .custom-rituals-library-panel__body:not(:lang(ja)) :is(p, li, button) {
        overflow-wrap: break-word;
      }
      .custom-rituals-library-panel:lang(ja),
      :lang(ja) .custom-rituals-library-panel {
        word-break: auto-phrase;
        overflow-wrap: break-word;
        line-break: strict;
      }
      :lang(ja) .custom-rituals-library-panel :is(p, li, button),
      .custom-rituals-library-panel:lang(ja) :is(p, li, button) {
        word-break: auto-phrase;
        overflow-wrap: break-word;
        line-break: strict;
      }
      .custom-rituals-library-panel__scene-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .custom-rituals-library-panel__scene-item {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.5);
      }
      .custom-rituals-library-panel__scene-title {
        margin: 0;
        font-weight: 600;
      }
      .custom-rituals-library-panel__scene-summary,
      .custom-rituals-library-panel__scene-trial {
        margin: 0;
        font-size: 0.88rem;
        line-height: 1.45;
        opacity: 0.82;
      }
      .custom-rituals-library-panel__scene-trial[hidden] {
        display: none !important;
      }
      .custom-rituals-library-panel:lang(ja) .custom-rituals-library-panel__scene-item,
      .custom-rituals-library-panel:lang(ja) .custom-rituals-library-panel__scene-title,
      .custom-rituals-library-panel:lang(ja) .custom-rituals-library-panel__scene-summary,
      .custom-rituals-library-panel:lang(ja) .custom-rituals-library-panel__scene-trial,
      :lang(ja) .custom-rituals-library-panel__scene-item {
        word-break: auto-phrase;
        overflow-wrap: break-word;
        line-break: strict;
      }
      .custom-rituals-library-panel__danger-btn {
        background: ${SECONDARY_BTN_BG};
        border-color: ${SECONDARY_BTN_BORDER};
        color: ${SECONDARY_BTN_TEXT};
      }
      .custom-rituals-library-panel__close {
        align-self: flex-end;
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        border-color: ${SECONDARY_BTN_BORDER};
      }
      .custom-rituals-library-panel__input,
      .custom-rituals-library-panel__select,
      .custom-rituals-library-panel__textarea {
        width: 100%;
        box-sizing: border-box;
        font: inherit;
        border-radius: 8px;
        border: 1px solid rgba(74, 52, 38, 0.2);
        padding: 8px 10px;
        background: rgba(255, 255, 255, 0.55);
      }
      .custom-rituals-library-panel__input--num {
        width: 4.5rem;
      }
      .custom-rituals-library-panel__subheading {
        margin: 8px 0 0;
        font-weight: 600;
        font-size: 0.95rem;
      }
      .custom-rituals-library-panel__templates {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .custom-rituals-library-panel__templates-subtitle,
      .custom-rituals-library-panel__title-hint {
        margin: 0;
        font-size: 0.8rem;
        color: rgba(74, 52, 38, 0.75);
      }
      .custom-rituals-library-panel__templates-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .custom-rituals-library-panel__template-item {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid rgba(139, 115, 85, 0.24);
        background: rgba(255, 252, 245, 0.62);
      }
      .custom-rituals-library-panel__text-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        width: 100%;
        font-size: 0.82rem;
      }
      .custom-rituals-library-panel__step-row {
        display: grid;
        grid-template-columns: minmax(4rem, auto) 1fr auto;
        gap: 8px;
        align-items: start;
        padding: 8px 0;
        border-bottom: 1px solid rgba(74, 52, 38, 0.1);
      }
      .custom-rituals-library-panel__step-kind {
        font-weight: 600;
        font-size: 0.85rem;
      }
      .custom-rituals-library-panel__step-fields {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      .custom-rituals-library-panel__num-field {
        font-size: 0.8rem;
      }
      .custom-rituals-library-panel__step-prompt {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        width: 100%;
        min-width: 0;
      }
      .custom-rituals-library-panel__step-prompt .voice-input-chrome,
      .custom-rituals-library-panel__editor-view > .voice-input-chrome {
        margin: 6px 0 0;
      }
      .custom-rituals-library-panel__icon-btn {
        appearance: none;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        border-radius: 8px;
        padding: 4px 8px;
        cursor: pointer;
        font: inherit;
      }
      .custom-rituals-library-panel__icon-btn:disabled {
        opacity: 0.35;
        cursor: default;
      }
      .custom-rituals-library-panel__step-moves {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .custom-rituals-library-panel__sort-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin: 0 0 8px;
      }
      .custom-rituals-library-panel__sort-row[hidden] {
        display: none;
      }
      .custom-rituals-library-panel__sort-label {
        font-size: 13px;
        opacity: 0.78;
      }
      .custom-rituals-library-panel__file-io-status {
        margin: 0 0 8px;
        font-size: 13px;
        line-height: 1.45;
        opacity: 0.86;
      }
      .custom-rituals-library-panel__file-io-status[hidden] {
        display: none;
      }
      .custom-rituals-library-panel__list-actions-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .custom-rituals-library-panel__preview-host[hidden] {
        display: none !important;
      }
      .custom-rituals-share-preview__steps,
      .custom-rituals-share-preview__warnings {
        margin: 0;
        padding-left: 1.2em;
        font-size: 0.92rem;
      }
      .custom-rituals-library-panel__editor-actions,
      .custom-rituals-library-panel__add-step-row,
      .custom-rituals-library-panel__delete-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .custom-rituals-library-panel__delete-bar[hidden] {
        display: none !important;
      }
      .custom-rituals-library-panel__delete-text {
        margin: 0;
        flex: 1 1 100%;
        font-size: 0.9rem;
      }
    `;
    document.head.appendChild(style);
  }
}

/**
 * Move keyboard focus into an aria-modal panel when it opens (same convention as
 * JourneyLogUI / SupportYinModalUI). Null-safe for minimal DOM stubs.
 * @param {{ focus?: (opts?: object) => void } | null | undefined} el
 */
function focusPanelOpenTarget(el) {
  if (typeof el?.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    try {
      el.focus();
    } catch {
      /* focus is best-effort */
    }
  }
}
