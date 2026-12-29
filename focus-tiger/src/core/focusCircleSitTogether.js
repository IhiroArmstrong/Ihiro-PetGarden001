/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T154-K1 Small Circle · Shared Practice — client protocol wrapper.
 * sit_start / sit_join / sit_leave / sit_peek + 4-state silent presence heartbeat,
 * plus a pure clock-aligned phase helper for the T154-K2 UI.
 * Read/request only: no UI imports, no new localStorage keys, no rankings or private text.
 */

import { getCloudApiBaseUrl, postCloudJson } from './cloudApiClient.js';
import {
  FOCUS_CIRCLE_PATH,
  FOCUS_CIRCLE_SCHEMA_VERSION,
  readFocusCircleMembership
} from './focusCircleMembership.js';

export const CIRCLE_SIT_DURATIONS = Object.freeze([5, 10, 20]);
export const CIRCLE_SIT_COUNTDOWN_DEFAULT_SEC = 10;
export const CIRCLE_SIT_COUNTDOWN_MAX_SEC = 60;
export const CIRCLE_PRESENCE_STATES = Object.freeze([
  'sitting',
  'breathing',
  'reflecting',
  'finished'
]);
export const CIRCLE_SIT_PHASES = Object.freeze(['countdown', 'sitting', 'finished']);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isCircleSitDuration(value) {
  return typeof value === 'number' && CIRCLE_SIT_DURATIONS.includes(value);
}

export function isCirclePresenceState(value) {
  return typeof value === 'string' && CIRCLE_PRESENCE_STATES.includes(value);
}

function safeDefaultLocalStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function finiteMs(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Whitelist-parse a shared sit view from the worker. Drops any unknown field.
 * @param {unknown} raw
 */
export function parseCircleSit(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = /** @type {Record<string, unknown>} */ (raw);
  const startsAtMs = finiteMs(o.startsAtMs);
  const endsAtMs = finiteMs(o.endsAtMs);
  const durationMin = Number(o.durationMin);
  if (startsAtMs == null || endsAtMs == null || !isCircleSitDuration(durationMin)) {
    return null;
  }
  const participants = [];
  const seen = new Set();
  if (Array.isArray(o.participants)) {
    for (const p of o.participants) {
      if (!p || typeof p !== 'object') continue;
      const memberId = typeof p.memberId === 'string' ? p.memberId.trim() : '';
      if (!UUID_RE.test(memberId) || seen.has(memberId)) continue;
      seen.add(memberId);
      const row = { memberId };
      const joinedAtMs = finiteMs(p.joinedAtMs);
      if (joinedAtMs != null) row.joinedAtMs = joinedAtMs;
      if (typeof p.nickname === 'string' && p.nickname.trim()) {
        row.nickname = p.nickname.trim().slice(0, 16);
      }
      if (p.badgeKey === 'tiger' || p.badgeKey === 'yin') row.badgeKey = p.badgeKey;
      participants.push(row);
    }
  }
  const phase = CIRCLE_SIT_PHASES.includes(o.phase) ? o.phase : null;
  return {
    sessionId: typeof o.sessionId === 'string' ? o.sessionId : '',
    hostMemberId:
      typeof o.hostMemberId === 'string' && UUID_RE.test(o.hostMemberId)
        ? o.hostMemberId
        : '',
    startsAtMs,
    durationMin,
    endsAtMs,
    phase,
    participants,
    participantCount: participants.length
  };
}

/**
 * Whitelist-parse presenceStates rows.
 * @param {unknown} raw
 */
export function parseCirclePresenceStates(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const memberId = typeof row.memberId === 'string' ? row.memberId.trim() : '';
    if (!UUID_RE.test(memberId) || seen.has(memberId)) continue;
    if (!isCirclePresenceState(row.presenceState)) continue;
    seen.add(memberId);
    out.push({ memberId, presenceState: row.presenceState });
  }
  return out;
}

function resolveMembership({ storage, circleId, memberId }) {
  const membership = readFocusCircleMembership(storage ?? safeDefaultLocalStorage());
  const cid = circleId || membership?.circleId || '';
  const mid = memberId || membership?.memberId || '';
  if (!cid || !mid) return null;
  return { circleId: cid, memberId: mid };
}

async function postCircleAction(action, extra, opts) {
  const {
    postJson = postCloudJson,
    getBaseUrl = getCloudApiBaseUrl,
    storage,
    circleId = '',
    memberId = ''
  } = opts || {};
  if (!getBaseUrl()) {
    return { ok: false, reason: 'cloud_api_unconfigured', skipped: true };
  }
  const ids = resolveMembership({ storage, circleId, memberId });
  if (!ids) return { ok: false, reason: 'no_membership', skipped: true };
  const payload = {
    schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
    action,
    circleId: ids.circleId,
    memberId: ids.memberId,
    ...extra
  };
  let body;
  try {
    body = await postJson(FOCUS_CIRCLE_PATH, { body: JSON.stringify(payload) });
  } catch (err) {
    const status = Number(err?.status);
    return {
      ok: false,
      reason: Number.isFinite(status) && status >= 400 && status < 500 ? 'rejected' : 'network',
      status: Number.isFinite(status) ? status : null,
      skipped: false
    };
  }
  if (!body || typeof body !== 'object' || body.ok !== true) {
    return { ok: false, reason: 'bad_payload', skipped: false };
  }
  return { ok: true, body };
}

function sitResult(res) {
  if (!res.ok) return res;
  const b = res.body;
  const serverNowMs = finiteMs(b.serverNowMs);
  if (serverNowMs == null || typeof b.active !== 'boolean') {
    return { ok: false, reason: 'bad_payload', skipped: false };
  }
  const sit = b.sit == null ? null : parseCircleSit(b.sit);
  if (b.sit != null && !sit) return { ok: false, reason: 'bad_payload', skipped: false };
  const out = {
    ok: true,
    active: b.active,
    serverNowMs,
    receivedAtLocalMs: Date.now(),
    sit,
    skipped: false
  };
  if (typeof b.created === 'boolean') out.created = b.created;
  return out;
}

/**
 * Start a shared sit (5 | 10 | 20 min). If one is already live, the server joins it (created:false).
 * @param {{ durationMin: 5|10|20, countdownSec?: number } & object} opts
 */
export async function startCircleSit(opts = {}) {
  if (!isCircleSitDuration(opts.durationMin)) {
    return { ok: false, reason: 'bad_duration', skipped: true };
  }
  const extra = { durationMin: opts.durationMin };
  if (opts.countdownSec !== undefined) {
    const c = Number(opts.countdownSec);
    if (!Number.isFinite(c)) return { ok: false, reason: 'bad_countdown', skipped: true };
    extra.countdownSec = Math.min(CIRCLE_SIT_COUNTDOWN_MAX_SEC, Math.max(0, Math.round(c)));
  }
  return sitResult(await postCircleAction('sit_start', extra, opts));
}

export async function joinCircleSit(opts = {}) {
  return sitResult(await postCircleAction('sit_join', {}, opts));
}

export async function leaveCircleSit(opts = {}) {
  return sitResult(await postCircleAction('sit_leave', {}, opts));
}

export async function peekCircleSit(opts = {}) {
  return sitResult(await postCircleAction('sit_peek', {}, opts));
}

/**
 * Silent presence heartbeat with optional 4-state code.
 * Omitted state keeps legacy behaviour.
 * @param {{ state?: 'sitting'|'breathing'|'reflecting'|'finished' } & object} opts
 */
export async function sendCirclePresenceHeartbeat(opts = {}) {
  const extra = {};
  if (opts.state !== undefined) {
    if (!isCirclePresenceState(opts.state)) {
      return { ok: false, reason: 'bad_presence_state', skipped: true };
    }
    extra.state = opts.state;
  }
  const res = await postCircleAction('presence_heartbeat', extra, opts);
  if (!res.ok) return res;
  const sittingOthers = Number(res.body.sittingOthers);
  if (!Number.isFinite(sittingOthers)) {
    return { ok: false, reason: 'bad_payload', skipped: false };
  }
  return {
    ok: true,
    sittingOthers,
    presenceState: isCirclePresenceState(res.body.presenceState)
      ? res.body.presenceState
      : 'sitting',
    presenceStates: parseCirclePresenceStates(res.body.presenceStates),
    skipped: false
  };
}

/**
 * Pure phase computation aligned to the server clock.
 * @param {ReturnType<typeof parseCircleSit> | null} sit
 * @param {number} serverNowMs server time sampled in the response
 * @param {number} localNowMs local clock when that response arrived
 * @param {number} [nowLocalMs] current local clock (defaults to Date.now())
 * @returns {{ phase: 'countdown'|'sitting'|'finished'|null, remainingMs: number, alignedNowMs: number|null, startsInMs: number, endsInMs: number }}
 */
export function computeCircleSitPhase(
  sit,
  serverNowMs,
  localNowMs,
  nowLocalMs = Date.now()
) {
  if (!sit || typeof sit !== 'object') {
    return { phase: null, remainingMs: 0, alignedNowMs: null, startsInMs: 0, endsInMs: 0 };
  }
  const server = finiteMs(serverNowMs);
  const local = finiteMs(localNowMs);
  const now = finiteMs(nowLocalMs);
  const alignedNowMs =
    server != null && local != null && now != null
      ? server + (now - local)
      : server != null
        ? server
        : now ?? Date.now();
  const startsInMs = Math.max(0, sit.startsAtMs - alignedNowMs);
  const endsInMs = Math.max(0, sit.endsAtMs - alignedNowMs);
  if (alignedNowMs < sit.startsAtMs) {
    return { phase: 'countdown', remainingMs: startsInMs, alignedNowMs, startsInMs, endsInMs };
  }
  if (alignedNowMs < sit.endsAtMs) {
    return { phase: 'sitting', remainingMs: endsInMs, alignedNowMs, startsInMs, endsInMs };
  }
  return { phase: 'finished', remainingMs: 0, alignedNowMs, startsInMs, endsInMs };
}
