/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Monetization intent funnel — local store (+ optional afterRecord hook for opt-in upload).
 * Nodes: Support open → card CTA → Checkout start → paid complete (Test Mode OK).
 *
 * @see docs/PROCESS.md「付费 · 意愿漏斗本地统计」
 * @see docs/task-briefs/task-monetization-intent-funnel-opt-in.md
 */

export const MONETIZATION_FUNNEL_STORAGE_KEY =
  'focus-tiger.monetization-funnel.v1';

/** @typedef {'tea' | 'sanctuary' | 'membership' | 'pro' | 'companion-addon'} MonetizationTrack */

export const MONETIZATION_FUNNEL_EVENTS = Object.freeze({
  SUPPORT_OPEN: 'support_open',
  SUPPORT_CTA: 'support_cta',
  CHECKOUT_START: 'checkout_start',
  CHECKOUT_COMPLETE: 'checkout_complete',
  CHECKOUT_CANCEL: 'checkout_cancel',
  // Steps 3–4 of the 5-step conversion funnel: anonymous local milestones.
  APP_FIRST_LAUNCH: 'app_first_launch',
  FIRST_PRACTICE_COMPLETE: 'first_practice_complete',
  // Pricing Brief stage-1 activation name for the same first completed practice.
  FIRST_SIT_COMPLETE: 'first_sit_complete',
  LOCAL_AI_TRIAL_USED: 'local_ai_trial_used',
  LOCAL_AI_TRIAL_EXHAUSTED: 'local_ai_trial_exhausted'
});

/**
 * Milestone events carry no track / layout / source dimension; their only
 * count key is the bare event name.
 */
export const MONETIZATION_FUNNEL_MILESTONE_EVENTS = Object.freeze([
  MONETIZATION_FUNNEL_EVENTS.APP_FIRST_LAUNCH,
  MONETIZATION_FUNNEL_EVENTS.FIRST_PRACTICE_COMPLETE,
  MONETIZATION_FUNNEL_EVENTS.FIRST_SIT_COMPLETE,
  MONETIZATION_FUNNEL_EVENTS.LOCAL_AI_TRIAL_USED,
  MONETIZATION_FUNNEL_EVENTS.LOCAL_AI_TRIAL_EXHAUSTED
]);

/** Free local-AI trial allowance (mirrors the local trial counter limit). */
export const MONETIZATION_FUNNEL_LOCAL_AI_TRIAL_LIMIT = 3;

/** @type {readonly MonetizationTrack[]} */
export const MONETIZATION_TRACKS = Object.freeze([
  'tea',
  'sanctuary',
  'membership',
  'pro',
  'companion-addon'
]);

/** @typedef {'tea-first' | 'sanctuary-first'} MonetizationFunnelLayout */

/** @type {readonly MonetizationFunnelLayout[]} */
export const MONETIZATION_FUNNEL_LAYOUTS = Object.freeze([
  'tea-first',
  'sanctuary-first'
]);

const MAX_EVENTS = 80;

/**
 * @typedef {{
 *   at: string,
 *   name: string,
 *   track: MonetizationTrack | null,
 *   source: string | null,
 *   layout: MonetizationFunnelLayout | null
 * }} MonetizationFunnelEvent
 */

/**
 * @typedef {{
 *   counts: Record<string, number>,
 *   events: MonetizationFunnelEvent[]
 * }} MonetizationFunnelState
 */

/**
 * Track dimension kept on stored events; mirrors MONETIZATION_TRACKS.
 * @param {unknown} track
 * @returns {MonetizationTrack | null}
 */
function normalizeMonetizationTrack(track) {
  return MONETIZATION_TRACKS.includes(/** @type {MonetizationTrack} */ (track))
    ? /** @type {MonetizationTrack} */ (track)
    : null;
}

/**
 * @param {unknown} raw
 * @returns {MonetizationFunnelState}
 */
export function normalizeMonetizationFunnelState(raw) {
  if (!raw || typeof raw !== 'object') {
    return { counts: {}, events: [] };
  }
  const o = /** @type {Record<string, unknown>} */ (raw);
  /** @type {Record<string, number>} */
  const counts = {};
  if (o.counts && typeof o.counts === 'object') {
    for (const [k, v] of Object.entries(
      /** @type {Record<string, unknown>} */ (o.counts)
    )) {
      const n = Number(v);
      if (
        isAllowedMonetizationFunnelCountKey(k) &&
        Number.isFinite(n) &&
        n > 0
      ) {
        counts[k] = Math.floor(n);
      }
    }
  }
  /** @type {MonetizationFunnelEvent[]} */
  const events = [];
  if (Array.isArray(o.events)) {
    for (const row of o.events) {
      if (!row || typeof row !== 'object') continue;
      const r = /** @type {Record<string, unknown>} */ (row);
      const name = typeof r.name === 'string' ? r.name : '';
      if (!name) continue;
      const track = normalizeMonetizationTrack(r.track);
      events.push({
        at: typeof r.at === 'string' && r.at ? r.at : '',
        name,
        track,
        source: typeof r.source === 'string' && r.source ? r.source : null,
        layout: parseMonetizationFunnelLayout(r.layout)
      });
    }
  }
  return { counts, events: events.slice(-MAX_EVENTS) };
}

/**
 * @param {unknown} value
 * @returns {MonetizationFunnelLayout | null}
 */
export function parseMonetizationFunnelLayout(value) {
  return value === 'tea-first' || value === 'sanctuary-first' ? value : null;
}

/**
 * Count keys: name; `name:track`; `name:layout`; `name:track:layout`.
 * Keep in sync with `cloud/src/lib/monetizationFunnelKv.ts`.
 * @param {string} k
 * @returns {boolean}
 */
export function isAllowedMonetizationFunnelCountKey(k) {
  if (typeof k !== 'string' || !k) return false;
  const parts = k.split(':');
  if (parts.length < 1 || parts.length > 3) return false;
  const allowedNames = new Set(Object.values(MONETIZATION_FUNNEL_EVENTS));
  if (!allowedNames.has(parts[0])) return false;
  if (parts.length === 1) return true;
  if (MONETIZATION_FUNNEL_MILESTONE_EVENTS.includes(parts[0])) return false;
  const second = parts[1];
  const secondOk =
    MONETIZATION_TRACKS.includes(/** @type {MonetizationTrack} */ (second)) ||
    Boolean(parseMonetizationFunnelLayout(second));
  if (!secondOk) return false;
  if (parts.length === 2) return true;
  return (
    MONETIZATION_TRACKS.includes(/** @type {MonetizationTrack} */ (parts[1])) &&
    Boolean(parseMonetizationFunnelLayout(parts[2]))
  );
}

/**
 * Count key: event name, or `name:track` when track is set.
 * @param {string} name
 * @param {MonetizationTrack | null | undefined} track
 */
export function monetizationFunnelCountKey(name, track) {
  if (track && MONETIZATION_TRACKS.includes(track)) return `${name}:${track}`;
  return name;
}

/**
 * @param {string} name
 * @param {{ track?: MonetizationTrack | null, layout?: MonetizationFunnelLayout | null }} [dims]
 * @returns {string[]}
 */
export function monetizationFunnelCountKeys(name, dims = {}) {
  const track =
    dims.track && MONETIZATION_TRACKS.includes(dims.track) ? dims.track : null;
  const layout = parseMonetizationFunnelLayout(dims.layout);
  /** @type {string[]} */
  const keys = [name];
  if (track) keys.push(`${name}:${track}`);
  if (layout) keys.push(`${name}:${layout}`);
  if (track && layout) keys.push(`${name}:${track}:${layout}`);
  return keys;
}

/**
 * @param {string} name
 * @param {Record<string, unknown>} [props]
 * @param {{ log?: (...args: unknown[]) => void }} [options]
 */
export function trackMonetizationEvent(
  name,
  props = {},
  { log = console.log } = {}
) {
  log('[MonetizationFunnel]', name, props);
}

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {MonetizationFunnelState}
 */
/**
 * State whose last persist failed (quota / private mode / silent no-op), keyed by
 * storage object, plus the raw value seen at write time. Reads return it until
 * storage catches up or is rewritten by someone else.
 * @type {WeakMap<object, { state: MonetizationFunnelState, rawAtWrite: string | null }>}
 */
const unsavedMonetizationFunnel = new WeakMap();

/** @param {unknown} storage */
function isKeyableMonetizationStorage(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

/** @param {Storage} storage */
function rawMonetizationFunnel(storage) {
  try {
    return storage.getItem(MONETIZATION_FUNNEL_STORAGE_KEY);
  } catch {
    return null;
  }
}

function cloneMonetizationFunnelState(state) {
  return {
    counts: { ...state.counts },
    events: state.events.map((e) => ({ ...e }))
  };
}

export function readMonetizationFunnelState(storage) {
  if (!storage) return normalizeMonetizationFunnelState(null);
  if (isKeyableMonetizationStorage(storage) && unsavedMonetizationFunnel.has(storage)) {
    const unsaved = unsavedMonetizationFunnel.get(storage);
    const raw = rawMonetizationFunnel(storage);
    let stored = null;
    try {
      stored = raw ? normalizeMonetizationFunnelState(JSON.parse(raw)) : null;
    } catch {
      stored = null;
    }
    const covered =
      stored != null &&
      Object.entries(unsaved.state.counts).every(
        ([k, v]) => (stored.counts[k] || 0) >= v
      );
    if (covered || raw !== unsaved.rawAtWrite) {
      unsavedMonetizationFunnel.delete(storage);
    } else {
      return cloneMonetizationFunnelState(unsaved.state);
    }
  }
  try {
    const raw = storage.getItem(MONETIZATION_FUNNEL_STORAGE_KEY);
    if (!raw) return normalizeMonetizationFunnelState(null);
    return normalizeMonetizationFunnelState(JSON.parse(raw));
  } catch {
    return normalizeMonetizationFunnelState(null);
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {MonetizationFunnelState} state
 */
export function writeMonetizationFunnelState(storage, state) {
  if (!storage) return;
  const keyable = isKeyableMonetizationStorage(storage);
  const normalized = normalizeMonetizationFunnelState(state);
  const serialized = JSON.stringify(normalized);
  const prevUnsaved = keyable ? unsavedMonetizationFunnel.get(storage) : undefined;
  const rawBefore = keyable ? rawMonetizationFunnel(storage) : null;
  let persisted = false;
  try {
    storage.setItem(MONETIZATION_FUNNEL_STORAGE_KEY, serialized);
    persisted = !keyable || rawMonetizationFunnel(storage) === serialized;
  } catch {
    /* quota / private mode */
  }
  if (!keyable) return;
  if (persisted) {
    unsavedMonetizationFunnel.delete(storage);
    return;
  }
  unsavedMonetizationFunnel.set(storage, {
    state: cloneMonetizationFunnelState(normalized),
    rawAtWrite: prevUnsaved ? prevUnsaved.rawAtWrite : rawBefore
  });
}

export class MonetizationFunnelStore {
  /**
   * @param {object} [options]
   * @param {Storage | null} [options.storage]
   * @param {() => Date} [options.now]
   * @param {(name: string, props?: Record<string, unknown>) => void} [options.track]
   */
  constructor({
    storage = getDefaultStorage(),
    now = () => new Date(),
    track = (name, props) => trackMonetizationEvent(name, props),
    /** @type {(name: string) => void} */
    afterRecord = () => {}
  } = {}) {
    this.storage = storage;
    this.now = now;
    this.track = track;
    this.afterRecord = afterRecord;
  }

  /** @returns {MonetizationFunnelState} */
  read() {
    return readMonetizationFunnelState(this.storage);
  }

  /**
   * @param {string} name
   * @param {object} [props]
   * @param {MonetizationTrack} [props.track]
   * @param {string} [props.source]
   * @param {MonetizationFunnelLayout | null} [props.layout]
   */
  record(name, props = {}) {
    if (!name || typeof name !== 'string') return;
    props = props && typeof props === 'object' ? props : {};
    const milestone = MONETIZATION_FUNNEL_MILESTONE_EVENTS.includes(name);
    const track = milestone ? null : normalizeMonetizationTrack(props.track);
    const source =
      !milestone && typeof props.source === 'string' && props.source
        ? props.source
        : null;
    const layout = milestone ? null : parseMonetizationFunnelLayout(props.layout);
    let at;
    try {
      at = this.now().toISOString();
    } catch {
      // Invalid clock: still record the event with the current time.
      at = new Date().toISOString();
    }
    const state = this.read();
    for (const key of monetizationFunnelCountKeys(name, { track, layout })) {
      state.counts[key] = (state.counts[key] || 0) + 1;
    }
    state.events.push({ at, name, track, source, layout });
    if (state.events.length > MAX_EVENTS) {
      state.events = state.events.slice(-MAX_EVENTS);
    }
    writeMonetizationFunnelState(this.storage, state);
    try {
      this.track(name, {
        track,
        source,
        layout,
        countKey: monetizationFunnelCountKey(name, track)
      });
    } catch {
      /* logging must never break local record */
    }
    try {
      this.afterRecord?.(name);
    } catch {
      /* upload must never break local record */
    }
  }

  /**
   * @param {string} [source]
   * @param {MonetizationFunnelLayout | null} [layout]
   */
  supportOpen(source = 'fab', layout = null) {
    this.record(MONETIZATION_FUNNEL_EVENTS.SUPPORT_OPEN, { source, layout });
  }

  /**
   * @param {MonetizationTrack} track
   * @param {string} [source]
   * @param {MonetizationFunnelLayout | null} [layout]
   */
  supportCta(track, source = 'support-modal', layout = null) {
    this.record(MONETIZATION_FUNNEL_EVENTS.SUPPORT_CTA, {
      track,
      source,
      layout
    });
  }

  /**
   * @param {MonetizationTrack} track
   * @param {string} [source]
   * @param {MonetizationFunnelLayout | null} [layout]
   */
  checkoutStart(track, source = 'card', layout = null) {
    this.record(MONETIZATION_FUNNEL_EVENTS.CHECKOUT_START, {
      track,
      source,
      layout
    });
  }

  /**
   * @param {MonetizationTrack} track
   * @param {string} [source]
   * @param {MonetizationFunnelLayout | null} [layout]
   */
  checkoutComplete(track, source = 'return', layout = null) {
    this.record(MONETIZATION_FUNNEL_EVENTS.CHECKOUT_COMPLETE, {
      track,
      source,
      layout
    });
  }

  /**
   * @param {MonetizationTrack} track
   * @param {string} [source]
   * @param {MonetizationFunnelLayout | null} [layout]
   */
  checkoutCancel(track, source = 'return', layout = null) {
    this.record(MONETIZATION_FUNNEL_EVENTS.CHECKOUT_CANCEL, {
      track,
      source,
      layout
    });
  }

  /**
   * Record a milestone at most once per device (dedup on the stored count).
   * Stores only the bare event name, a timestamp, and null dimensions.
   * @param {string} name
   * @returns {boolean} true when newly recorded
   */
  recordMilestoneOnce(name) {
    if (!MONETIZATION_FUNNEL_MILESTONE_EVENTS.includes(name)) return false;
    if ((this.read().counts[name] || 0) > 0) return false;
    this.record(name);
    return true;
  }

  /** @returns {boolean} */
  appFirstLaunchOnce() {
    return this.recordMilestoneOnce(MONETIZATION_FUNNEL_EVENTS.APP_FIRST_LAUNCH);
  }

  /** @returns {boolean} */
  firstPracticeCompleteOnce() {
    return this.recordMilestoneOnce(
      MONETIZATION_FUNNEL_EVENTS.FIRST_PRACTICE_COMPLETE
    );
  }

  /**
   * Count one consumed free local-AI trial (anonymous count, capped at the
   * free allowance so retries can never inflate it past the limit).
   * @returns {boolean} true when counted
   */
  localAiTrialUsed() {
    const name = MONETIZATION_FUNNEL_EVENTS.LOCAL_AI_TRIAL_USED;
    if (
      (this.read().counts[name] || 0) >=
      MONETIZATION_FUNNEL_LOCAL_AI_TRIAL_LIMIT
    ) {
      return false;
    }
    this.record(name);
    return true;
  }

  /** @returns {boolean} */
  localAiTrialExhaustedOnce() {
    return this.recordMilestoneOnce(
      MONETIZATION_FUNNEL_EVENTS.LOCAL_AI_TRIAL_EXHAUSTED
    );
  }

  /** Human-readable summary for DEV panel. */
  formatSummary() {
    const { counts, events } = this.read();
    const lines = ['Monetization intent funnel (local)', ''];
    const keys = Object.keys(counts).sort();
    if (keys.length === 0) {
      lines.push('(empty)');
    } else {
      for (const k of keys) lines.push(`${k} = ${counts[k]}`);
    }
    lines.push('', `recent (${Math.min(10, events.length)}):`);
    for (const ev of events.slice(-10).reverse()) {
      const t = ev.track ? `:${ev.track}` : '';
      const l = ev.layout ? ` layout=${ev.layout}` : '';
      const s = ev.source ? ` @${ev.source}` : '';
      lines.push(`- ${ev.at} ${ev.name}${t}${l}${s}`);
    }
    return lines.join('\n');
  }
}

/** @type {MonetizationFunnelStore | null} */
let singleton = null;

/** @returns {MonetizationFunnelStore} */
export function getMonetizationFunnelStore() {
  if (!singleton) singleton = new MonetizationFunnelStore();
  return singleton;
}

/**
 * Test/DEV helper — replace singleton.
 * @param {MonetizationFunnelStore | null} store
 */
export function setMonetizationFunnelStoreForTests(store) {
  singleton = store;
}

/**
 * Idempotent milestone helpers on the shared singleton store (whose
 * `afterRecord` hook schedules the opt-in upload; nothing is sent unless the
 * user enabled the Privacy funnel opt-in).
 * @param {MonetizationFunnelStore} [store]
 */
export function recordAppFirstLaunchOnce(store = getMonetizationFunnelStore()) {
  return store.appFirstLaunchOnce();
}

/** @param {MonetizationFunnelStore} [store] */
export function recordFirstPracticeCompleteOnce(
  store = getMonetizationFunnelStore()
) {
  return store.firstPracticeCompleteOnce();
}

/** @param {MonetizationFunnelStore} [store] */
export function recordLocalAiTrialUsed(store = getMonetizationFunnelStore()) {
  return store.localAiTrialUsed();
}

/** @param {MonetizationFunnelStore} [store] */
export function recordLocalAiTrialExhaustedOnce(
  store = getMonetizationFunnelStore()
) {
  return store.localAiTrialExhaustedOnce();
}
