/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T163 Voice OS global shortcut settings card.
 * Same calm sanctuary glass card as ThreeBreathsHotkeyPreferenceUI.
 * The Preferences entry is injected right after the Three Breaths entry by
 * mountVoiceOsHotkeySettingsEntry (called from threeBreathsQuickSessionBootstrap),
 * so the shared menu shells, catalog and index.html stay untouched.
 * Copy is read straight from locales/slices/t163-voice-os-global-hotkey.json
 * with an English fallback, so the generated locale index is never required.
 */

import { getLocale, onLocaleChange } from '../locales/i18n.js';
import slice from '../locales/slices/t163-voice-os-global-hotkey.json' with { type: 'json' };
import { getDesktopShellBridge } from '../core/desktopShell.js';
import { acceleratorFromKeyEvent } from '../core/globalSitHotkeyPolicy.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';
import { fillPreferencesCenterRow } from './preferencesCenterRow.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';

const STYLE_ID = 'voice-os-hotkey-preference-styles-v1';
export const DEFAULT_VOICE_OS_ACCELERATOR = 'Command+Shift+Y';
export const VOICE_OS_HOTKEY_ENTRY_PROXY = 'voice-os-hotkey';
export const VOICE_OS_HOTKEY_ENTRY_TESTID = 'idle-voice-os-hotkey';

/**
 * @param {string} key
 * @param {string} [locale]
 * @returns {string}
 */
const MAC_SYMBOLS = Object.freeze({
  command: '⌘',
  cmd: '⌘',
  meta: '⌘',
  super: '⌘',
  control: '⌃',
  ctrl: '⌃',
  alt: '⌥',
  option: '⌥',
  shift: '⇧'
});
const PC_LABELS = Object.freeze({
  command: 'Ctrl',
  cmd: 'Ctrl',
  meta: 'Ctrl',
  super: 'Ctrl',
  commandorcontrol: 'Ctrl',
  cmdorctrl: 'Ctrl',
  control: 'Ctrl',
  ctrl: 'Ctrl',
  alt: 'Alt',
  option: 'Alt',
  shift: 'Shift'
});

/**
 * @param {object} [globalObj]
 * @returns {boolean}
 */
export function isMacLikePlatform(globalObj = globalThis) {
  try {
    const nav = globalObj?.navigator;
    const hint = String(nav?.userAgentData?.platform || nav?.platform || nav?.userAgent || '');
    if (/mac|iphone|ipad/i.test(hint)) return true;
    if (hint) return false;
  } catch {
    /* ignore */
  }
  return false;
}

/**
 * Human-readable shortcut: CommandOrControl+Shift+Y becomes ⌘⇧Y on macOS,
 * Ctrl+Shift+Y elsewhere.
 *
 * @param {string} accelerator
 * @param {boolean} [isMac]
 * @returns {string}
 */
export function formatVoiceOsAcceleratorForDisplay(accelerator, isMac = isMacLikePlatform()) {
  const raw = String(accelerator || '').trim();
  if (!raw) return '';
  const parts = raw.split('+').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return raw;
  const out = parts.map((part) => {
    const key = part.toLowerCase().replace(/\s+/g, '');
    if (key === 'commandorcontrol' || key === 'cmdorctrl') return isMac ? '⌘' : 'Ctrl';
    if (isMac && MAC_SYMBOLS[key]) return MAC_SYMBOLS[key];
    if (!isMac && PC_LABELS[key]) return PC_LABELS[key];
    return part.length === 1 ? part.toUpperCase() : part;
  });
  return isMac ? out.join('') : out.join('+');
}

export function voiceOsHotkeyCopy(key, locale = getLocale()) {
  const pack = /** @type {Record<string, Record<string, string>>} */ (slice);
  const dict = pack[locale] || pack.en;
  return (dict && typeof dict[key] === 'string' ? dict[key] : pack.en[key]) || key;
}

function bridge(globalObj) {
  const shell = getDesktopShellBridge(globalObj);
  if (shell) return shell;
  try {
    const alias = globalObj && globalObj.focusTigerDesktop;
    return alias && typeof alias === 'object' ? alias : null;
  } catch {
    return null;
  }
}

/** @returns {boolean} */
export function canUseVoiceOsHotkey(globalObj = globalThis) {
  const shell = bridge(globalObj);
  return Boolean(
    shell &&
      shell.isDesktop === true &&
      typeof shell.getVoiceOsHotkey === 'function' &&
      typeof shell.setVoiceOsHotkey === 'function'
  );
}

/**
 * @param {string} reason
 * @returns {string}
 */
export function voiceOsHotkeyStatusKey(reason) {
  switch (reason) {
    case 'ok':
      return 'VOICE_OS_HOTKEY_STATUS_OK';
    case 'disabled':
      return 'VOICE_OS_HOTKEY_STATUS_DISABLED';
    case 'sit-hotkey-conflict':
      return 'VOICE_OS_HOTKEY_STATUS_SIT_CONFLICT';
    case 'three-breaths-hotkey-conflict':
      return 'VOICE_OS_HOTKEY_STATUS_THREE_BREATHS_CONFLICT';
    case 'control-option':
      return 'VOICE_OS_HOTKEY_STATUS_CONTROL_OPTION';
    case 't10-reserved':
      return 'VOICE_OS_HOTKEY_STATUS_T10';
    case 'invalid':
    case 'empty':
      return 'VOICE_OS_HOTKEY_STATUS_INVALID';
    case 'unavailable':
      return 'VOICE_OS_HOTKEY_DESKTOP_ONLY';
    default:
      return 'VOICE_OS_HOTKEY_STATUS_UNREGISTERED';
  }
}

/** @type {VoiceOsHotkeyPreferenceUI | null} */
let singleton = null;

export function openVoiceOsHotkeyPreference(mountRoot = document.body, handlers = {}) {
  if (!singleton) {
    singleton = new VoiceOsHotkeyPreferenceUI(mountRoot, handlers);
  }
  singleton.openPanel();
  return singleton;
}

export class VoiceOsHotkeyPreferenceUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {{ onClose?: Function, onOpen?: Function, globalObj?: object }} [handlers]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._globalObj = handlers.globalObj ?? globalThis;
    this._expanded = false;
    this._capturing = false;
    this._accelerator = DEFAULT_VOICE_OS_ACCELERATOR;
    this._enabled = true;
    this._registered = false;
    this._available = false;
    this._reason = 'ok';
    this._hydrated = false;

    const doc = mountRoot.ownerDocument || document;
    const el = (tag, cls, testid) => {
      const node = doc.createElement(tag);
      if (cls) node.className = cls;
      if (testid) node.dataset.testid = testid;
      return node;
    };

    this.root = el('div', 'voice-os-hotkey-pref');
    this.root.id = 'voice-os-hotkey-preference';
    this.root.hidden = true;
    this.root.dataset.testid = 'voice-os-hotkey-preference';

    this.panel = el('div', 'voice-os-hotkey-pref__panel');
    this.panel.id = 'voice-os-hotkey-preference-panel';
    this.panel.hidden = true;
    // Positioned inline (same placement as the Three Breaths card) so no new
    // fixed-layer file needs registering in docs/Z_INDEX.md.
    Object.assign(this.panel.style, {
      position: 'fixed',
      zIndex: String(Z.REMINDER_PANEL)
    });
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-labelledby', 'voice-os-hotkey-preference-title');

    this.titleEl = el('p', 'voice-os-hotkey-pref__title');
    this.titleEl.id = 'voice-os-hotkey-preference-title';

    this.enableLabel = el('label', 'voice-os-hotkey-pref__enable');
    this.enableInput = el('input', '', 'voice-os-hotkey-enable');
    this.enableInput.type = 'checkbox';
    this.enableText = el('span');
    this.enableLabel.append(this.enableInput, this.enableText);
    this.enableInput.addEventListener('change', () => {
      this._stopCapture();
      void this._save({ enabled: this.enableInput.checked === true });
    });

    this.currentLabel = el('p', 'voice-os-hotkey-pref__current-label');
    this.currentValue = el('p', 'voice-os-hotkey-pref__current', 'voice-os-hotkey-current');

    this.captureBtn = el('button', 'voice-os-hotkey-pref__action', 'voice-os-hotkey-capture');
    this.captureBtn.type = 'button';
    this.captureBtn.addEventListener('click', () => this._beginCapture());

    this.restoreBtn = el('button', 'voice-os-hotkey-pref__action', 'voice-os-hotkey-restore');
    this.restoreBtn.type = 'button';
    this.restoreBtn.addEventListener('click', () => {
      this._stopCapture();
      void this._save({ accelerator: DEFAULT_VOICE_OS_ACCELERATOR });
    });

    this.hintEl = el('p', 'voice-os-hotkey-pref__hint', 'voice-os-hotkey-hint');
    this.statusEl = el('p', 'voice-os-hotkey-pref__status', 'voice-os-hotkey-status');
    this.statusEl.id = 'voice-os-hotkey-preference-status';
    this.statusEl.setAttribute('role', 'status');

    this.closeBtn = el('button', 'voice-os-hotkey-pref__close', 'voice-os-hotkey-close');
    this.closeBtn.type = 'button';
    this.closeBtn.addEventListener('click', () => this.closePanel());

    this.panel.append(
      this.titleEl,
      this.enableLabel,
      this.currentLabel,
      this.currentValue,
      this.captureBtn,
      this.restoreBtn,
      this.hintEl,
      this.statusEl,
      this.closeBtn
    );
    this.root.appendChild(this.panel);
    mountRoot.appendChild(this.root);

    this._doc = doc;
    this._onDocPointer = (event) => {
      if (!this._expanded) return;
      const target = event.target;
      if (this.root.contains(target)) return;
      if (this.panel.contains(target)) return;
      if (shouldIgnoreOutsideDismissTarget(target)) return;
      this.closePanel();
    };
    doc.addEventListener('pointerdown', this._onDocPointer, true);
    this._onKeyDown = (event) => this._handleCaptureKey(event);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._render());
    this._render();
  }

  _usable() {
    return canUseVoiceOsHotkey(this._globalObj) && this._available !== false;
  }

  _desktopOnly() {
    return !canUseVoiceOsHotkey(this._globalObj) || (this._hydrated && !this._available);
  }

  /**
   * Keep the card from covering the Preferences drawer (right-side
   * #ft-wide-more-menu): dock it just left of the drawer when the drawer is
   * visible; otherwise keep the default bottom-right placement.
   */
  _placePanel() {
    const style = this.panel?.style;
    if (!style) return;
    try {
      const doc = this._doc;
      const menu = doc?.getElementById?.('ft-wide-more-menu') || null;
      const vw = Number(this._globalObj?.innerWidth) || 0;
      let docked = false;
      if (menu && menu.hidden !== true && typeof menu.getBoundingClientRect === 'function' && vw > 0) {
        const rect = menu.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.left > 360) {
          style.right = Math.round(Math.max(16, vw - rect.left + 12)) + 'px';
          style.left = 'auto';
          docked = true;
        }
      }
      if (!docked) {
        style.right = '';
        style.left = '';
      }
      if (this.panel.dataset) {
        this.panel.dataset.placement = docked ? 'beside-preferences' : 'bottom-right';
      }
    } catch {
      /* placement is best-effort */
    }
  }

  openPanel() {
    this._expanded = true;
    this.root.hidden = false;
    this.panel.hidden = false;
    this._placePanel();
    this._pushEscapeLayer();
    this.handlers.onOpen?.();
    void this._hydrate().then(() => {
      try {
        (this._usable() ? this.enableInput : this.closeBtn).focus({ preventScroll: true });
      } catch {
        /* focus is best-effort */
      }
    });
  }

  _pushEscapeLayer() {
    this._releaseEscapeLayer();
    ensureOverlayEscapeListener();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'voice-os-hotkey-preference-panel',
      dismiss: () => {
        if (this._capturing) {
          this._stopCapture();
          this._render();
          return;
        }
        this.closePanel();
      }
    });
  }

  _releaseEscapeLayer() {
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
  }

  closePanel() {
    if (!this._expanded) return;
    this._stopCapture();
    this._releaseEscapeLayer();
    this._expanded = false;
    this.panel.hidden = true;
    this.root.hidden = true;
    this.handlers.onClose?.();
  }

  _apply(snap) {
    if (typeof snap?.accelerator === 'string' && snap.accelerator.trim()) {
      this._accelerator = snap.accelerator;
    }
    if (typeof snap?.enabled === 'boolean') this._enabled = snap.enabled;
    this._registered = snap?.registered === true;
    this._available = snap?.available !== false;
  }

  async _hydrate() {
    if (!canUseVoiceOsHotkey(this._globalObj)) {
      this._available = false;
      this._reason = 'unavailable';
      this._hydrated = true;
      this._render();
      return;
    }
    try {
      const snap = await bridge(this._globalObj).getVoiceOsHotkey();
      this._apply(snap);
      this._reason = !this._enabled
        ? 'disabled'
        : this._registered
          ? 'ok'
          : typeof snap?.reason === 'string' && snap.reason !== 'ok'
            ? snap.reason
            : 'register-failed';
    } catch {
      this._reason = 'register-failed';
    }
    this._hydrated = true;
    this._render();
  }

  _beginCapture() {
    if (!this._usable() || !this._enabled) return;
    this._capturing = true;
    this._render();
    this._doc.addEventListener('keydown', this._onKeyDown, true);
  }

  _stopCapture() {
    if (!this._capturing) return;
    this._capturing = false;
    this._doc.removeEventListener('keydown', this._onKeyDown, true);
  }

  /** @param {KeyboardEvent} event */
  _handleCaptureKey(event) {
    if (!this._capturing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation?.();
      this._stopCapture();
      this._render();
      return;
    }
    const acc = acceleratorFromKeyEvent(event);
    if (!acc) return;
    event.preventDefault();
    event.stopPropagation?.();
    this._stopCapture();
    void this._save({ accelerator: acc });
  }

  /**
   * @param {{ accelerator?: string, enabled?: boolean }} payload
   */
  async _save(payload) {
    if (!canUseVoiceOsHotkey(this._globalObj)) {
      this._reason = 'unavailable';
      this._render();
      return null;
    }
    let result;
    try {
      result = await bridge(this._globalObj).setVoiceOsHotkey(payload);
    } catch {
      result = { ok: false, reason: 'register-failed' };
    }
    this._apply(result);
    this._reason = result?.ok === true
      ? this._enabled
        ? 'ok'
        : 'disabled'
      : typeof result?.reason === 'string'
        ? result.reason
        : 'register-failed';
    this._hydrated = true;
    this._render();
    return result;
  }

  _statusText() {
    if (this._desktopOnly()) return voiceOsHotkeyCopy('VOICE_OS_HOTKEY_DESKTOP_ONLY');
    if (!this._hydrated) return '';
    if (!this._enabled) return voiceOsHotkeyCopy('VOICE_OS_HOTKEY_STATUS_DISABLED');
    if (this._reason === 'ok' && this._registered) {
      return voiceOsHotkeyCopy('VOICE_OS_HOTKEY_STATUS_OK');
    }
    if (this._reason === 'ok') return voiceOsHotkeyCopy('VOICE_OS_HOTKEY_STATUS_UNREGISTERED');
    return voiceOsHotkeyCopy(voiceOsHotkeyStatusKey(this._reason));
  }

  _render() {
    const c = voiceOsHotkeyCopy;
    const desktopOnly = this._desktopOnly();
    this.titleEl.textContent = c('VOICE_OS_HOTKEY_PANEL_TITLE');
    this.enableText.textContent = c('VOICE_OS_HOTKEY_ENABLE_LABEL');
    this.enableInput.checked = this._enabled;
    this.enableInput.disabled = desktopOnly;
    this.enableLabel.hidden = desktopOnly;
    this.currentLabel.textContent = c('VOICE_OS_HOTKEY_CURRENT_LABEL');
    this.currentValue.textContent = formatVoiceOsAcceleratorForDisplay(
      this._accelerator,
      isMacLikePlatform(this._globalObj)
    );
    this.captureBtn.textContent = this._capturing
      ? c('VOICE_OS_HOTKEY_CAPTURING')
      : c('VOICE_OS_HOTKEY_CAPTURE');
    {
      const restoreCopy = c('VOICE_OS_HOTKEY_RESTORE');
      this.restoreBtn.textContent = isMacLikePlatform(this._globalObj)
        ? restoreCopy
        : restoreCopy.replace(/⌘⇧Y/g, 'Ctrl+Shift+Y');
    }
    const locked = desktopOnly || !this._enabled;
    this.captureBtn.disabled = locked;
    this.restoreBtn.disabled = locked;
    this.captureBtn.hidden = desktopOnly;
    this.restoreBtn.hidden = desktopOnly;
    this.hintEl.textContent = desktopOnly ? '' : c('VOICE_OS_HOTKEY_HINT');
    this.hintEl.hidden = desktopOnly;
    this.closeBtn.textContent = c('VOICE_OS_HOTKEY_CLOSE');
    this.statusEl.textContent = this._statusText();
    const ok = !desktopOnly && this._enabled && this._reason === 'ok' && this._registered;
    this.statusEl.dataset.state = desktopOnly || !this._enabled ? 'info' : ok ? 'ok' : 'fail';
    const statusIsError =
      !desktopOnly &&
      this._enabled &&
      this._hydrated === true &&
      (this._reason !== 'ok' || !this._registered);
    this.statusEl.classList?.toggle?.('samatia-notice-box', statusIsError);
    this.statusEl.classList?.toggle?.('samatia-notice-error', statusIsError);
  }

  _injectStyles() {
    if (this._doc.getElementById(STYLE_ID)) return;
    const style = this._doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .voice-os-hotkey-pref__panel {
        right: max(16px, env(safe-area-inset-right));
        bottom: max(16px, env(safe-area-inset-bottom));
        width: min(320px, calc(100vw - 32px));
        max-width: calc(100vw - 32px);
        box-sizing: border-box;
        max-height: calc(100dvh - max(16px, env(safe-area-inset-bottom)) - 64px);
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 16px 16px 12px;
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        color: #3d3229;
        box-shadow: ${GLASS_SHADOW};
        border: ${GLASS_BORDER};
      }
      .voice-os-hotkey-pref__title {
        margin: 0 0 12px;
        font-size: 15px;
        font-weight: 600;
      }
      .voice-os-hotkey-pref__enable {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 0 12px;
        font-size: 13px;
        cursor: pointer;
      }
      .voice-os-hotkey-pref__current-label,
      .voice-os-hotkey-pref__hint {
        margin: 0 0 4px;
        font-size: 12px;
        line-height: 1.4;
        opacity: 0.78;
      }
      .voice-os-hotkey-pref__current {
        margin: 0 0 10px;
        font-size: 14px;
        font-weight: 600;
      }
      .voice-os-hotkey-pref__action,
      .voice-os-hotkey-pref__close {
        width: 100%;
        padding: 8px 12px;
        margin: 0 0 10px;
        border-radius: 10px;
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL_STRONG};
        color: inherit;
        font-size: 13px;
        cursor: pointer;
      }
      .voice-os-hotkey-pref__action:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .voice-os-hotkey-pref__action:hover:not(:disabled),
      .voice-os-hotkey-pref__close:hover {
        background: rgba(255, 252, 245, 0.9);
      }
      .voice-os-hotkey-pref__status {
        margin: 0 0 12px;
        font-size: 12px;
        font-weight: 600;
      }
    `;
    this._doc.head.appendChild(style);
  }
}

function _proxyButtonIn(node) {
  if (node?.dataset && typeof node.dataset.proxy === 'string') return node;
  for (const child of node?.children || []) {
    const hit = _proxyButtonIn(child);
    if (hit) return hit;
  }
  return null;
}

function _rowOf(btn) {
  return btn.parentElement && String(btn.parentElement.tagName).toUpperCase() === 'LI'
    ? btn.parentElement
    : btn;
}

function _stripClonedState(cloneHost, btn) {
  for (const node of [cloneHost, btn]) {
    node.removeAttribute?.('id');
    node.classList?.remove?.('is-locked', 'is-static', 'is-beige-cta');
    if (node.dataset) {
      delete node.dataset.locked;
      delete node.dataset.menuHint;
      delete node.dataset.ftTbEntrySig;
      delete node.dataset.ftLoginEntrySig;
    }
    node.hidden = false;
  }
  btn.disabled = false;
  btn.removeAttribute?.('aria-disabled');
  btn.removeAttribute?.('aria-describedby');
  btn.dataset.proxy = VOICE_OS_HOTKEY_ENTRY_PROXY;
  btn.dataset.testid = VOICE_OS_HOTKEY_ENTRY_TESTID;
  btn.dataset.prefKind = 'page';
}

function _paintEntry(btn) {
  const label = voiceOsHotkeyCopy('VOICE_OS_HOTKEY_MENU_LABEL');
  const rich = Boolean(
    btn.classList?.contains?.('ft-pref-row') || btn.querySelector?.('.ft-pref-row__title')
  );
  const hint = rich ? voiceOsHotkeyCopy('VOICE_OS_HOTKEY_MENU_HINT') : '';
  const sig = JSON.stringify([rich ? 'row' : 'plain', label, hint]);
  const painted = (btn.childNodes?.length ?? btn.children?.length ?? 0) > 0;
  if (painted && btn.dataset?.ftVoiceOsEntrySig === sig) {
    if (btn.getAttribute?.('aria-label') !== label) btn.setAttribute?.('aria-label', label);
    return;
  }
  if (rich) {
    fillPreferencesCenterRow(btn, { label, hint, icon: '⌘', prefKind: 'page' });
  } else {
    btn.textContent = label;
  }
  btn.setAttribute?.('aria-label', label);
  if (btn.dataset) btn.dataset.ftVoiceOsEntrySig = sig;
}

/**
 * Place (or refresh) the Preferences entry beside the Three Breaths entry.
 * Idempotent: safe to call on every DOM mutation.
 *
 * @param {Document} [doc]
 * @returns {number}
 */
export function syncVoiceOsHotkeySettingsEntry(doc = globalThis.document) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return 0;
  const anchors = [
    ...doc.querySelectorAll('[data-proxy="three-breaths-hotkey"]'),
    ...doc.querySelectorAll('[data-proxy="global-sit-hotkey"]'),
    ...doc.querySelectorAll('[data-proxy="health-shortcut-log"]')
  ];
  const seenLists = new Set();
  let count = 0;
  for (const anchor of anchors) {
    const list = _rowOf(anchor).parentElement;
    if (!list || seenLists.has(list)) continue;
    seenLists.add(list);
    const tb = list.querySelector?.('[data-proxy="three-breaths-hotkey"]');
    const sit = list.querySelector?.('[data-proxy="global-sit-hotkey"]');
    const ref = tb && list.contains(tb) ? tb : sit && list.contains(sit) ? sit : anchor;
    const refRow = _rowOf(ref);
    let entryBtn = list.querySelector?.(
      `:scope > [data-proxy="${VOICE_OS_HOTKEY_ENTRY_PROXY}"], :scope > * > [data-proxy="${VOICE_OS_HOTKEY_ENTRY_PROXY}"]`
    );
    if (!entryBtn) {
      const cloneRow = refRow.cloneNode(true);
      entryBtn = cloneRow ? _proxyButtonIn(cloneRow) : null;
      if (!entryBtn) continue;
      _stripClonedState(cloneRow, entryBtn);
      refRow.after(cloneRow);
    }
    _paintEntry(entryBtn);
    count += 1;
  }
  return count;
}

let mountStarted = false;

/**
 * @param {Document} [doc]
 */
export function mountVoiceOsHotkeySettingsEntry(doc = globalThis.document) {
  if (mountStarted || !doc || typeof doc.addEventListener !== 'function') return;
  mountStarted = true;
  let observer = null;
  let syncing = false;
  const sync = () => {
    if (syncing) return;
    syncing = true;
    try {
      syncVoiceOsHotkeySettingsEntry(doc);
    } catch {
      /* never break the menu */
    } finally {
      try {
        observer?.takeRecords?.();
      } catch {
        /* observer may be gone */
      }
      syncing = false;
    }
  };
  doc.addEventListener(
    'click',
    (event) => {
      const btn = event.target?.closest?.(`[data-proxy="${VOICE_OS_HOTKEY_ENTRY_PROXY}"]`);
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      openVoiceOsHotkeyPreference(doc.body);
    },
    true
  );
  const start = () => {
    sync();
    if (typeof MutationObserver === 'function' && doc.body) {
      let queued = false;
      observer = new MutationObserver(() => {
        if (queued || syncing) return;
        queued = true;
        queueMicrotask(() => {
          queued = false;
          sync();
        });
      });
      observer.observe(doc.body, { childList: true, subtree: true });
      observer.takeRecords?.();
    }
    onLocaleChange(() => sync());
  };
  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
