/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T130 Quiet Room desk ornaments overlay (Armstrong 2026-12-28).
 * Standalone display component: shows 1–3 bonded keepsakes on three fixed
 * slots (desk left, desk right, windowsill) along the stage edges. The overlay
 * is absolutely positioned inside its container with pointer-events: none, so
 * only its own controls receive clicks; it never touches the Home Layout V2
 * skeleton, Yin, or the main action buttons. Artwork stays in original colour
 * (filter: none); T125 circadian periods only change the soft pedestal glow.
 * Not wired into main.js in this slice.
 */

import { t as defaultTranslate } from '../locales/i18n.js';
import { listPorcelainCollectionObjects } from '../core/porcelainCollectionCatalog.js';
import {
  CIRCADIAN_PERIODS,
  resolveCircadianPeriod
} from '../core/zenSpaceBackdrop/circadianDaylight.js';
import {
  DESK_ORNAMENT_SLOTS,
  createQuietRoomDeskOrnamentsStore,
  resolveDeskOrnamentSlotIndex
} from '../core/quietRoomDeskOrnaments.js';
import { Z } from './zIndexLayers.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';

export const QUIET_ROOM_DESK_ORNAMENTS_TESTID = 'quiet-room-desk-ornaments';
export const QUIET_ROOM_DESK_ORNAMENTS_STYLE_ID = 'quiet-room-desk-ornaments-styles-v1';
export const DESK_ORNAMENT_DAYLIGHT_PERIODS = CIRCADIAN_PERIODS;
/**
 * T60b P1-1: while open, the "Place a keepsake here" picker is portaled to
 * document.body so it leaves the home stage stacking context (stage z1, desk
 * overlay z1) and paints above #sprite-overlay (Z.SPRITE = 3). Registered
 * glass-card layer; the desk overlay itself stays low while the picker is closed.
 */
export const QUIET_ROOM_DESK_PICKER_OPEN_Z_INDEX = String(Z.GLASS_CARD);
export const QUIET_ROOM_DESK_PICKER_ESCAPE_ID = 'quiet-room-desk-ornaments-picker';

export const QUIET_ROOM_DESK_ORNAMENT_COPY_KEYS = Object.freeze({
  regionLabel: 'QUIET_ROOM_DESK_ORNAMENT_REGION_LABEL',
  hide: 'QUIET_ROOM_DESK_ORNAMENT_HIDE',
  show: 'QUIET_ROOM_DESK_ORNAMENT_SHOW',
  toggleLabel: 'QUIET_ROOM_DESK_ORNAMENT_TOGGLE_LABEL',
  choose: 'QUIET_ROOM_DESK_ORNAMENT_CHOOSE',
  clearSlot: 'QUIET_ROOM_DESK_ORNAMENT_CLEAR_SLOT',
  emptySlot: 'QUIET_ROOM_DESK_ORNAMENT_EMPTY_SLOT',
  pickerTitle: 'QUIET_ROOM_DESK_ORNAMENT_PICKER_TITLE',
  pickerEmpty: 'QUIET_ROOM_DESK_ORNAMENT_PICKER_EMPTY',
  close: 'QUIET_ROOM_DESK_ORNAMENT_CLOSE',
  slotLabel: 'QUIET_ROOM_DESK_ORNAMENT_SLOT_LABEL'
});

const K = QUIET_ROOM_DESK_ORNAMENT_COPY_KEYS;
const CONTROLLER = Symbol.for('focusTiger.quietRoomDeskOrnaments.controller');

const STYLE_TEXT = `
    .qr-desk-ornaments {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .qr-desk-ornaments__slot {
      position: absolute;
      width: 72px;
      height: 84px;
      padding: 0;
      border: 0;
      background: transparent;
      pointer-events: auto;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
    }
    .qr-desk-ornaments__slot[data-slot-id="desk-left"] { left: 4%; bottom: 16%; }
    .qr-desk-ornaments__slot[data-slot-id="desk-right"] { right: 4%; bottom: 16%; }
    .qr-desk-ornaments__slot[data-slot-id="windowsill"] { right: 4%; top: 22%; }
    .qr-desk-ornaments__glow {
      position: absolute;
      left: 6%;
      right: 6%;
      bottom: 2px;
      height: 22px;
      border-radius: 50%;
      pointer-events: none;
      background: radial-gradient(ellipse at center, rgba(255, 236, 200, 0.42), rgba(255, 236, 200, 0) 72%);
      box-shadow: 0 6px 14px rgba(92, 70, 42, 0.16);
      transition: background 600ms ease, box-shadow 600ms ease;
    }
    .qr-desk-ornaments[data-circadian-period="morning"] .qr-desk-ornaments__glow {
      background: radial-gradient(ellipse at center, rgba(214, 236, 214, 0.46), rgba(214, 236, 214, 0) 72%);
      box-shadow: 0 6px 14px rgba(70, 96, 74, 0.14);
    }
    .qr-desk-ornaments[data-circadian-period="midday"] .qr-desk-ornaments__glow {
      background: radial-gradient(ellipse at center, rgba(255, 250, 236, 0.40), rgba(255, 250, 236, 0) 72%);
      box-shadow: 0 5px 12px rgba(80, 72, 56, 0.12);
    }
    .qr-desk-ornaments[data-circadian-period="evening"] .qr-desk-ornaments__glow {
      background: radial-gradient(ellipse at center, rgba(255, 206, 140, 0.50), rgba(255, 206, 140, 0) 72%);
      box-shadow: 0 6px 16px rgba(120, 72, 30, 0.20);
    }
    .qr-desk-ornaments[data-circadian-period="night"] .qr-desk-ornaments__glow {
      background: radial-gradient(ellipse at center, rgba(176, 190, 230, 0.34), rgba(176, 190, 230, 0) 72%);
      box-shadow: 0 6px 16px rgba(24, 30, 60, 0.26);
    }
    .qr-desk-ornaments__art {
      position: relative;
      width: 64px;
      height: 64px;
      object-fit: contain;
      filter: none;
      opacity: 1;
      pointer-events: none;
    }
    .qr-desk-ornaments__empty {
      position: relative;
      width: 40px;
      height: 40px;
      margin-bottom: 8px;
      border-radius: 50%;
      border: 1px dashed rgba(139, 115, 85, 0.38);
      pointer-events: none;
    }
    .qr-desk-ornaments__toggle {
      position: absolute;
      right: 4%;
      bottom: calc(16% + 92px);
      pointer-events: auto;
      border: 1px solid rgba(139, 115, 85, 0.28);
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 0.75rem;
      color: #2c1f14;
      background: rgba(255, 252, 245, 0.78);
      cursor: pointer;
    }
    .qr-desk-ornaments__toggle:hover {
      background: rgba(255, 252, 245, 0.92);
    }
    .qr-desk-ornaments__slot[hidden],
    .qr-desk-ornaments__toggle[hidden] { display: none; }
    .qr-desk-ornaments[data-desk-empty="true"] .qr-desk-ornaments__slot,
    .qr-desk-ornaments[data-desk-empty="true"] .qr-desk-ornaments__toggle,
    .qr-desk-ornaments[data-desk-empty="true"] .qr-desk-ornaments__picker { display: none; }
    .qr-desk-ornaments__picker {
      position: absolute;
      left: 50%;
      bottom: 18%;
      transform: translateX(-50%);
      width: min(320px, 60%);
      max-height: 42%;
      overflow: auto;
      pointer-events: auto;
      padding: 12px;
      border-radius: 14px;
      border: 1px solid rgba(139, 115, 85, 0.18);
      background: rgba(255, 252, 245, 0.62);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      color: rgba(58, 46, 32, 0.92);
    }
    .qr-desk-ornaments__picker[hidden] { display: none; }
    .qr-desk-ornaments__picker-title { margin: 0 0 8px; font-size: 0.9rem; }
    .qr-desk-ornaments__choices {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(56px, 1fr));
      gap: 8px;
    }
    .qr-desk-ornaments__choice {
      border: 1px solid rgba(139, 115, 85, 0.18);
      border-radius: 10px;
      background: rgba(255, 252, 245, 0.5);
      padding: 4px;
      cursor: pointer;
    }
    .qr-desk-ornaments__choice img {
      width: 48px;
      height: 48px;
      object-fit: contain;
      filter: none;
      opacity: 1;
    }
    .qr-desk-ornaments__picker-actions {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      margin-top: 8px;
    }
    .qr-desk-ornaments__picker-actions button {
      border: 1px solid rgba(139, 115, 85, 0.22);
      border-radius: 999px;
      padding: 3px 10px;
      background: rgba(255, 252, 245, 0.7);
      color: inherit;
      cursor: pointer;
    }
    .qr-desk-ornaments[data-visible="false"] .qr-desk-ornaments__slot,
    .qr-desk-ornaments[data-visible="false"] .qr-desk-ornaments__picker { display: none; }
    @media (prefers-reduced-motion: reduce) {
      .qr-desk-ornaments__glow { transition: none; }
    }
`;

function injectStyles(doc) {
  if (!doc || typeof doc.createElement !== 'function') return;
  if (typeof doc.getElementById === 'function' && doc.getElementById(QUIET_ROOM_DESK_ORNAMENTS_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = QUIET_ROOM_DESK_ORNAMENTS_STYLE_ID;
  style.textContent = STYLE_TEXT;
  const host = doc.head || doc.body || doc.documentElement;
  if (host && typeof host.appendChild === 'function') host.appendChild(style);
}

function el(doc, tag, className) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  return node;
}

function normalizePeriod(period) {
  return DESK_ORNAMENT_DAYLIGHT_PERIODS.includes(period) ? period : null;
}

function readDomPeriod(doc) {
  if (!doc) return null;
  const candidates = [];
  if (typeof doc.getElementById === 'function') candidates.push(doc.getElementById('ft-zen-space-backdrop'));
  candidates.push(doc.documentElement, doc.body);
  if (typeof doc.querySelector === 'function') {
    try {
      candidates.push(doc.querySelector('[data-circadian-period]'));
    } catch {
      // ignore selector failures in partial documents
    }
  }
  for (const node of candidates) {
    const value = node && typeof node.getAttribute === 'function' ? node.getAttribute('data-circadian-period') : null;
    const period = normalizePeriod(value);
    if (period) return period;
  }
  return null;
}

function findExisting(container) {
  if (!container || !Array.isArray(container.childNodes) && !container.childNodes) return null;
  for (const child of Array.from(container.childNodes || [])) {
    if (child && typeof child.getAttribute === 'function' && child.getAttribute('data-testid') === QUIET_ROOM_DESK_ORNAMENTS_TESTID) {
      return child;
    }
  }
  return null;
}

/**
 * @param {object} [options]
 * @param {Document} [options.document]
 * @param {ReturnType<typeof createQuietRoomDeskOrnamentsStore>} [options.store]
 * @param {(key: string) => string} [options.translate]
 * @param {string} [options.daylightPeriod]
 * @param {Iterable<string> | (() => Iterable<string>)} [options.ownedArtifactIds]
 * @param {() => Array<object>} [options.listArtifacts]
 * @param {boolean} [options.observeDaylight]
 * @param {() => Date} [options.now]
 */
export function createQuietRoomDeskOrnamentsOverlay(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const doc = opts.document || (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('QuietRoomDeskOrnamentsUI requires a document');
  const translate = typeof opts.translate === 'function' ? opts.translate : defaultTranslate;
  const store =
    opts.store ||
    createQuietRoomDeskOrnamentsStore({
      ownedArtifactIds: opts.ownedArtifactIds
    });
  const listArtifacts =
    typeof opts.listArtifacts === 'function' ? opts.listArtifacts : listPorcelainCollectionObjects;
  const now = typeof opts.now === 'function' ? opts.now : () => new Date();
  const observeDaylight = opts.observeDaylight !== false;

  injectStyles(doc);

  const root = el(doc, 'div', 'qr-desk-ornaments');
  root.setAttribute('data-testid', QUIET_ROOM_DESK_ORNAMENTS_TESTID);
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', translate(K.regionLabel));

  const toggle = el(doc, 'button', 'qr-desk-ornaments__toggle');
  toggle.setAttribute('type', 'button');
  toggle.setAttribute('data-testid', 'quiet-room-desk-ornaments-toggle');
  root.appendChild(toggle);

  const slotButtons = DESK_ORNAMENT_SLOTS.map((slot) => {
    const button = el(doc, 'button', 'qr-desk-ornaments__slot');
    button.setAttribute('type', 'button');
    button.setAttribute('data-slot-index', String(slot.index));
    button.setAttribute('data-slot-id', slot.id);
    button.setAttribute('data-testid', 'quiet-room-desk-ornament-slot-' + slot.index);
    const glow = el(doc, 'span', 'qr-desk-ornaments__glow');
    glow.setAttribute('aria-hidden', 'true');
    button.appendChild(glow);
    root.appendChild(button);
    return button;
  });

  const picker = el(doc, 'div', 'qr-desk-ornaments__picker');
  picker.setAttribute('data-testid', 'quiet-room-desk-ornaments-picker');
  picker.setAttribute('role', 'dialog');
  picker.hidden = true;
  root.appendChild(picker);

  let openSlot = -1;
  let pickerPortaled = false;
  let releasePickerEscape = null;
  let explicitPeriod = normalizePeriod(opts.daylightPeriod);
  let destroyed = false;
  let observer = null;
  const cleanups = [];

  function on(node, type, handler) {
    node.addEventListener(type, handler);
    cleanups.push(() => node.removeEventListener && node.removeEventListener(type, handler));
  }

  function currentPeriod() {
    if (explicitPeriod) return explicitPeriod;
    return readDomPeriod(doc) || resolveCircadianPeriod(now());
  }

  function artifactName(artifact) {
    if (!artifact) return '';
    if (artifact.nameKey) {
      const text = translate(artifact.nameKey);
      if (text && text !== artifact.nameKey) return text;
    }
    return artifact.id || '';
  }

  function availableArtifacts() {
    let list = [];
    try {
      list = listArtifacts() || [];
    } catch {
      list = [];
    }
    return list.filter((item) => item && store.isArtifactAllowed(item.id));
  }

  function hasPlacedKeepsake() {
    return store.getResolvedSlots().some((slot) => Boolean(slot.artifactId));
  }

  /**
   * A scoped owned list with nothing owned and nothing placed means the desk
   * has no keepsakes at all: hide the empty dashed slots and the toggle.
   * An unscoped store (no owned list given) keeps the legacy full-catalog view.
   */
  function isDeskEmpty() {
    if (typeof store.isOwnershipScoped !== 'function' || !store.isOwnershipScoped()) return false;
    if (hasPlacedKeepsake()) return false;
    return availableArtifacts().length === 0;
  }

  function renderSlots() {
    const state = store.getState();
    const deskEmpty = isDeskEmpty();
    root.setAttribute('data-desk-empty', deskEmpty ? 'true' : 'false');
    toggle.hidden = deskEmpty;
    if (deskEmpty && openSlot >= 0) closePicker();
    for (const button of slotButtons) button.hidden = deskEmpty;
    root.setAttribute('data-visible', state.visible ? 'true' : 'false');
    toggle.textContent = translate(state.visible ? K.hide : K.show);
    toggle.setAttribute('aria-label', translate(K.toggleLabel));
    toggle.setAttribute('aria-pressed', state.visible ? 'true' : 'false');
    const resolved = store.getResolvedSlots();
    resolved.forEach((slot, i) => {
      const button = slotButtons[i];
      while (button.childNodes.length > 1) button.removeChild(button.childNodes[button.childNodes.length - 1]);
      const slotName = translate(slot.nameKey);
      if (slot.artifact) {
        const img = el(doc, 'img', 'qr-desk-ornaments__art');
        img.setAttribute('src', slot.artifact.src || '');
        img.setAttribute('alt', artifactName(slot.artifact));
        img.setAttribute('draggable', 'false');
        img.style.filter = 'none';
        button.appendChild(img);
        button.setAttribute('data-artifact-id', slot.artifactId);
        button.setAttribute('aria-label', translate(K.slotLabel).replace('{slot}', slotName).replace('{name}', artifactName(slot.artifact)));
      } else {
        const empty = el(doc, 'span', 'qr-desk-ornaments__empty');
        empty.setAttribute('aria-hidden', 'true');
        button.appendChild(empty);
        button.setAttribute('data-artifact-id', '');
        button.setAttribute('aria-label', translate(K.slotLabel).replace('{slot}', slotName).replace('{name}', translate(K.emptySlot)));
      }
    });
  }

  /**
   * Portal only in a laid-out document (real browser): the picker needs the
   * overlay rect to keep its in-stage placement once it lives on body.
   * Layout-free test documents keep the picker inside the overlay root.
   */
  function canPortalPicker() {
    return Boolean(
      doc.body &&
        doc.body !== root &&
        typeof doc.body.appendChild === 'function' &&
        typeof root.getBoundingClientRect === 'function'
    );
  }

  function positionPortaledPicker() {
    if (!picker.style) return;
    let rect = null;
    try {
      rect = root.getBoundingClientRect();
    } catch {
      rect = null;
    }
    const view = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    const viewportHeight = view && Number(view.innerHeight) > 0 ? Number(view.innerHeight) : 0;
    if (!rect || !(rect.width > 0) || !(rect.height > 0) || !viewportHeight) return;
    // Mirror the in-overlay placement: centered, bottom 18% of the overlay,
    // width min(320px, 60%), max-height 42%.
    picker.style.left = rect.left + rect.width / 2 + 'px';
    picker.style.right = 'auto';
    picker.style.bottom = viewportHeight - rect.bottom + rect.height * 0.18 + 'px';
    picker.style.width = Math.min(320, rect.width * 0.6) + 'px';
    picker.style.maxHeight = rect.height * 0.42 + 'px';
  }

  function portalPicker() {
    if (!canPortalPicker()) return;
    try {
      if (picker.parentNode !== doc.body) doc.body.appendChild(picker);
    } catch {
      return;
    }
    pickerPortaled = picker.parentNode === doc.body;
    if (!pickerPortaled || !picker.style) return;
    picker.style.position = 'fixed';
    picker.style.zIndex = QUIET_ROOM_DESK_PICKER_OPEN_Z_INDEX;
    picker.setAttribute('data-desk-picker-portaled', 'true');
    positionPortaledPicker();
  }

  function restorePicker() {
    if (!pickerPortaled) return;
    pickerPortaled = false;
    try {
      if (picker.parentNode && picker.parentNode !== root) picker.parentNode.removeChild(picker);
      if (picker.parentNode !== root) root.appendChild(picker);
    } catch {
      // ignore
    }
    if (typeof picker.removeAttribute === 'function') picker.removeAttribute('data-desk-picker-portaled');
    if (picker.style) {
      for (const prop of ['position', 'zIndex', 'left', 'right', 'bottom', 'width', 'maxHeight']) {
        picker.style[prop] = '';
      }
    }
  }

  function bindPickerEscape() {
    if (releasePickerEscape) return;
    try {
      ensureOverlayEscapeListener();
      releasePickerEscape = pushOverlayEscapeLayer({
        id: QUIET_ROOM_DESK_PICKER_ESCAPE_ID,
        dismiss: () => closePicker()
      });
    } catch {
      releasePickerEscape = null;
    }
  }

  function unbindPickerEscape() {
    const release = releasePickerEscape;
    releasePickerEscape = null;
    if (typeof release === 'function') {
      try {
        release();
      } catch {
        // ignore
      }
    }
  }

  function closePicker() {
    openSlot = -1;
    picker.hidden = true;
    while (picker.childNodes.length) picker.removeChild(picker.childNodes[0]);
    restorePicker();
    unbindPickerEscape();
  }

  function openPicker(slotIndex) {
    openSlot = slotIndex;
    while (picker.childNodes.length) picker.removeChild(picker.childNodes[0]);
    picker.hidden = false;
    portalPicker();
    bindPickerEscape();
    const title = el(doc, 'p', 'qr-desk-ornaments__picker-title');
    title.textContent = translate(K.pickerTitle);
    picker.appendChild(title);
    const choices = el(doc, 'div', 'qr-desk-ornaments__choices');
    const items = availableArtifacts();
    if (items.length === 0) {
      const empty = el(doc, 'p', 'qr-desk-ornaments__picker-empty');
      empty.textContent = translate(K.pickerEmpty);
      picker.appendChild(empty);
    }
    for (const item of items) {
      const choice = el(doc, 'button', 'qr-desk-ornaments__choice');
      choice.setAttribute('type', 'button');
      choice.setAttribute('data-artifact-id', item.id);
      choice.setAttribute('aria-label', artifactName(item));
      const img = el(doc, 'img', '');
      img.setAttribute('src', item.src || '');
      img.setAttribute('alt', '');
      img.style.filter = 'none';
      choice.appendChild(img);
      on(choice, 'click', () => {
        store.setSlotArtifact(openSlot, item.id);
        closePicker();
      });
      choices.appendChild(choice);
    }
    picker.appendChild(choices);
    const actions = el(doc, 'div', 'qr-desk-ornaments__picker-actions');
    const clear = el(doc, 'button', '');
    clear.setAttribute('type', 'button');
    clear.setAttribute('data-testid', 'quiet-room-desk-ornaments-clear-slot');
    clear.textContent = translate(K.clearSlot);
    on(clear, 'click', () => {
      store.clearSlot(openSlot);
      closePicker();
    });
    const close = el(doc, 'button', '');
    close.setAttribute('type', 'button');
    close.setAttribute('data-testid', 'quiet-room-desk-ornaments-close-picker');
    close.textContent = translate(K.close);
    on(close, 'click', () => closePicker());
    actions.appendChild(clear);
    actions.appendChild(close);
    picker.appendChild(actions);
  }

  function applyPeriod() {
    root.setAttribute('data-circadian-period', currentPeriod());
  }

  function refresh() {
    if (destroyed) return;
    renderSlots();
    applyPeriod();
    if (openSlot >= 0 && !store.getState().visible) closePicker();
  }

  on(toggle, 'click', () => {
    store.toggleVisible();
    if (!store.getState().visible) closePicker();
  });
  slotButtons.forEach((button, index) => {
    on(button, 'click', () => {
      if (isDeskEmpty()) return;
      if (openSlot === index) closePicker();
      else openPicker(index);
    });
  });

  const unsubscribe = store.subscribe(() => refresh());

  if (observeDaylight && typeof MutationObserver === 'function') {
    try {
      observer = new MutationObserver(() => {
        if (!explicitPeriod) applyPeriod();
      });
      const targets = [doc.documentElement, doc.body];
      if (typeof doc.getElementById === 'function') targets.push(doc.getElementById('ft-zen-space-backdrop'));
      for (const target of targets) {
        if (target) observer.observe(target, { attributes: true, attributeFilter: ['data-circadian-period'] });
      }
    } catch {
      observer = null;
    }
  }

  refresh();

  const controller = {
    element: root,
    store,
    refresh,
    setDaylightPeriod(period) {
      explicitPeriod = normalizePeriod(period);
      applyPeriod();
      return root.getAttribute('data-circadian-period');
    },
    getDaylightPeriod() {
      return root.getAttribute('data-circadian-period');
    },
    openSlotPicker(slot) {
      const index = resolveDeskOrnamentSlotIndex(slot);
      if (index >= 0) openPicker(index);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      closePicker();
      unsubscribe();
      for (const cleanup of cleanups.splice(0)) {
        try {
          cleanup();
        } catch {
          // ignore
        }
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (picker.parentNode && picker.parentNode !== root) {
        try {
          picker.parentNode.removeChild(picker);
        } catch {
          // ignore
        }
      }
      if (root.parentNode) root.parentNode.removeChild(root);
      if (root[CONTROLLER] === controller) delete root[CONTROLLER];
    }
  };
  root[CONTROLLER] = controller;
  return controller;
}

/**
 * Idempotent mount. Returns the existing controller when already mounted.
 * @param {Element} container
 * @param {object} [options]
 */
export function appendQuietRoomDeskOrnaments(container, options = {}) {
  if (!container || typeof container.appendChild !== 'function') {
    throw new Error('appendQuietRoomDeskOrnaments requires a container');
  }
  const existing = findExisting(container);
  if (existing && existing[CONTROLLER]) return existing[CONTROLLER];
  const controller = createQuietRoomDeskOrnamentsOverlay({
    ...options,
    document: options.document || container.ownerDocument
  });
  container.appendChild(controller.element);
  return controller;
}
