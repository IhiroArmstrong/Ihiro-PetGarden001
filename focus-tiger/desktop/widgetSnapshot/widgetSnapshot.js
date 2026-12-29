/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T151-K1a — local atomic snapshot writer for Apple Widgets.
 *
 * Default location: ~/Library/Group Containers/group.com.twinsology.samatia/widget-snapshot.json
 * The App Group derives from focus-tiger/desktop/package.json build.appId.
 * T151-K1b must add widgetSnapshot/*.js to build.files, wire the main process,
 * and make the signed com.apple.security.application-groups entitlement match
 * APP_GROUP_ID (or pass the actual entitlement value as appGroupId).
 */

import defaultFs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const APP_ID = 'com.twinsology.samatia';
export const APP_GROUP_ID = 'group.' + APP_ID;
export const DEFAULT_FILE_NAME = 'widget-snapshot.json';
export const TITLE_MAX_LENGTH = 60;
export const QUOTE_MAX_LENGTH = 140;
export const DAY_PHASES = Object.freeze(['morning', 'afternoon', 'evening', 'night']);

const PRIVATE_TAGS = ['journal', 'diary', 'confide', 'confession', 'innermirror', 'crisis'];
const PRIVATE_FLAGS = [
  'containsPrivateText',
  'isPrivate',
  'private',
  'isCrisis',
  'crisis',
  'crisisSignal',
  'crisisDetected',
  'hasCrisisSignal',
  'isJournal',
  'isConfide'
];
const TAG_FIELDS = ['source', 'kind', 'type', 'category', 'origin', 'visibility', 'tags', 'labels'];
const PRIVATE_TEXT_FIELDS = [
  'journal',
  'journalText',
  'journalEntry',
  'diary',
  'diaryText',
  'confide',
  'confideText',
  'innerMirror',
  'innerMirrorText',
  'crisisText',
  'privateText'
];

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function own(obj, key) {
  return isObject(obj) && Object.hasOwn(obj, key) ? obj[key] : undefined;
}

function toDate(value) {
  if (value instanceof Date) return new Date(value.getTime());
  if (typeof value === 'number' || typeof value === 'string') return new Date(value);
  return new Date(NaN);
}

/** Map a date to a day phase using the machine's local time zone. */
export function resolveDayPhase(date = new Date()) {
  const d = toDate(date);
  if (Number.isNaN(d.getTime())) throw new TypeError('Invalid date for day phase');
  const hour = d.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

function segments(text) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/** Normalize control characters and whitespace, then gently shorten to maxLength. */
export function sanitizeWidgetText(value, maxLength = QUOTE_MAX_LENGTH) {
  if (typeof value !== 'string') return null;
  const cleaned = value
    .replace(/[\t\n\v\f\r\u0085\u2028\u2029]/g, ' ')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
    .replace(/\s+/gu, ' ')
    .trim();
  if (!cleaned) return null;

  const parts = segments(cleaned);
  // Bound both visible characters and code points (stacked combining marks).
  if (parts.length <= maxLength && Array.from(cleaned).length <= maxLength) return cleaned;

  let out = '';
  let count = 0;
  for (const part of parts) {
    const size = Array.from(part).length;
    if (count + size > maxLength - 1) break;
    out += part;
    count += size;
  }
  // Prefer a nearby word boundary for space-separated languages.
  const boundary = out.lastIndexOf(' ');
  const next = cleaned.slice(out.length, out.length + 1);
  if (next !== ' ' && boundary > 0 && Array.from(out.slice(0, boundary)).length >= Math.floor(maxLength * 0.7)) {
    out = out.slice(0, boundary);
  }
  return out.trimEnd() + '…';
}

/** Accept ISO-8601 date-times with an explicit zone; return canonical UTC ISO. */
export function normalizeWidgetTimestamp(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : safeISO(value);
  }
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!m) return null;
  const [, ys, mos, ds, hs, mis, ss = '00', fraction = '', zone] = m;
  const year = Number(ys);
  const month = Number(mos);
  const day = Number(ds);
  const hour = Number(hs);
  const minute = Number(mis);
  const second = Number(ss);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1]) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  if (zone !== 'Z') {
    if (Number(zone.slice(1, 3)) > 23 || Number(zone.slice(4, 6)) > 59) return null;
  }
  const millis = fraction.padEnd(3, '0').slice(0, 3);
  return safeISO(new Date(ys + '-' + mos + '-' + ds + 'T' + hs + ':' + mis + ':' + ss + '.' + millis + zone));
}

function safeISO(date) {
  if (Number.isNaN(date.getTime())) return null;
  const iso = date.toISOString();
  // Keep the standard four-digit-year ISO format.
  return /^\d{4}-/.test(iso) ? iso : null;
}

function isPrivateTag(value, depth = 0) {
  if (Array.isArray(value)) {
    return depth < 3 && value.some((item) => isPrivateTag(item, depth + 1));
  }
  if (typeof value !== 'string') return false;
  const tag = value.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
  if (tag === 'private' || tag === 'sensitive') return true;
  if (['日记', '日記', '倾诉', '危機', '危机'].some((word) => tag.includes(word))) return true;
  return PRIVATE_TAGS.some((word) => tag.includes(word));
}

function flagActive(value) {
  if (value === undefined || value === null || value === false || value === 0 || value === '') return false;
  if (typeof value === 'string' && ['false', '0', 'no', 'none'].includes(value.trim().toLowerCase())) return false;
  return true;
}

/** True when the input is explicitly marked as private content. */
export function isPrivateWidgetContent(value) {
  if (!isObject(value)) return false;
  if (PRIVATE_FLAGS.some((key) => flagActive(own(value, key)))) return true;
  if (TAG_FIELDS.some((key) => isPrivateTag(own(value, key)))) return true;
  const metadata = own(value, 'metadata');
  if (isObject(metadata)) {
    if (PRIVATE_FLAGS.some((key) => flagActive(own(metadata, key)))) return true;
    if (TAG_FIELDS.some((key) => isPrivateTag(own(metadata, key)))) return true;
  }
  return false;
}

function fieldText(payload, field, prefixes, maxLength) {
  const value = own(payload, field);
  for (const prefix of prefixes) {
    for (const suffix of ['Source', 'Kind', 'Type', 'Visibility']) {
      if (isPrivateTag(own(payload, prefix + suffix))) return null;
    }
    if (flagActive(own(payload, prefix + 'ContainsPrivateText')) || flagActive(own(payload, prefix + 'IsPrivate'))) {
      return null;
    }
  }
  if (isObject(value)) {
    if (isPrivateWidgetContent(value)) return null;
    return sanitizeWidgetText(own(value, 'text'), maxLength);
  }
  return sanitizeWidgetText(value, maxLength);
}

function comparable(text) {
  if (typeof text !== 'string') return '';
  return (sanitizeWidgetText(text, Number.MAX_SAFE_INTEGER - 1) || '').toLowerCase();
}

function collectPrivateTexts(payload) {
  const found = [];
  for (const key of PRIVATE_TEXT_FIELDS) {
    const value = own(payload, key);
    if (typeof value === 'string') {
      const c = comparable(value);
      if (c) found.push(c);
    } else if (isObject(value)) {
      for (const sub of ['text', 'content', 'title']) {
        const c = comparable(own(value, sub));
        if (c) found.push(c);
      }
    }
  }
  for (const field of ['lastPracticeTitle', 'quote']) {
    const value = own(payload, field);
    if (isObject(value) && isPrivateWidgetContent(value)) {
      const c = comparable(own(value, 'text'));
      if (c) found.push(c);
    }
  }
  return found;
}

function duplicateOfPrivate(raw, sanitized, privateTexts) {
  if (!sanitized) return false;
  const original = comparable(isObject(raw) ? own(raw, 'text') : raw);
  const shown = sanitized.toLowerCase();
  return privateTexts.some(
    (secret) =>
      original.includes(secret) ||
      shown.includes(secret) ||
      secret === original ||
      (original.length >= 12 && secret.includes(original))
  );
}

/** Build a fresh, allowlisted snapshot. Extra input keys are never copied. */
export function buildWidgetSnapshot(payload = {}, now = new Date()) {
  const input = isObject(payload) ? payload : {};
  const dayPhase = resolveDayPhase(now);
  if (isPrivateWidgetContent(input)) {
    return { lastPracticeTitle: null, lastPracticeAt: null, quote: null, dayPhase };
  }

  let lastPracticeTitle = fieldText(input, 'lastPracticeTitle', ['lastPracticeTitle', 'title'], TITLE_MAX_LENGTH);
  let quote = fieldText(input, 'quote', ['quote'], QUOTE_MAX_LENGTH);
  const privateTexts = collectPrivateTexts(input);
  if (duplicateOfPrivate(own(input, 'lastPracticeTitle'), lastPracticeTitle, privateTexts)) {
    lastPracticeTitle = null;
  }
  if (duplicateOfPrivate(own(input, 'quote'), quote, privateTexts)) {
    quote = null;
  }
  const lastPracticeAt =
    isObject(own(input, 'lastPracticeTitle')) && isPrivateWidgetContent(input.lastPracticeTitle)
      ? null
      : normalizeWidgetTimestamp(own(input, 'lastPracticeAt'));

  return { lastPracticeTitle, lastPracticeAt, quote, dayPhase };
}

function safeSegment(value, label) {
  if (
    typeof value !== 'string' ||
    !value ||
    value === '.' ||
    value === '..' ||
    value.includes('/') ||
    value.includes('\\') ||
    value.includes('\0')
  ) {
    throw new TypeError('Invalid ' + label);
  }
  return value;
}

/** Resolve the snapshot destination without creating or reading anything. */
export function resolveWidgetSnapshotPath({
  snapshotDir,
  filePath,
  fileName = DEFAULT_FILE_NAME,
  homeDir,
  appGroupId = APP_GROUP_ID
} = {}) {
  if (filePath !== undefined) {
    if (typeof filePath !== 'string' || !filePath) throw new TypeError('Invalid filePath');
    return path.resolve(filePath);
  }
  const name = safeSegment(fileName, 'fileName');
  if (snapshotDir !== undefined) {
    if (typeof snapshotDir !== 'string' || !snapshotDir) throw new TypeError('Invalid snapshotDir');
    return path.resolve(snapshotDir, name);
  }
  const group = safeSegment(appGroupId, 'appGroupId');
  const home = homeDir === undefined ? homedir() : homeDir;
  if (typeof home !== 'string' || !home) throw new TypeError('Invalid homeDir');
  return path.posix.join(home, 'Library', 'Group Containers', group, name);
}

const SNAPSHOT_KEYS = ['dayPhase', 'lastPracticeAt', 'lastPracticeTitle', 'quote'];

function sameSnapshot(a, b) {
  if (!a || !b) return false;
  return SNAPSHOT_KEYS.every((key) => a[key] === b[key]);
}

/** Atomically replace the destination with a sanitized four-field snapshot. */
export function writeWidgetSnapshotAtomic(filePath, snapshot, fs = defaultFs) {
  if (!isObject(snapshot) || !DAY_PHASES.includes(own(snapshot, 'dayPhase'))) {
    throw new TypeError('Invalid widget snapshot dayPhase');
  }
  // Re-project here so direct callers cannot bypass the allowlist.
  const safe = buildWidgetSnapshot(snapshot, new Date(0));
  safe.dayPhase = snapshot.dayPhase;

  const target = path.resolve(filePath);
  const dir = path.dirname(target);
  const base = path.basename(target, path.extname(target));
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(
    dir,
    '.' + base + '.' + process.pid + '.' + randomBytes(8).toString('hex') + '.tmp'
  );
  let created = false;
  let fd = null;
  try {
    fd = fs.openSync(tmp, 'wx', 0o600);
    created = true;
    fs.writeFileSync(fd, JSON.stringify(safe, null, 2) + '\n', 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmp, target);
    created = false;
  } catch (error) {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Preserve the original write error.
      }
    }
    if (created) {
      try {
        fs.unlinkSync(tmp);
      } catch {
        // Preserve the original write error.
      }
    }
    throw error;
  }
  return safe;
}

/**
 * Synchronous writer controller.
 *
 * - writeOnPracticeComplete(payload, now): replace the snapshot after a practice.
 * - writeOnDayPhaseCheck(payload, now): only update when the local day phase changes.
 *   Previous practice fields are preserved; an optional quote may replace the old quote.
 * - maybeWrite(reason, payload, now): 'practice_complete', 'day_phase_check' or
 *   'day_phase_change'. Other reasons never write.
 *
 * minIntervalMs only classifies skipped non-change calls as 'throttled'; genuine
 * practice completions and day-phase transitions are never dropped.
 */
export function createWidgetSnapshotWriter({
  snapshotDir,
  filePath,
  fileName = DEFAULT_FILE_NAME,
  homeDir,
  appGroupId = APP_GROUP_ID,
  fs = defaultFs,
  clock = () => new Date(),
  minIntervalMs = 0
} = {}) {
  if (typeof minIntervalMs !== 'number' || !Number.isFinite(minIntervalMs) || minIntervalMs < 0) {
    throw new TypeError('minIntervalMs must be a non-negative finite number');
  }
  const target = resolveWidgetSnapshotPath({ snapshotDir, filePath, fileName, homeDir, appGroupId });
  let loaded = false;
  let last = null;
  let lastWriteAt = null;

  function load() {
    if (loaded) return;
    let raw;
    try {
      raw = fs.readFileSync(target, 'utf8');
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        loaded = true;
        return;
      }
      throw error;
    }
    loaded = true;
    try {
      const parsed = JSON.parse(raw);
      if (!isObject(parsed) || !DAY_PHASES.includes(parsed.dayPhase)) return;
      const clean = buildWidgetSnapshot(parsed, new Date(0));
      clean.dayPhase = parsed.dayPhase;
      last = clean;
      const keys = Object.keys(parsed).sort();
      const exact =
        keys.length === SNAPSHOT_KEYS.length &&
        keys.every((key, i) => key === SNAPSHOT_KEYS[i]) &&
        SNAPSHOT_KEYS.every((key) => parsed[key] === clean[key]);
      // An unsafe or non-canonical existing file is replaced by the next eligible write.
      if (!exact) last = { ...clean, needsRewrite: true };
    } catch {
      last = null;
    }
  }

  function publicSnapshot(value) {
    if (!value) return null;
    return {
      lastPracticeTitle: value.lastPracticeTitle,
      lastPracticeAt: value.lastPracticeAt,
      quote: value.quote,
      dayPhase: value.dayPhase
    };
  }

  function skip(reason, date) {
    if (
      minIntervalMs > 0 &&
      lastWriteAt !== null &&
      date.getTime() - lastWriteAt < minIntervalMs
    ) {
      return { written: false, reason: 'throttled' };
    }
    return { written: false, reason };
  }

  function maybeWrite(reason, payload = {}, now) {
    const practice = reason === 'practice_complete';
    const phaseCheck = reason === 'day_phase_check' || reason === 'day_phase_change';
    if (!practice && !phaseCheck) {
      // Unrelated events never access the filesystem.
      const skippedAt = now === undefined ? toDate(clock()) : toDate(now);
      return skip('ignored', skippedAt);
    }

    const date = now === undefined ? toDate(clock()) : toDate(now);
    const dayPhase = resolveDayPhase(date);
    load();

    if (phaseCheck && last && !last.needsRewrite && last.dayPhase === dayPhase) {
      return skip('unchanged', date);
    }

    let next;
    if (practice) {
      next = buildWidgetSnapshot(payload, date);
    } else {
      const incoming = buildWidgetSnapshot(payload, date);
      if (!last) {
        next = incoming;
      } else {
        next = publicSnapshot(last);
        next.dayPhase = dayPhase;
        if (isObject(payload)) {
          if (isPrivateWidgetContent(payload)) {
            // Keep the previously saved public practice, but never show a private quote.
            next.quote = null;
          } else if (Object.hasOwn(payload, 'quote')) {
            next.quote = incoming.quote;
          }
        }
      }
    }

    if (last && !last.needsRewrite && sameSnapshot(last, next)) {
      return skip('unchanged', date);
    }

    const saved = writeWidgetSnapshotAtomic(target, next, fs);
    last = { ...saved };
    lastWriteAt = date.getTime();
    return {
      written: true,
      reason: practice ? 'practice_complete' : 'day_phase_change',
      snapshot: { ...saved }
    };
  }

  return {
    filePath: target,
    maybeWrite,
    writeOnPracticeComplete(payload = {}, now) {
      return maybeWrite('practice_complete', payload, now);
    },
    writeOnDayPhaseCheck(payload = {}, now) {
      return maybeWrite('day_phase_check', payload, now);
    },
    getLastSnapshot() {
      load();
      return publicSnapshot(last);
    }
  };
}
