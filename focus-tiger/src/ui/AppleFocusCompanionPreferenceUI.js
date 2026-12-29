/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T150-K1d — standalone, embeddable Apple Focus settings panel.
 * The caller owns persistence and decides when to show the work → off prompt.
 * This component stores nothing and does not observe modes, windows or input.
 */

import slice from '../locales/slices/apple-focus-settings-panel.json' with { type: 'json' };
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

const ROOT = 'apple-focus-companion-preference';
const K = 'APPLE_FOCUS_SETTINGS_';
const MODES = Object.freeze(['work', 'personal', 'dnd', 'off']);

/** Built-in copy used when a slice entry is missing. */
export const APPLE_FOCUS_SETTINGS_FALLBACK = Object.freeze({
  "APPLE_FOCUS_SETTINGS_TITLE": "Apple Focus companion",
  "APPLE_FOCUS_SETTINGS_INTRO": "Let Yin offer gentle suggestions that suit the moments you choose.",
  "APPLE_FOCUS_SETTINGS_TOGGLE": "Respond to my Apple Focus modes",
  "APPLE_FOCUS_SETTINGS_STATE_ON": "On",
  "APPLE_FOCUS_SETTINGS_STATE_OFF": "Off",
  "APPLE_FOCUS_SETTINGS_SETUP_TITLE": "Set up in two steps",
  "APPLE_FOCUS_SETTINGS_SETUP_STEP1": "On your Mac, open System Settings > Focus and choose the Focus modes you want to use with Samatia.",
  "APPLE_FOCUS_SETTINGS_SETUP_STEP2": "In Apple Shortcuts, create your own shortcut for that Focus mode and choose Samatia. Add an Open URLs action with the matching link below. You can run it yourself or connect it to your Focus mode.",
  "APPLE_FOCUS_SETTINGS_PRIVACY": "Samatia does not monitor your windows, keyboard, or usage time. It only responds to the Focus modes you choose to send it.",
  "APPLE_FOCUS_SETTINGS_MODES_TITLE": "What each mode offers",
  "APPLE_FOCUS_SETTINGS_MODE_WORK": "Work",
  "APPLE_FOCUS_SETTINGS_MODE_WORK_DESC": "A short reset between tasks: ground for two minutes, take three breaths, or pause after a meeting.",
  "APPLE_FOCUS_SETTINGS_MODE_PERSONAL": "Personal",
  "APPLE_FOCUS_SETTINGS_MODE_PERSONAL_DESC": "Time for yourself, with your own personal rituals or a five-step sit with Yin.",
  "APPLE_FOCUS_SETTINGS_MODE_DND": "Do Not Disturb",
  "APPLE_FOCUS_SETTINGS_MODE_DND_DESC": "A quieter time. Gentle reminders and the weekend review tray dot stay hidden.",
  "APPLE_FOCUS_SETTINGS_MODE_OFF": "No Focus mode",
  "APPLE_FOCUS_SETTINGS_MODE_OFF_DESC": "No Apple Focus mode is active. Samatia behaves as usual.",
  "APPLE_FOCUS_SETTINGS_WORK_TO_OFF_PROMPT": "Work can wait. Take a moment for yourself.",
  "APPLE_FOCUS_SETTINGS_DISMISS": "Not now"
});

let instanceCount = 0;

/** @param {unknown} locale @returns {'en' | 'ja' | 'zh'} */
export function normalizeAppleFocusSettingsLocale(locale) {
  if (typeof locale !== 'string') return 'en';
  const lower = locale.toLowerCase().split(/[-_]/)[0];
  if (lower === 'ja' || lower === 'zh') return lower;
  return 'en';
}

function ownText(bag, key) {
  if (!bag || typeof bag !== 'object' || !Object.prototype.hasOwnProperty.call(bag, key)) return '';
  const value = bag[key];
  return typeof value === 'string' && value.trim() ? value : '';
}

/**
 * Locale → English slice → built-in English copy.
 * @param {string} key
 * @param {string} [locale]
 * @param {any} [source]
 */
export function appleFocusSettingsText(key, locale = 'en', source = slice) {
  const loc = normalizeAppleFocusSettingsLocale(locale);
  const data = source && typeof source === 'object' ? source : {};
  return ownText(data[loc], key) || ownText(data.en, key) || ownText(APPLE_FOCUS_SETTINGS_FALLBACK, key) || key;
}

export function appleFocusCompanionPreferenceCss() {
  const c = '.' + ROOT;
  return `
${c} {
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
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
  overflow-wrap: anywhere;
}
${c} p, ${c} h3, ${c} h4, ${c} ol, ${c} dl, ${c} dd { margin: 0; }
${c} h3 { font-size: 15px; font-weight: 600; }
${c} h4, ${c} dt { font-size: 13px; font-weight: 600; }
${c}__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
${c}__label { flex: 1 1 180px; font-weight: 500; }
${c}__section { display: flex; flex-direction: column; gap: 8px; }
${c}__steps { padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
${c}__privacy { color: #5c4a38; font-size: 12px; }
${c}__modes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr));
  gap: 8px;
}
${c}__mode {
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid rgba(139, 115, 85, 0.16);
  background: rgba(255, 253, 248, 0.64);
}
${c} code {
  display: block;
  margin-top: 3px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  color: #5c4a38;
}
${c}__prompt {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(165, 130, 46, 0.28);
  background: rgba(255, 253, 248, 0.72);
}
${c}__prompt[hidden] { display: none !important; }
${c} button {
  flex: 0 0 auto;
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
${c} button:focus-visible {
  outline: 2px solid rgb(165, 130, 46);
  outline-offset: 2px;
}
`;
}

/**
 * @param {{
 *   container?: any,
 *   doc?: any,
 *   locale?: string,
 *   enabled?: boolean,
 *   workToOffPromptVisible?: boolean,
 *   onEnabledChange?: (enabled: boolean) => void,
 *   onDismissWorkToOffPrompt?: () => void
 * }} [options]
 */
export function createAppleFocusCompanionPreferenceUI(options = {}) {
  const container = options.container;
  const doc = options.doc || container?.ownerDocument || globalThis.document;
  if (!doc || !container) {
    throw new TypeError('createAppleFocusCompanionPreferenceUI requires a container and a document');
  }

  let locale = normalizeAppleFocusSettingsLocale(options.locale ?? doc.documentElement?.lang);
  let enabled = options.enabled === true;
  let promptVisible = options.workToOffPromptVisible === true;
  let destroyed = false;
  instanceCount += 1;
  const uid = ROOT + '-' + instanceCount;

  /** @type {Array<() => void>} */
  const translations = [];

  function make(tag, suffix = '', key = '') {
    const el = doc.createElement(tag);
    if (suffix) el.className = ROOT + '__' + suffix;
    if (key) {
      translations.push(() => {
        el.textContent = appleFocusSettingsText(K + key, locale);
      });
    }
    return el;
  }

  const root = make('section');
  root.className = ROOT;
  root.setAttribute('data-testid', 'apple-focus-companion-preference');

  const style = make('style');
  style.textContent = appleFocusCompanionPreferenceCss();
  root.appendChild(style);

  const title = make('h3', '', 'TITLE');
  title.setAttribute('id', uid + '-title');
  root.setAttribute('aria-labelledby', uid + '-title');
  root.appendChild(title);
  root.appendChild(make('p', '', 'INTRO'));

  const live = make('div', 'prompt');
  // The live region stays in the accessibility tree; its inner content toggles.
  const announcer = make('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.setAttribute('aria-atomic', 'true');
  live.setAttribute('data-testid', 'apple-focus-work-to-off-prompt');

  const header = make('div', 'header');
  const label = make('span', 'label', 'TOGGLE');
  label.setAttribute('id', uid + '-toggle');
  const toggle = make('button', 'toggle');
  toggle.setAttribute('type', 'button');
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-labelledby', uid + '-toggle');
  toggle.setAttribute('aria-describedby', uid + '-privacy');
  toggle.setAttribute('data-testid', 'apple-focus-settings-toggle');

  const dismiss = make('button', 'dismiss', 'DISMISS');
  dismiss.setAttribute('type', 'button');
  dismiss.setAttribute('data-testid', 'apple-focus-settings-dismiss');

  function applyButton(button, primary) {
    button.setAttribute('data-variant', primary ? 'primary' : 'secondary');
    button.style.background = primary ? PRIMARY_BTN_BG : SECONDARY_BTN_BG;
    button.style.color = primary ? PRIMARY_BTN_TEXT : SECONDARY_BTN_TEXT;
    button.style.borderColor = primary ? PRIMARY_BTN_BORDER : SECONDARY_BTN_BORDER;
  }
  applyButton(dismiss, false);

  live.appendChild(make('p', '', 'WORK_TO_OFF_PROMPT'));
  live.appendChild(dismiss);
  announcer.appendChild(live);

  header.appendChild(label);
  header.appendChild(toggle);
  root.appendChild(header);
  root.appendChild(announcer);

  const setup = make('div', 'section');
  setup.setAttribute('data-testid', 'apple-focus-settings-setup');
  setup.appendChild(make('h4', '', 'SETUP_TITLE'));
  const steps = make('ol', 'steps');
  steps.appendChild(make('li', '', 'SETUP_STEP1'));
  steps.appendChild(make('li', '', 'SETUP_STEP2'));
  setup.appendChild(steps);
  const privacy = make('p', 'privacy', 'PRIVACY');
  privacy.setAttribute('id', uid + '-privacy');
  privacy.setAttribute('data-testid', 'apple-focus-settings-privacy');
  setup.appendChild(privacy);
  root.appendChild(setup);

  const modes = make('div', 'section');
  modes.appendChild(make('h4', '', 'MODES_TITLE'));
  const list = make('dl', 'modes');
  for (const mode of MODES) {
    const item = make('div', 'mode');
    item.setAttribute('data-focus-mode', mode);
    const upper = mode.toUpperCase();
    item.appendChild(make('dt', '', 'MODE_' + upper));
    const desc = make('dd', '', 'MODE_' + upper + '_DESC');
    const link = make('code');
    link.textContent = 'samatia://focus?mode=' + mode;
    item.appendChild(desc);
    item.appendChild(link);
    list.appendChild(item);
  }
  modes.appendChild(list);
  root.appendChild(modes);

  function renderState() {
    toggle.setAttribute('aria-checked', enabled ? 'true' : 'false');
    toggle.textContent = appleFocusSettingsText(K + (enabled ? 'STATE_ON' : 'STATE_OFF'), locale);
    applyButton(toggle, enabled);
    if (promptVisible) live.removeAttribute('hidden');
    else live.setAttribute('hidden', '');
    live.hidden = !promptVisible;
  }

  function renderLocale() {
    root.setAttribute('lang', locale);
    for (const update of translations) update();
    renderState();
  }

  function onToggle() {
    if (destroyed) return;
    enabled = !enabled;
    renderState();
    if (typeof options.onEnabledChange === 'function') options.onEnabledChange(enabled);
  }

  function onDismiss() {
    if (destroyed || !promptVisible) return;
    const hadFocus = doc.activeElement === dismiss;
    promptVisible = false;
    renderState();
    if (hadFocus && typeof toggle.focus === 'function') toggle.focus();
    if (typeof options.onDismissWorkToOffPrompt === 'function') options.onDismissWorkToOffPrompt();
  }

  function onButtonEnter(event) {
    if (destroyed) return;
    const button = event?.currentTarget;
    if (!button) return;
    button.style.background = button.getAttribute('data-variant') === 'primary' ? PRIMARY_BTN_BG_HOVER : SECONDARY_BTN_BG_HOVER;
  }

  function onButtonLeave(event) {
    if (destroyed) return;
    const button = event?.currentTarget;
    if (!button) return;
    applyButton(button, button.getAttribute('data-variant') === 'primary');
  }

  for (const button of [toggle, dismiss]) {
    button.addEventListener('pointerenter', onButtonEnter);
    button.addEventListener('pointerleave', onButtonLeave);
  }
  toggle.addEventListener('click', onToggle);
  dismiss.addEventListener('click', onDismiss);
  renderLocale();
  container.appendChild(root);

  return {
    element: root,
    getEnabled() { return enabled; },
    /** Synchronize with the caller's state without firing a callback. */
    setEnabled(value) {
      if (destroyed) return;
      enabled = value === true;
      renderState();
    },
    setLocale(value) {
      if (destroyed) return;
      locale = normalizeAppleFocusSettingsLocale(value);
      renderLocale();
    },
    showWorkToOffPrompt() {
      if (destroyed) return;
      promptVisible = true;
      renderState();
    },
    hideWorkToOffPrompt() {
      if (destroyed) return;
      promptVisible = false;
      renderState();
    },
    isWorkToOffPromptVisible() { return promptVisible; },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const button of [toggle, dismiss]) {
        button.removeEventListener('pointerenter', onButtonEnter);
        button.removeEventListener('pointerleave', onButtonLeave);
      }
      toggle.removeEventListener('click', onToggle);
      dismiss.removeEventListener('click', onDismiss);
      root.remove();
    }
  };
}
