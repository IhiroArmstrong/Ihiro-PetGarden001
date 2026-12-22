/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 6 — direct unit tests for
 * `inAppNotificationBodyFormat.js` (UJ-48 可选账号与消息：站内消息).
 *
 * The Messages panel (`InAppNotificationCenterUI`) and the toast path
 * (`inAppNotificationBoot`) both render rows through
 * `formatInAppNotificationBody(row)`, so placeholder interpolation and the
 * SYSTEM-MAINT verbatim-text branch decide what the user actually reads.
 */

import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  formatInAppNotificationBody,
  interpolateNotificationTemplate
} from './inAppNotificationBodyFormat.js';
import { getLocale, setLocale, t } from '../locales/i18n.js';

let originalLocale;

beforeEach(() => {
  originalLocale = getLocale();
  setLocale('en', { persist: false });
});

afterEach(() => {
  setLocale(originalLocale, { persist: false });
});

describe('interpolateNotificationTemplate', () => {
  it('replaces a single placeholder', () => {
    assert.equal(interpolateNotificationTemplate('Hello {name}!', { name: 'Yin' }), 'Hello Yin!');
  });

  it('replaces several distinct placeholders', () => {
    assert.equal(
      interpolateNotificationTemplate('{subject} — {preview}', {
        subject: 'Weekly note',
        preview: 'A quiet week'
      }),
      'Weekly note — A quiet week'
    );
  });

  it('replaces every occurrence of a repeated placeholder', () => {
    assert.equal(interpolateNotificationTemplate('{x}/{x}/{x}', { x: 'a' }), 'a/a/a');
  });

  it('leaves placeholders without a matching param untouched', () => {
    assert.equal(interpolateNotificationTemplate('{a} and {b}', { a: '1' }), '1 and {b}');
  });

  it('ignores params that do not appear in the template', () => {
    assert.equal(interpolateNotificationTemplate('plain', { unused: 'x' }), 'plain');
  });

  it('returns the template unchanged for an empty params object', () => {
    assert.equal(interpolateNotificationTemplate('Hi {name}', {}), 'Hi {name}');
  });

  it('replaces with an empty string value', () => {
    assert.equal(interpolateNotificationTemplate('[{v}]', { v: '' }), '[]');
  });

  it('treats regex / replacement metacharacters literally', () => {
    assert.equal(
      interpolateNotificationTemplate('{v}', { v: '$& $1 .* \\ (' }),
      '$& $1 .* \\ ('
    );
  });

  it('does not treat braces inside a value as a placeholder key of its own key', () => {
    assert.equal(interpolateNotificationTemplate('{v}', { v: '{v}' }), '{v}');
  });

  it('preserves unicode (CJK / emoji) values', () => {
    assert.equal(
      interpolateNotificationTemplate('到达「{stage}」🪷', { stage: '第七天' }),
      '到达「第七天」🪷'
    );
  });

  it('returns an empty template as empty', () => {
    assert.equal(interpolateNotificationTemplate('', { a: 'b' }), '');
  });

  it('does not mutate the params object', () => {
    const params = Object.freeze({ a: '1' });
    assert.equal(interpolateNotificationTemplate('{a}', params), '1');
  });
});

describe('formatInAppNotificationBody — localized template rows', () => {
  it('renders a static body key in English', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'LOTUS-BLOOM',
        bodyKey: 'IN_APP_NOTIF_BODY_LOTUS_BLOOM'
      }),
      t('IN_APP_NOTIF_BODY_LOTUS_BLOOM')
    );
  });

  it('interpolates bodyParams into the localized template', () => {
    const out = formatInAppNotificationBody({
      eventId: 'GROWTH-STAGE',
      bodyKey: 'IN_APP_NOTIF_BODY_GROWTH_STAGE',
      bodyParams: { stage: 'Day 7' }
    });
    assert.ok(out.includes('Day 7'), out);
    assert.ok(!out.includes('{stage}'), out);
  });

  it('renders the newsletter digest subject and preview', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'NEWSLETTER-DIGEST',
        bodyKey: 'IN_APP_NOTIF_BODY_NEWSLETTER_DIGEST',
        bodyParams: { subject: 'December', preview: 'Three quiet notes' }
      }),
      'December — Three quiet notes'
    );
  });

  it('treats missing bodyParams like an empty object (placeholder stays)', () => {
    const out = formatInAppNotificationBody({
      eventId: 'NEWSLETTER-DIGEST',
      bodyKey: 'IN_APP_NOTIF_BODY_NEWSLETTER_DIGEST'
    });
    assert.equal(out, '{subject} — {preview}');
  });

  it('treats null bodyParams like an empty object', () => {
    const out = formatInAppNotificationBody({
      eventId: 'NEWSLETTER-DIGEST',
      bodyKey: 'IN_APP_NOTIF_BODY_NEWSLETTER_DIGEST',
      bodyParams: null
    });
    assert.equal(out, '{subject} — {preview}');
  });

  it('stays on English when the draft zh locale is requested (zh not ready in v1.0.0)', () => {
    setLocale('zh', { persist: false });
    assert.equal(getLocale(), 'en');
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'NEWSLETTER-DIGEST',
        bodyKey: 'IN_APP_NOTIF_BODY_NEWSLETTER_DIGEST',
        bodyParams: { subject: 'December', preview: 'Three' }
      }),
      'December — Three'
    );
  });

  it('follows the active locale (ja)', () => {
    setLocale('ja', { persist: false });
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'NEWSLETTER-DIGEST',
        bodyKey: 'IN_APP_NOTIF_BODY_NEWSLETTER_DIGEST',
        bodyParams: { subject: '12月', preview: '三つ' }
      }),
      'お便り：12月（三つ）'
    );
  });

  it('falls back to the raw key for an unknown body key', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'UNKNOWN',
        bodyKey: 'IN_APP_NOTIF_BODY_DOES_NOT_EXIST_W6'
      }),
      'IN_APP_NOTIF_BODY_DOES_NOT_EXIST_W6'
    );
  });

  it('is deterministic across repeated calls', () => {
    const row = {
      eventId: 'GROWTH-STAGE',
      bodyKey: 'IN_APP_NOTIF_BODY_GROWTH_STAGE',
      bodyParams: { stage: 'Day 21' }
    };
    assert.equal(formatInAppNotificationBody(row), formatInAppNotificationBody(row));
  });
});

describe('formatInAppNotificationBody — SYSTEM-MAINT verbatim text', () => {
  it('shows the cloud-provided text verbatim', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { text: 'Scheduled quiet hour on Sunday.' }
      }),
      'Scheduled quiet hour on Sunday.'
    );
  });

  it('prefixes a trimmed subject with an em dash separator', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { subject: '  Maintenance  ', text: '  Back at 10:00.  ' }
      }),
      'Maintenance — Back at 10:00.'
    );
  });

  it('omits the prefix when the subject is blank', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { subject: '   ', text: 'Note' }
      }),
      'Note'
    );
  });

  it('omits the prefix when the subject is not a string', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { subject: 42, text: 'Note' }
      }),
      'Note'
    );
  });

  it('does not interpolate placeholders inside cloud text', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { text: 'Literal {text}', subject: '{subject}' }
      }),
      '{subject} — Literal {text}'
    );
  });

  it('keeps verbatim text locale-independent', () => {
    setLocale('ja', { persist: false });
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { text: 'Cloud text' }
      }),
      'Cloud text'
    );
  });

  it('falls back to the localized template when text is blank', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { text: '   ' }
      }),
      t('IN_APP_NOTIF_BODY_SYSTEM_MAINT')
    );
  });

  it('falls back to the localized template when text is missing', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { subject: 'Only subject' }
      }),
      t('IN_APP_NOTIF_BODY_SYSTEM_MAINT')
    );
  });

  it('falls back to the localized template when text is not a string', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { text: 123 }
      }),
      t('IN_APP_NOTIF_BODY_SYSTEM_MAINT')
    );
  });

  it('falls back to the localized template when bodyParams is absent', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT'
      }),
      t('IN_APP_NOTIF_BODY_SYSTEM_MAINT')
    );
  });

  it('ignores a text param on non SYSTEM-MAINT events', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'LOTUS-BLOOM',
        bodyKey: 'IN_APP_NOTIF_BODY_LOTUS_BLOOM',
        bodyParams: { text: 'Should not show' }
      }),
      t('IN_APP_NOTIF_BODY_LOTUS_BLOOM')
    );
  });

  it('requires the exact SYSTEM-MAINT event id (case-sensitive)', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'system-maint',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { text: 'Should not show' }
      }),
      t('IN_APP_NOTIF_BODY_SYSTEM_MAINT')
    );
  });
});
