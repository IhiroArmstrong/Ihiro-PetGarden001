/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T132-K2 Three Breaths global shortcut settings card.
 * Same calm sanctuary glass card as GlobalSitHotkeyPreferenceUI.
 * The Preferences entry is injected beside the Sit shortcut row (or, where
 * that row is hidden, e.g. web / non-macOS, before the shortcut log row) by
 * mountThreeBreathsHotkeySettingsEntry, so the shared menu shells and catalog
 * stay untouched.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  DEFAULT_THREE_BREATHS_ACCELERATOR,
  canUseThreeBreathsHotkey,
  readThreeBreathsHotkey,
  writeThreeBreathsHotkey,
  threeBreathsHotkeyStatusKey
} from '../core/threeBreathsHotkeyBridge.js';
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

const STYLE_ID = 'three-breaths-hotkey-preference-styles-v1';
export const THREE_BREATHS_HOTKEY_ENTRY_PROXY = 'three-breaths-hotkey';
export const THREE_BREATHS_HOTKEY_ENTRY_TESTID = 'idle-three-breaths-hotkey';

/** @type {ThreeBreathsHotkeyPreferenceUI | null} */
let singleton = null;

export function openThreeBreathsHotkeyPreference(mountRoot = document.body) {
  if (!singleton) {
    singleton = new ThreeBreathsHotkeyPreferenceUI(mountRoot);
  }
  singleton.openPanel();
  return singleton;
}

export class ThreeBreathsHotkeyPreferenceUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onClose]
   * @param {() => void} [handlers.onOpen]
   * @param {object} [handlers.globalObj] desktop bridge host (tests)
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._globalObj = handlers.globalObj ?? globalThis;
    this._expanded = false;
    this._capturing = false;
    this._accelerator = DEFAULT_THREE_BREATHS_ACCELERATOR;
    this._registered = false;
    this._available = false;
    this._reason = 'ok';
    this._hydrated = false;

    const doc = mountRoot.ownerDocument || document;

    this.root = doc.createElement('div');
    this.root.id = 'three-breaths-hotkey-preference';
    this.root.className = 'three-breaths-hotkey-pref';
    this.root.hidden = true;
    this.root.dataset.testid = 'three-breaths-hotkey-preference';

    this.panel = doc.createElement('div');
    this.panel.className = 'three-breaths-hotkey-pref__panel';
    this.panel.id = 'three-breaths-hotkey-preference-panel';
    this.panel.hidden = true;
    // Positioned inline (same placement as the Sit shortcut card) so no new
    // fixed-layer file needs registering in docs/Z_INDEX.md.
    Object.assign(this.panel.style, {
      position: 'fixed',
      zIndex: String(Z.REMINDER_PANEL)
    });
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-labelledby', 'three-breaths-hotkey-preference-title');

    this.titleEl = doc.createElement('p');
    this.titleEl.id = 'three-breaths-hotkey-preference-title';
    this.titleEl.className = 'three-breaths-hotkey-pref__title';

    this.currentLabel = doc.createElement('p');
    this.currentLabel.className = 'three-breaths-hotkey-pref__current-label';

    this.currentValue = doc.createElement('p');
    this.currentValue.className = 'three-breaths-hotkey-pref__current';
    this.currentValue.dataset.testid = 'three-breaths-hotkey-current';

    this.captureBtn = doc.createElement('button');
    this.captureBtn.type = 'button';
    this.captureBtn.className = 'three-breaths-hotkey-pref__action';
    this.captureBtn.dataset.testid = 'three-breaths-hotkey-capture';
    this.captureBtn.addEventListener('click', () => this._beginCapture());

    this.restoreBtn = doc.createElement('button');
    this.restoreBtn.type = 'button';
    this.restoreBtn.className = 'three-breaths-hotkey-pref__action';
    this.restoreBtn.dataset.testid = 'three-breaths-hotkey-restore';
    this.restoreBtn.addEventListener('click', () => {
      this._stopCapture();
      void this._save(DEFAULT_THREE_BREATHS_ACCELERATOR);
    });

    this.hintEl = doc.createElement('p');
    this.hintEl.className = 'three-breaths-hotkey-pref__hint';

    this.statusEl = doc.createElement('p');
    this.statusEl.id = 'three-breaths-hotkey-preference-status';
    this.statusEl.className = 'three-breaths-hotkey-pref__status';
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.dataset.testid = 'three-breaths-hotkey-status';

    this.closeBtn = doc.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'three-breaths-hotkey-pref__close';
    this.closeBtn.dataset.testid = 'three-breaths-hotkey-close';
    this.closeBtn.addEventListener('click', () => this.closePanel());

    this.panel.append(
      this.titleEl,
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
      const target = /** @type {Node} */ (event.target);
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

  /** Whether the desktop bridge can read and change this shortcut. */
  _usable() {
    return canUseThreeBreathsHotkey(this._globalObj) && this._available !== false;
  }

  openPanel() {
    this._expanded = true;
    this.root.hidden = false;
    this.panel.hidden = false;
    this._pushEscapeLayer();
    this.handlers.onOpen?.();
    void this._hydrate().then(() => {
      try {
        (this._usable() ? this.captureBtn : this.closeBtn).focus({ preventScroll: true });
      } catch {
        /* focus is best-effort */
      }
    });
  }

  _pushEscapeLayer() {
    this._releaseEscapeLayer();
    ensureOverlayEscapeListener();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'three-breaths-hotkey-preference-panel',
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

  async _hydrate() {
    const snap = await readThreeBreathsHotkey(this._globalObj);
    this._accelerator = snap.accelerator;
    this._registered = snap.registered;
    this._available = snap.available;
    this._reason = snap.registered ? 'ok' : snap.reason;
    this._hydrated = true;
    this._render();
  }

  _beginCapture() {
    if (!this._usable()) return;
    this._capturing = true;
    this._render();
    this._doc.addEventListener('keydown', this._onKeyDown, true);
  }

  _stopCapture() {
    if (!this._capturing) return;
    this._capturing = false;
    this._doc.removeEventListener('keydown', this._onKeyDown, true);
  }

  /**
   * @param {KeyboardEvent} event
   */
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
    void this._save(acc);
  }

  /**
   * @param {string} accelerator
   */
  async _save(accelerator) {
    const result = await writeThreeBreathsHotkey(accelerator, this._globalObj);
    this._accelerator = result.accelerator;
    this._registered = result.registered;
    this._available = result.available;
    this._reason = result.ok ? 'ok' : result.reason;
    this._hydrated = true;
    this._render();
    return result;
  }

  _desktopOnly() {
    return !canUseThreeBreathsHotkey(this._globalObj) || (this._hydrated && !this._available);
  }

  _statusText() {
    if (this._desktopOnly()) return t('THREE_BREATHS_HOTKEY_DESKTOP_ONLY');
    if (!this._hydrated) return '';
    if (this._reason === 'ok' && this._registered) {
      return t('THREE_BREATHS_HOTKEY_STATUS_OK');
    }
    if (this._reason === 'ok') return t('THREE_BREATHS_HOTKEY_STATUS_UNREGISTERED');
    return t(threeBreathsHotkeyStatusKey(this._reason));
  }

  _render() {
    const desktopOnly = this._desktopOnly();
    this.titleEl.textContent = t('THREE_BREATHS_HOTKEY_PANEL_TITLE');
    this.currentLabel.textContent = t('THREE_BREATHS_HOTKEY_CURRENT_LABEL');
    this.currentValue.textContent = this._accelerator;
    this.captureBtn.textContent = this._capturing
      ? t('THREE_BREATHS_HOTKEY_CAPTURING')
      : t('THREE_BREATHS_HOTKEY_CAPTURE');
    this.restoreBtn.textContent = t('THREE_BREATHS_HOTKEY_RESTORE');
    this.captureBtn.disabled = desktopOnly;
    this.restoreBtn.disabled = desktopOnly;
    this.captureBtn.hidden = desktopOnly;
    this.restoreBtn.hidden = desktopOnly;
    this.hintEl.textContent = desktopOnly ? '' : t('THREE_BREATHS_HOTKEY_HINT');
    this.hintEl.hidden = desktopOnly;
    this.closeBtn.textContent = t('THREE_BREATHS_HOTKEY_CLOSE');
    this.statusEl.textContent = this._statusText();
    const ok = !desktopOnly && this._reason === 'ok' && this._registered;
    this.statusEl.dataset.state = desktopOnly ? 'info' : ok ? 'ok' : 'fail';
    // Unified warm notice-box for rejected / unregistered shortcuts only.
    const statusIsError =
      !desktopOnly &&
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
      .three-breaths-hotkey-pref__panel {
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
      .three-breaths-hotkey-pref__title {
        margin: 0 0 12px;
        font-size: 15px;
        font-weight: 600;
      }
      .three-breaths-hotkey-pref__current-label,
      .three-breaths-hotkey-pref__hint {
        margin: 0 0 4px;
        font-size: 12px;
        line-height: 1.4;
        opacity: 0.78;
      }
      .three-breaths-hotkey-pref__current {
        margin: 0 0 10px;
        font-size: 14px;
        font-weight: 600;
      }
      .three-breaths-hotkey-pref__action,
      .three-breaths-hotkey-pref__close {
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
      .three-breaths-hotkey-pref__action:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .three-breaths-hotkey-pref__action:hover:not(:disabled),
      .three-breaths-hotkey-pref__close:hover {
        background: rgba(255, 252, 245, 0.9);
      }
      .three-breaths-hotkey-pref__status {
        margin: 0 0 12px;
        font-size: 12px;
        font-weight: 600;
      }
    `;
    this._doc.head.appendChild(style);
  }
}

/**
 * Place (or refresh) the Preferences entry beside the Sit shortcut row.
 * Idempotent: safe to call on every DOM mutation.
 *
 * @param {Document} [doc]
 * @returns {number} number of entries present after sync
 */
export function syncThreeBreathsHotkeySettingsEntry(doc = globalThis.document) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return 0;
  const anchors = [
    ...doc.querySelectorAll('[data-proxy="global-sit-hotkey"]'),
    ...doc.querySelectorAll('[data-proxy="health-shortcut-log"]')
  ];
  const seenLists = new Set();
  let count = 0;
  for (const anchor of anchors) {
    // Wide rows are <li><button>, narrow rows are the button itself.
    const rowOf = (btn) =>
      btn.parentElement && String(btn.parentElement.tagName).toUpperCase() === 'LI'
        ? btn.parentElement
        : btn;
    const list = rowOf(anchor).parentElement;
    if (!list || seenLists.has(list)) continue;
    seenLists.add(list);
    const sit = list.querySelector?.('[data-proxy="global-sit-hotkey"]');
    const ref = sit && list.contains(sit) ? sit : anchor;
    const refRow = rowOf(ref);
    let entryBtn = list.querySelector?.(
      `:scope > [data-proxy="${THREE_BREATHS_HOTKEY_ENTRY_PROXY}"], :scope > * > [data-proxy="${THREE_BREATHS_HOTKEY_ENTRY_PROXY}"]`
    );
    if (!entryBtn) {
      const cloneRow = refRow.cloneNode(true);
      entryBtn = cloneRow ? _proxyButtonIn(cloneRow) : null;
      if (!entryBtn) continue;
      _stripClonedState(cloneRow, entryBtn);
      if (sit) refRow.after(cloneRow);
      else refRow.before(cloneRow);
    }
    _paintEntry(entryBtn);
    count += 1;
  }
  return count;
}

function _proxyButtonIn(node) {
  if (node?.dataset && typeof node.dataset.proxy === 'string') return node;
  for (const child of node?.children || []) {
    const hit = _proxyButtonIn(child);
    if (hit) return hit;
  }
  return null;
}

function _stripClonedState(cloneHost, btn) {
  for (const node of [cloneHost, btn]) {
    node.removeAttribute?.('id');
    node.classList?.remove?.('is-locked', 'is-static', 'is-beige-cta');
    if (node.dataset) {
      delete node.dataset.locked;
      delete node.dataset.menuHint;
    }
    node.hidden = false;
  }
  btn.disabled = false;
  btn.removeAttribute?.('aria-disabled');
  btn.removeAttribute?.('aria-describedby');
  btn.dataset.proxy = THREE_BREATHS_HOTKEY_ENTRY_PROXY;
  btn.dataset.testid = THREE_BREATHS_HOTKEY_ENTRY_TESTID;
  btn.dataset.prefKind = 'page';
}

function _paintEntry(btn) {
  const label = t('THREE_BREATHS_HOTKEY_MENU_LABEL');
  const rich = Boolean(
    btn.classList?.contains?.('ft-pref-row') || btn.querySelector?.('.ft-pref-row__title')
  );
  const hint = rich ? t('THREE_BREATHS_HOTKEY_MENU_HINT') : '';
  // Idempotent: sync() runs on every body mutation, so an unchanged entry must
  // not rewrite its children (that would re-trigger the MutationObserver).
  const sig = JSON.stringify([rich ? 'row' : 'plain', label, hint]);
  const painted = (btn.childNodes?.length ?? btn.children?.length ?? 0) > 0;
  if (painted && btn.dataset?.ftTbEntrySig === sig) {
    if (btn.getAttribute?.('aria-label') !== label) btn.setAttribute?.('aria-label', label);
    return;
  }
  if (rich) {
    fillPreferencesCenterRow(btn, {
      label,
      hint,
      icon: '⌘',
      prefKind: 'page'
    });
  } else {
    btn.textContent = label;
  }
  btn.setAttribute?.('aria-label', label);
  if (btn.dataset) btn.dataset.ftTbEntrySig = sig;
}

let mountStarted = false;

/**
 * Watch Preferences lists and keep the entry in place. Clicks (and keyboard
 * activation, which fires click) on the entry are handled in the capture
 * phase so the menu shells never see an unknown proxy.
 *
 * @param {Document} [doc]
 */
export function mountThreeBreathsHotkeySettingsEntry(doc = globalThis.document) {
  if (mountStarted || !doc || typeof doc.addEventListener !== 'function') return;
  mountStarted = true;
  /** @type {MutationObserver | null} */
  let observer = null;
  let syncing = false;
  const sync = () => {
    if (syncing) return;
    syncing = true;
    try {
      syncThreeBreathsHotkeySettingsEntry(doc);
    } catch {
      /* never break the menu */
    } finally {
      // Drop records produced by our own writes (row insert, locale repaint)
      // so they never schedule another sync.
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
      const target = event.target;
      const btn = target?.closest?.(`[data-proxy="${THREE_BREATHS_HOTKEY_ENTRY_PROXY}"]`);
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      openThreeBreathsHotkeyPreference(doc.body);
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
