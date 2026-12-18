/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Scene Animation Dispatcher (Slice A′ + B).
 * Business emits semantic events; this module maps → emotion key (single or weighted),
 * applies gate / daily quota / cooldown, then callers playEmotion.
 *
 * Authority: SCENE_ANIMATION_WIRING.md §七 / §十.
 */

import { getLocalDateKey } from '../utils/localDate.js';
import { LATE_NIGHT_HOUR, isLateNightHour } from './lateNightHour.js';
import {
  LOCALE_GREETING_STORAGE_KEY,
  markLocaleGreetingPlayed,
  playOptionsForLocaleGreeting,
  resolveLocaleGreetingPlay
} from './localeGreeting.js';
import {
  FLOWER_WELCOME_EMOTION_KEY,
  isFlowerWelcomeEnabled,
  resolveFlowerWelcomeForce,
  touchFlowerWelcomeLastOpen
} from './flowerWelcomeGate.js';
import { getTasteWeightOverlay } from './tasteLayerOverlay.js';

export { LATE_NIGHT_HOUR, isLateNightHour };

export const SCENE_ANIM_EVENTS = Object.freeze({
  LANGUAGE_CHANGED: 'language_changed',
  HONESTY_COMPLETED: 'honesty_completed',
  MICRO_RITUAL_COMPLETE: 'micro_ritual_complete',
  SESSION_COMPLETE_LIGHT: 'session_complete_light',
  WELCOME_APP: 'welcome_app',
  STRETCH_REMINDER: 'stretch_reminder',
  LATE_NIGHT: 'late_night',
  CURIOSITY: 'curiosity'
});

export const SCENE_ANIM_COOLDOWN_STORAGE_KEY =
  'focus-tiger.scene-anim-cooldown.v1';
export const SCENE_ANIM_DAILY_STORAGE_KEY = 'focus-tiger.scene-anim-daily.v1';

/**
 * Welcome-pool daily quota (XOR with Day1 flower). Adding another welcome-day
 * quota key → append here in the same commit; `debugScenarioReset` imports this.
 */
export const WELCOME_DAILY_QUOTA_RESET_LOCAL_KEYS = Object.freeze([
  SCENE_ANIM_DAILY_STORAGE_KEY
]);

/** Honesty: ≤20 and 21–29 → nod; ≥30 → halo oneshot */
export const HONESTY_LONG_MIN_MINUTES = 30;

/**
 * 云端品味层本地降级表冻结（2026-08-18 · 用户书面「手感对」）。
 * 未知 `schemaVersion` 时用本文件现表；近一周不改下列数字。权威：PROCESS Backlog「云端品味层」。
 * Rise 60/25/15 · 欢迎 60/40 · 轻量完成 70/30/8（鹦鹉≈7%）· Honesty ≤29 nod / ≥30 halo。
 */

/** Life-sense cooldown (yawn / tea / curiosity): 1 hour */
export const LIFE_COOLDOWN_MS = 60 * 60 * 1000;

/** Curiosity roll probability when opportunity fires */
export const CURIOSITY_CHANCE = 0.05;

/**
 * @typedef {{ key: string, weight: number }} WeightedEntry
 */

/**
 * 冷启动同日欢迎池（试验 · 2026-08-02 晚修订）。
 * 挥手新旧（wave-hello / wave-hello-pingpong / welcomeBack）2026-08-02 **暂时停接线**；
 * 池内仅 `magicBookReading` + `nodGreeting`。勿把 welcomeBack 抽回本池，直至另议场景。
 * @type {ReadonlyArray<WeightedEntry>}
 */
export const WELCOME_POOL = Object.freeze([
  Object.freeze({ key: 'magicBookReading', weight: 60 }),
  Object.freeze({ key: 'nodGreeting', weight: 40 })
]);

/**
 * Cold-start welcome keys that are **not** WELCOME_POOL members
 * (Day1 / 久别 flower override of WELCOME_APP).
 * A new welcome-period sequence that is not in the pool **must** be listed
 * here — CI asserts WELCOME_APP can only emit latch keys.
 */
export const COLD_START_WELCOME_EXTRA_EMOTION_KEYS = Object.freeze([
  FLOWER_WELCOME_EMOTION_KEY
]);

/**
 * @param {ReadonlyArray<{ key?: string }>} [pool]
 * @returns {Set<string>}
 */
export function collectColdStartWelcomeEmotionKeys(pool = welcomePool()) {
  const keys = new Set(COLD_START_WELCOME_EXTRA_EMOTION_KEYS);
  if (Array.isArray(pool)) {
    for (const entry of pool) {
      if (entry?.key) keys.add(entry.key);
    }
  }
  return keys;
}

/** @param {string | null | undefined} key */
export function isColdStartWelcomeEmotionKey(key) {
  if (!key) return false;
  return collectColdStartWelcomeEmotionKeys().has(key);
}

/** Light completion / micro-ritual — never celebrate-dance.
 * 2026-08-03：撤出 `curiousTilt`（blink-smile）——当时微仪式呼吸期是 smiling/blink-smile，
 * 再抽到几乎像没播；权重并入摆尾 / 点头。鹦鹉仍稀有。
 * 2026-08-21：timed Breath practice 改回 Idle 闭目坐禅；完成池仍不抽 blink-smile
 *（完成反馈用摆尾 / 点头，不把呼吸期再切回眨眼）。
 */
/** @type {ReadonlyArray<WeightedEntry>} */
export const LIGHT_COMPLETE_POOL = Object.freeze([
  Object.freeze({ key: 'sessionComplete', weight: 70 }),
  Object.freeze({ key: 'mindfulAcknowledge', weight: 30 }),
  // 稀有彩蛋（Scene B）：鹦鹉耳边造访；≈7%（8/108）。不进 Celebrating / MilestoneGlow。
  Object.freeze({ key: 'parrotEarVisit', weight: 8 })
]);

/** @type {ReadonlyArray<WeightedEntry>} */
export const STRETCH_POOL = Object.freeze([
  Object.freeze({ key: 'stretchReminder', weight: 60 }),
  Object.freeze({ key: 'yawnStretch', weight: 40 })
]);

/** Late-night life-sense: enter DORMANT / cloak (Expand A). Sentinel for tryPlaySceneAnim. */
export const LATE_NIGHT_FORCE_DORMANT_KEY = 'forceDormant';

/** @type {ReadonlyArray<WeightedEntry>} */
export const LATE_NIGHT_POOL = Object.freeze([
  Object.freeze({ key: LATE_NIGHT_FORCE_DORMANT_KEY, weight: 100 })
]);

/** @type {ReadonlyArray<WeightedEntry>} */
export const CURIOSITY_POOL = Object.freeze([
  Object.freeze({ key: 'earWiggleHeadTouch', weight: 50 }),
  Object.freeze({ key: 'gazeLookAround', weight: 50 })
]);

/**
 * 中途 Rise（未达标主动结束）加权池。
 * 伸懒腰为主语义；茶 / 单程看书偶发换气。禁止 magicBookReading / yawn / celebrate。
 * @type {ReadonlyArray<WeightedEntry>}
 */
export const RISE_INTERRUPT_POOL = Object.freeze([
  Object.freeze({ key: 'riseStretchCasual', weight: 60 }),
  Object.freeze({ key: 'teaDrinking', weight: 25 }),
  Object.freeze({ key: 'bookReading', weight: 15 })
]);

/**
 * @param {() => number} [random]
 * @returns {string}
 */
function riseInterruptPool() {
  return getTasteWeightOverlay()?.riseInterruptPool ?? RISE_INTERRUPT_POOL;
}

function welcomePool() {
  return getTasteWeightOverlay()?.welcomePool ?? WELCOME_POOL;
}

function lightCompletePool() {
  return getTasteWeightOverlay()?.lightCompletePool ?? LIGHT_COMPLETE_POOL;
}

function honestyLongMinMinutes() {
  return getTasteWeightOverlay()?.honestyLongMinMinutes ?? HONESTY_LONG_MIN_MINUTES;
}

export function pickRiseInterruptEmotion(random = Math.random) {
  return pickWeighted(riseInterruptPool(), random) ?? 'riseStretchCasual';
}

/**
 * Rise 过渡 holdPose 期间 Mood / Reflection 收尾须识别的键（含调试 blinkBreathe）。
 * @param {string | null | undefined} key
 * @returns {boolean}
 */
export function isRiseInterruptHoldEmotion(key) {
  if (!key) return false;
  if (key === 'blinkBreathe') return true;
  return riseInterruptPool().some((e) => e.key === key);
}

/**
 * @param {ReadonlyArray<WeightedEntry>} entries
 * @param {() => number} [random]
 * @returns {string | null}
 */
export function pickWeighted(entries, random = Math.random) {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  const total = entries.reduce((sum, e) => sum + Math.max(0, Number(e.weight) || 0), 0);
  if (total <= 0) return entries[0]?.key ?? null;
  let roll = random() * total;
  for (const entry of entries) {
    roll -= Math.max(0, Number(entry.weight) || 0);
    if (roll < 0) return entry.key;
  }
  return entries[entries.length - 1].key;
}

/**
 * @param {{ sessionState: string, overlayBusy?: boolean }} opts
 * @returns {boolean}
 */
export function canPlaySceneAnimGate({ sessionState, overlayBusy = false }) {
  if (sessionState === 'FOCUSING' || sessionState === 'CELEBRATE') return false;
  if (overlayBusy) return false;
  return true;
}

/**
 * Cold-start mutual exclusion: WELCOME_APP and LATE_NIGHT must not both
 * playEmotion on the same boot tick. Late night still runs on visibilitychange,
 * and on boot when welcome is skipped (already played today / gated).
 *
 * @param {{ play?: boolean } | null | undefined} welcomeDecision
 * @returns {boolean}
 */
export function shouldAttemptLateNightOnBoot(welcomeDecision) {
  return welcomeDecision?.play !== true;
}

/**
 * @param {number} minutes
 * @returns {'mindfulAcknowledge' | 'goldenHaloPalms' | null}
 */
export function emotionKeyForHonestyDuration(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  return minutes >= honestyLongMinMinutes()
    ? 'goldenHaloPalms'
    : 'mindfulAcknowledge';
}

/**
 * Assert light pools never include celebrate dance (regression lock).
 * @param {ReadonlyArray<WeightedEntry>} pool
 * @returns {boolean}
 */
export function lightPoolIsCelebrateSafe(pool) {
  return !pool.some(
    (e) =>
      e.key === 'celebrating' ||
      e.key === 'celebrateDance' ||
      e.key === 'celebrateDanceV2'
  );
}

/** @returns {Storage | null} */
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Values whose write failed (quota / blocked storage), per storage object and
 * key. raw = stored string at failure time, so an external change drops it.
 * @type {WeakMap<object, Map<string, { raw: string | null, payload: string }>>}
 */
const pendingWrites = new WeakMap();

function safeRaw(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return undefined;
  }
}

/** @returns {string | null | undefined} pending payload, or undefined if none */
function pendingPayload(storage, key) {
  if (!storage || typeof storage !== 'object') return undefined;
  const byKey = pendingWrites.get(storage);
  const entry = byKey?.get(key);
  if (!entry) return undefined;
  const raw = safeRaw(storage, key);
  if (raw === undefined || raw === entry.raw) return entry.payload;
  byKey.delete(key);
  return undefined;
}

function writeTracked(storage, key, payload) {
  if (!storage) return;
  const canTrack = typeof storage === 'object';
  try {
    storage.setItem(key, payload);
    // Silent no-op writes do not throw; confirm by reading back.
    if (safeRaw(storage, key) === payload) {
      if (canTrack) pendingWrites.get(storage)?.delete(key);
      return;
    }
  } catch {
    // keep unpersisted value in memory below
  }
  if (!canTrack) return;
  let byKey = pendingWrites.get(storage);
  if (!byKey) {
    byKey = new Map();
    pendingWrites.set(storage, byKey);
  }
  const raw = safeRaw(storage, key);
  byKey.set(key, { raw: raw === undefined ? null : raw, payload });
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {Record<string, number>}
 */
export function readCooldownMap(storage) {
  if (!storage) return {};
  const pending = pendingPayload(storage, SCENE_ANIM_COOLDOWN_STORAGE_KEY);
  if (pending !== undefined) {
    try {
      return cooldownMapFromParsed(JSON.parse(pending));
    } catch {
      return {};
    }
  }
  try {
    const raw = storage.getItem(SCENE_ANIM_COOLDOWN_STORAGE_KEY);
    if (!raw) return {};
    return cooldownMapFromParsed(JSON.parse(raw));
  } catch {
    return {};
  }
}

function cooldownMapFromParsed(parsed) {
  if (!parsed || typeof parsed !== 'object') return {};
  /** @type {Record<string, number>} */
  const out = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {Record<string, number>} map
 */
export function writeCooldownMap(storage, map) {
  if (!storage) return;
  let payload;
  try {
    payload = JSON.stringify(map);
  } catch {
    return;
  }
  writeTracked(storage, SCENE_ANIM_COOLDOWN_STORAGE_KEY, payload);
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} kind
 * @param {number} nowMs
 * @param {number} [cooldownMs]
 * @returns {boolean} true if still cooling down
 */
export function isCoolingDown(
  storage,
  kind,
  nowMs,
  cooldownMs = LIFE_COOLDOWN_MS
) {
  const map = readCooldownMap(storage);
  const last = map[kind];
  if (typeof last !== 'number') return false;
  return nowMs - last < cooldownMs;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} kind
 * @param {number} nowMs
 */
export function markCooldown(storage, kind, nowMs) {
  const map = readCooldownMap(storage);
  map[kind] = nowMs;
  writeCooldownMap(storage, map);
}

/**
 * @param {unknown} raw
 * @param {string} todayKey
 * @returns {{ dateKey: string, welcome: boolean }}
 */
export function normalizeDailySceneAnimState(raw, todayKey) {
  if (!raw || typeof raw !== 'object') {
    return { dateKey: todayKey, welcome: false };
  }
  const dateKey =
    typeof /** @type {{ dateKey?: unknown }} */ (raw).dateKey === 'string'
      ? /** @type {{ dateKey: string }} */ (raw).dateKey
      : todayKey;
  if (dateKey !== todayKey) {
    return { dateKey: todayKey, welcome: false };
  }
  return {
    dateKey: todayKey,
    welcome: Boolean(/** @type {{ welcome?: unknown }} */ (raw).welcome)
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {() => Date} [now]
 */
export function readDailySceneAnimState(storage, now = () => new Date()) {
  const todayKey = getLocalDateKey(now());
  if (!storage) return { dateKey: todayKey, welcome: false };
  const pending = pendingPayload(storage, SCENE_ANIM_DAILY_STORAGE_KEY);
  if (pending !== undefined) {
    try {
      return normalizeDailySceneAnimState(JSON.parse(pending), todayKey);
    } catch {
      return { dateKey: todayKey, welcome: false };
    }
  }
  try {
    const raw = storage.getItem(SCENE_ANIM_DAILY_STORAGE_KEY);
    if (!raw) return { dateKey: todayKey, welcome: false };
    return normalizeDailySceneAnimState(JSON.parse(raw), todayKey);
  } catch {
    return { dateKey: todayKey, welcome: false };
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{ dateKey: string, welcome: boolean }} state
 */
export function writeDailySceneAnimState(storage, state) {
  if (!storage) return;
  let payload;
  try {
    payload = JSON.stringify(state);
  } catch {
    return;
  }
  writeTracked(storage, SCENE_ANIM_DAILY_STORAGE_KEY, payload);
}

/**
 * Resolve whether to play an animation for a semantic scene event.
 *
 * @param {object} opts
 * @param {string} opts.event SCENE_ANIM_EVENTS.*
 * @param {string} opts.sessionState
 * @param {boolean} [opts.overlayBusy]
 * @param {string} [opts.locale]
 * @param {number} [opts.durationMinutes]
 * @param {boolean} [opts.wokeFromDormant]
 * @param {Storage | null | undefined} [opts.storage]
 * @param {() => Date} [opts.now]
 * @param {() => number} [opts.random]
 * @returns {{ play: boolean, emotionKey: string | null, reason: string }}
 */
export function resolveSceneAnimation({
  event,
  sessionState,
  overlayBusy = false,
  locale,
  durationMinutes,
  wokeFromDormant = false,
  storage = defaultStorage(),
  now = () => new Date(),
  random = Math.random
}) {
  if (event === SCENE_ANIM_EVENTS.LANGUAGE_CHANGED) {
    return resolveLocaleGreetingPlay({
      locale: locale ?? '',
      sessionState,
      overlayBusy,
      storage,
      now
    });
  }

  // Greetings / life-sense: skip while Focusing / Celebrating / overlay.
  // Completion & stretch fire *from* those contexts — do not gate them here.
  const needsIdleGate =
    event === SCENE_ANIM_EVENTS.WELCOME_APP ||
    event === SCENE_ANIM_EVENTS.LATE_NIGHT ||
    event === SCENE_ANIM_EVENTS.CURIOSITY;
  if (needsIdleGate && !canPlaySceneAnimGate({ sessionState, overlayBusy })) {
    return { play: false, emotionKey: null, reason: 'gate' };
  }

  const date = now();
  const nowMs = date.getTime();

  if (event === SCENE_ANIM_EVENTS.HONESTY_COMPLETED) {
    if (wokeFromDormant) {
      return { play: false, emotionKey: null, reason: 'dormant-wake-path' };
    }
    const emotionKey = emotionKeyForHonestyDuration(durationMinutes ?? 0);
    if (!emotionKey) {
      return { play: false, emotionKey: null, reason: 'invalid-duration' };
    }
    return { play: true, emotionKey, reason: 'ok' };
  }

  if (
    event === SCENE_ANIM_EVENTS.MICRO_RITUAL_COMPLETE ||
    event === SCENE_ANIM_EVENTS.SESSION_COMPLETE_LIGHT
  ) {
    const emotionKey = pickWeighted(lightCompletePool(), random);
    return { play: true, emotionKey, reason: 'ok' };
  }

  if (event === SCENE_ANIM_EVENTS.WELCOME_APP) {
    const daily = readDailySceneAnimState(storage, now);
    // force 须在 touch lastOpen **之前**读上一趟日期
    const flower = resolveFlowerWelcomeForce({
      storage,
      now,
      enabled: isFlowerWelcomeEnabled({ storage })
    });
    touchFlowerWelcomeLastOpen(storage, { now });
    if (daily.welcome) {
      return { play: false, emotionKey: null, reason: 'quota' };
    }
    const emotionKey = flower.force
      ? FLOWER_WELCOME_EMOTION_KEY
      : pickWeighted(welcomePool(), random);
    writeDailySceneAnimState(storage, {
      dateKey: daily.dateKey,
      welcome: true
    });
    return {
      play: true,
      emotionKey,
      reason: flower.force ? `flower-${flower.reason}` : 'ok',
      flowerWelcome: flower.force,
      flowerBilingual: flower.force ? flower.bilingual : false
    };
  }

  if (event === SCENE_ANIM_EVENTS.STRETCH_REMINDER) {
    const emotionKey = pickWeighted(STRETCH_POOL, random);
    return { play: true, emotionKey, reason: 'ok' };
  }

  if (event === SCENE_ANIM_EVENTS.LATE_NIGHT) {
    if (!isLateNightHour(date)) {
      return { play: false, emotionKey: null, reason: 'not-late-night' };
    }
    if (isCoolingDown(storage, 'late_night', nowMs)) {
      return { play: false, emotionKey: null, reason: 'cooldown' };
    }
    const emotionKey = pickWeighted(LATE_NIGHT_POOL, random);
    markCooldown(storage, 'late_night', nowMs);
    return { play: true, emotionKey, reason: 'ok' };
  }

  if (event === SCENE_ANIM_EVENTS.CURIOSITY) {
    if (isCoolingDown(storage, 'curiosity', nowMs)) {
      return { play: false, emotionKey: null, reason: 'cooldown' };
    }
    if (random() >= CURIOSITY_CHANCE) {
      return { play: false, emotionKey: null, reason: 'chance' };
    }
    const emotionKey = pickWeighted(CURIOSITY_POOL, random);
    markCooldown(storage, 'curiosity', nowMs);
    return { play: true, emotionKey, reason: 'ok' };
  }

  return { play: false, emotionKey: null, reason: 'unknown-event' };
}

export {
  LOCALE_GREETING_STORAGE_KEY,
  markLocaleGreetingPlayed,
  playOptionsForLocaleGreeting
};
