/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T136-K1a — A Quiet Reflection card (安静的成长回顾).
 *
 * Standalone, embeddable card + expandable panel. Not mounted anywhere yet;
 * later knives place it (e.g. Growth Journey detail). It is in normal flow:
 * not fixed-positioned, no overlay registration, no z-index token.
 *
 * Four gentle questions:
 *   1. quiet moments this week (shown quietly; empty state is warm, never blaming)
 *   2. practices that kept you company (real records only)
 *   3. non-scoring awareness chips (multi-select or none)
 *   4. a note to next week's self (+ optional one-line reflection)
 *
 * Primary "save" uses the shared warm ochre-gold tokens; secondary
 * "end without writing anything" uses the shared warm cream frosted glass.
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import {
  aggregateQuietReflectionWeek
} from '../core/quietReflection/quietReflectionAggregate.js';
import {
  QUIET_REFLECTION_AWARENESS_CHIPS,
  QUIET_REFLECTION_LINE_MAX_CHARS,
  markQuietReflectionEndedWithoutWriting,
  saveQuietReflectionWeek
} from '../core/quietReflection/quietReflectionStore.js';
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

export const QUIET_REFLECTION_ROOT_CLASS = 'quiet-reflection-card';
export const QUIET_REFLECTION_STYLE_ID = 'quiet-reflection-card-styles';

const CHIP_LABEL_KEYS = Object.freeze({
  settled: 'QUIET_REFLECTION_CHIP_SETTLED',
  restless: 'QUIET_REFLECTION_CHIP_RESTLESS',
  clearer: 'QUIET_REFLECTION_CHIP_CLEARER',
  tired: 'QUIET_REFLECTION_CHIP_TIRED',
  grateful: 'QUIET_REFLECTION_CHIP_GRATEFUL',
  unsure: 'QUIET_REFLECTION_CHIP_UNSURE'
});

/**
 * Replace `{name}` placeholders (shared `t()` has no interpolation).
 * @param {string} template
 * @param {Record<string, string | number>} vars
 */
export function fillQuietReflectionTemplate(template, vars) {
  return String(template ?? '').replace(/\{(\w+)\}/g, (m, k) =>
    Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m
  );
}

export function quietReflectionCardCss() {
  const c = QUIET_REFLECTION_ROOT_CLASS;
  return `
      .${c} {
        position: relative;
        box-sizing: border-box;
        max-width: 420px;
        padding: 20px 22px;
        border-radius: 18px;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.62);
        color: #3a2c20;
        font: inherit;
        transition: box-shadow 240ms ease;
      }
      .${c}__toggle {
        display: flex;
        width: 100%;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .${c}__title { font-size: 17px; font-weight: 600; letter-spacing: 0.01em; }
      .${c}__subtitle { margin: 6px 0 0; font-size: 13px; opacity: 0.78; }
      .${c}__chevron { transition: transform 220ms ease; opacity: 0.7; }
      .${c}__toggle[aria-expanded="true"] .${c}__chevron { transform: rotate(180deg); }
      .${c}__panel { margin-top: 16px; display: flex; flex-direction: column; gap: 18px; }
      .${c}__panel[hidden] { display: none; }
      .${c}__q { margin: 0; }
      .${c}__q-title { margin: 0 0 6px; font-size: 14px; font-weight: 600; }
      .${c}__q-body { margin: 0; font-size: 14px; line-height: 1.6; }
      .${c}__practices { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }
      .${c}__practice {
        padding: 4px 10px;
        border-radius: 999px;
        background: rgba(255, 252, 245, 0.7);
        border: 1px solid rgba(139, 115, 85, 0.2);
        font-size: 13px;
      }
      .${c}__chips { display: flex; flex-wrap: wrap; gap: 8px; }
      .${c}__chip {
        padding: 6px 12px;
        border-radius: 999px;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        font: inherit;
        font-size: 13px;
        cursor: pointer;
        transition: background 180ms ease;
      }
      .${c}__chip[aria-pressed="true"] {
        background: rgba(165, 130, 46, 0.18);
        border-color: rgba(142, 110, 33, 0.55);
      }
      .${c}__field { display: flex; flex-direction: column; gap: 6px; }
      .${c}__input {
        box-sizing: border-box;
        width: 100%;
        padding: 9px 12px;
        border-radius: 12px;
        border: 1px solid rgba(139, 115, 85, 0.28);
        background: rgba(255, 252, 245, 0.85);
        color: inherit;
        font: inherit;
        font-size: 14px;
      }
      .${c}__hint { font-size: 12px; opacity: 0.7; }
      .${c}__actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-end; }
      .${c}__btn {
        padding: 9px 16px;
        border-radius: 999px;
        font: inherit;
        font-size: 14px;
        cursor: pointer;
        transition: background 180ms ease;
      }
      .${c}__btn--primary {
        border: 1px solid ${PRIMARY_BTN_BORDER};
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
      }
      .${c}__btn--primary:hover { background: ${PRIMARY_BTN_BG_HOVER}; }
      .${c}__btn--secondary {
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
      }
      .${c}__btn--secondary:hover { background: ${SECONDARY_BTN_BG_HOVER}; }
      .${c}__status { min-height: 1.2em; margin: 0; font-size: 13px; opacity: 0.82; }
      .${c}:lang(ja),
      .${c} :lang(ja) {
        word-break: auto-phrase;
        overflow-wrap: anywhere;
        line-break: strict;
      }
      @media (prefers-reduced-motion: reduce) {
        .${c},
        .${c} * { transition: none !important; animation: none !important; }
      }
  `;
}

function el(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function resolveStorage(storage) {
  if (storage && typeof storage.getItem === 'function') return storage;
  if (storage === null) return null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Create an embeddable Quiet Reflection card.
 *
 * @param {{
 *   document?: Document,
 *   storage?: Storage | null,
 *   now?: () => Date,
 *   expanded?: boolean,
 *   onSave?: (result: object) => void,
 *   onEndWithoutWriting?: (result: object) => void,
 *   onToggle?: (expanded: boolean) => void
 * }} [opts]
 */
export function createQuietReflectionCardUI(opts = {}) {
  const doc = opts.document || globalThis.document;
  const storage = resolveStorage(opts.storage);
  const nowFn = typeof opts.now === 'function' ? opts.now : () => new Date();
  const c = QUIET_REFLECTION_ROOT_CLASS;

  let expanded = opts.expanded === true;
  let aggregate = null;
  /** @type {Set<string>} */
  let picked = new Set();
  let disposed = false;

  let style = doc.getElementById?.(QUIET_REFLECTION_STYLE_ID) || null;
  if (!style) {
    style = doc.createElement('style');
    style.id = QUIET_REFLECTION_STYLE_ID;
    style.textContent = quietReflectionCardCss();
    (doc.head || doc.body || doc.documentElement)?.appendChild?.(style);
  }

  const root = el(doc, 'section', c);
  root.setAttribute('data-quiet-reflection', 'card');

  const toggle = el(doc, 'button', `${c}__toggle`);
  toggle.type = 'button';
  const heading = el(doc, 'span', `${c}__heading`);
  const title = el(doc, 'span', `${c}__title`);
  const subtitle = el(doc, 'span', `${c}__subtitle`);
  heading.appendChild(title);
  const chevron = el(doc, 'span', `${c}__chevron`, '⌄');
  chevron.setAttribute('aria-hidden', 'true');
  toggle.appendChild(heading);
  toggle.appendChild(chevron);

  const panel = el(doc, 'div', `${c}__panel`);
  panel.setAttribute('role', 'group');

  function question(key) {
    const q = el(doc, 'div', `${c}__q`);
    q.setAttribute('data-question', key);
    const h = el(doc, 'p', `${c}__q-title`);
    q.appendChild(h);
    panel.appendChild(q);
    return { q, h };
  }

  const q1 = question('quiet-count');
  const q1Body = el(doc, 'p', `${c}__q-body`);
  q1.q.appendChild(q1Body);

  const q2 = question('practices');
  const q2List = el(doc, 'ul', `${c}__practices`);
  const q2Empty = el(doc, 'p', `${c}__q-body`);
  q2.q.appendChild(q2List);
  q2.q.appendChild(q2Empty);

  const q3 = question('awareness');
  const chipsWrap = el(doc, 'div', `${c}__chips`);
  chipsWrap.setAttribute('role', 'group');
  /** @type {Map<string, any>} */
  const chipButtons = new Map();
  for (const chip of QUIET_REFLECTION_AWARENESS_CHIPS) {
    const b = el(doc, 'button', `${c}__chip`);
    b.type = 'button';
    b.setAttribute('data-chip', chip);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      if (picked.has(chip)) picked.delete(chip);
      else picked.add(chip);
      syncChips();
    });
    chipButtons.set(chip, b);
    chipsWrap.appendChild(b);
  }
  q3.q.appendChild(chipsWrap);
  chipsWrap.setAttribute('aria-labelledby', '');

  const q4 = question('note');
  const noteField = el(doc, 'div', `${c}__field`);
  const noteInput = el(doc, 'input', `${c}__input`);
  noteInput.type = 'text';
  noteInput.setAttribute('maxlength', String(QUIET_REFLECTION_LINE_MAX_CHARS));
  noteInput.setAttribute('data-field', 'note-to-next-week');
  const reflectionLabel = el(doc, 'label', `${c}__hint`);
  const reflectionInput = el(doc, 'input', `${c}__input`);
  reflectionInput.type = 'text';
  reflectionInput.setAttribute('maxlength', String(QUIET_REFLECTION_LINE_MAX_CHARS));
  reflectionInput.setAttribute('data-field', 'reflection');
  const limitHint = el(doc, 'span', `${c}__hint`);
  noteField.appendChild(noteInput);
  noteField.appendChild(reflectionLabel);
  noteField.appendChild(reflectionInput);
  noteField.appendChild(limitHint);
  q4.q.appendChild(noteField);

  const actions = el(doc, 'div', `${c}__actions`);
  const saveBtn = el(doc, 'button', `${c}__btn ${c}__btn--primary`);
  saveBtn.type = 'button';
  saveBtn.setAttribute('data-action', 'save');
  const endBtn = el(doc, 'button', `${c}__btn ${c}__btn--secondary`);
  endBtn.type = 'button';
  endBtn.setAttribute('data-action', 'end-without-writing');
  actions.appendChild(endBtn);
  actions.appendChild(saveBtn);
  const status = el(doc, 'p', `${c}__status`);
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  panel.appendChild(actions);
  panel.appendChild(status);
  root.appendChild(toggle);
  root.appendChild(subtitle);
  root.appendChild(panel);

  function syncChips() {
    for (const [chip, b] of chipButtons) {
      b.setAttribute('aria-pressed', picked.has(chip) ? 'true' : 'false');
    }
  }

  function syncExpanded() {
    toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    panel.hidden = !expanded;
    if (expanded) panel.removeAttribute?.('hidden');
    root.setAttribute('data-expanded', expanded ? 'true' : 'false');
  }

  function practiceLabel(p) {
    if (p.kind === 'personal-ritual') return p.ritualTitle || '';
    return t(p.labelKey || 'QUIET_REFLECTION_PRACTICE_RITUAL_OTHER');
  }

  function renderTexts() {
    const locale = typeof getLocale === 'function' ? getLocale() : 'en';
    root.setAttribute('lang', locale || 'en');
    root.setAttribute('aria-label', t('QUIET_REFLECTION_CARD_LABEL'));
    title.textContent = t('QUIET_REFLECTION_TITLE');
    subtitle.textContent = t('QUIET_REFLECTION_SUBTITLE');
    toggle.setAttribute(
      'aria-label',
      t(expanded ? 'QUIET_REFLECTION_COLLAPSE' : 'QUIET_REFLECTION_EXPAND')
    );
    panel.setAttribute('aria-label', t('QUIET_REFLECTION_TITLE'));
    q1.h.textContent = t('QUIET_REFLECTION_Q1_TITLE');
    q2.h.textContent = t('QUIET_REFLECTION_Q2_TITLE');
    q3.h.textContent = t('QUIET_REFLECTION_Q3_TITLE');
    chipsWrap.setAttribute('aria-label', t('QUIET_REFLECTION_Q3_TITLE'));
    q4.h.textContent = t('QUIET_REFLECTION_Q4_TITLE');
    for (const [chip, b] of chipButtons) b.textContent = t(CHIP_LABEL_KEYS[chip]);
    noteInput.setAttribute('aria-label', t('QUIET_REFLECTION_Q4_TITLE'));
    noteInput.setAttribute('placeholder', t('QUIET_REFLECTION_NOTE_PLACEHOLDER'));
    reflectionLabel.textContent = t('QUIET_REFLECTION_LINE_LABEL');
    reflectionInput.setAttribute('aria-label', t('QUIET_REFLECTION_LINE_LABEL'));
    reflectionInput.setAttribute('placeholder', t('QUIET_REFLECTION_LINE_PLACEHOLDER'));
    limitHint.textContent = fillQuietReflectionTemplate(t('QUIET_REFLECTION_LIMIT_HINT'), {
      max: QUIET_REFLECTION_LINE_MAX_CHARS
    });
    saveBtn.textContent = t('QUIET_REFLECTION_SAVE');
    endBtn.textContent = t('QUIET_REFLECTION_END_WITHOUT_WRITING');
  }

  function renderAggregate() {
    const a = aggregate;
    const count = a?.quietCount || 0;
    if (count <= 0) {
      q1Body.textContent = t('QUIET_REFLECTION_Q1_EMPTY');
    } else if (a.quietCountSource === 'practice-days') {
      q1Body.textContent = fillQuietReflectionTemplate(t('QUIET_REFLECTION_Q1_DAYS'), { count });
    } else {
      q1Body.textContent = fillQuietReflectionTemplate(
        t(count === 1 ? 'QUIET_REFLECTION_Q1_COUNT_ONE' : 'QUIET_REFLECTION_Q1_COUNT'),
        { count }
      );
    }
    q1Body.setAttribute('data-quiet-count', String(count));

    while (q2List.children.length) q2List.removeChild(q2List.children[0]);
    const practices = Array.isArray(a?.practices) ? a.practices : [];
    for (const p of practices) {
      const li = el(doc, 'li', `${c}__practice`, practiceLabel(p));
      li.setAttribute('data-practice-kind', p.kind);
      q2List.appendChild(li);
    }
    q2List.hidden = practices.length === 0;
    q2Empty.hidden = practices.length > 0;
    q2Empty.textContent = t('QUIET_REFLECTION_Q2_EMPTY');
  }

  function refresh({ keepDraft = false } = {}) {
    aggregate = aggregateQuietReflectionWeek(storage, { now: nowFn() });
    if (!keepDraft) {
      picked = new Set(aggregate.saved?.chips || []);
      noteInput.value = aggregate.saved?.noteToNextWeek || '';
      reflectionInput.value = aggregate.saved?.reflection || '';
    }
    syncChips();
    renderTexts();
    renderAggregate();
    syncExpanded();
    return aggregate;
  }

  function setExpanded(next) {
    const value = Boolean(next);
    if (value === expanded) return expanded;
    expanded = value;
    syncExpanded();
    renderTexts();
    try {
      opts.onToggle?.(expanded);
    } catch {
      /* listener errors never break the card */
    }
    return expanded;
  }

  toggle.addEventListener('click', () => setExpanded(!expanded));

  function collapse() {
    setExpanded(false);
  }

  saveBtn.addEventListener('click', () => {
    const result = saveQuietReflectionWeek(
      storage,
      {
        reflection: reflectionInput.value,
        noteToNextWeek: noteInput.value,
        chips: [...picked]
      },
      { now: nowFn() }
    );
    status.textContent = t('QUIET_REFLECTION_SAVED');
    try {
      opts.onSave?.(result);
    } catch {
      /* ignore */
    }
    collapse();
  });

  endBtn.addEventListener('click', () => {
    const result = markQuietReflectionEndedWithoutWriting(storage, { now: nowFn() });
    status.textContent = '';
    try {
      opts.onEndWithoutWriting?.(result);
    } catch {
      /* ignore */
    }
    collapse();
  });

  let unsubscribe = null;
  try {
    unsubscribe = onLocaleChange?.(() => {
      if (disposed) return;
      renderTexts();
      renderAggregate();
    });
  } catch {
    unsubscribe = null;
  }

  refresh();

  return {
    root,
    refresh,
    expand: () => setExpanded(true),
    collapse,
    isExpanded: () => expanded,
    getAggregate: () => aggregate,
    getPickedChips: () => [...picked],
    destroy() {
      disposed = true;
      try {
        if (typeof unsubscribe === 'function') unsubscribe();
      } catch {
        /* ignore */
      }
      root.parentNode?.removeChild?.(root);
    }
  };
}

/**
 * Mount the card into a container.
 * @param {Element} container
 * @param {Parameters<typeof createQuietReflectionCardUI>[0]} [opts]
 */
export function mountQuietReflectionCardUI(container, opts = {}) {
  const ui = createQuietReflectionCardUI(opts);
  container?.appendChild?.(ui.root);
  return ui;
}
