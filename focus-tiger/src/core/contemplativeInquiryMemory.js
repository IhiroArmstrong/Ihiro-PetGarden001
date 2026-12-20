/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID,
  isKnownContemplativeInquiryKoanId
} from './contemplativeInquiryCatalog.js';

export const CONTEMPLATIVE_INQUIRY_STORAGE_KEY =
  'focus-tiger.contemplative-inquiry-ex1.v1';

export const CONTEMPLATIVE_INQUIRY_SIT_MS = 5 * 60 * 1000;

export const CONTEMPLATIVE_INQUIRY_SIDE_KEYS = Object.freeze([
  'CI_EX1_SIDE_2',
  'CI_EX1_SIDE_3',
  'CI_EX1_SIDE_4',
  'CI_EX1_SIDE_5'
]);

/**
 * @returns {Storage | null}
 */
function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    // SecurityError when storage is disabled
    return null;
  }
}

/**
 * @param {unknown} list
 * @returns {string[]}
 */
function normalizeSatQuestionIds(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (isKnownContemplativeInquiryKoanId(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function defaultState() {
  return {
    firewallSeen: false,
    disabled: false,
    visitCount: 0,
    lastQuestionId: CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID,
    satQuestionIds: []
  };
}

function readStore(storage) {
  if (!storage || typeof storage.getItem !== 'function') {
    return defaultState();
  }
  try {
    const raw = storage.getItem(CONTEMPLATIVE_INQUIRY_STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      firewallSeen: parsed?.firewallSeen === true,
      disabled: parsed?.disabled === true,
      visitCount: Number.isFinite(parsed?.visitCount)
        ? Math.max(0, Math.floor(parsed.visitCount))
        : 0,
      lastQuestionId: isKnownContemplativeInquiryKoanId(parsed?.lastQuestionId)
        ? parsed.lastQuestionId
        : CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID,
      satQuestionIds: normalizeSatQuestionIds(parsed?.satQuestionIds)
    };
  } catch {
    return defaultState();
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{ firewallSeen?: boolean, disabled?: boolean, visitCount?: number, lastQuestionId?: string, satQuestionIds?: string[] }} patch
 */
function writeStore(storage, patch) {
  if (!storage || typeof storage.setItem !== 'function') return readStore(storage);
  const next = { ...readStore(storage), ...patch };
  const normalized = {
    firewallSeen: next.firewallSeen === true,
    disabled: next.disabled === true,
    visitCount: Math.max(0, Math.floor(next.visitCount || 0)),
    lastQuestionId: isKnownContemplativeInquiryKoanId(next.lastQuestionId)
      ? next.lastQuestionId
      : CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID,
    satQuestionIds: normalizeSatQuestionIds(next.satQuestionIds)
  };
  const payload = JSON.stringify(normalized);
  try {
    const prev = storage.getItem(CONTEMPLATIVE_INQUIRY_STORAGE_KEY);
    if (prev === payload) return normalized;
    storage.setItem(CONTEMPLATIVE_INQUIRY_STORAGE_KEY, payload);
  } catch {
    // quota / private mode: keep the in-memory result, never throw into click handlers
  }
  return normalized;
}

/**
 * @param {Storage | null | undefined} [storage]
 */
export function readContemplativeInquiryMemory(storage) {
  return readStore(storage ?? defaultStorage());
}

/**
 * @param {Storage | null | undefined} [storage]
 */
export function isContemplativeInquiryMenuVisible(storage) {
  return readContemplativeInquiryMemory(storage).disabled !== true;
}

/**
 * @param {Storage | null | undefined} [storage]
 */
export function markContemplativeInquiryFirewallSeen(storage) {
  return writeStore(
    storage ?? defaultStorage(),
    { firewallSeen: true }
  );
}

/**
 * @param {Storage | null | undefined} [storage]
 */
export function disableContemplativeInquiryMenu(storage) {
  return writeStore(
    storage ?? defaultStorage(),
    { disabled: true, firewallSeen: true }
  );
}

/**
 * @param {Storage | null | undefined} [storage]
 */
export function incrementContemplativeInquiryVisit(storage) {
  const cur = readContemplativeInquiryMemory(storage);
  return writeStore(
    storage ?? defaultStorage(),
    { visitCount: cur.visitCount + 1, firewallSeen: true }
  );
}

/**
 * Remember the user's selected koan for the next open.
 * @param {Storage | null | undefined} storage
 * @param {string} questionId
 */
export function setContemplativeInquiryQuestion(storage, questionId) {
  const nextId = isKnownContemplativeInquiryKoanId(questionId)
    ? questionId
    : CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID;
  return writeStore(storage ?? defaultStorage(), { lastQuestionId: nextId });
}

/**
 * Record that the user has sat with a koan (subtle marker only; no score or streak).
 * @param {Storage | null | undefined} storage
 * @param {string} questionId
 */
export function markContemplativeInquiryQuestionSat(storage, questionId) {
  const targetStorage = storage ?? defaultStorage();
  const cur = readContemplativeInquiryMemory(targetStorage);
  if (!isKnownContemplativeInquiryKoanId(questionId)) return cur;
  const satQuestionIds = cur.satQuestionIds.includes(questionId)
    ? cur.satQuestionIds
    : [...cur.satQuestionIds, questionId];
  return writeStore(targetStorage, {
    lastQuestionId: questionId,
    satQuestionIds
  });
}

/**
 * Side prompt key for return visits 2–5 (visitCount 1–4 before this round starts).
 * @param {number} visitCount
 * @returns {string | null}
 */
export function contemplativeInquirySideKey(visitCount) {
  if (visitCount >= 1 && visitCount <= 4) {
    return CONTEMPLATIVE_INQUIRY_SIDE_KEYS[visitCount - 1];
  }
  return null;
}
