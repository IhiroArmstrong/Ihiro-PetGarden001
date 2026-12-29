/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T154-K2f · Live, production wiring for the overview card in My circle.
 * Reads public circle data through existing APIs; starts or joins a shared sit
 * only after an explicit click. No new storage keys.
 */

import slice from '../locales/slices/focus-circle-panel-overview.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';
import {
  startCircleSit,
  joinCircleSit,
  peekCircleSit,
  sendCirclePresenceHeartbeat,
  computeCircleSitPhase
} from '../core/focusCircleSitTogether.js';
import {
  readFocusCircleMembership,
  FOCUS_CIRCLE_CHANGE_EVENT
} from '../core/focusCircleMembership.js';
import {
  FOCUS_CIRCLE_SITTING_EVENT,
  postFocusCirclePresence,
  readPersistedFocusCirclePresenceSnapshot
} from '../core/focusCirclePresence.js';
import { createQuietCircleOverviewCardUI } from './QuietCircleOverviewCardUI.js';
import {
  normalizeQuietCircleLocale,
  qcIsPrivate
} from './QuietCircleHomeRailCardUI.js';

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function membershipNow() {
  try {
    return readFocusCircleMembership(storage());
  } catch {
    return null;
  }
}

function membershipKey(m) {
  return m ? JSON.stringify([m.circleId, m.memberId]) : '';
}

function count(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;
}

function copy(key) {
  let lang = 'en';
  try {
    lang = normalizeQuietCircleLocale(getLocale());
  } catch {
    lang = 'en';
  }
  const full = 'FOCUS_CIRCLE_PANEL_OVERVIEW_' + key;
  return slice[lang]?.[full] ?? slice.en[full] ?? '';
}

const settle = (fn) => {
  try {
    return Promise.resolve(fn()).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
};

/**
 * @param {HTMLElement} host
 * @param {{ durationMin?: number, onNeedCircle?: () => void }} [options]
 */
export function mountFocusCirclePanelOverview(host, options = {}) {
  const doc = host.ownerDocument || globalThis.document;
  let disposed = false;
  let seq = 0;
  let membership = membershipNow();
  let currentKey = membershipKey(membership);
  let session = null;
  let card = null;
  let endTimer = null;

  const clearEndTimer = () => {
    if (endTimer !== null) clearTimeout(endTimer);
    endTimer = null;
  };

  const idleData = () => {
    if (!membership) return { visitedToday: 0, sittingNow: 0, seats: [] };
    let persisted = null;
    try {
      persisted = readPersistedFocusCirclePresenceSnapshot(storage());
    } catch {
      persisted = null;
    }
    // Only the persisted snapshot is tied to this specific circle.
    return {
      visitedToday: count(persisted?.hereTodayOthers),
      sittingNow: count(persisted?.sittingOthers),
      peers: Array.isArray(persisted?.sittingPeers) ? persisted.sittingPeers : []
    };
  };

  const isCurrent = (s) =>
    !disposed && session === s && s.card && !s.card.destroyed &&
    membershipKey(membershipNow()) === s.key;

  const setStatus = (s, key = '') => {
    if (!s || disposed) return;
    s.statusKey = key;
    s.status.textContent = key ? copy(key) : '';
    s.status.hidden = !key;
  };

  const isLive = (result) =>
    Boolean(result?.ok && result.active && result.sit) &&
    computeCircleSitPhase(
      result.sit,
      result.serverNowMs,
      result.receivedAtLocalMs
    ).phase !== 'finished';

  const publicSeat = (p, presenceState = 'sitting') => {
    const row = {
      displayName: typeof p?.nickname === 'string' ? p.nickname : '',
      presenceState
    };
    if (qcIsPrivate(p)) row.isPublic = false;
    return row;
  };

  const render = (s) => {
    if (!isCurrent(s)) return;
    const live = s.live;
    const sit = live ? s.sit : null;
    let seats = [];
    if (sit && Array.isArray(sit.participants)) {
      seats = sit.participants.map((p) => publicSeat(p));
    } else {
      seats = (s.peers || []).map((p) => publicSeat(p));
    }
    const sittingNow = sit
      ? count(sit.participantCount ?? seats.length)
      : count(s.sittingOthers ?? (seats.length || 0));
    s.card.update({
      visitedToday: count(s.visitedToday),
      sittingNow,
      seats,
      hasActiveSession: Boolean(sit),
      activeSession: sit ? { durationMin: sit.durationMin } : null
    });
  };

  const applyPresence = (s, presence) => {
    if (!presence?.ok) return;
    if (presence.hereTodayOthers != null) s.visitedToday = count(presence.hereTodayOthers);
    s.sittingOthers = count(presence.sittingOthers);
    if (Array.isArray(presence.sittingPeers)) s.peers = presence.sittingPeers;
  };

  const scheduleEnd = (s, result) => {
    clearEndTimer();
    if (!isCurrent(s) || !s.live || !result?.sit) return;
    const phase = computeCircleSitPhase(
      result.sit,
      result.serverNowMs,
      result.receivedAtLocalMs
    );
    endTimer = setTimeout(() => {
      endTimer = null;
      if (!isCurrent(s)) return;
      s.live = false;
      s.sit = null;
      render(s);
      void refresh();
    }, Math.min(Math.max(0, phase.endsInMs) + 250, 2 ** 31 - 1));
  };

  async function refresh() {
    const s = session;
    if (!s || disposed || !membership) return;
    const request = ++seq;
    const ids = {
      storage: storage(),
      circleId: membership.circleId,
      memberId: membership.memberId
    };
    const [peek, presence] = await Promise.all([
      settle(() => peekCircleSit({ ...ids })),
      settle(() => postFocusCirclePresence({ ...ids, action: 'presence_peek' }))
    ]);
    if (!isCurrent(s) || request !== seq) return;
    if (peek?.ok) {
      s.live = isLive(peek);
      s.sit = s.live ? peek.sit : null;
      scheduleEnd(s, peek);
    }
    applyPresence(s, presence);
    render(s);
  }

  async function sitTogether(detail) {
    const s = session;
    if (!s || disposed || s.busy) return;
    const current = membershipNow();
    if (!current) {
      setStatus(s, 'NEED_CIRCLE');
      options.onNeedCircle?.();
      return;
    }
    if (!isCurrent(s)) return;
    s.busy = true;
    s.card.sitButton.disabled = true;
    setStatus(s, '');
    const ids = {
      storage: storage(),
      circleId: current.circleId,
      memberId: current.memberId
    };
    try {
      const peek = await settle(() => peekCircleSit({ ...ids }));
      if (!isCurrent(s)) return;
      let result = null;
      if (peek?.ok) {
        const durationMin = [5, 10, 20].includes(detail?.durationMin)
          ? detail.durationMin
          : 10;
        result = isLive(peek)
          ? await joinCircleSit({ ...ids })
          : await startCircleSit({ ...ids, durationMin });
      }
      if (!isCurrent(s)) return;
      if (!result?.ok || !result.sit) {
        setStatus(s, 'SIT_FAILED');
        return;
      }
      // Ignore refreshes that started before this explicit action completed.
      seq += 1;
      s.live = isLive(result);
      s.sit = s.live ? result.sit : null;
      scheduleEnd(s, result);
      render(s);
      setStatus(s, s.live ? 'SIT_JOINED' : '');
      if (s.live) {
        await settle(() =>
          sendCirclePresenceHeartbeat({ ...ids, state: 'sitting' })
        );
      }
    } catch {
      if (isCurrent(s)) setStatus(s, 'SIT_FAILED');
    } finally {
      s.busy = false;
      if (isCurrent(s)) s.card.sitButton.disabled = false;
    }
  }

  const unmountSession = () => {
    clearEndTimer();
    seq += 1;
    const previous = session;
    session = null;
    previous?.card?.destroy();
    previous?.status?.remove();
    card = null;
  };

  const mountSession = (durationMin = 10) => {
    unmountSession();
    membership = membershipNow();
    currentKey = membershipKey(membership);
    const initial = idleData();
    const peers = membership ? initial.peers || [] : [];
    const status = doc.createElement('p');
    status.className = 'focus-circle-panel__overview-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('data-testid', 'focus-circle-overview-status');
    status.hidden = true;
    card = createQuietCircleOverviewCardUI(host, {
      document: doc,
      visitedToday: initial.visitedToday,
      sittingNow: initial.sittingNow,
      seats: peers.map((p) => publicSeat(p)),
      durationMin,
      onSitTogether: (detail) => sitTogether(detail),
      onJoinSitTogether: (detail) => sitTogether(detail)
    });
    host.appendChild(status);
    session = {
      key: currentKey,
      card,
      status,
      statusKey: '',
      busy: false,
      live: false,
      sit: null,
      visitedToday: initial.visitedToday,
      sittingOthers: initial.sittingNow,
      peers
    };
    void refresh();
  };

  const onMembershipChange = () => {
    if (disposed) return;
    const next = membershipKey(membershipNow());
    if (next === currentKey) return;
    mountSession();
  };

  const onPresenceChange = () => {
    const s = session;
    if (!s || !isCurrent(s) || !membership || s.busy) return;
    // Re-read this circle rather than trusting unscoped global snapshots.
    void refresh();
  };

  globalThis.addEventListener?.(FOCUS_CIRCLE_CHANGE_EVENT, onMembershipChange);
  globalThis.addEventListener?.(FOCUS_CIRCLE_SITTING_EVENT, onPresenceChange);
  try {
    mountSession(options.durationMin);
  } catch (error) {
    disposed = true;
    unmountSession();
    globalThis.removeEventListener?.(FOCUS_CIRCLE_CHANGE_EVENT, onMembershipChange);
    globalThis.removeEventListener?.(FOCUS_CIRCLE_SITTING_EVENT, onPresenceChange);
    throw error;
  }

  return {
    get card() {
      return card;
    },
    get destroyed() {
      return disposed;
    },
    refresh,
    refreshTexts() {
      if (!disposed && session) {
        session.card?.update({});
        setStatus(session, session.statusKey);
      }
    },
    syncMembership: onMembershipChange,
    destroy() {
      if (disposed) return;
      disposed = true;
      globalThis.removeEventListener?.(FOCUS_CIRCLE_CHANGE_EVENT, onMembershipChange);
      globalThis.removeEventListener?.(FOCUS_CIRCLE_SITTING_EVENT, onPresenceChange);
      unmountSession();
    }
  };
}
