/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * One-time beside-seat codes. Does not gate Sit.
 */

import { getCloudApiBaseUrl, postCloudJson } from './cloudApiClient.js';
import { getViewerTimeZone, toLocalDayKey } from './focusCircleDayKey.js';
import {
  FOCUS_CIRCLE_CHANGE_EVENT,
  FOCUS_CIRCLE_MUTATION_TIMEOUT_MS,
  FOCUS_CIRCLE_PATH,
  FOCUS_CIRCLE_SCHEMA_VERSION,
  isFocusCircleClientEnabled,
  newFocusCircleMemberId,
  normalizeFocusCircleCode,
  readFocusCircleMembership,
  setFocusCircleBesideSink,
  withFocusCircleRequestTimeout,
  writeFocusCircleMembership
} from './focusCircleMembership.js';

export const BESIDE_SEAT_QUERY_PARAM = 'besideSeat';
export const BESIDE_JOIN_QUERY_PARAM = 'besideJoin';
export const BESIDE_CODE_LENGTH = 8;
export const BESIDE_UNUSED_QUOTA = 5;
export const BESIDE_SNAPSHOT_STORAGE_KEY = 'focus-tiger.focus-circle-beside.v1';

const CODE_RE = /^[A-HJ-NP-Z2-9]{8}$/;

/** Sit never reads this. */
export function besideSeatBlocksSit() {
  return false;
}

/**
 * @param {unknown} value
 * @returns {string | null}
 */
export function normalizeBesideCode(value) {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE_RE.test(code) ? code : null;
}

/**
 * @param {string} [search]
 * @returns {'0' | null}
 */
export function readBesideSeatQueryFlag(search = '') {
  const raw = String(search || '');
  const q = raw.startsWith('?') ? raw.slice(1) : raw;
  try {
    const value = new URLSearchParams(q).get(BESIDE_SEAT_QUERY_PARAM);
    if (value === '0' || value === 'false') return '0';
    return null;
  } catch {
    return null;
  }
}

/**
 * @param {string} [search]
 */
export function isBesideSeatClientEnabled(search = '') {
  return readBesideSeatQueryFlag(search) !== '0' && isFocusCircleClientEnabled({ search });
}

/**
 * @param {string} [search]
 * @returns {string | null}
 */
export function readBesideJoinQueryCode(search = '') {
  const raw = String(search || '');
  const q = raw.startsWith('?') ? raw.slice(1) : raw;
  try {
    return normalizeBesideCode(new URLSearchParams(q).get(BESIDE_JOIN_QUERY_PARAM) ?? '');
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 */
export function readBesideSnapshot(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(BESIDE_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const unused = Array.isArray(parsed.unused)
      ? parsed.unused.map((code) => normalizeBesideCode(code)).filter(Boolean)
      : [];
    const remaining = Number(parsed.remaining);
    const seated = Number(parsed.besideSeatedCount);
    return {
      unused,
      remaining: Number.isFinite(remaining) ? remaining : BESIDE_UNUSED_QUOTA,
      invitedWasHere: parsed.invitedWasHere === true,
      invitedWasHereName:
        typeof parsed.invitedWasHereName === 'string' && parsed.invitedWasHereName.trim()
          ? parsed.invitedWasHereName.trim()
          : null,
      besideSeatedCount: Number.isFinite(seated) ? Math.max(0, Math.floor(seated)) : 0
    };
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {ReturnType<typeof readBesideSnapshot>} snapshot
 */
export function writeBesideSnapshot(storage, snapshot) {
  if (!storage) return false;
  try {
    if (!snapshot) {
      storage.removeItem(BESIDE_SNAPSHOT_STORAGE_KEY);
      if (storage.getItem(BESIDE_SNAPSHOT_STORAGE_KEY) != null) return false;
    } else {
      storage.setItem(BESIDE_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
      const readBack = storage.getItem(BESIDE_SNAPSHOT_STORAGE_KEY);
      if (readBack !== JSON.stringify(snapshot)) return false;
    }
  } catch {
    // quota / private mode — do not notify listeners with stale storage
    return false;
  }
  try {
    globalThis.dispatchEvent?.(new Event(FOCUS_CIRCLE_CHANGE_EVENT));
  } catch {
    // non-DOM tests
  }
  return true;
}

setFocusCircleBesideSink((fields) => {
  const storage = globalThis.localStorage;
  if (!storage) return;
  if (!fields) {
    writeBesideSnapshot(storage, null);
    return;
  }
  writeBesideSnapshot(storage, {
    unused: fields.unused,
    remaining: fields.remaining ?? BESIDE_UNUSED_QUOTA,
    invitedWasHere: fields.invitedWasHere,
    invitedWasHereName: fields.invitedWasHereName,
    besideSeatedCount: Number.isFinite(Number(fields.besideSeatedCount))
      ? Math.max(0, Math.floor(Number(fields.besideSeatedCount)))
      : (readBesideSnapshot(storage)?.besideSeatedCount ?? 0)
  });
});

/** Circle drawings stay a single quiet row. Matches the circle cap of 8. */
export const BESIDE_SEAT_FIGURE_CAP = 8;

/**
 * How many sitting outlines to draw, and how many of them accepted a seat code.
 * @param {{ memberCount?: number, seatedCount?: number }} input
 * @returns {{ total: number, seated: number }}
 */
export function besideSeatFigures({ memberCount = 0, seatedCount = 0 } = {}) {
  const total = Math.max(
    0,
    Math.min(BESIDE_SEAT_FIGURE_CAP, Math.floor(Number(memberCount) || 0))
  );
  const seated = Math.max(0, Math.min(total, Math.floor(Number(seatedCount) || 0)));
  return { total, seated };
}

/**
 * This browser just sat down with a seat code. At least one figure is pale gold
 * before the next status poll arrives.
 * @param {Storage | null | undefined} storage
 */
export function noteBesideSelfSeated(storage) {
  const prev = readBesideSnapshot(storage);
  writeBesideSnapshot(storage, {
    unused: prev?.unused ?? [],
    remaining: prev?.remaining ?? BESIDE_UNUSED_QUOTA,
    invitedWasHere: prev?.invitedWasHere === true,
    invitedWasHereName: prev?.invitedWasHereName ?? null,
    besideSeatedCount: Math.max(1, prev?.besideSeatedCount ?? 0)
  });
}

/**
 * @param {unknown} err
 */
function mapBesideError(err) {
  const status = err && typeof err === 'object' ? Number(err.status) : 0;
  const code =
    err && typeof err === 'object' && err.body && typeof err.body === 'object'
      ? String(err.body.error || '')
      : '';
  if (status === 408) return 'timeout';
  if (code === 'beside_quota') return 'beside_quota';
  if (code === 'beside_used') return 'beside_used';
  if (code === 'circle_full') return 'circle_full';
  if (code === 'beside_not_found' || status === 404) return 'beside_not_found';
  if (code === 'bad_beside_code') return 'bad_beside_code';
  if (code === 'not_member') return 'not_member';
  return 'network';
}

/**
 * @param {object} opts
 * @param {'beside_issue' | 'beside_join' | 'beside_revoke'} opts.action
 */
async function postBeside(opts) {
  const {
    postJson = postCloudJson,
    getBaseUrl = getCloudApiBaseUrl,
    action,
    code = '',
    circleId = '',
    memberId = '',
    search = ''
  } = opts;
  if (!isBesideSeatClientEnabled(search) || !getBaseUrl()) {
    return { ok: false, reason: 'disabled', skipped: true };
  }
  const payload = {
    schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
    action,
    viewerDayKey: toLocalDayKey(),
    viewerTimeZone: getViewerTimeZone()
  };
  if (action === 'beside_join') {
    payload.code = code;
    payload.memberId = memberId;
  } else {
    payload.circleId = circleId;
    payload.memberId = memberId;
    if (action === 'beside_revoke') payload.code = code;
  }
  try {
    const body = await withFocusCircleRequestTimeout(
      postJson(FOCUS_CIRCLE_PATH, { body: JSON.stringify(payload) }, {
        timeoutMs: FOCUS_CIRCLE_MUTATION_TIMEOUT_MS
      }),
      FOCUS_CIRCLE_MUTATION_TIMEOUT_MS
    );
    return { ok: true, body, skipped: false };
  } catch (err) {
    return { ok: false, reason: mapBesideError(err), skipped: true };
  }
}

/**
 * Seated-figure count for a snapshot written after beside_issue / beside_revoke.
 * Prefer the server count; when the response omits it, keep the stored count
 * instead of silently resetting the pale-gold figures to 0.
 * @param {unknown} body
 * @param {Storage | null | undefined} storage
 */
function resolveBesideSeatedCountForWrite(body, storage) {
  const raw = body && typeof body === 'object' ? body.besideSeatedCount : undefined;
  if (raw != null) {
    const seated = Number(raw);
    if (Number.isFinite(seated)) return Math.max(0, Math.floor(seated));
  }
  return readBesideSnapshot(storage)?.besideSeatedCount ?? 0;
}

/**
 * @param {object} [opts]
 */
export async function issueBesideSeat(opts = {}) {
  const storage = opts.storage ?? globalThis.localStorage;
  const search = opts.search ?? '';
  const membership = readFocusCircleMembership(storage);
  if (!membership) return { ok: false, reason: 'need_circle', skipped: true };
  const result = await postBeside({
    ...opts,
    action: 'beside_issue',
    circleId: membership.circleId,
    memberId: membership.memberId,
    search
  });
  if (!result.ok) return result;
  const besideCode = normalizeBesideCode(result.body?.besideCode);
  if (!besideCode) return { ok: false, reason: 'network', skipped: true };
  const unused = Array.isArray(result.body.besideUnused)
    ? result.body.besideUnused.map((code) => normalizeBesideCode(code)).filter(Boolean)
    : [besideCode];
  writeBesideSnapshot(storage, {
    unused,
    remaining: Number(result.body.besideRemaining),
    invitedWasHere: result.body.invitedWasHere === true,
    invitedWasHereName:
      typeof result.body.invitedWasHereName === 'string'
        ? result.body.invitedWasHereName
        : null,
    besideSeatedCount: resolveBesideSeatedCountForWrite(result.body, storage)
  });
  return { ok: true, besideCode, skipped: false };
}

/**
 * @param {object} [opts]
 */
export async function revokeBesideSeat(opts = {}) {
  const storage = opts.storage ?? globalThis.localStorage;
  const membership = readFocusCircleMembership(storage);
  const code = normalizeBesideCode(opts.code);
  if (!membership) return { ok: false, reason: 'need_circle', skipped: true };
  if (!code) return { ok: false, reason: 'bad_beside_code', skipped: true };
  const result = await postBeside({
    ...opts,
    action: 'beside_revoke',
    code,
    circleId: membership.circleId,
    memberId: membership.memberId,
    search: opts.search ?? ''
  });
  if (!result.ok) return result;
  const unused = Array.isArray(result.body?.besideUnused)
    ? result.body.besideUnused.map((item) => normalizeBesideCode(item)).filter(Boolean)
    : [];
  writeBesideSnapshot(storage, {
    unused,
    remaining: Number(result.body?.besideRemaining),
    invitedWasHere: result.body?.invitedWasHere === true,
    invitedWasHereName:
      typeof result.body?.invitedWasHereName === 'string'
        ? result.body.invitedWasHereName
        : null,
    besideSeatedCount: resolveBesideSeatedCountForWrite(result.body, storage)
  });
  return { ok: true, skipped: false };
}

/**
 * @param {object} [opts]
 */
export async function joinBesideSeat(opts = {}) {
  const storage = opts.storage ?? globalThis.localStorage;
  const search = opts.search ?? '';
  const code = normalizeBesideCode(opts.code);
  if (!code) return { ok: false, reason: 'bad_beside_code', skipped: true };
  if (readFocusCircleMembership(storage)) {
    return { ok: false, reason: 'already_in_circle', skipped: true };
  }
  if (!isBesideSeatClientEnabled(search)) {
    return { ok: false, reason: 'disabled', skipped: true };
  }
  const memberId = newFocusCircleMemberId();
  const result = await postBeside({
    ...opts,
    action: 'beside_join',
    code,
    memberId,
    search
  });
  if (!result.ok) return result;
  const circleCode = normalizeFocusCircleCode(result.body?.code);
  const circleId = typeof result.body?.circleId === 'string' ? result.body.circleId : '';
  const savedMemberId =
    typeof result.body?.memberId === 'string' ? result.body.memberId : memberId;
  const onlineCount = Number(result.body?.onlineCount);
  const rosterCount = Number(result.body?.memberCount);
  const saved = writeFocusCircleMembership(storage, {
    circleId,
    memberId: savedMemberId,
    code: circleCode,
    memberCount: Number.isFinite(onlineCount) ? onlineCount : rosterCount,
    rosterCount: Number.isFinite(rosterCount) ? rosterCount : undefined
  });
  if (!saved) return { ok: false, reason: 'storage_failed', skipped: true };
  noteBesideSelfSeated(storage);
  return { ok: true, membership: saved, skipped: false };
}
