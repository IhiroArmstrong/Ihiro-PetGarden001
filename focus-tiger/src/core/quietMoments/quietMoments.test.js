/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ReminderQuotaManager } from '../ReminderQuotaManager.js';
import { parsePracticeDeepLink } from '../practiceDeepLinkParse.js';
import {
  YIN_SPEAKS_WITH_YOU_STORAGE_KEY
} from '../yinSpeaksWithYouPreference.js';
import {
  hasJapaneseScript,
  listJaEqualToEn
} from '../../locales/jaCopyGuards.js';
import { validateLocaleSlice } from '../../locales/mergeLocaleSlices.js';
import * as q from './index.js';

// Monday 28 December 2026 through Sunday 3 January 2027, in local time.
/** @param {number} dayOffset @param {number} hour @param {number} [minute] */
const at = (dayOffset, hour, minute = 0) => new Date(2026, 11, 28 + dayOffset, hour, minute, 0);
const plus = (/** @type {Date} */ date, /** @type {number} */ seconds) =>
  new Date(date.getTime() + seconds * 1000);

function memoryBacking() {
  /** @type {Map<string, string>} */
  const map = new Map();
  let writes = 0;
  return {
    map,
    get writes() { return writes; },
    getItem(/** @type {string} */ key) { return map.get(key) ?? null; },
    setItem(/** @type {string} */ key, /** @type {string} */ value) {
      writes += 1;
      map.set(key, String(value));
    },
    removeItem(/** @type {string} */ key) { map.delete(key); },
    clear() { map.clear(); },
    key(/** @type {number} */ index) { return [...map.keys()][index] ?? null; },
    get length() { return map.size; }
  };
}

function assertGentle(/** @type {any} */ payload) {
  assert.ok(payload);
  assert.ok(['gentle_banner', 'tray_subtle'].includes(payload.deliveryMode));
  assert.equal(payload.forceFocusMainWindow, false);
  assert.equal(payload.requiresCalendarPermission, false);
  assert.equal(payload.monitorsAppContent, false);
  assert.equal(payload.playSound, false);
  assert.equal(payload.dismissible, true);
  assert.equal(payload.isPrivate, true);
  assert.ok(Object.isFrozen(payload));
}

test('catalog contains six immutable natural transitions', () => {
  assert.deepEqual(q.QUIET_MOMENT_IDS, [
    'beforeWork', 'afterMeeting', 'afterLongStretch', 'afterWork', 'weekendMorning', 'beforeSleep'
  ]);
  assert.ok(Object.isFrozen(q.QUIET_MOMENTS_CATALOG));
  for (const id of q.QUIET_MOMENT_IDS) assertGentle(q.getQuietMoment(id));
  assert.equal(q.getQuietMoment('__proto__'), null);
  assert.equal(q.QUIET_MOMENTS_CATALOG.beforeWork.days, 'weekdays');
  assert.equal(q.QUIET_MOMENTS_CATALOG.afterWork.days, 'weekdays');
  assert.equal(q.QUIET_MOMENTS_CATALOG.weekendMorning.days, 'weekends');
  assert.equal(q.QUIET_MOMENTS_CATALOG.beforeSleep.days, 'everyday');
});

const scheduled = [
  ['beforeWork', 0, 8, 45],
  ['afterWork', 0, 18, 15],
  ['weekendMorning', 5, 9, 30],
  ['beforeSleep', 6, 22, 15]
];

for (const [id, day, hour, minute] of scheduled) {
  test(`${id} triggers in its default local window`, () => {
    const s = q.createQuietMomentsScheduler();
    const result = s.evaluate({ now: at(Number(day), Number(hour), Number(minute)) });
    assert.equal(result.trigger?.momentId, id);
    assert.equal(result.reason, 'triggered');
    assertGentle(result.trigger);
  });
}

test('afterMeeting responds only to an explicit meeting-ended event', () => {
  const s = q.createQuietMomentsScheduler();
  assert.equal(s.evaluate({ now: at(0, 12) }).trigger, null);
  const result = s.notifyMeetingEnded({ now: at(0, 12) });
  assert.equal(result.trigger.momentId, 'afterMeeting');
  assertGentle(result.trigger);
  assert.equal(result.trigger.deepLinkUrl, 'samatia://practice?start=grounding');
  assert.deepEqual(parsePracticeDeepLink(result.trigger.deepLinkUrl), { start: 'grounding' });
  assert.equal(result.trigger.shortcuts.url, 'samatia://practice?start=grounding');
  assert.equal(result.trigger.shortcuts.requiresCalendarPermission, false);
});

test('weekday and weekend rules cover every day of the week', () => {
  for (let day = 0; day < 7; day += 1) {
    const weekend = day >= 5;
    assert.equal(q.matchesQuietMomentDay(at(day, 12), 'weekdays'), !weekend);
    assert.equal(q.matchesQuietMomentDay(at(day, 12), 'weekends'), weekend);
    assert.equal(q.matchesQuietMomentDay(at(day, 12), 'weekend'), weekend);
    assert.equal(q.matchesQuietMomentDay(at(day, 12), 'everyday'), true);

    const morning = q.createQuietMomentsScheduler().evaluate({ now: at(day, 8, 45) });
    assert.equal(morning.trigger?.momentId ?? null, weekend ? null : 'beforeWork');
    const saturdayStyle = q.createQuietMomentsScheduler().evaluate({ now: at(day, 10) });
    assert.equal(saturdayStyle.trigger?.momentId ?? null, weekend ? 'weekendMorning' : null);
  }
});

test('custom HH:MM and windows respect inclusive starts and exclusive ends', () => {
  const s = q.createQuietMomentsScheduler();
  s.updateMoment('beforeWork', { time: '07:15', days: 'weekends' });
  assert.equal(s.getState().moments.beforeWork.endTime, '08:15');
  const evalMorning = (/** @type {Date} */ now) => s.preview({ now, momentId: 'beforeWork' });
  assert.equal(evalMorning(at(0, 7, 15)).reason, 'not_due');
  assert.equal(evalMorning(at(5, 7, 14)).reason, 'not_due');
  assert.equal(evalMorning(at(5, 7, 15)).trigger.momentId, 'beforeWork');
  assert.equal(evalMorning(at(5, 8, 15)).reason, 'not_due');

  s.updateMoment('beforeWork', {
    window: { start: '13:00', end: '13:20' },
    days: 'everyday',
    deliveryMode: 'tray_subtle'
  });
  const r = s.evaluate({ now: at(1, 13, 19), momentId: 'beforeWork' });
  assert.equal(r.trigger.deliveryMode, 'tray_subtle');
});

test('overnight windows use the day on which the window started', () => {
  const s = q.createQuietMomentsScheduler();
  s.updateMoment('beforeSleep', { window: { start: '23:30', end: '00:30' }, days: 'weekdays' });
  // Friday late evening into Saturday early morning.
  assert.equal(
    s.preview({ now: at(5, 0, 10), momentId: 'beforeSleep' }).trigger.momentId,
    'beforeSleep'
  );
  assert.equal(s.evaluate({ now: at(4, 23, 40), momentId: 'beforeSleep' }).trigger.momentId, 'beforeSleep');
  assert.equal(s.evaluate({ now: at(5, 0, 10), momentId: 'beforeSleep' }).reason, 'already_triggered');
  // Saturday night belongs to the weekend.
  assert.equal(s.evaluate({ now: at(5, 23, 40), momentId: 'beforeSleep' }).reason, 'not_due');
});

test('invalid preference updates are rejected without changing state', () => {
  const store = q.createQuietMomentsStore();
  const initial = store.getState();
  for (const patch of [
    { time: '24:00' },
    { time: '8:30' },
    { time: '12:60' },
    { window: { start: '10:00', end: '10:00' } },
    { days: 'monday' },
    { enabled: 'yes' },
    { cooldownMinutes: -1 },
    { deliveryMode: 'popup' },
    { forceFocusMainWindow: true }
  ]) {
    assert.throws(() => store.updateMoment('beforeWork', patch));
  }
  assert.throws(() => store.updateMoment('unknown', { enabled: true }));
  assert.deepEqual(store.getState(), initial);
});

test('global and individual disable switches suppress moments', () => {
  const s = q.createQuietMomentsScheduler();
  s.store.setMomentEnabled('beforeWork', false);
  assert.equal(s.evaluate({ now: at(0, 8, 45), momentId: 'beforeWork' }).reason, 'disabled');
  s.store.setMomentEnabled('beforeWork', true);
  s.store.setEnabled(false);
  assert.equal(s.evaluate({ now: at(0, 8, 45) }).reason, 'disabled');
  s.store.setEnabled(true);
  assert.equal(s.evaluate({ now: at(0, 8, 45) }).trigger.momentId, 'beforeWork');
});

test('daily deduplication survives reload and permits the next local day', () => {
  const storage = q.createMemoryQuietMomentsStorage();
  const first = q.createQuietMomentsScheduler({ storage });
  assert.equal(first.evaluate({ now: at(0, 8, 30) }).trigger.momentId, 'beforeWork');
  const second = q.createQuietMomentsScheduler({ storage });
  assert.equal(second.evaluate({ now: at(0, 9), momentId: 'beforeWork' }).reason, 'already_triggered');
  second.updateMoment('beforeWork', { time: '14:00' });
  assert.equal(second.evaluate({ now: at(0, 14), momentId: 'beforeWork' }).reason, 'already_triggered');
  assert.equal(second.evaluate({ now: at(1, 14), momentId: 'beforeWork' }).trigger.momentId, 'beforeWork');
});

test('window and cooldown deduplication modes limit repeated delivery', () => {
  const s = q.createQuietMomentsScheduler();
  s.updateMoment('beforeWork', { dedup: 'window', cooldownMinutes: 30 });
  assert.equal(s.evaluate({ now: at(0, 8, 30), momentId: 'beforeWork' }).trigger.momentId, 'beforeWork');
  assert.equal(s.evaluate({ now: at(0, 9), momentId: 'beforeWork' }).reason, 'already_triggered');
  s.updateMoment('beforeWork', { window: { start: '08:50', end: '10:00' } });
  assert.equal(s.evaluate({ now: at(0, 8, 55), momentId: 'beforeWork' }).reason, 'cooldown');
  assert.equal(s.evaluate({ now: at(0, 9, 0), momentId: 'beforeWork' }).trigger.momentId, 'beforeWork');

  s.updateMoment('afterMeeting', { dedup: 'cooldown', cooldownMinutes: 20 });
  assert.equal(s.notifyMeetingEnded({ now: at(0, 12) }).trigger.momentId, 'afterMeeting');
  assert.equal(s.notifyMeetingEnded({ now: at(0, 12, 19) }).reason, 'cooldown');
  assert.equal(s.notifyMeetingEnded({ now: at(0, 12, 20) }).trigger.momentId, 'afterMeeting');
});

test('overlapping moments emit only one gentle trigger per evaluation', () => {
  const s = q.createQuietMomentsScheduler();
  s.updateMoment('afterWork', { time: '09:00' });
  const first = s.evaluate({ now: at(0, 9, 0) });
  assert.equal(first.triggers.length, 1);
  assert.equal(first.trigger.momentId, 'beforeWork');
  assert.deepEqual(first.suppressed.find((/** @type {any} */ x) => x.momentId === 'afterWork'), {
    momentId: 'afterWork', reason: 'deferred'
  });
  assert.equal(s.evaluate({ now: at(0, 9, 1) }).trigger.momentId, 'afterWork');
});

test('preview does not record delivery or activity', () => {
  const s = q.createQuietMomentsScheduler();
  const initial = s.getState();
  assert.equal(s.preview({ now: at(0, 8, 30), idleSeconds: 0 }).trigger.momentId, 'beforeWork');
  assert.deepEqual(s.getState(), initial);
  assert.equal(s.evaluate({ now: at(0, 8, 30) }).trigger.momentId, 'beforeWork');
});

test('shared reminder quota allows remaining slots without consuming them', () => {
  const backing = memoryBacking();
  const now = at(0, 8, 30);
  const manager = new ReminderQuotaManager({
    storage: /** @type {any} */ (backing), dailyLimit: 2, now: () => now
  });
  const s = q.createQuietMomentsScheduler({ quotaManager: manager });
  assert.equal(s.evaluate({ now }).trigger.momentId, 'beforeWork');
  assert.equal(manager.getRemaining(), 2);
  assert.equal(backing.writes, 0);
  assert.equal(manager.tryConsume(), true);
  assert.deepEqual(q.checkQuietMomentsQuota(manager), { allowed: true, reason: null, remaining: 1 });
});

test('exhausted shared quota suppresses until the next day without writing', () => {
  const backing = memoryBacking();
  let now = at(0, 8, 30);
  const manager = new ReminderQuotaManager({
    storage: /** @type {any} */ (backing), dailyLimit: 1, now: () => now
  });
  assert.equal(manager.tryConsume(), true);
  const s = q.createQuietMomentsScheduler({ quotaManager: manager });
  const writes = backing.writes;
  const blocked = s.evaluate({ now, momentId: 'beforeWork' });
  assert.equal(blocked.trigger, null);
  assert.equal(blocked.reason, 'quota_exhausted');
  assert.deepEqual(s.getState().history, {});

  now = at(1, 8, 30);
  assert.equal(s.evaluate({ now, momentId: 'beforeWork' }).trigger.momentId, 'beforeWork');
  assert.equal(backing.writes, writes);
  assert.equal(manager._memoryState.dateKey, '2026-12-28');
  assert.equal(manager._memoryState.count, 1);
});

test('quota probes and quota read failures are handled conservatively', () => {
  const now = at(0, 8, 30);
  const check = (/** @type {any} */ quotaProbe) =>
    q.createQuietMomentsScheduler({ quotaProbe }).evaluate({ now, momentId: 'beforeWork' });
  assert.equal(check(() => true).trigger.momentId, 'beforeWork');
  assert.equal(check({ getRemaining: () => 0 }).reason, 'quota_exhausted');
  assert.equal(check(() => ({ allowed: false, reason: 'quota_blocked' })).reason, 'quota_blocked');
  assert.equal(check(() => ({ allowed: false, reason: 'dnd' })).reason, 'dnd');
  assert.equal(check(() => { throw new Error('unavailable'); }).reason, 'quota_unavailable');

  const manager = new ReminderQuotaManager({ storage: null, dailyLimit: 0, now: () => now });
  assert.equal(q.checkQuietMomentsQuota(manager).reason, 'quota_exhausted');
});

test('DND and overnight quiet hours suppress delivery without losing the moment', () => {
  let dnd = true;
  const s = q.createQuietMomentsScheduler({ getDndState: () => dnd });
  assert.equal(s.evaluate({ now: at(0, 8, 30), momentId: 'beforeWork' }).reason, 'dnd');
  assert.deepEqual(s.getState().history, {});
  dnd = false;
  assert.equal(
    s.evaluate({ now: at(0, 8, 31), momentId: 'beforeWork', isDndActive: true }).reason,
    'dnd'
  );
  assert.equal(
    s.evaluate({
      now: at(0, 8, 32), momentId: 'beforeWork', quietHours: { start: '08:00', end: '09:00' }
    }).reason,
    'dnd'
  );
  s.store.setQuietHours({ start: '21:30', end: '08:40' });
  assert.equal(s.evaluate({ now: at(0, 22), momentId: 'beforeSleep' }).reason, 'dnd');
  assert.equal(s.evaluate({ now: at(0, 8, 39), momentId: 'beforeWork' }).reason, 'dnd');
  assert.equal(s.evaluate({ now: at(0, 8, 40), momentId: 'beforeWork' }).trigger.momentId, 'beforeWork');
  s.store.setQuietHours(null);
  assert.equal(s.evaluate({ now: at(0, 22), momentId: 'beforeSleep' }).trigger.momentId, 'beforeSleep');
});

test('T139 global mute suppresses delivery and remains read-only', () => {
  const backing = memoryBacking();
  backing.setItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY, JSON.stringify({ enabled: true, officeGlobalMute: true }));
  const writes = backing.writes;
  const s = q.createQuietMomentsScheduler({
    getGlobalMute: () => q.readQuietMomentsGlobalMute(/** @type {any} */ (backing))
  });
  assert.equal(s.evaluate({ now: at(0, 8, 30), momentId: 'beforeWork' }).reason, 'global_mute');
  assert.deepEqual(s.getState().history, {});
  assert.equal(backing.writes, writes);

  backing.setItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY, JSON.stringify({ enabled: true, officeGlobalMute: false }));
  assert.equal(
    s.evaluate({ now: at(0, 8, 31), momentId: 'beforeWork', isGlobalMuted: true }).reason,
    'global_mute'
  );
  assert.equal(
    s.evaluate({ now: at(0, 8, 31), momentId: 'beforeWork', officeGlobalMute: true }).reason,
    'global_mute'
  );
  assert.equal(s.evaluate({ now: at(0, 8, 32), momentId: 'beforeWork' }).trigger.momentId, 'beforeWork');

  const failing = q.createQuietMomentsScheduler({
    getGlobalMute: () => { throw new Error('unknown mute state'); }
  });
  assert.equal(failing.evaluate({ now: at(0, 8, 30) }).reason, 'global_mute');
});

for (const threshold of [60, 90]) {
  test(`afterLongStretch triggers at ${threshold} minutes and rearms after idle reset`, () => {
    const s = q.createQuietMomentsScheduler();
    s.store.setLongStretchThreshold(threshold);
    const start = at(0, 12);
    const tick = (/** @type {number} */ seconds, idleSeconds = 0) =>
      s.evaluate({ now: plus(start, seconds), idleSeconds, momentId: 'afterLongStretch' });

    tick(0);
    tick(1000, 299);
    const before = tick(threshold * 60 - 1);
    assert.equal(before.reason, 'not_due');
    assert.equal(s.getState().activity.activeSeconds, threshold * 60 - 1);
    const due = tick(threshold * 60);
    assert.equal(due.trigger.momentId, 'afterLongStretch');
    assert.equal(due.trigger.thresholdMinutes, threshold);
    assertGentle(due.trigger);
    assert.equal(tick(threshold * 60 + 10).reason, 'already_triggered');

    const reset = tick(threshold * 60 + 310, 300);
    assert.equal(reset.reason, 'not_due');
    assert.equal(s.getState().activity.activeSeconds, 0);
    assert.equal(s.getState().activity.notified, false);
    const again = tick(threshold * 60 + 310 + threshold * 60);
    assert.equal(again.trigger.momentId, 'afterLongStretch');
  });
}

test('idle threshold is strict and short idle periods preserve continuity', () => {
  const s = q.createQuietMomentsScheduler();
  const start = at(0, 12);
  assert.equal(s.getState().longStretchThresholdMinutes, 60);
  s.sampleActivity({ now: start, idleSeconds: 0 });
  assert.equal(s.sampleActivity({ now: plus(start, 299), idleSeconds: 299 }).activeSeconds, 299);
  assert.equal(s.sampleActivity({ now: plus(start, 300), idleSeconds: 300 }).activeSeconds, 0);
  assert.equal(s.sampleActivity({ now: plus(start, 360), idleSeconds: 0 }).activeSeconds, 60);
  assert.equal(s.sampleActivity({ now: plus(start, 1000), idleSeconds: 640 }).activeSeconds, 0);
  assert.equal(s.sampleActivity({ now: plus(start, 900), idleSeconds: 0 }).activeSeconds, 0);
  assert.throws(() => s.sampleActivity({ now: start, idleSeconds: -1 }));
  assert.equal(
    s.evaluate({ now: plus(start, 1000), idleSeconds: NaN, momentId: 'afterLongStretch' }).reason,
    'invalid_idle_seconds'
  );
  for (const value of [0, 30, 45, 61, 120, '60', '90', null, undefined, NaN]) {
    assert.throws(() => s.store.setLongStretchThreshold(/** @type {any} */ (value)), RangeError);
  }
  s.sampleActivity({ now: plus(start, 960), idleSeconds: 0 });
  s.resetActivity();
  assert.deepEqual(s.getState().activity, { activeSeconds: 0, lastSampleAt: null, notified: false });
});

test('suppressed long-stretch reminder remains available until the user rests', () => {
  const s = q.createQuietMomentsScheduler();
  const start = at(0, 12);
  s.sampleActivity({ now: start, idleSeconds: 0 });
  const end = plus(start, 3600);
  assert.equal(
    s.evaluate({ now: end, idleSeconds: 0, momentId: 'afterLongStretch', isDndActive: true }).reason,
    'dnd'
  );
  assert.equal(
    s.evaluate({ now: end, idleSeconds: 0, momentId: 'afterLongStretch' }).trigger.momentId,
    'afterLongStretch'
  );
});

const locales = JSON.parse(
  readFileSync(new URL('../../locales/slices/quiet-moments.json', import.meta.url), 'utf8')
);

test('afterMeeting ICS bridge exports localized grounding links for every day rule', () => {
  const bridge = q.AFTER_MEETING_ICS_BRIDGE;
  assert.equal(bridge.durationMinutes, 3);
  assert.equal(bridge.duration, 'PT3M');
  assert.equal(bridge.titleKey, bridge.summaryKey);
  assert.equal(bridge.deepLinkUrl, 'samatia://practice?start=grounding');

  for (const locale of ['en', 'ja', 'zh']) {
    const translate = (/** @type {string} */ key) => locales[locale][key];
    const options = q.buildAfterMeetingIcsOptions({ translate, time: '15:00', now: at(0, 12) });
    assert.deepEqual(options.preference, { hour: 15, minute: 0 });
    assert.equal(options.eventUrl, bridge.deepLinkUrl);
    const ics = q.buildAfterMeetingIcs({ translate, time: '15:00', now: at(0, 12) })
      .replace(/\r\n /g, '');
    assert.match(ics, /BEGIN:VCALENDAR\r\n/);
    assert.match(ics, /DTSTART:20261228T150000/);
    assert.match(ics, /DTEND:20261228T150300/);
    assert.match(ics, /URL:samatia:\/\/practice\?start=grounding/);
    assert.ok(ics.includes(locales[locale][bridge.titleKey]));
    assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR/);
    assert.doesNotMatch(ics, /BEGIN:VALARM/);
  }
  const translate = (/** @type {string} */ key) => locales.en[key];
  assert.match(q.buildAfterMeetingIcs({ translate, days: 'weekends' }), /RRULE:FREQ=WEEKLY;BYDAY=SA,SU/);
  assert.match(q.buildAfterMeetingIcs({ translate, days: 'everyday' }), /RRULE:FREQ=DAILY/);
  const injected = q.buildAfterMeetingIcs({
    translate: (key) => key === bridge.titleKey ? 'Pause\r\nBEGIN:VALARM' : translate(key)
  });
  assert.doesNotMatch(injected, /\r\nBEGIN:VALARM/);
});

test('storage adapters persist copies and support clearing with or without clear()', () => {
  /** @type {any} */
  let saved = null;
  const adapter = {
    read: () => saved,
    write: (/** @type {any} */ state) => { saved = JSON.stringify(state); }
  };
  const store = q.createQuietMomentsStore(adapter);
  assert.equal(store.updateMoment('afterWork', { enabled: false }).persisted, true);
  store.setLongStretchThreshold(90);
  const restored = q.createQuietMomentsStore(adapter);
  assert.equal(restored.getState().moments.afterWork.enabled, false);
  assert.equal(restored.getState().longStretchThresholdMinutes, 90);
  const copy = restored.getState();
  copy.moments.afterWork.enabled = true;
  assert.equal(restored.getState().moments.afterWork.enabled, false);

  assert.equal(restored.clear().persisted, true);
  assert.deepEqual(restored.getState(), q.createDefaultQuietMomentsState());

  const a = q.createQuietMomentsStore();
  const b = q.createQuietMomentsStore();
  a.setEnabled(false);
  assert.equal(b.getState().enabled, true);
  a.clear();
  assert.equal(a.getState().enabled, true);
  assert.throws(() => q.createQuietMomentsStore(/** @type {any} */ ({})), TypeError);
});

test('corrupt storage and adapter failures fall back safely', () => {
  let raw = '{broken';
  const corrupt = q.createQuietMomentsStore({
    read: () => raw,
    write: (state) => { raw = JSON.stringify(state); }
  });
  assert.deepEqual(corrupt.getState(), q.createDefaultQuietMomentsState());
  assert.equal(corrupt.getStatus().lastError, 'storage_corrupt');

  raw = JSON.stringify({
    version: 1,
    moments: {
      beforeWork: { enabled: false, time: 'bad', endTime: '10:00' },
      unknown: { enabled: true }
    },
    longStretchThresholdMinutes: 45,
    history: { beforeWork: { lastTriggeredAt: 'bad' } }
  });
  const partial = corrupt.getState();
  assert.equal(partial.moments.beforeWork.enabled, false);
  assert.equal(partial.moments.beforeWork.time, '08:30');
  assert.equal(partial.longStretchThresholdMinutes, 60);
  assert.equal(Object.hasOwn(partial.moments, 'unknown'), false);
  assert.deepEqual(partial.history, {});
  assert.equal(q.normalizeQuietMomentsState({ version: 99 }), null);

  let failRead = true;
  let failWrite = true;
  /** @type {any} */
  let saved = null;
  const scheduler = q.createQuietMomentsScheduler({
    storage: {
      read() {
        if (failRead) throw new Error('read failed');
        return saved;
      },
      write(state) {
        if (failWrite) throw new Error('write failed');
        saved = state;
      },
      clear() { throw new Error('clear failed'); }
    }
  });
  const first = scheduler.evaluate({ now: at(0, 8, 30) });
  assert.equal(first.trigger.momentId, 'beforeWork');
  assert.equal(first.persisted, false);
  failRead = false;
  assert.equal(
    scheduler.evaluate({ now: at(0, 8, 31), momentId: 'beforeWork' }).reason,
    'already_triggered'
  );
  failWrite = false;
  assert.equal(scheduler.store.setLongStretchThreshold(90).persisted, true);
  assert.ok(saved.history.beforeWork);

  failRead = true;
  assert.equal(scheduler.getState().longStretchThresholdMinutes, 90);
  assert.equal(scheduler.store.getStatus().lastError, 'storage_read_failed');
  assert.equal(scheduler.store.clear().persisted, false);
  assert.deepEqual(scheduler.getState(), q.createDefaultQuietMomentsState());
});

test('EN, JA and ZH slice contains every referenced key and calm secular copy', () => {
  assert.deepEqual(validateLocaleSlice('quiet-moments.json', locales).errors, []);
  const keys = Object.keys(locales.en).sort();
  /** @type {Set<string>} */
  const referenced = new Set();
  /** @param {any} value */
  const visit = (value) => {
    if (typeof value === 'string' && value.startsWith('QUIET_MOMENTS_')) referenced.add(value);
    else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit(q.QUIET_MOMENTS_CATALOG);
  assert.ok(referenced.size >= 18);
  for (const key of referenced) assert.ok(keys.includes(key), key);

  for (const locale of ['en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(locales[locale]).sort(), keys);
    for (const key of keys) {
      assert.equal(typeof locales[locale][key], 'string');
      assert.ok(locales[locale][key].trim().length > 0);
    }
    assert.ok(locales[locale].QUIET_MOMENTS_SHORTCUTS_TIP.includes(q.GROUNDING_DEEP_LINK));
    assert.ok(locales[locale].QUIET_MOMENTS_ICS_DESCRIPTION.includes(q.GROUNDING_DEEP_LINK));
  }
  assert.equal(locales.en.QUIET_MOMENTS_TITLE, 'Your Quiet Moments');
  assert.equal(locales.en.QUIET_MOMENTS_THRESHOLD_60, '60 min');
  assert.equal(locales.en.QUIET_MOMENTS_THRESHOLD_90, '90 min');
  assert.deepEqual(listJaEqualToEn(locales.en, locales.ja), []);
  for (const value of Object.values(locales.ja)) assert.ok(hasJapaneseScript(/** @type {string} */ (value)));
  for (const value of Object.values(locales.zh)) assert.match(/** @type {string} */ (value), /[\u4e00-\u9fff]/);
  for (const value of /** @type {string[]} */ (Object.values(locales.en))) {
    assert.doesNotMatch(value, /\b(god|gods|pray|prayer|blessed|blessing|church|soul|spiritual|divine|sacred|amen|zen|chakra|streak|streaks|shame|guilty)\b/i);
  }
});

test('core module does not access browser storage, permissions, timers or windows', () => {
  const directory = new URL('./', import.meta.url);
  for (const name of readdirSync(directory)) {
    if (!name.endsWith('.js') || name.endsWith('.test.js')) continue;
    const source = readFileSync(new URL(name, directory), 'utf8');
    assert.doesNotMatch(source, /\b(localStorage|sessionStorage|setInterval|setTimeout)\b/, name);
    assert.doesNotMatch(source, /focus-tiger\.[a-z0-9-]+/, name);
  }
});
