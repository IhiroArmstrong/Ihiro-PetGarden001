/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T164 · Preferences → Hot Keys overview card.
 *
 * Lists the 7 real shortcuts in two groups (Global on Mac / Inside Samatia) and
 * gathers the Mac global shortcut controls (Voice OS ⌘⇧Y enable / change /
 * restore, Quick Sit ⌘⇧M / ⌃⌥S presets / change) by calling the existing
 * window.desktopShell IPC directly. VoiceOsHotkeyPreferenceUI.js is not touched.
 *
 * ⌘/ (Meta+/ or Ctrl+/) toggles the card unless a text field has focus.
 * The Preferences entry is injected beside the Voice OS shortcut entry, the
 * same way T163 injects its own row, so shared menu shells stay untouched.
 * Hover key-cap hints use a data-hotkey-tip attribute (no native title).
 * Copy comes from locales/slices/t164-hot-keys-overview.json (direct import).
 */

import { getLocale, onLocaleChange } from '../locales/i18n.js';
import slice from '../locales/slices/t164-hot-keys-overview.json' with { type: 'json' };
import { getDesktopShellBridge } from '../core/desktopShell.js';
import {
  acceleratorFromKeyEvent,
  DEFAULT_GLOBAL_SIT_ACCELERATOR
} from '../core/globalSitHotkeyPolicy.js';
import { fillPreferencesCenterRow } from './preferencesCenterRow.js';
import { SECONDARY_BTN_BG, SECONDARY_BTN_BG_HOVER, SECONDARY_BTN_BORDER, SECONDARY_BTN_TEXT } from './buttonStyles.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'hot-keys-overview-styles-v1';
export const HOT_KEYS_ROOT_ID = 'hot-keys-overview';
export const HOT_KEYS_ENTRY_PROXY = 'hot-keys-overview';
export const HOT_KEYS_ENTRY_TESTID = 'idle-hot-keys-overview';
export const HOT_KEYS_GLOBAL = '__SAMATIA_HOT_KEYS__';
export const HOT_KEYS_OPEN_EVENT = 'samatia:hot-keys-open';
export const DEFAULT_VOICE_OS_ACCELERATOR = 'Command+Shift+Y';
export const SIT_PRESET_DEFAULT = DEFAULT_GLOBAL_SIT_ACCELERATOR;
export const SIT_PRESET_OPTION = 'Control+Option+S';

export function hotKeysCopy(key, locale = getLocale()) {
  const pack = /** @type {Record<string, Record<string, string>>} */ (slice);
  const dict = pack[locale] || pack.en;
  return (dict && typeof dict[key] === 'string' ? dict[key] : pack.en[key]) || key;
}

const SYMBOLS = Object.freeze({
  command: '⌘', cmd: '⌘', meta: '⌘', super: '⌘', commandorcontrol: '⌘', cmdorctrl: '⌘',
  control: '⌃', ctrl: '⌃', option: '⌥', alt: '⌥', shift: '⇧'
});

/** Electron accelerator → Mac key caps, e.g. Command+Shift+Y → ⌘⇧Y. */
export function formatAcceleratorCaps(accelerator) {
  const parts = String(accelerator || '').split('+').map((p) => p.trim()).filter(Boolean);
  // Display order used across Samatia copy: ⌃ ⌥ ⌘ ⇧, then the key.
  const rank = { control: 0, ctrl: 0, option: 1, alt: 1, shift: 3, command: 2, cmd: 3, meta: 3, super: 3, commandorcontrol: 3, cmdorctrl: 3 };
  const mods = parts.filter((p) => p.toLowerCase() in rank).sort((a, b) => rank[a.toLowerCase()] - rank[b.toLowerCase()]);
  const keys = parts.filter((p) => !(p.toLowerCase() in rank));
  return [...mods, ...keys].map((p) => SYMBOLS[p.toLowerCase()] || p.toUpperCase()).join('');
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

export function canUseVoiceOsHotkeyIpc(globalObj = globalThis) {
  const shell = bridge(globalObj);
  return Boolean(shell && shell.isDesktop === true && typeof shell.getVoiceOsHotkey === 'function' && typeof shell.setVoiceOsHotkey === 'function');
}

export function canUseSitHotkeyIpc(globalObj = globalThis) {
  const shell = bridge(globalObj);
  return Boolean(shell && shell.isDesktop === true && typeof shell.getGlobalSitHotkey === 'function' && typeof shell.setGlobalSitHotkey === 'function');
}

export function hotKeysStatusKey(reason) {
  switch (reason) {
    case 'ok': return 'T164_STATUS_OK';
    case 'disabled': return 'T164_STATUS_DISABLED';
    case 'sit-hotkey-conflict':
    case 'three-breaths-hotkey-conflict':
    case 'voice-os-hotkey-conflict':
      return 'T164_STATUS_CONFLICT';
    case 'control-option': return 'T164_STATUS_CONTROL_OPTION';
    case 't10-reserved': return 'T164_STATUS_T10';
    case 'invalid':
    case 'empty': return 'T164_STATUS_INVALID';
    case 'unavailable': return 'T164_DESKTOP_ONLY';
    default: return 'T164_STATUS_UNREGISTERED';
  }
}

/** True when the event target is a text-entry control. */
export function isEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable === true) return true;
  try {
    const editable = target.closest?.('[contenteditable=""], [contenteditable="true"]');
    return Boolean(editable);
  } catch {
    return false;
  }
}

export function isHotKeysToggleEvent(event) {
  if (!event || event.altKey) return false;
  if (!(event.metaKey || event.ctrlKey)) return false;
  const key = String(event.key || '');
  return key === '/' || key === '?' || String(event.code || '') === 'Slash';
}

function buildCss() {
  return `
    #${HOT_KEYS_ROOT_ID} {
      position: absolute;
      right: max(16px, env(safe-area-inset-right));
      bottom: max(16px, env(safe-area-inset-bottom));
      width: min(380px, calc(100vw - 32px));
      max-height: calc(100vh - 96px);
      overflow-y: auto;
      overscroll-behavior: contain;
      box-sizing: border-box;
      padding: 16px 18px 14px;
      border-radius: 16px;
      background-color: var(--washi-surface-strong, rgba(255, 252, 245, 0.92));
      background-image: var(--washi-fiber-image, none);
      background-repeat: repeat;
      background-size: 180px 180px;
      border: 1px solid var(--wood-frame-border, ${SECONDARY_BTN_BORDER});
      box-shadow: var(--washi-inner-highlight, inset 0 1px 0 rgba(255,255,255,.72)),
        var(--washi-shadow-float, 0 14px 32px rgba(78,56,32,.10));
      color: var(--washi-ink, ${SECONDARY_BTN_TEXT});
      font-family: var(--font-family, system-ui, sans-serif);
      font-size: 13px;
      line-height: 1.45;
      pointer-events: auto;
      z-index: ${Z.HINT_BUBBLE};
    }
    #${HOT_KEYS_ROOT_ID}[hidden] { display: none; }
    #${HOT_KEYS_ROOT_ID} h2 { margin: 0 0 2px; font-size: 16px; font-weight: 600; }
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__subtitle,
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__group-hint { margin: 0 0 8px; font-size: 12px; opacity: 0.75; }
    #${HOT_KEYS_ROOT_ID} h3 { margin: 12px 0 2px; font-size: 13px; font-weight: 600; letter-spacing: 0.01em; }
    #${HOT_KEYS_ROOT_ID} ul { list-style: none; margin: 0; padding: 0; }
    #${HOT_KEYS_ROOT_ID} li { padding: 6px 0; border-top: 1px solid var(--shoji-divider, ${SECONDARY_BTN_BORDER}); }
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__caps { display: inline-flex; gap: 4px; flex-shrink: 0; }
    #${HOT_KEYS_ROOT_ID} kbd, .voice-os-first-visit-guide kbd.hot-keys-cap {
      display: inline-block;
      min-width: 22px;
      padding: 2px 7px;
      border-radius: 6px;
      border: 1px solid var(--wood-frame-border, ${SECONDARY_BTN_BORDER});
      border-bottom-width: 2px;
      background: ${SECONDARY_BTN_BG};
      color: var(--washi-ink, ${SECONDARY_BTN_TEXT});
      font: inherit;
      font-size: 12px;
      line-height: 1.4;
      text-align: center;
      white-space: nowrap;
    }
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__controls { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; }
    #${HOT_KEYS_ROOT_ID} button {
      font: inherit;
      font-size: 12px;
      line-height: 1.3;
      min-height: 28px;
      padding: 4px 10px;
      border-radius: 999px;
      cursor: pointer;
      background: ${SECONDARY_BTN_BG};
      color: ${SECONDARY_BTN_TEXT};
      border: 1px solid ${SECONDARY_BTN_BORDER};
    }
    #${HOT_KEYS_ROOT_ID} button:hover { background: ${SECONDARY_BTN_BG_HOVER}; }
    #${HOT_KEYS_ROOT_ID} button[aria-pressed="true"] { border-color: var(--washi-icon-ink, #8a6234); font-weight: 600; }
    #${HOT_KEYS_ROOT_ID} button:focus-visible { outline: 2px solid var(--washi-icon-ink, #8a6234); outline-offset: 2px; }
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__enable { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__status { margin: 4px 0 0; font-size: 12px; opacity: 0.85; }
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__status[data-state="fail"] { opacity: 1; color: #8a4b2a; }
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__note { margin: 10px 0 0; font-size: 12px; opacity: 0.8; }
    #${HOT_KEYS_ROOT_ID} .hot-keys-overview__close { margin-top: 12px; width: 100%; }
    [data-hotkey-tip] { position: relative; }
    [data-hotkey-tip]:hover::after, [data-hotkey-tip]:focus-visible::after {
      content: attr(data-hotkey-tip);
      position: absolute;
      top: calc(100% + 6px);
      left: 50%;
      transform: translateX(-50%);
      padding: 4px 8px;
      border-radius: 8px;
      white-space: nowrap;
      font-size: 12px;
      line-height: 1.3;
      pointer-events: none;
      background: var(--washi-surface-strong, rgba(255, 252, 245, 0.96));
      color: var(--washi-ink, ${SECONDARY_BTN_TEXT});
      border: 1px solid var(--wood-frame-border, ${SECONDARY_BTN_BORDER});
      box-shadow: 0 6px 16px rgba(78, 56, 32, 0.12);
      z-index: ${Z.HINT_BUBBLE};
    }
  `;
}

const TIP_TARGETS = Object.freeze([
  { selector: '[data-testid="ft-home-v2-topbar-voice-os"]', key: 'T164_TIP_VOICE' },
  { selector: '#ft-home-v2-skeleton-right-thought-drop', key: 'T164_TIP_THOUGHT' },
  { selector: '#ft-narrow-confide-btn', key: 'T164_TIP_THOUGHT' },
  { selector: '[data-testid="ft-home-v2-topbar-settings"]', key: 'T164_TIP_PREFS' }
]);

export class HotKeysOverviewUI {
  constructor(options = {}) {
    this._globalObj = options.globalObj ?? globalThis;
    this._doc = options.document ?? this._globalObj.document ?? null;
    this._open = false;
    this._destroyed = false;
    this._locale = null;
    this._capturing = null; // 'voice' | 'sit' | null
    this.voice = { accelerator: DEFAULT_VOICE_OS_ACCELERATOR, enabled: true, registered: false, reason: 'ok', available: false };
    this.sit = { accelerator: SIT_PRESET_DEFAULT, registered: false, reason: 'ok', available: false };
    this.root = null;
  }

  _el(tag, cls, testid) {
    const node = this._doc.createElement(tag);
    if (cls) node.className = cls;
    if (testid) { node.dataset.testid = testid; node.setAttribute('data-testid', testid); }
    return node;
  }

  _ensureDom() {
    if (this.root || !this._doc) return;
    const doc = this._doc;
    if (!doc.getElementById(STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = STYLE_ID;
      style.textContent = buildCss();
      (doc.head ?? doc.body).appendChild(style);
    }
    const root = this._el('section', 'hot-keys-overview samatia-washi-card', 'hot-keys-overview');
    root.id = HOT_KEYS_ROOT_ID;
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'false');

    this.titleEl = this._el('h2', 'hot-keys-overview__title');
    this.titleEl.id = 'hot-keys-overview-title';
    root.setAttribute('aria-labelledby', this.titleEl.id);
    this.subtitleEl = this._el('p', 'hot-keys-overview__subtitle');
    root.append(this.titleEl, this.subtitleEl);

    // Global on Mac
    this.globalHeading = this._el('h3', 'hot-keys-overview__group', 'hot-keys-group-global');
    this.globalHint = this._el('p', 'hot-keys-overview__group-hint');
    const globalList = this._el('ul');

    const voiceItem = this._el('li', 'hot-keys-overview__item', 'hot-keys-row-voice-os');
    const voiceRow = this._el('div', 'hot-keys-overview__row');
    this.voiceLabel = this._el('span', 'hot-keys-overview__label');
    this.voiceCaps = this._el('span', 'hot-keys-overview__caps');
    this.voiceKbd = this._el('kbd', null, 'hot-keys-caps-voice-os');
    this.voiceCaps.appendChild(this.voiceKbd);
    voiceRow.append(this.voiceLabel, this.voiceCaps);
    const voiceControls = this._el('div', 'hot-keys-overview__controls');
    this.enableLabel = this._el('label', 'hot-keys-overview__enable');
    this.enableInput = this._el('input', null, 'hot-keys-voice-enable');
    this.enableInput.type = 'checkbox';
    this.enableText = this._el('span');
    this.enableLabel.append(this.enableInput, this.enableText);
    this.voiceChangeBtn = this._el('button', null, 'hot-keys-voice-change');
    this.voiceChangeBtn.type = 'button';
    this.voiceRestoreBtn = this._el('button', null, 'hot-keys-voice-restore');
    this.voiceRestoreBtn.type = 'button';
    voiceControls.append(this.enableLabel, this.voiceChangeBtn, this.voiceRestoreBtn);
    this.voiceStatus = this._el('p', 'hot-keys-overview__status', 'hot-keys-voice-status');
    voiceItem.append(voiceRow, voiceControls, this.voiceStatus);

    const sitItem = this._el('li', 'hot-keys-overview__item', 'hot-keys-row-quick-sit');
    const sitRow = this._el('div', 'hot-keys-overview__row');
    this.sitLabel = this._el('span', 'hot-keys-overview__label');
    const sitCaps = this._el('span', 'hot-keys-overview__caps');
    this.sitKbd = this._el('kbd', null, 'hot-keys-caps-quick-sit');
    sitCaps.appendChild(this.sitKbd);
    sitRow.append(this.sitLabel, sitCaps);
    const sitControls = this._el('div', 'hot-keys-overview__controls');
    this.presetLabel = this._el('span', 'hot-keys-overview__preset-label');
    this.presetDefaultBtn = this._el('button', null, 'hot-keys-sit-preset-default');
    this.presetDefaultBtn.type = 'button';
    this.presetOptionBtn = this._el('button', null, 'hot-keys-sit-preset-option');
    this.presetOptionBtn.type = 'button';
    this.sitChangeBtn = this._el('button', null, 'hot-keys-sit-change');
    this.sitChangeBtn.type = 'button';
    sitControls.append(this.presetLabel, this.presetDefaultBtn, this.presetOptionBtn, this.sitChangeBtn);
    this.sitStatus = this._el('p', 'hot-keys-overview__status', 'hot-keys-sit-status');
    sitItem.append(sitRow, sitControls, this.sitStatus);
    globalList.append(voiceItem, sitItem);

    this.desktopNote = this._el('p', 'hot-keys-overview__note', 'hot-keys-desktop-note');

    // Inside Samatia
    this.insideHeading = this._el('h3', 'hot-keys-overview__group', 'hot-keys-group-inside');
    const insideList = this._el('ul');
    this.insideRows = [
      ['cmdk', '⌘K', 'T164_CMDK_LABEL'],
      ['space', 'Space', 'T164_SPACE_LABEL'],
      ['cmde', '⌘E', 'T164_CMDE_LABEL'],
      ['cmdcomma', '⌘,', 'T164_CMDC_LABEL'],
      ['esc', 'Esc', 'T164_ESC_LABEL']
    ].map(([id, caps, key]) => {
      const li = this._el('li', 'hot-keys-overview__item', `hot-keys-row-${id}`);
      const row = this._el('div', 'hot-keys-overview__row');
      const label = this._el('span', 'hot-keys-overview__label');
      const wrap = this._el('span', 'hot-keys-overview__caps');
      const kbd = this._el('kbd', null, `hot-keys-caps-${id}`);
      kbd.textContent = caps;
      wrap.appendChild(kbd);
      row.append(label, wrap);
      li.appendChild(row);
      insideList.appendChild(li);
      return { label, key, caps };
    });

    this.closeBtn = this._el('button', 'hot-keys-overview__close', 'hot-keys-close');
    this.closeBtn.type = 'button';

    root.append(this.globalHeading, this.globalHint, globalList, this.desktopNote, this.insideHeading, insideList, this.closeBtn);
    const host = doc.getElementById?.('ui-overlay') ?? doc.body;
    host.appendChild(root);
    this.root = root;

    this.enableInput.addEventListener('change', () => {
      void this.setVoiceEnabled(this.enableInput.checked);
    });
    this.voiceChangeBtn.addEventListener('click', () => this.beginCapture('voice'));
    this.voiceRestoreBtn.addEventListener('click', () => {
      void this.saveVoice({ accelerator: DEFAULT_VOICE_OS_ACCELERATOR });
    });
    this.presetDefaultBtn.addEventListener('click', () => {
      void this.saveSit(SIT_PRESET_DEFAULT);
    });
    this.presetOptionBtn.addEventListener('click', () => {
      void this.saveSit(SIT_PRESET_OPTION);
    });
    this.sitChangeBtn.addEventListener('click', () => this.beginCapture('sit'));
    this.closeBtn.addEventListener('click', () => this.close());
  }

  isHotKeysOpen() {
    return this._open;
  }

  _placementWindow() {
    return this._doc?.defaultView || this._globalObj?.window || this._globalObj || globalThis;
  }

  /**
   * The Preferences drawer and its backdrop are mounted on body, above the
   * #ui-overlay stacking context. While the drawer is visible, place this card
   * beside it on body; otherwise restore the normal bottom-right card.
   */
  _placePanel() {
    const root = this.root;
    const doc = this._doc;
    if (!root || !doc) return;
    try {
      const win = this._placementWindow();
      const menu = this._open ? doc.getElementById?.('ft-wide-more-menu') || null : null;
      const vw = Number(win?.innerWidth) || Number(this._globalObj?.innerWidth) || 0;
      let rect = null;
      if (menu && menu.hidden !== true && menu.getAttribute?.('aria-hidden') !== 'true' && vw > 0) {
        const computed = typeof win?.getComputedStyle === 'function' ? win.getComputedStyle(menu) : null;
        const invisible = computed && (computed.display === 'none' || computed.visibility === 'hidden' || computed.opacity === '0');
        const box = !invisible && typeof menu.getBoundingClientRect === 'function' ? menu.getBoundingClientRect() : null;
        if (box && box.width > 0 && box.height !== 0) rect = box;
      }

      let placement = 'bottom-right';
      let right = '';
      let left = '';
      let width = '';
      if (rect) {
        const leftSpace = Math.floor(rect.left - 12 - 16);
        const menuRight = Number.isFinite(rect.right) ? rect.right : rect.left + rect.width;
        const rightSpace = Math.floor(vw - menuRight - 12 - 16);
        if (leftSpace >= 200) {
          placement = 'beside-preferences';
          right = Math.ceil(vw - rect.left + 12) + 'px';
          left = 'auto';
          width = Math.min(380, leftSpace) + 'px';
        } else if (rightSpace >= 200) {
          placement = 'beside-preferences';
          right = 'auto';
          left = Math.ceil(menuRight + 12) + 'px';
          width = Math.min(380, rightSpace) + 'px';
        }
      }

      const next = {
        right,
        left,
        width,
        zIndex: rect ? String(Z.REMINDER_PANEL) : ''
      };
      for (const [key, value] of Object.entries(next)) {
        if ((root.style[key] || '') !== value) root.style[key] = value;
      }

      const target = rect ? doc.body : (doc.getElementById?.('ui-overlay') ?? doc.body);
      if (target && root.parentElement !== target) {
        const active = doc.activeElement;
        const restoreFocus = active && root.contains?.(active);
        const scrollTop = root.scrollTop;
        root.remove?.();
        target.appendChild(root);
        if (scrollTop) root.scrollTop = scrollTop;
        if (restoreFocus) active.focus?.({ preventScroll: true });
      }
      if (root.dataset && root.dataset.placement !== placement) root.dataset.placement = placement;
    } catch {
      /* placement is best-effort */
    }
  }

  _watchPlacement() {
    if (this._placementWatching) return;
    const doc = this._doc;
    const win = this._placementWindow();
    this._placementWatching = true;
    this._onPlacementChange = () => {
      if (this._open) this._placePanel();
    };
    win?.addEventListener?.('resize', this._onPlacementChange);
    doc.addEventListener?.('transitionend', this._onPlacementChange, true);
    doc.addEventListener?.('animationend', this._onPlacementChange, true);

    const Observer = win?.MutationObserver || globalThis.MutationObserver;
    if (typeof Observer === 'function' && doc.body) {
      this._placementObserver = new Observer((records) => {
        if (!this._open) return;
        const menu = doc.getElementById?.('ft-wide-more-menu') || null;
        const relevant = records.some((record) => {
          const target = record.target;
          if (this.root && (target === this.root || this.root.contains?.(target))) return false;
          if (record.type === 'attributes') {
            if (!menu) return false;
            return target === menu || target === doc.body || target?.id === 'journey-log' || Boolean(target?.contains?.(menu));
          }
          const changed = [...(record.addedNodes || []), ...(record.removedNodes || [])];
          return changed.some((node) => {
            if (node === this.root) return false;
            if (node?.id === 'ft-wide-more-menu') return true;
            return Boolean(node?.querySelector?.('#ft-wide-more-menu'));
          });
        });
        if (relevant) this._placePanel();
      });
      this._placementObserver.observe(doc.body, {
        attributes: true,
        attributeFilter: ['hidden', 'class', 'style', 'aria-hidden'],
        childList: true,
        subtree: true
      });
    }
  }

  _unwatchPlacement() {
    if (!this._placementWatching) return;
    const win = this._placementWindow();
    win?.removeEventListener?.('resize', this._onPlacementChange);
    this._doc?.removeEventListener?.('transitionend', this._onPlacementChange, true);
    this._doc?.removeEventListener?.('animationend', this._onPlacementChange, true);
    this._placementObserver?.disconnect();
    this._placementObserver = null;
    this._onPlacementChange = null;
    this._placementWatching = false;
  }

  open() {
    if (this._destroyed || !this._doc) return false;
    this._ensureDom();
    if (!this.root) return false;
    this._open = true;
    this.root.hidden = false;
    this.render();
    this._placePanel();
    this._watchPlacement();
    void this.hydrate();
    return true;
  }

  close() {
    this.stopCapture();
    this._open = false;
    this._unwatchPlacement();
    if (this.root) {
      this.root.hidden = true;
      this._placePanel();
    }
  }

  toggle() {
    if (this._open) {
      this.close();
      return false;
    }
    return this.open();
  }

  setLocale(locale) {
    this._locale = typeof locale === 'string' && locale ? locale : null;
    this.render();
    syncHotKeyTips(this._doc, this._locale || getLocale());
    syncHotKeysSettingsEntry(this._doc, this._locale || getLocale());
  }

  _copy(key) {
    return hotKeysCopy(key, this._locale || getLocale());
  }

  async hydrate() {
    const g = this._globalObj;
    if (canUseVoiceOsHotkeyIpc(g)) {
      try {
        const snap = await bridge(g).getVoiceOsHotkey();
        this._applyVoice(snap);
        this.voice.reason = !this.voice.enabled ? 'disabled' : this.voice.registered ? 'ok'
          : typeof snap?.reason === 'string' && snap.reason !== 'ok' ? snap.reason : 'register-failed';
      } catch {
        this.voice.reason = 'register-failed';
      }
    } else {
      this.voice.available = false;
    }
    if (canUseSitHotkeyIpc(g)) {
      try {
        const snap = await bridge(g).getGlobalSitHotkey();
        this._applySit(snap);
        this.sit.reason = this.sit.registered ? 'ok'
          : typeof snap?.reason === 'string' && snap.reason !== 'ok' ? snap.reason : 'register-failed';
      } catch {
        this.sit.reason = 'register-failed';
      }
    } else {
      this.sit.available = false;
    }
    this.render();
  }

  _applyVoice(snap) {
    if (!snap || typeof snap !== 'object') return;
    if (typeof snap.accelerator === 'string' && snap.accelerator) this.voice.accelerator = snap.accelerator;
    if (typeof snap.enabled === 'boolean') this.voice.enabled = snap.enabled;
    this.voice.registered = snap.registered === true;
    this.voice.available = snap.available !== false;
  }

  _applySit(snap) {
    if (!snap || typeof snap !== 'object') return;
    if (typeof snap.accelerator === 'string' && snap.accelerator) this.sit.accelerator = snap.accelerator;
    this.sit.registered = snap.registered === true;
    this.sit.available = snap.available !== false;
  }

  async setVoiceEnabled(enabled) {
    return this.saveVoice({ enabled: Boolean(enabled) });
  }

  async saveVoice(payload) {
    const g = this._globalObj;
    if (!canUseVoiceOsHotkeyIpc(g)) {
      this.voice.reason = 'unavailable';
      this.render();
      return null;
    }
    let result;
    try {
      result = await bridge(g).setVoiceOsHotkey(payload);
    } catch {
      result = { ok: false, reason: 'register-failed' };
    }
    this._applyVoice(result);
    this.voice.reason = result?.ok === true
      ? (this.voice.enabled ? 'ok' : 'disabled')
      : typeof result?.reason === 'string' ? result.reason : 'register-failed';
    this.render();
    return result;
  }

  async saveSit(accelerator) {
    const g = this._globalObj;
    if (!canUseSitHotkeyIpc(g)) {
      this.sit.reason = 'unavailable';
      this.render();
      return null;
    }
    let result;
    try {
      result = await bridge(g).setGlobalSitHotkey(accelerator);
    } catch {
      result = { ok: false, reason: 'register-failed' };
    }
    if (result?.ok === true) {
      this._applySit(result);
      this.sit.reason = 'ok';
    } else {
      // Backend refuses conflicts and keeps the previous binding.
      if (typeof result?.accelerator === 'string' && result.accelerator) this.sit.accelerator = result.accelerator;
      this.sit.reason = typeof result?.reason === 'string' ? result.reason : 'register-failed';
    }
    this.render();
    return result;
  }

  beginCapture(which) {
    if (!this._doc || !this.root) return;
    if (which === 'voice' && (!canUseVoiceOsHotkeyIpc(this._globalObj) || !this.voice.enabled)) return;
    if (which === 'sit' && !canUseSitHotkeyIpc(this._globalObj)) return;
    this.stopCapture();
    this._capturing = which;
    this._doc.addEventListener('keydown', this._onCaptureKey, true);
    this.render();
  }

  stopCapture() {
    if (!this._capturing) return;
    this._capturing = null;
    try {
      this._doc?.removeEventListener('keydown', this._onCaptureKey, true);
    } catch {
      /* ignore */
    }
  }

  _onCaptureKey = (event) => {
    if (!this._capturing) return;
    const which = this._capturing;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation?.();
      this.stopCapture();
      this.render();
      return;
    }
    const acc = acceleratorFromKeyEvent(event);
    if (!acc) return;
    event.preventDefault();
    event.stopPropagation?.();
    this.stopCapture();
    if (which === 'voice') void this.saveVoice({ accelerator: acc });
    else void this.saveSit(acc);
  };

  render() {
    if (!this.root) return;
    const c = (k) => this._copy(k);
    const voiceDesktop = canUseVoiceOsHotkeyIpc(this._globalObj);
    const sitDesktop = canUseSitHotkeyIpc(this._globalObj);
    this.titleEl.textContent = c('T164_PANEL_TITLE');
    this.subtitleEl.textContent = c('T164_PANEL_SUBTITLE');
    this.globalHeading.textContent = c('T164_GROUP_GLOBAL');
    this.globalHint.textContent = c('T164_GROUP_GLOBAL_HINT');
    this.insideHeading.textContent = c('T164_GROUP_INSIDE');
    this.voiceLabel.textContent = c('T164_VOICE_LABEL');
    this.voiceKbd.textContent = formatAcceleratorCaps(this.voice.accelerator);
    this.enableText.textContent = c('T164_ENABLE');
    this.enableInput.checked = this.voice.enabled;
    this.enableInput.disabled = !voiceDesktop;
    this.voiceChangeBtn.textContent = this._capturing === 'voice' ? c('T164_CAPTURING') : c('T164_CHANGE');
    this.voiceRestoreBtn.textContent = c('T164_RESTORE');
    this.voiceChangeBtn.disabled = !voiceDesktop || !this.voice.enabled;
    this.voiceRestoreBtn.disabled = !voiceDesktop || !this.voice.enabled;
    this.sitLabel.textContent = c('T164_SIT_LABEL');
    this.sitKbd.textContent = formatAcceleratorCaps(this.sit.accelerator);
    this.presetLabel.textContent = c('T164_PRESET_LABEL');
    this.presetDefaultBtn.textContent = c('T164_PRESET_DEFAULT');
    this.presetOptionBtn.textContent = c('T164_PRESET_OPTION');
    const sitNorm = formatAcceleratorCaps(this.sit.accelerator);
    this.presetDefaultBtn.setAttribute('aria-pressed', String(sitNorm === formatAcceleratorCaps(SIT_PRESET_DEFAULT)));
    this.presetOptionBtn.setAttribute('aria-pressed', String(sitNorm === formatAcceleratorCaps(SIT_PRESET_OPTION)));
    this.presetDefaultBtn.disabled = !sitDesktop;
    this.presetOptionBtn.disabled = !sitDesktop;
    this.sitChangeBtn.textContent = this._capturing === 'sit' ? c('T164_CAPTURING') : c('T164_CHANGE');
    this.sitChangeBtn.disabled = !sitDesktop;
    for (const row of this.insideRows) row.label.textContent = c(row.key);
    this.closeBtn.textContent = c('T164_CLOSE');

    const paintStatus = (el, state, desktop) => {
      if (!desktop) {
        el.textContent = '';
        el.hidden = true;
        return;
      }
      el.hidden = false;
      el.textContent = c(hotKeysStatusKey(state.reason));
      const ok = state.reason === 'ok' || state.reason === 'disabled';
      el.dataset.state = ok ? 'ok' : 'fail';
    };
    paintStatus(this.voiceStatus, this.voice, voiceDesktop);
    paintStatus(this.sitStatus, this.sit, sitDesktop);
    this.desktopNote.textContent = c('T164_DESKTOP_ONLY');
    this.desktopNote.hidden = voiceDesktop && sitDesktop;
  }

  destroy() {
    this._destroyed = true;
    this._unwatchPlacement();
    this.stopCapture();
    try {
      this.root?.remove?.();
    } catch {
      /* ignore */
    }
    this.root = null;
    this._open = false;
  }
}

/** @type {HotKeysOverviewUI | null} */
let singleton = null;

export function getHotKeysOverview(options = {}) {
  if (!singleton || singleton._destroyed) singleton = new HotKeysOverviewUI(options);
  return singleton;
}

export function openHotKeysOverview(options = {}) {
  const ui = getHotKeysOverview(options);
  ui.open();
  return ui;
}

// ---------- Preferences entry ----------

function _proxyButtonIn(node) {
  if (node?.dataset && typeof node.dataset.proxy === 'string') return node;
  for (const child of node?.children || []) {
    const hit = _proxyButtonIn(child);
    if (hit) return hit;
  }
  return null;
}

function _rowOf(btn) {
  return btn.parentElement && String(btn.parentElement.tagName).toUpperCase() === 'LI' ? btn.parentElement : btn;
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
      delete node.dataset.ftVoiceOsEntrySig;
    }
    node.hidden = false;
  }
  btn.disabled = false;
  btn.removeAttribute?.('aria-disabled');
  btn.removeAttribute?.('aria-describedby');
  btn.dataset.proxy = HOT_KEYS_ENTRY_PROXY;
  btn.dataset.testid = HOT_KEYS_ENTRY_TESTID;
  btn.setAttribute?.('data-proxy', HOT_KEYS_ENTRY_PROXY);
  btn.setAttribute?.('data-testid', HOT_KEYS_ENTRY_TESTID);
  btn.dataset.prefKind = 'page';
}

function _paintEntry(btn, locale) {
  const label = hotKeysCopy('T164_MENU_LABEL', locale);
  const rich = Boolean(btn.classList?.contains?.('ft-pref-row') || btn.querySelector?.('.ft-pref-row__title'));
  const hint = rich ? hotKeysCopy('T164_MENU_HINT', locale) : '';
  const sig = JSON.stringify([rich ? 'row' : 'plain', label, hint]);
  if (btn.dataset?.ftHotKeysEntrySig !== sig || !((btn.childNodes?.length ?? btn.children?.length ?? 0) > 0)) {
    if (rich) fillPreferencesCenterRow(btn, { label, hint, icon: '⌘', prefKind: 'page' });
    else btn.textContent = label;
    if (btn.dataset) btn.dataset.ftHotKeysEntrySig = sig;
  }
  if (btn.getAttribute?.('aria-label') !== label) btn.setAttribute?.('aria-label', label);
}

export function syncHotKeysSettingsEntry(doc = globalThis.document, locale = getLocale()) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return 0;
  const anchors = [
    ...doc.querySelectorAll('[data-proxy="voice-os-hotkey"]'),
    ...doc.querySelectorAll('[data-proxy="three-breaths-hotkey"]'),
    ...doc.querySelectorAll('[data-proxy="global-sit-hotkey"]')
  ];
  const seen = new Set();
  let count = 0;
  for (const anchor of anchors) {
    const list = _rowOf(anchor).parentElement;
    if (!list || seen.has(list)) continue;
    seen.add(list);
    const voice = list.querySelector?.('[data-proxy="voice-os-hotkey"]');
    const ref = voice && list.contains(voice) ? voice : anchor;
    const refRow = _rowOf(ref);
    let entryBtn = [...(list.querySelectorAll?.(`[data-proxy="${HOT_KEYS_ENTRY_PROXY}"]`) || [])].find(
      (btn) => _rowOf(btn).parentElement === list
    ) || null;
    if (!entryBtn) {
      let cloneRow = null;
      if (typeof refRow.cloneNode === 'function') {
        cloneRow = refRow.cloneNode(true);
        entryBtn = cloneRow ? _proxyButtonIn(cloneRow) : null;
      }
      if (!entryBtn) {
        // Minimal fallback when the anchor row cannot be cloned.
        entryBtn = doc.createElement('button');
        entryBtn.type = 'button';
        cloneRow = entryBtn;
      }
      _stripClonedState(cloneRow, entryBtn);
      if (typeof refRow.after === 'function') refRow.after(cloneRow);
      else list.appendChild(cloneRow);
    }
    _paintEntry(entryBtn, locale);
    count += 1;
  }
  return count;
}

// ---------- hover key-cap hints ----------

export function syncHotKeyTips(doc = globalThis.document, locale = getLocale()) {
  if (!doc || typeof doc.querySelector !== 'function') return 0;
  let count = 0;
  for (const { selector, key } of TIP_TARGETS) {
    let nodes = [];
    try {
      nodes = [...doc.querySelectorAll(selector)];
    } catch {
      nodes = [];
    }
    const tip = hotKeysCopy(key, locale);
    for (const node of nodes) {
      if (node.getAttribute?.('data-hotkey-tip') !== tip) node.setAttribute?.('data-hotkey-tip', tip);
      count += 1;
    }
  }
  return count;
}

// ---------- mount ----------

let mounted = false;
let teardown = null;

export function mountHotKeysOverview(doc = globalThis.document, win = globalThis.window ?? globalThis) {
  if (mounted || !doc || typeof doc.addEventListener !== 'function') return teardown;
  mounted = true;

  const onKeyDown = (event) => {
    if (!event || event.defaultPrevented || event.isComposing) return;
    if (event.key === 'Escape' && singleton && singleton.isHotKeysOpen() && !singleton._capturing) {
      singleton.close();
      return;
    }
    if (!isHotKeysToggleEvent(event)) return;
    const target = event.target;
    if (isEditableTarget(target) || isEditableTarget(doc.activeElement)) return;
    if (singleton && singleton._capturing) return;
    event.preventDefault();
    getHotKeysOverview({ document: doc, globalObj: win }).toggle();
  };
  doc.addEventListener('keydown', onKeyDown, true);

  const onClick = (event) => {
    const btn = event.target?.closest?.(`[data-proxy="${HOT_KEYS_ENTRY_PROXY}"]`);
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation?.();
    openHotKeysOverview({ document: doc, globalObj: win });
  };
  doc.addEventListener('click', onClick, true);

  const onOpenEvent = () => openHotKeysOverview({ document: doc, globalObj: win });
  win?.addEventListener?.(HOT_KEYS_OPEN_EVENT, onOpenEvent);

  let observer = null;
  let syncing = false;
  const sync = () => {
    if (syncing) return;
    syncing = true;
    try {
      syncHotKeysSettingsEntry(doc);
      syncHotKeyTips(doc);
    } catch {
      /* never break the menu */
    } finally {
      try {
        observer?.takeRecords?.();
      } catch {
        /* ignore */
      }
      syncing = false;
    }
  };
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
    }
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  let unsub = null;
  try {
    unsub = onLocaleChange((locale) => {
      try {
        syncHotKeysSettingsEntry(doc, locale);
        syncHotKeyTips(doc, locale);
        if (singleton && !singleton._destroyed) singleton.setLocale(locale);
      } catch {
        /* ignore */
      }
    });
  } catch {
    unsub = null;
  }

  const api = {
    open: () => openHotKeysOverview({ document: doc, globalObj: win }),
    close: () => singleton?.close(),
    toggle: () => getHotKeysOverview({ document: doc, globalObj: win }).toggle(),
    isHotKeysOpen: () => Boolean(singleton && singleton.isHotKeysOpen()),
    setLocale: (locale) => getHotKeysOverview({ document: doc, globalObj: win }).setLocale(locale)
  };
  try {
    win[HOT_KEYS_GLOBAL] = api;
  } catch {
    /* ignore */
  }

  teardown = () => {
    doc.removeEventListener('keydown', onKeyDown, true);
    doc.removeEventListener('click', onClick, true);
    win?.removeEventListener?.(HOT_KEYS_OPEN_EVENT, onOpenEvent);
    observer?.disconnect?.();
    try {
      unsub?.();
    } catch {
      /* ignore */
    }
    singleton?.destroy();
    singleton = null;
    try {
      if (win && win[HOT_KEYS_GLOBAL] === api) delete win[HOT_KEYS_GLOBAL];
    } catch {
      /* ignore */
    }
    mounted = false;
    teardown = null;
  };
  return teardown;
}
