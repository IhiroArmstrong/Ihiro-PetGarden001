/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T154-K2b · Mount The Quiet Circle compact card in the Home v2 left rail,
 * directly after #ft-home-v2-left-quiet-reflection and above the bottom journey bar.
 * Independent of homeV2LeftQuietReflectionMount.js (not modified).
 *
 * Wires Sit Together (startCircleSit / joinCircleSit / peekCircleSit + silent
 * presence heartbeat), A Gentle Welcome and We Sat Together Today (both default
 * to #ui-overlay). The memorial summary stays in memory only and is announced
 * one-way for the personal Growth view; no new localStorage key is written.
 */

import {
  createQuietCircleHomeRailCardUI,
  QUIET_CIRCLE_DURATIONS
} from './QuietCircleHomeRailCardUI.js';
import {
  createQuietCircleWelcomeModal,
  createQuietCircleMemorialModal,
  showRegisteredQuietCircleMainPanel
} from './QuietCircleWelcomeAndMemorialUI.js';
import {
  startCircleSit,
  joinCircleSit,
  peekCircleSit,
  sendCirclePresenceHeartbeat,
  computeCircleSitPhase
} from '../core/focusCircleSitTogether.js';
import {
  readFocusCircleMembership,
} from '../core/focusCircleMembership.js';

export const HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID = 'ft-home-v2-left-quiet-circle';
export const HOME_V2_LEFT_QUIET_CIRCLE_STYLE_ID = 'ft-home-v2-left-quiet-circle-styles';
export const HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID_REF = 'ft-home-v2-left-quiet-reflection';
export const QUIET_CIRCLE_SHARED_SUMMARY_EVENT = 'focus-tiger:quiet-circle-shared-summary';

const FINISH_GRACE_MS = 1500;

function hostCss() {
  const h = '#' + HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID;
  return `
    ${h} {
      flex: 0 0 auto;
      min-width: 0;
      min-height: 0;
      width: 100%;
      box-sizing: border-box;
      pointer-events: auto;
    }
    ${h} > .qc-shared-home {
      max-width: none;
      width: 100%;
    }
    /*
     * The rail absorbs the added card height: the upper Where card gives up
     * height and scrolls its own body, while A Quiet Reflection keeps its
     * own flex: 0 0 auto sizing (never crushed). The rail itself may scroll
     * as a last resort so nothing spills onto the bottom journey bar.
     */
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left:has(> ${h}),
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left:has(> ${h}) {
      overflow-x: hidden;
      overflow-y: auto;
      scrollbar-width: none;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left:has(> ${h})::-webkit-scrollbar,
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left:has(> ${h})::-webkit-scrollbar {
      display: none;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left:has(> ${h}) > #ft-home-v2-skeleton-left-where,
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left:has(> ${h}) > #ft-home-v2-skeleton-left-where {
      flex: 0 1 auto;
      min-height: 120px;
      overflow: hidden;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left:has(> ${h}) > #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body,
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left:has(> ${h}) > #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body {
      min-height: 0;
      overflow-y: auto;
    }
  `;
}

function injectStyles(doc) {
  if (!doc || typeof doc.createElement !== 'function') return;
  if (doc.getElementById?.(HOME_V2_LEFT_QUIET_CIRCLE_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = HOME_V2_LEFT_QUIET_CIRCLE_STYLE_ID;
  style.textContent = hostCss();
  (doc.head || doc.body || doc.documentElement)?.appendChild?.(style);
}

function safeStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function defaultDeps() {
  return {
    startCircleSit,
    joinCircleSit,
    peekCircleSit,
    sendCirclePresenceHeartbeat,
    readMembership: () => readFocusCircleMembership(safeStorage()),
    openCirclePanel: () => {
      try {
        globalThis.window?.__focusCirclePanel?.openPanel?.();
      } catch {
        /* panel unavailable */
      }
    },
    now: () => Date.now(),
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (id) => globalThis.clearTimeout(id)
  };
}

/** In-memory, one-way personal Growth summaries (never persisted, never public). */
const sharedQuietSummaries = [];
let welcomeSeenThisSession = false;

export function getQuietCircleSharedQuietSummaries() {
  return sharedQuietSummaries.slice();
}

export function resetQuietCircleLeftRailStateForTests() {
  sharedQuietSummaries.length = 0;
  welcomeSeenThisSession = false;
}

function recordSummary(doc, summary) {
  if (!summary || typeof summary !== 'object') return;
  const entry = Object.freeze({
    participantCount: Number(summary.participantCount) || 0,
    sharedQuietCount: Number(summary.sharedQuietCount) || 0,
    durationMinutes: Number(summary.durationMinutes) || 0,
    reflectionLine: typeof summary.reflectionLine === 'string' ? summary.reflectionLine : '',
    completedAt: typeof summary.completedAt === 'string' ? summary.completedAt : null
  });
  sharedQuietSummaries.push(entry);
  try {
    const target = doc?.defaultView || globalThis.window;
    if (target && typeof target.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      target.dispatchEvent(new CustomEvent(QUIET_CIRCLE_SHARED_SUMMARY_EVENT, { detail: entry }));
    }
  } catch {
    /* listeners optional */
  }
}

/** @type {{ host: any, card: any, doc: any, deps: any, refreshTimer: any, finishTimer: any, joinedSit: any, memorialShownFor: string | null, welcome: any, memorial: any, disposed: boolean } | null} */
let mounted = null;

function overlayFor(doc) {
  return doc?.getElementById?.('ui-overlay') || doc?.body || null;
}

function companionsFrom(sit, presenceStates) {
  const states = new Map();
  for (const row of Array.isArray(presenceStates) ? presenceStates : []) {
    if (row && typeof row.memberId === 'string') states.set(row.memberId, row.presenceState);
  }
  const list = Array.isArray(sit?.participants) ? sit.participants : [];
  return list.slice(0, 4).map((p) => ({
    nickname: typeof p?.nickname === 'string' ? p.nickname : '',
    presenceState: states.get(p?.memberId) || 'sitting'
  }));
}

async function refreshQuietCircleCard() {
  const m = mounted;
  if (!m || m.disposed) return;
  const membership = (() => {
    try { return m.deps.readMembership(); } catch { return null; }
  })();
  if (!membership) {
    m.card.update({ sittingNow: 0, companions: [], hasActiveSession: false, activeSession: null });
    return;
  }
  let sit = null;
  let phase = null;
  try {
    const peek = await m.deps.peekCircleSit({});
    if (peek?.ok) {
      sit = peek.sit || null;
      if (sit) {
        phase = computeCircleSitPhase(sit, peek.serverNowMs, peek.receivedAtLocalMs, m.deps.now()).phase;
      }
    }
  } catch {
    sit = null;
  }
  let presence = null;
  try {
    presence = await m.deps.sendCirclePresenceHeartbeat({});
  } catch {
    presence = null;
  }
  if (mounted !== m || m.disposed) return;
  const live = Boolean(sit) && phase !== 'finished';
  const presenceStates = presence?.ok ? presence.presenceStates : [];
  m.card.update({
    sittingNow: presence?.ok ? presence.sittingOthers : (live ? sit.participantCount : 0),
    companions: live ? companionsFrom(sit, presenceStates) : [],
    hasActiveSession: live,
    activeSession: live ? { durationMin: sit.durationMin } : null
  });
  if (live && m.joinedSit && m.joinedSit.sessionId === sit.sessionId) {
    scheduleFinish(m, sit, peekEndsIn(sit, m));
  }
}

function peekEndsIn(sit, m) {
  const end = Number(sit?.endsAtMs);
  return Number.isFinite(end) ? Math.max(0, end - m.deps.now()) : 0;
}

function scheduleFinish(m, sit, endsInMs) {
  if (m.finishTimer != null) m.deps.clearTimeout(m.finishTimer);
  m.finishTimer = m.deps.setTimeout(() => {
    m.finishTimer = null;
    if (mounted !== m || m.disposed) return;
    showMemorialIfJoined(m, sit);
    void refreshQuietCircleCard();
  }, Math.min(endsInMs + FINISH_GRACE_MS, 2 ** 31 - 1));
}

function showMemorialIfJoined(m, sit) {
  const joined = m.joinedSit;
  if (!joined || !sit || joined.sessionId !== sit.sessionId) return;
  if (m.memorialShownFor === sit.sessionId) return;
  m.memorialShownFor = sit.sessionId;
  m.joinedSit = null;
  const count = Number(sit.participantCount) || (Array.isArray(sit.participants) ? sit.participants.length : 0);
  m.memorial = createQuietCircleMemorialModal({
    container: overlayFor(m.doc),
    document: m.doc,
    participantCount: count,
    sharedQuietCount: count,
    durationMinutes: sit.durationMin,
    onRecordSharedQuietSummary: (summary) => recordSummary(m.doc, summary)
  });
}

function rememberJoin(m, result) {
  if (!result?.ok || !result.sit) return;
  m.joinedSit = { sessionId: result.sit.sessionId, sit: result.sit };
  const phase = computeCircleSitPhase(result.sit, result.serverNowMs, result.receivedAtLocalMs, m.deps.now());
  if (phase.phase !== 'finished') scheduleFinish(m, result.sit, phase.endsInMs);
}

async function handleJoinSitTogether(detail) {
  const m = mounted;
  if (!m || m.disposed) return null;
  const membership = (() => {
    try { return m.deps.readMembership(); } catch { return null; }
  })();
  if (!membership) {
    m.deps.openCirclePanel();
    return { ok: false, reason: 'no_membership' };
  }
  const durationMin = QUIET_CIRCLE_DURATIONS.includes(detail?.durationMin) ? detail.durationMin : 10;
  let result = null;
  try {
    const peek = await m.deps.peekCircleSit({});
    const live = Boolean(peek?.ok && peek.active && peek.sit) &&
      computeCircleSitPhase(peek.sit, peek.serverNowMs, peek.receivedAtLocalMs, m.deps.now()).phase !== 'finished';
    result = live
      ? await m.deps.joinCircleSit({})
      : await m.deps.startCircleSit({ durationMin });
  } catch {
    result = { ok: false, reason: 'network' };
  }
  if (mounted !== m || m.disposed) return result;
  if (result?.ok) {
    rememberJoin(m, result);
    try { await m.deps.sendCirclePresenceHeartbeat({ state: 'sitting' }); } catch { /* silent */ }
  }
  await refreshQuietCircleCard();
  return result;
}

function handleOpenCircle() {
  const m = mounted;
  if (!m || m.disposed) return;
  if (welcomeSeenThisSession) {
    m.deps.openCirclePanel();
    return;
  }
  welcomeSeenThisSession = true;
  m.welcome = createQuietCircleWelcomeModal({
    container: overlayFor(m.doc),
    document: m.doc,
    mode: 'enter',
    onEnterQuietly: () => m.deps.openCirclePanel(),
    onLookAround: () => {
      // Browsing opens the same main panel without starting or joining a sit.
      if (showRegisteredQuietCircleMainPanel(m.doc)) return;
      if (!m.disposed) m.deps.openCirclePanel();
    }
  });
}

function placeAfter(left, host, anchor) {
  const kids = Array.from(left.children || []);
  const anchorIndex = kids.indexOf(anchor);
  const want = anchorIndex >= 0 ? kids[anchorIndex + 1] ?? null : null;
  if (host.parentNode === left && (want === host || (anchorIndex >= 0 && kids[anchorIndex + 1] === host))) return;
  if (want && want !== host && typeof left.insertBefore === 'function') left.insertBefore(host, want);
  else if (!want && anchorIndex >= 0) left.appendChild(host);
  else if (anchorIndex < 0) left.appendChild(host);
}

/**
 * Ensure exactly one Quiet Circle card sits directly after the Quiet Reflection host.
 * @param {Document | any} [doc]
 * @param {Partial<ReturnType<typeof defaultDeps>>} [depsOverride]
 */
export function syncHomeV2LeftQuietCircle(doc = globalThis.document, depsOverride = null) {
  if (!doc || typeof doc.getElementById !== 'function') return null;
  const left = doc.getElementById('ft-home-v2-left');
  if (!left) {
    unmountHomeV2LeftQuietCircle(doc);
    return null;
  }
  const reflection = doc.getElementById(HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID_REF);
  const where = doc.getElementById('ft-home-v2-skeleton-left-where');
  const anchor = reflection && reflection.parentNode === left
    ? reflection
    : (where && where.parentNode === left ? where : null);
  if (!anchor) {
    unmountHomeV2LeftQuietCircle(doc);
    return null;
  }
  injectStyles(doc);

  let host = doc.getElementById(HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID);
  if (!host) {
    host = doc.createElement('section');
    host.id = HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID;
    host.className = 'ft-home-v2-left-quiet-circle';
    host.setAttribute('data-testid', HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID);
    host.setAttribute('data-quiet-circle-host', 'left-rail');
  }
  placeAfter(left, host, anchor);

  if (mounted && mounted.host === host && mounted.card && !mounted.card.destroyed) {
    return mounted.card;
  }
  if (mounted) unmountHomeV2LeftQuietCircle(doc, { keepHost: true });

  const deps = { ...defaultDeps(), ...(depsOverride || {}) };
  const card = createQuietCircleHomeRailCardUI(host, {
    document: doc,
    onJoinSitTogether: (detail) => { void handleJoinSitTogether(detail); },
    onOpenCircle: () => handleOpenCircle()
  });
  mounted = {
    host, card, doc, deps,
    refreshTimer: null, finishTimer: null,
    joinedSit: null, memorialShownFor: null,
    welcome: null, memorial: null, disposed: false
  };
  void refreshQuietCircleCard();
  return card;
}

/**
 * Remove the left-rail Quiet Circle host and its timers.
 * @param {Document | any} [doc]
 * @param {{ keepHost?: boolean }} [opts]
 */
export function unmountHomeV2LeftQuietCircle(doc = globalThis.document, opts = {}) {
  const m = mounted;
  if (m) {
    m.disposed = true;
    if (m.finishTimer != null) m.deps.clearTimeout(m.finishTimer);
    if (m.refreshTimer != null) m.deps.clearTimeout(m.refreshTimer);
    try { m.card?.destroy?.(); } catch { /* ignore */ }
    try { m.welcome?.destroy?.(); } catch { /* ignore */ }
    try { m.memorial?.destroy?.(); } catch { /* ignore */ }
    mounted = null;
  }
  if (!opts.keepHost) doc?.getElementById?.(HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID)?.remove?.();
}

export function getHomeV2LeftQuietCircleCard() {
  return mounted?.card ?? null;
}

