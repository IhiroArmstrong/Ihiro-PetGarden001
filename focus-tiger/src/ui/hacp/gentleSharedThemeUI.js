/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A · Gentle Shared Theme strip inside The Quiet Circle panel.
 * Display only. Optional. Collapsible per ISO week, re-expandable.
 * Bridges to Quiet Practice Notes by scrolling to / focusing that board.
 */

import { getLocale, onLocaleChange } from '../../locales/i18n.js';
import { hacpText, normalizeHacpLocale } from '../../core/hacp/hacpExperiencesCopy.js';
import {
  resolveGentleSharedTheme,
  setGentleSharedThemeCollapsed
} from '../../core/hacp/gentleSharedTheme.js';
import { ensureHacpStyles, findAll, findFirst, h, hasClass, testIdOf } from './hacpDom.js';

export const GENTLE_SHARED_THEME_MARK = 'gentle-shared-theme';

function currentLocale(explicit) {
  if (explicit) return normalizeHacpLocale(explicit);
  try {
    return normalizeHacpLocale(getLocale());
  } catch {
    return 'en';
  }
}

function notesBoard(doc) {
  return findFirst(doc.body || doc, (n) => testIdOf(n) === 'quiet-practice-notes');
}

export function focusQuietPracticeNotes(doc) {
  const board = notesBoard(doc);
  if (!board) return false;
  try {
    board.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  } catch {
    /* ignore */
  }
  try {
    const field = findFirst(board, (n) => n.tagName === 'TEXTAREA' || n.tagName === 'INPUT');
    (field || board).focus?.({ preventScroll: true });
  } catch {
    /* ignore */
  }
  return true;
}

/**
 * @param {any} host
 * @param {{ locale?: unknown, storage?: any, date?: Date }} [opts]
 */
export function renderGentleSharedTheme(host, opts = {}) {
  const doc = host?.ownerDocument || globalThis.document;
  if (!doc || !host) return null;
  ensureHacpStyles(doc);
  for (const n of findAll(host, (x) => x !== host && x?.dataset?.t167K2a === GENTLE_SHARED_THEME_MARK)) {
    n.remove?.() ?? n.parentNode?.removeChild?.(n);
  }
  const locale = currentLocale(opts.locale);
  const tx = (k) => hacpText(k, locale);
  const theme = resolveGentleSharedTheme({ locale, storage: opts.storage, date: opts.date });

  const strip = h(doc, 'section', 't167-k2a-gst', 't167-k2a-gentle-shared-theme');
  strip.dataset.t167K2a = GENTLE_SHARED_THEME_MARK;
  strip.dataset.week = theme.week;
  strip.dataset.themeId = theme.id;
  strip.setAttribute('lang', locale);
  strip.setAttribute('aria-label', tx('T167_K2A_GST_KICKER'));

  const body = h(doc, 'div', 't167-k2a-gst__body', 't167-k2a-gentle-shared-theme-body');
  const kicker = h(doc, 'p', 't167-k2a-kicker');
  kicker.textContent = tx('T167_K2A_GST_KICKER');
  const title = h(doc, 'p', 't167-k2a-gst__title', 't167-k2a-gentle-shared-theme-title');
  title.textContent = theme.title;
  const line = h(doc, 'p', 't167-k2a-gst__line', 't167-k2a-gentle-shared-theme-line');
  line.textContent = theme.line;
  const optional = h(doc, 'p', 't167-k2a-privacy');
  optional.textContent = tx('T167_K2A_GST_OPTIONAL');

  const actions = h(doc, 'div', 't167-k2a-actions');
  const notes = h(doc, 'button', 't167-k2a-btn t167-k2a-btn--secondary', 't167-k2a-gentle-shared-theme-notes');
  notes.type = 'button';
  notes.textContent = tx('T167_K2A_GST_NOTES');
  notes.addEventListener('click', () => {
    focusQuietPracticeNotes(doc);
  });
  const collapse = h(doc, 'button', 't167-k2a-link', 't167-k2a-gentle-shared-theme-collapse');
  collapse.type = 'button';
  collapse.textContent = tx('T167_K2A_GST_COLLAPSE');
  actions.appendChild(notes);
  actions.appendChild(collapse);

  const expand = h(doc, 'button', 't167-k2a-link t167-k2a-gst__expand', 't167-k2a-gentle-shared-theme-expand');
  expand.type = 'button';
  expand.textContent = tx('T167_K2A_GST_EXPAND');

  const apply = (collapsed) => {
    strip.dataset.collapsed = collapsed ? 'true' : 'false';
    body.hidden = collapsed;
    expand.hidden = !collapsed;
    collapse.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    expand.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  };
  collapse.addEventListener('click', () => {
    setGentleSharedThemeCollapsed(true, { storage: opts.storage, date: opts.date });
    apply(true);
  });
  expand.addEventListener('click', () => {
    setGentleSharedThemeCollapsed(false, { storage: opts.storage, date: opts.date });
    apply(false);
  });

  body.appendChild(kicker);
  body.appendChild(title);
  body.appendChild(line);
  body.appendChild(optional);
  body.appendChild(actions);
  strip.appendChild(body);
  strip.appendChild(expand);
  apply(theme.collapsed);

  const board = findFirst(host, (n) => testIdOf(n) === 'quiet-practice-notes');
  if (board && board.parentNode === host && typeof host.insertBefore === 'function') {
    host.insertBefore(strip, board);
  } else {
    host.appendChild(strip);
  }
  return { root: strip, collapse, expand, notes };
}

function hostsFor(doc) {
  const overviews = findAll(doc.body || doc, (n) => hasClass(n, 'focus-circle-panel__overview'));
  if (overviews.length) return overviews;
  return findAll(doc.body || doc, (n) => n?.id === 'focus-circle-panel' || testIdOf(n) === 'focus-circle-panel');
}

export function mountGentleSharedTheme(opts = {}) {
  const doc = opts.document || globalThis.document;
  if (!doc) return 0;
  let mounted = 0;
  for (const host of hostsFor(doc)) {
    const present = findAll(host, (n) => n !== host && n?.dataset?.t167K2a === GENTLE_SHARED_THEME_MARK);
    if (present.length) continue;
    if (renderGentleSharedTheme(host, opts)) mounted += 1;
  }
  return mounted;
}

const ACTIVE = Symbol.for('focusTiger.t167k2a.gentleSharedTheme');

export function initGentleSharedTheme(opts = {}) {
  const doc = opts.document || globalThis.document;
  const win = opts.window || globalThis.window;
  if (!doc) return null;
  if (doc[ACTIVE]) {
    mountGentleSharedTheme(opts);
    return doc[ACTIVE];
  }
  const refresh = () => {
    try {
      mountGentleSharedTheme(opts);
    } catch {
      /* never break the Quiet Circle panel */
    }
  };
  let observer = null;
  try {
    const MO = win?.MutationObserver || globalThis.MutationObserver;
    if (MO && doc.body) {
      observer = new MO(() => refresh());
      observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    }
  } catch {
    observer = null;
  }
  try {
    onLocaleChange(() => {
      for (const host of hostsFor(doc)) {
        for (const n of findAll(host, (x) => x !== host && x?.dataset?.t167K2a === GENTLE_SHARED_THEME_MARK)) {
          n.remove?.() ?? n.parentNode?.removeChild?.(n);
        }
      }
      refresh();
    });
  } catch {
    /* ignore */
  }
  doc[ACTIVE] = { refresh, observer };
  refresh();
  return doc[ACTIVE];
}
