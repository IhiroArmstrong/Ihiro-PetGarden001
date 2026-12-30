/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T124 blind-eval follow-up: general-principle Reflection context grounding and
// on-topic / anti-cliche anchoring. No benchmark sentence is encoded here; the
// fixtures below are ordinary made-up lines used only to check prompt shape.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildCompanionL2Prompt,
  buildReflectionCompanionPrompt,
  L3_ON_TOPIC_NO_GENERIC_REASSURANCE
} from './l2Persona.js';
import { sanitizeCompanionL2Reply } from './l2Sanitize.js';

const LOCALES = ['en', 'ja', 'zh'];

describe('Reflection prompt anchors the observation in this session', () => {
  it('asks to keep one concrete word or phrase the user actually wrote', () => {
    for (const locale of LOCALES) {
      const p = buildReflectionCompanionPrompt({
        answers: { notice: 'The kettle clicked off.', emotion: 'Settled.' },
        locale
      });
      assert.match(p, /Anchor the observation in their reflection/);
      assert.match(p, /keep one concrete word or short phrase they actually wrote/);
      assert.match(p, /could not follow a different reflection/);
      assert.match(p, /No general encouragement/);
      assert.match(p, /do not repeat their whole reflection/);
    }
  });

  it('keeps the no-advice and length locks', () => {
    const en = buildReflectionCompanionPrompt({ answers: { notice: 'Rain.' }, locale: 'en' });
    const ja = buildReflectionCompanionPrompt({ answers: { notice: '雨。' }, locale: 'ja' });
    assert.match(en, /under 130 characters/);
    assert.match(ja, /under 55 Japanese characters/);
    for (const p of [en, ja]) {
      assert.match(p, /do not advise, diagnose, coach, score progress, or add action steps/);
      assert.match(p, /no Markdown, no stage directions/);
    }
  });

  it('forwards the session reflection answers for en, ja and zh', () => {
    const answers = {
      notice: 'NOTICE_MARK shoulders eased',
      emotion: 'EMOTION_MARK lighter',
      nextFocus: 'NEXT_MARK one page'
    };
    for (const locale of LOCALES) {
      const p = buildReflectionCompanionPrompt({ answers, locale });
      assert.ok(p.includes('What they noticed: NOTICE_MARK shoulders eased'), locale);
      assert.ok(p.includes('What visited: EMOTION_MARK lighter'), locale);
      assert.ok(p.includes('What they named for next time: NEXT_MARK one page'), locale);
      assert.ok(
        p.indexOf('Anchor the observation') < p.indexOf('Their reflection (this session only'),
        'grounding instruction precedes the session reflection'
      );
    }
  });

  it('adds only a small instruction delta', () => {
    const p = buildReflectionCompanionPrompt({ answers: { notice: 'Rain.' }, locale: 'en' });
    const line = p.split('\n').find((l) => l.includes('Anchor the observation'));
    assert.ok(line);
    // Whole instruction line stays well under a short paragraph.
    assert.ok(line.length < 520, String(line.length));
  });
});

describe('Thought Drop prompt stays on topic without generic reassurance', () => {
  it('observe and chat wings both carry the on-topic anchoring line', () => {
    const observe = buildCompanionL2Prompt({ text: 'The afternoon dragged.', locale: 'en' });
    const chat = buildCompanionL2Prompt({ text: 'What do you like?', locale: 'en' });
    for (const p of [observe, chat]) {
      assert.ok(p.includes(L3_ON_TOPIC_NO_GENERIC_REASSURANCE));
    }
  });

  it('is present for en, ja and zh and sits before the latest user line', () => {
    for (const locale of LOCALES) {
      for (const text of ['The afternoon dragged.', 'What do you like?']) {
        const p = buildCompanionL2Prompt({ text, locale });
        assert.ok(p.includes(L3_ON_TOPIC_NO_GENERIC_REASSURANCE), locale + ' ' + text);
        assert.ok(p.indexOf(L3_ON_TOPIC_NO_GENERIC_REASSURANCE) < p.indexOf('User: ' + text));
      }
    }
  });

  it('stays concise and keeps existing safety, parrot and style locks', () => {
    assert.ok(L3_ON_TOPIC_NO_GENERIC_REASSURANCE.length < 260);
    for (const text of ['The afternoon dragged.', 'What do you like?']) {
      const p = buildCompanionL2Prompt({ text, locale: 'en' });
      assert.match(p, /You are a quiet companion, not a doctor or therapist\./);
      assert.match(p, /Do not assert how long this person has practiced/);
      assert.ok(p.includes('two or three sentences'));
      assert.ok(p.endsWith('Yin:'));
    }
    const chat = buildCompanionL2Prompt({ text: 'What do you like?', locale: 'en' });
    assert.match(chat, /Do not repeat the user line back as the whole reply/);
  });
});

describe('Reflection sanitize keeps a duration the user wrote in their answers', () => {
  const grounding = 'What they noticed: 10 minutes, and my shoulders eased.\nWhat visited: Lighter.';

  it('product Reflection payload (no text) no longer drops a grounded EN duration', () => {
    const reply = 'You sat for 10 minutes and your shoulders eased.';
    assert.equal(
      sanitizeCompanionL2Reply(reply, { locale: 'en', userText: '', isReflectionCompanion: true }),
      null,
      'without grounding text the old behaviour rejected it'
    );
    assert.equal(
      sanitizeCompanionL2Reply(reply, {
        locale: 'en',
        userText: '',
        isReflectionCompanion: true,
        reflectionGroundingText: grounding
      }),
      reply
    );
  });

  it('product Reflection payload keeps a grounded JA duration', () => {
    const reply = '10分だけ座った時間に、肩の力が抜けたんだね。';
    assert.equal(
      sanitizeCompanionL2Reply(reply, {
        locale: 'ja',
        userText: '',
        isReflectionCompanion: true,
        reflectionGroundingText: '10分の途中で肩の力がふっと抜けた。'
      }),
      reply
    );
  });

  it('still rejects a duration the user never wrote', () => {
    assert.equal(
      sanitizeCompanionL2Reply('You meditated for 45 minutes today.', {
        locale: 'en',
        userText: '',
        isReflectionCompanion: true,
        reflectionGroundingText: grounding
      }),
      null
    );
  });

  it('grounding text does not exempt Thought Drop replies', () => {
    assert.equal(
      sanitizeCompanionL2Reply('You sat for 10 minutes and your shoulders eased.', {
        locale: 'en',
        userText: '',
        isReflectionCompanion: false,
        reflectionGroundingText: grounding
      }),
      null
    );
  });

  it('language guard still rejects a Japanese reply on an English Reflection', () => {
    assert.equal(
      sanitizeCompanionL2Reply('肩の力がふっと抜けて、静かな時間だったね。', {
        locale: 'en',
        userText: '',
        isReflectionCompanion: true,
        reflectionGroundingText: grounding
      }),
      null
    );
  });

  it('hollow presence-only replies are still rejected with grounding text', () => {
    for (const reply of ['I am here.', 'Here.']) {
      assert.equal(
        sanitizeCompanionL2Reply(reply, {
          locale: 'en',
          userText: '',
          isReflectionCompanion: true,
          reflectionGroundingText: grounding
        }),
        null,
        reply
      );
    }
  });
});
