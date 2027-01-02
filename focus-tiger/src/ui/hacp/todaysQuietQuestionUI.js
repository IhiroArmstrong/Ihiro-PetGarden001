/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A · Today's Quiet Question card.
 *
 * Dual mount, idempotent:
 *   1. inside the Your Reflection Moments panel (.reflection-collection-panel__panel)
 *   2. inside the HACP drawer slot [data-hacp-slot="daily-self-reflection"]
 *      (on init and whenever ft:hacp-drawer-rendered fires)
 *
 * The optional note field carries the shared Speak-to-type mic (VoiceInputChrome).
 */

import { getLocale, onLocaleChange } from '../../locales/i18n.js';
import { hacpText, normalizeHacpLocale } from '../../core/hacp/hacpExperiencesCopy.js';
import {
  TODAYS_QUIET_QUESTION_NOTE_MAX_CHARS,
  resolveTodaysQuietQuestion,
  saveTodaysQuietQuestionDraft,
  saveTodaysQuietQuestionToReflectionMoments
} from '../../core/hacp/todaysQuietQuestion.js';
import { VoiceInputChrome } from '../VoiceInputChrome.js';
import { ensureHacpStyles, findAll, h, hasClass, isConnected } from './hacpDom.js';

export const TODAYS_QUIET_QUESTION_MARK = 'quiet-question';
export const TODAYS_QUIET_QUESTION_SLOT = 'daily-self-reflection';
export const HACP_DRAWER_RENDERED_EVENT = 'ft:hacp-drawer-rendered';

function currentLocale(explicit) {
  if (explicit) return normalizeHacpLocale(explicit);
  try {
    return normalizeHacpLocale(getLocale());
  } catch {
    return 'en';
  }
}

function defaultAttachVoice(opts) {
  return new VoiceInputChrome(opts);
}

function _destroyVoiceInputChrome(card) {
  try {
    card?._t167VoiceInputChrome?.destroy?.();
  } catch {
    /* ignore */
  }
  try {
    if (card) card._t167VoiceInputChrome = null;
  } catch {
    /* ignore */
  }
}

/**
 * Render the card into a host element. Replaces an earlier card in the same host.
 * @param {any} host
 * @param {{ locale?: unknown, storage?: any, adapter?: any, date?: Date, attachVoice?: Function, placement?: string }} [opts]
 */
export function renderTodaysQuietQuestion(host, opts = {}) {
  const doc = host?.ownerDocument || globalThis.document;
  if (!doc || !host) return null;
  ensureHacpStyles(doc);
  const existing = findAll(host, (n) => n !== host && n?.dataset?.t167K2a === TODAYS_QUIET_QUESTION_MARK);
  for (const n of existing) {
    _destroyVoiceInputChrome(n);
    n.remove?.() ?? n.parentNode?.removeChild?.(n);
  }

  const locale = currentLocale(opts.locale);
  const tx = (k) => hacpText(k, locale);
  const state = resolveTodaysQuietQuestion({ locale, storage: opts.storage, date: opts.date });

  const card = h(doc, 'section', 't167-k2a-card t167-k2a-qq', 't167-k2a-quiet-question');
  card.dataset.t167K2a = TODAYS_QUIET_QUESTION_MARK;
  card.dataset.placement = opts.placement || 'panel';
  card.dataset.promptId = state.promptId;
  card.setAttribute('lang', locale);

  const title = h(doc, 'p', 't167-k2a-kicker', 't167-k2a-quiet-question-title');
  title.textContent = tx('T167_K2A_QQ_TITLE');
  const prompt = h(doc, 'p', 't167-k2a-qq__prompt', 't167-k2a-quiet-question-prompt');
  prompt.textContent = state.text;

  const label = h(doc, 'label', 't167-k2a-qq__label');
  label.textContent = tx('T167_K2A_QQ_NOTE_LABEL');
  const note = h(doc, 'textarea', 't167-k2a-qq__note', 't167-k2a-quiet-question-note');
  note.rows = 3;
  note.maxLength = TODAYS_QUIET_QUESTION_NOTE_MAX_CHARS;
  note.placeholder = tx('T167_K2A_QQ_NOTE_PLACEHOLDER');
  note.value = state.draft || '';
  note.setAttribute('aria-label', tx('T167_K2A_QQ_NOTE_LABEL'));
  label.appendChild(note);

  const voiceHost = h(doc, 'div', 't167-k2a-qq__voice');
  let voice = null;
  try {
    const attach = typeof opts.attachVoice === 'function' ? opts.attachVoice : defaultAttachVoice;
    voice = attach({
      textarea: note,
      mountParent: voiceHost,
      testIdPrefix: 't167-k2a-quiet-question-voice-input',
      clearOnSpeak: false
    });
  } catch {
    voice = null;
  }
  card._t167VoiceInputChrome = voice;
  card.dataset.voiceInput = voice ? 'attached' : 'unavailable';

  note.addEventListener('input', () => {
    try {
      saveTodaysQuietQuestionDraft(note.value, { storage: opts.storage, date: opts.date });
    } catch {
      /* draft is best effort */
    }
  });

  const actions = h(doc, 'div', 't167-k2a-actions');
  const save = h(doc, 'button', 't167-k2a-btn t167-k2a-btn--primary', 't167-k2a-quiet-question-save');
  save.type = 'button';
  save.textContent = tx('T167_K2A_QQ_SAVE');
  const status = h(doc, 'p', 't167-k2a-status', 't167-k2a-quiet-question-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  if (state.saved) status.textContent = tx('T167_K2A_QQ_ALREADY_SAVED');

  save.addEventListener('click', () => {
    const result = saveTodaysQuietQuestionToReflectionMoments({
      note: note.value,
      locale,
      storage: opts.storage,
      adapter: opts.adapter,
      date: opts.date
    });
    if (result.ok && result.alreadySaved) status.textContent = tx('T167_K2A_QQ_ALREADY_SAVED');
    else if (result.ok) status.textContent = tx('T167_K2A_QQ_SAVED');
    else status.textContent = tx('T167_K2A_QQ_SAVE_FAILED');
    try {
      opts.onSaved?.(result);
    } catch {
      /* ignore */
    }
  });
  actions.appendChild(save);

  const privacy = h(doc, 'p', 't167-k2a-privacy');
  privacy.textContent = tx('T167_K2A_QQ_PRIVACY');

  card.appendChild(title);
  card.appendChild(prompt);
  card.appendChild(label);
  card.appendChild(voiceHost);
  card.appendChild(actions);
  card.appendChild(status);
  card.appendChild(privacy);
  host.appendChild(card);
  return { root: card, note, save, status, voice };
}

function hostsFor(doc) {
  const hosts = [];
  for (const panel of findAll(doc.body || doc, (n) => hasClass(n, 'reflection-collection-panel__panel'))) {
    hosts.push({ host: panel, placement: 'reflection-moments' });
  }
  for (const slot of findAll(doc.body || doc.documentElement || doc, (n) => n?.getAttribute?.('data-hacp-slot') === TODAYS_QUIET_QUESTION_SLOT)) {
    hosts.push({ host: slot, placement: 'hacp-drawer' });
  }
  return hosts;
}

function hasCard(host) {
  return findAll(host, (n) => n !== host && n?.dataset?.t167K2a === TODAYS_QUIET_QUESTION_MARK).some(
    (n) => n.parentNode === host || isConnected(n)
  );
}

/**
 * Mount into every current host that does not already hold the card.
 * @param {{ document?: any, window?: any, locale?: unknown, storage?: any, adapter?: any, attachVoice?: Function }} [opts]
 */
export function mountTodaysQuietQuestion(opts = {}) {
  const doc = opts.document || globalThis.document;
  if (!doc) return 0;
  let mounted = 0;
  for (const { host, placement } of hostsFor(doc)) {
    if (hasCard(host)) continue;
    if (renderTodaysQuietQuestion(host, { ...opts, placement })) mounted += 1;
  }
  return mounted;
}

const ACTIVE = Symbol.for('focusTiger.t167k2a.todaysQuietQuestion');

/** Install observers + drawer listener once. */
export function initTodaysQuietQuestion(opts = {}) {
  const doc = opts.document || globalThis.document;
  const win = opts.window || globalThis.window;
  if (!doc) return null;
  if (doc[ACTIVE]) {
    mountTodaysQuietQuestion(opts);
    return doc[ACTIVE];
  }
  const refresh = () => {
    try {
      mountTodaysQuietQuestion(opts);
    } catch {
      /* never break the host panel */
    }
  };
  const rerender = () => {
    for (const { host } of hostsFor(doc)) {
      for (const n of findAll(host, (x) => x !== host && x?.dataset?.t167K2a === TODAYS_QUIET_QUESTION_MARK)) {
        _destroyVoiceInputChrome(n);
        n.remove?.() ?? n.parentNode?.removeChild?.(n);
      }
    }
    refresh();
  };
  const onDrawer = () => refresh();
  try {
    win?.addEventListener?.(HACP_DRAWER_RENDERED_EVENT, onDrawer);
    doc.addEventListener?.(HACP_DRAWER_RENDERED_EVENT, onDrawer);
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
  let unsubscribe = null;
  try {
    unsubscribe = onLocaleChange(() => rerender());
  } catch {
    unsubscribe = null;
  }
  doc[ACTIVE] = { refresh, rerender, observer, unsubscribe };
  refresh();
  return doc[ACTIVE];
}
