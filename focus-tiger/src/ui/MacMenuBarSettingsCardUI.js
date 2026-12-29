/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T148-K3 — standalone macOS menu bar settings card.
 * The caller mounts this card and owns persistence. This component stores nothing.
 */

import slice from '../locales/slices/mac-menubar-settings-card.json' with { type: 'json' };
import { DEFAULT_GLOBAL_SIT_ACCELERATOR } from '../core/globalSitHotkeyPolicy.js';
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

const ROOT = 'mac-menubar-settings-card';
const K = 'MAC_MENUBAR_SETTINGS_CARD_';

/** Preset ids and accelerators from T148-K2 global sit hotkey presets. */
export const MAC_MENUBAR_SHORTCUT_PRESETS = Object.freeze([
  Object.freeze({ id: 'default', accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR }),
  Object.freeze({ id: 'option-shift', accelerator: 'Option+Shift+S' })
]);

/**
 * T148-K2 shows the tray countdown and syncs mute by default; neither had a
 * separate preference field. These two switches are the card's settings for
 * those existing behaviors. presetId is the existing hotkey preset field.
 */
export const MAC_MENUBAR_DEFAULT_PREFERENCES = Object.freeze({
  showTrayCountdown: true,
  syncMute: true,
  presetId: 'default'
});

export const MAC_MENUBAR_SETTINGS_CARD_FALLBACK = Object.freeze({
  "MAC_MENUBAR_SETTINGS_CARD_TITLE": "Menu bar settings",
  "MAC_MENUBAR_SETTINGS_CARD_INTRO": "Choose how Yin appears in your menu bar during a short practice.",
  "MAC_MENUBAR_SETTINGS_CARD_COUNTDOWN": "Show the countdown in the menu bar",
  "MAC_MENUBAR_SETTINGS_CARD_COUNTDOWN_DESC": "Shows the remaining time while a practice is running or paused.",
  "MAC_MENUBAR_SETTINGS_CARD_MUTE_SYNC": "Sync mute with the main window",
  "MAC_MENUBAR_SETTINGS_CARD_MUTE_SYNC_DESC": "Keeps the menu bar and the main window on the same sound setting.",
  "MAC_MENUBAR_SETTINGS_CARD_SHORTCUT": "Shortcut to start a quiet sit",
  "MAC_MENUBAR_SETTINGS_CARD_SHORTCUT_DESC": "This shortcut starts a practice from outside the Samatia window.",
  "MAC_MENUBAR_SETTINGS_CARD_PRESET_DEFAULT": "Command+Control+Shift+S (default)",
  "MAC_MENUBAR_SETTINGS_CARD_PRESET_OPTION_SHIFT": "Option+Shift+S",
  "MAC_MENUBAR_SETTINGS_CARD_ON": "On",
  "MAC_MENUBAR_SETTINGS_CARD_OFF": "Off",
  "MAC_MENUBAR_SETTINGS_CARD_APPLY": "Apply menu bar settings",
  "MAC_MENUBAR_SETTINGS_CARD_RESET": "Restore defaults",
  "MAC_MENUBAR_SETTINGS_CARD_STATUS_RESET": "Defaults are restored here. Apply them when you are ready.",
  "MAC_MENUBAR_SETTINGS_CARD_STATUS_UNAVAILABLE": "Menu bar settings can be applied in the Samatia app for Mac.",
  "MAC_MENUBAR_SETTINGS_CARD_STATUS_APPLYING": "Applying your settings…",
  "MAC_MENUBAR_SETTINGS_CARD_STATUS_APPLIED": "Your menu bar settings are applied.",
  "MAC_MENUBAR_SETTINGS_CARD_STATUS_FAILED": "These settings could not be applied right now. You can try again in a moment.",
  "MAC_MENUBAR_SETTINGS_CARD_STATUS_INVALID": "Please choose one of the available shortcuts.",
  "MAC_MENUBAR_SETTINGS_CARD_STATUS_NOT_SAVED": "The shortcut changed, but it may not be kept after restarting. You can apply it again later."
});

const JA_PHRASES = new Map(Object.entries({
  "メニューバーの設定": [
    "メニューバーの設定"
  ],
  "短い練習中に、メニューバーで寅をどう使うか選べます。": [
    "短い練習中に、",
    "メニューバーで",
    "寅をどう使うか",
    "選べます。"
  ],
  "メニューバーに残り時間を表示する": [
    "メニューバーに",
    "残り時間を表示する"
  ],
  "練習中と一時停止中に、残り時間を表示します。": [
    "練習中と",
    "一時停止中に、",
    "残り時間を表示します。"
  ],
  "メインウインドウとミュートを同期する": [
    "メインウインドウと",
    "ミュートを同期する"
  ],
  "メニューバーとメインウインドウで、音の設定をそろえます。": [
    "メニューバーと",
    "メインウインドウで、",
    "音の設定をそろえます。"
  ],
  "静かに座るためのショートカット": [
    "静かに座るための",
    "ショートカット"
  ],
  "Samatia のウインドウ以外からも、このショートカットで練習を始められます。": [
    "Samatia の",
    "ウインドウ以外からも、",
    "このショートカットで",
    "練習を始められます。"
  ],
  "Command+Control+Shift+S（初期設定）": [
    "Command+Control+Shift+S（初期設定）"
  ],
  "Option+Shift+S（別の組み合わせ）": [
    "Option+Shift+S（別の組み合わせ）"
  ],
  "オン": [
    "オン"
  ],
  "オフ": [
    "オフ"
  ],
  "メニューバーの設定を適用": [
    "メニューバーの",
    "設定を適用"
  ],
  "初期設定に戻す": [
    "初期設定に戻す"
  ],
  "初期設定に戻しました。よければ、設定を適用してください。": [
    "初期設定に戻しました。",
    "よければ、",
    "設定を適用してください。"
  ],
  "メニューバーの設定は、Mac 版の Samatia アプリで適用できます。": [
    "メニューバーの設定は、",
    "Mac 版の ",
    "Samatia アプリで",
    "適用できます。"
  ],
  "設定を適用しています…": [
    "設定を",
    "適用しています…"
  ],
  "メニューバーの設定を適用しました。": [
    "メニューバーの設定を",
    "適用しました。"
  ],
  "今は設定を適用できませんでした。少し時間をおいて、もう一度お試しください。": [
    "今は",
    "設定を適用できませんでした。",
    "少し時間をおいて、",
    "もう一度お試しください。"
  ],
  "表示されているショートカットから選んでください。": [
    "表示されている",
    "ショートカットから",
    "選んでください。"
  ],
  "ショートカットは変更されましたが、再起動後は元に戻る可能性があります。後でもう一度適用できます。": [
    "ショートカットは",
    "変更されましたが、",
    "再起動後は",
    "元に戻る可能性があります。",
    "後でもう一度",
    "適用できます。"
  ]
}));

let instanceCount = 0;

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function own(obj, key) {
  try {
    return isObject(obj) && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined;
  } catch {
    return undefined;
  }
}

function hasOwn(obj, key) {
  try {
    return isObject(obj) && Object.prototype.hasOwnProperty.call(obj, key);
  } catch {
    return false;
  }
}

function readPreset(value) {
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase();
  return MAC_MENUBAR_SHORTCUT_PRESETS.find((p) => p.id === id) ?? null;
}

function canonicalAccelerator(value) {
  if (typeof value !== 'string') return '';
  const aliases = { cmd: 'command', ctrl: 'control', alt: 'option', meta: 'command', super: 'command' };
  const parts = value.split('+').map((p) => {
    const t = p.trim().toLowerCase();
    return aliases[t] || t;
  });
  if (parts.length < 2 || parts.some((p) => !p)) return '';
  const modifiers = ['control', 'option', 'shift', 'command'];
  const mods = parts.filter((p) => modifiers.includes(p)).sort((a, b) => modifiers.indexOf(a) - modifiers.indexOf(b));
  const keys = parts.filter((p) => !modifiers.includes(p));
  if (keys.length !== 1 || new Set(mods).size !== mods.length) return '';
  return [...mods, ...keys].join('+');
}

function presetFromAccelerator(value) {
  const canon = canonicalAccelerator(value);
  return canon ? MAC_MENUBAR_SHORTCUT_PRESETS.find((p) => canonicalAccelerator(p.accelerator) === canon) ?? null : null;
}

function resolvedPreset(input) {
  if (hasOwn(input, 'presetId')) {
    const direct = readPreset(own(input, 'presetId'));
    if (direct) return direct;
    if (own(input, 'presetId') !== null) return null;
    return presetFromAccelerator(own(input, 'accelerator'));
  }
  return presetFromAccelerator(own(input, 'accelerator'));
}

/** Drop unknown fields and return safe defaults for malformed values. */
export function normalizeMacMenuBarPreferences(input, base = MAC_MENUBAR_DEFAULT_PREFERENCES) {
  const src = isObject(input) ? input : {};
  const booleanValue = (key) => {
    if (!hasOwn(src, key)) return base[key] === true;
    const value = own(src, key);
    return typeof value === 'boolean' ? value : MAC_MENUBAR_DEFAULT_PREFERENCES[key];
  };
  let presetId = base.presetId;
  if (hasOwn(src, 'presetId') || hasOwn(src, 'accelerator')) {
    presetId = resolvedPreset(src)?.id ?? MAC_MENUBAR_DEFAULT_PREFERENCES.presetId;
  }
  return {
    showTrayCountdown: booleanValue('showTrayCountdown'),
    syncMute: booleanValue('syncMute'),
    presetId
  };
}

/** @param {unknown} locale @returns {'en' | 'ja' | 'zh'} */
export function normalizeMacMenuBarSettingsLocale(locale) {
  if (typeof locale !== 'string') return 'en';
  const lower = locale.trim().toLowerCase().split(/[-_]/)[0];
  return lower === 'ja' || lower === 'zh' ? lower : 'en';
}

function ownText(bag, key) {
  const value = own(bag, key);
  return typeof value === 'string' && value.trim() ? value : '';
}

export function macMenuBarSettingsCardText(key, locale = 'en', source = slice) {
  const loc = normalizeMacMenuBarSettingsLocale(locale);
  return ownText(own(source, loc), key) || ownText(own(source, 'en'), key) || ownText(MAC_MENUBAR_SETTINGS_CARD_FALLBACK, key) || key;
}

export function macMenuBarSettingsCardCss() {
  const c = '.' + ROOT;
  return `
${c} {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  max-width: 860px;
  min-width: 0;
  margin: 12px 0;
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid rgba(139, 115, 85, 0.22);
  background: rgba(255, 252, 245, 0.62);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  color: #3a2f24;
  font-size: 13px;
  line-height: 1.55;
}
${c}, ${c} * { box-sizing: border-box; }
${c} p, ${c} h3 { margin: 0; }
${c} h3 { font-size: 15px; font-weight: 600; }
${c}__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid rgba(139, 115, 85, 0.16);
  background: rgba(255, 253, 248, 0.64);
}
${c}__copy { flex: 1 1 200px; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
${c}__label { font-weight: 500; }
${c}__muted, ${c}__status { color: #5c4a38; font-size: 12px; }
${c}__status { min-height: 1.2em; }
${c} select {
  flex: 1 1 240px;
  min-width: 0;
  max-width: 100%;
  min-height: 34px;
  padding: 5px 10px;
  border-radius: 10px;
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: ${SECONDARY_BTN_BG};
  color: #3a2f24;
  font: inherit;
}
${c}__actions { display: flex; flex-wrap: wrap; gap: 8px; }
${c} button {
  flex: 0 1 auto;
  max-width: 100%;
  min-height: 32px;
  padding: 5px 15px;
  border-radius: 999px;
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
}
${c} button:hover { background: ${SECONDARY_BTN_BG_HOVER}; }
${c} button[data-variant="primary"] {
  background: ${PRIMARY_BTN_BG};
  color: ${PRIMARY_BTN_TEXT};
  border-color: ${PRIMARY_BTN_BORDER};
}
${c} button[data-variant="primary"]:hover { background: ${PRIMARY_BTN_BG_HOVER}; }
${c} button:disabled, ${c} select:disabled { opacity: 0.7; cursor: default; }
${c} button:focus-visible, ${c} select:focus-visible {
  outline: 2px solid rgb(165, 130, 46);
  outline-offset: 2px;
}
${c}:lang(en), ${c} *, ${c}:lang(zh) { overflow-wrap: break-word; word-break: normal; }
${c}:lang(ja), ${c}:lang(ja) * {
  word-break: auto-phrase;
  overflow-wrap: normal;
  line-break: strict;
}
${c}:lang(ja) ${c}__phrase {
  display: inline-block;
  max-width: 100%;
  vertical-align: baseline;
  word-break: keep-all;
  line-break: strict;
}
`;
}

function resultFailed(result) {
  if (result === false || result === null) return true;
  if (isObject(result)) {
    if (own(result, 'ok') === false || own(result, 'success') === false) return true;
    const status = own(result, 'status');
    if (typeof status === 'string' && /^(error|failed|failure|unavailable|rejected)$/i.test(status)) return true;
  }
  return false;
}

/**
 * @param {{
 *   container?: any,
 *   doc?: any,
 *   locale?: string,
 *   preferences?: any,
 *   onApply?: (payload: object) => any,
 *   onUpdateMenuBarPreferences?: (payload: object) => any,
 *   desktopShell?: any,
 *   windowObj?: any
 * }} [options]
 */
export function createMacMenuBarSettingsCardUI(options = {}) {
  const container = options?.container;
  const doc = options?.doc || container?.ownerDocument || globalThis.document;
  if (!doc || !container) {
    throw new TypeError('createMacMenuBarSettingsCardUI requires a container and a document');
  }

  let locale = normalizeMacMenuBarSettingsLocale(options.locale ?? doc.documentElement?.lang);
  let prefs = normalizeMacMenuBarPreferences(options.preferences);
  let destroyed = false;
  let applying = false;
  let revision = 0;
  let statusKey = '';
  instanceCount += 1;
  const uid = ROOT + '-' + instanceCount;
  /** @type {Array<() => void>} */
  const cleanup = [];

  function make(tag, suffix = '') {
    const el = doc.createElement(tag);
    if (suffix) el.className = ROOT + '__' + suffix;
    return el;
  }

  function text(key) {
    return macMenuBarSettingsCardText(K + key, locale);
  }

  function listen(el, type, fn) {
    const guarded = (event) => {
      if (!destroyed) fn(event);
    };
    el.addEventListener(type, guarded);
    cleanup.push(() => el.removeEventListener(type, guarded));
  }

  function writeText(el, value) {
    el.textContent = value;
    if (locale !== 'ja' || el.tagName === 'OPTION') return;
    const parts = JA_PHRASES.get(value);
    if (!parts || parts.length < 2) return;
    el.textContent = '';
    for (const part of parts) {
      const span = make('span', 'phrase');
      span.textContent = part;
      el.appendChild(span);
    }
  }

  /** @type {Array<() => void>} */
  const translations = [];
  function translated(tag, suffix, key) {
    const el = make(tag, suffix);
    translations.push(() => writeText(el, text(key)));
    return el;
  }

  const root = make('section');
  root.className = ROOT;
  root.setAttribute('data-testid', ROOT);
  const style = make('style');
  style.textContent = macMenuBarSettingsCardCss();
  root.appendChild(style);

  const title = translated('h3', '', 'TITLE');
  title.setAttribute('id', uid + '-title');
  root.setAttribute('aria-labelledby', uid + '-title');
  root.appendChild(title);
  const intro = translated('p', 'muted', 'INTRO');
  root.appendChild(intro);

  /** @type {any[]} */

  function applyButton(button, primary = button.getAttribute('data-variant') === 'primary') {
    button.setAttribute('data-variant', primary ? 'primary' : 'secondary');
    button.style.background = primary ? PRIMARY_BTN_BG : SECONDARY_BTN_BG;
    button.style.color = primary ? PRIMARY_BTN_TEXT : SECONDARY_BTN_TEXT;
    button.style.borderColor = primary ? PRIMARY_BTN_BORDER : SECONDARY_BTN_BORDER;
  }

  function makeButton(name, primary) {
    const button = make('button');
    button.setAttribute('type', 'button');
    button.setAttribute('data-testid', ROOT + '-' + name);
    applyButton(button, primary);
    listen(button, 'pointerenter', () => {
      button.style.background = button.getAttribute('data-variant') === 'primary' ? PRIMARY_BTN_BG_HOVER : SECONDARY_BTN_BG_HOVER;
    });
    listen(button, 'pointerleave', () => applyButton(button));
    return button;
  }

  function makeCopy(name, labelKey, descKey) {
    const row = make('div', 'row');
    const copy = make('div', 'copy');
    const label = translated('label', 'label', labelKey);
    label.setAttribute('id', uid + '-' + name + '-label');
    label.setAttribute('for', uid + '-' + name);
    const desc = translated('p', 'muted', descKey);
    desc.setAttribute('id', uid + '-' + name + '-desc');
    copy.appendChild(label);
    copy.appendChild(desc);
    row.appendChild(copy);
    root.appendChild(row);
    return row;
  }

  function changed() {
    revision += 1;
    statusKey = resolveWriter() ? '' : 'STATUS_UNAVAILABLE';
  }

  const switches = {};
  for (const [field, name, labelKey, descKey] of [
    ['showTrayCountdown', 'countdown', 'COUNTDOWN', 'COUNTDOWN_DESC'],
    ['syncMute', 'mute-sync', 'MUTE_SYNC', 'MUTE_SYNC_DESC']
  ]) {
    const row = makeCopy(name, labelKey, descKey);
    const toggle = makeButton(name, false);
    toggle.setAttribute('id', uid + '-' + name);
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-labelledby', uid + '-' + name + '-label');
    toggle.setAttribute('aria-describedby', uid + '-' + name + '-desc');
    listen(toggle, 'click', () => {
      if (applying) return;
      prefs = { ...prefs, [field]: !prefs[field] };
      changed();
      render();
    });
    row.appendChild(toggle);
    switches[field] = toggle;
  }

  const shortcutRow = makeCopy('shortcut', 'SHORTCUT', 'SHORTCUT_DESC');
  const select = make('select');
  select.setAttribute('id', uid + '-shortcut');
  select.setAttribute('name', 'presetId');
  select.setAttribute('data-testid', ROOT + '-shortcut');
  select.setAttribute('aria-labelledby', uid + '-shortcut-label');
  select.setAttribute('aria-describedby', uid + '-shortcut-desc');
  for (const preset of MAC_MENUBAR_SHORTCUT_PRESETS) {
    const option = make('option');
    option.value = preset.id;
    option.setAttribute('value', preset.id);
    const key = preset.id === 'default' ? 'PRESET_DEFAULT' : 'PRESET_OPTION_SHIFT';
    translations.push(() => { option.textContent = text(key); });
    select.appendChild(option);
  }
  listen(select, 'change', () => {
    if (applying) {
      select.value = prefs.presetId;
      return;
    }
    const preset = MAC_MENUBAR_SHORTCUT_PRESETS.find((p) => p.id === select.value);
    changed();
    if (preset) prefs = { ...prefs, presetId: preset.id };
    else statusKey = 'STATUS_INVALID';
    render();
  });
  shortcutRow.appendChild(select);

  const actions = make('div', 'actions');
  const applyBtn = makeButton('apply', true);
  const resetBtn = makeButton('reset', false);
  translations.push(() => writeText(applyBtn, text('APPLY')));
  translations.push(() => writeText(resetBtn, text('RESET')));
  actions.appendChild(applyBtn);
  actions.appendChild(resetBtn);
  root.appendChild(actions);

  const status = make('p', 'status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');
  status.setAttribute('data-testid', ROOT + '-status');
  root.appendChild(status);

  function resolveWriter() {
    try {
      if (typeof options.onApply === 'function') return (payload) => options.onApply(payload);
      if (typeof options.onUpdateMenuBarPreferences === 'function') {
        return (payload) => options.onUpdateMenuBarPreferences(payload);
      }
      const injected = options.desktopShell;
      if (typeof injected?.updateMenuBarPreferences === 'function') {
        return (payload) => injected?.updateMenuBarPreferences?.(payload);
      }
      if (options.windowObj) {
        const win = options.windowObj;
        if (typeof win?.desktopShell?.updateMenuBarPreferences === 'function') {
          return (payload) => win?.desktopShell?.updateMenuBarPreferences?.(payload);
        }
        return null;
      }
      if (typeof window !== 'undefined' && typeof window.desktopShell?.updateMenuBarPreferences === 'function') {
        return (payload) => window.desktopShell?.updateMenuBarPreferences?.(payload);
      }
    } catch {
      // An inaccessible bridge is treated as unavailable.
    }
    return null;
  }

  function render() {
    if (destroyed) return;
    root.setAttribute('lang', locale);
    for (const translate of translations) translate();
    for (const field of ['showTrayCountdown', 'syncMute']) {
      const toggle = switches[field];
      toggle.setAttribute('aria-checked', prefs[field] ? 'true' : 'false');
      toggle.textContent = text(prefs[field] ? 'ON' : 'OFF');
      applyButton(toggle, prefs[field]);
      toggle.disabled = applying;
    }
    select.value = prefs.presetId;
    select.disabled = applying;
    applyBtn.disabled = applying;
    resetBtn.disabled = applying;
    root.setAttribute('aria-busy', applying ? 'true' : 'false');
    status.setAttribute('data-status', statusKey ? statusKey.slice(7).toLowerCase() : '');
    writeText(status, statusKey ? text(statusKey) : '');
  }

  function getPreferences() {
    return { ...prefs };
  }

  /** Replace the displayed form; omitted or invalid fields use defaults. */
  function refresh(...args) {
    if (destroyed) return getPreferences();
    if (args.length > 0) {
      prefs = normalizeMacMenuBarPreferences(args[0]);
      revision += 1;
      statusKey = applying ? 'STATUS_APPLYING' : (resolveWriter() ? '' : 'STATUS_UNAVAILABLE');
    }
    render();
    return getPreferences();
  }

  /** Update only the supplied fields, without applying them. */
  function update(...args) {
    if (destroyed) return getPreferences();
    if (args.length > 0) {
      if (isObject(args[0])) prefs = normalizeMacMenuBarPreferences(args[0], prefs);
      else prefs = { ...MAC_MENUBAR_DEFAULT_PREFERENCES };
      revision += 1;
      statusKey = applying ? 'STATUS_APPLYING' : (resolveWriter() ? '' : 'STATUS_UNAVAILABLE');
    }
    render();
    return getPreferences();
  }

  function resetToDefaults() {
    if (destroyed || applying) return getPreferences();
    prefs = { ...MAC_MENUBAR_DEFAULT_PREFERENCES };
    revision += 1;
    statusKey = 'STATUS_RESET';
    render();
    return getPreferences();
  }

  async function apply() {
    if (destroyed || applying) return { status: 'skipped' };
    const preset = MAC_MENUBAR_SHORTCUT_PRESETS.find((p) => p.id === prefs.presetId);
    if (!preset || typeof prefs.showTrayCountdown !== 'boolean' || typeof prefs.syncMute !== 'boolean') {
      statusKey = 'STATUS_INVALID';
      render();
      return { status: 'invalid' };
    }
    const writer = resolveWriter();
    if (!writer) {
      statusKey = 'STATUS_UNAVAILABLE';
      render();
      return { status: 'unavailable' };
    }
    const payload = {
      showTrayCountdown: prefs.showTrayCountdown,
      syncMute: prefs.syncMute,
      presetId: preset.id,
      accelerator: preset.accelerator
    };
    applying = true;
    const started = revision;
    statusKey = 'STATUS_APPLYING';
    render();
    let outcome = 'applied';
    try {
      const result = await writer(payload);
      if (resultFailed(result)) {
        outcome = own(result, 'status') === 'unavailable' || own(result, 'available') === false ? 'unavailable' : 'failed';
      } else if (own(result, 'saved') === false) {
        outcome = 'not_saved';
      }
    } catch {
      outcome = 'failed';
    }
    if (destroyed) return { status: outcome };
    applying = false;
    if (started === revision) statusKey = 'STATUS_' + outcome.toUpperCase();
    else statusKey = resolveWriter() ? '' : 'STATUS_UNAVAILABLE';
    render();
    return { status: outcome };
  }

  function setLocale(value) {
    if (destroyed) return;
    locale = normalizeMacMenuBarSettingsLocale(value);
    render();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    revision += 1;
    for (const remove of cleanup.splice(0)) remove();
    translations.length = 0;
    root.remove();
  }

  listen(applyBtn, 'click', () => { void apply(); });
  listen(resetBtn, 'click', () => { resetToDefaults(); });

  if (!resolveWriter()) statusKey = 'STATUS_UNAVAILABLE';
  render();
  container.appendChild(root);

  return {
    element: root,
    getPreferences,
    refresh,
    update,
    resetToDefaults,
    apply,
    setLocale,
    destroy
  };
}

export const mountMacMenuBarSettingsCardUI = createMacMenuBarSettingsCardUI;
