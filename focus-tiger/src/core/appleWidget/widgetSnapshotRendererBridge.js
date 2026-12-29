/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T151-K1b — renderer bridge for the four-field Apple widget snapshot (#2889).
 * Reads only; never writes storage or loads desktop modules.
 */
import { isInnerMirrorCrisis, isInnerMirrorCrisisRoute } from '../innerMirror/innerMirrorCrisis.js';

export const WIDGET_TITLE_MAX_LENGTH = 60;
export const WIDGET_QUOTE_MAX_LENGTH = 140;
export const WIDGET_DAY_PHASES = Object.freeze(['morning', 'afternoon', 'evening', 'night']);

/** @typedef {Record<string, any>} Row */

/** @param {any} value */
function isObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** @param {any} obj @param {string} key @returns {any} */
function own(obj, key) {
  return isObject(obj) && Object.hasOwn(obj, key) ? obj[key] : undefined;
}

const PRIVATE_FLAGS = [
  'containsPrivateText', 'isPrivate', 'private', 'isCrisis', 'crisis',
  'crisisSignal', 'crisisDetected', 'hasCrisisSignal', 'isJournal', 'isConfide'
];
const TAG_FIELDS = ['source', 'kind', 'type', 'category', 'origin', 'visibility', 'tags', 'labels'];
const PRIVATE_TEXT_FIELDS = [
  'journal', 'journalText', 'journalEntry', 'journalEntries', 'diary', 'diaryText',
  'confide', 'confideText', 'innerMirror', 'innerMirrorText', 'crisisText', 'privateText'
];

/** @param {string} status @param {string} [reason] */
function statusResult(status, reason) {
  /** @type {Record<string, any>} */
  const out = { ok: status === 'synced' || status === 'applied' || status === 'skipped', status };
  if (reason) out.reason = reason;
  return Object.freeze(out);
}

class BridgeStop extends Error {
  /** @param {string} status @param {string} reason */
  constructor(status, reason) {
    super(reason);
    this.status = status;
    this.reason = reason;
  }
}

/** @param {string} status @param {string} reason @returns {never} */
function stop(status, reason) {
  throw new BridgeStop(status, reason);
}

/** @param {any} value @param {number} [depth] @returns {boolean} */
function isPrivateTag(value, depth = 0) {
  if (Array.isArray(value)) {
    if (depth >= 3) return true;
    return value.some((item) => isPrivateTag(item, depth + 1));
  }
  if (typeof value !== 'string') return false;
  const tag = value.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
  if (tag === 'private' || tag === 'sensitive') return true;
  if (['日记', '日記', '倾诉', '危機', '危机'].some((word) => tag.includes(word))) return true;
  return ['journal', 'diary', 'confide', 'confession', 'innermirror', 'crisis'].some((word) => tag.includes(word));
}

/** @param {any} value */
function flagActive(value) {
  if (value === undefined || value === null || value === false || value === 0 || value === '') return false;
  if (typeof value === 'string' && ['false', '0', 'no', 'none'].includes(value.trim().toLowerCase())) return false;
  return true;
}

/** @param {any} value @returns {Row[]} */
function layers(value) {
  if (!isObject(value)) return [];
  const metadata = own(value, 'metadata');
  return isObject(metadata) ? [value, metadata] : [value];
}

/** @param {any} value */
function isPrivate(value) {
  return layers(value).some(
    (row) =>
      PRIVATE_FLAGS.some((key) => flagActive(own(row, key))) ||
      TAG_FIELDS.some((key) => isPrivateTag(own(row, key)))
  );
}

/** @param {string} value */
function cleanText(value) {
  return value
    .replace(/[\t\n\v\f\r\u0085\u2028\u2029]/g, ' ')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

/** @param {any} value @returns {string} */
function comparable(value) {
  return typeof value === 'string' ? cleanText(value).toLowerCase() : '';
}

/** @param {any[]} roots */
function collectPrivateTexts(roots) {
  /** @type {string[]} */
  const found = [];
  /** @param {any} value @param {number} depth */
  const visit = (value, depth) => {
    if (typeof value === 'string') {
      const c = comparable(value);
      if (c) found.push(c);
    } else if (depth < 3 && Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
    } else if (depth < 3 && isObject(value)) {
      for (const key of ['text', 'content', 'title']) visit(own(value, key), depth + 1);
    }
  };
  for (const root of roots) {
    for (const row of layers(root)) {
      for (const key of PRIVATE_TEXT_FIELDS) visit(own(row, key), 0);
    }
  }
  return found;
}

/** @param {string} raw @param {string} shown @param {string[]} privateTexts */
function duplicatesPrivate(raw, shown, privateTexts) {
  const original = comparable(raw);
  const displayed = shown.toLowerCase();
  return privateTexts.some(
    (secret) =>
      original.includes(secret) ||
      displayed.includes(secret) ||
      (original.length >= 12 && secret.includes(original))
  );
}

/** @type {readonly string[]} */
const REMOVED_STATUSES = [
  'draft', 'pending', 'pending_confirmation', 'awaiting_confirmation', 'unconfirmed',
  'unsaved', 'suggested', 'proposed', 'deleted', 'declined', 'rejected', 'skipped',
  'dismissed', 'conflict', 'contradicted', 'contradictory', 'crisis'
];

/** @param {any} value */
function explicitlyConfirmed(value) {
  return ['confirmed', 'userConfirmed', 'userSaved'].some((key) => own(value, key) === true);
}

/** @param {Row} value */
function unconfirmed(value) {
  for (const row of layers(value)) {
    for (const key of ['confirmed', 'userConfirmed', 'userSaved']) {
      const flag = own(row, key);
      if (flag !== undefined && flag !== true) return true;
    }
    for (const key of ['unconfirmed', 'pending', 'draft', 'isDraft', 'deleted', 'declined', 'rejected', 'skipped', 'contradicted', 'contradictory']) {
      if (flagActive(own(row, key))) return true;
    }
    const status = own(row, 'status');
    if (typeof status === 'string') {
      const normalized = status.toLowerCase().replace(/[\s-]+/g, '_');
      if (REMOVED_STATUSES.includes(normalized)) return true;
    }
    const needsConfirmation =
      flagActive(own(row, 'generated')) ||
      TAG_FIELDS.some((key) => {
        const tag = own(row, key);
        const list = Array.isArray(tag) ? tag : [tag];
        return list.some(
          (item) =>
            typeof item === 'string' &&
            ['reflection', 'observation', 'generated', 'ai', 'suggestion', 'draft', 'pending', 'unconfirmed', 'reflectioncompanionpattern'].includes(
              item.toLowerCase().replace(/[^a-z0-9]/g, '')
            )
        );
      });
    if (needsConfirmation && !explicitlyConfirmed(value)) return true;
  }
  return false;
}

/** @param {any} result */
function blockedBy(result) {
  if (result && typeof result.then === 'function') {
    Promise.resolve(result).catch(() => {});
  }
  return result !== false;
}

/**
 * Resolve safety checks. Additional checks can only restrict the shared guard.
 * @param {Row} state
 * @param {Row} options
 */
function createSafety(state, options) {
  const locale = ['en', 'ja', 'zh'].includes(own(state, 'locale')) ? own(state, 'locale') : 'en';

  /** @param {string} text */
  function checkText(text) {
    try {
      /** @type {Row} */
      const input = { text, locale };
      if (blockedBy(isInnerMirrorCrisis(/** @type {any} */ (input)))) stop('blocked', 'crisis');
      if (options.crisisChecker !== undefined) {
        if (typeof options.crisisChecker !== 'function' || blockedBy(options.crisisChecker(input))) {
          stop('blocked', 'crisis');
        }
      }
    } catch {
      stop('blocked', 'crisis');
    }
  }

  /** @param {any} value */
  function inspect(value) {
    if (typeof value === 'string') {
      checkText(value);
      const cleaned = cleanText(value);
      if (cleaned !== value) checkText(cleaned);
      const visible = cleaned.replace(/[\u200b-\u200d\u2060\ufeff]/g, '');
      if (visible !== cleaned) checkText(visible);
      return;
    }
    for (const row of layers(value)) {
      const route = own(row, 'route');
      try {
        const crisisRoute = isInnerMirrorCrisisRoute(route);
        if (blockedBy(crisisRoute)) stop('blocked', 'crisis');
        if (options.routeChecker !== undefined) {
          if (typeof options.routeChecker !== 'function' || blockedBy(options.routeChecker(route))) {
            stop('blocked', 'crisis');
          }
        }
      } catch {
        stop('blocked', 'crisis');
      }
      if (
        ['isCrisis', 'crisis', 'crisisSignal', 'crisisDetected', 'hasCrisisSignal', 'semanticCrisis'].some((key) =>
          flagActive(own(row, key))
        ) ||
        own(row, 'status') === 'crisis' ||
        own(row, 'verdict') === 'late_crisis'
      ) {
        stop('blocked', 'crisis');
      }
      for (const key of TAG_FIELDS) {
        const tag = own(row, key);
        const list = Array.isArray(tag) ? tag.flat(2) : [tag];
        if (list.some((item) => typeof item === 'string' && /crisis|危机|危機/i.test(item))) {
          stop('blocked', 'crisis');
        }
      }
      for (const key of [...PRIVATE_TEXT_FIELDS, 'originalText', 'userText']) {
        const attached = own(row, key);
        if (typeof attached === 'string') inspect(attached);
        else if (isObject(attached)) {
          for (const sub of ['text', 'content', 'title']) {
            const part = own(attached, sub);
            if (typeof part === 'string') inspect(part);
          }
        }
      }
    }
  }
  return { checkText, inspect };
}

/** @param {Row} base @param {Row} next */
function mergeOptions(base, next) {
  const merged = { ...base, ...next };
  if (Object.hasOwn(next, 'desktopShell') || Object.hasOwn(next, 'windowObj')) {
    delete merged.desktopShell;
    delete merged.windowObj;
    if (Object.hasOwn(next, 'desktopShell')) merged.desktopShell = next.desktopShell;
    if (Object.hasOwn(next, 'windowObj')) merged.windowObj = next.windowObj;
  }
  return merged;
}

/** @param {Row} options */
function target(options) {
  if (Object.hasOwn(options, 'desktopShell')) {
    return { kind: 'injected', shell: options.desktopShell, win: undefined };
  }
  if (Object.hasOwn(options, 'windowObj')) {
    return { kind: 'window', shell: options.windowObj?.desktopShell, win: options.windowObj };
  }
  if (typeof window !== 'undefined') {
    return { kind: 'global', shell: /** @type {any} */ (window).desktopShell, win: window };
  }
  return { kind: 'none', shell: undefined, win: undefined };
}

/** @param {any} error */
function fromError(error) {
  if (error instanceof BridgeStop) return statusResult(error.status, error.reason);
  return statusResult('invalid', 'invalid_state');
}

/** @param {string} value @param {number} maxLength */
function sanitizeText(value, maxLength) {
  const cleaned = cleanText(value);
  if (!cleaned) return null;
  const parts =
    typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(cleaned), (s) => s.segment)
      : Array.from(cleaned);
  if (parts.length <= maxLength && Array.from(cleaned).length <= maxLength) return cleaned;

  let out = '';
  let count = 0;
  for (const part of parts) {
    const size = Array.from(part).length;
    if (count + size > maxLength - 1) break;
    out += part;
    count += size;
  }
  const boundary = out.lastIndexOf(' ');
  const next = cleaned.slice(out.length, out.length + 1);
  if (
    next !== ' ' &&
    boundary > 0 &&
    Array.from(out.slice(0, boundary)).length >= Math.floor(maxLength * 0.7)
  ) {
    out = out.slice(0, boundary);
  }
  return out.trimEnd() + '…';
}

/** @param {Date} date */
function iso(date) {
  if (Number.isNaN(date.getTime())) return null;
  const value = date.toISOString();
  return /^\d{4}-/.test(value) ? value : null;
}

/** @param {any} value @returns {string | null} */
function timestamp(value) {
  if (value instanceof Date) return iso(new Date(value.getTime()));
  if (typeof value !== 'string' || value.length > 40) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!m) return null;
  const [, ys, mos, ds, hs, mis, ss = '00', fraction = '', zone] = m;
  const year = Number(ys);
  const month = Number(mos);
  const day = Number(ds);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1]) return null;
  if (Number(hs) > 23 || Number(mis) > 59 || Number(ss) > 59) return null;
  if (zone !== 'Z' && (Number(zone.slice(1, 3)) > 23 || Number(zone.slice(4, 6)) > 59)) return null;
  return iso(new Date(ys + '-' + mos + '-' + ds + 'T' + hs + ':' + mis + ':' + ss + '.' + fraction.padEnd(3, '0').slice(0, 3) + zone));
}

/**
 * Assemble the snapshot. Invalid, private or crisis root state returns a status
 * without a payload.
 * @param {any} state
 * @param {Row} [options]
 */
function assemble(state, options) {
  if (!isObject(state) || !isObject(options)) return stop('invalid', 'invalid_state');
  const safety = createSafety(state, options);
  safety.inspect(state);

  const titleValue = own(state, 'lastPracticeTitle');
  const quoteValue = own(state, 'quote');
  for (const value of [titleValue, quoteValue]) {
    safety.inspect(value);
    if (isObject(value)) {
      safety.inspect(own(value, 'text'));
    }
  }

  if (isPrivate(state)) return stop('blocked', 'private_content');
  if (unconfirmed(state)) return stop('blocked', 'unconfirmed');

  let now = options.now;
  if (now === undefined && typeof options.clock === 'function') now = options.clock();
  let dayPhase;
  const supplied = own(state, 'dayPhase');
  if (supplied !== undefined && !WIDGET_DAY_PHASES.includes(supplied)) {
    return stop('invalid', 'invalid_day_phase');
  }
  if (now === undefined && supplied !== undefined) {
    dayPhase = supplied;
  } else {
    if (now === undefined) now = new Date();
    const date = now instanceof Date ? new Date(now.getTime()) :
      typeof now === 'number' || typeof now === 'string' ? new Date(now) : new Date(NaN);
    if (Number.isNaN(date.getTime())) return stop('invalid', 'invalid_time');
    const hour = date.getHours();
    dayPhase = hour >= 5 && hour < 12 ? 'morning' :
      hour >= 12 && hour < 17 ? 'afternoon' :
      hour >= 17 && hour < 21 ? 'evening' : 'night';
  }

  const privateTexts = collectPrivateTexts([state, titleValue, quoteValue]);
  for (const value of [titleValue, quoteValue]) {
    if (isObject(value) && (isPrivate(value) || unconfirmed(value))) {
      const text = comparable(own(value, 'text'));
      if (text) privateTexts.push(text);
    }
  }

  /** @param {string} field @param {string[]} prefixes @param {number} maxLength */
  function field(field, prefixes, maxLength) {
    const markedPrivate = prefixes.some(
      (prefix) =>
        ['Source', 'Kind', 'Type', 'Visibility'].some((suffix) => isPrivateTag(own(state, prefix + suffix))) ||
        flagActive(own(state, prefix + 'ContainsPrivateText')) ||
        flagActive(own(state, prefix + 'IsPrivate'))
    );
    const confirmedFlags = prefixes.map((prefix) => own(state, prefix + 'Confirmed'));
    if (markedPrivate || confirmedFlags.some((flag) => flag !== undefined && flag !== true)) return null;

    const value = own(state, field);
    if (isObject(value) && (isPrivate(value) || unconfirmed(value))) return null;
    const raw = isObject(value) ? own(value, 'text') : value;
    if (typeof raw !== 'string') return null;
    const shown = sanitizeText(raw, maxLength);
    if (!shown || duplicatesPrivate(raw, shown, privateTexts)) return null;
    return shown;
  }

  let lastPracticeTitle = field('lastPracticeTitle', ['lastPracticeTitle', 'title'], WIDGET_TITLE_MAX_LENGTH);
  const quote = field('quote', ['quote'], WIDGET_QUOTE_MAX_LENGTH);
  const titleHidden =
    (titleValue !== undefined && titleValue !== null && lastPracticeTitle === null) &&
    (isObject(titleValue)
      ? isPrivate(titleValue) || unconfirmed(titleValue)
      : typeof titleValue === 'string' && duplicatesPrivate(titleValue, cleanText(titleValue), privateTexts)) ||
    ['lastPracticeTitle', 'title'].some(
      (prefix) =>
        ['Source', 'Kind', 'Type', 'Visibility'].some((suffix) => isPrivateTag(own(state, prefix + suffix))) ||
        flagActive(own(state, prefix + 'ContainsPrivateText')) ||
        flagActive(own(state, prefix + 'IsPrivate'))
    );
  const lastPracticeAt = titleHidden ? null : timestamp(own(state, 'lastPracticeAt'));

  return Object.freeze({ lastPracticeTitle, lastPracticeAt, quote, dayPhase });
}

/**
 * Build a frozen four-field snapshot, or null when the state cannot be used.
 * @param {any} state
 * @param {{ now?: Date | number | string, clock?: () => Date | number | string, crisisChecker?: (input: any) => boolean, routeChecker?: (route: any) => boolean }} [options]
 */
export function buildWidgetSnapshotPayload(state, options = {}) {
  try {
    return assemble(state, options);
  } catch {
    return null;
  }
}

/**
 * Send a sanitized snapshot through the desktop shell.
 * @param {any} state
 * @param {{ desktopShell?: any, windowObj?: any, now?: Date | number | string, clock?: () => Date | number | string, crisisChecker?: (input: any) => boolean, routeChecker?: (route: any) => boolean }} [options]
 */
export async function syncWidgetSnapshot(state, options = {}) {
  /** @type {any} */
  let payload;
  /** @type {any} */
  let destination;
  try {
    payload = assemble(state, options);
  } catch (error) {
    return fromError(error);
  }
  try {
    destination = target(options);
    if (typeof destination.shell?.writeWidgetSnapshot !== 'function') {
      return statusResult('unavailable', 'desktop_shell_unavailable');
    }
  } catch {
    return statusResult('failed', 'desktop_bridge_failed');
  }

  try {
    /** @type {any} */
    let result;
    if (destination.kind === 'global') {
      result = await /** @type {any} */ (window).desktopShell?.writeWidgetSnapshot?.(payload);
    } else if (destination.kind === 'window') {
      result = await destination.win?.desktopShell?.writeWidgetSnapshot?.(payload);
    } else {
      result = await destination.shell?.writeWidgetSnapshot?.(payload);
    }
    if (result === false || (result && typeof result === 'object' && result.ok === false)) {
      return statusResult('failed', 'desktop_write_failed');
    }
    if (result && typeof result === 'object' && result.written === false) {
      const reason = result.reason;
      if (reason === 'unchanged' || reason === 'throttled' || reason === 'ignored') {
        return statusResult('skipped', reason);
      }
      return statusResult('failed', 'desktop_write_failed');
    }
    return statusResult('synced');
  } catch {
    return statusResult('failed', 'desktop_bridge_failed');
  }
}

/**
 * @param {{ readState?: () => any, desktopShell?: any, windowObj?: any, now?: Date | number | string, clock?: () => Date | number | string, crisisChecker?: (input: any) => boolean, routeChecker?: (route: any) => boolean }} [config]
 */
export function createWidgetSnapshotRendererBridge(config = {}) {
  const base = isObject(config) ? { ...config } : {};
  return Object.freeze({
    /** @param {any} [state] @param {Row} [overrides] */
    async sync(state, overrides = {}) {
      try {
        const options = mergeOptions(base, overrides);
        let current = state;
        if (current === undefined && typeof base.readState === 'function') {
          current = await base.readState();
        }
        return await syncWidgetSnapshot(current, options);
      } catch {
        return statusResult('failed', 'state_read_failed');
      }
    }
  });
}
