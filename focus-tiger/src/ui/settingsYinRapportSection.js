/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Settings · 「Yin 与我的默契」 unified section (mounted in the Privacy sheet,
 * the settings surface reached from ? → Privacy and the Preferences openers).
 *
 * Gathers in one place:
 * - companion tone (quiet / default / warm) via yinRapportSettingsModel;
 * - 「最近少打扰我」 quiet-lately switch, written back to the local
 *   yinAdaptationStore record (focus-tiger.yin-adaptation.v1) by pausing every
 *   invite kind for the store's own 7-day pause window; turning it off clears
 *   those pauses ("restore");
 * - a plain local-only summary (adaptation on/off, remembered Yin memories count);
 * - the embedded 「阿寅眼中的我」 transparency card (YinTransparencyCardUI),
 *   mounted with hideCompanionToneControls so its duplicate 「Companion tone」
 *   group is omitted and the panel shows that control exactly once.
 *
 * Strictly local: no network, no cloud. The cloud YPE L2 toggle stays hidden
 * (#2615) and the local Backup & restore entry is untouched (#2615 / pack 3B).
 * Copy lives in the already-registered slice locales/slices/growth-state.json.
 */

import slice from '../locales/slices/growth-state.json' with { type: 'json' };
import {
  readYinRapportSettingsSnapshot,
  readYinRapportSettingsSnapshotAsync,
  setYinRapportCompanionStyle,
  YIN_RAPPORT_COMPANION_STYLES
} from '../core/yinRapportSettingsModel.js';
import {
  YIN_ADAPTATION_STORAGE_KEY,
  YIN_ADAPTATION_PAUSE_MS,
  YIN_ADAPTATION_RULE_IDS,
  normalizeYinAdaptationState
} from '../core/yinAdaptationStore.js';
import { createYinTransparencyCardUI } from './YinTransparencyCardUI.js';

export const SETTINGS_YIN_RAPPORT_SECTION_TESTID = 'settings-yin-rapport-section';
export const SETTINGS_YIN_RAPPORT_QUIET_TESTID = 'settings-yin-rapport-quiet-lately';

/** Invite kinds whose pause is honoured by the invite gates in main.js. */
export const YIN_RAPPORT_QUIET_INVITE_KINDS = Object.freeze([
  'away',
  'extend',
  'long-sit',
  'work-end',
  'desk-start',
  'next-practice'
]);

const STYLE_LABEL_KEYS = Object.freeze({
  quiet: 'YIN_TRANSPARENCY_STYLE_QUIET',
  default: 'YIN_TRANSPARENCY_STYLE_DEFAULT',
  warm: 'YIN_TRANSPARENCY_STYLE_WARM'
});

const STYLE_ID = 'settings-yin-rapport-section-styles-v1';
const CSS = `
.settings-yin-rapport-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 14px 0 12px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid rgba(112, 92, 68, 0.18);
  background: rgba(255, 252, 245, 0.62);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  color: #3a2f24;
  font-size: 13px;
  line-height: 1.5;
  box-sizing: border-box;
  max-width: 100%;
  overflow-wrap: anywhere;
}
.settings-yin-rapport-section__title {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
}
.settings-yin-rapport-section__lead,
.settings-yin-rapport-section__hint,
.settings-yin-rapport-section__summary,
.settings-yin-rapport-section__note {
  margin: 0;
  font-size: 12px;
  color: rgba(58, 47, 36, 0.78);
}
.settings-yin-rapport-section__label {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 600;
  color: rgba(58, 47, 36, 0.86);
}
.settings-yin-rapport-section__styles {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.settings-yin-rapport-section__pill {
  appearance: none;
  border: 1px solid rgba(112, 92, 68, 0.28);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.62);
  color: #3a2f24;
  font: inherit;
  font-size: 12px;
  padding: 4px 12px;
  cursor: pointer;
}
.settings-yin-rapport-section__pill[aria-pressed="true"] {
  background: rgba(140, 107, 69, 0.18);
  border-color: rgba(140, 107, 69, 0.55);
  font-weight: 600;
}
.settings-yin-rapport-section__quiet {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  cursor: pointer;
}
.settings-yin-rapport-section__quiet-check {
  margin: 3px 0 0;
  flex: 0 0 auto;
  accent-color: #8c6b45;
}
.settings-yin-rapport-section__quiet-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.settings-yin-rapport-section__quiet-label {
  font-weight: 600;
}
.settings-yin-rapport-section__status {
  margin: 0;
  min-height: 1em;
  font-size: 11.5px;
  color: rgba(58, 47, 36, 0.72);
}
.settings-yin-rapport-section__card {
  min-width: 0;
}
`;

export function normalizeSettingsYinRapportLocale(locale) {
  const raw = typeof locale === 'string' ? locale.toLowerCase() : '';
  if (raw.startsWith('zh')) return 'zh';
  if (raw.startsWith('ja')) return 'ja';
  return 'en';
}

export function settingsYinRapportCopy(locale, key, vars) {
  const loc = normalizeSettingsYinRapportLocale(locale);
  const table = slice[loc] || slice.en;
  let text = table[key] ?? slice.en[key] ?? '';
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage ?? null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readAdaptation(storage) {
  if (!storage || typeof storage.getItem !== 'function') return normalizeYinAdaptationState(null);
  try {
    const raw = storage.getItem(YIN_ADAPTATION_STORAGE_KEY);
    return normalizeYinAdaptationState(typeof raw === 'string' && raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeYinAdaptationState(null);
  }
}

function writeAdaptation(storage, state) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    const raw = JSON.stringify(state);
    storage.setItem(YIN_ADAPTATION_STORAGE_KEY, raw);
    return storage.getItem(YIN_ADAPTATION_STORAGE_KEY) === raw;
  } catch {
    return false;
  }
}

function bucketPaused(state, kind, now) {
  const bucket = state.kindState[kind];
  return Boolean(bucket) && Number(bucket.pausedUntil) > now;
}

/**
 * 「最近少打扰我」 is on when local adaptation is enabled, the invite-pause
 * rule is not suspended, and every invite kind is paused right now.
 */
export function readYinRapportQuietLately(storage, now = Date.now()) {
  const store = resolveStorage(storage);
  const state = readAdaptation(store);
  if (state.enabled === false) return false;
  if (state.suspendedRules[YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE] === true) return false;
  const ts = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  return YIN_RAPPORT_QUIET_INVITE_KINDS.every((kind) => bucketPaused(state, kind, ts));
}

/**
 * Turn 「最近少打扰我」 on (pause all invite kinds for 7 days) or off (restore:
 * clear those pauses). Writes the same local yinAdaptationStore record.
 * @returns {{ ok: boolean, quiet: boolean }}
 */
export function setYinRapportQuietLately(on, storage, now = Date.now()) {
  const store = resolveStorage(storage);
  const ts = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const state = readAdaptation(store);
  if (on === true) {
    state.enabled = true;
    delete state.suspendedRules[YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE];
    for (const kind of YIN_RAPPORT_QUIET_INVITE_KINDS) {
      const bucket = state.kindState[kind] || {
        consecutiveDismissed: 0,
        consecutiveIgnored: 0,
        pausedUntil: 0
      };
      bucket.pausedUntil = Math.max(Number(bucket.pausedUntil) || 0, ts + YIN_ADAPTATION_PAUSE_MS);
      bucket.consecutiveDismissed = 0;
      bucket.consecutiveIgnored = 0;
      state.kindState[kind] = bucket;
    }
  } else {
    for (const kind of YIN_RAPPORT_QUIET_INVITE_KINDS) {
      const bucket = state.kindState[kind];
      if (bucket) bucket.pausedUntil = 0;
    }
  }
  const ok = writeAdaptation(store, state);
  return { ok, quiet: readYinRapportQuietLately(store, ts) };
}

function ensureStyles(doc) {
  if (!doc || !doc.head || typeof doc.getElementById !== 'function') return;
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

/**
 * @param {{
 *   container?: HTMLElement | null,
 *   before?: Node | null,
 *   doc?: Document,
 *   storage?: Storage | null,
 *   sessionStorage?: Storage | null,
 *   locale?: string,
 *   now?: () => number,
 *   onChange?: (event: { type: string }) => void
 * }} [opts]
 */
export function createSettingsYinRapportSection(opts = {}) {
  const container = opts.container ?? null;
  const doc =
    opts.doc ||
    (container && container.ownerDocument) ||
    (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('settingsYinRapportSection requires a document');
  const storageOpt = 'storage' in opts ? { storage: opts.storage } : {};
  const nowFn = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const onChange = typeof opts.onChange === 'function' ? opts.onChange : null;
  let locale = normalizeSettingsYinRapportLocale(opts.locale ?? 'en');
  let destroyed = false;
  let statusKey = null;
  let memoryCount = null;
  /** @type {{ el: any, type: string, fn: () => void }[]} */
  const listeners = [];

  ensureStyles(doc);

  const make = (tag, className, testId) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (testId) node.setAttribute('data-testid', testId);
    return node;
  };
  const on = (el, type, fn) => {
    el.addEventListener(type, fn);
    listeners.push({ el, type, fn });
  };

  const root = make('section', 'settings-yin-rapport-section', SETTINGS_YIN_RAPPORT_SECTION_TESTID);
  root.setAttribute('aria-labelledby', 'settings-yin-rapport-title');

  const title = make('h3', 'settings-yin-rapport-section__title', 'settings-yin-rapport-title');
  title.id = 'settings-yin-rapport-title';
  const lead = make('p', 'settings-yin-rapport-section__lead', 'settings-yin-rapport-lead');

  const styleBlock = make('div', 'settings-yin-rapport-section__style');
  const styleLabel = make('p', 'settings-yin-rapport-section__label', 'settings-yin-rapport-style-label');
  styleLabel.id = 'settings-yin-rapport-style-label';
  const styles = make('div', 'settings-yin-rapport-section__styles');
  styles.setAttribute('role', 'group');
  styles.setAttribute('aria-labelledby', styleLabel.id);
  const styleButtons = YIN_RAPPORT_COMPANION_STYLES.map((style) => {
    const btn = make('button', 'settings-yin-rapport-section__pill', `settings-yin-rapport-style-${style}`);
    btn.setAttribute('type', 'button');
    btn.dataset.style = style;
    on(btn, 'click', () => {
      if (destroyed) return;
      const result = setYinRapportCompanionStyle(style, ...storageArgs());
      statusKey = result.ok ? 'SETTINGS_YIN_RAPPORT_STATUS_STYLE' : null;
      safeCard('refresh');
      render();
      notify('companion-style');
    });
    styles.appendChild(btn);
    return btn;
  });
  styleBlock.append(styleLabel, styles);

  const quietLabel = make('label', 'settings-yin-rapport-section__quiet');
  const quietCheck = make('input', 'settings-yin-rapport-section__quiet-check', SETTINGS_YIN_RAPPORT_QUIET_TESTID);
  quietCheck.setAttribute('type', 'checkbox');
  quietCheck.setAttribute('role', 'switch');
  const quietText = make('span', 'settings-yin-rapport-section__quiet-text');
  const quietName = make('span', 'settings-yin-rapport-section__quiet-label', 'settings-yin-rapport-quiet-label');
  const quietHint = make('span', 'settings-yin-rapport-section__hint', 'settings-yin-rapport-quiet-hint');
  quietText.append(quietName, quietHint);
  quietLabel.append(quietCheck, quietText);
  on(quietCheck, 'change', () => {
    if (destroyed) return;
    const want = quietCheck.checked === true;
    const result = setYinRapportQuietLately(
      want,
      'storage' in storageOpt ? storageOpt.storage : undefined,
      nowFn()
    );
    statusKey = !result.ok
      ? null
      : result.quiet
        ? 'SETTINGS_YIN_RAPPORT_STATUS_QUIET_ON'
        : 'SETTINGS_YIN_RAPPORT_STATUS_QUIET_OFF';
    safeCard('refresh');
    render();
    notify('quiet-lately');
  });

  const summary = make('p', 'settings-yin-rapport-section__summary', 'settings-yin-rapport-summary');
  const status = make('p', 'settings-yin-rapport-section__status', 'settings-yin-rapport-status');
  status.setAttribute('role', 'status');
  const cardHost = make('div', 'settings-yin-rapport-section__card', 'settings-yin-rapport-card-host');
  const note = make('p', 'settings-yin-rapport-section__note', 'settings-yin-rapport-note');

  root.append(title, lead, styleBlock, quietLabel, summary, status, cardHost, note);

  /** Embedded card calls are isolated: a host DOM stub or card error never breaks Settings. */
  function safeCard(method, arg) {
    if (!card || typeof card[method] !== 'function') return;
    try {
      card[method](arg);
    } catch {
      /* ignore */
    }
  }

  function storageArgs() {
    return 'storage' in storageOpt ? [storageOpt.storage] : [];
  }

  function notify(type) {
    if (!onChange) return;
    try {
      onChange({ type });
    } catch {
      /* host errors never break the section */
    }
  }

  // The section already renders the 「Companion tone」 group above, so the
  // embedded card omits its own copy: the Privacy panel shows it exactly once.
  const cardOpts = { container: cardHost, locale, doc, hideCompanionToneControls: true };
  if ('storage' in opts) cardOpts.storage = opts.storage;
  if ('sessionStorage' in opts) cardOpts.sessionStorage = opts.sessionStorage;
  cardOpts.onChange = () => {
    if (destroyed) return;
    render();
  };
  /** @type {ReturnType<typeof createYinTransparencyCardUI> | null} */
  let card = null;
  try {
    card = createYinTransparencyCardUI(cardOpts);
  } catch {
    card = null;
  }

  if (container) {
    const before = opts.before ?? null;
    if (before && before.parentNode === container && typeof container.insertBefore === 'function') {
      container.insertBefore(root, before);
    } else {
      container.appendChild(root);
    }
  }

  function render() {
    if (destroyed) return;
    const snapshot = readYinRapportSettingsSnapshot({
      ...storageOpt,
      now: nowFn()
    });
    title.textContent = settingsYinRapportCopy(locale, 'SETTINGS_YIN_RAPPORT_TITLE');
    lead.textContent = settingsYinRapportCopy(locale, 'SETTINGS_YIN_RAPPORT_LEAD');
    styleLabel.textContent = settingsYinRapportCopy(locale, 'YIN_TRANSPARENCY_STYLE_LABEL');
    for (const btn of styleButtons) {
      const style = btn.dataset.style;
      btn.textContent = settingsYinRapportCopy(locale, STYLE_LABEL_KEYS[style] || STYLE_LABEL_KEYS.default);
      btn.setAttribute('aria-pressed', snapshot.companionStyle.value === style ? 'true' : 'false');
    }
    const quiet = readYinRapportQuietLately(
      'storage' in storageOpt ? storageOpt.storage : undefined,
      nowFn()
    );
    quietCheck.checked = quiet;
    quietCheck.setAttribute('aria-checked', quiet ? 'true' : 'false');
    quietName.textContent = settingsYinRapportCopy(locale, 'SETTINGS_YIN_RAPPORT_QUIET_LABEL');
    quietHint.textContent = settingsYinRapportCopy(locale, 'SETTINGS_YIN_RAPPORT_QUIET_HINT');
    const adaptationLine = settingsYinRapportCopy(
      locale,
      snapshot.adaptivePreferences.enabled
        ? 'SETTINGS_YIN_RAPPORT_ADAPTATION_ON'
        : 'SETTINGS_YIN_RAPPORT_ADAPTATION_OFF'
    );
    const memoryLine =
      memoryCount == null
        ? ''
        : ' ' + settingsYinRapportCopy(locale, 'SETTINGS_YIN_RAPPORT_MEMORY_COUNT', { count: memoryCount });
    summary.textContent = adaptationLine + memoryLine;
    status.textContent = statusKey ? settingsYinRapportCopy(locale, statusKey) : '';
    note.textContent = settingsYinRapportCopy(locale, 'SETTINGS_YIN_RAPPORT_LOCAL_NOTE');
  }

  function refreshMemory() {
    readYinRapportSettingsSnapshotAsync({ ...storageOpt, now: nowFn() })
      .then((snap) => {
        if (destroyed) return;
        memoryCount = snap.localMemory?.available ? snap.localMemory.activeCount : null;
        render();
      })
      .catch(() => {});
  }

  render();

  return {
    element: root,
    render,
    refresh() {
      statusKey = null;
      safeCard('refresh');
      render();
      refreshMemory();
    },
    setLocale(next) {
      locale = normalizeSettingsYinRapportLocale(next);
      safeCard('setLocale', locale);
      render();
    },
    getLocale() {
      return locale;
    },
    getCard() {
      return card;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const { el, type, fn } of listeners) {
        try {
          el.removeEventListener(type, fn);
        } catch {
          /* ignore */
        }
      }
      listeners.length = 0;
      safeCard('destroy');
      card = null;
      try {
        if (root.parentNode && typeof root.parentNode.removeChild === 'function') {
          root.parentNode.removeChild(root);
        } else if (typeof root.remove === 'function') {
          root.remove();
        }
      } catch {
        /* host DOM stub without removeChild: the sheet itself is removed on dispose */
      }
    }
  };
}
