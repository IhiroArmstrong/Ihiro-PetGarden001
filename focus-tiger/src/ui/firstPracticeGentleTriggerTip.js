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
 * - The .ics file reuses the existing reminder exporter in
 *   `src/core/icsReminderExport.js` (same `samatia-sit.ics` download).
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
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-gentle-tip-ics {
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
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-gentle-tip-ics:hover {
        background: rgba(255, 252, 245, 0.82);
      }
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-gentle-tip-status {
        font-size: 12.5px;
        color: rgba(92, 70, 48, 0.7);
      }
      .${FIRST_PRACTICE_TIP_CLASS} .first-practice-gentle-tip-status:empty {
        display: none;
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
 *   storage?: Storage | null
 * }} [options]
 * @returns {{ element: HTMLElement, update: (opts?: { locale?: string }) => void, setVisible: (visible: boolean) => void, destroy: () => void } | null}
 */
export function createFirstPracticeGentleTriggerTip(options = {}) {
  if (!options || options.isFirstPractice !== true) return null;
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;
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

  let saved = false;
  let locale = options.locale;

  function applyLocale() {
    try {
      if (locale) root.setAttribute('lang', locale);
    } catch {
      /* ignore */
    }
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

  update();

  return {
    element: root,
    update,
    setVisible(visible) {
      root.hidden = !visible;
    },
    destroy() {
      try {
        root.remove();
      } catch {
        /* ignore */
      }
    }
  };
}
