/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS,
  CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS_LOCALE_KEY,
  CUSTOM_RITUAL_CIRCLE_SHARE_REJECT,
  CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT,
  CUSTOM_RITUAL_CIRCLE_CARD_PARSE_MAX_CHARS,
  buildCustomRitualCircleShareCard,
  buildCustomRitualCircleWitnessPayload,
  parseCustomRitualCircleShareCard,
  sanitizeCustomRitualCircleTitle,
  validateCustomRitualCircleShareSteps
} from './customRitualCircleBridge.js';
import { FOCUS_CIRCLE_WITNESS_LEAVE_PHRASE_KEYS } from './focusCircleWitnessPhrases.js';
import { FOCUS_CIRCLE_SCHEMA_VERSION } from './focusCircleMembership.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(join(here, '..', 'locales', 'slices', 'custom-ritual-circle-bridge.json'), 'utf8')
);

const ritual = (over = {}) => ({
  id: 'crt_1',
  title: 'Morning sit',
  locale: 'en',
  origin: 'user',
  steps: [
    { kind: 'bell', role: 'open' },
    { kind: 'silence', durationSec: 300 },
    { kind: 'bell', role: 'close' }
  ],
  ...over
});

describe('validateCustomRitualCircleShareSteps', () => {
  it('accepts a ritual with at least one usable step', () => {
    const r = validateCustomRitualCircleShareSteps(ritual());
    assert.equal(r.ok, true);
    assert.equal(r.stepCount, 3);
    assert.equal(r.code, null);
  });

  for (const [name, value] of [
    ['empty steps', ritual({ steps: [] })],
    ['missing steps', ritual({ steps: undefined })],
    ['null ritual', null],
    ['undefined ritual', undefined],
    ['string ritual', 'nope'],
    ['array ritual', []],
    ['only empty prompt', ritual({ steps: [{ kind: 'prompt', text: '   ' }] })],
    ['only invalid kinds', ritual({ steps: [{ kind: 'ambient' }, { kind: 'dance' }, null] })]
  ]) {
    it(`returns gentle empty_steps for ${name}`, () => {
      const r = validateCustomRitualCircleShareSteps(value);
      assert.equal(r.ok, false);
      assert.equal(r.code, CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS);
      assert.equal(r.localeKey, CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS_LOCALE_KEY);
    });
  }

  it('reports non-array steps and too many steps distinctly', () => {
    assert.equal(
      validateCustomRitualCircleShareSteps(ritual({ steps: 'x' })).code,
      CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_STEPS
    );
    const many = Array.from({ length: 13 }, () => ({ kind: 'bell', role: 'open' }));
    assert.equal(
      validateCustomRitualCircleShareSteps(ritual({ steps: many })).code,
      CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.TOO_MANY_STEPS
    );
  });

  it('keeps valid steps when the list mixes invalid ones', () => {
    const r = validateCustomRitualCircleShareSteps(
      ritual({ steps: [{ kind: 'dance' }, { kind: 'silence', durationSec: 60 }] })
    );
    assert.equal(r.ok, true);
    assert.equal(r.stepCount, 1);
  });

  it('locale slice carries the empty-steps hint in en / zh / ja', () => {
    const key = CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS_LOCALE_KEY;
    assert.match(slice.en[key], /at least one step/i);
    assert.match(slice.zh[key], /至少需要一个步骤/);
    assert.match(slice.ja[key], /少なくとも1つ/);
    assert.notEqual(slice.ja[key], slice.en[key]);
  });
});

describe('buildCustomRitualCircleShareCard', () => {
  it('builds a card and an English sentence with planned minutes', () => {
    const r = buildCustomRitualCircleShareCard(ritual(), { shareCode: 'AbCdEf1234' });
    assert.equal(r.ok, true);
    assert.deepEqual(r.card, {
      kind: 'custom-ritual-circle-card',
      version: 1,
      title: 'Morning sit',
      durationMinutes: 5,
      stepCount: 3,
      shareCode: 'AbCdEf1234',
      locale: 'en'
    });
    assert.equal(
      r.text,
      'I made a practice on Samatia: “Morning sit” · 5 min · Share code AbCdEf1234'
    );
  });

  it('localizes the sentence for zh and ja', () => {
    assert.equal(
      buildCustomRitualCircleShareCard(ritual(), { locale: 'zh-CN' }).text,
      '我在 Samatia 做了一个练习：「Morning sit」 · 5 分钟'
    );
    assert.equal(
      buildCustomRitualCircleShareCard(ritual(), { locale: 'ja' }).text,
      'Samatia で練習をつくりました：「Morning sit」 · 5 分'
    );
  });

  it('counts breath rounds toward duration', () => {
    const r = buildCustomRitualCircleShareCard(
      ritual({
        steps: [{ kind: 'breath', inhaleSec: 4, holdSec: 2, exhaleSec: 6, waitSec: 0, rounds: 10 }]
      })
    );
    assert.equal(r.card.durationMinutes, 2);
  });

  it('sanitizes title: markup, control, zero-width, bidi, separators, whitespace, length', () => {
    const dirty = '  <b>Calm</b>\u0000\u200Bmo\u202Erning\uFEFF · sit | “x”   now ' + 'y'.repeat(80);
    const clean = sanitizeCustomRitualCircleTitle(dirty);
    assert.ok(!/[<>\u0000\u200B\u202E\uFEFF·|“”]/.test(clean));
    assert.ok(clean.startsWith('Calm morning sit x now'));
    assert.equal(Array.from(clean).length, 40);
    const r = buildCustomRitualCircleShareCard(ritual({ title: dirty }));
    assert.equal(r.ok, true);
    assert.equal(r.card.title, clean);
  });

  it('rejects a title that sanitizes to empty', () => {
    const r = buildCustomRitualCircleShareCard(ritual({ title: '\u200B\u0001  ' }));
    assert.equal(r.ok, false);
    assert.equal(r.code, CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_TITLE);
  });

  it('propagates the empty-steps hint', () => {
    const r = buildCustomRitualCircleShareCard(ritual({ steps: [] }));
    assert.equal(r.ok, false);
    assert.equal(r.code, 'empty_steps');
    assert.equal(r.localeKey, CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS_LOCALE_KEY);
    assert.equal(r.text, '');
  });

  it('rejects malformed share codes and strips invisible chars inside valid ones', () => {
        const spaced = buildCustomRitualCircleShareCard(ritual(), { shareCode: 'AbCd Ef1234' });
    assert.equal(spaced.ok, true);
    assert.equal(spaced.card.shareCode, 'AbCdEf1234');
    for (const bad of ['short', 'has space 1', 'bad-code-123', 'x'.repeat(33), 12345678901, {}]) {
      const r = buildCustomRitualCircleShareCard(ritual(), { shareCode: bad });
      assert.equal(r.ok, false, String(bad));
      assert.equal(r.code, CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_SHARE_CODE);
    }
    const ok = buildCustomRitualCircleShareCard(ritual(), { shareCode: ' AbCd\u200BEf1234 ' });
    assert.equal(ok.card.shareCode, 'AbCdEf1234');
  });

  it('honors a duration override and clamps absurd values', () => {
    assert.equal(
      buildCustomRitualCircleShareCard(ritual(), { durationMinutes: '7.4' }).card.durationMinutes,
      7
    );
    assert.equal(
      buildCustomRitualCircleShareCard(ritual(), { durationMinutes: 1e9 }).card.durationMinutes,
      1440
    );
    assert.equal(
      buildCustomRitualCircleShareCard(ritual(), { durationMinutes: -3 }).card.durationMinutes,
      5
    );
  });

  it('never throws on hostile input', () => {
    const hostile = [
      null,
      undefined,
      42,
      'str',
      [],
      { title: { toString() { throw new Error('boom'); } }, steps: [] },
      Object.create(null)
    ];
    for (const h of hostile) {
      assert.doesNotThrow(() => buildCustomRitualCircleShareCard(h, null));
      assert.equal(buildCustomRitualCircleShareCard(h).ok, false);
    }
  });
});

describe('parseCustomRitualCircleShareCard', () => {
  it('round-trips en / zh / ja sentences', () => {
    for (const locale of ['en', 'zh', 'ja']) {
      const built = buildCustomRitualCircleShareCard(ritual(), { locale, shareCode: 'Zz99Yy88Xx' });
      const parsed = parseCustomRitualCircleShareCard(built.text);
      assert.deepEqual(parsed, {
        ok: true,
        code: null,
        title: 'Morning sit',
        durationMinutes: 5,
        shareCode: 'Zz99Yy88Xx'
      });
    }
  });

  it('round-trips a card without a share code', () => {
    const built = buildCustomRitualCircleShareCard(ritual({ title: 'Evening  unwind' }));
    const parsed = parseCustomRitualCircleShareCard(`\n${built.text}\u200B  `);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.title, 'Evening unwind');
    assert.equal(parsed.shareCode, '');
  });

  it('rejects non-card, malformed, oversized and non-string input without throwing', () => {
    const cases = [
      [null, 'invalid_input'],
      [undefined, 'invalid_input'],
      [123, 'invalid_input'],
      [{}, 'invalid_input'],
      ['', 'not_a_card'],
      ['hello world', 'not_a_card'],
      ['I made a practice on Samatia: “x” · lots min', 'not_a_card'],
      ['I made a practice on Samatia: “” · 5 min', 'not_a_card'],
      ['I made a practice on Samatia: “x” · 5 min · Share code nope', 'invalid_share_code'],
      ['I made a practice on Samatia: “x” · 5 min · Share code AbCdEf1234 · extra', 'not_a_card'],
      ['a'.repeat(CUSTOM_RITUAL_CIRCLE_CARD_PARSE_MAX_CHARS + 1), 'input_too_large']
    ];
    for (const [input, code] of cases) {
      let out;
      assert.doesNotThrow(() => {
        out = parseCustomRitualCircleShareCard(input);
      });
      assert.equal(out.ok, false);
      assert.equal(out.code, code, JSON.stringify(input));
    }
  });
});

describe('buildCustomRitualCircleWitnessPayload', () => {
  const phraseKey = FOCUS_CIRCLE_WITNESS_LEAVE_PHRASE_KEYS[0];
  const membership = { circleId: 'circle-1', memberId: 'member-1', code: 'ABCDEF' };

  it('builds the existing witness_leave contract for a completed custom ritual', () => {
    const r = buildCustomRitualCircleWitnessPayload({
      view: { completed: true, leftEarly: false },
      ritual: ritual(),
      phraseKey,
      membership
    });
    assert.equal(r.ok, true);
    assert.equal(r.eligible, true);
    assert.equal(r.durationSeconds, 300);
    assert.deepEqual(r.payload, {
      schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
      action: 'witness_leave',
      circleId: 'circle-1',
      memberId: 'member-1',
      phraseKey
    });
    assert.deepEqual(Object.keys(r.payload).sort(), [
      'action',
      'circleId',
      'memberId',
      'phraseKey',
      'schemaVersion'
    ]);
  });

  it('accepts explicit ids and elapsed seconds', () => {
    const r = buildCustomRitualCircleWitnessPayload({
      completed: true,
      ritual: ritual({ steps: [{ kind: 'bell', role: 'open' }] }),
      elapsedSeconds: 75.9,
      phraseKey,
      circleId: ' c1 ',
      memberId: 'm\u200B2'
    });
    assert.equal(r.ok, true);
    assert.equal(r.durationSeconds, 75);
    assert.equal(r.payload.circleId, 'c1');
    assert.equal(r.payload.memberId, 'm2');
  });

  it('does not offer a trace for unfinished, early-left, or too-short practices', () => {
    const base = { ritual: ritual(), phraseKey, membership };
    assert.equal(
      buildCustomRitualCircleWitnessPayload({ ...base, view: { completed: false } }).reason,
      CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.NOT_COMPLETED
    );
    assert.equal(
      buildCustomRitualCircleWitnessPayload({
        ...base,
        view: { completed: true, leftEarly: true }
      }).reason,
      CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.LEFT_EARLY
    );
    const short = buildCustomRitualCircleWitnessPayload({
      ...base,
      view: { completed: true },
      ritual: ritual({ steps: [{ kind: 'silence', durationSec: 59 }] })
    });
    assert.equal(short.reason, CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.TOO_SHORT);
    assert.equal(short.payload, null);
  });

  it('stays eligible but waits for a valid leave phrase and membership', () => {
    const base = { view: { completed: true }, ritual: ritual(), membership };
    const noPhrase = buildCustomRitualCircleWitnessPayload({ ...base, phraseKey: 'FOCUS_CIRCLE_WITNESS_RESPOND_1' });
    assert.equal(noPhrase.reason, CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.BAD_PHRASE);
    assert.equal(noPhrase.eligible, true);
    const noMember = buildCustomRitualCircleWitnessPayload({
      view: { completed: true },
      ritual: ritual(),
      phraseKey
    });
    assert.equal(noMember.reason, CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.NO_MEMBERSHIP);
    assert.equal(noMember.eligible, true);
  });

  it('never throws on hostile input', () => {
    for (const h of [null, undefined, 1, 'x', [], { ritual: { steps: 'bad' }, completed: true }]) {
      assert.doesNotThrow(() => buildCustomRitualCircleWitnessPayload(h));
      assert.equal(buildCustomRitualCircleWitnessPayload(h).ok, false);
    }
  });
});
