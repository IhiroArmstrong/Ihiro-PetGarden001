/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Settings · 「Apple Shortcuts & Workflows」 guide card (mounted in the
 * Preferences / Privacy sheet).
 *
 * - Lists the 6 canonical `samatia://practice?...` links with one-click copy
 *   (Clipboard API + textarea execCommand fallback) and gentle copied feedback.
 * - Shows two 2-step workflow ideas (Morning Routine & End of Work) and notes
 *   compatibility with Raycast, Alfred, and BetterTouchTool.
 * - Uses shared panel button tokens from `./buttonStyles.js` (no dark brown /
 *   cold black / cold mint button backgrounds).
 * - Copy lives in `locales/slices/apple-shortcuts-workflows.json`.
 */

import slice from '../locales/slices/apple-shortcuts-workflows.json' with { type: 'json' };
import { APPLE_SHORTCUTS_DEEP_LINKS } from '../core/practiceDeepLinkParse.js';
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

export const APPLE_SHORTCUTS_CARD_TESTID = 'settings-apple-shortcuts-card';
export const APPLE_SHORTCUTS_COPY_BTN_TESTID_PREFIX = 'apple-shortcuts-copy-';

const STYLE_ID = 'apple-shortcuts-card-styles-v1';
const COPIED_RESET_MS = 1800;

const CSS = `
.apple-shortcuts-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 12px 0;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid rgba(112, 92, 68, 0.18);
  background: rgba(255, 252, 245, 0.62);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  color: #3a2f24;
  font-size: 13px;
  line-height: 1.5;
}
.apple-shortcuts-card__title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: #3a2f24;
}
.apple-shortcuts-card__intro {
  margin: 0;
  font-size: 12px;
  color: rgba(58, 47, 36, 0.78);
}
.apple-shortcuts-card__subhead {
  margin: 2px 0 0;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: rgba(58, 47, 36, 0.74);
}
.apple-shortcuts-card__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.apple-shortcuts-card__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 9px;
  border-radius: 10px;
  border: 1px solid rgba(139, 115, 85, 0.16);
  background: rgba(255, 253, 248, 0.64);
}
.apple-shortcuts-card__row-meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
}
.apple-shortcuts-card__row-label {
  font-size: 12.5px;
  font-weight: 500;
  color: #3a2f24;
}
.apple-shortcuts-card__row-url {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  color: rgba(58, 47, 36, 0.7);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.apple-shortcuts-card__copy-btn {
  flex: 0 0 auto;
  min-width: 68px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}
.apple-shortcuts-card__copy-btn:hover {
  background: ${SECONDARY_BTN_BG_HOVER};
}
.apple-shortcuts-card__copy-btn[data-copied="true"] {
  border-color: ${PRIMARY_BTN_BORDER};
  background: ${PRIMARY_BTN_BG};
  color: ${PRIMARY_BTN_TEXT};
}
.apple-shortcuts-card__copy-btn[data-copied="true"]:hover {
  background: ${PRIMARY_BTN_BG_HOVER};
}
.apple-shortcuts-card__examples {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 8px;
}
.apple-shortcuts-card__example {
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(139, 115, 85, 0.14);
  background: rgba(255, 253, 248, 0.56);
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.apple-shortcuts-card__example-title {
  font-size: 12px;
  font-weight: 600;
  color: #3a2f24;
}
.apple-shortcuts-card__example-step {
  margin: 0;
  font-size: 11.5px;
  color: rgba(58, 47, 36, 0.78);
  word-break: break-word;
}
.apple-shortcuts-card__compat {
  margin: 0;
  font-size: 11.5px;
  color: rgba(58, 47, 36, 0.68);
}
`;

/**
 * @param {string} locale
 * @returns {'en' | 'ja' | 'zh'}
 */
function normalizeLocale(locale) {
  const lower = String(locale || 'en').toLowerCase();
  if (lower.startsWith('ja')) return 'ja';
  if (lower.startsWith('zh')) return 'zh';
  return 'en';
}

/**
 * @param {'en' | 'ja' | 'zh'} locale
 * @param {string} key
 * @param {Record<string, string>} [vars]
 * @returns {string}
 */
function copyFor(locale, key, vars) {
  const pack = slice[locale] || slice.en;
  let text = pack[key] ?? slice.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll(`{${k}}`, v);
    }
  }
  return text;
}

/**
 * Copy text using Clipboard API with a quiet textarea execCommand fallback.
 *
 * @param {string} text
 * @param {Document} doc
 * @param {Navigator | undefined} nav
 * @returns {Promise<boolean>}
 */
export async function copyDeepLinkText(text, doc, nav) {
  const clipboard = nav?.clipboard;
  if (clipboard && typeof clipboard.writeText === 'function') {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback.
    }
  }
  if (!doc || typeof doc.createElement !== 'function') return false;
  try {
    const area = doc.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    area.style.pointerEvents = 'none';
    const host = doc.body || doc.documentElement;
    if (!host) return false;
    host.appendChild(area);
    area.select?.();
    const ok = typeof doc.execCommand === 'function' ? doc.execCommand('copy') : false;
    area.remove?.();
    return Boolean(ok);
  } catch {
    return false;
  }
}

/**
 * @param {Document} doc
 */
function ensureStyles(doc) {
  if (!doc?.head || doc.getElementById?.(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

/**
 * Create and mount the 「Apple Shortcuts & Workflows」 guide card.
 *
 * @param {object} opts
 * @param {HTMLElement} opts.container
 * @param {Node | null} [opts.before]
 * @param {string} [opts.locale]
 * @param {Document} [opts.doc]
 * @param {Navigator} [opts.nav]
 * @param {(text: string) => Promise<boolean> | boolean} [opts.copyText]
 * @param {number} [opts.copiedResetMs]
 */
export function createAppleShortcutsCardUI({
  container,
  before = null,
  locale = 'en',
  doc = container?.ownerDocument ?? globalThis.document,
  nav = globalThis.navigator,
  copyText = null,
  copiedResetMs = COPIED_RESET_MS
} = {}) {
  if (!doc) throw new Error('AppleShortcutsCardUI requires a document');
  ensureStyles(doc);

  let currentLocale = normalizeLocale(locale);
  /** @type {Map<string, ReturnType<typeof setTimeout>>} */
  const resetTimers = new Map();
  /** @type {Set<string>} */
  const copiedIds = new Set();

  const root = doc.createElement('section');
  root.className = 'apple-shortcuts-card';
  root.dataset.testid = APPLE_SHORTCUTS_CARD_TESTID;

  const titleEl = doc.createElement('h4');
  titleEl.className = 'apple-shortcuts-card__title';

  const introEl = doc.createElement('p');
  introEl.className = 'apple-shortcuts-card__intro';

  const linksHeadingEl = doc.createElement('div');
  linksHeadingEl.className = 'apple-shortcuts-card__subhead';

  const listEl = doc.createElement('ul');
  listEl.className = 'apple-shortcuts-card__list';

  /** @type {Array<{ item: (typeof APPLE_SHORTCUTS_DEEP_LINKS)[number], labelEl: HTMLElement, btnEl: HTMLButtonElement }>} */
  const rows = [];

  for (const item of APPLE_SHORTCUTS_DEEP_LINKS) {
    const li = doc.createElement('li');
    li.className = 'apple-shortcuts-card__row';

    const meta = doc.createElement('div');
    meta.className = 'apple-shortcuts-card__row-meta';

    const labelEl = doc.createElement('span');
    labelEl.className = 'apple-shortcuts-card__row-label';

    const urlEl = doc.createElement('code');
    urlEl.className = 'apple-shortcuts-card__row-url';
    urlEl.textContent = item.url;

    meta.append(labelEl, urlEl);

    const btnEl = doc.createElement('button');
    btnEl.type = 'button';
    btnEl.className = 'apple-shortcuts-card__copy-btn';
    btnEl.dataset.testid = `${APPLE_SHORTCUTS_COPY_BTN_TESTID_PREFIX}${item.id}`;
    btnEl.dataset.url = item.url;
    btnEl.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      const ok = copyText
        ? Boolean(await copyText(item.url))
        : await copyDeepLinkText(item.url, doc, nav);
      if (!ok) return;
      copiedIds.add(item.id);
      const prevTimer = resetTimers.get(item.id);
      if (prevTimer != null) clearTimeout(prevTimer);
      renderCopy();
      const timer = setTimeout(() => {
        copiedIds.delete(item.id);
        resetTimers.delete(item.id);
        renderCopy();
      }, copiedResetMs);
      resetTimers.set(item.id, timer);
    });

    li.append(meta, btnEl);
    listEl.appendChild(li);
    rows.push({ item, labelEl, btnEl });
  }

  const examplesHeadingEl = doc.createElement('div');
  examplesHeadingEl.className = 'apple-shortcuts-card__subhead';

  const examplesWrap = doc.createElement('div');
  examplesWrap.className = 'apple-shortcuts-card__examples';

  const morningCard = doc.createElement('div');
  morningCard.className = 'apple-shortcuts-card__example';
  const morningTitle = doc.createElement('div');
  morningTitle.className = 'apple-shortcuts-card__example-title';
  const morningStep1 = doc.createElement('p');
  morningStep1.className = 'apple-shortcuts-card__example-step';
  const morningStep2 = doc.createElement('p');
  morningStep2.className = 'apple-shortcuts-card__example-step';
  morningCard.append(morningTitle, morningStep1, morningStep2);

  const endWorkCard = doc.createElement('div');
  endWorkCard.className = 'apple-shortcuts-card__example';
  const endWorkTitle = doc.createElement('div');
  endWorkTitle.className = 'apple-shortcuts-card__example-title';
  const endWorkStep1 = doc.createElement('p');
  endWorkStep1.className = 'apple-shortcuts-card__example-step';
  const endWorkStep2 = doc.createElement('p');
  endWorkStep2.className = 'apple-shortcuts-card__example-step';
  endWorkCard.append(endWorkTitle, endWorkStep1, endWorkStep2);

  examplesWrap.append(morningCard, endWorkCard);

  const compatEl = doc.createElement('p');
  compatEl.className = 'apple-shortcuts-card__compat';

  root.append(
    titleEl,
    introEl,
    linksHeadingEl,
    listEl,
    examplesHeadingEl,
    examplesWrap,
    compatEl
  );

  function renderCopy() {
    titleEl.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_CARD_TITLE');
    introEl.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_CARD_INTRO');
    linksHeadingEl.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_LINKS_HEADING');
    for (const { item, labelEl, btnEl } of rows) {
      const actionLabel = copyFor(currentLocale, item.labelKey);
      labelEl.textContent = actionLabel;
      const isCopied = copiedIds.has(item.id);
      btnEl.dataset.copied = isCopied ? 'true' : 'false';
      btnEl.textContent = copyFor(
        currentLocale,
        isCopied ? 'APPLE_SHORTCUTS_COPIED_BTN' : 'APPLE_SHORTCUTS_COPY_BTN'
      );
      btnEl.setAttribute(
        'aria-label',
        copyFor(currentLocale, 'APPLE_SHORTCUTS_COPY_ARIA', { action: actionLabel })
      );
    }
    examplesHeadingEl.textContent = copyFor(
      currentLocale,
      'APPLE_SHORTCUTS_EXAMPLES_HEADING'
    );
    morningTitle.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_EX_MORNING_TITLE');
    morningStep1.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_EX_MORNING_STEP1');
    morningStep2.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_EX_MORNING_STEP2');
    endWorkTitle.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_EX_END_WORK_TITLE');
    endWorkStep1.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_EX_END_WORK_STEP1');
    endWorkStep2.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_EX_END_WORK_STEP2');
    compatEl.textContent = copyFor(currentLocale, 'APPLE_SHORTCUTS_COMPAT_NOTE');
  }

  renderCopy();

  if (container) {
    if (before && before.parentNode === container) {
      container.insertBefore(root, before);
    } else {
      container.appendChild(root);
    }
  }

  return {
    element: root,
    setLocale(nextLocale) {
      currentLocale = normalizeLocale(nextLocale);
      renderCopy();
    },
    refresh() {
      renderCopy();
    },
    destroy() {
      for (const timer of resetTimers.values()) clearTimeout(timer);
      resetTimers.clear();
      copiedIds.clear();
      root.remove?.();
    }
  };
}
