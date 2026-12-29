/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T145-K2c — embedded, read-only timeline of Inner Capability moments the user confirmed.
 * No scores, levels, ranking or judgment. Nothing here writes to storage or shares content.
 */

import slice from '../locales/slices/inner-capability-timeline-card.json' with { type: 'json' };
import echoSlice from '../locales/slices/inner-capability-echo.json' with { type: 'json' };
import { getInnerCapability } from '../core/innerCapability/innerCapabilityCatalog.js';
import {
  INNER_CAPABILITY_ORIGINS,
  listInnerCapabilityTimeline
} from '../core/innerCapability/innerCapabilityStore.js';
import {
  isInnerCapabilityCrisisText,
  parseInnerCapabilityTime
} from '../core/innerCapability/innerCapabilitySources.js';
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

const ROOT = 'ft-inner-capability-timeline-card';
const DEFAULT_LIMIT = 5;
let instanceCounter = 0;

function normalizeLocale(value) {
  const tag = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (tag === 'ja' || /^ja[-_]/.test(tag)) return 'ja';
  if (tag === 'zh' || /^zh[-_]/.test(tag)) return 'zh';
  return 'en';
}

function intlLocale(locale) {
  return locale === 'zh' ? 'zh-CN' : locale === 'en' ? 'en-US' : 'ja-JP';
}

function translate(locale, key, vars = {}) {
  const full = 'T145_K2C_' + key;
  const value = slice[locale]?.[full] ?? slice.en[full] ?? '';
  return value.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
  );
}

function normalizeLimit(value, fallback = DEFAULT_LIMIT) {
  if (value === Infinity) return Infinity;
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) return value;
  return fallback;
}

function clean(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function timeOf(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = parseInnerCapabilityTime(value);
  if (ms == null || !Number.isFinite(new Date(ms).getTime())) return null;
  return ms;
}

function unwrap(records) {
  if (typeof records === 'string') {
    try { records = JSON.parse(records); } catch { return []; }
  }
  if (Array.isArray(records)) return records;
  if (records && typeof records === 'object' && Array.isArray(records.timeline)) return records.timeline;
  return [];
}

function compare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function capabilityName(id, locale) {
  const capability = getInnerCapability(id);
  if (!capability) return { id: '', name: translate(locale, 'FALLBACK') };
  const key = 'INNER_CAPABILITY_ECHO_CAP_' + capability.id.toUpperCase();
  const localized = echoSlice[locale]?.[key];
  const name = (typeof localized === 'string' && localized) ||
    (locale === 'en' ? capability.name : '') ||
    translate(locale, 'FALLBACK');
  return { id: capability.id, name };
}

function emptyView(locale = 'en', limit = DEFAULT_LIMIT) {
  return { locale, entries: [], total: 0, limit, hasMore: false };
}

const UNCONFIRMED_STATES = ['candidate', 'pending', 'unconfirmed', 'dismissed', 'deleted', 'draft'];

/**
 * Pure view of confirmed moments, newest first.
 * @param {unknown} records
 * @param {{ locale?: string, limit?: number, timeZone?: string }} [options]
 */
export function buildInnerCapabilityTimelineView(records, options = {}) {
  let locale = 'en';
  let limit = DEFAULT_LIMIT;
  try {
    const opts = options && typeof options === 'object' ? options : {};
    locale = normalizeLocale(opts.locale);
    limit = normalizeLimit(opts.limit);
    const list = unwrap(records);
    const formatOptions = { year: 'numeric', month: 'long', day: 'numeric' };
    if (typeof opts.timeZone === 'string' && opts.timeZone) formatOptions.timeZone = opts.timeZone;
    let formatter;
    try {
      formatter = new Intl.DateTimeFormat(intlLocale(locale), formatOptions);
    } catch {
      formatter = new Intl.DateTimeFormat(intlLocale(locale), { year: 'numeric', month: 'long', day: 'numeric' });
    }
    const format = (ms) => formatter.format(new Date(ms));

    const valid = [];
    for (let i = 0; i < list.length; i += 1) {
      try {
        const raw = list[i];
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
        const id = typeof raw.id === 'string' ? raw.id.trim() : '';
        const capabilityId = typeof raw.capabilityId === 'string' ? raw.capabilityId.trim() : '';
        const ms = timeOf(raw.confirmedAt);
        const origin = raw.origin;
        if (!id || !capabilityId || ms == null || !INNER_CAPABILITY_ORIGINS.includes(origin)) continue;
        if (raw.confirmed !== undefined && raw.confirmed !== true) continue;
        if (typeof raw.status === 'string' && UNCONFIRMED_STATES.includes(raw.status.toLowerCase())) continue;

        const capability = capabilityName(capabilityId, locale);
        const entry = {
          id,
          capabilityId: capability.id,
          capabilityName: capability.name,
          origin,
          confirmedAt: new Date(ms).toISOString(),
          formattedDate: format(ms),
          text: '',
          earlier: null
        };
        const quote = (q) => {
          if (!q || typeof q !== 'object' || Array.isArray(q)) return null;
          const text = clean(q.text);
          const at = timeOf(q.at);
          if (!text || at == null) return null;
          return { text, at: new Date(at).toISOString(), formattedDate: format(at), original: q.text };
        };
        const safetyTexts = [];
        if (origin === 'paired_quotes') {
          const earlier = quote(raw.earlier);
          const recent = quote(raw.recent);
          if (!earlier || !recent) continue;
          safetyTexts.push(earlier.original, earlier.text, recent.original, recent.text);
          entry.text = recent.text;
          entry.earlier = {
            text: earlier.text,
            at: earlier.at,
            formattedDate: earlier.formattedDate
          };
        } else {
          if (raw.text != null && typeof raw.text !== 'string') continue;
          entry.text = clean(raw.text);
          if (entry.text) safetyTexts.push(raw.text, entry.text);
        }
        if (safetyTexts.some((line) => isInnerCapabilityCrisisText(line, { locale }))) continue;
        valid.push({ entry, ms, signature: JSON.stringify(entry) });
      } catch { /* skip one malformed entry */ }
    }

    valid.sort((a, b) =>
      (b.ms - a.ms) ||
      compare(a.entry.id, b.entry.id) ||
      compare(a.signature, b.signature)
    );

    const seen = new Set();
    const unique = [];
    for (const item of valid) {
      if (seen.has(item.entry.id)) continue;
      seen.add(item.entry.id);
      unique.push(item.entry);
    }
    const entries = unique.slice(0, limit === Infinity ? unique.length : limit);
    return { locale, entries, total: unique.length, limit, hasMore: entries.length < unique.length };
  } catch {
    return emptyView(locale, limit === Infinity ? DEFAULT_LIMIT : limit);
  }
}

const C = '.' + ROOT;
const CSS = [
  C + ' {',
  'box-sizing: border-box; width: 100%; max-width: 100%; min-width: 0;',
  'margin: 14px 0; padding: 22px 24px; border-radius: 18px;',
  'border: 1px solid rgba(180, 152, 108, 0.28);',
  'background: rgba(255, 252, 245, 0.88);',
  '-webkit-backdrop-filter: blur(18px) saturate(1.1);',
  'backdrop-filter: blur(18px) saturate(1.1);',
  'box-shadow: 0 6px 22px rgba(139, 115, 85, 0.08);',
  'color: #4b3c2c; font-family: inherit; font-size: 14px; line-height: 1.65;',
  'text-align: start; overflow-wrap: break-word; word-break: normal;',
  '}',
  C + ' * { box-sizing: border-box; min-width: 0; }',
  C + ' p, ' + C + ' figure, ' + C + ' blockquote { margin: 0; }',
  C + ' blockquote { padding: 0; border: 0; }',
  C + ' .ft-ict-title { margin: 0 0 4px; font-size: 17px; font-weight: 650; line-height: 1.45; }',
  C + ' .ft-ict-muted { color: #75624d; font-size: 12.5px; }',
  C + ' .ft-ict-count { margin-top: 16px; padding-top: 14px; border-top: 1px solid rgba(180, 152, 108, 0.2); color: #75624d; font-size: 13px; }',
  C + ' .ft-ict-list { position: relative; list-style: none; margin: 16px 0 0; padding: 0 0 0 24px; }',
  C + ' .ft-ict-list::before { content: ""; position: absolute; left: 4px; top: 10px; bottom: 12px; width: 1px; background: linear-gradient(180deg, rgba(180, 152, 108, 0.65), rgba(180, 152, 108, 0.18)); }',
  C + ' .ft-ict-entry { position: relative; margin: 0; padding: 0 0 18px; }',
  C + ' .ft-ict-entry:last-child { padding-bottom: 0; }',
  C + ' .ft-ict-entry::before { content: ""; position: absolute; left: -24px; top: 7px; width: 9px; height: 9px; border-radius: 50%; background: #c6a66d; box-shadow: 0 0 0 3px rgba(198, 166, 109, 0.18); }',
  C + ' .ft-ict-meta { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 12px; }',
  C + ' .ft-ict-capability { margin: 0; font-size: 14.5px; font-weight: 600; line-height: 1.55; }',
  C + ' .ft-ict-quotes { margin-top: 8px; padding: 10px 13px; border-radius: 12px; border: 1px solid rgba(180, 152, 108, 0.2); background: rgba(248, 240, 223, 0.5); display: flex; flex-direction: column; gap: 8px; }',
  C + ' .ft-ict-empty { margin-top: 16px; padding: 16px; border-radius: 12px; background: rgba(248, 240, 223, 0.5); color: #75624d; }',
  C + ' .ft-ict-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }',
  C + ' .ft-ict-select { margin-top: 8px; padding: 4px 12px; font-size: 12px; }',
  C + ' .ft-ict-btn { max-width: 100%; padding: 8px 16px; border-radius: 999px; font-family: inherit; font-size: 13px; font-weight: 600; line-height: 1.5; cursor: pointer; white-space: normal; -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }',
  C + ' .ft-ict-primary { background: ' + PRIMARY_BTN_BG + '; color: ' + PRIMARY_BTN_TEXT + '; border: 1px solid ' + PRIMARY_BTN_BORDER + '; }',
  C + ' .ft-ict-primary:hover { background: ' + PRIMARY_BTN_BG_HOVER + ' !important; }',
  C + ' .ft-ict-secondary { background: ' + SECONDARY_BTN_BG + '; color: ' + SECONDARY_BTN_TEXT + '; border: 1px solid ' + SECONDARY_BTN_BORDER + '; }',
  C + ' .ft-ict-secondary:hover { background: ' + SECONDARY_BTN_BG_HOVER + ' !important; }',
  C + ' .ft-ict-btn:focus-visible { outline: 2px solid rgb(142, 110, 33); outline-offset: 3px; }',
  C + '[lang|="ja"], ' + C + '[lang|="ja"] * { line-break: strict; word-break: normal; overflow-wrap: break-word; }',
  '@supports (word-break: auto-phrase) { ' + C + '[lang|="ja"], ' + C + '[lang|="ja"] * { word-break: auto-phrase; } }',
  C + ' .ft-ict-privacy { margin-top: 16px; }',
  '@media (max-width: 480px) { ' + C + ' { padding: 16px; } }'
].join('\n');


/**
 * @param {{
 * container?: HTMLElement,
 * locale?: string,
 * readEntries?: Function,
 * maxVisible?: number,
 * onOpenPortfolio?: Function,
 * onSelectEntry?: Function,
 * targetDocument?: Document,
 * storage?: Storage | null,
 * timeZone?: string
 * }} [options]
 */
export function createInnerCapabilityTimelineCardUI(options = {}) {
  let opts = {};
  let doc = null;
  let element = null;
  let locale = 'en';
  let maxVisible = DEFAULT_LIMIT;
  let expanded = false;
  let destroyed = false;
  let loaded = [];
  let view = emptyView();
  let listeners = [];
  let timeZone = undefined;
  const listId = 'ft-ict-list-' + (++instanceCounter);

  const text = (key, vars) => translate(locale, key, vars);
  const snapshot = () => {
    try {
      return {
        locale: view.locale,
        entries: JSON.parse(JSON.stringify(view.entries)),
        total: view.total,
        limit: view.limit,
        hasMore: view.hasMore
      };
    } catch {
      return emptyView(locale, maxVisible);
    }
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

  const make = (parent, tag, className, value, name) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = String(value);
    if (name) node.setAttribute('data-part', name);
    parent.appendChild(node);
    return node;
  };

  const addButton = (parent, kind, action, label, callback, extraClass = '') => {
    const primary = kind === 'primary';
    const button = make(parent, 'button',
      'ft-ict-btn ft-ict-' + kind + (extraClass ? ' ' + extraClass : ''), label, action);
    button.type = 'button';
    button.setAttribute('type', 'button');
    button.setAttribute('data-action', action);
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
    return button;
  };

  const header = () => {
    element.setAttribute('lang', locale === 'zh' ? 'zh-CN' : locale);
    element.setAttribute('aria-label', text('ARIA'));
    make(element, 'style', '', CSS);
    make(element, 'h3', 'ft-ict-title', text('TITLE'), 'title');
    make(element, 'p', 'ft-ict-muted', text('SUBTITLE'), 'subtitle');
  };

  const build = () => buildInnerCapabilityTimelineView(loaded, {
    locale,
    limit: expanded ? Infinity : maxVisible,
    timeZone
  });

  const renderEmpty = () => {
    loaded = [];
    expanded = false;
    view = emptyView(locale, maxVisible);
    try {
      clear();
      header();
      make(element, 'p', 'ft-ict-empty', text('EMPTY'), 'empty');
    } catch { /* never throw from an embedded card */ }
  };

  const render = (restoreFocus = false) => {
    if (destroyed || !element) return;
    try {
      clear();
      header();
      if (!view.total) {
        expanded = false;
        make(element, 'p', 'ft-ict-empty', text('EMPTY'), 'empty');
      } else {
        make(element, 'p', 'ft-ict-count',
          text(view.total === 1 ? 'COUNT_ONE' : 'COUNT', { count: view.total }), 'count');
        const list = make(element, 'ol', 'ft-ict-list', undefined, 'timeline');
        list.setAttribute('id', listId);
        list.id = listId;
        for (const entry of view.entries) {
          const item = make(list, 'li', 'ft-ict-entry', undefined, 'entry');
          item.setAttribute('data-entry-id', entry.id);
          const meta = make(item, 'div', 'ft-ict-meta');
          make(meta, 'h4', 'ft-ict-capability', entry.capabilityName, 'capability');
          const time = make(meta, 'time', 'ft-ict-muted', text('CONFIRMED_ON') + entry.formattedDate, 'date');
          time.setAttribute('datetime', entry.confirmedAt);
          const quotes = make(item, 'div', 'ft-ict-quotes');
          if (entry.earlier) {
            const before = make(quotes, 'figure', '', undefined, 'earlier');
            make(before, 'figcaption', 'ft-ict-muted',
              text('EARLIER') + ' · ' + entry.earlier.formattedDate);
            make(before, 'blockquote', '', entry.earlier.text);
            const recent = make(quotes, 'figure', '', undefined, 'recent');
            make(recent, 'figcaption', 'ft-ict-muted', text('RECENT'));
            make(recent, 'blockquote', '', entry.text, 'text');
          } else if (entry.text) {
            make(quotes, 'p', '', entry.text, 'text');
          } else {
            make(quotes, 'p', 'ft-ict-muted', text('SELF'), 'text');
          }
          if (typeof opts.onSelectEntry === 'function') {
            const select = addButton(item, 'secondary', 'select-entry', text('SELECT'),
              () => opts.onSelectEntry(JSON.parse(JSON.stringify(entry))), 'ft-ict-select');
            select.setAttribute('aria-label',
              text('SELECT') + ' · ' + entry.capabilityName + ' · ' + entry.formattedDate);
          }
        }
      }

      const canToggle = view.total > maxVisible;
      const canPortfolio = typeof opts.onOpenPortfolio === 'function';
      if (canToggle || canPortfolio) {
        const actions = make(element, 'div', 'ft-ict-actions', undefined, 'actions');
        if (canToggle) {
          const toggle = addButton(actions, 'secondary', 'toggle',
            text(expanded ? 'SHOW_LESS' : 'SHOW_MORE'), () => {
              expanded = !expanded;
              try {
                view = build();
                render(true);
              } catch {
                renderEmpty();
              }
            });
          toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
          if (view.total) toggle.setAttribute('aria-controls', listId);
          if (restoreFocus && typeof toggle.focus === 'function') {
            try { toggle.focus({ preventScroll: true }); } catch { /* optional focus */ }
          }
        }
        if (canPortfolio) {
          addButton(actions, 'primary', 'open-portfolio', text('PORTFOLIO'),
            () => opts.onOpenPortfolio());
        }
      }
      make(element, 'p', 'ft-ict-muted ft-ict-privacy', text('PRIVACY'), 'privacy');
    } catch {
      renderEmpty();
    }
  };

  const readDefault = () => {
    let storage;
    try {
      storage = opts.storage !== undefined ? opts.storage : (globalThis.localStorage ?? null);
    } catch {
      return [];
    }
    if (!storage || typeof storage.getItem !== 'function') return [];
    const readOnly = Object.freeze({ getItem: (key) => storage.getItem(key) });
    return listInnerCapabilityTimeline(readOnly);
  };

  const refresh = () => {
    if (destroyed) return snapshot();
    try {
      loaded = [];
      let records;
      if (opts.readEntries !== undefined && opts.readEntries !== null) {
        records = typeof opts.readEntries === 'function' ? opts.readEntries() : [];
      } else {
        records = readDefault();
      }
      if (records && typeof records.then === 'function') {
        Promise.resolve(records).catch(() => {});
        records = [];
      }
      // Keep an independent, sanitized copy of valid confirmed records only.
      loaded = unwrap(records);
      const all = buildInnerCapabilityTimelineView(loaded, { locale, limit: Infinity, timeZone });
      loaded = all.entries.map((entry) => {
        const row = {
          id: entry.id,
          capabilityId: entry.capabilityId || 'unknown',
          confirmedAt: entry.confirmedAt,
          origin: entry.origin
        };
        if (entry.origin === 'paired_quotes') {
          row.earlier = { text: entry.earlier.text, at: entry.earlier.at };
          row.recent = { text: entry.text, at: entry.confirmedAt };
        } else if (entry.text) {
          row.text = entry.text;
        }
        return row;
      });
      if (all.total <= maxVisible) expanded = false;
      view = build();
      render();
    } catch {
      if (element) renderEmpty();
      else {
        loaded = [];
        view = emptyView(locale, maxVisible);
      }
    }
    return snapshot();
  };

  const setLocale = (nextLocale) => {
    if (destroyed) return snapshot();
    try {
      locale = normalizeLocale(nextLocale);
      view = build();
      render();
    } catch {
      if (element) renderEmpty();
    }
    return snapshot();
  };

  const getTimeline = () => {
    try { return snapshot(); } catch { return emptyView(); }
  };

  const destroy = () => {
    try {
      if (destroyed) return;
      destroyed = true;
      removeListeners();
      try { clear(); } catch { /* continue removing the root */ }
      try {
        if (element?.parentNode) element.parentNode.removeChild(element);
        else element?.remove?.();
      } catch { /* silent */ }
      loaded = [];
      view = emptyView(locale, maxVisible);
    } catch { /* silent */ }
  };

  try {
    opts = options && typeof options === 'object' ? options : {};
    doc = opts.targetDocument || opts.container?.ownerDocument || globalThis.document || null;
    let initial = opts.locale;
    if (initial === undefined) {
      try { initial = doc?.documentElement?.lang || 'en'; } catch { initial = 'en'; }
    }
    locale = normalizeLocale(initial);
    maxVisible = normalizeLimit(
      typeof opts.maxVisible === 'number' && Number.isInteger(opts.maxVisible) && opts.maxVisible > 0
        ? opts.maxVisible : DEFAULT_LIMIT
    );
    timeZone = typeof opts.timeZone === 'string' ? opts.timeZone : undefined;
    if (doc) {
      element = doc.createElement('section');
      element.className = ROOT;
      element.setAttribute('data-testid', 't145-inner-capability-timeline');
      refresh();
      if (opts.container && typeof opts.container.appendChild === 'function') {
        opts.container.appendChild(element);
      }
    }
  } catch {
    try { if (element) renderEmpty(); } catch { /* silent */ }
  }

  return { element, refresh, setLocale, getTimeline, destroy };
}
