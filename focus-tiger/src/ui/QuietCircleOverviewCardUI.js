/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T154-K2d · The Quiet Circle overview card.
 * A gentle, display-only overview of the circle: visited today, sitting together now,
 * public seats and the four silent presence states, plus 5 / 10 / 20 minute
 * Sit Together entries whose callbacks belong to the caller.
 * Mounted by FocusCirclePanelUI while the My circle panel is open.
 * No storage, no network, no ranking, streaks, points or personal comparison.
 */

import slice from '../locales/slices/quiet-circle-overview-card.json' with { type: 'json' };
import { getLocale, onLocaleChange } from '../locales/i18n.js';
import {
  qcObject,
  qcCount,
  qcPrivateTexts,
  qcPublicText,
  qcIsPrivate,
  qcElement,
  qcListeners,
  qcInvoke,
  qcSharedCss,
  normalizeQuietCircleLocale,
  QUIET_CIRCLE_PRESENCE_STATES,
  QUIET_CIRCLE_DURATIONS
} from './QuietCircleHomeRailCardUI.js';

export { QUIET_CIRCLE_PRESENCE_STATES, QUIET_CIRCLE_DURATIONS };
export const QUIET_CIRCLE_OVERVIEW_CLASS = 'qc-overview';
const MAX_SEATS = 12;
const KEY_PREFIX = 'QUIET_CIRCLE_OVERVIEW_';

const STATE_KEYS = {
  sitting: 'SITTING',
  breathing: 'BREATHING',
  reflecting: 'REFLECTING',
  finished: 'FINISHED'
};
const PRIVATE_FIELDS = ['confideText', 'journalText', 'crisisText', 'privateNote', 'diaryText'];
const ignored = () => {};

function first(...values) {
  return values.find((v) => v !== undefined && v !== null);
}

function hasAny(obj, keys) {
  return keys.some((k) => k in obj);
}

/** Locale adapter for the overview slice; follows the app locale unless overridden. */
function createOverviewI18n(options, onChange) {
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
    const key = KEY_PREFIX + shortKey;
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

export function quietCircleOverviewCardCss() {
  const c = '.' + QUIET_CIRCLE_OVERVIEW_CLASS;
  return `
${c} {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  min-width: 0;
  max-width: 560px;
  margin: 0;
  padding: 20px 22px;
  border-radius: 22px;
  border: 1px solid rgba(165, 130, 46, 0.28);
  background:
    linear-gradient(180deg, rgba(255, 252, 245, 0.90) 0%, rgba(250, 243, 228, 0.86) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: 0 10px 28px rgba(142, 110, 33, 0.10), 0 0 18px rgba(198, 164, 91, 0.10);
  color: #3a2f26;
  font-family: var(--font-family, system-ui, -apple-system, sans-serif);
  font-size: 14px;
  line-height: 1.45;
  pointer-events: auto;
  isolation: isolate;
}
${qcSharedCss(c)}
${c} .qco-head { display: flex; flex-direction: column; gap: 4px; }
${c} .qco-title {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
  line-height: 1.3;
  color: #3a2f26;
}
${c} .qco-subtitle { margin: 0; color: #6a5644; font-size: 13px; }
${c} .qco-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
}
${c} .qco-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid rgba(165, 130, 46, 0.16);
  background: rgba(255, 250, 240, 0.72);
}
${c} .qco-stat-label { order: 2; color: #6a5644; font-size: 12px; line-height: 1.3; overflow-wrap: normal; word-break: auto-phrase; }
${c} .qco-stat-value {
  order: 1;
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
  color: #3a2f26;
  font-variant-numeric: tabular-nums;
}
${c} .qco-section-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: #5c4b3c;
}
${c} .qco-seats,
${c} .qco-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
${c} .qco-seat,
${c} .qco-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  max-width: 100%;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(239, 226, 203, 0.58);
  color: #5c4b3c;
  font-size: 12.5px;
  user-select: none;
  cursor: default;
}
${c} .qco-glow {
  flex: 0 0 auto;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #c7a454;
  box-shadow: 0 0 7px 2px rgba(198, 160, 77, 0.38);
}
${c} [data-presence="breathing"] .qco-glow {
  background: #dcbc80;
  border: 1px solid #b79449;
}
${c} [data-presence="reflecting"] .qco-glow {
  background: #bb9275;
  border-radius: 3px;
  box-shadow: 0 0 7px 2px rgba(187, 146, 117, 0.32);
}
${c} [data-presence="finished"] .qco-glow {
  background: transparent;
  border: 1.5px solid #a68d65;
  box-shadow: none;
}
${c} .qco-seat-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #3a2f26;
}
${c} .qco-seat-state { color: #6a5644; white-space: nowrap; }
${c} .qco-seat-state::before { content: '·'; margin-right: 6px; color: #a68d65; }
${c} .qco-legend-count { font-weight: 600; color: #3a2f26; font-variant-numeric: tabular-nums; }
${c} .qco-empty { margin: 0; color: #6a5644; font-size: 13px; text-wrap: pretty; word-break: auto-phrase; }
${c} .qco-more { margin: 6px 0 0; color: #6a5644; font-size: 12px; }
${c} .qco-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 4px;
  border-top: 1px solid rgba(165, 130, 46, 0.14);
}
${c} .qco-duration-label { color: #5c4b3c; font-size: 13px; }
${c} .qco-durations { display: flex; gap: 6px; }
${c} button { min-height: 34px; font-size: 13px; white-space: nowrap; }
${c} button.qco-duration { padding: 7px 12px; }
${c} button.qco-duration[aria-pressed="true"] {
  background: rgba(235, 216, 171, 0.92);
  border-color: rgb(165, 130, 46);
  color: #3a2f26;
  font-weight: 700;
  box-shadow: inset 0 0 0 1px rgba(165, 130, 46, 0.18);
}
${c} button.qco-sit { margin-left: auto; min-width: 140px; }
`;
}

const SEAT_KEYS = ['seats', 'companions', 'participants', 'presenceStates'];
const VISITED_KEYS = ['visitedToday', 'todayVisitors', 'visitorsToday'];
const SITTING_KEYS = ['sittingNow', 'sittingTogetherNow', 'practicingNow', 'activeCount'];
const PUBLIC_SEAT_KEYS = ['publicSeats', 'publicSeatCount'];

/** Whitelist public seats; private, unknown-state and secret-bearing entries are dropped. */
function sanitizeSeats(raw) {
  const s = qcObject(raw);
  const source = SEAT_KEYS.map((k) => s[k]).find(Array.isArray) || [];
  const seats = [];
  let publicTotal = 0;
  const stateCounts = { sitting: 0, breathing: 0, reflecting: 0, finished: 0 };
  for (const item of source) {
    if (!item || typeof item !== 'object' || qcIsPrivate(item)) continue;
    const state = first(item.presenceState, item.status, item.state);
    if (!QUIET_CIRCLE_PRESENCE_STATES.includes(state)) continue;
    const secrets = qcPrivateTexts(s, item);
    const name = qcPublicText(first(item.displayName, item.nickname, item.name), secrets, 32);
    publicTotal += 1;
    stateCounts[state] += 1;
    if (seats.length < MAX_SEATS) seats.push({ name, state });
  }
  return { seats, publicTotal, stateCounts };
}

function sanitizeOverview(raw) {
  const s = qcObject(raw);
  const { seats, publicTotal, stateCounts } = sanitizeSeats(s);
  const explicitPublic = hasAny(s, PUBLIC_SEAT_KEYS)
    ? qcCount(first(s.publicSeats, s.publicSeatCount))
    : null;
  const active = qcObject(s.activeSession);
  const activeDuration = QUIET_CIRCLE_DURATIONS.includes(active.durationMin) ? active.durationMin : null;
  const hasActiveSession = s.hasActiveSession === true ||
    (s.activeSession != null && typeof s.activeSession === 'object' && s.activeSession.active !== false);
  return {
    visitedToday: qcCount(first(...VISITED_KEYS.map((k) => s[k]))),
    sittingNow: qcCount(first(...SITTING_KEYS.map((k) => s[k]))),
    seats,
    stateCounts,
    publicSeats: explicitPublic !== null ? Math.max(explicitPublic, publicTotal) : publicTotal,
    explicitPublicSeats: explicitPublic,
    hasActiveSession,
    activeDuration: hasActiveSession ? activeDuration : null
  };
}

const mountedCards = new WeakMap();

export class QuietCircleOverviewCardUI {
  constructor(containerOrOptions = null, options = {}) {
    let container = containerOrOptions;
    let opts = options || {};
    if (container && !container.ownerDocument && !container.createElement && typeof container === 'object' && container.nodeType === undefined) {
      opts = container;
      container = opts.container || opts.host || null;
    }
    const doc = opts.document || opts.doc || container?.ownerDocument ||
      (typeof document !== 'undefined' ? document : null);
    if (!doc) throw new Error('Quiet Circle overview card requires a document');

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
    this.onSitTogether = opts.onSitTogether;
    this.onJoinSitTogether = opts.onJoinSitTogether;

    const initial = opts.state ? { ...opts, ...opts.state } : opts;
    this.raw = {};
    for (const field of [...SEAT_KEYS, ...VISITED_KEYS, ...SITTING_KEYS, ...PUBLIC_SEAT_KEYS, 'activeSession', 'hasActiveSession', ...PRIVATE_FIELDS]) {
      if (field in initial) this.raw[field] = initial[field];
    }
    this.data = sanitizeOverview(this.raw);
    this.durationMin = QUIET_CIRCLE_DURATIONS.includes(initial.durationMin) ? initial.durationMin : 10;

    const root = reusable || qcElement(doc, 'section');
    while (root.children.length) root.removeChild(root.children[0]);
    root.className = QUIET_CIRCLE_OVERVIEW_CLASS;
    root.setAttribute('data-testid', 'quiet-circle-overview-card');
    this.root = root;
    this.element = root;

    root.appendChild(qcElement(doc, 'style', '', quietCircleOverviewCardCss()));

    const head = qcElement(doc, 'header', 'qco-head');
    this.heading = qcElement(doc, 'h2', 'qco-title');
    this.subtitle = qcElement(doc, 'p', 'qco-subtitle');
    head.appendChild(this.heading);
    head.appendChild(this.subtitle);

    const stats = qcElement(doc, 'dl', 'qco-stats');
    const makeStat = (name) => {
      const wrap = qcElement(doc, 'div', 'qco-stat');
      const label = qcElement(doc, 'dt', 'qco-stat-label');
      const value = qcElement(doc, 'dd', 'qco-stat-value');
      wrap.setAttribute('data-qco', name);
      wrap.appendChild(label);
      wrap.appendChild(value);
      stats.appendChild(wrap);
      return { label, value };
    };
    this.visited = makeStat('visited-today');
    this.sitting = makeStat('sitting-now');
    this.publicSeats = makeStat('public-seats');

    const seatsSection = qcElement(doc, 'div', 'qco-seats-section');
    this.seatsTitle = qcElement(doc, 'h3', 'qco-section-title');
    this.seats = qcElement(doc, 'ul', 'qco-seats');
    this.empty = qcElement(doc, 'p', 'qco-empty');
    this.more = qcElement(doc, 'p', 'qco-more');
    seatsSection.appendChild(this.seatsTitle);
    seatsSection.appendChild(this.seats);
    seatsSection.appendChild(this.empty);
    seatsSection.appendChild(this.more);

    const legendSection = qcElement(doc, 'div', 'qco-legend-section');
    this.legendTitle = qcElement(doc, 'h3', 'qco-section-title');
    this.legend = qcElement(doc, 'ul', 'qco-legend');
    this.legendItems = new Map();
    for (const state of QUIET_CIRCLE_PRESENCE_STATES) {
      const li = qcElement(doc, 'li', 'qco-legend-item');
      li.setAttribute('data-presence', state);
      const glow = qcElement(doc, 'span', 'qco-glow');
      glow.setAttribute('aria-hidden', 'true');
      const label = qcElement(doc, 'span', 'qco-legend-label');
      const count = qcElement(doc, 'span', 'qco-legend-count');
      li.appendChild(glow);
      li.appendChild(label);
      li.appendChild(count);
      this.legend.appendChild(li);
      this.legendItems.set(state, { li, label, count });
    }
    legendSection.appendChild(this.legendTitle);
    legendSection.appendChild(this.legend);

    const actions = qcElement(doc, 'div', 'qco-actions');
    this.durationLabel = qcElement(doc, 'span', 'qco-duration-label');
    this.durationGroup = qcElement(doc, 'div', 'qco-durations');
    this.durationGroup.setAttribute('role', 'group');
    this.durationButtons = new Map();
    for (const minutes of QUIET_CIRCLE_DURATIONS) {
      const btn = this._button('qc-shared-secondary qco-duration', 'duration-' + minutes);
      this.durationButtons.set(minutes, btn);
      this.durationGroup.appendChild(btn);
      this.listeners.add(btn, 'click', () => {
        if (this.destroyed || this.data.activeDuration !== null) return;
        this.durationMin = minutes;
        this._render();
      });
    }
    this.sitButton = this._button('qc-shared-primary qco-sit', 'sit-together');
    actions.appendChild(this.durationLabel);
    actions.appendChild(this.durationGroup);
    actions.appendChild(this.sitButton);

    for (const child of [head, stats, seatsSection, legendSection, actions]) root.appendChild(child);

    this.listeners.add(this.sitButton, 'click', () => {
      if (this.destroyed) return;
      const durationMin = this.data.activeDuration ?? this.durationMin;
      const joining = this.data.hasActiveSession;
      const detail = { durationMin, mode: joining ? 'join' : 'start' };
      if (joining && typeof this.onJoinSitTogether === 'function') qcInvoke(this.onJoinSitTogether, detail);
      else qcInvoke(this.onSitTogether, detail);
    });

    this.i18n = createOverviewI18n(opts, () => this._render());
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
    btn.setAttribute('data-qco', name);
    return btn;
  }

  /** Patch public state. Unknown, ranking and private fields are ignored. */
  update(next = {}) {
    if (this.destroyed || !next || typeof next !== 'object') return this;
    this.i18n.update(next);
    const incoming = qcObject(next);
    const raw = { ...this.raw };
    for (const field of [...SEAT_KEYS, ...VISITED_KEYS, ...SITTING_KEYS, ...PUBLIC_SEAT_KEYS, ...PRIVATE_FIELDS]) {
      if (field in incoming) raw[field] = incoming[field];
    }
    if ('activeSession' in incoming || 'hasActiveSession' in incoming) {
      raw.activeSession = incoming.activeSession ?? null;
      raw.hasActiveSession = incoming.hasActiveSession === true;
    }
    if (QUIET_CIRCLE_DURATIONS.includes(incoming.durationMin)) this.durationMin = incoming.durationMin;
    this.raw = raw;
    this.data = sanitizeOverview(raw);
    this._render();
    return this;
  }

  setLocale(locale) {
    if (this.destroyed) return this;
    this.i18n.update({ locale });
    this._render();
    return this;
  }

  /** Read-only snapshot of the sanitized public overview. */
  getSnapshot() {
    return {
      visitedToday: this.data.visitedToday,
      sittingNow: this.data.sittingNow,
      publicSeats: this.data.publicSeats,
      seats: this.data.seats.map((s) => ({ ...s })),
      durationMin: this.data.activeDuration ?? this.durationMin,
      hasActiveSession: this.data.hasActiveSession
    };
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
    const d = this.data;
    this.root.setAttribute('lang', lang);
    this.root.setAttribute('aria-label', tr('TITLE'));
    this.heading.textContent = tr('TITLE');
    this.subtitle.textContent = tr('SUBTITLE');

    this.visited.label.textContent = tr('VISITED_TODAY');
    this.visited.value.textContent = String(d.visitedToday);
    this.sitting.label.textContent = tr('SITTING_TOGETHER_NOW');
    this.sitting.value.textContent = String(d.sittingNow);
    this.publicSeats.label.textContent = tr('PUBLIC_SEATS');
    this.publicSeats.value.textContent = String(d.publicSeats);

    this.seatsTitle.textContent = tr('SEATS_HEADING');
    this.seats.setAttribute('aria-label', tr('SEATS_HEADING'));
    while (this.seats.children.length > d.seats.length) {
      this.seats.removeChild(this.seats.children[this.seats.children.length - 1]);
    }
    while (this.seats.children.length < d.seats.length) {
      const li = qcElement(this.doc, 'li', 'qco-seat');
      const glow = qcElement(this.doc, 'span', 'qco-glow');
      glow.setAttribute('aria-hidden', 'true');
      li.appendChild(glow);
      li.appendChild(qcElement(this.doc, 'span', 'qco-seat-name'));
      li.appendChild(qcElement(this.doc, 'span', 'qco-seat-state'));
      this.seats.appendChild(li);
    }
    d.seats.forEach((person, index) => {
      const li = this.seats.children[index];
      const stateLabel = tr(STATE_KEYS[person.state]);
      const name = person.name || tr('COMPANION');
      li.setAttribute('data-presence', person.state);
      li.setAttribute(
        'aria-label',
        person.name
          ? tr('SEAT', { name, state: stateLabel })
          : tr('ANONYMOUS_SEAT', { state: stateLabel })
      );
      li.children[1].textContent = name;
      li.children[2].textContent = stateLabel;
    });
    this.seats.hidden = d.seats.length === 0;
    this.empty.hidden = d.seats.length !== 0;
    this.empty.textContent = tr('NO_SEATS');
    const hiddenCount = Math.max(0, d.publicSeats - d.seats.length);
    this.more.hidden = !(d.seats.length && hiddenCount > 0);
    this.more.textContent = tr('MORE_SEATS', { count: hiddenCount });

    this.legendTitle.textContent = tr('PRESENCE_HEADING');
    this.legend.setAttribute('aria-label', tr('PRESENCE_HEADING'));
    const counts = d.stateCounts;
    for (const [state, item] of this.legendItems) {
      item.label.textContent = tr(STATE_KEYS[state]);
      item.count.textContent = String(counts[state]);
      item.li.setAttribute('aria-label', tr('PRESENCE_COUNT', { state: tr(STATE_KEYS[state]), count: counts[state] }));
    }

    this.durationLabel.textContent = tr('DURATION');
    this.durationGroup.setAttribute('aria-label', tr('DURATION'));
    const selected = d.activeDuration ?? this.durationMin;
    for (const [minutes, btn] of this.durationButtons) {
      btn.textContent = tr('MINUTES', { minutes });
      btn.setAttribute('aria-pressed', String(minutes === selected));
      btn.disabled = d.activeDuration !== null && minutes !== selected;
    }
    this.sitButton.textContent = tr(d.hasActiveSession ? 'JOIN_SIT' : 'SIT_TOGETHER');
  }

  _dispose(keepRoot = false) {
    if (this.destroyed) return;
    this.destroyed = true;
    this.listeners.clear();
    this.i18n?.destroy();
    this.onSitTogether = null;
    this.onJoinSitTogether = null;
    if (this.container && mountedCards.get(this.container) === this) mountedCards.delete(this.container);
    if (!keepRoot) {
      if (typeof this.root.parentNode?.removeChild === 'function') {
        this.root.parentNode.removeChild(this.root);
      } else this.root.remove?.();
    }
  }

  destroy() {
    this._dispose(false);
  }
}

export function createQuietCircleOverviewCardUI(container, options) {
  return new QuietCircleOverviewCardUI(container, options);
}
