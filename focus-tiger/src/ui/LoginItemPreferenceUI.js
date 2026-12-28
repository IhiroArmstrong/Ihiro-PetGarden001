/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T138-K2 — "Launch Samatia at login" Preferences row + calm glass card.
 *
 * Default OFF. The live state is read from the Electron login item through
 * `desktopShell.getLoginItem()` and written with `desktopShell.setLoginItem`;
 * nothing is stored in browser storage. On Web / non-Electron the card shows a
 * quiet desktop-only note and the toggle stays disabled, with zero errors.
 *
 * The Preferences entry is injected beside the Three Breaths shortcut row
 * (or the Sit shortcut / shortcut-log row) the same way T132-K2 injects its
 * own entry, so the shared menu shells and catalog stay untouched.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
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

const STYLE_ID = 'login-item-preference-styles-v1';
export const LOGIN_ITEM_ENTRY_PROXY = 'login-item';
export const LOGIN_ITEM_ENTRY_TESTID = 'idle-login-item';

/**
 * @param {object} [globalObj]
 * @returns {any}
 */
function bridge(globalObj = globalThis) {
  try {
    return globalObj?.desktopShell ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {object} [globalObj]
 * @returns {boolean}
 */
export function canUseLoginItem(globalObj = globalThis) {
  const shell = bridge(globalObj);
  return (
    typeof shell?.getLoginItem === 'function' && typeof shell?.setLoginItem === 'function'
  );
}

/**
 * @param {object} [globalObj]
 * @returns {Promise<{ supported: boolean, openAtLogin: boolean }>}
 */
export async function readLoginItemState(globalObj = globalThis) {
  if (!canUseLoginItem(globalObj)) return { supported: false, openAtLogin: false };
  try {
    const value = await bridge(globalObj).getLoginItem();
    return {
      supported: value?.supported === true,
      openAtLogin: value?.supported === true && value?.openAtLogin === true
    };
  } catch {
    return { supported: false, openAtLogin: false };
  }
}

/**
 * @param {boolean} openAtLogin
 * @param {object} [globalObj]
 * @returns {Promise<{ supported: boolean, openAtLogin: boolean, saved: boolean }>}
 */
export async function writeLoginItemState(openAtLogin, globalObj = globalThis) {
  const next = openAtLogin === true;
  if (!canUseLoginItem(globalObj)) {
    return { supported: false, openAtLogin: false, saved: false };
  }
  try {
    const value = await bridge(globalObj).setLoginItem({ openAtLogin: next });
    const supported = value?.supported === true;
    const live = supported && value?.openAtLogin === true;
    return { supported, openAtLogin: live, saved: value?.saved === true && live === next };
  } catch {
    return { supported: true, openAtLogin: !next, saved: false };
  }
}

/** @type {LoginItemPreferenceUI | null} */
let singleton = null;

export function openLoginItemPreference(mountRoot = globalThis.document?.body) {
  if (!mountRoot) return null;
  if (!singleton) singleton = new LoginItemPreferenceUI(mountRoot);
  singleton.openPanel();
  return singleton;
}

export class LoginItemPreferenceUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onClose]
   * @param {() => void} [handlers.onOpen]
   * @param {object} [handlers.globalObj]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._global = handlers.globalObj ?? globalThis;
    this._expanded = false;
    this._supported = false;
    this._enabled = false;
    this._saveFailed = false;

    const doc = mountRoot.ownerDocument || globalThis.document;
    this._doc = doc;

    this.root = doc.createElement('div');
    this.root.id = 'login-item-preference';
    this.root.className = 'login-item-pref';
    this.root.hidden = true;
    this.root.dataset.testid = 'login-item-preference';

    this.panel = doc.createElement('div');
    this.panel.className = 'login-item-pref__panel';
    this.panel.id = 'login-item-preference-panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-labelledby', 'login-item-preference-title');

    this.titleEl = doc.createElement('p');
    this.titleEl.id = 'login-item-preference-title';
    this.titleEl.className = 'login-item-pref__title';

    this.toggleLabel = doc.createElement('label');
    this.toggleLabel.className = 'login-item-pref__toggle';
    this.toggleInput = doc.createElement('input');
    this.toggleInput.type = 'checkbox';
    this.toggleInput.id = 'login-item-toggle';
    this.toggleInput.className = 'login-item-pref__toggle-input';
    this.toggleInput.dataset.testid = 'login-item-toggle';
    this.toggleInput.addEventListener('change', () => {
      void this._onToggleChange();
    });

    this.toggleText = doc.createElement('span');
    this.toggleText.className = 'login-item-pref__toggle-text';
    this.hintEl = doc.createElement('p');
    this.hintEl.className = 'login-item-pref__hint';

    const copyWrap = doc.createElement('span');
    copyWrap.className = 'login-item-pref__copy';
    copyWrap.append(this.toggleText, this.hintEl);
    this.toggleLabel.append(this.toggleInput, copyWrap);

    this.statusEl = doc.createElement('p');
    this.statusEl.className = 'login-item-pref__status';
    this.statusEl.dataset.testid = 'login-item-status';
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.setAttribute('aria-live', 'polite');

    this.closeBtn = doc.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'login-item-pref__close';
    this.closeBtn.dataset.testid = 'login-item-close';
    this.closeBtn.addEventListener('click', () => this.closePanel());

    this.panel.append(this.titleEl, this.toggleLabel, this.statusEl, this.closeBtn);
    this.root.appendChild(this.panel);
    mountRoot.appendChild(this.root);

    this._onDocPointer = (event) => {
      if (!this._expanded) return;
      const target = event.target;
      if (this.root.contains?.(target)) return;
      if (shouldIgnoreOutsideDismissTarget(target)) return;
      this.closePanel();
    };
    doc.addEventListener?.('pointerdown', this._onDocPointer, true);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._render());
    this._render();
  }

  openPanel() {
    this._expanded = true;
    this.root.hidden = false;
    this.panel.hidden = false;
    this._pushEscapeLayer();
    this.handlers.onOpen?.();
    void this._hydrate();
  }

  _pushEscapeLayer() {
    this._releaseEscapeLayer();
    try {
      ensureOverlayEscapeListener();
      this._popEscapeLayer = pushOverlayEscapeLayer({
        id: 'login-item-preference-panel',
        dismiss: () => this.closePanel()
      });
    } catch {
      this._popEscapeLayer = null;
    }
  }

  _releaseEscapeLayer() {
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
  }

  closePanel() {
    if (!this._expanded) return;
    this._expanded = false;
    this._releaseEscapeLayer();
    this.panel.hidden = true;
    this.root.hidden = true;
    this.handlers.onClose?.();
  }

  async _hydrate() {
    const seq = this._toggleSeq ?? 0;
    const state = await readLoginItemState(this._global);
    if (seq !== (this._toggleSeq ?? 0) || (this._pendingWrites ?? 0) > 0) return;
    this._supported = state.supported;
    this._enabled = state.openAtLogin;
    this._render();
  }

  async _onToggleChange() {
    if (!this._supported) {
      this._render();
      return;
    }
    const next = this.toggleInput.checked === true;
    const seq = (this._toggleSeq = (this._toggleSeq ?? 0) + 1);
    this._pendingWrites = (this._pendingWrites ?? 0) + 1;
    const result = await writeLoginItemState(next, this._global).finally(() => {
      this._pendingWrites -= 1;
    });
    if (seq !== this._toggleSeq) return;
    this._supported = result.supported;
    this._saveFailed = !result.saved;
    this._enabled = result.saved ? result.openAtLogin : result.supported ? result.openAtLogin : false;
    if (!result.saved && result.supported && result.openAtLogin === !next) {
      this._enabled = !next;
    }
    this._render();
  }

  _render() {
    this.titleEl.textContent = t('LOGIN_ITEM_PANEL_TITLE');
    this.toggleText.textContent = t('LOGIN_ITEM_TOGGLE_LABEL');
    this.hintEl.textContent = t('LOGIN_ITEM_TOGGLE_HINT');
    this.closeBtn.textContent = t('LOGIN_ITEM_CLOSE');
    this.toggleInput.checked = this._enabled === true;
    this.toggleInput.disabled = !this._supported;
    if (!this._supported) {
      this.statusEl.textContent = t('LOGIN_ITEM_UNAVAILABLE');
      this.statusEl.dataset.state = 'unavailable';
    } else if (this._saveFailed) {
      this.statusEl.textContent = t('LOGIN_ITEM_SAVE_FAILED');
      this.statusEl.dataset.state = 'save-failed';
    } else {
      this.statusEl.textContent = this._enabled ? t('LOGIN_ITEM_STATUS_ON') : t('LOGIN_ITEM_STATUS_OFF');
      this.statusEl.dataset.state = 'ok';
    }
  }

  _injectStyles() {
    const doc = this._doc;
    if (!doc || doc.getElementById?.(STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .login-item-pref__panel {
        position: fixed;
        right: max(16px, env(safe-area-inset-right));
        bottom: max(16px, env(safe-area-inset-bottom));
        /* Standalone card on <body>, opened from the wide Preferences sheet
           (SUPPORT_MODAL + 1 = 27) and the narrow idle shell (30). Same tier as
           the Sit shortcut / Three Breaths shortcut cards (35), so the card
           paints above the menu it was opened from and stays clickable. */
        z-index: ${Z.REMINDER_PANEL};
        width: min(320px, calc(100vw - 32px));
        max-width: calc(100vw - 32px);
        box-sizing: border-box;
        /* Bottom-anchored: keep the top edge below the 48px topbar (+gap). */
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
      .login-item-pref__title {
        margin: 0 0 12px;
        font-size: 15px;
        font-weight: 600;
      }
      .login-item-pref__toggle {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        cursor: pointer;
        margin: 0 0 10px;
      }
      .login-item-pref__toggle-input {
        margin-top: 3px;
        flex-shrink: 0;
      }
      .login-item-pref__copy {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .login-item-pref__toggle-text {
        font-size: 14px;
        line-height: 1.35;
      }
      .login-item-pref__hint,
      .login-item-pref__status {
        margin: 0;
        font-size: 12px;
        line-height: 1.4;
        opacity: 0.8;
      }
      .login-item-pref__status {
        margin: 0 0 12px;
        font-weight: 600;
      }
      .login-item-pref__hint:lang(ja),
      .login-item-pref__toggle-text:lang(ja),
      :lang(ja) .login-item-pref__hint,
      :lang(ja) .login-item-pref__toggle-text {
        word-break: auto-phrase;
        line-break: strict;
      }
      .login-item-pref__close {
        width: 100%;
        padding: 8px 12px;
        border-radius: 10px;
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL_STRONG};
        color: inherit;
        font-size: 13px;
        cursor: pointer;
      }
    `;
    doc.head.appendChild(style);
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

/**
 * Place (or refresh) the Preferences entry beside the Three Breaths row.
 * Idempotent.
 * @param {Document} [doc]
 * @returns {number}
 */
export function syncLoginItemSettingsEntry(doc = globalThis.document) {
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
    const preferred =
      list.querySelector?.('[data-proxy="three-breaths-hotkey"]') ||
      list.querySelector?.('[data-proxy="global-sit-hotkey"]');
    const ref = preferred && list.contains?.(preferred) !== false ? preferred : anchor;
    const refRow = _rowOf(ref);
    let entryBtn = list.querySelector?.(
      `:scope > [data-proxy="${LOGIN_ITEM_ENTRY_PROXY}"], :scope > * > [data-proxy="${LOGIN_ITEM_ENTRY_PROXY}"]`
    );
    if (!entryBtn) {
      const cloneRow = refRow.cloneNode?.(true);
      entryBtn = cloneRow ? _proxyButtonIn(cloneRow) : null;
      if (!entryBtn) continue;
      for (const node of [cloneRow, entryBtn]) {
        node.removeAttribute?.('id');
        node.classList?.remove?.('is-locked', 'is-static', 'is-beige-cta');
        if (node.dataset) {
          delete node.dataset.locked;
          delete node.dataset.menuHint;
          delete node.dataset.ftTbEntrySig;
        }
        node.hidden = false;
      }
      entryBtn.disabled = false;
      entryBtn.removeAttribute?.('aria-disabled');
      entryBtn.removeAttribute?.('aria-describedby');
      entryBtn.dataset.proxy = LOGIN_ITEM_ENTRY_PROXY;
      entryBtn.dataset.testid = LOGIN_ITEM_ENTRY_TESTID;
      entryBtn.dataset.prefKind = 'page';
      refRow.after?.(cloneRow);
    }
    _paintEntry(entryBtn);
    count += 1;
  }
  return count;
}

function _paintEntry(btn) {
  const label = t('LOGIN_ITEM_MENU_LABEL');
  const rich = Boolean(
    btn.classList?.contains?.('ft-pref-row') || btn.querySelector?.('.ft-pref-row__title')
  );
  const hint = rich ? t('LOGIN_ITEM_MENU_HINT') : '';
  const sig = JSON.stringify([rich ? 'row' : 'plain', label, hint]);
  const painted = (btn.childNodes?.length ?? btn.children?.length ?? 0) > 0;
  if (painted && btn.dataset?.ftLoginItemSig === sig) {
    if (btn.getAttribute?.('aria-label') !== label) btn.setAttribute?.('aria-label', label);
    return;
  }
  if (rich) {
    fillPreferencesCenterRow(btn, { label, hint, icon: '↗', prefKind: 'page' });
  } else {
    btn.textContent = label;
  }
  btn.setAttribute?.('aria-label', label);
  if (btn.dataset) btn.dataset.ftLoginItemSig = sig;
}

let mountStarted = false;

/**
 * Keep the entry in place and open the card on click (capture phase, so the
 * menu shells never see an unknown proxy).
 * @param {Document} [doc]
 */
export function mountLoginItemSettingsEntry(doc = globalThis.document) {
  if (mountStarted || !doc || typeof doc.addEventListener !== 'function') return;
  mountStarted = true;
  let observer = null;
  let syncing = false;
  const sync = () => {
    if (syncing) return;
    syncing = true;
    try {
      syncLoginItemSettingsEntry(doc);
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
      const btn = event.target?.closest?.(`[data-proxy="${LOGIN_ITEM_ENTRY_PROXY}"]`);
      if (!btn) return;
      event.preventDefault?.();
      event.stopPropagation?.();
      event.stopImmediatePropagation?.();
      openLoginItemPreference(doc.body);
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

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  try {
    mountLoginItemSettingsEntry(document);
  } catch {
    /* never break Preferences */
  }
}
