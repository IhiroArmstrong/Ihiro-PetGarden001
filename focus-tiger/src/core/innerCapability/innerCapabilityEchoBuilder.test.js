/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildInnerCapabilityEcho,
  validateInnerCapabilityEchoAiText,
  splitInnerCapabilityEchoSentences
} from './innerCapabilityEchoBuilder.js';
import { INNER_CAPABILITY_IDS } from './innerCapabilityCatalog.js';

const EARLIER = 'I noticed I kept checking my phone whenever the work felt heavy.';
const LATER = 'Today I noticed the urge to check my phone and stayed with the task.';
const base = { earlierText: EARLIER, laterText: LATER, capabilityId: 'awareness', isGlobalMuted: false };

test('template echo quotes both lines and affirms the capability (EN)', async () => {
  const r = await buildInnerCapabilityEcho(base);
  assert.equal(r.ok, true);
  assert.equal(r.source, 'template_fallback');
  assert.equal(r.card.sentences.length, 3);
  assert.ok(r.card.echoText.includes(EARLIER));
  assert.ok(r.card.echoText.includes(LATER));
  assert.doesNotMatch(r.card.echoText, /score|level|rank|%|points/i);
});

test('all five capabilities have EN / JA / ZH templates of 2–3 sentences', async () => {
  for (const locale of ['en', 'ja', 'zh']) {
    for (const capabilityId of INNER_CAPABILITY_IDS) {
      const r = await buildInnerCapabilityEcho({ ...base, locale, capabilityId });
      assert.equal(r.ok, true, locale + capabilityId);
      assert.ok(r.card.sentences.length >= 2 && r.card.sentences.length <= 3);
      assert.equal(r.card.locale, locale);
    }
  }
});

test('accepts a K1 candidate object', async () => {
  const r = await buildInnerCapabilityEcho({
    candidate: {
      id: 'pair:presence:a:b',
      kind: 'paired_quotes',
      capabilityId: 'presence',
      earlier: { text: 'My mind was somewhere else all morning.', at: '2026-12-01' },
      recent: { text: 'I sat with the tea and was simply there.', at: '2026-12-20' }
    },
    isGlobalMuted: true
  });
  assert.equal(r.ok, true);
  assert.equal(r.card.capabilityId, 'presence');
  assert.equal(r.card.earlier.at, '2026-12-01');
  assert.equal(r.card.later.at, '2026-12-20');
  assert.equal(r.card.candidateId, 'pair:presence:a:b');
});

test('empty or non-string lines are invalid_input', async () => {
  for (const bad of [{ earlierText: '' }, { laterText: '   ' }, { earlierText: 42 }, { laterText: null }]) {
    const r = await buildInnerCapabilityEcho({ ...base, ...bad });
    assert.deepEqual(r, { ok: false, reason: 'invalid_input', card: null });
  }
  assert.equal((await buildInnerCapabilityEcho(null)).reason, 'invalid_input');
});

test('crisis in either line blocks the card (EN and JA)', async () => {
  const a = await buildInnerCapabilityEcho({ ...base, earlierText: 'I want to die' });
  assert.deepEqual(a, { ok: false, reason: 'crisis_blocked', card: null });
  const b = await buildInnerCapabilityEcho({ ...base, laterText: 'I want to kill myself' });
  assert.equal(b.reason, 'crisis_blocked');
  const c = await buildInnerCapabilityEcho({ ...base, locale: 'ja', laterText: '死にたい' });
  assert.equal(c.reason, 'crisis_blocked');
});

test('crisis check exception is fail-closed', async () => {
  const weird = { toString() { throw new Error('boom'); } };
  const r = await buildInnerCapabilityEcho({ ...base, earlierText: weird });
  // non-string is invalid before crisis check
  assert.equal(r.reason, 'invalid_input');
  const { checkInnerCapabilityEchoCrisis } = await import('./innerCapabilityEchoBuilder.js');
  assert.equal(checkInnerCapabilityEchoCrisis(weird, 'en'), 'error');
});

test('unknown capability is rejected', async () => {
  const r = await buildInnerCapabilityEcho({ ...base, capabilityId: 'xp_points' });
  assert.deepEqual(r, { ok: false, reason: 'unknown_capability', card: null });
});

test('practice counts and minutes alone never produce an echo', async () => {
  const r = await buildInnerCapabilityEcho({ capabilityId: 'awareness', sessionCount: 500, totalMinutes: 9000, streak: 100 });
  assert.equal(r.ok, false);
  assert.equal(r.card, null);
});

test('valid Local AI output is used', async () => {
  const r = await buildInnerCapabilityEcho({
    ...base,
    generateWithLocalAi: async (ctx) => {
      assert.equal(ctx.capabilityId, 'awareness');
      return 'You once wrote about reaching for your phone. Now you notice that urge and stay. Your awareness is quietly growing.';
    }
  });
  assert.equal(r.source, 'local_ai');
  assert.equal(r.card.sentences.length, 3);
});

test('Local AI missing, throwing, timing out or invalid falls back to template', async () => {
  const cases = [
    [{}, 'not_provided'],
    [{ generateWithLocalAi: () => { throw new Error('down'); } }, 'error'],
    [{ generateWithLocalAi: async () => { throw new Error('down'); } }, 'error'],
    [{ generateWithLocalAi: () => new Promise(() => {}), localAiTimeoutMs: 20 }, 'timeout'],
    [{ generateWithLocalAi: () => '' }, 'invalid_output:empty'],
    [{ generateWithLocalAi: () => 'Only one sentence here.' }, 'invalid_output:sentence_count'],
    [{ generateWithLocalAi: () => 'One. Two. Three. Four.' }, 'invalid_output:sentence_count'],
    [{ generateWithLocalAi: () => 'Your awareness score is 80. Well done today.' }, 'invalid_output:score_language'],
    [{ generateWithLocalAi: () => 'You improved by 20%. Keep noticing.' }, 'invalid_output:score_language'],
    [{ generateWithLocalAi: () => 'You noticed more this time. You should keep it up.' }, 'invalid_output:lecture_language'],
    [{ generateWithLocalAi: () => 'You noticed more. I want to die.' }, 'invalid_output:crisis']
  ];
  for (const [extra, reason] of cases) {
    const r = await buildInnerCapabilityEcho({ ...base, ...extra });
    assert.equal(r.ok, true, reason);
    assert.equal(r.source, 'template_fallback', reason);
    assert.equal(r.fallbackReason, reason);
  }
});

test('validator and sentence splitter basics', () => {
  assert.equal(splitInnerCapabilityEchoSentences('あ。い。').length, 2);
  assert.equal(validateInnerCapabilityEchoAiText('前はこうでした。今はこうです。').ok, true);
  assert.equal(validateInnerCapabilityEchoAiText({ text: 'One thing. Another thing.' }).ok, true);
  assert.equal(validateInnerCapabilityEchoAiText(null).ok, false);
});

test('T139 mute: muted never speaks; unmuted with speak may speak', async () => {
  const calls = [];
  const speak = (text) => calls.push(text);
  const muted = await buildInnerCapabilityEcho({ ...base, isGlobalMuted: true, speak });
  assert.equal(muted.shouldSpeak, false);
  assert.equal(muted.spoke, false);
  assert.equal(calls.length, 0);

  const mutedFn = await buildInnerCapabilityEcho({ ...base, isGlobalMuted: () => true, speak });
  assert.equal(mutedFn.spoke, false);
  assert.equal(calls.length, 0);

  const open = await buildInnerCapabilityEcho({ ...base, isGlobalMuted: false, speak });
  assert.equal(open.shouldSpeak, true);
  assert.equal(open.spoke, true);
  assert.equal(calls.length, 1);

  const noSpeak = await buildInnerCapabilityEcho({ ...base, isGlobalMuted: false });
  assert.equal(noSpeak.spoke, false);
});

test('default mute reads T139 office global mute from storage', async () => {
  const { setOfficeGlobalMuteEnabled } = await import('../yinSpeaksWithYouPreference.js');
  const map = new Map();
  const storage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
  setOfficeGlobalMuteEnabled(true, storage);
  const calls = [];
  const r = await buildInnerCapabilityEcho({
    earlierText: EARLIER,
    laterText: LATER,
    capabilityId: 'awareness',
    storage,
    speak: (t) => calls.push(t)
  });
  assert.equal(r.muted, true);
  assert.equal(calls.length, 0);
});

test('builder never writes storage', async () => {
  let writes = 0;
  const storage = { getItem: () => null, setItem: () => { writes += 1; }, removeItem: () => {} };
  await buildInnerCapabilityEcho({ ...base, storage });
  assert.equal(writes, 0);
});
