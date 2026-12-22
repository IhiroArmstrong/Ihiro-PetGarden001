/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge-guard coverage for:
 * coPracticeResearchWeeklyPayload / focusCoinsLedger / mindfulnessScroll /
 * momentWhispersGate / packSignatureInspect / productKeyboardShortcuts.
 * Storage keys are only referenced through exported constants.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  buildWeeklyPayload
} from './coPracticeResearchWeeklyPayload.js';
import { T54_LOG_END, T54_LOG_SOURCE, T54_RESEARCH_LOG_STORAGE_KEY } from './t54ResearchLedger.js';
import { PRACTICE_DAYS_STORAGE_KEY } from './PracticeDaysStore.js';
import { localWeekBoundsFromKey } from './coPracticeResearchIsoWeek.js';

import * as ledger from './focusCoinsLedger.js';
import { COMPANION_MODE_STAY, COMPANION_MODE_STEP_AWAY } from './FocusSession.js';

import * as scroll from './mindfulnessScroll.js';
import { JOURNEY_LOG_STORAGE_KEY } from './journeyLogGate.js';

import * as whispers from './momentWhispersGate.js';

import * as sig from './packSignatureInspect.js';

import * as keys from './productKeyboardShortcuts.js';

function memoryStorage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    data
  };
}

// ---------------------------------------------------------------- weekly payload

const WEEK = '2026-W46';
const WEEK_BOUNDS = localWeekBoundsFromKey(WEEK, new Date('2026-11-12T12:00:00'));

function weeklyBase(storage) {
  return {
    studyId: 'study-edge',
    consent: { v: 1, tier2: false },
    locale: 'en',
    platform: 'mac',
    storage,
    week: WEEK,
    now: () => new Date('2026-11-12T10:00:00')
  };
}

test('weekly payload: empty storage yields zeroed blocks and full day mask of zeros', () => {
  const p = buildWeeklyPayload(weeklyBase(memoryStorage()));
  assert.equal(p.week, WEEK);
  assert.equal(p.t1.dayMask, '0000000');
  for (const block of Object.values(p.t1.practice)) {
    assert.deepEqual(block, { started: 0, completed: 0, minutes: 0 });
  }
  assert.deepEqual(p.t1.timeSlots, { morning: 0, afternoon: 0, evening: 0, lateNight: 0 });
  assert.equal(p.tenureWeeks, 0);
});

test('weekly payload: null storage and corrupt JSON fall back without throwing', () => {
  const p0 = buildWeeklyPayload({ ...weeklyBase(null) });
  assert.equal(p0.t1.dayMask, '0000000');
  const s = memoryStorage({
    [T54_RESEARCH_LOG_STORAGE_KEY]: '{not json',
    [PRACTICE_DAYS_STORAGE_KEY]: '[[[',
    companion: 'x'
  });
  const p = buildWeeklyPayload(weeklyBase(s));
  assert.equal(p.t1.practice.sit.started, 0);
  assert.match(p.t1.dayMask, /^[01]{7}$/);
});

test('weekly payload: non-array log, junk rows, bad dates, prototype sources are ignored safely', () => {
  const s1 = memoryStorage({ [T54_RESEARCH_LOG_STORAGE_KEY]: JSON.stringify({ rows: [] }) });
  assert.equal(buildWeeklyPayload(weeklyBase(s1)).t1.practice.sit.started, 0);

  const at = (h) => new Date(WEEK_BOUNDS.startMs + h * 3_600_000).toISOString();
  const rows = [
    null,
    7,
    'row',
    { startedAt: 'garbage', source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: 20 },
    { source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: 20 },
    { startedAt: at(9), source: 'constructor', actualMinutes: 20, endKind: T54_LOG_END.COMPLETED },
    { startedAt: at(9), source: '__proto__', actualMinutes: 20, endKind: T54_LOG_END.COMPLETED },
    { startedAt: at(9), source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: Infinity, endKind: T54_LOG_END.COMPLETED },
    { startedAt: at(10), source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: -30, endKind: T54_LOG_END.COMPLETED },
    { startedAt: at(11), source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: 'abc' },
    { startedAt: at(12), source: 'breath', actualMinutes: '6', endKind: T54_LOG_END.COMPLETED }
  ];
  const s = memoryStorage({ [T54_RESEARCH_LOG_STORAGE_KEY]: JSON.stringify(rows) });
  const t1 = buildWeeklyPayload(weeklyBase(s)).t1;
  assert.equal(t1.practice.sit.started, 3);
  assert.equal(t1.practice.sit.completed, 2);
  assert.equal(t1.practice.sit.minutes, 0);
  assert.equal(t1.practice.breath.started, 1);
  assert.equal(t1.practice.breath.minutes, 6);
  assert.equal(t1.practice.honesty.started, 0);
  const slotSum = Object.values(t1.timeSlots).reduce((a, b) => a + b, 0);
  assert.equal(slotSum, 6);
  for (const v of Object.values(t1.timeSlots)) assert.ok(Number.isFinite(v));
});

test('weekly payload: rows outside the target week are excluded at both boundaries', () => {
  const rows = [
    { startedAt: new Date(WEEK_BOUNDS.startMs - 1).toISOString(), source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: 5 },
    { startedAt: new Date(WEEK_BOUNDS.startMs).toISOString(), source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: 5 },
    { startedAt: new Date(WEEK_BOUNDS.endMs).toISOString(), source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: 5 },
    { startedAt: new Date(WEEK_BOUNDS.endMs + 1).toISOString(), source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: 5 }
  ];
  const s = memoryStorage({ [T54_RESEARCH_LOG_STORAGE_KEY]: JSON.stringify(rows) });
  assert.equal(buildWeeklyPayload(weeklyBase(s)).t1.practice.sit.started, 2);
});

test('weekly payload: consent version is normalized and tier2 requires strict true', () => {
  const b = weeklyBase(memoryStorage());
  assert.deepEqual(buildWeeklyPayload({ ...b, consent: undefined }).consent, { v: 1, tier2: false });
  assert.deepEqual(buildWeeklyPayload({ ...b, consent: null }).consent, { v: 1, tier2: false });
  assert.deepEqual(buildWeeklyPayload({ ...b, consent: { v: 'x', tier2: 'true' } }).consent, { v: 1, tier2: false });
  assert.deepEqual(buildWeeklyPayload({ ...b, consent: { v: -4, tier2: true } }).consent, { v: 1, tier2: true });
  assert.deepEqual(buildWeeklyPayload({ ...b, consent: { v: 2.9 } }).consent, { v: 2, tier2: false });
  assert.deepEqual(buildWeeklyPayload({ ...b, consent: { v: Infinity } }).consent, { v: 1, tier2: false });
});

test('weekly payload: invalid consentedAt never yields NaN tenure', () => {
  const b = weeklyBase(memoryStorage());
  for (const ca of ['garbage', '', 12345, null, undefined, {}]) {
    const t = buildWeeklyPayload({ ...b, consentedAt: ca }).tenureWeeks;
    assert.equal(t, 0, String(ca));
  }
  assert.ok(buildWeeklyPayload({ ...b, consentedAt: '2026-10-20T08:00:00.000Z' }).tenureWeeks >= 1);
  assert.equal(buildWeeklyPayload({ ...b, consentedAt: '2030-01-01T00:00:00.000Z' }).tenureWeeks, 0);
});

test('weekly payload: day mask follows practice days Mon..Sun and retention counts gaps', () => {
  // 2026-W46: Mon 2026-11-09 .. Sun 2026-11-15
  const s = memoryStorage({
    [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
      days: [
        { date: '2026-11-09', totalMinutes: 10 },
        { date: '2026-11-11', totalMinutes: 10 },
        { date: '2026-11-15', totalMinutes: 10 }
      ]
    })
  });
  const t1 = buildWeeklyPayload(weeklyBase(s)).t1;
  assert.equal(t1.dayMask, '1010001');
  assert.equal(t1.retention.daysSinceLastPractice, 0);
  assert.equal(t1.retention.longestGapDays, 3);
});

test('weekly payload: throwing storage getters / getItem are tolerated', () => {
  const getter = {
    get getItem() {
      throw new Error('SecurityError');
    }
  };
  assert.equal(buildWeeklyPayload(weeklyBase(getter)).t1.dayMask, '0000000');
  const throwing = {
    getItem() {
      throw new Error('boom');
    },
    setItem() {}
  };
  const p = buildWeeklyPayload(weeklyBase(throwing));
  assert.equal(p.t1.practice.sit.started, 0);
  assert.deepEqual(p.t1.flags, { localAi: false, focusCircle: false, reminders: false });
});

test('weekly payload: output carries no free-text fields from log rows', () => {
  const at = new Date(WEEK_BOUNDS.startMs + 9 * 3_600_000).toISOString();
  const s = memoryStorage({
    [T54_RESEARCH_LOG_STORAGE_KEY]: JSON.stringify([
      { startedAt: at, source: T54_LOG_SOURCE.SELF_OPEN, actualMinutes: 5, note: 'private text', userText: 'secret' }
    ])
  });
  const json = JSON.stringify(buildWeeklyPayload(weeklyBase(s)));
  assert.equal(json.includes('private text'), false);
  assert.equal(json.includes('secret'), false);
});

// ---------------------------------------------------------------- focus coins ledger

test('coins: duration / honesty points reject non-finite, negative and unknown modes', () => {
  for (const m of [NaN, Infinity, -Infinity, -30, null, undefined, 'abc', {}]) {
    assert.equal(ledger.durationPointsForTimedSession(COMPANION_MODE_STAY, m), 0, String(m));
    assert.equal(ledger.honestyPointsForCheckIn(m), 0, String(m));
  }
  assert.equal(ledger.durationPointsForTimedSession(COMPANION_MODE_STAY, 24), 4);
  assert.equal(ledger.durationPointsForTimedSession(COMPANION_MODE_STEP_AWAY, 24), 2);
  assert.equal(ledger.durationPointsForTimedSession('constructor', 60), 0);
  assert.equal(ledger.durationPointsForTimedSession('__proto__', 60), 0);
  assert.equal(ledger.honestyPointsForCheckIn(10_000), 3);
});

test('coins: corrupted day counters are normalized instead of concatenating strings', () => {
  assert.equal(
    ledger.focusCoinsDayTotal({ durationGranted: '5', honestyGranted: Infinity, ritualGranted: {}, echoGranted: -3 }),
    5
  );
  assert.equal(ledger.focusCoinsDayTotal(null), 0);
  const r = ledger.computeFocusCoinsGrant(
    { kind: 'timed', reachedTarget: true, companionMode: COMPANION_MODE_STAY, durationMinutes: 25 },
    { durationGranted: '10', ritualGranted: NaN }
  );
  assert.equal(r.points, 5);
  assert.equal(r.nextDay.durationGranted, 15);
  assert.equal(typeof r.nextDay.ritualGranted, 'number');
  const r2 = ledger.computeFocusCoinsGrant({ kind: 'arrive' }, 'corrupt', 'corrupt');
  assert.equal(r2.points, 2);
});

test('coins: unknown / prototype / missing kinds grant nothing', () => {
  for (const ev of [null, undefined, {}, { kind: 'constructor' }, { kind: '__proto__' }, { kind: 'toString' }, { kind: 5 }]) {
    const r = ledger.computeFocusCoinsGrant(ev);
    assert.equal(r.points, 0);
    assert.equal(r.reason, 'unknown-kind');
  }
  const inc = ledger.computeFocusCoinsGrant({ kind: 'timed', reachedTarget: 'true', companionMode: COMPANION_MODE_STAY, durationMinutes: 60 });
  assert.equal(inc.reason, 'incomplete');
});

test('coins: duplicate arrive / reflect / honesty / micro ritual grants are refused', () => {
  const a1 = ledger.computeFocusCoinsGrant({ kind: 'arrive' });
  assert.equal(a1.points, 2);
  const a2 = ledger.computeFocusCoinsGrant({ kind: 'arrive' }, a1.nextDay, a1.nextSession);
  assert.equal(a2.points, 0);
  assert.equal(a2.reason, 'session-already-granted');
  const h1 = ledger.computeFocusCoinsGrant({ kind: 'honesty', durationMinutes: 30 });
  assert.equal(h1.points, 3);
  const h2 = ledger.computeFocusCoinsGrant({ kind: 'honesty', durationMinutes: 30 }, h1.nextDay, h1.nextSession);
  assert.equal(h2.reason, 'honesty-already-minted');
  const m1 = ledger.computeFocusCoinsGrant({ kind: 'microRitual' });
  assert.equal(m1.points, 1);
  const m2 = ledger.computeFocusCoinsGrant({ kind: 'microRitual' }, m1.nextDay, m1.nextSession);
  assert.equal(m2.reason, 'micro-ritual-daily-cap');
});

test('coins: presence echo is granted once per day and never exceeds the total daily cap', () => {
  const e1 = ledger.computeFocusCoinsGrant({ kind: 'arrive' }, undefined, undefined, { yesterdayPracticed: true });
  assert.equal(e1.echoDelta, 3);
  assert.equal(e1.points, 5);
  const e2 = ledger.computeFocusCoinsGrant({ kind: 'reflect' }, e1.nextDay, e1.nextSession, { yesterdayPracticed: true });
  assert.equal(e2.echoDelta, 0);
  const near = { durationGranted: 36, honestyGranted: 3, ritualGranted: 8, echoGranted: 0 };
  const e3 = ledger.computeFocusCoinsGrant({ kind: 'arrive' }, near, undefined, { yesterdayPracticed: true });
  assert.equal(ledger.focusCoinsDayTotal(e3.nextDay) <= ledger.TOTAL_DAILY_CAP, true);
  const full = { durationGranted: 36, honestyGranted: 3, ritualGranted: 9, echoGranted: 0 };
  const e4 = ledger.computeFocusCoinsGrant({ kind: 'arrive' }, full);
  assert.equal(e4.reason, 'daily-cap');
  assert.equal(e4.nextSession.arriveGranted, false);
});

test('coins: active recover daily max is enforced and corrupt count resets to zero', () => {
  assert.equal(ledger.computeFocusCoinsGrant({ kind: 'activeRecover' }, { activeRecoverCount: 3 }).reason, 'active-recover-daily-cap');
  const r = ledger.computeFocusCoinsGrant({ kind: 'activeRecover' }, { activeRecoverCount: 'x' });
  assert.equal(r.points, 1);
  assert.equal(r.nextDay.activeRecoverCount, 1);
});

test('coins: redeem rejects prototype / unknown sku ids and corrupt balances', () => {
  for (const id of ['constructor', '__proto__', 'toString', undefined, null, 42, '']) {
    const r = ledger.evaluateFocusCoinRedeem(id, { balance: 1000 });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'unknown-sku');
  }
  assert.equal(ledger.getFocusCoinSku('__proto__'), null);
  const inf = ledger.evaluateFocusCoinRedeem('yin-accent.wood-beads', { balance: Infinity });
  assert.equal(inf.ok, false);
  assert.equal(inf.reason, 'insufficient-balance');
  const neg = ledger.evaluateFocusCoinRedeem('yin-accent.wood-beads', { balance: -100 });
  assert.equal(neg.reason, 'insufficient-balance');
});

test('coins: redeem is idempotent against already-owned items and never patches entitlement', () => {
  const ok = ledger.evaluateFocusCoinRedeem('yin-accent.wood-beads', { balance: 100 });
  assert.equal(ok.ok, true);
  assert.equal(ok.balance, 64);
  assert.equal(ok.entitlementPatch, null);
  const again = ledger.evaluateFocusCoinRedeem('yin-accent.wood-beads', { balance: ok.balance, ownedIds: ok.ownedIds });
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'already-owned');
  assert.equal(again.balance, 64);
  const nonArray = ledger.evaluateFocusCoinRedeem('yin-accent.wood-beads', { balance: 100, ownedIds: 'yin-accent.wood-beads' });
  assert.equal(nonArray.ok, true);
  assert.deepEqual(ledger.listFocusCoinCatalogViolations(), []);
  assert.equal(ledger.coinsSatisfyEntitlement('anything', { balance: 1e9 }), false);
  assert.equal(ledger.listShopFocusCoinSkus().length, 8);
});

// ---------------------------------------------------------------- mindfulness scroll

function journeyStorage(entries, extra = {}) {
  return memoryStorage({ [JOURNEY_LOG_STORAGE_KEY]: JSON.stringify({ entries }), ...extra });
}

test('scroll: eligibility treats non-finite / negative aggregates as zero', () => {
  assert.equal(scroll.isMindfulnessScrollEligible(null), false);
  assert.equal(scroll.isMindfulnessScrollEligible({ score: NaN, lifetimeMinutes: -5 }), false);
  assert.equal(scroll.isMindfulnessScrollEligible({ score: 'abc' }), false);
  assert.equal(scroll.isMindfulnessScrollEligible({ score: 42 }), true);
  assert.equal(scroll.isMindfulnessScrollEligible({ lifetimeMinutes: 3000 }), true);
  assert.equal(scroll.isMindfulnessScrollEligible({ score: 41, lifetimeMinutes: 2999 }), false);
});

test('scroll: corrupt journey timestamps never become the painted span (P2 fix)', () => {
  const s = journeyStorage([
    { at: 'zzzz', minutes: 5 },
    { at: 'garbage-xx', minutes: 5 },
    { at: '2026-02-30T10:00:00.000Z', minutes: 5 },
    { at: '2026-13-01T10:00:00.000Z', minutes: 5 },
    { at: '2026-03-01T10:00:00.000Z', minutes: 5 },
    { at: '2026-01-05T10:00:00.000Z', minutes: 5 },
    { at: '2025-02-29T10:00:00.000Z', minutes: 5 }
  ]);
  const d = scroll.buildMindfulnessScrollDraft(s, { score: 50 });
  assert.equal(d.from, '2026-01-05');
  assert.equal(d.to, '2026-03-01');
});

test('scroll: all-corrupt journey timestamps give an empty span and leap day stays valid', () => {
  const bad = scroll.buildMindfulnessScrollDraft(journeyStorage([{ at: 'nope', minutes: 5 }]), { score: 50 });
  assert.equal(bad.from, '');
  assert.equal(bad.to, '');
  const leap = scroll.buildMindfulnessScrollDraft(
    journeyStorage([{ at: '2024-02-29T10:00:00.000Z', minutes: 5 }]),
    { score: 50 }
  );
  assert.equal(leap.from, '2024-02-29');
  assert.equal(leap.to, '2024-02-29');
});

test('scroll: corrupt saved-history display fields are normalized (P2 fix)', () => {
  const s = memoryStorage({
    [scroll.MINDFULNESS_SCROLL_STORAGE_KEY]: JSON.stringify({
      saves: [
        { id: 'x', from: { a: 1 }, to: [1], lifetimeMinutes: 'NaN' },
        { id: 'y', from: 5, to: 'zzzz', lifetimeMinutes: Infinity },
        { id: 'z', from: '2026-01-01', to: '2026-02-01', lifetimeMinutes: 120 },
        { id: '' },
        null,
        { id: 9 }
      ]
    })
  });
  const h = scroll.readMindfulnessScrollHistory(s);
  assert.deepEqual(h[0], { id: 'x', from: '', to: '', lifetimeMinutes: 0 });
  assert.deepEqual(h[1], { id: 'y', from: '', to: '', lifetimeMinutes: 0 });
  assert.deepEqual(h[2], { id: 'z', from: '2026-01-01', to: '2026-02-01', lifetimeMinutes: 120 });
  assert.equal(h.some((r) => typeof r.id !== 'string'), false);
});

test('scroll: corrupt history JSON and throwing storage read as empty', () => {
  assert.deepEqual(
    scroll.readMindfulnessScrollHistory(memoryStorage({ [scroll.MINDFULNESS_SCROLL_STORAGE_KEY]: '{bad' })),
    []
  );
  assert.deepEqual(
    scroll.readMindfulnessScrollHistory(memoryStorage({ [scroll.MINDFULNESS_SCROLL_STORAGE_KEY]: '{"saves":"x"}' })),
    []
  );
  assert.deepEqual(scroll.readMindfulnessScrollHistory(null), []);
  const getter = {
    get getItem() {
      throw new Error('SecurityError');
    }
  };
  assert.deepEqual(scroll.readMindfulnessScrollHistory(getter), []);
});

test('scroll: quota failure keeps the save in memory and duplicate ids are refused', () => {
  const q = memoryStorage();
  q.setItem = () => {
    throw new Error('QuotaExceededError');
  };
  assert.equal(scroll.appendMindfulnessScrollSave(q, { id: 'q1', from: '', to: '', lifetimeMinutes: 1 }), true);
  assert.deepEqual(scroll.readMindfulnessScrollHistory(q).map((r) => r.id), ['q1']);
  assert.equal(scroll.appendMindfulnessScrollSave(q, { id: 'q1' }), false);
  assert.equal(scroll.appendMindfulnessScrollSave(q, { id: '' }), false);
  assert.equal(scroll.appendMindfulnessScrollSave(null, { id: 'a' }), false);
});

test('scroll: history is capped to the newest rows', () => {
  const s = memoryStorage();
  for (let i = 0; i < scroll.MINDFULNESS_SCROLL_HISTORY_MAX + 3; i += 1) {
    assert.equal(scroll.appendMindfulnessScrollSave(s, { id: 'id-' + i, from: '', to: '', lifetimeMinutes: i }), true);
  }
  const h = scroll.readMindfulnessScrollHistory(s);
  assert.equal(h.length, scroll.MINDFULNESS_SCROLL_HISTORY_MAX);
  assert.equal(h[0].id, 'id-3');
});

function fakeCanvas() {
  return {
    width: 0,
    height: 0,
    getContext: () => ({
      canvas: { width: 720, height: 1280 },
      fillRect() {},
      strokeRect() {},
      fillText() {},
      measureText: (t) => ({ width: String(t).length * 10 })
    })
  };
}

test('scroll: save refuses ineligible drafts and missing canvas; invalid clock falls back (guard)', async () => {
  assert.deepEqual(await scroll.saveMindfulnessScroll({ draft: { eligible: false } }), { ok: false, reason: 'not-eligible' });
  assert.deepEqual(await scroll.saveMindfulnessScroll({ draft: null }), { ok: false, reason: 'not-eligible' });
  const draft = { eligible: true, from: '', to: '', lifetimeMinutes: 1, score: 50, line: 'x' };
  assert.deepEqual(
    await scroll.saveMindfulnessScroll({ draft, createCanvas: () => null }),
    { ok: false, reason: 'no-canvas' }
  );
  assert.deepEqual(
    await scroll.saveMindfulnessScroll({ draft, createCanvas: fakeCanvas, download: async () => false }),
    { ok: false, reason: 'download-failed' }
  );
  const s = memoryStorage();
  const r = await scroll.saveMindfulnessScroll({
    draft,
    storage: s,
    now: new Date('bad'),
    createCanvas: fakeCanvas,
    download: async () => true,
    title: 't',
    subtitle: 's'
  });
  assert.equal(r.ok, true);
  assert.match(r.id, /^scroll-\d{4}-\d{2}-\d{2}-1-50$/);
  const r2 = await scroll.saveMindfulnessScroll({
    draft,
    storage: s,
    now: new Date('2026-05-06T12:00:00Z'),
    createCanvas: fakeCanvas,
    download: async () => true,
    title: 't',
    subtitle: 's'
  });
  assert.equal(r2.id, 'scroll-2026-05-06-1-50');
});

test('scroll: translate returning the key or empty falls back to the fixed line', () => {
  const s = memoryStorage();
  assert.equal(scroll.currentQuietLineOrFallback(s, (k) => k), scroll.MINDFULNESS_SCROLL_FALLBACK_LINE);
  assert.equal(scroll.currentQuietLineOrFallback(null, () => 'hi'), scroll.MINDFULNESS_SCROLL_FALLBACK_LINE);
});

// ---------------------------------------------------------------- moment whispers gate

test('whispers: corrupt stored values normalize to empty and prototype keys never read as seen', () => {
  for (const raw of ['{bad', 'null', '[]', '"arrive"', '5', '{"arrive":"true"}', '{"constructor":true,"__proto__":{"arrive":true}}']) {
    const s = memoryStorage({ [whispers.MOMENT_WHISPERS_SEEN_KEY]: raw });
    assert.deepEqual(whispers.readMomentWhispersSeen(s), {}, raw);
    assert.equal(whispers.shouldShowMomentWhisper(s, 'arrive'), true, raw);
  }
  const s = memoryStorage({ [whispers.MOMENT_WHISPERS_SEEN_KEY]: JSON.stringify({ arrive: 1, focus: '1', recover: {} }) });
  assert.deepEqual(whispers.readMomentWhispersSeen(s), { arrive: true, focus: true });
  for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    assert.equal(whispers.hasSeenMomentWhisper(memoryStorage(), k), false, k);
    assert.equal(whispers.shouldShowMomentWhisper(memoryStorage(), k), false, k);
  }
});

test('whispers: missing storage, missing getItem and throwing getItem degrade safely', () => {
  assert.deepEqual(whispers.readMomentWhispersSeen(null), {});
  assert.deepEqual(whispers.readMomentWhispersSeen({}), {});
  assert.equal(whispers.shouldShowMomentWhisper(undefined, 'arrive'), true);
  assert.equal(whispers.shouldShowMomentWhisper(null, 'transition'), false);
  const gt = memoryStorage();
  gt.getItem = () => {
    throw new Error('boom');
  };
  assert.equal(whispers.shouldShowMomentWhisper(gt, 'arrive'), true);
  whispers.markMomentWhisperSeen(gt, 'arrive');
  assert.equal(whispers.shouldShowMomentWhisper(gt, 'arrive'), false);
});

test('whispers: quota failure and silent no-op writes still mark seen for the session', () => {
  const q = memoryStorage();
  q.setItem = () => {
    throw new Error('QuotaExceededError');
  };
  whispers.markMomentWhisperSeen(q, 'arrive');
  assert.equal(whispers.hasSeenMomentWhisper(q, 'arrive'), true);
  assert.equal(whispers.shouldShowMomentWhisper(q, 'arrive'), false);

  const silent = memoryStorage();
  silent.setItem = () => {};
  whispers.markMomentWhisperSeen(silent, 'focus');
  whispers.markMomentWhisperSeen(silent, 'arrive');
  assert.deepEqual(whispers.readMomentWhispersSeen(silent), { focus: true, arrive: true });
});

test('whispers: unknown keys are not marked; busy suppresses; mark is idempotent', () => {
  const s = memoryStorage();
  whispers.markMomentWhisperSeen(s, '__proto__');
  whispers.markMomentWhisperSeen(s, 'constructor');
  assert.equal(s.data.size, 0);
  whispers.markMomentWhisperSeen(null, 'arrive');
  assert.equal(whispers.shouldShowMomentWhisper(s, 'arrive', { busy: true }), false);
  whispers.markMomentWhisperSeen(s, 'arrive');
  const once = s.data.get(whispers.MOMENT_WHISPERS_SEEN_KEY);
  whispers.markMomentWhisperSeen(s, 'arrive');
  assert.equal(s.data.get(whispers.MOMENT_WHISPERS_SEEN_KEY), once);
  assert.equal(whispers.shouldShowMomentWhisper(s, 'arrive'), false);
  assert.equal(whispers.shouldShowMomentWhisper(s, 'reflect'), true);
  whispers.writeMomentWhispersSeen(s, null);
});

// ---------------------------------------------------------------- pack signature inspect

test('pack signature: nullish / non-string codesign output parses as unsigned', () => {
  for (const v of [null, undefined, '', 0, false]) {
    assert.deepEqual(sig.parseCodesignVerbose(v), {
      developerIdSigned: false,
      adHocSigned: false,
      hardenedRuntimeVerified: false
    });
  }
  const dev = sig.parseCodesignVerbose(
    'Authority=Developer ID Application: Example (TEAM)\nCodeDirectory v=20500 flags=0x10000(runtime) hashes=9'
  );
  assert.deepEqual(dev, { developerIdSigned: true, adHocSigned: false, hardenedRuntimeVerified: true });
  const adhoc = sig.parseCodesignVerbose('Signature=adhoc\nflags=0x2(adhoc)');
  assert.equal(adhoc.adHocSigned, true);
  assert.equal(adhoc.developerIdSigned, false);
  assert.equal(adhoc.hardenedRuntimeVerified, false);
  assert.equal(sig.parseCodesignVerbose('Authority=Apple Development: X').developerIdSigned, false);
});

test('pack signature: stapler validate needs exit 0 and the success phrase', () => {
  assert.equal(sig.parseStaplerValidate('The validate action worked!', 0), true);
  assert.equal(sig.parseStaplerValidate('The validate action worked!', '0'), true);
  assert.equal(sig.parseStaplerValidate('The validate action worked!', 1), false);
  assert.equal(sig.parseStaplerValidate('The validate action worked!', null), true);
  assert.equal(sig.parseStaplerValidate('does not have a ticket', 0), false);
  assert.equal(sig.parseStaplerValidate(null, 0), false);
  assert.equal(sig.parseStaplerValidate(undefined, undefined), false);
});

test('pack signature: notarytool output parsing handles missing fields', () => {
  assert.deepEqual(sig.parseNotarytoolWaitOutput(null, 0), { accepted: false, status: '', submissionId: '', okExit: true });
  const ok = sig.parseNotarytoolWaitOutput(
    'id: 12345678-1234-1234-1234-123456789ABC\nstatus: Accepted',
    0
  );
  assert.equal(ok.accepted, true);
  assert.equal(ok.submissionId, '12345678-1234-1234-1234-123456789ABC');
  const bad = sig.parseNotarytoolWaitOutput('id: not-a-uuid\nstatus: Invalid', 1);
  assert.equal(bad.accepted, false);
  assert.equal(bad.status, 'Invalid');
  assert.equal(bad.submissionId, '');
  assert.equal(bad.okExit, false);
  assert.equal(sig.hasDeveloperIdApplicationIdentity(null), false);
  assert.equal(sig.hasDeveloperIdApplicationIdentity('Developer ID Installer: X'), false);
});

test('pack signature: exec path bundle extraction edge cases', () => {
  assert.equal(sig.packagedAppBundleFromExecPath('/A/Foo.app/Contents/MacOS/Foo'), '/A/Foo.app');
  assert.equal(sig.packagedAppBundleFromExecPath('/A/Outer.app/Contents/X/Inner.app/Contents/MacOS/Inner'), '/A/Outer.app/Contents/X/Inner.app');
  assert.equal(sig.packagedAppBundleFromExecPath('/A/Foo.app'), '');
  assert.equal(sig.packagedAppBundleFromExecPath(null), '');
  assert.equal(sig.packagedAppBundleFromExecPath(undefined), '');
});

test('pack signature: missing release dirs and missing app return empty / unsigned', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pack-sig-'));
  try {
    assert.equal(sig.findReleaseDmg(path.join(dir, 'missing')), '');
    assert.equal(sig.findPackagedMacApp(dir), '');
    writeFileSync(path.join(dir, 'Samatia.dmg.blockmap'), '');
    assert.equal(sig.findReleaseDmg(dir), '');
    writeFileSync(path.join(dir, 'Samatia.dmg'), '');
    assert.equal(sig.findReleaseDmg(dir), path.join(dir, 'Samatia.dmg'));
    mkdirSync(path.join(dir, 'mac-arm64'));
    assert.equal(sig.findPackagedMacApp(dir), '');
    mkdirSync(path.join(dir, 'mac-arm64', 'Samatia.app'));
    assert.equal(sig.findPackagedMacApp(dir), path.join(dir, 'mac-arm64', 'Samatia.app'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  for (const p of [null, undefined, '', '/nonexistent-app-path-xyz.app']) {
    const r = sig.inspectPackagedAppSignature(p);
    assert.equal(r.notarized, false);
    assert.equal(r.developerIdSigned, false);
    assert.equal(r.detail, 'no packaged app');
  }
  assert.deepEqual(sig.stapleArtifactsWithXcrun([]), []);
  assert.deepEqual(sig.stapleArtifactsWithXcrun([null, '', undefined]), []);
});

// ---------------------------------------------------------------- product keyboard shortcuts

function keyEvent(o = {}) {
  return {
    code: '',
    key: '',
    target: { tagName: 'BODY', isContentEditable: false, closest: () => null },
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    defaultPrevented: false,
    prevented: 0,
    preventDefault() {
      this.prevented += 1;
    },
    ...o
  };
}

function withFakeDocument(fn) {
  const prev = globalThis.document;
  const listeners = [];
  globalThis.document = {
    addEventListener(_t, f) {
      listeners.push(f);
    },
    removeEventListener(_t, f) {
      const i = listeners.indexOf(f);
      if (i >= 0) listeners.splice(i, 1);
    }
  };
  const fire = (o) => {
    const e = keyEvent(o);
    for (const f of [...listeners]) f(e);
    return e;
  };
  try {
    return fn({ listeners, fire });
  } finally {
    if (prev === undefined) delete globalThis.document;
    else globalThis.document = prev;
  }
}

test('shortcuts: editable targets include SELECT and contenteditable ancestors; junk targets are safe', () => {
  assert.equal(keys.isEditableKeyboardTarget({ tagName: 'select' }), true);
  assert.equal(keys.isEditableKeyboardTarget({ tagName: 'DIV', closest: (sel) => (sel === '[contenteditable="true"]' ? {} : null) }), true);
  assert.equal(keys.isEditableKeyboardTarget({ tagName: 'DIV', closest: () => null }), false);
  for (const t of [null, undefined, 'INPUT', 5]) assert.equal(keys.isEditableKeyboardTarget(t), false);
});

test('shortcuts: confide accelerator requires meta/ctrl, rejects alt/shift, is case-insensitive', () => {
  assert.equal(keys.isConfideKeyboardShortcut(keyEvent({ key: 'E', metaKey: true })), true);
  assert.equal(keys.isConfideKeyboardShortcut(keyEvent({ key: 'e', ctrlKey: true })), true);
  assert.equal(Boolean(keys.isConfideKeyboardShortcut(keyEvent({ key: 'e' }))), false);
  assert.equal(keys.isConfideKeyboardShortcut(keyEvent({ key: 'e', metaKey: true, altKey: true })), false);
  assert.equal(keys.isConfideKeyboardShortcut(keyEvent({ key: 'e', ctrlKey: true, shiftKey: true })), false);
  assert.equal(keys.isConfideKeyboardShortcut(keyEvent({ metaKey: true })), false);
  assert.equal(Boolean(keys.isConfideKeyboardShortcut(keyEvent({ key: 'e', metaKey: true }), { key: undefined })), false);
});

test('shortcuts: malformed gates / events resolve to null; typing targets suppress actions', () => {
  assert.equal(keys.resolveProductKeyboardAction(null, keyEvent({ code: 'Space' })), null);
  assert.equal(keys.resolveProductKeyboardAction({ spaceIdleAllowed: true }, null), null);
  assert.equal(keys.resolveProductKeyboardAction('x', keyEvent({ code: 'Space' })), null);
  assert.equal(keys.resolveProductKeyboardAction({}, keyEvent({ code: 'Space' })), null);
  assert.equal(
    keys.resolveProductKeyboardAction({ confideAllowed: true }, keyEvent({ key: 'e', metaKey: true, target: { tagName: 'INPUT' } })),
    null
  );
  assert.equal(keys.resolveProductKeyboardAction({ spaceIdleAllowed: true }, keyEvent({ code: 'Space' })), 'space-idle');
  assert.equal(keys.isProductSpaceKey(keyEvent({ key: ' ' })), true);
  assert.equal(keys.isProductSpaceKey(keyEvent({ key: 'Spacebar' })), false);
});

test('shortcuts: bind is a no-op without document or options; unbind is idempotent', () => {
  assert.equal(typeof keys.bindProductKeyboardShortcuts(null), 'function');
  keys.bindProductKeyboardShortcuts(null)();
  withFakeDocument(({ listeners }) => {
    const unbind = keys.bindProductKeyboardShortcuts({ getGates: () => ({ spaceIdleAllowed: true }) });
    assert.equal(listeners.length, 1);
    unbind();
    unbind();
    assert.equal(listeners.length, 0);
  });
});

test('shortcuts: debounce swallows rapid Space, ignores repeats and defaultPrevented events', () => {
  withFakeDocument(({ fire }) => {
    let idle = 0;
    let t = 0;
    const unbind = keys.bindProductKeyboardShortcuts({
      getGates: () => ({ spaceIdleAllowed: true }),
      onSpaceIdle: () => {
        idle += 1;
      },
      now: () => t
    });
    const e1 = fire({ code: 'Space' });
    assert.equal(e1.prevented, 1);
    t = 100;
    fire({ code: 'Space' });
    assert.equal(idle, 1);
    t = 600;
    fire({ code: 'Space', repeat: true });
    fire({ code: 'Space', defaultPrevented: true });
    assert.equal(idle, 1);
    fire({ code: 'Space' });
    assert.equal(idle, 2);
    unbind();
    fire({ code: 'Space' });
    assert.equal(idle, 2);
  });
});

test('shortcuts: non-finite clock disables debounce rather than dropping Space; confide is not debounced', () => {
  withFakeDocument(({ fire }) => {
    let idle = 0;
    let conf = 0;
    const unbind = keys.bindProductKeyboardShortcuts({
      getGates: () => ({ spaceIdleAllowed: true, confideAllowed: true }),
      onSpaceIdle: () => {
        idle += 1;
      },
      onConfideShortcut: () => {
        conf += 1;
      },
      now: () => NaN
    });
    fire({ code: 'Space' });
    fire({ code: 'Space' });
    assert.equal(idle, 2);
    fire({ key: 'e', metaKey: true });
    fire({ key: 'e', ctrlKey: true });
    assert.equal(conf, 2);
    unbind();
  });
});

test('shortcuts: optional callbacks may be absent and gates are re-read on each key', () => {
  withFakeDocument(({ fire }) => {
    let gates = { spaceIdleAllowed: false };
    const unbind = keys.bindProductKeyboardShortcuts({ getGates: () => gates, now: () => 10_000 });
    fire({ code: 'Space' });
    gates = { spaceFocusToggleAllowed: true };
    fire({ code: 'Space' });
    fire({ key: 'e', metaKey: true });
    const noGates = keys.bindProductKeyboardShortcuts({});
    fire({ code: 'Space' });
    noGates();
    unbind();
  });
});
