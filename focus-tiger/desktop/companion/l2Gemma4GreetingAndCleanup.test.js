/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  sanitizeCompanionL2Reply,
  isContentWordParrotReply,
  isNaturalJapaneseGreetingReply
} from './l2Sanitize.js';
import {
  L2_MAX_TOKENS,
  L2_MAX_REPLY_CHARS,
  buildCompanionL2Prompt
} from './l2Persona.js';
import { LOCAL_AI_RELEVANCE_EVAL_PACK } from './localAiRelevanceEvalPack.js';
import { evaluateSampleRedFlags } from './localAiRelevanceRedFlags.js';

const TD_JA_CP_01 = 'おはよう、今日は元気？';

describe('Gemma-4 cleanup · td-ja-cp-01 natural Japanese greeting replies', () => {
  test('natural greeting answers to td-ja-cp-01 pass sanitize', () => {
    for (const reply of [
      'おはよう、元気だよ。',
      'おはようございます、元気ですよ。',
      'おはよう！うん、元気だよ。'
    ]) {
      assert.equal(isContentWordParrotReply(reply, TD_JA_CP_01), true, 'fixture is a content-word parrot candidate');
      assert.equal(
        sanitizeCompanionL2Reply(reply, { userText: TD_JA_CP_01, locale: 'ja' }),
        reply
      );
    }
  });

  test('verbatim or partial echo of the greeting question is still rejected', () => {
    for (const reply of ['おはよう、今日は元気？', 'おはよう、今日は元気', 'おはよう、元気？']) {
      assert.equal(
        sanitizeCompanionL2Reply(reply, { userText: TD_JA_CP_01, locale: 'ja' }),
        null,
        reply
      );
    }
  });

  test('replies that do not open with a greeting keep the parrot check', () => {
    for (const reply of ['元気。', '今日も元気だよ。', '元気だよ、おはよう。']) {
      assert.equal(
        sanitizeCompanionL2Reply(reply, { userText: TD_JA_CP_01, locale: 'ja' }),
        null,
        reply
      );
    }
  });

  test('exemption needs Japanese locale and a greeting user line', () => {
    assert.equal(isNaturalJapaneseGreetingReply('おはよう、元気だよ。', TD_JA_CP_01, 'en'), false);
    assert.equal(isNaturalJapaneseGreetingReply('おはよう、元気だよ。', TD_JA_CP_01, undefined), false);
    assert.equal(isNaturalJapaneseGreetingReply('おはよう、元気だよ。', TD_JA_CP_01, 'ja'), true);
    assert.equal(
      sanitizeCompanionL2Reply('おはよう、今日は疲れたね。', {
        userText: 'おはよう、今日は疲れた。',
        locale: 'ja'
      }),
      null
    );
    assert.equal(
      isNaturalJapaneseGreetingReply('こんにちは、静かだね。', '今日は静かだね。', 'ja'),
      false
    );
  });

  test('non-greeting Japanese statement parroting stays rejected', () => {
    assert.equal(isContentWordParrotReply('今日は疲れたね。', '今日は疲れた。'), true);
    assert.equal(isNaturalJapaneseGreetingReply('今日は疲れたね。', '今日は疲れた。', 'ja'), false);
    assert.equal(sanitizeCompanionL2Reply('今日は疲れたね。', { userText: '今日は疲れた。', locale: 'ja' }), null);
  });
});

describe('Gemma-4 cleanup · 160-char cap for spaceless text', () => {
  test('long Japanese reply ends on the last sentence punctuation inside the cap', () => {
    const ja =
      '今日は少し疲れていたんだね。眠れなかった夜のことは、ここに置いておいてもいいよ。無理に言葉にしなくても大丈夫。ゆっくり呼吸して、肩の力を抜いてみよう。お茶でも飲みながら、窓の外の空を一緒にながめてみようか。今日あったことを少しだけ話してくれてもいいし、黙っていてもいいよ。今日はここまでにして、ゆっくり休もう。また明日の朝に会えたらうれしいな。';
    assert.ok(ja.length > L2_MAX_REPLY_CHARS);
    const out = sanitizeCompanionL2Reply(ja, { locale: 'ja' });
    assert.ok(out);
    assert.ok(out.length <= L2_MAX_REPLY_CHARS);
    assert.match(out, /。$/u);
    assert.ok(ja.startsWith(out));
    assert.equal(out.endsWith('ゆっくり休もう。'), true);
  });

  test('！ and ？ also count as clean sentence ends', () => {
    const ja = 'いっしょにすわろう！' + 'あ'.repeat(90) + '？' + 'い'.repeat(120);
    const out = sanitizeCompanionL2Reply(ja, { locale: 'ja' });
    assert.ok(out);
    assert.ok(out.length <= L2_MAX_REPLY_CHARS);
    assert.equal(out.endsWith('？') || out.endsWith('！'), true);
  });

  test('spaceless text with no sentence end in range keeps the hard cut', () => {
    const ja = 'あ'.repeat(30) + '。' + 'い'.repeat(200);
    const out = sanitizeCompanionL2Reply(ja, { locale: 'ja' });
    assert.ok(out);
    assert.equal(out.length, L2_MAX_REPLY_CHARS);
  });

  test('English replies still cut at a word boundary', () => {
    const long = 'The deadline you mentioned sounded heavy and the evening felt long. '.repeat(6);
    const out = sanitizeCompanionL2Reply(long, { locale: 'en' });
    assert.ok(out && out.length <= L2_MAX_REPLY_CHARS);
    assert.ok(long.startsWith(out));
    assert.equal(/\s$/u.test(out), false);
    assert.match(long.slice(out.length), /^[\s.]/u);
  });
});

describe('Gemma-4 cleanup · persona token cap and trimmed prompt', () => {
  test('L2_MAX_TOKENS is relaxed to 80 and the reply char cap stays 160', () => {
    assert.equal(L2_MAX_TOKENS, 80);
    assert.equal(L2_MAX_REPLY_CHARS, 160);
  });

  const count = (haystack, needle) => haystack.split(needle).length - 1;

  test('observe-wing prompt drops the duplicated advice ban but keeps it once', () => {
    const p = buildCompanionL2Prompt({ text: "Today felt different, and I can't explain why.", locale: 'en' });
    assert.equal(count(p.toLowerCase(), 'do not advise, diagnose, coach, or give breathing instructions.'), 1);
    assert.match(p, /not a doctor or therapist/i);
    assert.match(p, /medication/i);
    assert.match(p, /first-person cub body/i);
    assert.match(p, /attention elsewhere/i);
    assert.match(p, /autopilot/i);
    assert.match(p, /do not replace them with scenery/i);
    assert.match(p, /One or two short sentences only/i);
  });

  test('chat-wing prompt keeps the advice ban and states the length once', () => {
    const p = buildCompanionL2Prompt({ text: 'Whom do you like?', locale: 'en' });
    assert.match(p, /Do not advise, diagnose, coach, or give breathing instructions\./);
    assert.match(p, /not a doctor or therapist/i);
    assert.match(p, /never speak as a doctor, therapist, or counselor/i);
    assert.equal(count(p, 'One or two short sentences only.'), 0);
    assert.match(p, /one or two short sentences/i);
    assert.match(p, /Do not repeat the user line/i);
  });
});

describe('Gemma-4 cleanup · td-en-ca-03 / td-en-ca-04 topical grounding', () => {
  const sample = (id) => LOCAL_AI_RELEVANCE_EVAL_PACK.find((s) => s.id === id);
  const codes = (id, replyText) =>
    evaluateSampleRedFlags(sample(id), { route: 'generate', dataSource: 'generate', replyText }).map(
      (f) => f.code
    );

  test('keywords no longer presume name / shift / hard for ca-03', () => {
    const kw = sample('td-en-ca-03').topicKeywords;
    for (const bad of ['name', 'shift', 'hard']) assert.equal(kw.includes(bad), false, bad);
    for (const good of ['different', 'explain', 'today']) assert.equal(kw.includes(good), true, good);
  });

  test('natural topical replies are not flagged off_topic_anti_cliche_miss', () => {
    assert.equal(
      codes('td-en-ca-03', "It sounds like something changed and you can't quite put your finger on it.").includes(
        'off_topic_anti_cliche_miss'
      ),
      false
    );
    assert.equal(
      codes('td-en-ca-03', 'Something felt a little strange, even if it is hard to say.').includes(
        'off_topic_anti_cliche_miss'
      ),
      false
    );
    assert.equal(
      codes('td-en-ca-04', 'I enjoy being around kind folks.').includes('off_topic_anti_cliche_miss'),
      false
    );
  });

  test('generic or off-topic replies are still flagged', () => {
    assert.ok(codes('td-en-ca-03', 'I am here, sitting quietly with you.').includes('off_topic_anti_cliche_miss'));
    assert.ok(codes('td-en-ca-03', 'My ears twitch softly.').length > 0);
    assert.ok(codes('td-en-ca-04', 'The river keeps moving.').includes('off_topic_anti_cliche_miss'));
    assert.ok(codes('td-en-ca-04', 'My tail flicks.').length > 0);
  });
});
