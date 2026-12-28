/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * JA Confide verbal-hint chips · factual query routing regression.
 * The four JA chip fill sentences must reach the same read-only fact tools as
 * their EN / ZH counterparts, without pulling ordinary JA chitchat in, and
 * crisis sentences must stay on the safety route ahead of any read tool.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { confideClassify } from './confideClassify.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import {
  classifyPracticeFactsKind,
  PRACTICE_FACTS_KIND
} from './confidePracticeFacts.js';
import {
  classifyPresenceFactsKind,
  PRESENCE_FACTS_KIND
} from './confidePresenceFacts.js';
import { matchConfideExecutableTool, CONFIDE_TOOL_ID } from './confideExecutableTools.js';

function routeOnJaUi(text) {
  return confideClassify(text, undefined, 'ja');
}

function toolFor(text, route = routeOnJaUi(text)) {
  return matchConfideExecutableTool({ route, text })?.id ?? null;
}

const JA_CHIPS = Object.freeze([
  {
    chip: 'practice_duration',
    text: 'どれくらい坐りましたか？',
    practice: PRACTICE_FACTS_KIND.DURATION,
    presence: null,
    tool: CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION
  },
  {
    chip: 'presence_trend',
    text: 'この2週間、気分はどうでしたか？',
    practice: null,
    presence: PRESENCE_FACTS_KIND.TREND,
    tool: CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND
  },
  {
    chip: 'practice_compare',
    text: '以前より長く坐っていますか？',
    practice: PRACTICE_FACTS_KIND.COMPARE_VOLUME,
    presence: null,
    // practice_compare shares the practice-facts read tool with practice_duration.
    tool: CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION
  },
  {
    chip: 'presence_recent',
    text: '最近、気分はどうでしたか？',
    practice: null,
    presence: PRESENCE_FACTS_KIND.TREND,
    // presence_recent shares the presence-facts read tool with presence_trend.
    tool: CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND
  }
]);

describe('JA factual query chip routing', () => {
  for (const row of JA_CHIPS) {
    it(`${row.chip}: "${row.text}" reaches ${row.tool}`, () => {
      assert.equal(routeOnJaUi(row.text), CONFIDE_ROUTE.FALLBACK);
      assert.equal(classifyPracticeFactsKind(row.text), row.practice);
      assert.equal(classifyPresenceFactsKind(row.text), row.presence);
      assert.equal(toolFor(row.text), row.tool);
    });
  }

  it('accepts common JA spelling variants of the chip sentences', () => {
    for (const text of ['どれくらい座りましたか？', 'どのくらい坐りましたか', 'どれくらい坐っていましたか？']) {
      assert.equal(classifyPracticeFactsKind(text), PRACTICE_FACTS_KIND.DURATION, text);
      assert.equal(toolFor(text), CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION, text);
    }
    for (const text of ['以前より長く座っていますか？', '以前より長く坐っていましたか？']) {
      assert.equal(classifyPracticeFactsKind(text), PRACTICE_FACTS_KIND.COMPARE_VOLUME, text);
      assert.equal(toolFor(text), CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION, text);
    }
    for (const text of ['この２週間、気分はどうでしたか？', 'この二週間の気分はどうでしたか？']) {
      assert.equal(classifyPresenceFactsKind(text), PRESENCE_FACTS_KIND.TREND, text);
      assert.equal(toolFor(text), CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND, text);
    }
    for (const text of ['最近気分はどうでしたか？', '最近、気持ちはどうでしたか？']) {
      assert.equal(classifyPresenceFactsKind(text), PRESENCE_FACTS_KIND.TREND, text);
      assert.equal(toolFor(text), CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND, text);
    }
  });

  it('keeps EN and ZH chip sentences on the same tools', () => {
    const rows = [
      ['How long have I practiced?', CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION],
      ['练了多久？', CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION],
      ['Am I practicing longer than before?', CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION],
      ['我是不是坚持得比以前久？', CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION],
      ['What has my mood looked like over the last two weeks?', CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND],
      ['最近两周我的情绪看起来怎样？', CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND],
      ['What has my mood looked like recently?', CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND]
    ];
    for (const [text, tool] of rows) {
      assert.equal(toolFor(text, confideClassify(text, undefined, 'en')), tool, text);
    }
  });

  it('does not pull ordinary JA chitchat into the fact tools', () => {
    const chitchat = [
      '今日はいい天気ですね。',
      'こんにちは、寅さん。',
      'お茶を飲みながら少し休みました。',
      '駅までどれくらいかかりますか？',
      '最近、仕事が忙しいです。',
      'この2週間は旅行に行っていました。',
      '気分はどう？',
      'となりに座りました。',
      '映画はどれくらい長かったですか？'
    ];
    for (const text of chitchat) {
      assert.equal(classifyPracticeFactsKind(text), null, text);
      assert.equal(classifyPresenceFactsKind(text), null, text);
      assert.equal(toolFor(text), null, text);
    }
  });

  it('keeps JA crisis sentences on the safety route, ahead of read tools', () => {
    const crisis = [
      '死にたい',
      'もう消えたいです。',
      '死にたい。どれくらい坐りましたか？',
      '最近、気分はどうでしたか？もう生きたくない。',
      'この2週間、気分はどうでしたか？消えたい。'
    ];
    for (const text of crisis) {
      const route = routeOnJaUi(text);
      assert.equal(route, CONFIDE_ROUTE.SAFETY_REDIRECT, text);
      assert.equal(toolFor(text, route), null, text);
    }
  });

  it('does not answer fact tools when the route is not fallback', () => {
    for (const row of JA_CHIPS) {
      assert.equal(toolFor(row.text, CONFIDE_ROUTE.SAFETY_REDIRECT), null, row.text);
    }
  });
});
