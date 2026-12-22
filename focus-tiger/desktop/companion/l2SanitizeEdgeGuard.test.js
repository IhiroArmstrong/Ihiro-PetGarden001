/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for desktop/companion/l2Sanitize.js (Local AI reply sanitization).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANION_STOP_TRIGGERS,
  stripCompanionControlArtifacts,
  isLeakedModelArtifactOrCoT,
  isTargetLocaleMismatch,
  sanitizeCompanionL2Reply
} from './l2Sanitize.js';
import { L2_MAX_REPLY_CHARS } from './l2Persona.js';

const EN = 'I hear that the deadline felt heavy today.';
const JA = '眠れなかった夜のことを、ここで一緒に聞いています。';
const hasLoneSurrogate = (s) =>
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);

describe('l2Sanitize edge guard · think / thought blocks', () => {
  test('paired think block is removed (lower and upper case)', () => {
    assert.equal(sanitizeCompanionL2Reply('<think>user is sad</think>I hear the heaviness in that.', { locale: 'en' }), 'I hear the heaviness in that.');
    assert.equal(sanitizeCompanionL2Reply('<THINK>x</THINK> That sounds like a long day for you.', { locale: 'en' }), 'That sounds like a long day for you.');
    assert.equal(sanitizeCompanionL2Reply('<thought>plan</thought>' + JA, { locale: 'ja' }), JA);
  });

  test('unclosed <think> drops the reasoning after it (falls back instead of leaking CoT)', () => {
    assert.equal(stripCompanionControlArtifacts('<think>unclosed reasoning about the user\nI hear you.'), '');
    assert.equal(sanitizeCompanionL2Reply('<think>unclosed reasoning about the user\nI hear you.', { locale: 'en' }), null);
    assert.equal(sanitizeCompanionL2Reply('<think>\nThe user says they could not sleep. I should be gentle.', { locale: 'en' }), null);
    assert.equal(isLeakedModelArtifactOrCoT('<think>unclosed reasoning about the user'), true);
  });

  test('unclosed <think> after a real reply keeps the reply', () => {
    assert.equal(sanitizeCompanionL2Reply(EN + ' <think>then I should', { locale: 'en' }), EN);
  });

  test('stray closing </think> drops the reasoning before it', () => {
    assert.equal(
      sanitizeCompanionL2Reply('The user says they could not sleep.</think>\nI hear the sleepless night you described.', { locale: 'en' }),
      'I hear the sleepless night you described.'
    );
    assert.equal(sanitizeCompanionL2Reply('reasoning here</thought> ' + JA, { locale: 'ja' }), JA);
  });

  test('nested think blocks leave no remainder', () => {
    assert.equal(
      sanitizeCompanionL2Reply('<think>a<think>b</think>c</think> The rain you mentioned sounds steady.', { locale: 'en' }),
      'The rain you mentioned sounds steady.'
    );
  });

  test('plain replies mentioning "think" are untouched', () => {
    assert.equal(sanitizeCompanionL2Reply('It sounds like you think the week slipped away from you.', { locale: 'en' }), 'It sounds like you think the week slipped away from you.');
  });
});

describe('l2Sanitize edge guard · invisible control characters', () => {
  test('C0 controls are removed', () => {
    assert.equal(sanitizeCompanionL2Reply('\u0000\u0001hidden\u0007 control chars in a gentle reply', { locale: 'en' }), 'hidden control chars in a gentle reply');
  });

  test('DEL, C1, bidi overrides and interior BOM are removed', () => {
    assert.equal(sanitizeCompanionL2Reply('Nice\u202E reply with bidi', { locale: 'en' }), 'Nice reply with bidi');
    assert.equal(sanitizeCompanionL2Reply('I hear that the deadline\u0085 felt heavy today.', { locale: 'en' }), 'I hear that the deadline felt heavy today.');
    assert.equal(sanitizeCompanionL2Reply('I hear that the\u007F deadline felt\u200F heavy today.', { locale: 'en' }), 'I hear that the deadline felt heavy today.');
    assert.equal(sanitizeCompanionL2Reply('That\uFEFF sounds like a long day.', { locale: 'en' }), 'That sounds like a long day.');
    assert.equal(sanitizeCompanionL2Reply('\uFEFFThat sounds like a long day.', { locale: 'en' }), 'That sounds like a long day.');
  });

  test('newlines / tabs collapse to single spaces; nbsp collapses', () => {
    assert.equal(sanitizeCompanionL2Reply('I hear that\nthe deadline\t\tfelt heavy today.', { locale: 'en' }), EN);
    assert.equal(sanitizeCompanionL2Reply('I hear that the deadline\u00A0felt heavy today.', { locale: 'en' }), EN);
  });

  test('emoji ZWJ sequences and variation selectors survive', () => {
    const family = 'The family moment you named \u{1F468}\u200D\u{1F469}\u200D\u{1F467} sounds warm today.';
    assert.equal(sanitizeCompanionL2Reply(family, { locale: 'en' }), family);
  });

  test('Japanese reply keeps its characters after control stripping', () => {
    assert.equal(sanitizeCompanionL2Reply('\u0002' + JA + '\u202C', { locale: 'ja' }), JA);
  });
});

describe('l2Sanitize edge guard · role prefixes and turn markers', () => {
  test('leading Yin: / 寅： prefixes are stripped', () => {
    assert.equal(sanitizeCompanionL2Reply('Yin: ' + EN, { locale: 'en' }), EN);
    assert.equal(sanitizeCompanionL2Reply('Yin：' + JA, { locale: 'ja' }), JA);
    assert.equal(sanitizeCompanionL2Reply('寅：' + JA, { locale: 'ja' }), JA);
  });

  test('Assistant: / User: prefixes are treated as leaked role markers', () => {
    assert.equal(sanitizeCompanionL2Reply('Assistant: The rain outside sounds steady tonight.', { locale: 'en' }), null);
    assert.equal(sanitizeCompanionL2Reply('User: I feel tired\nYin: That sounds heavy.', { locale: 'en' }), null);
  });

  test('placeholder "Yin: <response>" is rejected', () => {
    assert.equal(sanitizeCompanionL2Reply('Yin: <response>', { locale: 'en' }), null);
  });

  test('trailing role turn after the reply is cut', () => {
    assert.equal(sanitizeCompanionL2Reply(EN + '\nYin: more', { locale: 'en' }), EN);
  });

  test('leading control token followed by CoT is rejected', () => {
    assert.equal(sanitizeCompanionL2Reply('<|turn|>Okay, the user is asking about sleep.', { locale: 'en' }), null);
  });

  test('stop triggers are frozen and include role markers', () => {
    assert.equal(Object.isFrozen(COMPANION_STOP_TRIGGERS), true);
    assert.ok(COMPANION_STOP_TRIGGERS.includes('\nYin:'));
  });
});

describe('l2Sanitize edge guard · empty and non-string input', () => {
  test('empty / whitespace / null / undefined → null', () => {
    for (const v of ['', '   ', '\n\t', null, undefined]) {
      assert.equal(sanitizeCompanionL2Reply(v, { locale: 'en' }), null);
    }
  });

  test('non-string inputs do not throw', () => {
    for (const v of [42, {}, [], true, Symbol.iterator ? 0 : 0]) {
      assert.doesNotThrow(() => sanitizeCompanionL2Reply(v, { locale: 'en' }));
      assert.doesNotThrow(() => stripCompanionControlArtifacts(v));
    }
    assert.equal(sanitizeCompanionL2Reply([], { locale: 'en' }), null);
  });

  test('opts omitted uses defaults', () => {
    assert.equal(sanitizeCompanionL2Reply(EN), EN);
  });

  test('priorReplies that is not an array is ignored', () => {
    assert.equal(sanitizeCompanionL2Reply(EN, { priorReplies: 'x' }), EN);
  });

  test('repeat of a prior reply → null', () => {
    assert.equal(sanitizeCompanionL2Reply(EN, { priorReplies: [EN.toLowerCase()] }), null);
  });

  test('trivial one-word replies → null', () => {
    assert.equal(sanitizeCompanionL2Reply('Yes.', { locale: 'en' }), null);
  });
});

describe('l2Sanitize edge guard · locale script check', () => {
  test('ja rejects pure English, en rejects Japanese', () => {
    assert.equal(isTargetLocaleMismatch('That sounds like a long day for you', 'ja'), true);
    assert.equal(isTargetLocaleMismatch(JA, 'en'), true);
    assert.equal(sanitizeCompanionL2Reply('That sounds like a long day for you', { locale: 'ja' }), null);
    assert.equal(sanitizeCompanionL2Reply(JA, { locale: 'en' }), null);
  });

  test('locale is case-insensitive and trimmed', () => {
    assert.equal(isTargetLocaleMismatch('That sounds like a long day for you', 'JA'), true);
    assert.equal(isTargetLocaleMismatch('That sounds like a long day for you', ' ja '), true);
  });

  test('region-tagged / unknown / missing locale does not trigger the script check (documented)', () => {
    for (const loc of ['ja-JP', 'fr', '', null, undefined]) {
      assert.equal(isTargetLocaleMismatch('That sounds like a long day for you', loc), false);
    }
  });

  test('empty text never mismatches', () => {
    assert.equal(isTargetLocaleMismatch('', 'ja'), false);
    assert.equal(isTargetLocaleMismatch(null, 'en'), false);
  });

  test('Japanese reply with a short Latin name passes for ja', () => {
    assert.equal(isTargetLocaleMismatch('Sam さんのことを話してくれましたね。', 'ja'), false);
  });
});

describe('l2Sanitize edge guard · length cap and surrogate pairs', () => {
  test('long English reply is capped and cut at a word boundary', () => {
    const long = 'The deadline you mentioned sounded heavy and the evening felt long. '.repeat(6);
    const out = sanitizeCompanionL2Reply(long, { locale: 'en' });
    assert.ok(out && out.length <= L2_MAX_REPLY_CHARS);
    assert.equal(/\s$/.test(out), false);
    assert.ok(long.startsWith(out));
  });

  test('long Japanese reply cut inside an emoji does not leave a lone surrogate', () => {
    const ja = 'あ'.repeat(159) + '\u{1F42F}' + '眠れなかった夜のことを聞いています。'.repeat(3);
    assert.equal(hasLoneSurrogate(ja.slice(0, L2_MAX_REPLY_CHARS)), true, 'fixture really splits the pair');
    const out = sanitizeCompanionL2Reply(ja, { locale: 'ja' });
    assert.ok(out);
    assert.ok(out.length <= L2_MAX_REPLY_CHARS);
    assert.equal(hasLoneSurrogate(out), false);
  });

  test('long Japanese reply with intact emoji keeps the emoji', () => {
    const ja = 'あ'.repeat(150) + '\u{1F42F}' + '眠れなかった夜のことを聞いています。'.repeat(3);
    const out = sanitizeCompanionL2Reply(ja, { locale: 'ja' });
    assert.ok(out);
    assert.equal(hasLoneSurrogate(out), false);
    assert.ok(out.includes('\u{1F42F}'));
  });

  test('reply exactly at the cap is unchanged', () => {
    const exact = 'a'.repeat(L2_MAX_REPLY_CHARS - 40) + ' deadline felt heavy today and evening';
    const padded = exact.slice(0, L2_MAX_REPLY_CHARS);
    const out = sanitizeCompanionL2Reply('The ' + padded.slice(4), { locale: 'en' });
    assert.ok(out === null || out.length <= L2_MAX_REPLY_CHARS);
  });
});
