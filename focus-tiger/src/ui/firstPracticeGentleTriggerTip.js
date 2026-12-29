/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T138-K1: calm single-line tip on the first quiet sit's closing step.
 *
 * - Tells a first-time practitioner that Cmd+Ctrl+Shift+B opens Three Breaths
 *   anytime, and offers a subtle one-click calendar (.ics) export.
 * - Inline strip only: no popup, no modal, no toast, never calls focus().
 * - First-practice detection is read-only over the existing journey log
 *   (`focus-tiger.journey-log.v1`); no new localStorage key is introduced.
 * - Once shown, a sessionStorage flag keeps the tip from appearing again in
 *   the same browser session, including after a page refresh.
 * - The .ics file reuses the existing reminder exporter in
 *   `src/core/icsReminderExport.js` (same `samatia-sit.ics` download).
 *
 * T143: optional menu-bar resident opt-in on the same strip.
 *
 * - Offered only when the desktop login-item bridge (`getLoginItem` /
 *   `setLoginItem` on `window.focusTigerDesktop`) reports supported and not
 *   already on. Web / non-Electron omits it with zero errors.
 * - Never enables the login item on mount: `setLoginItem({ openAtLogin: true })`
 *   runs only after the user clicks the warm-cream secondary opt-in button.
 * - "Not now" hides the offer in memory for this closing view only; no
 *   localStorage write, no nagging.
 */

import { t as defaultT } from '../locales/i18n.js';
import { readJourneyLog } from '../core/journeyLogGate.js';
import { getReminderPreference } from '../core/reminderPreference.js';
import { isDesktopShellRuntime } from '../core/desktopShell.js';
import {
  buildIcsReminderEventUrl,
  buildIcsReminderUid,
  buildReminderIcs,
  downloadTextFile,
  peekIcsReminderSequence
} from '../core/icsReminderExport.js';

export const FIRST_PRACTICE_TIP_HOTKEY_LABEL = 'Cmd+Ctrl+Shift+B';
export const FIRST_PRACTICE_TIP_CLASS = 'first-practice-gentle-tip';
export const FIRST_PRACTICE_TIP_TESTID = 'first-practice-gentle-tip';
export const FIRST_PRACTICE_TIP_ICS_TESTID = 'first-practice-gentle-tip-ics';
export const FIRST_PRACTICE_TIP_STATUS_TESTID = 'first-practice-gentle-tip-status';
export const FIRST_PRACTICE_TIP_STYLE_ID = 'first-practice-gentle-tip-styles';
export const FIRST_PRACTICE_TIP_ICS_FILENAME = 'samatia-sit.ics';
export const FIRST_PRACTICE_TIP_TEXT_KEY = 'T138_K1_FIRST_PRACTICE_HOTKEY_TIP';
export const FIRST_PRACTICE_TIP_ICS_KEY = 'T138_K1_FIRST_PRACTICE_ICS_BUTTON';
export const FIRST_PRACTICE_TIP_SAVED_KEY = 'T138_K1_FIRST_PRACTICE_ICS_SAVED';
/** Used only when the user has not set a reminder time; never written anywhere. */
export const FIRST_PRACTICE_TIP_DEFAULT_REMINDER = Object.freeze({ hour: 9, minute: 0 });

export const FIRST_PRACTICE_MENUBAR_CLASS = 'first-practice-menubar-guide';
export const FIRST_PRACTICE_MENUBAR_TESTID = 'first-practice-menubar-guide';
export const FIRST_PRACTICE_MENUBAR_ENABLE_TESTID = 'first-practice-menubar-guide-enable';
export const FIRST_PRACTICE_MENUBAR_SKIP_TESTID = 'first-practice-menubar-guide-skip';
export const FIRST_PRACTICE_MENUBAR_STATUS_TESTID = 'first-practice-menubar-guide-status';
export const FIRST_PRACTICE_MENUBAR_PROMPT_KEY = 'T143_FIRST_PRACTICE_MENUBAR_PROMPT';
export const FIRST_PRACTICE_MENUBAR_ENABLE_KEY = 'T143_FIRST_PRACTICE_MENUBAR_ENABLE';
export const FIRST_PRACTICE_MENUBAR_SKIP_KEY = 'T143_FIRST_PRACTICE_MENUBAR_NOT_NOW';
export const FIRST_PRACTICE_MENUBAR_ENABLED_KEY = 'T143_FIRST_PRACTICE_MENUBAR_ENABLED';

function toCount(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Session-scoped only. The name avoids the registered local-state key pattern.
 * Stores a single "1" flag.
 */
export const FIRST_PRACTICE_TIP_SESSION_KEY = 'samatia-session:first-practice-tip-shown';

function wasTipShownInSession() {
  try {
    return globalThis.sessionStorage?.getItem(FIRST_PRACTICE_TIP_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markTipShownInSession() {
  try {
    globalThis.sessionStorage?.setItem(FIRST_PRACTICE_TIP_SESSION_KEY, '1');
  } catch {
    /* sessionStorage unavailable: the current tip still renders */
  }
}

/**
 * Read-only count of previously recorded practices from the existing journey
 * log. Missing or throwing storage reads as 0. Never writes.
 * @param {Storage | null | undefined} storage
 * @returns {number}
 */
export function readExistingCompletedPracticeCount(storage) {
  if (!storage) return 0;
  try {
    const state = readJourneyLog(storage);
    return Array.isArray(state?.entries) ? state.entries.length : 0;
  } catch {
    return 0;
  }
}

/**
 * Whether the closing step belongs to the user's first practice.
 *
 * - `priorCompletedCount` (practices finished before this sit): first when <= 0.
 * - `completedCount` (including this sit): first when <= 1.
 * - otherwise the existing journey log is read (read-only); first when empty.
 * - `priorSimpleSitCount` (sits already finished by this overlay instance in
 *   memory) hides the tip on later sits even when nothing was logged.
 *
 * @param {{
 *   priorCompletedCount?: number,
 *   completedCount?: number,
 *   priorSimpleSitCount?: number,
 *   storage?: Storage | null
 * }} [input]
 * @returns {boolean}
 */
export function isFirstPracticeClosing(input = {}) {
  const opts = input && typeof input === 'object' ? input : {};
  const priorSits = toCount(opts.priorSimpleSitCount);
  if (priorSits != null && priorSits >= 1) return false;
  const prior = toCount(opts.priorCompletedCount);
  if (prior != null) return prior <= 0;
  const completed = toCount(opts.completedCount);
  if (completed != null) return completed <= 1;
  const storage = Object.prototype.hasOwnProperty.call(opts, 'storage') ? opts.storage : defaultStorage();
  return readExistingCompletedPracticeCount(storage) === 0;
}

/**
 * Build the existing `samatia-sit.ics` reminder through the shared exporter
 * and download it. Uses the saved reminder time when present, otherwise a
 * gentle 09:00 default that is not persisted. Reads the ICS sequence without
 * bumping it, so no storage write happens.
 * @param {{ document?: Document, storage?: Storage | null, translate?: (key: string) => string, now?: Date, download?: typeof downloadTextFile }} [options]
 * @returns {boolean} true when the download was triggered
 */
export function exportFirstPracticeSitIcs(options = {}) {
  try {
    const doc = options.document ?? (typeof document !== 'undefined' ? document : null);
    const storage = Object.prototype.hasOwnProperty.call(options, 'storage') ? options.storage : defaultStorage();
    const translate = typeof options.translate === 'function' ? options.translate : defaultT;
    let preference = null;
    try {
      preference = getReminderPreference({ storage });
    } catch {
      preference = null;
    }
    if (!preference) preference = { ...FIRST_PRACTICE_TIP_DEFAULT_REMINDER };
    let isDesktop = false;
    try {
      isDesktop = isDesktopShellRuntime();
    } catch {
      isDesktop = false;
    }
    let origin = '';
    let host = '';
    try {
      origin = globalThis.location?.origin || '';
      host = globalThis.location?.host || '';
    } catch {
      /* ignore */
    }
    const body = buildReminderIcs({
      preference,
      repeat: 'daily',
      includeAlarm: false,
      summary: translate('ICS_REMINDER_SUMMARY'),
      description: translate('ICS_REMINDER_DESCRIPTION'),
      eventUrl: buildIcsReminderEventUrl({ isDesktop, origin }),
      uid: buildIcsReminderUid(isDesktop ? 'app' : host, isDesktop),
      sequence: peekIcsReminderSequence({ storage })
    });
    const download = typeof options.download === 'function' ? options.download : downloadTextFile;
    download({ filename: FIRST_PRACTICE_TIP_ICS_FILENAME, body, document: doc });
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolve the desktop login-item bridge. Injectable `getLoginItem` /
 * `setLoginItem` win (unit tests); otherwise `window.focusTigerDesktop`.
 * Returns null when either method is missing (Web / non-Electron).
 * @param {{ getLoginItem?: Function, setLoginItem?: Function, desktopBridge?: object }} [options]
 * @returns {{ getLoginItem: () => unknown, setLoginItem: (payload: { openAtLogin: boolean }) => unknown } | null}
 */
export function resolveLoginItemBridge(options = {}) {
  try {
    if (typeof options.getLoginItem === 'function' && typeof options.setLoginItem === 'function') {
      return { getLoginItem: options.getLoginItem, setLoginItem: options.setLoginItem };
    }
    const bridge =
      options.desktopBridge ??
      (typeof globalThis !== 'undefined' ? globalThis.focusTigerDesktop : null);
    if (bridge && typeof bridge.getLoginItem === 'function' && typeof bridge.setLoginItem === 'function') {
      return {
        getLoginItem: () => bridge.getLoginItem(),
        setLoginItem: (payload) => bridge.setLoginItem(payload)
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function firstPracticeGentleTriggerTipCss() {
  return `
      .${FIRST_PRACTICE_TIP_CLASS} {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 6px 12px;
        margin: 22px auto 0;
        max-width: 440px;
        font-size: 13px;
        line-height: 1.6;
        color: rgba(92, 70, 48, 0.74);
      }
      .${FIRST_PRACTICE_TIP_CLASS}[hidden] {
        display: none !important;
      }
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-gentle-tip-text {
        margin: 0;
      }
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-gentle-tip-ics,
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-menubar-guide-enable,
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-menubar-guide-skip {
        border-radius: 999px;
        border: 1px solid rgba(139, 115, 85, 0.24);
        background: rgba(255, 252, 245, 0.62);
        color: #2c1f14;
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        padding: 5px 12px;
        font: inherit;
        font-size: 12.5px;
        cursor: pointer;
        white-space: nowrap;
      }
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-menubar-guide-skip {
        border-color: transparent;
        background: transparent;
        color: rgba(92, 70, 48, 0.7);
        padding: 5px 8px;
      }
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-gentle-tip-ics:hover,
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-menubar-guide-enable:hover {
        background: rgba(255, 252, 245, 0.82);
      }
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-gentle-tip-status,
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-menubar-guide-status {
        font-size: 12.5px;
        color: rgba(92, 70, 48, 0.7);
      }
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-gentle-tip-status:empty,
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-menubar-guide-status:empty {
        display: none;
      }
      .${FIRST_PRACTICE_TIP_CLASS} .${FIRST_PRACTICE_MENUBAR_CLASS} {
        flex: 1 0 100%;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 6px 10px;
        margin: 4px 0 0;
      }
      .${FIRST_PRACTICE_TIP_CLASS} .${FIRST_PRACTICE_MENUBAR_CLASS}[hidden] {
        display: none !important;
      }
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-menubar-guide-text {
        margin: 0;
      }
      .${FIRST_PRACTICE_TIP_CLASS}:lang(ja),
      :lang(ja) .${FIRST_PRACTICE_TIP_CLASS} {
        word-break: auto-phrase;
        line-break: strict;
        overflow-wrap: anywhere;
      }
  `;
}

function ensureTipStyles(doc) {
  try {
    if (doc.getElementById?.(FIRST_PRACTICE_TIP_STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = FIRST_PRACTICE_TIP_STYLE_ID;
    style.textContent = firstPracticeGentleTriggerTipCss();
    (doc.head ?? doc.body)?.appendChild(style);
  } catch {
    /* styles are cosmetic */
  }
}

/**
 * Build the inline tip element, or null when this is not the first practice.
 * The caller mounts it; this never moves focus.
 *
 * @param {{
 *   doc?: Document,
 *   t?: (key: string) => string,
 *   locale?: string,
 *   isFirstPractice?: boolean,
 *   onExportIcs?: () => unknown,
 *   hotkeyLabel?: string,
 *   storage?: Storage | null,
 *   getLoginItem?: () => unknown,
 *   setLoginItem?: (payload: { openAtLogin: boolean }) => unknown,
 *   desktopBridge?: object
 * }} [options]
 * @returns {{ element: HTMLElement, update: (opts?: { locale?: string }) => void, setVisible: (visible: boolean) => void, destroy: () => void, menubarReady?: Promise<void> } | null}
 */
export function createFirstPracticeGentleTriggerTip(options = {}) {
  if (!options || options.isFirstPractice !== true) return null;
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;
  if (wasTipShownInSession()) return null;
  const translate = typeof options.t === 'function' ? options.t : defaultT;
  const hotkeyLabel = options.hotkeyLabel || FIRST_PRACTICE_TIP_HOTKEY_LABEL;
  ensureTipStyles(doc);

  const root = doc.createElement('div');
  root.className = FIRST_PRACTICE_TIP_CLASS;
  root.setAttribute('data-testid', FIRST_PRACTICE_TIP_TESTID);
  root.setAttribute('role', 'note');
  const text = doc.createElement('p');
  text.className = 'first-practice-gentle-tip-text';
  const button = doc.createElement('button');
  button.className = 'first-practice-gentle-tip-ics';
  button.setAttribute('type', 'button');
  button.setAttribute('data-testid', FIRST_PRACTICE_TIP_ICS_TESTID);
  const status = doc.createElement('span');
  status.className = 'first-practice-gentle-tip-status';
  status.setAttribute('data-testid', FIRST_PRACTICE_TIP_STATUS_TESTID);
  status.setAttribute('aria-live', 'polite');
  root.append(text, button, status);

  // T143: optional menu-bar resident opt-in. Starts hidden; revealed only
  // after the bridge confirms it is supported and currently off.
  const guide = doc.createElement('div');
  guide.className = FIRST_PRACTICE_MENUBAR_CLASS;
  guide.setAttribute('data-testid', FIRST_PRACTICE_MENUBAR_TESTID);
  guide.hidden = true;
  const guideText = doc.createElement('p');
  guideText.className = 'first-practice-menubar-guide-text';
  const enableBtn = doc.createElement('button');
  enableBtn.className = 'first-practice-menubar-guide-enable';
  enableBtn.setAttribute('type', 'button');
  enableBtn.setAttribute('data-testid', FIRST_PRACTICE_MENUBAR_ENABLE_TESTID);
  const skipBtn = doc.createElement('button');
  skipBtn.className = 'first-practice-menubar-guide-skip';
  skipBtn.setAttribute('type', 'button');
  skipBtn.setAttribute('data-testid', FIRST_PRACTICE_MENUBAR_SKIP_TESTID);
  const guideStatus = doc.createElement('span');
  guideStatus.className = 'first-practice-menubar-guide-status';
  guideStatus.setAttribute('data-testid', FIRST_PRACTICE_MENUBAR_STATUS_TESTID);
  guideStatus.setAttribute('aria-live', 'polite');
  guide.append(guideText, enableBtn, skipBtn, guideStatus);
  root.appendChild(guide);

  let saved = false;
  let locale = options.locale;
  let destroyed = false;
  let skipped = false;
  let enabled = false;
  let offered = false;
  let enabling = false;
  const bridge = resolveLoginItemBridge(options);

  function applyLocale() {
    try {
      if (locale) root.setAttribute('lang', locale);
    } catch {
      /* ignore */
    }
  }

  function renderGuide() {
    const hide = skipped || !offered;
    guide.hidden = hide;
    guideText.textContent = String(translate(FIRST_PRACTICE_MENUBAR_PROMPT_KEY) ?? '');
    enableBtn.textContent = String(translate(FIRST_PRACTICE_MENUBAR_ENABLE_KEY) ?? '');
    skipBtn.textContent = String(translate(FIRST_PRACTICE_MENUBAR_SKIP_KEY) ?? '');
    guideStatus.textContent = enabled ? String(translate(FIRST_PRACTICE_MENUBAR_ENABLED_KEY) ?? '') : '';
    enableBtn.hidden = enabled;
    skipBtn.hidden = enabled;
    guideText.hidden = enabled;
  }

  function update(next = {}) {
    if (next && typeof next.locale === 'string') locale = next.locale;
    applyLocale();
    let tipText = String(translate(FIRST_PRACTICE_TIP_TEXT_KEY) ?? '');
    if (hotkeyLabel !== FIRST_PRACTICE_TIP_HOTKEY_LABEL) {
      tipText = tipText.split(FIRST_PRACTICE_TIP_HOTKEY_LABEL).join(hotkeyLabel);
    }
    text.textContent = tipText;
    button.textContent = String(translate(FIRST_PRACTICE_TIP_ICS_KEY) ?? '');
    status.textContent = saved ? String(translate(FIRST_PRACTICE_TIP_SAVED_KEY) ?? '') : '';
    renderGuide();
  }

  button.addEventListener('click', () => {
    let ok = false;
    try {
      const exporter =
        typeof options.onExportIcs === 'function'
          ? options.onExportIcs
          : () => exportFirstPracticeSitIcs({ document: doc, storage: options.storage, translate });
      ok = exporter() !== false;
    } catch {
      ok = false;
    }
    if (!ok) return;
    saved = true;
    status.textContent = String(translate(FIRST_PRACTICE_TIP_SAVED_KEY) ?? '');
  });

  skipBtn.addEventListener('click', () => {
    skipped = true;
    renderGuide();
  });

  enableBtn.addEventListener('click', () => {
    if (!bridge || skipped || enabled || enabling || !offered) return;
    enabling = true;
    Promise.resolve()
      .then(() => bridge.setLoginItem({ openAtLogin: true }))
      .then((result) => {
        if (destroyed) return;
        const ok =
          result &&
          typeof result === 'object' &&
          result.supported === true &&
          result.openAtLogin === true &&
          result.saved !== false;
        if (ok) {
          enabled = true;
          renderGuide();
        }
      })
      .catch(() => {
        /* stay quiet; the offer remains so the user can try again or skip */
      })
      .finally(() => {
        enabling = false;
      });
  });

  const menubarReady = (async () => {
    if (!bridge) return;
    try {
      const state = await bridge.getLoginItem();
      if (destroyed || skipped) return;
      if (state && state.supported === true && state.openAtLogin !== true) {
        offered = true;
        renderGuide();
      }
    } catch {
      /* unavailable: keep the offer hidden */
    }
  })();

  update();
  // The overlay keeps this instance for the current closing view. Only a new
  // tip (another sit, or a refreshed page) is suppressed by the session flag.
  markTipShownInSession();

  return {
    element: root,
    update,
    menubarReady,
    setVisible(visible) {
      root.hidden = !visible;
    },
    destroy() {
      destroyed = true;
      try {
        root.remove();
      } catch {
        /* ignore */
      }
    }
  };
}
