/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T154-K2a · The Quiet Circle compact homepage left-rail card.
 * Display-only companion presence; public fields are copied by whitelist.
 * No storage or network access. Formal mounting belongs to T154-K2b.
 */

import slice from '../locales/slices/quiet-circle-shared-practice.json' with { type: 'json' };
import { getLocale, onLocaleChange } from '../locales/i18n.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

export const QUIET_CIRCLE_PRESENCE_STATES = Object.freeze(['sitting', 'breathing', 'reflecting', 'finished']);
export const QUIET_CIRCLE_DURATIONS = Object.freeze([5, 10, 20]);
export const QUIET_CIRCLE_HOME_CLASS = 'qc-shared-home';
const MAX_SEATS = 4;

const STATE_KEYS = {
  sitting: 'SITTING',
  breathing: 'BREATHING',
  reflecting: 'REFLECTING',
  finished: 'FINISHED'
};
const PRIVATE_FIELDS = ['confideText', 'journalText', 'crisisText', 'privateNote', 'diaryText'];
const ignored = () => {};

export function qcObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function qcCount(value) {
  if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+$/.test(value.trim()))) return 0;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function first(...values) {
  return values.find((v) => v !== undefined && v !== null);
}

/** Collect private strings only to reject accidental copies in public fields. */
export function qcPrivateTexts(...sources) {
  const found = new Set();
  for (const source of sources) {
    const o = qcObject(source);
    for (const field of PRIVATE_FIELDS) {
      if (typeof o[field] === 'string' && o[field].trim()) found.add(o[field].trim());
    }
  }
  return found;
}

export function qcPublicText(value, privateTexts = new Set(), limit = 240) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  for (const secret of privateTexts) {
    if (text.includes(secret)) return '';
  }
  return Array.from(text).slice(0, limit).join('');
}

export function qcIsPrivate(value) {
  const o = qcObject(value);
  return o.isPublic === false || o.private === true || o.isPrivate === true ||
    o.visibility === 'private' || o.type === 'confide' || o.type === 'journal' || o.type === 'crisis';
}

export function normalizeQuietCircleLocale(locale) {
  const tag = String(locale || 'en').toLowerCase();
  if (tag.startsWith('ja')) return 'ja';
  if (tag.startsWith('zh')) return 'zh';
  return 'en';
}

/** Locale and translation adapter shared by the Quiet Circle components. */
export function createQuietCircleI18n(options = {}, onChange = ignored) {
  let locale = options.locale;
  let customT = typeof options.t === 'function' ? options.t : null;
  let get = typeof options.getLocale === 'function'
    ? options.getLocale
    : (typeof options.localeResolver === 'function' ? options.localeResolver : null);
  if (typeof locale === 'function') {
    get = locale;
    locale = undefined;
  }

  const current = () => {
    if (locale !== undefined && locale !== null) return normalizeQuietCircleLocale(locale);
    try {
      return normalizeQuietCircleLocale(get ? get() : getLocale());
    } catch {
      return 'en';
    }
  };

  const translate = (shortKey, params = {}) => {
    const key = 'QUIET_CIRCLE_SHARED_' + shortKey;
    const lang = current();
    let value = null;
    if (customT) {
      try {
        const custom = customT(key, params);
        if (typeof custom === 'string' && custom && custom !== key) value = custom;
      } catch {
        value = null;
      }
    }
    if (value === null) value = slice[lang]?.[key] ?? slice.en[key] ?? key;
    return String(value).replace(/\{(\w+)\}/g, (m, name) =>
      Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : m
    );
  };

  let unsubscribe = null;
  if (locale === undefined || locale === null) {
    if (!get) {
      const off = onLocaleChange(() => onChange());
      if (typeof off === 'function') unsubscribe = off;
    }
  }

  return {
    current,
    translate,
    update(next = {}) {
      if (typeof next.locale === 'string') {
        locale = next.locale;
        unsubscribe?.();
        unsubscribe = null;
      } else if (typeof next.locale === 'function') {
        get = next.locale;
        locale = undefined;
        unsubscribe?.();
        unsubscribe = null;
      }
      if ('t' in next) customT = typeof next.t === 'function' ? next.t : null;
    },
    destroy() {
      unsubscribe?.();
      unsubscribe = null;
    }
  };
}

export function qcElement(doc, tag, className = '', content = '') {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (content !== '') el.textContent = String(content);
  return el;
}

export function qcListeners() {
  const entries = [];
  return {
    add(target, type, fn) {
      if (!target?.addEventListener) return;
      target.addEventListener(type, fn);
      entries.push([target, type, fn]);
    },
    clear() {
      for (const [target, type, fn] of entries.splice(0)) target.removeEventListener(type, fn);
    }
  };
}

export function qcInvoke(fn, ...args) {
  if (typeof fn !== 'function') return;
  try {
    const result = fn(...args);
    if (result && typeof result.catch === 'function') result.catch(ignored);
  } catch {
    // Integration errors must not leave the quiet UI blocked.
  }
}

export function qcSharedCss(scope) {
  return `
${scope}, ${scope} * { box-sizing: border-box; }
${scope} [hidden] { display: none !important; }
${scope} button {
  font-family: inherit;
  font-weight: 500;
  line-height: 1.3;
  padding: 9px 14px;
  border-radius: 12px;
  cursor: pointer;
  pointer-events: auto;
}
${scope} button.qc-shared-primary {
  background: ${PRIMARY_BTN_BG};
  color: ${PRIMARY_BTN_TEXT};
  border: 1px solid ${PRIMARY_BTN_BORDER};
  font-weight: 600;
  box-shadow: 0 3px 10px rgba(142, 110, 33, 0.16);
}
${scope} button.qc-shared-primary:hover:not(:disabled) { background: ${PRIMARY_BTN_BG_HOVER}; }
${scope} button.qc-shared-secondary {
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  border: 1px solid rgba(165, 130, 46, 0.30);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
${scope} button.qc-shared-secondary:hover:not(:disabled) { background: ${SECONDARY_BTN_BG_HOVER}; }
${scope} button:disabled { cursor: default; }
${scope} button:focus-visible,
${scope} input:focus-visible { outline: 2px solid rgb(142, 110, 33); outline-offset: 2px; }
${scope}:lang(ja) { line-break: strict; }
`;
}

export function quietCircleHomeRailCardCss() {
  const c = '.' + QUIET_CIRCLE_HOME_CLASS;
  return `
${c} {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  gap: 6px;
  width: 100%;
  min-width: 0;
  max-width: 420px;
  max-height: min(190px, 22vh);
  margin: 0;
  padding: 10px 12px;
  overflow-x: hidden;
  overflow-y: auto;
  border-radius: 18px;
  border: 1px solid rgba(165, 130, 46, 0.30);
  background: rgba(255, 252, 245, 0.82);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: 0 6px 20px rgba(142, 110, 33, 0.10), 0 0 14px rgba(198, 164, 91, 0.10);
  color: #3a2f26;
  font-family: var(--font-family, system-ui, -apple-system, sans-serif);
  font-size: 12px;
  line-height: 1.3;
  pointer-events: auto;
  isolation: isolate;
}
${qcSharedCss(c)}
${c} > * { flex-shrink: 0; }
${c} .qc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
${c} .qc-title {
  margin: 0;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
${c} .qc-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin: 0;
}
${c} .qc-stat {
  display: flex;
  align-items: baseline;
  gap: 5px;
  min-width: 0;
  color: #5c4b3c;
}
${c} .qc-stat-label { font-size: 11px; line-height: 1.2; overflow-wrap: anywhere; }
${c} .qc-stat-value {
  order: 1;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #3a2f26;
  font-variant-numeric: tabular-nums;
}
${c} .qc-seats {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 20px;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: hidden;
}
${c} .qc-seat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 25%;
  padding: 2px 5px;
  border-radius: 999px;
  background: rgba(239, 226, 203, 0.60);
  color: #5c4b3c;
  font-size: 11px;
  user-select: none;
  cursor: default;
}
${c} .qc-glow {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #c7a454;
  box-shadow: 0 0 6px 2px rgba(198, 160, 77, 0.38);
}
${c} .qc-seat[data-presence="breathing"] .qc-glow {
  background: #dcbc80;
  border: 1px solid #b79449;
}
${c} .qc-seat[data-presence="reflecting"] .qc-glow {
  background: #bb9275;
  border-radius: 3px;
  box-shadow: 0 0 6px 2px rgba(187, 146, 117, 0.32);
}
${c} .qc-seat[data-presence="finished"] .qc-glow {
  background: transparent;
  border: 1.5px solid #a68d65;
  box-shadow: none;
}
${c} .qc-seat-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
${c} .qc-greeting {
  margin: 0;
  color: #5c4b3c;
  font-size: 11.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Empty-seat subcopy ("A quiet seat is waiting whenever you're ready.") wraps
   gently onto a second line instead of being cut to "…you're rea...". */
${c} .qc-empty {
  margin: 0;
  color: #5c4b3c;
  font-size: 11.5px;
  max-width: 100%;
  overflow: visible;
  text-overflow: clip;
  white-space: normal;
  line-height: 1.45;
  text-wrap: pretty;
}
${c} .qc-empty .qc-seat-name {
  overflow: visible;
  text-overflow: clip;
  white-space: normal;
  overflow-wrap: break-word;
  line-height: 1.45;
}
${c} .qc-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
${c} .qc-durations {
  display: flex;
  gap: 3px;
  flex: 0 0 auto;
}
${c} button {
  padding: 4px 6px;
  min-height: 26px;
  border-radius: 10px;
  font-size: 11px;
  white-space: nowrap;
}
${c} .qc-open {
  flex: 0 0 auto;
  min-height: 22px;
  padding: 2px 7px;
  font-size: 10.5px;
}
${c} .qc-join {
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.qc-shared-home button.qc-duration {
  flex: 1 0 auto;
  padding: 4px 5px;
}
${c} button.qc-duration[aria-pressed="true"] {
  background: rgba(235, 216, 171, 0.92);
  border-color: rgb(165, 130, 46);
  color: #3a2f26;
  font-weight: 700;
  box-shadow: inset 0 0 0 1px rgba(165, 130, 46, 0.18);
}
`;
}

function sanitizeHome(raw) {
  const s = qcObject(raw);
  const privateTexts = qcPrivateTexts(s);
  const source = [s.companions, s.participants, s.presenceStates].find(Array.isArray) || [];
  const companions = [];
  for (const item of source) {
    if (!item || typeof item !== 'object' || qcIsPrivate(item)) continue;
    const state = first(item.presenceState, item.status, item.state);
    if (!QUIET_CIRCLE_PRESENCE_STATES.includes(state)) continue;
    const secrets = qcPrivateTexts(s, item);
    const name = qcPublicText(first(item.displayName, item.nickname, item.name), secrets, 24);
    companions.push({ name, state });
    if (companions.length >= MAX_SEATS) break;
  }
  const active = qcObject(s.activeSession);
  const activeDuration = QUIET_CIRCLE_DURATIONS.includes(active.durationMin) ? active.durationMin : null;
  const hasActiveSession = s.hasActiveSession === true || (s.activeSession != null && typeof s.activeSession === 'object' && s.activeSession.active !== false);
  const out = {
    visitedToday: qcCount(first(s.visitedToday, s.todayVisitors, s.visitorsToday)),
    sittingNow: qcCount(first(s.sittingNow, s.practicingNow, s.activeCount)),
    companions,
    greeting: qcPublicText(s.greeting, privateTexts, 160),
    hasActiveSession,
    activeDuration: hasActiveSession ? activeDuration : null
  };
  return out;
}

/** Reuse the same root across remounts on one container. */
const mountedCards = new WeakMap();

export class QuietCircleHomeRailCardUI {
  constructor(containerOrOptions = null, options = {}) {
    let container = containerOrOptions;
    let opts = options || {};
    if (container && !container.ownerDocument && !container.createElement && typeof container === 'object' && container.nodeType === undefined) {
      opts = container;
      container = opts.container || opts.host || null;
    }
    const doc = opts.document || opts.doc || container?.ownerDocument ||
      (typeof document !== 'undefined' ? document : null);
    if (!doc) throw new Error('Quiet Circle card requires a document');

    const previous = container ? mountedCards.get(container) : null;
    let reusable = null;
    if (previous) {
      previous._dispose(true);
      reusable = previous.root;
    }

    this.container = container;
    this.doc = doc;
    this.destroyed = false;
    this.listeners = qcListeners();
    this.onJoinSitTogether = opts.onJoinSitTogether;
    this.onOpenCircle = opts.onOpenCircle;

    const initial = opts.state ? { ...opts, ...opts.state } : opts;
    this.data = sanitizeHome(initial);
    this.durationMin = QUIET_CIRCLE_DURATIONS.includes(initial.durationMin) ? initial.durationMin : 10;

    // A reused root keeps its position in the container; all of its children are rebuilt once.
    const root = reusable || qcElement(doc, 'section');
    while (root.children.length) root.removeChild(root.children[0]);
    root.className = QUIET_CIRCLE_HOME_CLASS;
    root.setAttribute('data-testid', 'quiet-circle-home-rail-card');
    this.root = root;
    this.element = root;

    const style = qcElement(doc, 'style', '', quietCircleHomeRailCardCss());
    root.appendChild(style);

    const head = qcElement(doc, 'div', 'qc-head');
    this.heading = qcElement(doc, 'h3', 'qc-title');
    this.openButton = this._button('qc-shared-secondary qc-open', 'open-circle');
    head.appendChild(this.heading);
    head.appendChild(this.openButton);

    const stats = qcElement(doc, 'dl', 'qc-stats');
    const makeStat = (name) => {
      const wrap = qcElement(doc, 'div', 'qc-stat');
      const label = qcElement(doc, 'dt', 'qc-stat-label');
      const value = qcElement(doc, 'dd', 'qc-stat-value');
      wrap.setAttribute('data-qc', name);
      wrap.appendChild(label);
      wrap.appendChild(value);
      stats.appendChild(wrap);
      return { label, value };
    };
    this.visited = makeStat('visited-today');
    this.sitting = makeStat('sitting-now');

    this.seats = qcElement(doc, 'ul', 'qc-seats');
    this.greeting = qcElement(doc, 'p', 'qc-greeting');

    const actions = qcElement(doc, 'div', 'qc-actions');
    this.durationGroup = qcElement(doc, 'div', 'qc-durations');
    this.durationGroup.setAttribute('role', 'group');
    this.durationButtons = new Map();
    for (const minutes of QUIET_CIRCLE_DURATIONS) {
      const btn = this._button('qc-shared-secondary qc-duration', 'duration-' + minutes);
      this.durationButtons.set(minutes, btn);
      this.durationGroup.appendChild(btn);
      this.listeners.add(btn, 'click', () => {
        if (this.destroyed || this.data.activeDuration !== null) return;
        this.durationMin = minutes;
        this._render();
      });
    }
    this.joinButton = this._button('qc-shared-primary qc-join', 'join-sit-together');
    actions.appendChild(this.durationGroup);
    actions.appendChild(this.joinButton);

    for (const child of [head, stats, this.seats, this.greeting, actions]) root.appendChild(child);

    this.listeners.add(this.joinButton, 'click', () => {
      if (this.destroyed) return;
      const durationMin = this.data.activeDuration ?? this.durationMin;
      qcInvoke(this.onJoinSitTogether, { durationMin });
    });
    this.listeners.add(this.openButton, 'click', () => {
      if (this.destroyed) return;
      qcInvoke(this.onOpenCircle);
    });

    this.i18n = createQuietCircleI18n(opts, () => this._render());
    if (container) {
      if (root.parentNode !== container) {
        const before = opts.before;
        if (before && before.parentNode === container) container.insertBefore(root, before);
        else container.appendChild(root);
      }
      mountedCards.set(container, this);
    }
    this._render();
  }

  _button(className, name) {
    const btn = qcElement(this.doc, 'button', className);
    btn.setAttribute('type', 'button');
    btn.type = 'button';
    btn.setAttribute('data-qc', name);
    return btn;
  }

  /** Patch public state. Unknown and private fields are ignored. */
  update(next = {}) {
    if (this.destroyed || !next || typeof next !== 'object') return this;
    this.i18n.update(next);
    const previous = this.data;
    const merged = { ...previous };
    const incoming = qcObject(next);

    if (['visitedToday', 'todayVisitors', 'visitorsToday'].some((k) => k in incoming)) {
      merged.visitedToday = first(incoming.visitedToday, incoming.todayVisitors, incoming.visitorsToday);
    }
    if (['sittingNow', 'practicingNow', 'activeCount'].some((k) => k in incoming)) {
      merged.sittingNow = first(incoming.sittingNow, incoming.practicingNow, incoming.activeCount);
    }
    if (['companions', 'participants', 'presenceStates'].some((k) => k in incoming)) {
      const fresh = sanitizeHome(incoming);
      merged.companions = fresh.companions;
    }
    if ('greeting' in incoming) merged.greeting = incoming.greeting;
    if ('activeSession' in incoming || 'hasActiveSession' in incoming) {
      merged.activeSession = incoming.activeSession ?? null;
      merged.hasActiveSession = incoming.hasActiveSession === true;
    } else if (previous.hasActiveSession) {
      merged.hasActiveSession = true;
      merged.activeSession = previous.activeDuration !== null ? { durationMin: previous.activeDuration } : {};
    }
    if (QUIET_CIRCLE_DURATIONS.includes(incoming.durationMin)) this.durationMin = incoming.durationMin;

    for (const field of PRIVATE_FIELDS) {
      if (field in incoming) merged[field] = incoming[field];
    }
    this.data = sanitizeHome(merged);
    this._render();
    return this;
  }

  setLocale(locale) {
    if (this.destroyed) return;
    this.i18n.update({ locale });
    this._render();
  }

  mount(container = this.container) {
    if (this.destroyed || !container) return this;
    const other = mountedCards.get(container);
    if (other && other !== this) other.destroy();
    if (this.container && this.container !== container && mountedCards.get(this.container) === this) {
      mountedCards.delete(this.container);
    }
    this.container = container;
    if (this.root.parentNode !== container) {
      this.root.parentNode?.removeChild(this.root);
      container.appendChild(this.root);
    }
    mountedCards.set(container, this);
    return this;
  }

  _render() {
    if (this.destroyed) return;
    const tr = this.i18n.translate;
    const lang = this.i18n.current();
    this.root.setAttribute('lang', lang);
    this.root.setAttribute('aria-label', tr('TITLE'));
    this.heading.textContent = tr('TITLE');
    this.openButton.textContent = tr('OPEN_CIRCLE');

    this.visited.label.textContent = tr('VISITED_TODAY');
    this.visited.value.textContent = String(this.data.visitedToday);
    this.sitting.label.textContent = tr('SITTING_NOW');
    this.sitting.value.textContent = String(this.data.sittingNow);

    // Reuse seat nodes where possible; seats never receive listeners.
    const companions = this.data.companions;
    this.seats.setAttribute('aria-label', tr('COMPANIONS'));
    const wanted = Math.max(1, companions.length);
    while (this.seats.children.length > wanted) {
      this.seats.removeChild(this.seats.children[this.seats.children.length - 1]);
    }
    while (this.seats.children.length < wanted) {
      const li = qcElement(this.doc, 'li');
      const glow = qcElement(this.doc, 'span', 'qc-glow');
      glow.setAttribute('aria-hidden', 'true');
      const name = qcElement(this.doc, 'span', 'qc-seat-name');
      li.appendChild(glow);
      li.appendChild(name);
      this.seats.appendChild(li);
    }
    if (!companions.length) {
      const li = this.seats.children[0];
      li.className = 'qc-empty';
      li.removeAttribute?.('data-presence');
      li.removeAttribute?.('aria-label');
      li.removeAttribute?.('role');
      li.children[0].hidden = true;
      li.children[0].setAttribute('hidden', '');
      li.children[1].textContent = tr('NO_COMPANIONS');
    } else {
      companions.forEach((person, index) => {
        const li = this.seats.children[index];
        const description = tr('SEAT', {
          name: person.name || tr('COMPANION'),
          state: tr(STATE_KEYS[person.state])
        });
        li.className = 'qc-seat';
        li.setAttribute('data-presence', person.state);
        li.setAttribute('role', 'listitem');
        li.setAttribute('aria-label', description);
        li.children[0].hidden = false;
        li.children[0].removeAttribute?.('hidden');
        li.children[1].textContent = person.name || tr(STATE_KEYS[person.state]);
      });
    }

    const greeting = this.data.greeting || tr('GREETING');
    this.greeting.textContent = greeting;

    this.durationGroup.setAttribute('aria-label', tr('DURATION'));
    const selected = this.data.activeDuration ?? this.durationMin;
    for (const [minutes, btn] of this.durationButtons) {
      btn.textContent = tr('MINUTES', { minutes });
      btn.setAttribute('aria-pressed', String(minutes === selected));
      btn.disabled = this.data.activeDuration !== null && minutes !== selected;
    }
    const joinLabel = tr(this.data.hasActiveSession ? 'JOIN_SIT' : 'SIT_TOGETHER');
    this.joinButton.textContent = joinLabel;
    const joinDescription = this.data.hasActiveSession ? joinLabel + ' · ' + tr('SIT_TOGETHER') : joinLabel;
    this.joinButton.setAttribute('aria-label', joinDescription);
  }

  _dispose(keepRoot = false) {
    if (this.destroyed) return;
    this.destroyed = true;
    this.listeners.clear();
    this.i18n?.destroy();
    this.onJoinSitTogether = null;
    this.onOpenCircle = null;
    if (this.container && mountedCards.get(this.container) === this) mountedCards.delete(this.container);
    if (!keepRoot) {
      if (this.root.parentNode) this.root.parentNode.removeChild(this.root);
      else this.root.remove?.();
    }
  }

  destroy() {
    this._dispose(false);
  }
}

export function createQuietCircleHomeRailCardUI(container, options) {
  return new QuietCircleHomeRailCardUI(container, options);
}
