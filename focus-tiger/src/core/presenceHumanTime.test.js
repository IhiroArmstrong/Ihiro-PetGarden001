/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPresenceExactTime,
  formatPresenceMomentTime,
  presenceMomentDayBucket
} from './presenceHumanTime.js';

const LOOKUP = {
  PRESENCE_TIME_TODAY: 'Today · {time}',
  PRESENCE_TIME_YESTERDAY: 'Yesterday · {time}',
  PRESENCE_TIME_DATE: '{date} · {time}'
};

test('presenceMomentDayBucket classifies today and yesterday', () => {
  const ref = new Date('2026-09-13T12:00:00');
  assert.equal(
    presenceMomentDayBucket(new Date('2026-09-13T02:47:00'), ref),
    'today'
  );
  assert.equal(
    presenceMomentDayBucket(new Date('2026-09-12T22:00:00'), ref),
    'yesterday'
  );
  assert.equal(
    presenceMomentDayBucket(new Date('2026-09-10T08:00:00'), ref),
    'other'
  );
});

test('formatPresenceMomentTime uses Today · time for same calendar day', () => {
  const ref = new Date('2026-09-13T12:00:00');
  const label = formatPresenceMomentTime('2026-09-13T02:47:00', {
    t: (key) => LOOKUP[key],
    locale: 'en',
    reference: ref,
    timeOptions: { hour: 'numeric', minute: '2-digit', hour12: true }
  });
  assert.match(label, /^Today · /);
  assert.match(label, /47/);
});

test('English product locale date has no Chinese weekday marks', () => {
  // Far enough from reference to hit the {date} · {time} branch.
  const ref = new Date('2026-12-01T12:00:00');
  const label = formatPresenceMomentTime('2026-11-20T23:09:00', {
    t: (key) => LOOKUP[key],
    locale: 'en',
    reference: ref,
    timeOptions: { hour: 'numeric', minute: '2-digit', hour12: false }
  });
  assert.match(label, /Nov/);
  assert.doesNotMatch(label, /周|周五|星期|[年月]/);
});

test('Japanese product locale uses ja-JP weekday form, not Chinese 周五', () => {
  const ref = new Date('2026-12-01T12:00:00');
  const label = formatPresenceMomentTime('2026-11-20T23:09:00', {
    t: (key) => LOOKUP[key],
    locale: 'ja',
    reference: ref,
    timeOptions: { hour: 'numeric', minute: '2-digit', hour12: false }
  });
  assert.doesNotMatch(label, /周五|星期/);
  assert.match(label, /11|20|月|日/);
});

test('formatPresenceExactTime follows product locale, not OS', () => {
  const en = formatPresenceExactTime('2026-11-20T23:09:00', { locale: 'en' });
  const ja = formatPresenceExactTime('2026-11-20T23:09:00', { locale: 'ja' });
  assert.doesNotMatch(en, /周|周五|星期/);
  assert.doesNotMatch(ja, /周五|星期/);
  assert.match(en, /2026|11|20|09|23/);
  assert.match(ja, /2026|11|20|09|23/);
});
