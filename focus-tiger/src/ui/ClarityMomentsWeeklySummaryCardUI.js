/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T146-K3 — embedded, read-only seven-day view of the user's own Clarity Moments.
 * Feelings are only descriptors of words present in beforeText / afterText.
 * Nothing here writes to storage or judges the user's experience.
 */

import slice from '../locales/slices/clarity-moments-weekly-summary-card.json' with { type: 'json' };
import {
  isClarityMomentCrisis,
  listClarityMoments,
  normalizeClarityMomentText,
  normalizeClarityPracticeType
} from '../core/clarityMoments/clarityMomentsStore.js';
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

const DAY_MS = 86400000;
const ROOT = 'ft-clarity-weekly-card';

const FEELING_PATTERNS = [
  ['calm', /\b(?:calm(?:er|ly|ness)?|peaceful|serene|at ease)\b|平静|平靜|安心|穏やか|落ち着/giu],
  ['focused', /\b(?:focus(?:ed|ing)?|concentrat(?:ed|ing)|attentive)\b|专注|專注|集中/giu],
  ['relaxed', /\b(?:relax(?:ed|ing)?|looser)\b|放松|放鬆|松弛|鬆弛|リラックス|ほっと/giu],
  ['clear', /\b(?:clear(?:er)?|clarity)\b|清晰|清楚|すっきり|はっきり/giu],
  ['scattered', /\b(?:scattered|distracted|unfocused)\b|分心|走神|思绪纷乱|思绪分散|気が散|散漫/giu],
  ['restless', /\b(?:restless|tense|anxious|stressed|worried|uneasy)\b|焦虑|焦慮|紧张|緊張|不安|烦躁|イライラ|そわそわ|落ち着(?:か|け)ない/giu],
  ['tired', /\b(?:tired|exhausted|sleepy|fatigued)\b|疲惫|疲憊|疲劳|疲勞|累了|很累|疲れ|眠い/giu],
  ['heavy', /\b(?:heavy|overwhelmed|sad)\b|沉重|难过|難過|悲しい|重たい/giu],
  ['curious', /\b(?:curious|interested)\b|好奇|興味/giu]
];

function normalizeLocale(value) {
  const tag = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (tag === 'ja' || /^ja[-_]/.test(tag)) return 'ja';
  if (tag === 'zh' || /^zh[-_]/.test(tag)) return 'zh';
  return 'en';
}

function timeOf(value) {
  let ms = NaN;
  if (typeof value === 'number') ms = value;
  else if (value instanceof Date) ms = value.getTime();
  else if (typeof value === 'string' && value.trim()) ms = Date.parse(value);
  if (!Number.isFinite(ms)) return NaN;
  return Number.isFinite(new Date(ms).getTime()) ? ms : NaN;
}

function unwrap(records) {
  if (typeof records === 'string') {
    try { records = JSON.parse(records); } catch { return []; }
  }
  if (Array.isArray(records)) return records;
  if (records && typeof records === 'object' && Array.isArray(records.moments)) return records.moments;
  return [];
}

function emptySummary(windowDays = 7) {
  return {
    windowDays,
    totalMoments: 0,
    pairedMoments: 0,
    shifts: [],
    postPracticeFeelings: [],
    practiceTypes: [],
    recentNotes: []
  };
}

function detectFeelings(text) {
  const found = [];
  const clauses = text.replace(/[’]/g, "'")
    .split(/[.,;!?。，、；！？]+|\bbut\b|\bnow\b|但是|不过|けど/iu).filter(Boolean);
  for (const clause of clauses) {
    const matches = [];
    for (const [feeling, pattern] of FEELING_PATTERNS) {
      for (const m of clause.matchAll(pattern)) {
        const start = m.index || 0;
        const before = clause.slice(0, start);
        const after = clause.slice(start + m[0].length);
        const negatedEn = /\b(?:not|never|no|without|hardly|don't|doesn't|didn't|isn't|wasn't|aren't|weren't|can't|cannot|couldn't|won't|less)\s+(?:(?:feel(?:ing)?|felt|so|very|really|much|quite|entirely|fully|at all|a|bit|too|be|been|being|particularly)\s+){0,4}$/i.test(before);
        const negatedZh = /(?:不|没|沒|没有|沒有|不太|并不|无法|無法|不再)$/u.test(before);
        const negatedJa = /^(?:ではな|じゃな|ではありま|かな|けな|できな|していな|ていな)/u.test(after) ||
          (/あまり/u.test(before) && /ない|ません/u.test(after));
        if (!negatedEn && !negatedZh && !negatedJa) matches.push({ feeling, start });
      }
    }
    matches.sort((a, b) => a.start - b.start);
    for (const m of matches) if (!found.includes(m.feeling)) found.push(m.feeling);
  }
  return found;
}

function brief(text, max = 120) {
  const chars = Array.from(text);
  return chars.length > max ? chars.slice(0, max - 1).join('').trimEnd() + '…' : text;
}

function add(map, key, value = key) {
  const existing = map.get(key);
  if (existing) existing.frequency += 1;
  else map.set(key, { value, frequency: 1 });
}

function common(map, limit) {
  return Array.from(map.values())
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, limit)
    .map((entry) => entry.value);
}

/**
 * Pure read-only aggregation. Both ends of the time window are inclusive.
 * @param {unknown} records
 * @param {{ nowMs?: number, windowDays?: number, locale?: string }} [options]
 */
export function buildClarityMomentsWeeklySummary(records, options = {}) {
  let windowDays = 7;
  try {
    const opts = options || {};
    windowDays = opts.windowDays === undefined ? 7 : opts.windowDays;
    if (typeof windowDays !== 'number' || !Number.isFinite(windowDays) || windowDays <= 0) {
      return emptySummary();
    }
    const nowMs = opts.nowMs === undefined ? Date.now() : timeOf(opts.nowMs);
    if (!Number.isFinite(nowMs)) return emptySummary(windowDays);
    const start = nowMs - windowDays * DAY_MS;
    const list = unwrap(records);
    const valid = [];
    const seen = new Set();

    for (let i = 0; i < list.length; i += 1) {
      try {
        const raw = list[i];
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
        const practiceType = normalizeClarityPracticeType(raw.practiceType);
        const ms = timeOf(raw.createdAt);
        if (!practiceType || !Number.isFinite(ms) || ms < start || ms > nowMs) continue;
        if (raw.beforeText != null && typeof raw.beforeText !== 'string') continue;
        if (raw.afterText != null && typeof raw.afterText !== 'string') continue;
        const beforeText = normalizeClarityMomentText(raw.beforeText);
        const afterText = normalizeClarityMomentText(raw.afterText);
        if (!beforeText && !afterText) continue;
        const locale = normalizeLocale(opts.locale);
        if (
          isClarityMomentCrisis({ beforeText: raw.beforeText, afterText: raw.afterText }, locale) ||
          isClarityMomentCrisis({ beforeText, afterText }, locale)
        ) continue;
        const id = typeof raw.id === 'string' ? raw.id.trim() : '';
        if (id && seen.has(id)) continue;
        if (id) seen.add(id);
        valid.push({ practiceType, ms, createdAt: new Date(ms).toISOString(), beforeText, afterText });
      } catch { /* skip one malformed row */ }
    }

    valid.sort((a, b) => b.ms - a.ms);
    const shifts = new Map();
    const post = new Map();
    const types = new Set();
    let pairedMoments = 0;

    for (const m of valid) {
      types.add(m.practiceType);
      const after = detectFeelings(m.afterText);
      for (const f of after) add(post, f);
      if (m.beforeText && m.afterText) {
        pairedMoments += 1;
        const before = detectFeelings(m.beforeText);
        if (before.length && after.length) {
          const pair = { before: before[0], after: after[0] };
          add(shifts, pair.before + '>' + pair.after, pair);
        }
      }
    }

    return {
      windowDays,
      totalMoments: valid.length,
      pairedMoments,
      shifts: common(shifts, 3),
      postPracticeFeelings: common(post, 3),
      practiceTypes: Array.from(types),
      recentNotes: valid.slice(0, 2).map((m) => ({
        practiceType: m.practiceType,
        createdAt: m.createdAt,
        beforeText: brief(m.beforeText),
        afterText: brief(m.afterText)
      }))
    };
  } catch {
    return emptySummary(typeof windowDays === 'number' && Number.isFinite(windowDays) && windowDays > 0 ? windowDays : 7);
  }
}

const CSS = [
  '.' + ROOT + ' {',
  'box-sizing: border-box; width: 100%; max-width: 100%; min-width: 0;',
  'margin: 14px 0; padding: 20px 22px; border-radius: 18px;',
  'border: 1px solid rgba(180, 152, 108, 0.28);',
  'background: rgba(255, 252, 245, 0.88);',
  '-webkit-backdrop-filter: blur(18px) saturate(1.1);',
  'backdrop-filter: blur(18px) saturate(1.1);',
  'box-shadow: 0 6px 22px rgba(139, 115, 85, 0.08);',
  'color: #4b3c2c; font-family: inherit; font-size: 14px; line-height: 1.65;',
  'text-align: left; overflow-wrap: break-word; word-break: normal;',
  '}',
  '.' + ROOT + ' * { box-sizing: border-box; min-width: 0; }',
  '.' + ROOT + ' p { margin: 0; }',
  '.' + ROOT + ' .ft-cw-title { margin: 0 0 4px; font-size: 17px; font-weight: 650; line-height: 1.45; }',
  '.' + ROOT + ' .ft-cw-muted { color: #75624d; font-size: 13px; }',
  '.' + ROOT + ' .ft-cw-section { margin-top: 16px; padding-top: 14px; border-top: 1px solid rgba(180, 152, 108, 0.2); }',
  '.' + ROOT + ' .ft-cw-section-title { margin: 0 0 8px; font-size: 14px; font-weight: 600; line-height: 1.5; }',
  '.' + ROOT + ' .ft-cw-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }',
  '.' + ROOT + ' .ft-cw-note { padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(180, 152, 108, 0.2); background: rgba(248, 240, 223, 0.55); }',
  '.' + ROOT + ' .ft-cw-gap { margin-top: 8px; }',
  '.' + ROOT + ' .ft-cw-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }',
  '.' + ROOT + ' .ft-cw-btn { max-width: 100%; padding: 8px 16px; border-radius: 999px; font-family: inherit; font-size: 13px; font-weight: 600; line-height: 1.5; cursor: pointer; white-space: normal; -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }',
  '.' + ROOT + ' .ft-cw-primary { background: ' + PRIMARY_BTN_BG + '; color: ' + PRIMARY_BTN_TEXT + '; border: 1px solid ' + PRIMARY_BTN_BORDER + '; }',
  '.' + ROOT + ' .ft-cw-primary:hover { background: ' + PRIMARY_BTN_BG_HOVER + ' !important; }',
  '.' + ROOT + ' .ft-cw-secondary { background: ' + SECONDARY_BTN_BG + '; color: ' + SECONDARY_BTN_TEXT + '; border: 1px solid ' + SECONDARY_BTN_BORDER + '; }',
  '.' + ROOT + ' .ft-cw-secondary:hover { background: ' + SECONDARY_BTN_BG_HOVER + ' !important; }',
  '.' + ROOT + ' .ft-cw-btn:focus-visible { outline: 2px solid rgb(142, 110, 33); outline-offset: 3px; }',
  '.' + ROOT + '[lang|="ja"], .' + ROOT + '[lang|="ja"] * { word-break: auto-phrase; line-break: strict; }',
  '@media (max-width: 480px) { .' + ROOT + ' { padding: 16px; } }'
].join('\n');

/**
 * @param {{
 * container?: HTMLElement,
 * locale?: string,
 * readRecords?: Function,
 * now?: Function | number | Date,
 * onExploreMoments?: Function,
 * onBeginPractice?: Function,
 * targetDocument?: Document,
 * storage?: Storage | null
 * }} [options]
 */
export function createClarityMomentsWeeklySummaryCardUI(options = {}) {
  let opts = {};
  let doc = null;
  let element = null;
  let locale = 'en';
  let destroyed = false;
  let summary = emptySummary();
  let loaded = [];
  let listeners = [];

  const text = (key, vars = {}) => {
    const full = 'T146_K3_' + key;
    const table = slice[locale] || slice.en;
    const value = table[full] ?? slice.en[full] ?? '';
    return value.replace(/\{(\w+)\}/g, (match, name) =>
      Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
    );
  };

  const removeListeners = () => {
    const old = listeners;
    listeners = [];
    for (const { node, type, handler } of old) {
      try { node.removeEventListener(type, handler); } catch { /* continue cleanup */ }
    }
  };

  const clear = () => {
    removeListeners();
    if (!element) return;
    while (element.children.length) {
      element.removeChild(element.children[element.children.length - 1]);
    }
  };

  const currentTime = () => {
    const n = opts.now;
    if (n === undefined || n === null) return Date.now();
    return timeOf(typeof n === 'function' ? n() : n);
  };

  const make = (parent, tag, className, value, name) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = String(value);
    if (name) node.setAttribute('data-part', name);
    parent.appendChild(node);
    return node;
  };

  const section = (name, title) => {
    const node = make(element, 'div', 'ft-cw-section', undefined, name);
    make(node, 'h4', 'ft-cw-section-title', text(title));
    return node;
  };

  const feeling = (id) => text(id.toUpperCase());

  const addButton = (parent, kind, label, callback) => {
    const primary = kind === 'primary';
    const button = make(parent, 'button', 'ft-cw-btn ft-cw-' + kind, text(label),
      primary ? 'begin-practice' : 'explore-moments');
    button.type = 'button';
    button.setAttribute('type', 'button');
    Object.assign(button.style, {
      background: primary ? PRIMARY_BTN_BG : SECONDARY_BTN_BG,
      color: primary ? PRIMARY_BTN_TEXT : SECONDARY_BTN_TEXT,
      border: '1px solid ' + (primary ? PRIMARY_BTN_BORDER : SECONDARY_BTN_BORDER)
    });
    const handler = () => {
      try {
        if (destroyed) return;
        const result = callback();
        if (result && typeof result.then === 'function') Promise.resolve(result).catch(() => {});
      } catch { /* keep the embedded card calm */ }
    };
    button.addEventListener('click', handler);
    listeners.push({ node: button, type: 'click', handler });
  };

  const setHeader = () => {
    element.setAttribute('lang', locale === 'zh' ? 'zh-CN' : locale);
    element.setAttribute('aria-label', text('ARIA'));
    make(element, 'style', '', CSS);
    make(element, 'h3', 'ft-cw-title', text('TITLE'));
    make(element, 'p', 'ft-cw-muted', text('SUBTITLE'));
  };

  const render = () => {
    if (destroyed || !element) return;
    try {
      clear();
      setHeader();
      if (!summary.totalMoments) {
        make(element, 'p', 'ft-cw-section', text('EMPTY'), 'empty');
      } else {
        make(element, 'p', 'ft-cw-section',
          text(summary.totalMoments === 1 ? 'COUNT_ONE' : 'COUNT', { count: summary.totalMoments }), 'count');

        if (summary.shifts.length) {
          const block = section('shifts', 'SHIFTS_TITLE');
          const list = make(block, 'ul', 'ft-cw-list');
          for (const pair of summary.shifts) {
            make(list, 'li', '', text('FEELING_SHIFT', {
              before: feeling(pair.before),
              after: feeling(pair.after)
            }));
          }
          make(block, 'p', 'ft-cw-muted ft-cw-gap', text('SHIFT_NOTE'));
        } else if (summary.pairedMoments > 0) {
          const block = section('shifts', 'SHIFTS_TITLE');
          make(block, 'p', 'ft-cw-muted', text('SHIFT_NOTE'));
        } else {
          make(element, 'p', 'ft-cw-muted ft-cw-gap', text('UNPAIRED'), 'unpaired');
        }

        if (summary.postPracticeFeelings.length) {
          const block = section('post-practice', 'POST_TITLE');
          make(block, 'p', '', text('POST', {
            feelings: summary.postPracticeFeelings.map(feeling).join(locale === 'en' ? ', ' : '、')
          }));
        }

        const block = section('recent-notes', 'NOTES_TITLE');
        const list = make(block, 'ul', 'ft-cw-list');
        for (const note of summary.recentNotes) {
          const item = make(list, 'li', 'ft-cw-note');
          let date = '';
          try {
            date = new Date(note.createdAt).toLocaleDateString(locale === 'zh' ? 'zh-CN' : locale, {
              month: 'short', day: 'numeric'
            });
          } catch { /* date is optional */ }
          const type = text('TYPE_' + note.practiceType.toUpperCase());
          make(item, 'p', 'ft-cw-muted', [type, date].filter(Boolean).join(' · '));
          if (note.beforeText) make(item, 'p', '', text('BEFORE') + (locale === 'en' ? ': ' : '：') + note.beforeText);
          if (note.afterText) make(item, 'p', '', text('AFTER') + (locale === 'en' ? ': ' : '：') + note.afterText);
        }
      }

      const begin = typeof opts.onBeginPractice === 'function';
      const explore = typeof opts.onExploreMoments === 'function';
      if (begin || explore) {
        const actions = make(element, 'div', 'ft-cw-actions', undefined, 'actions');
        if (begin) addButton(actions, 'primary', 'BEGIN', opts.onBeginPractice);
        if (explore) addButton(actions, 'secondary', 'EXPLORE', opts.onExploreMoments);
      }
      make(element, 'p', 'ft-cw-muted ft-cw-gap', text('PRIVACY'));
    } catch {
      summary = emptySummary();
      try {
        clear();
        setHeader();
        make(element, 'p', 'ft-cw-section', text('EMPTY'), 'empty');
      } catch { /* never throw from an embedded card */ }
    }
  };

  const cloneSummary = () => {
    try { return JSON.parse(JSON.stringify(summary)); }
    catch { return emptySummary(); }
  };

  const aggregateLoaded = () => {
    try {
      summary = buildClarityMomentsWeeklySummary(loaded, { nowMs: currentTime(), windowDays: 7, locale });
    } catch {
      loaded = [];
      summary = emptySummary();
    }
  };

  const refresh = () => {
    if (destroyed) return cloneSummary();
    try {
      loaded = [];
      const records = typeof opts.readRecords === 'function'
        ? opts.readRecords()
        : (opts.readRecords == null ? listClarityMoments({ storage: opts.storage, locale }) : []);
      if (records && typeof records.then === 'function') {
        Promise.resolve(records).catch(() => {});
        loaded = [];
      } else {
        loaded = records;
      }
      aggregateLoaded();
      render();
    } catch {
      loaded = [];
      summary = emptySummary();
      try { render(); } catch { /* silent */ }
    }
    return cloneSummary();
  };

  const setLocale = (nextLocale) => {
    if (destroyed) return cloneSummary();
    try {
      locale = normalizeLocale(nextLocale);
      aggregateLoaded();
      render();
    } catch {
      summary = emptySummary();
      try { render(); } catch { /* silent */ }
    }
    return cloneSummary();
  };

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    removeListeners();
    try { if (element) clear(); } catch { /* continue cleanup */ }
    try {
      if (element?.parentNode) element.parentNode.removeChild(element);
      else element?.remove?.();
    } catch { /* silent */ }
    loaded = [];
    summary = emptySummary();
  };

  try {
    opts = options && typeof options === 'object' ? options : {};
    doc = opts.targetDocument || opts.container?.ownerDocument || globalThis.document || null;
    let initial = opts.locale;
    if (initial === undefined) {
      try { initial = doc?.documentElement?.lang || 'en'; } catch { initial = 'en'; }
    }
    locale = normalizeLocale(initial);
    if (doc) {
      element = doc.createElement('section');
      element.className = ROOT;
      element.setAttribute('data-testid', 't146-clarity-weekly-summary');
      refresh();
      if (opts.container && typeof opts.container.appendChild === 'function') {
        opts.container.appendChild(element);
      }
    }
  } catch {
    try {
      if (element) {
        summary = emptySummary();
        render();
      }
    } catch { /* silent */ }
  }

  return { element, refresh, setLocale, getSummary: () => cloneSummary(), destroy };
}
