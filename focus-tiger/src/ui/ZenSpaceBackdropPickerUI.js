/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Zen Space backdrop picker, appended to the wide more-menu list
 * (#ft-wide-more-menu .ft-wide-more__list). Deliberately carries no
 * [data-group] so the menu group-row counts stay unchanged.
 */

import { t } from '../locales/i18n.js';
import {
  ZEN_SPACE_BACKDROP_CUSTOM_MODE,
  ZEN_SPACE_BACKDROP_DEFAULT_MODE,
  ZEN_SPACE_BACKDROP_PRESETS,
  zenSpaceBackdropErrorCopyKey,
  YIN_CUSTOM_GROUND_OFFSET_MIN_PX,
  YIN_CUSTOM_GROUND_OFFSET_MAX_PX,
  YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX
} from '../core/zenSpaceBackdrop/zenSpaceBackdropCatalog.js';
import {
  clearCustomBackdrop,
  readFollowDaylightPreference,
  readZenSpaceBackdropSelection,
  restoreDefaultBackdrop,
  saveCustomBackdrop,
  selectCustomBackdrop,
  selectZenSpaceBackdropPreset,
  subscribeZenSpaceBackdropChange,
  writeFollowDaylightPreference,
  readCustomGroundOffset,
  writeCustomGroundOffset
} from '../core/zenSpaceBackdrop/zenSpaceBackdropStore.js';

export const ZEN_SPACE_PICKER_TESTID = 'ft-zen-space-picker';
export const ZEN_SPACE_PICKER_ACCEPT = 'image/png,image/jpeg,image/webp';

/**
 * Show the picker on the full flat more menu and on the Preferences sheet.
 * Other radial group sheets stay as they are.
 * @param {{ radialListOnly?: boolean, activeListGroup?: string | null }} view
 * @returns {boolean}
 */
export function shouldShowZenSpaceBackdropPicker(view = {}) {
  if (!view.radialListOnly) return true;
  return view.activeListGroup === 'MENU_GROUP_PREFERENCES';
}

function safeT(key) {
  try {
    const text = t(key);
    return typeof text === 'string' && text ? text : key;
  } catch {
    return key;
  }
}

/**
 * @param {HTMLElement | null | undefined} listEl
 * @param {{ radialListOnly?: boolean, activeListGroup?: string | null, doc?: Document, storeDeps?: any }} [view]
 * @returns {HTMLElement | null}
 */
export function mountZenSpaceBackdropPicker(listEl, view = {}) {
  try {
    if (!listEl || typeof listEl.appendChild !== 'function') return null;
    if (!shouldShowZenSpaceBackdropPicker(view)) return null;
    const doc = view.doc ?? listEl.ownerDocument ?? globalThis.document;
    if (!doc || typeof doc.createElement !== 'function') return null;
    const storeDeps = view.storeDeps || {};

    const section = doc.createElement('li');
    section.className = 'ft-zen-space-picker';
    section.dataset.testid = ZEN_SPACE_PICKER_TESTID;
    section.setAttribute('role', 'none');

    const title = doc.createElement('p');
    title.className = 'ft-zen-space-picker__title';
    title.textContent = safeT('ZEN_SPACE_BACKDROP_TITLE');

    const presets = doc.createElement('div');
    presets.className = 'ft-zen-space-picker__presets';
    presets.setAttribute('role', 'group');
    presets.setAttribute('aria-label', safeT('ZEN_SPACE_BACKDROP_TITLE'));

    /** @type {Map<string, HTMLButtonElement>} */
    const presetButtons = new Map();
    for (const preset of ZEN_SPACE_BACKDROP_PRESETS) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'ft-zen-space-picker__preset';
      btn.dataset.mode = preset.mode;
      btn.dataset.testid = 'ft-zen-space-' + preset.mode;
      btn.setAttribute('aria-pressed', 'false');
      const img = doc.createElement('img');
      img.src = preset.src;
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      const label = doc.createElement('span');
      label.className = 'ft-zen-space-picker__label';
      label.textContent = safeT(preset.titleKey);
      btn.append(img, label);
      btn.addEventListener('click', (event) => {
        event?.stopPropagation?.();
        selectZenSpaceBackdropPreset(preset.mode, storeDeps);
        setStatus('', '');
      });
      presetButtons.set(preset.mode, btn);
      presets.appendChild(btn);
    }

    const actions = doc.createElement('div');
    actions.className = 'ft-zen-space-picker__actions';

    const customBtn = doc.createElement('button');
    customBtn.type = 'button';
    customBtn.className = 'ft-zen-space-picker__action ft-zen-space-picker__custom';
    customBtn.dataset.testid = 'ft-zen-space-use-custom';
    customBtn.setAttribute('aria-pressed', 'false');

    const uploadBtn = doc.createElement('button');
    uploadBtn.type = 'button';
    uploadBtn.className = 'ft-zen-space-picker__action ft-zen-space-picker__upload';
    uploadBtn.dataset.testid = 'ft-zen-space-upload';
    uploadBtn.textContent = safeT('ZEN_SPACE_BACKDROP_UPLOAD');

    const fileInput = doc.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = ZEN_SPACE_PICKER_ACCEPT;
    fileInput.hidden = true;
    fileInput.className = 'ft-zen-space-picker__file';
    fileInput.dataset.testid = 'ft-zen-space-file';
    fileInput.setAttribute('aria-hidden', 'true');
    fileInput.tabIndex = -1;

    const removeBtn = doc.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'ft-zen-space-picker__action ft-zen-space-picker__remove';
    removeBtn.dataset.testid = 'ft-zen-space-remove-custom';
    removeBtn.textContent = safeT('ZEN_SPACE_BACKDROP_REMOVE_CUSTOM');

    const restoreBtn = doc.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'ft-zen-space-picker__action ft-zen-space-picker__restore';
    restoreBtn.dataset.testid = 'ft-zen-space-restore-default';
    restoreBtn.textContent = safeT('ZEN_SPACE_BACKDROP_RESTORE_DEFAULT');

    actions.append(customBtn, uploadBtn, removeBtn, restoreBtn, fileInput);

    // T125: "Follow daylight" switch (default ON).
    const daylightRow = doc.createElement('div');
    daylightRow.className = 'ft-zen-space-picker__daylight';

    const daylightToggle = doc.createElement('button');
    daylightToggle.type = 'button';
    daylightToggle.className = 'ft-zen-space-picker__switch';
    daylightToggle.dataset.testid = 'ft-zen-space-follow-daylight';
    daylightToggle.setAttribute('role', 'switch');
    daylightToggle.setAttribute('aria-checked', 'true');

    const daylightLabel = doc.createElement('span');
    daylightLabel.className = 'ft-zen-space-picker__switch-label';
    daylightLabel.textContent = safeT('ZEN_SPACE_BACKDROP_FOLLOW_DAYLIGHT');

    const daylightTrack = doc.createElement('span');
    daylightTrack.className = 'ft-zen-space-picker__switch-track';
    daylightTrack.setAttribute('aria-hidden', 'true');
    const daylightThumb = doc.createElement('span');
    daylightThumb.className = 'ft-zen-space-picker__switch-thumb';
    daylightTrack.appendChild(daylightThumb);

    daylightToggle.append(daylightLabel, daylightTrack);
    daylightRow.appendChild(daylightToggle);

    // Grounding fine tune: only shown while the user's own custom backdrop is active.
    const groundRow = doc.createElement('div');
    groundRow.className = 'ft-zen-space-picker__ground';
    groundRow.dataset.testid = 'ft-zen-space-ground-row';
    groundRow.hidden = true;

    const groundLabel = doc.createElement('label');
    groundLabel.className = 'ft-zen-space-picker__ground-label';
    groundLabel.textContent = safeT('ZEN_SPACE_BACKDROP_GROUND_HEIGHT');

    const groundSlider = doc.createElement('input');
    groundSlider.type = 'range';
    groundSlider.className = 'ft-zen-space-picker__ground-slider';
    groundSlider.dataset.testid = 'ft-zen-space-ground-slider';
    groundSlider.min = String(YIN_CUSTOM_GROUND_OFFSET_MIN_PX);
    groundSlider.max = String(YIN_CUSTOM_GROUND_OFFSET_MAX_PX);
    groundSlider.step = '1';
    groundSlider.value = String(YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX);
    groundSlider.setAttribute('aria-label', safeT('ZEN_SPACE_BACKDROP_GROUND_HEIGHT'));
    groundLabel.appendChild(groundSlider);

    const groundReset = doc.createElement('button');
    groundReset.type = 'button';
    groundReset.className = 'ft-zen-space-picker__action ft-zen-space-picker__ground-reset';
    groundReset.dataset.testid = 'ft-zen-space-ground-reset';
    groundReset.textContent = safeT('ZEN_SPACE_BACKDROP_GROUND_RESET');

    groundRow.append(groundLabel, groundReset);

    const onGroundInput = () => {
      writeCustomGroundOffset(groundSlider.value, storeDeps.storage);
    };
    groundSlider.addEventListener('input', onGroundInput);
    groundSlider.addEventListener('change', onGroundInput);
    groundReset.addEventListener('click', (event) => {
      event?.stopPropagation?.();
      writeCustomGroundOffset(YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX, storeDeps.storage);
      groundSlider.value = String(YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX);
    });

    const status = doc.createElement('p');
    status.className = 'ft-zen-space-picker__status samatia-notice-box';
    status.dataset.testid = 'ft-zen-space-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    section.append(title, presets, actions, groundRow, daylightRow, status);

    function setStatus(text, tone) {
      status.textContent = text || '';
      status.classList?.remove('samatia-notice-error', 'samatia-notice-success', 'samatia-notice-info');
      if (text && tone) status.classList?.add('samatia-notice-' + tone);
    }

    function sync() {
      const selection = readZenSpaceBackdropSelection(storeDeps.storage);
      for (const [mode, btn] of presetButtons) {
        btn.setAttribute('aria-pressed', selection.mode === mode ? 'true' : 'false');
      }
      const hasCustom = selection.hasCustom === true;
      customBtn.hidden = !hasCustom;
      customBtn.textContent = safeT('ZEN_SPACE_BACKDROP_USE_CUSTOM');
      customBtn.setAttribute(
        'aria-pressed',
        selection.mode === ZEN_SPACE_BACKDROP_CUSTOM_MODE ? 'true' : 'false'
      );
      removeBtn.hidden = !hasCustom;
      restoreBtn.hidden =
        !hasCustom && selection.mode === ZEN_SPACE_BACKDROP_DEFAULT_MODE;
      section.dataset.mode = selection.mode;
      const customActive = selection.mode === ZEN_SPACE_BACKDROP_CUSTOM_MODE;
      groundRow.hidden = !customActive;
      if (customActive) {
        groundSlider.value = String(readCustomGroundOffset(storeDeps.storage));
      }
      const follow = readFollowDaylightPreference(storeDeps.storage);
      daylightToggle.setAttribute('aria-checked', follow ? 'true' : 'false');
      section.dataset.followDaylight = follow ? 'true' : 'false';
    }

    daylightToggle.addEventListener('click', (event) => {
      event?.stopPropagation?.();
      const next = daylightToggle.getAttribute('aria-checked') !== 'true';
      writeFollowDaylightPreference(storeDeps.storage, next);
      setStatus('', '');
      sync();
    });

    uploadBtn.addEventListener('click', (event) => {
      event?.stopPropagation?.();
      try {
        fileInput.value = '';
      } catch {
        // ignore
      }
      fileInput.click?.();
    });

    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      void saveCustomBackdrop(file, storeDeps).then((result) => {
        if (result?.ok) {
          setStatus(safeT('ZEN_SPACE_BACKDROP_UPLOAD_OK'), 'success');
        } else {
          setStatus(safeT(zenSpaceBackdropErrorCopyKey(result?.errorCode)), 'error');
        }
        sync();
      });
    });

    customBtn.addEventListener('click', (event) => {
      event?.stopPropagation?.();
      void selectCustomBackdrop(storeDeps).then((result) => {
        if (!result?.ok) {
          setStatus(safeT(zenSpaceBackdropErrorCopyKey(result?.errorCode)), 'error');
        } else {
          setStatus('', '');
        }
        sync();
      });
    });

    removeBtn.addEventListener('click', (event) => {
      event?.stopPropagation?.();
      void clearCustomBackdrop(storeDeps).then((result) => {
        setStatus(
          result?.ok
            ? safeT('ZEN_SPACE_BACKDROP_RESET_OK')
            : safeT(zenSpaceBackdropErrorCopyKey(result?.errorCode)),
          result?.ok ? 'success' : 'error'
        );
        sync();
      });
    });

    restoreBtn.addEventListener('click', (event) => {
      event?.stopPropagation?.();
      void restoreDefaultBackdrop(storeDeps).then((result) => {
        setStatus(
          result?.ok
            ? safeT('ZEN_SPACE_BACKDROP_RESET_OK')
            : safeT(zenSpaceBackdropErrorCopyKey(result?.errorCode)),
          result?.ok ? 'success' : 'error'
        );
        sync();
      });
    });

    // Keep pressed state in sync; drop the subscription once the section is
    // detached by the next menu re-render.
    listEl.__ftZenSpacePickerUnsub?.();
    const unsubscribe = subscribeZenSpaceBackdropChange(() => {
      if (section.isConnected === false) {
        unsubscribe();
        return;
      }
      sync();
    });
    try {
      listEl.__ftZenSpacePickerUnsub = unsubscribe;
    } catch {
      // frozen stubs
    }

    sync();
    listEl.appendChild(section);
    return section;
  } catch {
    return null;
  }
}
