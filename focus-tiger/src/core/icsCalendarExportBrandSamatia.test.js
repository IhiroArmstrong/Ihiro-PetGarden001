/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import { buildIcsReminderUid, buildReminderIcs } from './icsReminderExport.js';

const here = dirname(fileURLToPath(import.meta.url));
const reminderUiSource = readFileSync(
  join(here, '..', 'ui', 'ReminderPreferenceUI.js'),
  'utf8'
);
const icsSource = readFileSync(join(here, 'icsReminderExport.js'), 'utf8');

function buildSampleIcs() {
  return buildReminderIcs({
    preference: { hour: 9, minute: 0 },
    repeat: 'daily',
    includeAlarm: false,
    summary: 'Samatia · Sit',
    description: 'A sit reminder.',
    eventUrl: 'https://app.example/?product=1&start=sit&min=5',
    uid: buildIcsReminderUid('app.example', false),
    sequence: 1,
    now: new Date(2026, 0, 15, 8, 0, 0),
    durationMinutes: 5
  });
}

describe('calendar export brand is Samatia (T59 P2-1)', () => {
  it('downloads the reminder as samatia-sit.ics', () => {
    const filenames = [
      ...reminderUiSource.matchAll(/filename:\s*'([^']+\.ics)'/g)
    ].map((m) => m[1]);
    assert.deepEqual(filenames, ['samatia-sit.ics']);
    assert.doesNotMatch(reminderUiSource, /focus-tiger-sit\.ics/);
  });

  it('writes PRODID with Samatia Reminder and no Focus Tiger', () => {
    const ics = buildSampleIcs();
    const prodid = ics.split('\r\n').find((line) => line.startsWith('PRODID:'));
    assert.equal(prodid, 'PRODID:-//Twinsology//Samatia Reminder//EN');
    assert.doesNotMatch(prodid, /Focus Tiger/i);
    assert.doesNotMatch(icsSource, /Focus Tiger Reminder/);
  });

  it('keeps the stable UID prefix so re-exports still update the same calendar event', () => {
    assert.equal(
      buildIcsReminderUid('https://sit.example.com/path', false),
      'focus-tiger-reminder-sit-sit.example.com@local'
    );
    assert.equal(
      buildIcsReminderUid('anything', true),
      'focus-tiger-reminder-sit-app@local'
    );
    assert.match(
      buildSampleIcs(),
      /\r\nUID:focus-tiger-reminder-sit-app\.example@local\r\n/
    );
  });
});
