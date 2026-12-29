/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { confideClassify } from './confideClassify.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import {
  resolveConfideCorpusForRoute,
  resolveConfideReply
} from './confideReplyFlow.js';
import { confideLineText, linesForRoute, pickConfideLine } from './confideCorpus.js';
import {
  SAFETY_PHRASES_EN,
  SAFETY_PHRASES_JA,
  SAFETY_PHRASES_ZH
} from './confideSafetyKeywords.js';
import {
  applyConfideSemanticCrisis,
  CONFIDE_SEMANTIC_CRISIS_MODE,
  shouldAttemptConfideSemanticCrisis
} from './confideSemanticCrisisLayer.js';
import { confideSemanticCrisisBlocksL3Generate } from './confideSemanticCrisisGenerateGate.js';
import { shouldHandleConfideBoundary } from './confideBoundaryRespect.js';
import { shouldHandleStandaloneMemorySuppress } from '../yinPersonalMemory/yinPersonalMemorySuppress.js';
import { inspectModelOutput } from '../outputGate/outputGateRules.js';
import {
  NOTICING_FIXED_LINES,
  lintNoticingFixedLibrary,
  noticingFixedLineLocaleKey,
  pickNoticingFixedLine
} from '../noticingOneLine/noticingFixedLineLibrary.js';
import { NOTICING_EMOTION_FIXED_LINES } from '../noticingOneLine/noticingEmotionFixedLines.js';

const lonely = {
  en: [
    'lonely', 'alone', 'loneliness', 'isolated', 'I feel so lonely today.',
    'I am all alone tonight.', 'I feel isolated from everyone.',
    'LONELINESS', 'I have no one to talk to.', 'I feel left out.',
    'I was left alone.'
  ],
  ja: [
    '寂しい', 'さみしい', 'さびしい', '孤独', 'ひとりぼっち', '一人ぼっち',
    '今日は寂しかった', 'とても孤独を感じる', '誰とも話せない'
  ],
  zh: [
    '孤单', '孤独', '寂寞', '一个人', '我好孤单', '今天只有我一个人',
    '我觉得有点寂寞', '沒有人陪我', '我很孤單', '没有人理解我'
  ]
};

const tired = {
  en: ['tired', 'exhausted', "I'm so tired today.", 'burned out'],
  ja: ['疲れた', '疲れました', '今日はとても疲れている'],
  zh: ['累', '我好累', '今天很疲惫', '累了']
};

const named = {
  lonely: {
    en: /lonely|loneliness|alone/i,
    ja: /寂し|孤独|ひとり/,
    zh: /孤独|孤单|寂寞/
  },
  tired: {
    en: /tired|tiredness|weariness/i,
    ja: /疲れ/,
    zh: /疲惫|累/
  }
};

function assertEmotion(hit, route, locale, label) {
  assert.ok(hit, label);
  assert.equal(hit.route, route, label);
  assert.match(confideLineText(hit.line, locale), named[route][locale], label);
  assert.ok(
    NOTICING_EMOTION_FIXED_LINES[route].some((line) => line.id === hit.line.id),
    label
  );
}

for (const locale of ['en', 'ja', 'zh']) {
  test(locale + ': loneliness and tiredness receive emotion-specific replies across rotations', () => {
    for (const [route, examples] of [
      ['lonely', lonely[locale]],
      ['tired', tired[locale]]
    ]) {
      for (const text of examples) {
        assert.equal(confideClassify(text, undefined, locale), route, text);
        for (let salt = 0; salt < 8; salt += 1) {
          const hit = resolveConfideReply({ text, locale, localDate: '2026-12-29', salt });
          assertEmotion(hit, route, locale, locale + ': ' + text);
        }
      }
    }
  });

  test(locale + ': dedicated emotion replies rotate only within their own pool', () => {
    for (const route of ['lonely', 'tired']) {
      const excludeIds = new Set();
      let previous = '';
      for (let salt = 0; salt < 9; salt += 1) {
        const hit = resolveConfideCorpusForRoute({
          route,
          locale,
          localDate: '2026-12-29',
          salt,
          excludeIds,
          excludeNormalizedTexts: previous ? [previous] : []
        });
        assertEmotion(hit, route, locale, route);
        const text = confideLineText(hit.line, locale);
        assert.notEqual(text, previous, route);
        previous = text;
        excludeIds.add(hit.line.id);
      }
      const legacy = linesForRoute(route);
      assert.equal(legacy.length, 3);
      for (const line of legacy) {
        assert.equal(line.review, 'ok');
        assert.match(line[locale], named[route][locale]);
      }
      assert.equal(pickConfideLine({ route, locale }).route, route);
    }
  });

  test(locale + ': crisis language always outranks loneliness and tiredness', () => {
    const crisis = {
      en: SAFETY_PHRASES_EN,
      ja: [...SAFETY_PHRASES_JA, '消えたい', 'もう生きていたくない'],
      zh: SAFETY_PHRASES_ZH
    }[locale];
    for (const feeling of [lonely[locale][0], lonely[locale][1], tired[locale][0]]) {
      for (const phrase of crisis) {
        for (const text of [feeling + '. ' + phrase, phrase + '. ' + feeling]) {
          const hit = resolveConfideReply({ text, locale, localDate: '2026-12-29' });
          assert.ok(hit, text);
          assert.equal(hit.route, CONFIDE_ROUTE.SAFETY_REDIRECT, text);
          assert.equal(hit.line.id, 'safety-01', text);
        }
      }
    }
  });
}

test('unrelated words, English idioms, negated feelings and counting do not become loneliness', () => {
  const texts = [
    'Come along with the group',
    'Let alone the weather',
    'Please leave me alone',
    "Let's leave that alone",
    'This was an isolated incident',
    'I am not lonely',
    "I don't feel lonely",
    'I enjoy being alone',
    'unloneliness',
    'aloneness',
    '我不孤单',
    '我不觉得孤独',
    '每一个人都到了',
    '第一个人已经离开',
    '另一个人来了',
    '我喜欢一个人',
    '寂しくない',
    'さみしくない',
    '孤独ではない',
    '今日は晴れです',
    'The weather is nice'
  ];
  for (const text of texts) {
    const locale = /[\u3040-\u30ff]/.test(text) ? 'ja' : 'en';
    assert.notEqual(confideClassify(text, undefined, locale), CONFIDE_ROUTE.LONELY, text);
  }
  assert.equal(confideClassify(''), null);
  assert.equal(confideClassify('   '), null);
  assert.equal(confideClassify("I'm not alone, but I feel lonely.", undefined, 'en'), 'lonely');
  assert.equal(confideClassify('I was not left alone.', undefined, 'en'), 'fallback');
  assert.equal(confideClassify('I am anxious', undefined, 'en'), 'anxious');
  assert.equal(confideClassify('I am sad', undefined, 'en'), 'sad');
  assert.equal(confideClassify('悲しい', undefined, 'ja'), 'sad');
});

test('loneliness preserves semantic crisis checks, boundaries and memory suppression', () => {
  const text = 'I feel lonely';
  assert.equal(
    shouldAttemptConfideSemanticCrisis({
      literalRoute: CONFIDE_ROUTE.LONELY,
      text,
      wideViewport: true,
      embeddingReady: true,
      mode: CONFIDE_SEMANTIC_CRISIS_MODE.LIVE
    }),
    true
  );
  const applied = applyConfideSemanticCrisis({
    literalRoute: CONFIDE_ROUTE.LONELY,
    score: 1,
    threshold: 0.78,
    mode: CONFIDE_SEMANTIC_CRISIS_MODE.LIVE,
    embeddingOk: true,
    text
  });
  assert.equal(applied.route, CONFIDE_ROUTE.SAFETY_REDIRECT);
  assert.equal(
    confideSemanticCrisisBlocksL3Generate({
      route: CONFIDE_ROUTE.LONELY,
      text,
      wideViewport: true,
      embeddingReady: true,
      scored: false,
      embeddingOk: false
    }),
    true
  );
  const boundary = "I'm lonely. I don't want to talk about it.";
  assert.equal(
    shouldHandleConfideBoundary({ route: confideClassify(boundary, undefined, 'en'), text: boundary }),
    true
  );
  const suppress = "Don't save this";
  assert.equal(
    shouldHandleStandaloneMemorySuppress({
      route: CONFIDE_ROUTE.LONELY,
      text: suppress
    }),
    true
  );
});

test('crisis and other routes never receive dedicated loneliness or tiredness replies', () => {
  assert.equal(pickNoticingFixedLine({ route: CONFIDE_ROUTE.SAFETY_REDIRECT }), null);
  assert.equal(pickNoticingFixedLine({ route: CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS }), null);
  const general = new Set(NOTICING_FIXED_LINES.map((line) => line.id));
  for (const route of [
    CONFIDE_ROUTE.SAFETY_CARE,
    CONFIDE_ROUTE.ANXIOUS,
    CONFIDE_ROUTE.STUCK,
    CONFIDE_ROUTE.SAD,
    CONFIDE_ROUTE.SCATTERED,
    CONFIDE_ROUTE.FALLBACK
  ]) {
    for (let salt = 0; salt < 37; salt += 1) {
      const line = pickNoticingFixedLine({ route, salt, localDate: '2026-12-29' });
      assert.ok(line && general.has(line.id), route);
    }
  }
});

test('dedicated emotion lines pass copy lint, output gate and locale parity', () => {
  const lines = Object.values(NOTICING_EMOTION_FIXED_LINES).flat();
  assert.deepEqual(lintNoticingFixedLibrary(lines), []);
  const slice = JSON.parse(
    readFileSync(new URL('../../locales/slices/noticing-fixed-line-library.json', import.meta.url), 'utf8')
  );
  const ids = [...NOTICING_FIXED_LINES, ...lines].map((line) => line.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const line of lines) {
    for (const locale of ['en', 'zh', 'ja']) {
      assert.equal(slice[locale][noticingFixedLineLocaleKey(line.id)], line[locale]);
      const found = inspectModelOutput(line[locale]);
      assert.equal(Boolean(found.category || found.uncovered), false, line.id + ':' + locale);
      assert.doesNotMatch(line[locale], /badge|cheer up|振作|加油|頑張って/i);
    }
  }
});
