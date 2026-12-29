/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T154-K2e — read-only, in-memory bridge from The Quiet Circle shared-sit
 * summary to the personal Growth view.
 *
 * The event is dispatched on window. This module mounts nothing and writes no
 * storage. Its output is for the user's own Growth view only, never for sharing
 * with the circle.
 */

import { isInnerMirrorCrisis } from './innerMirror/innerMirrorCrisis.js';

export const QUIET_CIRCLE_SHARED_SUMMARY_EVENT = 'focus-tiger:quiet-circle-shared-summary';

export const QUIET_CIRCLE_GROWTH_SUMMARY_FIELDS = Object.freeze([
  'participantCount',
  'sharedQuietCount',
  'durationMinutes',
  'reflectionLine',
  'completedAt'
]);

const EMPTY = Object.freeze([]);

const PRIVATE_SOURCE_FIELDS = [
  'confideText',
  'confideReply',
  'journalText',
  'crisisText',
  'privateNote',
  'diaryText'
];

const NON_SUMMARY_TYPES = new Set(['confide', 'journal', 'crisis']);

function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function own(object, key) {
  if (!Object.prototype.hasOwnProperty.call(object, key)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor) return undefined;
  // The producer sends plain data properties. Do not execute accessors.
  if (!('value' in descriptor)) throw new TypeError('Unsupported summary property');
  return descriptor.value;
}

function isCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isDuration(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isTimestamp(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return false;
  const [, y, mo, d, h, mi, s] = match.map(Number);
  if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || s > 59) return false;
  const days = new Date(Date.UTC(2000, mo, 0)).getUTCDate();
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const maxDay = mo === 2 && !leap ? days - 1 : days;
  return d >= 1 && d <= maxDay && Number.isFinite(Date.parse(value));
}

function safeReflection(detail, line, checkCrisis) {
  if (typeof line !== 'string' || !line.trim()) return '';
  try {
    for (const key of PRIVATE_SOURCE_FIELDS) {
      const secret = own(detail, key);
      if (typeof secret === 'string' && secret.trim() && line.includes(secret.trim())) return '';
    }
    const crisis = checkCrisis({ text: line });
    if (crisis !== false) {
      if (crisis && (typeof crisis === 'object' || typeof crisis === 'function') &&
          typeof crisis.then === 'function') {
        Promise.resolve(crisis).catch(() => {});
      }
      return '';
    }
    return line;
  } catch {
    return '';
  }
}

function shape(detail, checkCrisis) {
  try {
    if (!isRecord(detail)) return null;
    if (NON_SUMMARY_TYPES.has(own(detail, 'type'))) return null;
    if (own(detail, 'crisis') === true || own(detail, 'isCrisis') === true ||
        own(detail, 'deleted') === true) return null;

    const participantCount = own(detail, 'participantCount');
    const sharedQuietCount = own(detail, 'sharedQuietCount');
    const durationMinutes = own(detail, 'durationMinutes');
    const completedAt = own(detail, 'completedAt');
    const reflectionLine = own(detail, 'reflectionLine');

    if (!isCount(participantCount) || !isCount(sharedQuietCount) || !isDuration(durationMinutes)) {
      return null;
    }
    // The producer maps missing numeric input to zero. An entirely zero record
    // contains no usable shared-sit information.
    if (participantCount === 0 && sharedQuietCount === 0 && durationMinutes === 0) return null;
    if (completedAt !== null && !isTimestamp(completedAt)) return null;
    if (reflectionLine !== undefined && typeof reflectionLine !== 'string') return null;

    return Object.freeze({
      participantCount,
      sharedQuietCount,
      durationMinutes,
      // The user's own optional line is promised only to their personal Growth view.
      reflectionLine: safeReflection(detail, reflectionLine, checkCrisis),
      completedAt
    });
  } catch {
    return null;
  }
}

/**
 * Shape one event detail into a frozen list containing zero or one summary.
 * Missing or corrupt input returns an empty list.
 * @param {unknown} detail
 * @param {{ checkCrisis?: (input: {text: string}) => boolean }} [options]
 */
export function buildQuietCircleGrowthSummaries(detail, options = {}) {
  try {
    const checkCrisis = typeof options?.checkCrisis === 'function'
      ? options.checkCrisis
      : isInnerMirrorCrisis;
    const summary = shape(detail, checkCrisis);
    return summary ? Object.freeze([summary]) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function notify(callback, value) {
  if (typeof callback !== 'function') return;
  try {
    const result = callback(value);
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {
    // A consumer must not disrupt the Quiet Circle sender.
  }
}

/**
 * Create an in-memory bridge. Start it early in the formal app before shared
 * sessions end; earlier events are not replayed by the browser.
 *
 * @param {{
 *   target?: EventTarget | null,
 *   autoStart?: boolean,
 *   onChange?: (summaries: readonly object[]) => void,
 *   checkCrisis?: (input: {text: string}) => boolean
 * }} [options]
 */
export function createQuietCircleGrowthSummaryBridge(options = {}) {
  const opts = isRecord(options) ? options : {};
  const target = 'target' in opts ? opts.target : globalThis.window;
  let summaries = EMPTY;
  let listening = false;
  let destroyed = false;
  // Retain source objects only to make replay alongside later reads idempotent.
  let received = new WeakMap();

  function receive(detail) {
    if (destroyed) return EMPTY;
    const shaped = buildQuietCircleGrowthSummaries(detail, opts);
    if (shaped.length === 0) return EMPTY;
    try {
      if (received.has(detail)) return Object.freeze([received.get(detail)]);
      received.set(detail, shaped[0]);
    } catch {
      return EMPTY;
    }
    summaries = Object.freeze([...summaries, shaped[0]]);
    notify(opts.onChange, summaries);
    return shaped;
  }

  function receiveMany(details) {
    if (destroyed || !Array.isArray(details)) return EMPTY;
    const accepted = [];
    try {
      for (const detail of details) {
        const result = receive(detail);
        if (result.length) accepted.push(result[0]);
      }
    } catch {
      // Keep only the valid summaries already accepted.
    }
    return Object.freeze(accepted);
  }

  function onSummary(event) {
    try {
      if (!listening || destroyed || !event) return;
      if (event.type !== QUIET_CIRCLE_SHARED_SUMMARY_EVENT) return;
      receive(event.detail);
    } catch {
      // Ignore malformed events.
    }
  }

  function start() {
    if (destroyed) return false;
    if (listening) return true;
    try {
      if (!target || typeof target.addEventListener !== 'function' ||
          typeof target.removeEventListener !== 'function') return false;
      target.addEventListener(QUIET_CIRCLE_SHARED_SUMMARY_EVENT, onSummary);
      listening = true;
      return true;
    } catch {
      return false;
    }
  }

  function stop() {
    if (!listening) return;
    listening = false;
    try {
      target.removeEventListener(QUIET_CIRCLE_SHARED_SUMMARY_EVENT, onSummary);
    } catch {
      // The inactive listener ignores any later event.
    }
  }

  function clear() {
    const changed = summaries.length > 0;
    summaries = EMPTY;
    received = new WeakMap();
    if (changed) notify(opts.onChange, summaries);
  }

  function destroy() {
    stop();
    summaries = EMPTY;
    received = new WeakMap();
    destroyed = true;
  }

  const bridge = Object.freeze({
    read: () => summaries,
    receive,
    receiveMany,
    start,
    stop,
    clear,
    destroy
  });

  if (opts.autoStart !== false) start();
  return bridge;
}
