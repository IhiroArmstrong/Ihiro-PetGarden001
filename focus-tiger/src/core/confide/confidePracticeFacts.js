/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Slice 0 + Phase 1B · Confide practice facts.
 * Cumulative duration / compare / showing-up reads `resolvePracticeAggregate`
 * (lotus lifetime minutes + practice-days). Journey Log remains for Sit-trace
 * sub-semantics only (usual time-of-day, Arrival ease compare).
 * Safety / emotion classify still wins. Not a Memory store. Not generate.
 * Temporal Compare: two windows side by side — never character judgments.
 */

import { CONFIDE_ROUTE } from './confideRoutes.js';
import { normalizeConfideIntentText } from './confideBoundaryRespect.js';
import { journeyLogDateKey, readJourneyLog } from '../journeyLogGate.js';
import { PracticeDaysStore } from '../PracticeDaysStore.js';
import { resolvePracticeAggregate } from '../practiceAggregate.js';
import { syncAndReadIdleBadgePack } from '../idlePracticeBadges.js';

export const PRACTICE_COMPARE_WINDOW_DAYS = 14;
export const PRACTICE_USUAL_MIN_SESSIONS = 3;

export const PRACTICE_FACTS_KIND = Object.freeze({
  DURATION: 'duration',
  USUAL_TIME: 'usual_time',
  SHOWING_UP: 'showing_up',
  COMPARE_VOLUME: 'compare_volume',
  COMPARE_EASE: 'compare_ease',
  BADGES: 'badges'
});

const DURATION_RES = [
  /\bhow\s+long\s+have\s+i\s+(been\s+)?practi[cs]e(?:d|ing)?\b/i,
  /\bhow\s+long\s+have\s+i\s+(been\s+)?sitt(?:ing|en)\b/i,
  /\bhow\s+many\s+(days|minutes|hours)\s+have\s+i\s+(been\s+)?practi[cs]e(?:d|ing)?\b/i,
  /\b(?:total\s+)?sitting\s+time\b/i,
  /\b(?:total\s+)?sit(?:ting)?\s+(?:time|minutes|hours)\s+on\s+this\s+device\b/i,
  /练了多久|坐了多久|练习了多久|練習多久|坐了几天|练了几天|練習了幾天|同坐多久|一共坐了多久|累积(?:了)?多久|累積(?:了)?多久|累计(?:练习|練習)?多久|我累计练习多久了|我累計練習多久了/,
  // JA chip practice_duration: どれくらい坐りましたか？ (also 座りました / どのくらい / どれほど)
  /(?:どれくらい|どのくらい|どれほど)(?:坐|座)(?:りました|って(?:い)?ました|っています)か/,
];

const USUAL_TIME_RES = [
  /\bwhen\s+do\s+i\s+usually\s+(practi[cs]e|sit)\b/i,
  /\bwhat\s+time\s+(of\s+day\s+)?do\s+i\s+usually\s+(practi[cs]e|sit)\b/i,
  /通常什么时候(练|坐)|一般什么时候(练|坐)|通常什麼時候(練|坐)/
];

const SHOWING_UP_RES = [
  /\bhow\s+have\s+i\s+been\s+showing\s+up\b/i,
  /\bshowing\s+up\s+consistently\b/i,
  /\bshow\s+up\s+on\s+the\s+days\s+i\s+say\b/i,
  /\bhow\s+often\s+i\s+check\s+in\b/i,
  /最近有没有来(坐|练)|最近有沒有來(坐|練)|我最近来坐了吗/
];

const COMPARE_VOLUME_RES = [
  /\bam\s+i\s+practi[cs](?:e|ing)\s+(longer|more)\s+than\s+before\b/i,
  /\bhave\s+i\s+been\s+practi[cs](?:e|ing)\s+(longer|more)\s+than\s+before\b/i,
  /\bpracti[cs](?:e|ing)\s+(longer|more)\s+than\s+before\b/i,
  /坚持得比以前久|練得比以前久|练得比以前久|比以前(练|坐)得(更)?(久|多)/,
  // JA chip practice_compare: 以前より長く坐っていますか？
  /以前より(?:長く|多く)(?:坐|座)って(?:い)?(?:ます|ました)か/,
];

const COMPARE_EASE_RES = [
  /\bgetting\s+into\s+practice\s+more\s+easily\b/i,
  /\beasier\s+to\s+(get\s+into|enter)\s+(practice|a\s+sit)\b/i,
  /更容易进入状态|更容易進入狀態|进状态(顺不顺|容易)/
];

/**
 * T31 · first-person inventory of marks this device already shows.
 * Shape, not a topic list: count/list of *my* badges/seals/imprints.
 * Product operators (download / buy / use-as coin) stay on the KB path.
 */
const BADGE_MARK_EN = '(?:kindness\\s+)?(?:badges?|seals?|imprints?|medallions?)';
const BADGE_INVENTORY_RES = [
  new RegExp(`\\bhow\\s+many\\s+${BADGE_MARK_EN}\\b`, 'i'),
  new RegExp(
    `\\b(?:do\\s+i\\s+have|have\\s+i(?:\\s+(?:got|earned|unlocked))?)\\s+(?:any\\s+|a\\s+)?${BADGE_MARK_EN}\\b`,
    'i'
  ),
  new RegExp(
    `\\b(?:which|what)\\s+${BADGE_MARK_EN}\\s+(?:do\\s+i\\s+have|have\\s+i(?:\\s+(?:got|earned|unlocked))?|are\\s+mine)\\b`,
    'i'
  ),
  new RegExp(
    `\\b(?:how\\s+many|which|what)\\s+${BADGE_MARK_EN}\\s+(?:are\\s+on\\s+this\\s+device|does\\s+this\\s+device)\\b`,
    'i'
  ),
  /我有(?:几|幾|多少)(?:枚|个|個)?(?:徽章|印记|印記|バッジ)/,
  /(?:徽章|印记|印記|バッジ)(?:有)?(?:几|幾|多少|いくつ)(?:枚|个|個)?/,
  /我有哪些(?:徽章|印记|印記|バッジ)/,
  /(?:哪些|哪几枚|哪幾枚)(?:徽章|印记|印記)/,
  /我(?:解锁|解鎖|拿到|获得|獲得)了?(?:几|幾|多少|哪些)(?:枚|个|個)?(?:徽章|印记|印記)/,
  /バッジはいくつ|いくつバッジ|私のバッジ/
];

/** CI-05 · domain-limited practice pattern asks (not meta-observation). */
const PRACTICE_PATTERN_OBSERVATION_RES = Object.freeze([
  /\bpatterns?\b.*\b(how\s+i\s+practi[cs]e|my\s+practi[cs]e|showing\s+up)\b/i,
  /\bwhat\s+have\s+you\s+noticed\b.*\b(how\s+i\s+practi[cs]e|my\s+practi[cs]e|showing\s+up)\b/i,
  /练习.*模式/,
  /(?:我)?练习.*模式/
]);

const BUCKET_KEYS = Object.freeze({
  morning: 'CONFIDE_PRACTICE_BUCKET_MORNING',
  afternoon: 'CONFIDE_PRACTICE_BUCKET_AFTERNOON',
  evening: 'CONFIDE_PRACTICE_BUCKET_EVENING',
  night: 'CONFIDE_PRACTICE_BUCKET_NIGHT'
});

/**
 * @param {string} text
 * @returns {boolean}
 */
export function isPracticeDurationQuestion(text) {
  return classifyPracticeFactsKind(text) === PRACTICE_FACTS_KIND.DURATION;
}

/**
 * CI-05 · practice-domain pattern observation (excluded from observation_honesty).
 * @param {string} text
 * @returns {boolean}
 */
export function isConfidePracticePatternObservationQuery(text) {
  const raw = normalizeConfideIntentText(text);
  if (!raw) return false;
  return PRACTICE_PATTERN_OBSERVATION_RES.some((re) => re.test(raw));
}

/**
 * @param {string} text
 * @returns {(typeof PRACTICE_FACTS_KIND)[keyof typeof PRACTICE_FACTS_KIND] | null}
 */
/**
 * Extra inner spaces must not drop duration asks ("累积了 多久" == "累积了多久").
 * English patterns still see a single-space form; CJK also tries a compact form.
 * @param {readonly RegExp[]} res
 * @param {string} raw
 * @returns {boolean}
 */
function matchesAnyPracticeFactsRes(res, raw) {
  const spaced = raw.replace(/\s+/g, ' ').trim();
  const compact = spaced.replace(/\s+/g, '');
  return res.some((re) => re.test(spaced) || (compact !== spaced && re.test(compact)));
}

/**
 * Closed product-operator set. Inventory asks must not steal download / coin /
 * how-to-get. Not a phrase list of today's failed sentences.
 * @param {string} raw
 * @returns {boolean}
 */
export function isBadgeInventoryProductOperator(raw) {
  const spaced = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!spaced) return false;
  const compact = spaced.replace(/\s+/g, '');
  if (/\bdownload\b/.test(spaced) || compact.includes('下载') || compact.includes('下載')) {
    return true;
  }
  if (
    /\bfocus\s*coins?\b/.test(spaced) ||
    compact.includes('寅币') ||
    compact.includes('寅幣') ||
    compact.includes('focuscoin')
  ) {
    return true;
  }
  if (/\bhow\s+(?:can|do|to)\b/.test(spaced) && /\b(get|earn|buy|unlock|use)\b/.test(spaced)) {
    return true;
  }
  if (/(?:怎么|如何|怎樣).*(?:下载|下載|获得|獲得|解锁|解鎖|买|買)/.test(compact)) {
    return true;
  }
  if (compact.includes('可以做') && (compact.includes('徽章') || compact.includes('badge'))) {
    return true;
  }
  return false;
}

export function classifyPracticeFactsKind(text) {
  const raw = typeof text === 'string' ? text.trim() : '';
  if (!raw) return null;
  if (isConfidePracticePatternObservationQuery(raw)) {
    return PRACTICE_FACTS_KIND.SHOWING_UP;
  }
  if (matchesAnyPracticeFactsRes(COMPARE_EASE_RES, raw)) return PRACTICE_FACTS_KIND.COMPARE_EASE;
  if (matchesAnyPracticeFactsRes(USUAL_TIME_RES, raw)) return PRACTICE_FACTS_KIND.USUAL_TIME;
  if (matchesAnyPracticeFactsRes(SHOWING_UP_RES, raw)) return PRACTICE_FACTS_KIND.SHOWING_UP;
  if (matchesAnyPracticeFactsRes(COMPARE_VOLUME_RES, raw)) {
    return PRACTICE_FACTS_KIND.COMPARE_VOLUME;
  }
  if (
    !isBadgeInventoryProductOperator(raw) &&
    matchesAnyPracticeFactsRes(BADGE_INVENTORY_RES, raw)
  ) {
    return PRACTICE_FACTS_KIND.BADGES;
  }
  if (matchesAnyPracticeFactsRes(DURATION_RES, raw)) return PRACTICE_FACTS_KIND.DURATION;
  return null;
}

/**
 * @param {string} text
 * @returns {boolean}
 */
export function isPracticeFactsQuestion(text) {
  return classifyPracticeFactsKind(text) != null;
}

/**
 * @param {string | null | undefined} route
 * @param {string} text
 * @returns {boolean}
 */
export function shouldAnswerWithPracticeFacts(route, text) {
  if (route !== CONFIDE_ROUTE.FALLBACK) return false;
  return isPracticeFactsQuestion(text);
}

/**
 * @param {Date} reference
 * @param {number} windowDays
 * @returns {{ startMs: number, endMs: number }}
 */
export function inclusiveDayWindowBounds(reference, windowDays) {
  const days = Math.max(1, Math.floor(Number(windowDays) || 1));
  const end = new Date(reference);
  end.setHours(23, 59, 59, 999);
  const start = new Date(reference);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return { startMs: start.getTime(), endMs: end.getTime() };
}

/**
 * @param {Date} reference
 * @param {number} windowDays
 * @returns {Date}
 */
export function priorWindowReference(reference, windowDays) {
  const priorEnd = new Date(reference);
  priorEnd.setHours(12, 0, 0, 0);
  priorEnd.setDate(priorEnd.getDate() - windowDays);
  return priorEnd;
}

/**
 * @param {string | null | undefined} iso
 * @param {{ startMs: number, endMs: number }} bounds
 * @returns {boolean}
 */
function isoInBounds(iso, bounds) {
  const t = new Date(iso || '').getTime();
  if (Number.isNaN(t)) return false;
  return t >= bounds.startMs && t <= bounds.endMs;
}

/**
 * @param {number} hour
 * @returns {'morning' | 'afternoon' | 'evening' | 'night'}
 */
export function practiceHourBucket(hour) {
  const h = Number(hour);
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {{ dayCount: number, knownMinutes: number | null, unknownMinuteDays: number }}
 */
export function summarizePracticeFactsFromJourneyLog(storage) {
  const entries = readJourneyLog(storage).entries;
  if (!entries.length) {
    return { dayCount: 0, knownMinutes: null, unknownMinuteDays: 0 };
  }
  /** @type {Map<string, number>} */
  const byDate = new Map();
  for (const entry of entries) {
    const date = journeyLogDateKey(entry.at);
    const mins = Math.max(0, Number(entry.minutes) || 0);
    byDate.set(date, (byDate.get(date) || 0) + mins);
  }
  let knownMinutes = 0;
  for (const mins of byDate.values()) knownMinutes += mins;
  return {
    dayCount: byDate.size,
    knownMinutes: Math.round(knownMinutes),
    unknownMinuteDays: 0
  };
}

/**
 * @param {{ getPracticeDayEntries?: () => { date: string, totalMinutes: number | null }[] } | null | undefined} store
 * @param {Storage | null | undefined} [storage]
 * @returns {{ dayCount: number, knownMinutes: number | null, unknownMinuteDays: number }}
 */
export function summarizePracticeFacts(store, storage = null) {
  const aggregate = resolvePracticeAggregate({
    storage,
    practiceDaysStore:
      store && typeof store.getPracticeDayEntries === 'function' ? store : undefined
  });
  const rows = readPracticeDayRows(store, storage);
  let unknownMinuteDays = 0;
  for (const row of rows) {
    const mins = row?.totalMinutes;
    if (mins == null || !Number.isFinite(Number(mins))) {
      unknownMinuteDays += 1;
    }
  }

  const dayCount = aggregate.practiceDayCount;
  const lifetimeMinutes = aggregate.lifetimeMinutes;

  if (dayCount <= 0 && lifetimeMinutes <= 0) {
    return { dayCount: 0, knownMinutes: null, unknownMinuteDays: 0 };
  }

  if (lifetimeMinutes > 0) {
    return {
      dayCount,
      knownMinutes: Math.round(lifetimeMinutes),
      unknownMinuteDays
    };
  }

  if (dayCount > 0 && unknownMinuteDays > 0) {
    return { dayCount, knownMinutes: null, unknownMinuteDays };
  }

  return { dayCount, knownMinutes: null, unknownMinuteDays: 0 };
}

/**
 * @param {{ getPracticeDayEntries?: () => { date: string, totalMinutes: number | null }[] } | null | undefined} store
 * @param {Storage | null | undefined} storage
 * @returns {{ date: string, totalMinutes: number | null }[]}
 */
function readPracticeDayRows(store, storage) {
  if (store && typeof store.getPracticeDayEntries === 'function') {
    return store.getPracticeDayEntries() || [];
  }
  if (!storage) return [];
  return new PracticeDaysStore({ storage }).getPracticeDayEntries();
}

/**
 * @param {import('../journeyLogGate.js').JourneyLogEntry[]} entries
 * @param {{ startMs: number, endMs: number }} bounds
 */
function summarizeJourneyWindow(entries, bounds) {
  const inWindow = (entries || []).filter((row) => isoInBounds(row.at, bounds));
  let minutes = 0;
  let arriveCount = 0;
  for (const row of inWindow) {
    minutes += Math.max(0, Number(row.minutes) || 0);
    if (row.arrive) arriveCount += 1;
  }
  return {
    sessionCount: inWindow.length,
    minutes: Math.round(minutes),
    arriveCount
  };
}

/**
 * @param {{ date: string, totalMinutes: number | null }[]} rows
 * @param {{ startMs: number, endMs: number }} bounds
 */
function summarizePracticeDayWindow(rows, bounds) {
  let sessionCount = 0;
  let minutes = 0;
  for (const row of rows || []) {
    const key = String(row?.date || '');
    const parts = key.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) continue;
    const noon = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0).getTime();
    if (noon < bounds.startMs || noon > bounds.endMs) continue;
    sessionCount += 1;
    const mins = row?.totalMinutes;
    if (mins != null && Number.isFinite(Number(mins))) {
      minutes += Math.max(0, Number(mins));
    }
  }
  return { sessionCount, minutes: Math.round(minutes), arriveCount: 0 };
}

/**
 * Practice-days windows for cumulative compare / showing-up (all baseline sources).
 *
 * @param {{ getPracticeDayEntries?: () => { date: string, totalMinutes: number | null }[] } | null | undefined} store
 * @param {Storage | null | undefined} storage
 * @param {Date} reference
 */
export function summarizePracticeDayCompareWindows(store, storage, reference) {
  const windowDays = PRACTICE_COMPARE_WINDOW_DAYS;
  const recentBounds = inclusiveDayWindowBounds(reference, windowDays);
  const priorBounds = inclusiveDayWindowBounds(
    priorWindowReference(reference, windowDays),
    windowDays
  );
  const rows = readPracticeDayRows(store, storage);
  return {
    windowDays,
    recent: summarizePracticeDayWindow(rows, recentBounds),
    prior: summarizePracticeDayWindow(rows, priorBounds),
    hasArriveField: false
  };
}

/**
 * Journey windows for Arrival ease compare (Sit trace sub-semantics only).
 *
 * @param {Storage | null | undefined} storage
 * @param {Date} reference
 */
export function summarizeJourneyCompareWindows(storage, reference) {
  const windowDays = PRACTICE_COMPARE_WINDOW_DAYS;
  const recentBounds = inclusiveDayWindowBounds(reference, windowDays);
  const priorBounds = inclusiveDayWindowBounds(
    priorWindowReference(reference, windowDays),
    windowDays
  );
  const journey = readJourneyLog(storage).entries;
  return {
    windowDays,
    recent: summarizeJourneyWindow(journey, recentBounds),
    prior: summarizeJourneyWindow(journey, priorBounds),
    hasArriveField: journey.length > 0
  };
}

/**
 * @deprecated Prefer `summarizePracticeDayCompareWindows` or `summarizeJourneyCompareWindows`.
 * @param {{ getPracticeDayEntries?: () => { date: string, totalMinutes: number | null }[] } | null | undefined} store
 * @param {Storage | null | undefined} storage
 * @param {Date} reference
 */
export function summarizePracticeCompareWindows(store, storage, reference) {
  return summarizePracticeDayCompareWindows(store, storage, reference);
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {Record<'morning' | 'afternoon' | 'evening' | 'night', number> & { total: number }}
 */
export function tallyPracticeHourBuckets(storage) {
  const counts = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  const entries = readJourneyLog(storage).entries;
  for (const row of entries) {
    const hour = new Date(row.at).getHours();
    if (Number.isNaN(hour)) continue;
    counts[practiceHourBucket(hour)] += 1;
  }
  return {
    ...counts,
    total: counts.morning + counts.afternoon + counts.evening + counts.night
  };
}

/**
 * @param {string} template
 * @param {Record<string, string | number>} vars
 */
function fill(template, vars) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, key) =>
    vars[key] == null ? '' : String(vars[key])
  );
}

/**
 * @param {{ dayCount: number, knownMinutes: number | null, unknownMinuteDays: number }} summary
 * @param {(key: string) => string} tFn
 * @returns {string}
 */
/**
 * Idle chrome pack this device already shows (same source as the badge row).
 * @param {Storage | null | undefined} storage
 * @returns {{ count: number }}
 */
export function summarizeIdleBadgeFacts(storage) {
  // An undefined storage falls through to a default parameter that reads
  // globalThis.localStorage, which throws SecurityError when storage is blocked.
  // Resolve it here safely; explicit null keeps meaning "no storage".
  let resolvedStorage = storage;
  if (storage === undefined) {
    try {
      resolvedStorage = globalThis.localStorage ?? null;
    } catch {
      resolvedStorage = null;
    }
  }
  const pack = syncAndReadIdleBadgePack(resolvedStorage);
  const ids = Array.isArray(pack?.ids) ? pack.ids : [];
  return { count: ids.length };
}

/**
 * @param {{ count: number }} summary
 * @param {(key: string) => string} tFn
 * @returns {string}
 */
export function formatPracticeBadgeReply(summary, tFn) {
  const lookup = typeof tFn === 'function' ? tFn : () => '';
  const count = Math.max(0, Math.floor(Number(summary?.count) || 0));
  if (count <= 0) return lookup('CONFIDE_PRACTICE_FACTS_BADGES_NONE');
  return fill(lookup('CONFIDE_PRACTICE_FACTS_BADGES_COUNT'), { count });
}

/**
 * @param {{ dayCount: number, knownMinutes: number | null, unknownMinuteDays: number }} summary
 * @param {(key: string) => string} tFn
 * @returns {string}
 */
export function formatPracticeDurationReply(summary, tFn) {
  const lookup = typeof tFn === 'function' ? tFn : () => '';
  const dayCount = Number(summary?.dayCount) || 0;
  if (dayCount <= 0) return lookup('CONFIDE_PRACTICE_FACTS_NONE');

  const known = summary?.knownMinutes;
  const unknown = Number(summary?.unknownMinuteDays) || 0;
  if (known == null) {
    return fill(lookup('CONFIDE_PRACTICE_FACTS_DAYS_ONLY'), { days: dayCount });
  }
  if (unknown > 0) {
    return fill(lookup('CONFIDE_PRACTICE_FACTS_DAYS_PARTIAL'), {
      days: dayCount,
      minutes: known
    });
  }
  return fill(lookup('CONFIDE_PRACTICE_FACTS_DAYS_MINUTES'), {
    days: dayCount,
    minutes: known
  });
}

/**
 * @param {ReturnType<typeof tallyPracticeHourBuckets>} tally
 * @param {(key: string) => string} tFn
 */
export function formatPracticeUsualTimeReply(tally, tFn) {
  const lookup = typeof tFn === 'function' ? tFn : () => '';
  const total = Number(tally?.total) || 0;
  if (total < PRACTICE_USUAL_MIN_SESSIONS) {
    return lookup('CONFIDE_PRACTICE_FACTS_USUAL_INSUFFICIENT');
  }
  const ranked = ['morning', 'afternoon', 'evening', 'night']
    .map((id) => ({ id, count: Number(tally?.[id]) || 0 }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count);
  if (!ranked.length) return lookup('CONFIDE_PRACTICE_FACTS_USUAL_INSUFFICIENT');
  const top = ranked[0];
  const tied = ranked.filter((row) => row.count === top.count);
  if (tied.length > 1) {
    const parts = tied
      .map((row) => `${lookup(BUCKET_KEYS[row.id])} (${row.count})`)
      .join(', ');
    return fill(lookup('CONFIDE_PRACTICE_FACTS_USUAL_SPLIT'), { parts });
  }
  return fill(lookup('CONFIDE_PRACTICE_FACTS_USUAL_TIME'), {
    bucket: lookup(BUCKET_KEYS[top.id]),
    count: top.count,
    total
  });
}

/**
 * @param {{ sessionCount: number, minutes: number }} recent
 * @param {(key: string) => string} tFn
 */
export function formatPracticeShowingUpReply(recent, tFn) {
  const lookup = typeof tFn === 'function' ? tFn : () => '';
  const count = Number(recent?.sessionCount) || 0;
  const days = PRACTICE_COMPARE_WINDOW_DAYS;
  if (count <= 0) {
    return fill(lookup('CONFIDE_PRACTICE_FACTS_SHOWING_NONE'), { days });
  }
  return fill(lookup('CONFIDE_PRACTICE_FACTS_SHOWING'), {
    days,
    count,
    minutes: Number(recent?.minutes) || 0
  });
}

/**
 * @param {{
 *   windowDays: number,
 *   recent: { sessionCount: number, minutes: number, arriveCount?: number },
 *   prior: { sessionCount: number, minutes: number, arriveCount?: number }
 * }} windows
 * @param {(key: string) => string} tFn
 */
export function formatPracticeVolumeCompareReply(windows, tFn) {
  const lookup = typeof tFn === 'function' ? tFn : () => '';
  const recentCount = Number(windows?.recent?.sessionCount) || 0;
  const priorCount = Number(windows?.prior?.sessionCount) || 0;
  if (recentCount + priorCount <= 0) {
    return lookup('CONFIDE_PRACTICE_FACTS_COMPARE_INSUFFICIENT');
  }
  const days = Number(windows?.windowDays) || PRACTICE_COMPARE_WINDOW_DAYS;
  return fill(lookup('CONFIDE_PRACTICE_FACTS_COMPARE'), {
    days,
    recentCount,
    recentMinutes: Number(windows?.recent?.minutes) || 0,
    priorCount,
    priorMinutes: Number(windows?.prior?.minutes) || 0
  });
}

/**
 * @param {{
 *   windowDays: number,
 *   hasArriveField: boolean,
 *   recent: { sessionCount: number, arriveCount: number },
 *   prior: { sessionCount: number, arriveCount: number }
 * }} windows
 * @param {(key: string) => string} tFn
 */
export function formatPracticeArriveCompareReply(windows, tFn) {
  const lookup = typeof tFn === 'function' ? tFn : () => '';
  if (!windows?.hasArriveField) {
    return lookup('CONFIDE_PRACTICE_FACTS_ARRIVE_INSUFFICIENT');
  }
  const recentCount = Number(windows?.recent?.sessionCount) || 0;
  const priorCount = Number(windows?.prior?.sessionCount) || 0;
  if (recentCount + priorCount <= 0) {
    return lookup('CONFIDE_PRACTICE_FACTS_ARRIVE_INSUFFICIENT');
  }
  const days = Number(windows?.windowDays) || PRACTICE_COMPARE_WINDOW_DAYS;
  return fill(lookup('CONFIDE_PRACTICE_FACTS_ARRIVE_COMPARE'), {
    days,
    recentArrive: Number(windows?.recent?.arriveCount) || 0,
    recentCount,
    priorArrive: Number(windows?.prior?.arriveCount) || 0,
    priorCount
  });
}

/**
 * @param {{ getPracticeDayEntries?: () => { date: string, totalMinutes: number | null }[] } | null | undefined} store
 * @param {Storage | null | undefined} storage
 * @param {(key: string) => string} tFn
 * @param {string} text
 * @param {{ reference?: Date }} [opts]
 * @returns {string}
 */
export function buildPracticeFactsReply(store, storage, tFn, text, opts = {}) {
  const kind = classifyPracticeFactsKind(text) || PRACTICE_FACTS_KIND.DURATION;
  const reference = opts.reference ?? new Date();
  if (kind === PRACTICE_FACTS_KIND.BADGES) {
    return formatPracticeBadgeReply(summarizeIdleBadgeFacts(storage), tFn);
  }
  if (kind === PRACTICE_FACTS_KIND.USUAL_TIME) {
    return formatPracticeUsualTimeReply(tallyPracticeHourBuckets(storage), tFn);
  }
  if (kind === PRACTICE_FACTS_KIND.SHOWING_UP) {
    const windows = summarizePracticeDayCompareWindows(store, storage, reference);
    return formatPracticeShowingUpReply(windows.recent, tFn);
  }
  if (kind === PRACTICE_FACTS_KIND.COMPARE_VOLUME) {
    return formatPracticeVolumeCompareReply(
      summarizePracticeDayCompareWindows(store, storage, reference),
      tFn
    );
  }
  if (kind === PRACTICE_FACTS_KIND.COMPARE_EASE) {
    return formatPracticeArriveCompareReply(
      summarizeJourneyCompareWindows(storage, reference),
      tFn
    );
  }
  return formatPracticeDurationReply(summarizePracticeFacts(store, storage), tFn);
}
