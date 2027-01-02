/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A · Quiet Inquiry card.
 *
 * Four theme pills; each shows its paired Quiet Wisdom line and one question,
 * with "Read this card" (opens the Quiet Wisdom Card view) and
 * "Sit with this question" (carries the question into a quiet sit).
 *
 * Dual mount, idempotent:
 *   1. inside the Quiet Wisdom Cards collection (.qwc-collection)
 *   2. inside the HACP drawer slot [data-hacp-slot="shared-wisdom-exploration"]
 */

import { getLocale, onLocaleChange } from '../../locales/i18n.js';
import { hacpText, normalizeHacpLocale } from '../../core/hacp/hacpExperiencesCopy.js';
import {
  QUIET_INQUIRY_DEFAULT_THEME,
  QUIET_INQUIRY_SIT_EVENT,
  QUIET_INQUIRY_THEMES,
  isQuietInquiryTheme,
  resolveQuietInquiryTheme
} from '../../core/hacp/quietInquiry.js';
import { HACP_DRAWER_RENDERED_EVENT } from './todaysQuietQuestionUI.js';
import { ensureHacpStyles, findAll, h, hasClass } from './hacpDom.js';

export const QUIET_INQUIRY_MARK = 'quiet-inquiry';
export const QUIET_INQUIRY_SLOT = 'shared-wisdom-exploration';

function currentLocale(explicit) {
  if (explicit) return normalizeHacpLocale(explicit);
  try {
    return normalizeHacpLocale(getLocale());
  } catch {
    return 'en';
  }
}

async function defaultOpenCard({ doc, text, locale }) {
  const mod = await import('../QuietWisdomCardModalUI.js');
  return mod.openQuietWisdomCardModal({ doc, text, locale });
}

/** Carry the question into a quiet sit through the existing start button. */
export function carryQuietInquiryIntoSit(doc, win, detail) {
  let dispatched = false;
  try {
    const target = win || globalThis.window;
    if (target?.dispatchEvent && typeof CustomEvent === 'function') {
      target.dispatchEvent(new CustomEvent(QUIET_INQUIRY_SIT_EVENT, { detail }));
      dispatched = true;
    }
  } catch {
    /* ignore */
  }
  let started = false;
  try {
    const btn = doc?.getElementById?.('btn-focus');
    if (btn && typeof btn.click === 'function') {
      btn.click();
      started = true;
    }
  } catch {
    started = false;
  }
  return { dispatched, started };
}

/**
 * @param {any} host
 * @param {{ locale?: unknown, themeId?: string, placement?: string, openCard?: Function, startSit?: Function }} [opts]
 */
export function renderQuietInquiry(host, opts = {}) {
  const doc = host?.ownerDocument || globalThis.document;
  if (!doc || !host) return null;
  ensureHacpStyles(doc);
  for (const n of findAll(host, (x) => x !== host && x?.dataset?.t167K2a === QUIET_INQUIRY_MARK)) {
    n.remove?.() ?? n.parentNode?.removeChild?.(n);
  }
  const locale = currentLocale(opts.locale);
  const tx = (k) => hacpText(k, locale);
  let selected = isQuietInquiryTheme(opts.themeId) ? opts.themeId : QUIET_INQUIRY_DEFAULT_THEME;

  const card = h(doc, 'section', 't167-k2a-card t167-k2a-qi', 't167-k2a-quiet-inquiry');
  card.dataset.t167K2a = QUIET_INQUIRY_MARK;
  card.dataset.placement = opts.placement || 'panel';
  card.setAttribute('lang', locale);

  const title = h(doc, 'p', 't167-k2a-kicker', 't167-k2a-quiet-inquiry-title');
  title.textContent = tx('T167_K2A_QI_TITLE');
  const intro = h(doc, 'p', 't167-k2a-qi__intro');
  intro.textContent = tx('T167_K2A_QI_INTRO');

  const pills = h(doc, 'div', 't167-k2a-qi__pills', 't167-k2a-quiet-inquiry-themes');
  pills.setAttribute('role', 'tablist');
  pills.setAttribute('aria-label', tx('T167_K2A_QI_THEMES_ARIA'));

  const cardLabel = h(doc, 'p', 't167-k2a-qi__label');
  cardLabel.textContent = tx('T167_K2A_QI_CARD_LABEL');
  const cardText = h(doc, 'blockquote', 't167-k2a-qi__card', 't167-k2a-quiet-inquiry-card');
  const qLabel = h(doc, 'p', 't167-k2a-qi__label');
  qLabel.textContent = tx('T167_K2A_QI_QUESTION_LABEL');
  const question = h(doc, 'p', 't167-k2a-qi__question', 't167-k2a-quiet-inquiry-question');

  const actions = h(doc, 'div', 't167-k2a-actions');
  const read = h(doc, 'button', 't167-k2a-btn t167-k2a-btn--secondary', 't167-k2a-quiet-inquiry-read');
  read.type = 'button';
  read.textContent = tx('T167_K2A_QI_READ_CARD');
  const sit = h(doc, 'button', 't167-k2a-btn t167-k2a-btn--primary', 't167-k2a-quiet-inquiry-sit');
  sit.type = 'button';
  sit.textContent = tx('T167_K2A_QI_SIT');
  actions.appendChild(read);
  actions.appendChild(sit);
  const status = h(doc, 'p', 't167-k2a-status', 't167-k2a-quiet-inquiry-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  const pillButtons = [];
  const paint = () => {
    const view = resolveQuietInquiryTheme(selected, locale);
    card.dataset.theme = view.id;
    card.dataset.cardId = view.cardId;
    cardText.textContent = view.cardText;
    cardText.setAttribute('data-card-id', view.cardId);
    question.textContent = view.question;
    for (const b of pillButtons) {
      const on = b.dataset.theme === view.id;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.className = 't167-k2a-pill' + (on ? ' t167-k2a-pill--active' : '');
    }
    return view;
  };

  for (const theme of QUIET_INQUIRY_THEMES) {
    const b = h(doc, 'button', 't167-k2a-pill', 't167-k2a-quiet-inquiry-theme-' + theme.id);
    b.type = 'button';
    b.dataset.theme = theme.id;
    b.setAttribute('role', 'tab');
    b.textContent = hacpText(theme.labelKey, locale);
    b.addEventListener('click', () => {
      selected = theme.id;
      status.textContent = '';
      paint();
    });
    pillButtons.push(b);
    pills.appendChild(b);
  }

  read.addEventListener('click', () => {
    const view = resolveQuietInquiryTheme(selected, locale);
    try {
      const open = typeof opts.openCard === 'function' ? opts.openCard : defaultOpenCard;
      Promise.resolve(open({ doc, text: view.cardText, locale, cardId: view.cardId })).catch(() => {});
    } catch {
      /* the preview already shows the line */
    }
  });

  sit.addEventListener('click', () => {
    const view = resolveQuietInquiryTheme(selected, locale);
    const detail = { themeId: view.id, cardId: view.cardId, question: view.question, locale };
    let result;
    try {
      result = typeof opts.startSit === 'function'
        ? opts.startSit(detail)
        : carryQuietInquiryIntoSit(doc, globalThis.window, detail);
    } catch {
      result = null;
    }
    status.textContent = tx('T167_K2A_QI_SIT_READY');
    card.dataset.carriedQuestion = view.question;
    return result;
  });

  card.appendChild(title);
  card.appendChild(intro);
  card.appendChild(pills);
  card.appendChild(cardLabel);
  card.appendChild(cardText);
  card.appendChild(qLabel);
  card.appendChild(question);
  card.appendChild(actions);
  card.appendChild(status);
  host.appendChild(card);
  paint();
  return { root: card, pills: pillButtons, read, sit, status, select: (id) => { selected = id; return paint(); } };
}

function hostsFor(doc) {
  const hosts = [];
  for (const root of findAll(doc.body || doc, (n) => hasClass(n, 'qwc-collection'))) {
    hosts.push({ host: root, placement: 'quiet-wisdom-cards' });
  }
  for (const slot of findAll(doc.body || doc.documentElement || doc, (n) => n?.getAttribute?.('data-hacp-slot') === QUIET_INQUIRY_SLOT)) {
    hosts.push({ host: slot, placement: 'hacp-drawer' });
  }
  return hosts;
}

function hasCard(host) {
  return findAll(host, (n) => n !== host && n?.dataset?.t167K2a === QUIET_INQUIRY_MARK).length > 0;
}

export function mountQuietInquiry(opts = {}) {
  const doc = opts.document || globalThis.document;
  if (!doc) return 0;
  let mounted = 0;
  for (const { host, placement } of hostsFor(doc)) {
    if (hasCard(host)) continue;
    if (renderQuietInquiry(host, { ...opts, placement })) mounted += 1;
  }
  return mounted;
}

const ACTIVE = Symbol.for('focusTiger.t167k2a.quietInquiry');

export function initQuietInquiry(opts = {}) {
  const doc = opts.document || globalThis.document;
  const win = opts.window || globalThis.window;
  if (!doc) return null;
  if (doc[ACTIVE]) {
    mountQuietInquiry(opts);
    return doc[ACTIVE];
  }
  const refresh = () => {
    try {
      mountQuietInquiry(opts);
    } catch {
      /* never break the host panel */
    }
  };
  const rerender = () => {
    for (const { host } of hostsFor(doc)) {
      for (const n of findAll(host, (x) => x !== host && x?.dataset?.t167K2a === QUIET_INQUIRY_MARK)) {
        n.remove?.() ?? n.parentNode?.removeChild?.(n);
      }
    }
    refresh();
  };
  try {
    win?.addEventListener?.(HACP_DRAWER_RENDERED_EVENT, refresh);
    doc.addEventListener?.(HACP_DRAWER_RENDERED_EVENT, refresh);
  } catch {
    /* ignore */
  }
  let observer = null;
  try {
    const MO = win?.MutationObserver || globalThis.MutationObserver;
    if (MO && doc.body) {
      observer = new MO(() => refresh());
      observer.observe(doc.body, { childList: true, subtree: true });
    }
  } catch {
    observer = null;
  }
  try {
    onLocaleChange(() => rerender());
  } catch {
    /* ignore */
  }
  doc[ACTIVE] = { refresh, rerender, observer };
  refresh();
  return doc[ACTIVE];
}
